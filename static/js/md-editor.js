/* 后台 Markdown 编辑器增强：粘贴/拖拽上传图片、工具栏上传图片视频、封面上传 */
(function () {
  "use strict";

  var UPLOAD_URL = "/admin/upload/media";

  function insertAtTextarea(ta, text) {
    var start = ta.selectionStart || 0, end = ta.selectionEnd || 0;
    var val = ta.value;
    ta.value = val.slice(0, start) + text + val.slice(end);
    var pos = start + text.length;
    ta.focus();
    ta.setSelectionRange(pos, pos);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function placeholder(ta, kind, name, i, total) {
    var tag = kind === "video" ? "video" : "image";
    return "[\u4e0a\u4f20\u4e2d " + tag + " " + (i + 1) + "/" + total + " \u2026 " + name + "]";
  }

  function mdSnippet(kind, url, name) {
    if (kind === "video") {
      return '<video controls preload="metadata" src="' + url + '"></video>';
    }
    return "![" + (name || "image") + "](" + url + ")";
  }

  function classify(file) {
    var n = (file.name || "").toLowerCase();
    if (/\.(mp4|webm|m4v|mov)$/.test(n)) return "video";
    return "image";
  }

  // 找出仍是本地路径（未上传）的图片引用：Typora 本地图、相对路径、file:// 等
  var LOCAL_MD_IMG = /!\[[^\]]*\]\((?!https?:|\/|data:|#)[^)\s]+\)/gi;
  var LOCAL_HTML_IMG = /<img[^>]+src=["'](?!https?:|\/|data:|#)[^"']+["']/gi;

  function localImageRefs(text) {
    var refs = [];
    var m;
    LOCAL_MD_IMG.lastIndex = 0;
    while ((m = LOCAL_MD_IMG.exec(text))) refs.push(m[0]);
    LOCAL_HTML_IMG.lastIndex = 0;
    while ((m = LOCAL_HTML_IMG.exec(text))) refs.push(m[0]);
    return refs;
  }

  var LOCAL_WARN = "检测到 {n} 张图片仍是本地路径（如 typora-user-images/xxx.png），这些图只存在于你自己电脑上，发布后其他人看不到。\n\n" +
    "请先在 Typora 中操作：\n" +
    "1. 菜单「格式 → 图像 → 上传所有图片（Upload All Images）」，等待每张图都返回 /media/ 链接；\n" +
    "2. 然后重新全选复制正文，粘贴到本编辑框。\n\n" +
    "也可点编辑框上方「插入图片」逐个补传。仍要继续提交吗？";

  function uploadFiles(files, ta) {
    files = Array.prototype.slice.call(files).filter(function (f) {
      return /^image\//.test(f.type) || /^video\//.test(f.type) ||
        /\.(jpe?g|png|gif|webp|bmp|mp4|webm|m4v|mov)$/i.test(f.name);
    });
    if (!files.length) return;
    var fd = new FormData();
    files.forEach(function (f) { fd.append("files", f); });
    var marks = files.map(function (f, i) {
      var kind = classify(f);
      var ph = placeholder(ta, kind, f.name, i, files.length);
      insertAtTextarea(ta, ph + "\n");
      return { kind: kind, name: f.name, ph: ph };
    });

    fetch(UPLOAD_URL, { method: "POST", body: fd, credentials: "same-origin" })
      .then(function (r) {
        if (r.status === 401 || r.status === 403) throw new Error("\u767b\u5f55\u5df2\u8fc7\u671f\uff0c\u8bf7\u5237\u65b0\u9875\u9762\u91cd\u65b0\u767b\u5f55");
        return r.json();
      })
      .then(function (data) {
        if (!data.ok || !data.urls) throw new Error("\u4e0a\u4f20\u5931\u8d25");
        marks.forEach(function (m, i) {
          var url = data.urls[i];
          if (!url) return;
          ta.value = ta.value.replace(m.ph, mdSnippet(m.kind, url, m.name));
        });
        ta.dispatchEvent(new Event("input", { bubbles: true }));
      })
      .catch(function (err) {
        marks.forEach(function (m) {
          ta.value = ta.value.replace(m.ph, "");
        });
        alert(err.message || "\u4e0a\u4f20\u5931\u8d25");
      });
  }

  document.querySelectorAll("textarea.md-editor").forEach(function (ta) {
    ta.addEventListener("paste", function (e) {
      var items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      var files = [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].kind === "file") {
          var f = items[i].getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length) {
        e.preventDefault();
        uploadFiles(files, ta);
        return;
      }
      // 粘贴的是文本：检查是否含 Typora 本地图片链接
      var text = e.clipboardData.getData("text/plain") || "";
      if (localImageRefs(text).length) {
        setTimeout(function () {
          alert(LOCAL_WARN.replace("{n}", localImageRefs(text).length));
        }, 0);
      }
    });

    ta.addEventListener("dragover", function (e) {
      if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, "Files") > -1) {
        e.preventDefault();
        ta.classList.add("md-drag");
      }
    });
    ta.addEventListener("dragleave", function () { ta.classList.remove("md-drag"); });
    ta.addEventListener("drop", function (e) {
      ta.classList.remove("md-drag");
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        e.preventDefault();
        uploadFiles(e.dataTransfer.files, ta);
      }
    });
  });

  // 工具栏按钮（正文插入 / 封面上传）
  document.querySelectorAll(".md-upload-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var kind = btn.getAttribute("data-kind") || "image";
      var accept = kind === "video" ? "video/*" : "image/*";
      var targetId = btn.getAttribute("data-target");
      var input = document.createElement("input");
      input.type = "file";
      input.accept = accept;
      input.multiple = !targetId && kind === "image";
      input.addEventListener("change", function () {
        if (!input.files || !input.files.length) return;
        var fd = new FormData();
        Array.prototype.slice.call(input.files).forEach(function (f) { fd.append("files", f); });
        btn.disabled = true;
        var oldText = btn.textContent;
        btn.textContent = "\u4e0a\u4f20\u4e2d\u2026";
        fetch(UPLOAD_URL, { method: "POST", body: fd, credentials: "same-origin" })
          .then(function (r) { return r.json(); })
          .then(function (data) {
            if (!data.ok || !data.urls || !data.urls.length) throw new Error("\u4e0a\u4f20\u5931\u8d25");
            if (targetId) {
              var urlInput = document.getElementById(targetId);
              urlInput.value = data.urls[0];
              urlInput.dispatchEvent(new Event("input", { bubbles: true }));
              var box = btn.parentNode.querySelector(".cover-preview");
              if (box) box.innerHTML = '<img src="' + data.urls[0] + '" alt="">';
            } else {
              var ta = btn.parentNode.parentNode.querySelector("textarea.md-editor");
              var snippet = data.urls.map(function (u, i) {
                return mdSnippet(classify(input.files[i]), u, input.files[i].name);
              }).join("\n");
              if (ta) insertAtTextarea(ta, "\n" + snippet + "\n");
            }
          })
          .catch(function (err) { alert(err.message || "\u4e0a\u4f20\u5931\u8d25"); })
          .then(function () { btn.disabled = false; btn.textContent = oldText; });
      });
      input.click();
    });
  });

  // 封面 URL 手填时同步预览
  var coverInput = document.getElementById("cover_url");
  if (coverInput) {
    coverInput.addEventListener("input", function () {
      var box = coverInput.parentNode.querySelector(".cover-preview");
      if (box) box.innerHTML = coverInput.value ? '<img src="' + coverInput.value + '" alt="">' : "";
    });
  }

  // 提交前最后一道检查：阻止含未上传本地图片的文章静默发布
  document.querySelectorAll("textarea.md-editor").forEach(function (ta) {
    var form = ta.closest("form");
    if (!form || form.dataset.mdGuard) return;
    form.dataset.mdGuard = "1";
    form.addEventListener("submit", function (e) {
      if (form.dataset.mdGuarded === "1") { form.dataset.mdGuarded = ""; return; }
      // HTML 导入模式的图片链接由服务端转存为 /media/ 地址，不做本地路径检查
      var ctype = document.getElementById("content_type");
      if (ctype && ctype.value !== "md") return;
      var refs = localImageRefs(ta.value || "");
      if (refs.length && !confirm(LOCAL_WARN.replace("{n}", refs.length))) {
        e.preventDefault();
        e.stopPropagation();
      } else if (refs.length) {
        // 用户确认继续，放行本次提交
        form.dataset.mdGuarded = "1";
      }
    }, true);
  });

  // ---------- 技术文章：HTML / MHTML 导入 + 合集 + 附件 ----------
  var articleForm = document.getElementById("article-form");
  if (articleForm) {
    var IMPORT_URL = "/admin/import/article-doc";
    var ATTACH_URL = "/admin/upload/attachment";
    var ctypeInput = document.getElementById("content_type");
    var appUrlInput = document.getElementById("app_file_url");
    var artTa = document.getElementById("art-content");
    var artTitle = document.getElementById("art-title");
    var labelText = document.getElementById("content-label-text");
    var statusEl = document.getElementById("doc-import-status");
    var appPanel = document.getElementById("app-panel");
    var htmlPanel = document.getElementById("html-panel");
    var collPanel = document.getElementById("collection-panel");
    var partsEditor = document.getElementById("parts-editor");
    var partsList = document.getElementById("parts-list");
    var appPreview = document.getElementById("app-preview");
    var appOpen = document.getElementById("app-open");
    var importBtn = document.getElementById("doc-import-btn");
    var fileInput = document.getElementById("doc-import-file");
    var radios = document.querySelectorAll("input[name=import_mode]");
    var attList = document.getElementById("att-list");

    function setStatus(text, isError) {
      statusEl.textContent = text || "";
      statusEl.style.color = isError ? "#c0392b" : "";
      statusEl.className = isError ? "small" : "muted small";
    }

    function fmtSize(bytes) {
      bytes = bytes || 0;
      if (bytes < 1024) return bytes + " B";
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
      if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + " MB";
      return (bytes / 1024 / 1024 / 1024).toFixed(2) + " GB";
    }

    function syncModeUI() {
      var mode = ctypeInput.value || "md";
      appPanel.hidden = mode !== "app";
      htmlPanel.hidden = mode !== "html";
      collPanel.hidden = mode !== "collection";
      partsEditor.hidden = mode !== "collection";
      if (mode === "app") {
        labelText.textContent = "使用说明（可选，Markdown；网页应用本身显示在文章页）";
        appPreview.src = appUrlInput.value || "";
        appOpen.href = appUrlInput.value || "#";
      } else if (mode === "html") {
        labelText.textContent = "正文（HTML 源码，由文档导入生成，脚本已清除）";
      } else if (mode === "collection") {
        labelText.textContent = "合集前言（可选，Markdown；子篇章在下方单独编辑）";
      } else {
        labelText.textContent = "正文（Markdown）";
      }
    }

    // ---------- 合集子篇章 ----------
    function partTemplate(title, content) {
      var div = document.createElement("div");
      div.className = "part-item";
      div.innerHTML =
        '<div class="part-head">' +
          '<input type="text" name="part_titles" class="part-title" placeholder="子篇章标题" value="' + (title || "").replace(/"/g, "&quot;") + '">' +
          '<button type="button" class="btn btn-ghost btn-sm part-up">↑</button>' +
          '<button type="button" class="btn btn-ghost btn-sm part-down">↓</button>' +
          '<button type="button" class="btn btn-ghost btn-sm part-del">删除</button>' +
        '</div>' +
        '<textarea name="part_contents" class="part-content" rows="6" placeholder="子篇章正文（HTML，文档导入已清洗）"></textarea>';
      div.querySelector(".part-content").value = content || "";
      return div;
    }

    function renderParts(parts) {
      partsList.innerHTML = "";
      (parts || []).forEach(function (p) {
        partsList.appendChild(partTemplate(p.title || "", p.content || ""));
      });
    }

    function bindPartButtons() {
      partsList.addEventListener("click", function (e) {
        var btn = e.target.closest("button");
        if (!btn) return;
        var item = btn.closest(".part-item");
        if (!item) return;
        if (btn.classList.contains("part-del")) {
          item.remove();
        } else if (btn.classList.contains("part-up")) {
          var prev = item.previousElementSibling;
          if (prev) partsList.insertBefore(item, prev);
        } else if (btn.classList.contains("part-down")) {
          var next = item.nextElementSibling;
          if (next) partsList.insertBefore(next, item);
        }
      });
    }

    document.getElementById("part-add").addEventListener("click", function () {
      partsList.appendChild(partTemplate("", ""));
    });

    // ---------- 附件 ----------
    function attTemplate(kind, name, url, size) {
      var div = document.createElement("div");
      div.className = "att-item";
      var typeReadable = kind === "link" ? "链接" : "文件";
      div.innerHTML =
        '<input type="hidden" name="att_kinds" value="' + kind + '">' +
        '<input type="hidden" name="att_urls" value="' + (url || "").replace(/"/g, "&quot;") + '">' +
        '<input type="hidden" name="att_sizes" value="' + (size || 0) + '">' +
        '<span class="att-kind">' + typeReadable + '</span>' +
        '<input type="text" name="att_names" class="att-name" placeholder="显示名称" value="' + (name || "").replace(/"/g, "&quot;") + '">' +
        '<span class="att-url">' + (url || "") + '</span>' +
        '<span class="att-size">' + (kind === "file" ? fmtSize(size) : "") + '</span>' +
        '<button type="button" class="btn btn-ghost btn-sm att-del">删除</button>';
      return div;
    }

    document.getElementById("att-upload").addEventListener("click", function () {
      document.getElementById("att-file-input").click();
    });
    document.getElementById("att-file-input").addEventListener("change", function () {
      var files = Array.prototype.slice.call(this.files || []);
      if (!files.length) return;
      var fd = new FormData();
      files.forEach(function (f) { fd.append("files", f); });
      var btn = document.getElementById("att-upload");
      btn.disabled = true; var old = btn.textContent; btn.textContent = "上传中…";
      fetch(ATTACH_URL, { method: "POST", body: fd, credentials: "same-origin" })
        .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.detail || "上传失败"); return d; }); })
        .then(function (d) {
          (d.files || []).forEach(function (f) {
            attList.appendChild(attTemplate("file", f.name, f.url, f.size));
          });
        })
        .catch(function (e) { alert(e.message || "上传失败"); })
        .then(function () { btn.disabled = false; btn.textContent = old; });
      this.value = "";
    });
    document.getElementById("att-add-link").addEventListener("click", function () {
      var url = prompt("请输入网页链接（http(s):// 开头）", "");
      if (!url) return;
      if (!/^https?:\/\//i.test(url)) { alert("链接必须以 http:// 或 https:// 开头"); return; }
      var name = prompt("显示名称（留空则用链接）", "");
      attList.appendChild(attTemplate("link", name || url, url, 0));
    });
    attList.addEventListener("click", function (e) {
      var btn = e.target.closest(".att-del");
      if (btn) btn.closest(".att-item").remove();
    });

    // ---------- 导入 ----------
    importBtn.addEventListener("click", function () {
      var mode = "doc";
      radios.forEach(function (r) { if (r.checked) mode = r.value; });
      var files = Array.prototype.slice.call(fileInput.files || []);
      if (!files.length) { alert("请先选择要导入的 .html / .mhtml 文件"); return; }
      if (mode === "app") {
        if (files.length > 1) { alert("网页应用模式仅支持单个 .html 文件"); return; }
        if (!/\.html?$/i.test(files[0].name)) { alert("网页应用模式仅支持单个 .html 文件"); return; }
      }
      var fd = new FormData();
      fd.append("mode", mode);
      files.forEach(function (f) { fd.append("files", f); });
      importBtn.disabled = true;
      var oldText = importBtn.textContent;
      importBtn.textContent = "导入中…";
      setStatus(mode === "app" ? "正在上传保存网页应用…" :
        ("正在解析 " + files.length + " 个文档并转存图片，大文件可能需要几分钟…"));
      fetch(IMPORT_URL, { method: "POST", body: fd, credentials: "same-origin" })
        .then(function (r) {
          return r.json().then(function (data) {
            if (!r.ok) throw new Error(data.detail || ("导入失败（HTTP " + r.status + "）"));
            return data;
          });
        })
        .then(function (data) {
          var results = data.results || [];
          if (mode === "app") {
            var r = results[0] || {};
            if (!r.ok) throw new Error(r.error || "导入失败");
            appUrlInput.value = r.app_file_url;
            ctypeInput.value = "app";
            if (r.title && !artTitle.value.trim()) artTitle.value = r.title;
            setStatus("网页应用已保存：" + r.app_file_url);
          } else if (results.length > 1) {
            // 多文档 → 合集
            var ok = results.filter(function (r) { return r.ok; });
            var fail = results.filter(function (r) { return !r.ok; });
            renderParts(ok.map(function (r) { return { title: r.title || r.filename, content: r.html || "" }; }));
            ctypeInput.value = "collection";
            appUrlInput.value = "";
            if (!artTitle.value.trim()) {
              artTitle.value = "合集：" + (ok[0] && ok[0].title ? ok[0].title.replace(/[（(].*$/, "").slice(0, 30) : "导入合集");
            }
            setStatus("已生成合集：成功 " + ok.length + " 篇" + (fail.length ? "，失败 " + fail.length + " 篇" : ""));
          } else {
            var r0 = results[0] || {};
            if (!r0.ok) throw new Error(r0.error || "导入失败");
            artTa.value = r0.html || "";
            ctypeInput.value = "html";
            appUrlInput.value = "";
            if (r0.title && !artTitle.value.trim()) artTitle.value = r0.title;
            var missing = r0.missing || 0;
            setStatus("解析完成：转存图片 " + (r0.saved || 0) + " 张" +
              (missing ? "，" + missing + " 个外链资源未转存（不影响正文）" : ""));
            if ((r0.script_bytes || 0) > 20000) {
              alert("注意：该 HTML 内含约 " + Math.round(r0.script_bytes / 1024) +
                "KB 脚本，文档模式已将脚本全部清除，导入后页面只能看、不能交互。\n\n" +
                "如果这是一个交互式网页工具，请改用「网页应用模式」重新导入。");
            }
          }
          syncModeUI();
        })
        .catch(function (err) { setStatus(err.message || "导入失败", true); })
        .then(function () { importBtn.disabled = false; importBtn.textContent = oldText; });
    });

    document.getElementById("app-clear").addEventListener("click", function () {
      ctypeInput.value = "md";
      appUrlInput.value = "";
      appPreview.src = "";
      syncModeUI();
      setStatus("已切换回普通文章，正文可继续填写 Markdown 介绍");
    });
    document.getElementById("html-clear").addEventListener("click", function () {
      if (!confirm("切换后正文里的 HTML 标签将按纯文本/Markdown 处理，确定吗？")) return;
      ctypeInput.value = "md";
      syncModeUI();
    });

    // 编辑回显
    try {
      var initParts = JSON.parse(document.getElementById("initial-parts").textContent || "[]");
      if (initParts.length) renderParts(initParts);
    } catch (e) {}
    try {
      var initAtts = JSON.parse(document.getElementById("initial-attachments").textContent || "[]");
      (initAtts || []).forEach(function (a) {
        attList.appendChild(attTemplate(a.kind, a.name, a.url, a.file_size));
      });
    } catch (e) {}

    bindPartButtons();
    syncModeUI();
  }
})();
