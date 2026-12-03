document.addEventListener("DOMContentLoaded", function () {
  initFileRows();
  initCaptchaModal();
  initCommentReply();
  initCommentMedia();
  initRatings();
  initTeachVideos();
  initPhotos();
  initMusic();
  initMusicAlbumSelects();
});

// 评论楼中楼：点"回复"把表单切到回复模式（设置 parent_id 并提示回复对象）
function initCommentReply() {
  var form = document.getElementById("comment-form");
  if (!form) return;
  var pid = document.getElementById("parent_id");
  var hint = document.getElementById("reply-hint");
  var hintText = document.getElementById("reply-hint-text");
  var cancel = document.getElementById("reply-cancel");
  if (!pid || !hint || !hintText || !cancel) return;  // 留言板等页面无楼中楼元素

  document.querySelectorAll(".reply-link").forEach(function (btn) {
    btn.addEventListener("click", function () {
      pid.value = btn.getAttribute("data-reply");
      hintText.textContent = "正在回复 @" + btn.getAttribute("data-nick");
      hint.hidden = false;
      form.scrollIntoView({ behavior: "smooth", block: "center" });
      var content = form.querySelector('[name="content"]');
      if (content) content.focus();
    });
  });

  cancel.addEventListener("click", function () {
    pid.value = "";
    hint.hidden = true;
    hintText.textContent = "";
  });
}

// 添加/编辑软件：动态增删软件包行
function initFileRows() {
  var wrap = document.getElementById("file-rows");
  var addBtn = document.getElementById("add-file-row");
  if (!wrap || !addBtn) return;

  var proto = wrap.querySelector(".file-new-row");

  // 浏览器不会提交未选择文件的 input，用行号命名 files_N 才能和标签/路径/链接一一对应
  function renumber() {
    wrap.querySelectorAll(".file-new-row").forEach(function (row, i) {
      var f = row.querySelector('input[type="file"]');
      if (f) f.name = "files_" + i;
    });
  }

  addBtn.addEventListener("click", function () {
    var row = proto.cloneNode(true);
    row.querySelectorAll("input").forEach(function (i) { i.value = ""; });
    row.querySelectorAll(".file-picked").forEach(function (n) { n.textContent = ""; });
    wrap.appendChild(row);
    bindRow(row);
    renumber();
    row.querySelector(".label-input").focus();
  });

  wrap.querySelectorAll(".file-new-row").forEach(bindRow);
  renumber();

  function bindRow(row) {
    var del = row.querySelector(".row-del");
    if (del) {
      del.addEventListener("click", function () {
        if (wrap.querySelectorAll(".file-new-row").length === 1) {
          row.querySelectorAll("input").forEach(function (i) { i.value = ""; });
          row.querySelectorAll(".file-picked").forEach(function (n) { n.textContent = ""; });
          return;
        }
        row.remove();
        renumber();
      });
    }
    var file = row.querySelector('input[type="file"]');
    var info = row.querySelector(".file-picked");
    if (file && info) {
      file.addEventListener("change", function () {
        var f = file.files[0];
        if (!f) { info.textContent = ""; return; }
        var n = f.size, i = 0, units = ["B", "KB", "MB", "GB"];
        while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
        info.textContent = f.name + "（" + n.toFixed(1) + " " + units[i] + "）";
      });
    }
  }
}

// 评论提交：先弹图形验证码，通过后再真正提交表单
function initCaptchaModal() {
  var form = document.getElementById("comment-form") || document.getElementById("board-form");
  var mask = document.getElementById("captcha-modal");
  if (!form || !mask) return;

  var img = document.getElementById("captcha-img");
  var input = document.getElementById("captcha-input");
  var hidden = document.getElementById("captcha_code");

  function load() {
    img.src = "/captcha/new?ts=" + Date.now();
    input.value = "";
  }

  form.addEventListener("submit", function (e) {
    if (hidden.value) return;              // 已带验证码，放行
    e.preventDefault();
    mask.hidden = false;
    load();
    input.focus();
  });

  document.getElementById("captcha-refresh").addEventListener("click", function (e) {
    e.preventDefault();
    load();
  });

  document.getElementById("captcha-cancel").addEventListener("click", function () {
    mask.hidden = true;
    input.value = "";
  });

  mask.addEventListener("click", function (e) {
    if (e.target === mask) { mask.hidden = true; input.value = ""; }
  });

  function confirm() {
    var code = input.value.trim();
    if (code.length < 4) { input.focus(); return; }
    hidden.value = code;
    mask.hidden = true;
    form.submit();
  }

  document.getElementById("captcha-ok").addEventListener("click", confirm);
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); confirm(); }
  });
}

