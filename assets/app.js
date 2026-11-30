/* 拾卷 · 首页交互逻辑
 * 书库固定按 added（入库日期）倒序，每页 50 册；书籍详情在独立页面中打开。
 * 搜索已独立到 search.html，由 assets/searchcore.js 统一接管所有页面的搜索框。
 * 本站不存储任何电子书文件，links 配置见 assets/books.js 顶部注释。
 */
(function () {
  "use strict";

  var C = window.SHIJUAN;
  var BOOKS = window.SHIJUAN_BOOKS || [];
  var PAGE_SIZE = 50;
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var esc = C.esc;

  var state = {
    view: "grid",
    page: 1,
    theme: C.getTheme()
  };

  try {
    localStorage.removeItem("shijuan_shelf"); /* 清理旧版遗留的收藏数据 */
    if (localStorage.getItem("shijuan_view") === "list") state.view = "list";
  } catch (e) { /* 忽略 */ }

  /* 固定按入库日期倒序：新书永远在前，翻页只是顺着这个队列往后走。
     以后往 books.js 加书，只要填对 added，不用管数组顺序。 */
  function byNewest(a, b) {
    var d = String(b.added || "").localeCompare(String(a.added || ""));
    return d || BOOKS.indexOf(a) - BOOKS.indexOf(b);
  }

  /* 首页只负责「最新入库」的顺序；检索与排序都在独立的搜索结果页完成，
     避免两处规则不一致。 */
  function filtered() {
    return BOOKS.slice().sort(byNewest);
  }

  /* ─────────── 渲染 ─────────── */
  /* 网格视图只显示封面、书名、作者；列表视图额外在中间区域显示一段简介。
     简介超长由 CSS 按固定行数截断并以省略号结尾，不在 JS 里切字。 */
  function cardHTML(b, i) {
    var coverHTML = '<div class="cover-wrap">' + C.coverImg(b) + '</div>';
    var meta =
      '<div class="book-meta"><h3 class="book-title">' + esc(b.title) + '</h3>' +
      '<p class="book-author">' + esc(C.authorText(b)) + '</p></div>';
    var intro = state.view === "list"
      ? '<p class="book-intro">' + esc(b.intro || "") + '</p>'
      : "";
    return '<a class="book-card" data-id="' + esc(b.id) + '" href="book.html?id=' + encodeURIComponent(b.id) + '" ' +
      'target="_blank" rel="noopener noreferrer" title="在新标签页打开《' + esc(b.title) + '》" ' +
      'style="animation-delay:' + Math.min(i, 11) * 25 + 'ms">' +
      coverHTML + meta + intro + '</a>';
  }

  /* 页码窗口：页数少时全列，页数多时保留首尾与当前页附近，中间用省略号。 */
  function pageNumbers(cur, total) {
    if (total <= 7) {
      var all = [];
      for (var p = 1; p <= total; p++) all.push(p);
      return all;
    }
    var keep = {};
    keep[1] = keep[total] = true;
    for (var k = cur - 2; k <= cur + 2; k++) {
      if (k >= 1 && k <= total) keep[k] = true;
    }
    var out = [], last = 0;
    for (var n = 1; n <= total; n++) {
      if (!keep[n]) continue;
      if (n - last > 1) out.push("…");
      out.push(n);
      last = n;
    }
    return out;
  }

  function renderPager(totalBooks, pages) {
    var wrap = $("#pager");
    wrap.hidden = totalBooks === 0;
    if (!totalBooks) return;

    var cur = state.page;
    var nums = pageNumbers(cur, pages).map(function (n) {
      if (n === "…") return '<span class="pager-ellipsis">…</span>';
      return '<button type="button" class="pager-num' + (n === cur ? " active" : "") +
        '" data-go="' + n + '"' + (n === cur ? ' aria-current="page"' : "") + '>' + n + '</button>';
    }).join("");

    var disabled = function (on) { return on ? " disabled" : ""; };
    wrap.innerHTML =
      '<p class="pager-summary">共 <b>' + totalBooks + '</b> 册 · 每页 ' + PAGE_SIZE +
      ' 册 · 分 <b>' + pages + '</b> 页 · 当前第 <b>' + cur + '</b> 页</p>' +
      '<div class="pager-row">' +
      '<div class="pager-btns">' +
      '<button type="button" class="pager-edge" data-go="1"' + disabled(cur === 1) + '>首页</button>' +
      '<button type="button" class="pager-edge" data-go="prev"' + disabled(cur === 1) + '>' + C.ICON.arrowLeft + ' 上一页</button>' +
      '<span class="pager-nums">' + nums + '</span>' +
      '<button type="button" class="pager-edge" data-go="next"' + disabled(cur === pages) + '>下一页 ' + C.ICON.arrowRight + '</button>' +
      '<button type="button" class="pager-edge" data-go="last"' + disabled(cur === pages) + '>尾页</button>' +
      '</div>' +
      // novalidate：越界页码交给下面的 JS 夹取并提示，别被浏览器原生验证静默拦掉
      '<form class="pager-jump" id="jumpForm" novalidate>' +
      '<label for="jumpInput">跳至</label>' +
      '<input id="jumpInput" type="number" min="1" max="' + pages + '" step="1" value="' + cur + '" ' +
      'inputmode="numeric" aria-label="输入页码">' +
      '<span>页</span><button type="submit">前往</button>' +
      '</form>' +
      '</div>';
  }

  function render() {
    var list = filtered();
    var pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (state.page > pages) state.page = pages;
    if (state.page < 1) state.page = 1;

    var start = (state.page - 1) * PAGE_SIZE;
    var shown = list.slice(start, start + PAGE_SIZE);
    var grid = $("#bookGrid");
    grid.className = "book-grid" + (state.view === "list" ? " list-view" : "");
    grid.innerHTML = shown.map(cardHTML).join("");

    $("#emptyState").hidden = list.length !== 0;
    renderPager(list.length, pages);
    syncPageURL();
  }

  /* 把页码写进地址栏，刷新/分享时仍能停在同一页（file:// 下静默跳过） */
  function syncPageURL() {
    try {
      var u = new URL(window.location.href);
      if (state.page > 1) u.searchParams.set("p", state.page);
      else u.searchParams.delete("p");
      window.history.replaceState(null, "", u.pathname + u.search + u.hash);
    } catch (e) { /* file:// 或旧浏览器不支持，忽略 */ }
  }

  function goToPage(n, pages, scroll) {
    n = Math.max(1, Math.min(pages, n));
    if (n === state.page) { if (scroll) scrollToCatalog(); return; }
    state.page = n;
    render();
    if (scroll) scrollToCatalog();
  }

  function scrollToCatalog() {
    var el = $("#catalog");
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ─────────── 事件 ─────────── */
  function bind() {
    // 搜索框由 assets/searchcore.js 统一接管：联想下拉 + 回车进入 search.html

    $$(".view-switch button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.view = btn.dataset.view;
        try { localStorage.setItem("shijuan_view", state.view); } catch (e) { /* 忽略 */ }
        $$(".view-switch button").forEach(function (b) { b.classList.toggle("active", b === btn); });
        render();
        scrollToCatalog();
      });
    });

    $("#pager").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-go]");
      if (!btn || btn.disabled) return;
      var pages = Math.max(1, Math.ceil(filtered().length / PAGE_SIZE));
      var v = btn.dataset.go;
      var target = v === "prev" ? state.page - 1
        : v === "next" ? state.page + 1
          : v === "last" ? pages
            : parseInt(v, 10);
      goToPage(target, pages, true);
    });

    $("#pager").addEventListener("submit", function (e) {
      if (e.target.id !== "jumpForm") return;
      e.preventDefault();
      var pages = Math.max(1, Math.ceil(filtered().length / PAGE_SIZE));
      var raw = $("#jumpInput").value.trim();
      var n = parseInt(raw, 10);
      if (isNaN(n)) { C.toast("请输入页码（1 – " + pages + "）"); return; }
      if (n < 1 || n > pages) {
        C.toast("只有 1 – " + pages + " 页，已跳到最接近的一页");
        n = Math.max(1, Math.min(pages, n));
      }
      goToPage(n, pages, true);
    });

    $("#themeBtn").addEventListener("click", function () {
      state.theme = state.theme === "dark" ? "light" : "dark";
      C.applyTheme(state.theme, $("#themeBtn"));
    });

    // 详情页、标签页、搜索页切换深浅色时，已打开的首页同步跟随
    window.addEventListener("storage", function (e) {
      if (e.key === "shijuan_theme" && e.newValue) {
        state.theme = e.newValue;
        C.applyTheme(state.theme, $("#themeBtn"));
      }
    });
  }

  /* ─────────── 初始化 ─────────── */
  function init() {
    if (!BOOKS.length) {
      $("#bookGrid").innerHTML = '<div class="empty-note" style="grid-column:1/-1">书库数据还没准备好，请检查 assets/books.js。</div>';
      return;
    }
    C.applyTheme(state.theme, $("#themeBtn"));
    $("#statBooks").textContent = BOOKS.length;
    $$(".view-switch button").forEach(function (b) {
      b.classList.toggle("active", b.dataset.view === state.view);
    });

    // Hero 叠放的三本，取最新入库的前三本
    BOOKS.slice().sort(byNewest).slice(0, 3).forEach(function (b, k) {
      C.applyCover($("#heroCover" + (k + 1)), b);
    });

    // 支持从 ?p=3 直接打开第 3 页
    try {
      var p = parseInt(new URL(window.location.href).searchParams.get("p"), 10);
      if (p > 1) state.page = p;
    } catch (e) { /* 忽略 */ }

    bind();
    render();
  }

  init();
})();
