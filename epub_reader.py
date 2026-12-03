"""离线 EPUB 在线阅读解析（仅标准库）。

EPUB 本质是 zip：container.xml 指向 OPF，OPF 的 spine 给出章节顺序。
本模块按 spine 输出章节 HTML，并把章节里的相对链接改写到本站路由；
资源 URL 直接映射 zip 内路径（/ebooks/<id>/asset/<zip 内路径>），
因此在章节里引用 ../images/a.png 这类相对路径也能正确解析。
"""
import posixpath
import re
import zipfile
from urllib.parse import quote, unquote
from xml.etree import ElementTree as ET

CHAPTER_TYPES = {
    "application/xhtml+xml", "text/html", "application/xml",
}

_ASSET_MIME = {
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
    ".gif": "image/gif", ".webp": "image/webp", ".svg": "image/svg+xml",
    ".bmp": "image/bmp", ".ico": "image/x-icon",
    ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf",
    ".otf": "font/otf", ".eot": "application/vnd.ms-fontobject",
    ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".m4a": "audio/mp4",
    ".ogg": "audio/ogg", ".webm": "video/webm",
    ".xml": "application/xml", ".ncx": "application/x-dtbncx+xml",
    ".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8",
    ".xhtml": "application/xhtml+xml; charset=utf-8",
}

_SCRIPT_RE = re.compile(r"<script\b[^>]*>.*?</script\s*>", re.I | re.S)
_IFRAME_RE = re.compile(r"<iframe\b[^>]*>.*?</iframe\s*>", re.I | re.S)
_META_REFRESH_RE = re.compile(r"<meta\b[^>]*http-equiv\s*=\s*[\"']?refresh[^>]*>", re.I)
_ON_ATTR_RE = re.compile(r"\s+on[a-z0-9_-]+\s*=\s*(\"[^\"]*\"|'[^']*'|[^\s>]+)", re.I)
_JS_URL_RE = re.compile(r"(\b(?:xlink:)?(?:href|src)\s*=\s*)([\"'])\s*javascript:[^\"']*\2", re.I)
_URL_ATTR_RE = re.compile(r"(\b(?:xlink:)?(?:href|src|poster)\s*=\s*)([\"'])([^\"']*)\2", re.I)

_READER_STYLE = """<style>
html, body { margin: 0; padding: 14px 18px; line-height: 1.75;
  font-family: "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", serif;
  color: #1f2430; background: #fff; word-wrap: break-word; }
img, svg, video { max-width: 100%; height: auto; }
pre { white-space: pre-wrap; }
table { max-width: 100%; }
</style>"""


class EpubError(Exception):
    pass


def _local(tag):
    return str(tag).rsplit("}", 1)[-1].lower()


def _attr(el, name):
    for key, value in el.attrib.items():
        if _local(key) == name:
            return value
    return ""


def _resolve(base_dir, href):
    """把 zip 内相对路径解析为规范路径（去掉锚点与开头的 /）。"""
    href = unquote((href or "").split("#", 1)[0])
    if not href:
        return ""
    return posixpath.normpath(posixpath.join(base_dir, href)).lstrip("/")


def _decode(raw):
    for encoding in ("utf-8-sig", "utf-8", "gb18030", "latin-1"):
        try:
            return raw.decode(encoding)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", "ignore")


def sanitize_html(html):
    """移除脚本、iframe、事件属性与 javascript: 链接，保留正文与样式。"""
    html = _SCRIPT_RE.sub("", html)
    html = _IFRAME_RE.sub("", html)
    html = _META_REFRESH_RE.sub("", html)
    html = _JS_URL_RE.sub(r"\1\2#\2", html)
    html = _ON_ATTR_RE.sub("", html)
    return html


def _inject_style(html):
    if re.search(r"</head\s*>", html, re.I):
        return re.sub(r"</head\s*>", _READER_STYLE + "</head>", html, count=1, flags=re.I)
    return _READER_STYLE + html