// 评论配图：粘贴/选择图片上传，随后把 Markdown 图片语法插入输入框
function initCommentMedia() {
  var form = document.getElementById("comment-form");
  if (!form) return;
  var ta = form.querySelector('[name="content"]');
  var file = document.getElementById("comment-image-input");
  var btn = document.getElementById("comment-image-btn");
  var hint = document.getElementById("comment-image-hint");
  if (!ta || !file || !btn) return;

  function insertAtCursor(text) {
    var start = ta.selectionStart || 0;
    var end = ta.selectionEnd || 0;
    ta.value = ta.value.slice(0, start) + text + ta.value.slice(end);
    ta.selectionStart = ta.selectionEnd = start + text.length;
    ta.focus();
  }

  function upload(f) {
    if (!f) return;
    if (!/^image\/(png|jpeg|gif|webp)$/.test(f.type)) {
      alert("仅支持 jpg / png / gif / webp 图片");
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      alert("图片不能超过 5MB");
      return;
    }
    var fd = new FormData();
    fd.append("file", f);
    if (hint) hint.textContent = "图片上传中…";
    fetch("/comment/image", { method: "POST", body: fd, credentials: "same-origin" })
      .then(function (r) {
        return r.json().then(function (d) { return { ok: r.ok, data: d }; });
      })
      .then(function (x) {
        if (!x.ok) throw new Error(x.data.detail || "图片上传失败");
        insertAtCursor("\n![](" + x.data.url + ")\n");
        if (hint) hint.textContent = "图片已插入，提交后随评论一起显示";
      })
      .catch(function (e) {
        if (hint) hint.textContent = "";
        alert(e.message || "图片上传失败");
      });
  }

  btn.addEventListener("click", function () { file.click(); });
  file.addEventListener("change", function () {
    if (file.files && file.files[0]) upload(file.files[0]);
    file.value = "";
  });
  ta.addEventListener("paste", function (e) {
    var items = (e.clipboardData || {}).items || [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.indexOf("image/") === 0) {
        e.preventDefault();
        upload(items[i].getAsFile());
        return;
      }
    }
  });

  form.querySelectorAll(".emoji-btn").forEach(function (b) {
    b.addEventListener("click", function () {
      insertAtCursor(b.textContent);
      ta.focus();
    });
  });
}

// 详情页多维度五星评分：点击星星提交，实时刷新平均星级与人数
function initRatings() {
  var panel = document.getElementById("rating-panel");
  if (!panel) return;
  var sid = panel.getAttribute("data-sid");

  function starHTML(avg) {
    var out = "";
    var filled = Math.round(avg);
    for (var i = 1; i <= 5; i++) {
      out += '<span class="star' + (i <= filled ? " on" : "") + '">★</span>';
    }
    return out;
  }

  panel.querySelectorAll(".rate-star").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var dim = btn.getAttribute("data-dim");
      var score = btn.getAttribute("data-score");
      var row = btn.closest(".rate-row");
      var hint = row ? row.querySelector(".rate-hint") : null;
      var fd = new FormData();
      fd.append("dimension_id", dim);
      fd.append("score", score);
      if (hint) hint.textContent = "提交中…";
      fetch("/software/" + sid + "/rate", { method: "POST", body: fd, credentials: "same-origin" })
        .then(function (r) {
          return r.json().then(function (d) { return { ok: r.ok, data: d }; });
        })
        .then(function (x) {
          if (!x.ok) throw new Error(x.data.detail || "评分失败");
          x.data.dimensions.forEach(function (d) {
            var sum = document.getElementById("rating-sum-" + d.id);
            if (sum) {
              var stars = sum.querySelector(".stars");
              if (stars) stars.innerHTML = starHTML(d.avg);
              var avgEl = sum.querySelector(".rating-avg");
              if (avgEl) avgEl.textContent = d.avg.toFixed(1);
              var cntEl = sum.querySelector(".rating-count");
              if (cntEl) cntEl.textContent = "（" + d.count + " 人）";
            }
            var r = panel.querySelector('.rate-row[data-dim="' + d.id + '"]');
            if (r) {
              r.querySelectorAll(".rate-star").forEach(function (s) {
                s.classList.toggle("on", parseInt(s.getAttribute("data-score"), 10) <= d.mine);
              });
            }
          });
          if (hint) hint.textContent = "我的评分：" + score + " 星（已保存）";
        })
        .catch(function (e) {
          if (hint) hint.textContent = e.message || "评分失败";
        });
    });
  });
}

