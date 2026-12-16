/* 拾卷 · 书籍详情页逻辑
 * 每本书有独立网址 book.html?id=xxx，首页书卡在新标签页打开这里。
 */
(function () {
  "use strict";

  var C = window.SHIJUAN;
  var BOOKS = window.SHIJUAN_BOOKS || [];
  var $ = function (s) { return document.querySelector(s); };
  var esc = C.esc;
  var PAGE_SIZE = 50;

  function byNewest(a, b) {
    var d = String(b.added || "").localeCompare(String(a.added || ""));
    return d || BOOKS.indexOf(a) - BOOKS.indexOf(b);
  }
  var sorted = BOOKS.slice().sort(byNewest);

  function getBookId() {
    var id = "";
    try { id = new URL(window.location.href).searchParams.get("id") || ""; }
    catch (e) { /* 忽略 */ }
    if (!id && window.location.hash.indexOf("#book/") === 0) {
      id = window.location.hash.slice(6);
      try { id = decodeURIComponent(id); } catch (e) { /* 保持原样 */ }
    }
    return id;
  }

  /* ── 下载区：网盘分区 → 格式明细 ──
     八个网盘、八种格式的显示顺序在这里固定，与 books.js 里数组的先后无关；
     某网盘一条链接都没有就整块不出现，某格式没链接就不占位、不补齐。 */
  var PANS = [
    { name: "夸克网盘", short: "夸", color: "#d9693f" },
    { name: "百度网盘", short: "百", color: "#3c6fc4" },
    { name: "UC网盘", short: "UC", color: "#c08a2e" },
    { name: "阿里云盘", short: "阿", color: "#2f8d86" },
    { name: "迅雷网盘", short: "迅", color: "#4a72b8" },
    { name: "123网盘", short: "123", color: "#7b5cc4" },
    { name: "光鸭网盘", short: "光", color: "#b07a3c" },
    { name: "移动云盘", short: "移", color: "#4a8d63" }
  ];
  var FORMATS = ["PDF", "TXT", "EPUB", "MOBI", "DOCX", "AZW3", "压缩包", "CHM"];

  function panRank(name) {
    for (var i = 0; i < PANS.length; i++) if (PANS[i].name === name) return i;
    return PANS.length;
  }
  function panMeta(name) {
    var i = panRank(name);
    return i < PANS.length ? PANS[i] : { name: name, short: String(name).slice(0, 2), color: "#8a7f72" };
  }
  function fmtRank(f) {
    var i = FORMATS.indexOf(f);
    return i === -1 ? FORMATS.length : i;
  }

  /* 一条格式明细：格式名 → 该网盘该格式的下载链接 → 提取码 / 复制 / 前往 */
  function formatRowHTML(row) {
    var l = row.link, i = row.i;
    var url = String(l.url || "").trim();
    var label = url ? url.replace(/^https?:\/\//, "") : "链接待配置";
    var codeHTML = l.code
      ? '<span class="dl-code">提取码 <b>' + esc(l.code) + '</b></span>' +
        '<button class="dl-icon" data-copy="' + i + '" title="复制提取码" aria-label="复制提取码">' + C.ICON.copy + '</button>'
      : '<span class="dl-code-none">无需提取码</span>';
    return '<div class="dl-row">' +
      '<span class="dl-fmt">' + esc((l.format || "其他") + "格式：") + '</span>' +
      '<div class="dl-target">' +
        '<button class="dl-link" data-open-pan="' + i + '" title="' + esc(url || "链接待配置") + '">' +
          esc(label) +
        '</button>' +
      '</div>' +
      '<div class="dl-actions">' + codeHTML +
        '<button class="dl-icon" data-open-pan="' + i + '" title="前往网盘" aria-label="前往网盘">' + C.ICON.external + '</button>' +
      '</div>' +
    '</div>';
  }

  function downloadsHTML(b) {
    var rows = b.links.map(function (l, i) { return { link: l, i: i }; });
    if (!rows.length) return '<div class="dl-empty">这本书暂时还没有可用的网盘链接。</div>';

    var byPan = {};
    rows.forEach(function (row) {
      var p = row.link.pan || "其他";
      (byPan[p] = byPan[p] || []).push(row);
    });
    var names = Object.keys(byPan).sort(function (a, c) {
      return panRank(a) - panRank(c) || a.localeCompare(c, "zh");
    });

    return names.map(function (name) {
      var meta = panMeta(name);
      var list = byPan[name].slice().sort(function (a, c) {
        return fmtRank(a.link.format) - fmtRank(c.link.format) ||
          String(a.link.format || "").localeCompare(String(c.link.format || ""), "zh");
      });
      return '<section class="dl-group">' +
        '<div class="dl-group-head">' +
          '<span class="dl-badge" style="background:' + esc(meta.color) + '">' + esc(meta.short) + '</span>' +
          '<h2>' + esc(name) + '</h2>' +
          '<span class="dl-group-line"></span>' +
          '<span class="dl-group-count">' + list.length + ' 项</span>' +
        '</div>' +
        '<div class="dl-rows">' + list.map(formatRowHTML).join("") + '</div>' +
      '</section>';
    }).join("");
  }

  function infoHTML(b) {
    /* 详情页只保留：书名、中文作者名（以表格里的作者列为准）、简介、标签、网盘渠道。
       英文名、英文作者、出版年份、各项目录信息、渠道引导文案均已移除。
       标签单独成行，打上几个显示几个，每个都能点进对应的标签书籍页，不补齐到 10 个。 */
    var tags = b.tags || [];
    var tagLinks = tags.map(function (t) {
      var slug = window.SHIJUAN_TAGS ? window.SHIJUAN_TAGS.slugFor(t) : t;
      return '<a href="tag.html?t=' + encodeURIComponent(slug) + '">' + esc(t) + '</a>';
    }).join("");
    /* 没挂任何标签的书，在网站里归到置顶的「暂未分类」，详情页也给个入口 */
    if (!tagLinks && window.SHIJUAN_TAGS) {
      tagLinks = '<a class="uncat-link" href="tag.html?t=' +
        encodeURIComponent(window.SHIJUAN_TAGS.slugFor("暂未分类")) + '">暂未分类</a>';
    }
    var tagRow = tagLinks
      ? '<div class="m-tags"><span class="m-tags-label">标签</span>' + tagLinks + '</div>'
      : "";

    return '<h1 class="m-title">' + esc(b.title) + '</h1>' +
      '<p class="m-author">' + esc(C.authorText(b)) + '</p>' +
      '<p class="m-intro">' + esc(b.intro) + '</p>' +
      tagRow +
      '<div class="dl-list">' + downloadsHTML(b) + '</div>' +
      '<p class="m-disclaimer">资源链接由第三方网盘提供，本站仅做索引，不存储、不分发文件。链接失效可换其他渠道。</p>';
  }

  function render(b, index) {
    document.title = b.title + " · 拾卷";
    $("#crumbTitle").textContent = b.title;
    C.applyCover($("#dCover"), b);
    var coverNote = $("#coverNote");
    if (coverNote) {
      coverNote.textContent = String(b.cover == null ? "" : b.cover).trim()
        ? "封面图片来自外部图床 · 仅供书目识别"
        : "封面由本站程序生成 · 仅供书目识别";
    }
    $("#detailInfo").innerHTML = infoHTML(b);

    // 回到书库时，直接落在这本书所在的那一页
    var page = Math.floor(index / PAGE_SIZE) + 1;
    $("#backLink").href = "index.html" + (page > 1 ? "?p=" + page : "") + "#catalog";

    var prev = sorted[index - 1], next = sorted[index + 1];
    var prevEl = $("#prevBook"), nextEl = $("#nextBook");
    if (prev) {
      prevEl.href = "book.html?id=" + encodeURIComponent(prev.id);
      prevEl.classList.remove("disabled");
      prevEl.querySelector("strong").textContent = prev.title;
    } else {
      prevEl.removeAttribute("href"); prevEl.classList.add("disabled");
      prevEl.querySelector("strong").textContent = "已经是最新一本";
    }
    if (next) {
      nextEl.href = "book.html?id=" + encodeURIComponent(next.id);
      nextEl.classList.remove("disabled");
      nextEl.querySelector("strong").textContent = next.title;
    } else {
      nextEl.removeAttribute("href"); nextEl.classList.add("disabled");
      nextEl.querySelector("strong").textContent = "已经是最后一本";
    }
  }

  function notFound() {
    $("#crumbTitle").textContent = "未找到这本书";
    $("#detailBody").innerHTML =
      '<div class="detail-missing"><h1>没有找到这本书</h1>' +
      '<p>链接可能已经失效，或者书目里已经没有这一册了。</p>' +
      '<a class="btn btn-ghost" href="index.html#catalog">返回最新入库</a></div>';
  }

  function bind(b) {
    $("#detailInfo").addEventListener("click", function (e) {
      var go = e.target.closest("[data-open-pan]");
      if (go) {
        var l = b.links[Number(go.dataset.openPan)];
        if (!l) return;
        if (l.url && !l.demo) {
          window.open(l.url, "_blank", "noopener,noreferrer");
          C.toast("已打开 " + l.pan + " · " + (l.format || "") + (l.code ? " · 提取码 " + l.code : ""));
        } else {
          C.toast("演示链接 · 把 books.js 里该条目的 demo 改为 false 即可跳转");
        }
        return;
      }
      var cp = e.target.closest("[data-copy]");
      if (cp) {
        var link = b.links[Number(cp.dataset.copy)];
        if (link) C.copyText(link.code, "提取码 " + link.code + " 已复制");
      }
    });

    var theme = C.getTheme();
    C.applyTheme(theme, $("#themeBtn"));
    $("#themeBtn").addEventListener("click", function () {
      theme = theme === "dark" ? "light" : "dark";
      C.applyTheme(theme, $("#themeBtn"));
    });
    window.addEventListener("storage", function (e) {
      if (e.key === "shijuan_theme" && e.newValue) {
        theme = e.newValue;
        C.applyTheme(theme, $("#themeBtn"));
      }
    });
  }

  function init() {
    if (!BOOKS.length) { notFound(); return; }
    var id = getBookId();
    var index = -1;
    for (var i = 0; i < sorted.length; i++) {
      if (sorted[i].id === id) { index = i; break; }
    }
    if (index === -1) { notFound(); return; }
    var b = sorted[index];
    render(b, index);
    bind(b);
  }

  init();
})();