class EpubBook:
    def __init__(self, file_path, ebook_id):
        self.path = file_path
        self.eid = int(ebook_id)
        try:
            with zipfile.ZipFile(self.path) as zf:
                self.names = set(zf.namelist())
                self.opf_path, self.opf_dir, self.manifest, spine_ids, self.title = self._parse_opf(zf)
                self.labels = self._parse_toc(zf)
        except zipfile.BadZipFile as exc:
            raise EpubError("EPUB 文件不是有效的 zip 包") from exc

        self.chapters = []
        for idref in spine_ids:
            item = self.manifest.get(idref)
            if not item or item["media_type"] not in CHAPTER_TYPES:
                continue
            full = _resolve(self.opf_dir, item["href"])
            if full in self.names:
                self.chapters.append({"path": full, "title": self.labels.get(full, "")})
        if not self.chapters:
            for item in self.manifest.values():
                full = _resolve(self.opf_dir, item["href"])
                if full in self.names and (
                    item["media_type"] in CHAPTER_TYPES
                    or full.lower().endswith((".xhtml", ".html", ".htm"))
                ):
                    self.chapters.append({"path": full, "title": self.labels.get(full, "")})
        if not self.chapters:
            raise EpubError("EPUB 中没有可阅读的章节")
        self.doc_index = {c["path"]: i for i, c in enumerate(self.chapters)}
        for i, chapter in enumerate(self.chapters):
            if not chapter["title"]:
                chapter["title"] = f"第 {i + 1} 章"

    # ---------- 解析 ----------

    def _parse_opf(self, zf):
        opf_path = ""
        try:
            container = ET.fromstring(zf.read("META-INF/container.xml"))
            for el in container.iter():
                if _local(el.tag) == "rootfile":
                    opf_path = _attr(el, "full-path").lstrip("/")
                    if opf_path:
                        break
        except (KeyError, ET.ParseError):
            pass
        if not opf_path:
            opf_path = next((n for n in zf.namelist() if n.lower().endswith(".opf")), "")
        if not opf_path or opf_path not in zf.namelist():
            raise EpubError("不是有效的 EPUB（缺少 OPF）")

        try:
            root = ET.fromstring(zf.read(opf_path))
        except ET.ParseError as exc:
            raise EpubError("EPUB 的 OPF 无法解析") from exc

        manifest, spine_ids, title = {}, [], ""
        for el in root.iter():
            name = _local(el.tag)
            if name == "item":
                item_id = _attr(el, "id")
                href = _attr(el, "href")
                if item_id and href:
                    manifest[item_id] = {
                        "href": href,
                        "media_type": _attr(el, "media-type").lower(),
                        "properties": _attr(el, "properties").lower(),
                    }
            elif name == "itemref":
                idref = _attr(el, "idref")
                if idref:
                    spine_ids.append(idref)
            elif name == "title" and not title:
                title = "".join(el.itertext()).strip()
        return opf_path, posixpath.dirname(opf_path), manifest, spine_ids, title

    def _parse_toc(self, zf):
        labels = {}
        nav = next((it for it in self.manifest.values() if "nav" in it["properties"]), None)
        if nav:
            try:
                root = ET.fromstring(zf.read(_resolve(self.opf_dir, nav["href"])))
                for el in root.iter():
                    if _local(el.tag) == "a":
                        href = _attr(el, "href")
                        text = "".join(el.itertext()).strip()
                        if href and text:
                            labels.setdefault(_resolve(self.opf_dir, href), text)
            except (KeyError, ET.ParseError):
                pass

        ncx = next(
            (it for it in self.manifest.values()
             if it["media_type"] == "application/x-dtbncx+xml"), None,
        )
        if ncx:
            try:
                root = ET.fromstring(zf.read(_resolve(self.opf_dir, ncx["href"])))
                for point in root.iter():
                    if _local(point.tag) != "navpoint":
                        continue
                    label, src = "", ""
                    for child in point:
                        if _local(child.tag) == "navlabel":
                            label = "".join(child.itertext()).strip()
                        elif _local(child.tag) == "content":
                            src = _attr(child, "src")
                    if src and label:
                        labels.setdefault(_resolve(self.opf_dir, src), label)
            except (KeyError, ET.ParseError):
                pass
        return labels

    # ---------- 输出 ----------

    def chapter_title(self, index):
        return self.chapters[index]["title"]

    def read_chapter(self, index):
        chapter = self.chapters[index]
        with zipfile.ZipFile(self.path) as zf:
            raw = zf.read(chapter["path"])
        html = sanitize_html(_decode(raw))
        html = self._rewrite_urls(html, chapter["path"])
        return chapter["title"], _inject_style(html)

    def _rewrite_urls(self, html, chapter_path):
        base_dir = posixpath.dirname(chapter_path)

        def repl(match):
            prefix, quote_char, value = match.group(1), match.group(2), match.group(3)
            low = value.strip()
            if not low or low.startswith(("#", "//", "data:", "http:", "https:",
                                           "mailto:", "tel:", "javascript:")):
                return match.group(0)
            fragment = ""
            if "#" in low:
                low, fragment = low.split("#", 1)
            full = _resolve(base_dir, low)
            if not full or full not in self.names:
                return match.group(0)
            if full in self.doc_index:
                url = f"/ebooks/{self.eid}/chapter/{self.doc_index[full]}"
            else:
                url = f"/ebooks/{self.eid}/asset/{quote(full, safe='/')}"
            if fragment:
                url += "#" + quote(fragment, safe="")
            return f"{prefix}{quote_char}{url}{quote_char}"

        return _URL_ATTR_RE.sub(repl, html)

    def read_asset(self, rel_path):
        rel = posixpath.normpath(unquote(rel_path or "").lstrip("/"))
        if not rel or rel.startswith("..") or rel not in self.names:
            raise KeyError(rel_path)
        with zipfile.ZipFile(self.path) as zf:
            data = zf.read(rel)
        ext = posixpath.splitext(rel)[1].lower()
        if ext in (".html", ".htm", ".xhtml"):
            # 非 spine 章节同样做清洗，避免直接访问资源 URL 时执行脚本
            data = _inject_style(sanitize_html(_decode(data))).encode("utf-8")
            return data, "text/html; charset=utf-8"
        return data, _ASSET_MIME.get(ext, "application/octet-stream")