// 教学视频：按板块循环播放 / 随机播放 / 点击播放
function initTeachVideos() {
  var player = document.getElementById("teach-player");
  var wraps = document.getElementById("video-lists");
  if (!player || !wraps) return;

  var sectionBar = document.getElementById("video-section-bar");
  var sectionBtns = sectionBar
    ? Array.prototype.slice.call(sectionBar.querySelectorAll(".video-section")) : [];
  var sectionName = document.getElementById("video-section-name");
  var lists = Array.prototype.slice.call(wraps.querySelectorAll(".video-list"));
  var titleEl = document.getElementById("video-title");
  var descEl = document.getElementById("video-desc");
  var modeBar = document.getElementById("video-mode-bar");
  if (!lists.length || !titleEl || !descEl) return;

  var mode = "loop";
  var listEl = lists[0];
  var items = itemsOf(listEl);
  if (!items.length) return;
  var idx = 0;
  var queue = [];

  function itemsOf(el) { return Array.prototype.slice.call(el.querySelectorAll(".video-item")); }

  function show(i) {
    idx = i;
    var item = items[i];
    player.src = item.getAttribute("data-src");
    titleEl.textContent = item.getAttribute("data-title");
    descEl.textContent = item.getAttribute("data-desc") || "";
    items.forEach(function (b, n) {
      b.classList.toggle("current", n === i);
    });
  }

  function playCurrent() {
    var p = player.play();
    if (p && p.catch) p.catch(function () {}); // 自动播放被浏览器拦截时保留原生播放按钮
  }

  function playFrom(i) {
    show(i);
    playCurrent();
  }

  function nextIndex() {
    if (mode === "random") {
      if (!queue.length) {
        queue = items.map(function (_, n) { return n; });
        for (var i = queue.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var t = queue[i]; queue[i] = queue[j]; queue[j] = t;
        }
        if (queue.length > 1 && queue[0] === idx) queue.push(queue.shift());
      }
      return queue.shift();
    }
    return (idx + 1) % items.length;
  }

  function activateSection(btn) {
    var sid = btn.getAttribute("data-section");
    sectionBtns.forEach(function (x) {
      x.classList.toggle("active", x === btn);
    });
    lists.forEach(function (l) {
      l.hidden = l.getAttribute("data-section") !== sid;
    });
    listEl = lists.filter(function (l) {
      return l.getAttribute("data-section") === sid;
    })[0] || lists[0];
    items = itemsOf(listEl);
    idx = 0;
    queue = [];
    if (sectionName) sectionName.textContent = btn.textContent.trim();
    show(0);
    if (mode === "click") player.pause();
    else playCurrent();
  }

  player.addEventListener("ended", function () {
    if (mode === "click") return;
    if (items.length === 1) {
      playCurrent();
      return;
    }
    playFrom(nextIndex());
  });

  // 列表项点击用事件委托，切换板块后新列表无需重复绑定
  wraps.addEventListener("click", function (e) {
    var item = e.target.closest ? e.target.closest(".video-item") : null;
    if (!item || !listEl.contains(item)) return;
    var i = items.indexOf(item);
    if (i >= 0) playFrom(i);
  });

  sectionBtns.forEach(function (btn) {
    btn.addEventListener("click", function () { activateSection(btn); });
  });

  if (modeBar) {
    modeBar.querySelectorAll(".video-mode").forEach(function (btn) {
      btn.addEventListener("click", function () {
        mode = btn.getAttribute("data-mode");
        modeBar.querySelectorAll(".video-mode").forEach(function (x) {
          x.classList.toggle("active", x === btn);
        });
        player.muted = false; // 点击属于用户手势，可安全开启声音
        if (mode === "random") queue = [];
        if (mode === "loop") {
          playFrom(0);
        } else if (mode === "random") {
          playFrom(Math.floor(Math.random() * items.length));
        } else {
          playCurrent();
        }
      });
    });
  }
}

