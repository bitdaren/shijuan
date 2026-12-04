/* 拾卷 · 首页与书籍详情页共用工具
 * 封面为纯 SVG 生成（离线可用、不占网站空间），主题偏好存在本机 localStorage。
 */
window.SHIJUAN = (function () {
  "use strict";

  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  /* 作者国家前缀：填了就返回「【美国】」，留空返回空串。
     2026-12-03 规则：作者为空时国家也不显示，避免只剩「【中国】」这种孤零零的前缀。
     首页书卡/详情页/标签页/搜索页/SVG 封面共用这一套规则。 */
  function countryPrefix(b) {
    var author = String(b.author == null ? "" : b.author).trim();
    if (!author) return "";
    var country = String(b.country == null ? "" : b.country).trim();
    return country ? "【" + country + "】" : "";
  }
  /* 作者显示文本 = 国家前缀 + 作者名，调用处再统一 esc 转义 */
  function authorText(b) {
    return countryPrefix(b) + String(b.author == null ? "" : b.author).trim();
  }

  /* ── 封面生成：每本书按配色与版式画一张 300×420 的 SVG ── */
  function coverURI(b) {
    var c1 = b.c1, c2 = b.c2, st = b.style;
    var n = Array.from(b.title).length;
    var size = n <= 4 ? 46 : n <= 5 ? 40 : n <= 6 ? 35 : n <= 7 ? 31 : 27;
    /* 英文名不是必填项：上传表格若不设这一列，封面照样生成、只是略过这行小字 */
    var orig = String(b.orig == null ? "" : b.orig);
    if (orig.length > 30) orig = orig.slice(0, 29) + "…";
    var deco = "";

    if (st === 0) {
      for (var i = 0; i < 6; i++) {
        deco += '<circle cx="252" cy="118" r="' + (26 + i * 22) + '" fill="none" stroke="' + c2 + '" stroke-opacity="' + (0.30 - i * 0.035) + '" stroke-width="1.2"/>';
      }
      deco += '<circle cx="252" cy="118" r="12" fill="' + c2 + '" fill-opacity=".38"/>';
    } else if (st === 1) {
      for (var j = 0; j < 9; j++) {
        deco += '<rect x="' + (44 + j * 26) + '" y="118" width="9" height="190" fill="' + c2 + '" fill-opacity="' + (0.07 + (j % 3) * 0.045) + '"/>';
      }
      deco += '<path d="M40 300 Q150 250 260 300" fill="none" stroke="' + c2 + '" stroke-opacity=".45" stroke-width="1.3"/>';
    } else if (st === 2) {
      for (var k = 0; k < 8; k++) {
        deco += '<path d="M' + (-60 + k * 48) + ' 420 L' + (100 + k * 48) + ' 100" stroke="' + c2 + '" stroke-opacity=".10" stroke-width="14"/>';
      }
      deco += '<path d="M150 108 l38 38 -38 38 -38 -38 z" fill="none" stroke="' + c2 + '" stroke-opacity=".45" stroke-width="1.3"/>';
      deco += '<path d="M150 126 l20 20 -20 20 -20 -20 z" fill="' + c2 + '" fill-opacity=".20"/>';
    } else {
      deco += '<circle cx="150" cy="205" r="96" fill="' + c2 + '" fill-opacity=".10"/>';
      deco += '<circle cx="150" cy="205" r="96" fill="none" stroke="' + c2 + '" stroke-opacity=".4" stroke-width="1"/>';
      deco += '<circle cx="150" cy="205" r="72" fill="none" stroke="' + c2 + '" stroke-opacity=".22" stroke-width="1" stroke-dasharray="3 7"/>';
      for (var m = 0; m < 12; m++) {
        var a = m * Math.PI / 6;
        deco += '<circle cx="' + (150 + Math.cos(a) * 78).toFixed(1) + '" cy="' + (205 + Math.sin(a) * 78).toFixed(1) + '" r="1.8" fill="' + c2 + '" fill-opacity=".6"/>';
      }
    }

    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="420" viewBox="0 0 300 420">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + c1 + '"/><stop offset=".55" stop-color="' + c1 + '"/><stop offset="1" stop-color="#1d1a18"/></linearGradient></defs>' +
      '<rect width="300" height="420" fill="url(#g)"/>' +
      deco +
      '<rect x="22" y="22" width="256" height="376" fill="none" stroke="#fff8ec" stroke-opacity=".34" stroke-width="1"/>' +
      '<rect x="27" y="27" width="246" height="366" fill="none" stroke="#fff8ec" stroke-opacity=".13" stroke-width="1"/>' +
      '<rect x="0" y="0" width="15" height="420" fill="#000" fill-opacity=".18"/>' +
      '<line x1="18" y1="0" x2="18" y2="420" stroke="#fff8ec" stroke-opacity=".28" stroke-width="1"/>' +
      '<text x="150" y="66" text-anchor="middle" font-size="10" letter-spacing="4" fill="#fff8ec" fill-opacity=".78" font-family="Georgia,serif">SHIJUAN INDEX</text>' +
      '<line x1="112" y1="80" x2="188" y2="80" stroke="' + c2 + '" stroke-opacity=".7" stroke-width="1"/>' +
      '<text x="150" y="212" text-anchor="middle" font-size="' + size + '" font-weight="700" fill="#fffaf1" font-family="Songti SC,STSong,SimSun,serif" letter-spacing="1">' + esc(b.title) + '</text>' +
      (orig ? '<text x="150" y="240" text-anchor="middle" font-size="10.5" font-style="italic" fill="' + c2 + '" fill-opacity=".95" font-family="Georgia,serif">' + esc(orig) + '</text>' : '') +
      '<line x1="96" y1="318" x2="204" y2="318" stroke="#fff8ec" stroke-opacity=".35" stroke-width="1"/>' +
      '<text x="150" y="348" text-anchor="middle" font-size="13" fill="#fffaf1" fill-opacity=".95" font-family="Songti SC,STSong,SimSun,serif" letter-spacing="1">' + esc(authorText(b)) + '</text>' +
      '</svg>';
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  var coverCache = {};
  function cover(b) {
    if (!coverCache[b.id]) coverCache[b.id] = coverURI(b);
    return coverCache[b.id];
  }

  /* ── 封面外链：Books 里填了 cover 就用图床图片；
        留空、或者图加载失败，一律回退到上面程序生成的 SVG，保证不出现裂图。 ── */
  function coverImg(b) {
    var alt = esc(b.title + " 封面");
    var fallback = cover(b);
    var url = String(b.cover == null ? "" : b.cover).trim();
    if (!url) return '<img src="' + fallback + '" alt="' + alt + '" loading="lazy">';
    return '<img src="' + esc(url) + '" alt="' + alt + '" loading="lazy" ' +
      'referrerpolicy="no-referrer" data-fallback="' + esc(fallback) + '" ' +
      'onerror="this.onerror=null;this.src=this.dataset.fallback">';
  }

  function applyCover(img, b) {
    if (!img) return;
    var fallback = cover(b);
    var url = String(b.cover == null ? "" : b.cover).trim();
    img.alt = b.title + " 封面";
    img.onerror = function () { this.onerror = null; this.src = fallback; };
    if (url) img.setAttribute("referrerpolicy", "no-referrer");
    img.src = url || fallback;
  }

  var ICON = {
    moon: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    external: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    arrowLeft: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    arrowRight: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
  };

  /* ── 深浅色：两个页面共用同一份偏好 ── */
  function getTheme() {
    try { return localStorage.getItem("shijuan_theme") || "light"; }
    catch (e) { return "light"; }
  }
  function applyTheme(theme, btn) {
    document.documentElement.setAttribute("data-theme", theme);
    if (btn) btn.innerHTML = theme === "dark" ? ICON.sun : ICON.moon;
    try { localStorage.setItem("shijuan_theme", theme); } catch (e) { /* 忽略 */ }
  }

  /* ── 提示与复制提取码 ── */
  function toast(msg) {
    var t = document.querySelector("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove("show"); }, 2800);
  }
  function fallbackCopy(text, okMsg) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); toast(okMsg); }
    catch (e) { toast("复制失败，请手动记下：" + text); }
    document.body.removeChild(ta);
  }
  function copyText(text, okMsg) {
    if (!text) { toast("这里还没有内容可复制"); return; }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, function () { fallbackCopy(text, okMsg); });
    } else {
      fallbackCopy(text, okMsg);
    }
  }

  return {
    esc: esc, authorText: authorText, countryPrefix: countryPrefix, cover: cover, coverImg: coverImg, applyCover: applyCover, ICON: ICON,
    getTheme: getTheme, applyTheme: applyTheme,
    toast: toast, copyText: copyText
  };
})();