// 图片素材：按板块循环 / 随机 / 单张查看 / 全屏滚动播放
function initPhotos() {
  var stage = document.getElementById("photo-stage-img");
  var wraps = document.getElementById("photo-lists");
  if (!stage || !wraps) return;

  var sectionBar = document.getElementById("photo-section-bar");
  var sectionBtns = sectionBar
    ? Array.prototype.slice.call(sectionBar.querySelectorAll(".photo-section")) : [];
  var sectionName = document.getElementById("photo-section-name");
  var lists = Array.prototype.slice.call(wraps.querySelectorAll(".photo-list"));
  var titleEl = document.getElementById("photo-title");
  var descEl = document.getElementById("photo-desc");
  var modeBar = document.getElementById("photo-mode-bar");
  var fsBtn = document.getElementById("photo-fullscreen-btn");
  var fs = document.getElementById("photo-fullscreen");
  var fsImg = document.getElementById("photo-fs-img");
  var fsTitle = document.getElementById("photo-fs-title");
  var fsDesc = document.getElementById("photo-fs-desc");
  if (!lists.length || !titleEl || !descEl) return;

  var mode = "loop";
  var listEl = lists[0];
  var items = itemsOf(listEl);
  if (!items.length) return;
  var idx = 0;
  var queue = [];
  var timer = null;
  var fsOpen = false;
  var fsEntered = false;
  var INTERVAL = 5000;

  function itemsOf(el) { return Array.prototype.slice.call(el.querySelectorAll(".photo-item")); }

  // 背景音乐：每个板块可配置一首，切换板块时同步切换音源
  var bgmBtn = document.getElementById("photo-bgm-btn");
  var bgmAudio = document.getElementById("photo-bgm");
  var bgmOn = false;
  var bgmSrc = "";

  function currentBgm() {
    var active = sectionBtns.filter(function (b) { return b.classList.contains("active"); })[0];
    return active ? (active.getAttribute("data-bgm") || "") : "";
  }

  function setBgmUi(playing) {
    if (!bgmBtn) return;
    bgmBtn.classList.toggle("active", playing);
    bgmBtn.textContent = playing ? "暂停背景音乐" : "背景音乐";
    bgmBtn.title = playing ? "暂停背景音乐" : "播放当前板块的背景音乐";
  }

  function playBgm() {
    if (!bgmAudio || !bgmSrc) return;
    if (bgmAudio.getAttribute("src") !== bgmSrc) bgmAudio.src = bgmSrc;
    var p = bgmAudio.play();
    if (p && p.catch) p.catch(function () { bgmOn = false; setBgmUi(false); });
  }

  function syncBgm() {
    if (!bgmBtn || !bgmAudio) return;
    bgmSrc = currentBgm();
    bgmBtn.disabled = !bgmSrc;
    if (!bgmSrc) {
      bgmOn = false;
      bgmAudio.pause();
      bgmAudio.removeAttribute("src");
      setBgmUi(false);
      return;
    }
    if (bgmOn) playBgm();
    setBgmUi(bgmOn);
  }

  if (bgmBtn && bgmAudio) {
    bgmBtn.addEventListener("click", function () {
      bgmSrc = currentBgm();
      if (!bgmSrc) return;
      if (bgmAudio.paused) {
        bgmOn = true;
        playBgm();
        setBgmUi(true);
      } else {
        bgmOn = false;
        bgmAudio.pause();
        setBgmUi(false);
      }
    });
  }

  function show(i) {
    if (!items.length) return;
    idx = i;
    var item = items[i];
    var src = item.getAttribute("data-src");
    var title = item.getAttribute("data-title");
    var desc = item.getAttribute("data-desc") || "";
    stage.src = src;
    stage.alt = title;
    titleEl.textContent = title;
    descEl.textContent = desc;
    if (fsOpen && fsImg) {
      fsImg.src = src;
      fsImg.alt = title;
      fsTitle.textContent = title;
      fsDesc.textContent = desc;
    }
    items.forEach(function (b, n) {
      b.classList.toggle("current", n === i);
    });
    // 预取下一张，电视端解码较慢时也能按时切换
    if (items.length > 1) {
      var pre = new Image();
      pre.src = items[(i + 1) % items.length].getAttribute("data-src");
    }
  }

  function nextIndex() {
    if (mode === "random") {
      if (!queue.length) {
        queue = items.map(function (_, n) { return n; });
        for (var i = queue.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var t = queue[i]; queue[i] = queue[j]; queue[j] = t;
        }
        if (queue.length > 1 && queue[0] === idx) queue.push(queue.shift());
      }
      return queue.shift();
    }
    return (idx + 1) % items.length;
  }

  function startTimer() {
    if (timer) { clearInterval(timer); timer = null; }
    if (!items.length) return;
    if (mode === "single" && !fsOpen) return; // 单张查看不自动切换；全屏时按滚动播放处理
    timer = setInterval(function () { show(nextIndex()); }, INTERVAL);
  }

  function step(delta) {
    show((idx + delta + items.length) % items.length);
    startTimer();
  }

  function activateSection(btn) {
    var sid = btn.getAttribute("data-section");
    sectionBtns.forEach(function (x) {
      x.classList.toggle("active", x === btn);
    });
    lists.forEach(function (l) {
      l.hidden = l.getAttribute("data-section") !== sid;
    });
    listEl = lists.filter(function (l) {
      return l.getAttribute("data-section") === sid;
    })[0] || lists[0];
    items = itemsOf(listEl);
    idx = 0;
    queue = [];
    if (sectionName) sectionName.textContent = btn.textContent.trim();
    show(0);
    syncBgm();
    startTimer();
  }

  function fsElement() {
    return document.fullscreenElement || document.webkitFullscreenElement ||
      document.mozFullScreenElement || document.msFullscreenElement || null;
  }

  function requestFullscreen(el) {
    var fn = el.requestFullscreen || el.webkitRequestFullscreen ||
      el.webkitRequestFullScreen || el.mozRequestFullScreen || el.msRequestFullscreen;
    if (!fn) return;
    try {
      var p = fn.call(el);
      if (p && p.catch) p.catch(function () {}); // 电视浏览器可能不支持，保留页面内全屏浮层
    } catch (e) {}
  }

  function exitFullscreen() {
    var fn = document.exitFullscreen || document.webkitExitFullscreen ||
      document.webkitCancelFullScreen || document.mozCancelFullScreen || document.msExitFullscreen;
    if (!fn) return;
    try {
      var p = fn.call(document);
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  function openFullscreen() {
    if (!fs || fsOpen) return;
    fsEntered = false;
    fsOpen = true;
    fs.hidden = false;
    document.body.classList.add("photo-fs-open");
    show(idx);
    startTimer();
    requestFullscreen(fs);
  }

  function closeFullscreen() {
    if (!fsOpen) return;
    fsOpen = false;
    fsEntered = false;
    if (fs) fs.hidden = true;
    document.body.classList.remove("photo-fs-open");
    if (fsElement()) exitFullscreen();
    startTimer();
  }

  // 只在确实进入过原生全屏后再响应退出；不支持的浏览器保持页面内浮层
  function onFsChange() {
    if (!fsOpen) return;
    if (fsElement()) { fsEntered = true; return; }
    if (fsEntered) closeFullscreen();
  }

  // 列表项点击用事件委托，切换板块后新列表无需重复绑定
  wraps.addEventListener("click", function (e) {
    var item = e.target.closest ? e.target.closest(".photo-item") : null;
    if (!item || !listEl.contains(item)) return;
    var i = items.indexOf(item);
    if (i >= 0) { show(i); startTimer(); }
  });

  sectionBtns.forEach(function (btn) {
    btn.addEventListener("click", function () { activateSection(btn); });
  });

  if (modeBar) {
    modeBar.querySelectorAll(".photo-mode").forEach(function (btn) {
      btn.addEventListener("click", function () {
        mode = btn.getAttribute("data-mode");
        modeBar.querySelectorAll(".photo-mode").forEach(function (x) {
          x.classList.toggle("active", x === btn);
        });
        if (mode === "random") queue = [];
        if (mode === "loop") {
          show(0);
        } else if (mode === "random") {
          show(Math.floor(Math.random() * items.length));
        }
        startTimer();
      });
    });
  }

  var prevBtn = document.getElementById("photo-prev");
  var nextBtn = document.getElementById("photo-next");
  if (prevBtn) prevBtn.addEventListener("click", function () { step(-1); });
  if (nextBtn) nextBtn.addEventListener("click", function () { step(1); });

  if (fsBtn) fsBtn.addEventListener("click", openFullscreen);
  var fsExit = document.getElementById("photo-fs-exit");
  if (fsExit) fsExit.addEventListener("click", closeFullscreen);
  var fsPrev = document.getElementById("photo-fs-prev");
  var fsNext = document.getElementById("photo-fs-next");
  if (fsPrev) fsPrev.addEventListener("click", function () { step(-1); });
  if (fsNext) fsNext.addEventListener("click", function () { step(1); });

  document.addEventListener("fullscreenchange", onFsChange);
  document.addEventListener("webkitfullscreenchange", onFsChange);

  document.addEventListener("keydown", function (e) {
    if (!fsOpen) return;
    if (e.key === "Escape") closeFullscreen();
    else if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "ArrowRight") step(1);
  });

  // 自动全屏从 URL 进入时没有用户手势，按一次遥控器按键后再请求原生全屏
  document.addEventListener("keydown", function () {
    if (fsOpen && !fsElement()) requestFullscreen(fs);
  });

  // 电视 / 大屏可访问 /photos?fullscreen=1（可加 &mode=random）直接进入全屏滚动播放
  var modeParam = (location.search.match(/[?&]mode=(loop|random|single)(?:\b|&|=)/) || [])[1];
  if (modeParam && modeBar) {
    mode = modeParam;
    modeBar.querySelectorAll(".photo-mode").forEach(function (x) {
      x.classList.toggle("active", x.getAttribute("data-mode") === mode);
    });
  }
  syncBgm();
  startTimer();
  if (/[?&](fullscreen|play|slideshow)=1(?:\b|&|=)/.test(location.search)) {
    openFullscreen();
  }
}

// 音乐：按分类列表循环 / 随机 / 单曲播放，支持下载
function initMusic() {
  var app = document.getElementById("music-app");
  var audio = document.getElementById("music-audio");
  var wraps = document.getElementById("music-lists");
  if (!app || !audio || !wraps) return;

  var titleEl = document.getElementById("music-title");
  var descEl = document.getElementById("music-desc");
  var downloadEl = document.getElementById("music-download");
  var sectionName = document.getElementById("music-section-name");
  var bar = document.getElementById("music-section-bar");
  var sectionBtns = bar
    ? Array.prototype.slice.call(bar.querySelectorAll(".music-section")) : [];
  var lists = Array.prototype.slice.call(wraps.querySelectorAll(".music-list"));
  if (!lists.length || !titleEl || !descEl) return;

  var mode = "loop";
  var listEl = lists[0];
  var items = itemsOf(listEl);
  var idx = 0;
  var queue = [];

  // 定时广播：到点切换到计划曲目，时段结束停止并恢复原列表
  var bcastEl = document.getElementById("music-broadcast");
  var bcastTitle = document.getElementById("music-broadcast-title");
  var bcastInfo = document.getElementById("music-broadcast-info");
  var schedules = [];
  var bcast = null;
  var bcastSaved = null;
  var bcastListEl = null;

  function itemsOf(el) {
    return Array.prototype.slice.call(el.querySelectorAll(".music-item"));
  }

  function show(i, autoplay) {
    if (!items.length) return;
    idx = i;
    var item = items[i];
    audio.src = item.getAttribute("data-src");
    titleEl.textContent = item.getAttribute("data-title");
    descEl.textContent = item.getAttribute("data-desc") || "";
    if (downloadEl) downloadEl.href = item.getAttribute("data-download");
    items.forEach(function (x, n) { x.classList.toggle("current", n === i); });
    if (autoplay) {
      var p = audio.play();
      if (p && p.catch) p.catch(function () {
        if (bcast) updateBanner(bcast, "浏览器已拦截自动播放，请点击播放按钮");
      });
    }
  }

  function nextIndex() {
    if (mode === "single") return idx;
    if (mode === "random") {
      if (!queue.length) {
        queue = items.map(function (_, n) { return n; });
        for (var i = queue.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var t = queue[i]; queue[i] = queue[j]; queue[j] = t;
        }
        if (queue.length > 1 && queue[0] === idx) queue.push(queue.shift());
      }
      return queue.shift();
    }
    return (idx + 1) % items.length;
  }

  audio.addEventListener("ended", function () {
    if (mode === "single") return;
    show(nextIndex(), true);
  });

  function setMode(nextMode) {
    mode = nextMode;
    audio.loop = mode === "single";
    if (mode === "random") queue = [];
    document.querySelectorAll(".music-mode").forEach(function (x) {
      x.classList.toggle("active", x.getAttribute("data-mode") === mode);
    });
  }

  function activateSection(btn) {
    var wasPlaying = !audio.paused;
    var sid = btn.getAttribute("data-section");
    sectionBtns.forEach(function (x) { x.classList.toggle("active", x === btn); });
    lists.forEach(function (l) { l.hidden = l.getAttribute("data-section") !== sid; });
    listEl = lists.filter(function (l) {
      return l.getAttribute("data-section") === sid;
    })[0] || lists[0];
    items = itemsOf(listEl);
    idx = 0;
    queue = [];
    if (sectionName) sectionName.textContent = btn.textContent.trim();
    show(0, wasPlaying);
  }

  wraps.addEventListener("click", function (e) {
    var trigger = e.target.closest ? e.target.closest(".music-item-play") : null;
    if (!trigger) return;
    var item = trigger.closest(".music-item");
    if (!item || !listEl.contains(item)) return;
    var i = items.indexOf(item);
    if (i >= 0) show(i, true);
  });

  sectionBtns.forEach(function (btn) {
    if (btn.tagName === "A") return;  // 分类改为链接后由浏览器跳转，不再切换
    btn.addEventListener("click", function () { activateSection(btn); });
  });

  document.querySelectorAll(".music-mode").forEach(function (btn) {
    btn.addEventListener("click", function () { setMode(btn.getAttribute("data-mode")); });
  });

  var prevBtn = document.getElementById("music-prev");
  var nextBtn = document.getElementById("music-next");
  if (prevBtn) prevBtn.addEventListener("click", function () {
    show((idx - 1 + items.length) % items.length, true);
  });
  if (nextBtn) nextBtn.addEventListener("click", function () {
    show(mode === "random" ? nextIndex() : (idx + 1) % items.length, true);
  });

  // ---------- 定时广播 ----------
  function minutesOf(t) {
    var p = String(t || "0:0").split(":");
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  }

  function todayWeekday(d) {
    var w = d.getDay();           // 0=周日
    return w === 0 ? 7 : w;       // ISO: 1=周一 … 7=周日
  }

  function updateBanner(s, hint) {
    if (!bcastEl) return;
    bcastEl.hidden = false;
    if (bcastTitle) bcastTitle.textContent = s.title;
    if (bcastInfo) {
      var parts = [s.start + "–" + s.end];
      if (s.category_name) parts.push(s.category_name + (s.album_name ? " / " + s.album_name : ""));
      if (hint) parts.push(hint);
      bcastInfo.textContent = parts.join(" · ");
    }
  }

  function startBroadcast(s) {
    if (bcast && bcast.id === s.id) { updateBanner(s, ""); return; }
    if (!bcast) {
      bcastSaved = {
        listEl: listEl, idx: idx, mode: mode,
        sectionText: sectionName ? sectionName.textContent : "",
      };
    }
    if (bcastListEl) { bcastListEl.remove(); bcastListEl = null; }
    lists.forEach(function (l) { l.hidden = true; });

    var list = document.createElement("div");
    list.className = "music-list music-list-broadcast";
    list.setAttribute("data-section", "broadcast");
    s.tracks.forEach(function (t, i) {
      var item = document.createElement("div");
      item.className = "music-item";
      item.setAttribute("data-index", i);
      item.setAttribute("data-src", t.url);
      item.setAttribute("data-title", t.title);
      item.setAttribute("data-desc", t.description || "");
      item.setAttribute("data-download", t.download);
      item.innerHTML = '<button type="button" class="music-item-play">' +
        '<span class="music-item-index">' + (i + 1) + '</span>' +
        '<span class="music-item-title"></span>' +
        '<span class="music-item-meta">广播</span></button>' +
        '<a class="btn btn-sm btn-ghost" href="' + t.download + '" download>下载</a>';
      item.querySelector(".music-item-title").textContent = t.title;
      list.appendChild(item);
    });
    wraps.appendChild(list);

    bcastListEl = list;
    bcast = s;
    listEl = list;
    items = itemsOf(list);
    idx = 0;
    queue = [];
    setMode(s.mode);
    if (sectionName) sectionName.textContent = "定时广播 · " + s.title;
    updateBanner(s, "");
    show(0, true);
  }

  function stopBroadcast() {
    if (!bcast) return;
    bcast = null;
    audio.pause();
    if (bcastListEl) { bcastListEl.remove(); bcastListEl = null; }
    lists.forEach(function (l) { l.hidden = false; });
    if (bcastEl) bcastEl.hidden = true;

    var saved = bcastSaved || { listEl: lists[0], idx: 0, mode: "loop", sectionText: "" };
    bcastSaved = null;
    listEl = saved.listEl;
    items = itemsOf(listEl);
    idx = Math.min(saved.idx, Math.max(items.length - 1, 0));
    setMode(saved.mode);
    if (sectionName) sectionName.textContent = saved.sectionText;
    show(idx, false);
    audio.pause();   // 广播结束后保持在暂停状态（show 重新加载了原曲目）
  }

  function evaluate() {
    if (!schedules.length) { if (bcast) stopBroadcast(); return; }
    var d = new Date();
    var wd = todayWeekday(d);
    var now = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
    var active = null;
    for (var i = 0; i < schedules.length; i++) {
      var s = schedules[i];
      if (!s.tracks || !s.tracks.length) continue;
      if (s.weekdays.indexOf(wd) === -1) continue;
      if (now >= minutesOf(s.start) && now < minutesOf(s.end)) { active = s; break; }
    }
    if (active) startBroadcast(active);
    else stopBroadcast();
  }

  function loadSchedules() {
    fetch("/api/music/schedule", { credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        schedules = (d && d.schedules) || [];
        evaluate();
      })
      .catch(function () {});
  }

  loadSchedules();
  setInterval(loadSchedules, 60000);
  setInterval(evaluate, 15000);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) loadSchedules();
  });

  setMode("loop");
}

// 后台音乐：所属专辑下拉按所属分类联动（仅显示该分类下的专辑）
function initMusicAlbumSelects() {
  var forms = document.querySelectorAll("form[data-album-filter]");
  Array.prototype.forEach.call(forms, function (form) {
    var cat = form.querySelector('select[name="category_id"]');
    var album = form.querySelector('select[name="album_id"]');
    if (!cat || !album) return;
    var opts = Array.prototype.slice.call(album.querySelectorAll("option[data-cat]"));
    var none = album.querySelector('option[value="0"]');

    function sync() {
      var cid = cat.value;
      opts.forEach(function (o) {
        var match = o.getAttribute("data-cat") === cid;
        o.hidden = !match;
        o.disabled = !match;
        if (!match && o.selected && none) none.selected = true;
      });
    }

    cat.addEventListener("change", sync);
    sync();
  });
}

