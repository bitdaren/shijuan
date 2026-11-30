/* 拾卷 · 独立搜索结果页
 * 网址：search.html?q=关键词&p=页码&sort=newest
 * 结果可刷新、可分享、可后退；翻页与排序都会写回地址栏。
 */
(function () {
  "use strict";

  var C = window.SHIJUAN;
  var S = window.SHIJUAN_SEARCH;
  var T = window.SHIJUAN_TAGS;
  var BOOKS = window.SHIJUAN_BOOKS || [];
  var PAGE_SIZE = T.PAGE_SIZE;
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var esc = C.esc;

  var state = { q: "", page: 1, sort: "relevance", view: "grid" };

  function readParams() {
    try {
      var u = new URL(window.location.href);
      state.q = (u.searchParams.get("q") || "").trim();
      var p = parseInt(u.searchParams.get("p"), 10);
      if (p > 1) state.page = p;
      if (u.searchParams.get("sort") === "newest") state.sort = "newest";
    } catch (e) { /* file:// 或旧浏览器，忽略 */ }
    try { if (localStorage.getItem("shijuan_view") === "list") state.view = "list"; } catch (e) { /* 忽略 */ }
  }

  function syncURL() {
    try {
      var u = new URL(window.location.href);
      if (state.page > 1) u.searchParams.set("p", state.page);
      else u.searchParams.delete("p");
      if (state.sort === "newest") u.searchParams.set("sort", "newest");
      else u.searchParams.delete("sort");
      window.history.replaceState(null, "", u.pathname + u.search + u.hash);
    } catch (e) { /* 忽略 */ }
  }

  function hotTags(n) {
    /* 热门只收有挂书的标签；0 本标签照常在分类总览页显示 (0)，但不混进热门。 */
    return T.index.all.filter(function (t) { return t.count > 0; })
      .sort(function (a, b) { return b.count - a.count || a.name.localeCompare(b.name, "zh-CN"); })
      .slice(0, n || 8);
  }
  function tagChips(tags) {
    return tags.map(function (t) {
      return '<a class="chip" href="' + esc(T.tagURL(t.name)) + '">' +
        esc(t.name) + '<b>' + t.count + '</b></a>';
    }).join("");
  }

  function renderStart() {
    var h = S.getHistory();
    $("#historyList").innerHTML = h.length
      ? h.map(function (x) { return '<button type="button" class="chip" data-q="' + esc(x) + '">' + esc(x) + '</button>'; }).join("")
      : '<p class="chip-none">还没有搜索记录，搜过之后会自动留在这里（只存在你自己的浏览器里）。</p>';
    $("#clearHistory").hidden = !h.length;
    $("#hotTags").innerHTML = tagChips(hotTags(10));
  }

  /* 结果书卡沿用首页的极简结构，只把命中的关键词用 <mark> 标出来 */
  function resultCard(b, i, q) {
    var cover = '<div class="cover-wrap">' + C.coverImg(b) + '</div>';
    var m = S.matchReason(b, q);
    var matchHTML = m
      ? '<p class="book-match">命中' + esc(m.field) + ' · ' + S.highlight(m.text, q) + '</p>'
      : "";
    var meta = '<div class="book-meta"><h3 class="book-title">' + S.highlight(b.title, q) + '</h3>' +
      '<p class="book-author">' + esc(C.countryPrefix(b)) + S.highlight(b.author, q) + '</p>' + matchHTML + '</div>';
    var intro = state.view === "list"
      ? '<p class="book-intro">' + S.highlight(b.intro || "", q) + '</p>'
      : "";
    return '<a class="book-card" href="book.html?id=' + encodeURIComponent(b.id) + '" ' +
      'target="_blank" rel="noopener noreferrer" title="在新标签页打开《' + esc(b.title) + '》" ' +
      'style="animation-delay:' + Math.min(i, 11) * 25 + 'ms">' +
      cover + meta + intro + '</a>';
  }

  function render() {
    var q = state.q;
    $$(".sort-switch button").forEach(function (b) { b.classList.toggle("active", b.dataset.sort === state.sort); });
    $$(".view-switch button").forEach(function (b) { b.classList.toggle("active", b.dataset.view === state.view); });

    if (!q) {
      $("#startPanel").hidden = false;
      $("#resultPanel").hidden = true;
      $("#crumbText").textContent = "搜索";
      document.title = "搜索 · 拾卷";
      renderStart();
      return;
    }

    $("#startPanel").hidden = true;
    $("#resultPanel").hidden = false;
    $("#crumbText").textContent = "搜索：" + q;
    document.title = "「" + q + "」的搜索结果 · 拾卷";
    $("#qText").textContent = q;
    $("#emptyQ").textContent = q;

    var hits = S.query(q, state.sort);
    var pages = Math.max(1, Math.ceil(hits.length / PAGE_SIZE));
    state.page = Math.max(1, Math.min(pages, state.page));
    $("#hitCount").textContent = hits.length;

    var start = (state.page - 1) * PAGE_SIZE;
    var grid = $("#bookGrid");
    grid.className = "book-grid" + (state.view === "list" ? " list-view" : "");
    grid.innerHTML = hits.slice(start, start + PAGE_SIZE)
      .map(function (h, i) { return resultCard(h.book, i, q); }).join("");

    $("#emptyState").hidden = hits.length !== 0;
    if (!hits.length) $("#emptyTags").innerHTML = tagChips(hotTags(8));

    var pager = $("#pager");
    pager.hidden = hits.length === 0;
    if (hits.length) pager.innerHTML = T.pagerHTML(hits.length, state.page, pages);
    syncURL();
  }

  function scrollToHead() {
    var el = $(".search-head");
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function goToPage(n, pages, scroll) {
    n = Math.max(1, Math.min(pages, n));
    if (n === state.page) { if (scroll) scrollToHead(); return; }
    state.page = n;
    render();
    if (scroll) scrollToHead();
  }

  function bind() {
    $$(".sort-switch button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.sort = btn.dataset.sort; state.page = 1;
        render(); scrollToHead();
      });
    });
    $$(".view-switch button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.view = btn.dataset.view;
        try { localStorage.setItem("shijuan_view", state.view); } catch (e) { /* 忽略 */ }
        render();
      });
    });

    document.addEventListener("click", function (e) {
      var chip = e.target.closest(".chip[data-q]");
      if (chip) { S.go(chip.dataset.q); return; }
      if (e.target.closest("#clearHistory")) { S.clearHistory(); renderStart(); C.toast("最近搜索已清空"); }
    });

    $("#pager").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-go]");
      if (!btn || btn.disabled) return;
      var pages = Math.max(1, Math.ceil(S.query(state.q, state.sort).length / PAGE_SIZE));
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
      var pages = Math.max(1, Math.ceil(S.query(state.q, state.sort).length / PAGE_SIZE));
      var n = parseInt($("#jumpInput").value.trim(), 10);
      if (isNaN(n)) { C.toast("请输入页码（1 – " + pages + "）"); return; }
      if (n < 1 || n > pages) {
        C.toast("只有 1 – " + pages + " 页，已跳到最接近的一页");
        n = Math.max(1, Math.min(pages, n));
      }
      goToPage(n, pages, true);
    });
  }

  function init() {
    if (!BOOKS.length) {
      $("#resultPanel").hidden = false;
      $("#bookGrid").innerHTML = '<div class="empty-note" style="grid-column:1/-1">书库数据还没准备好，请检查 assets/books.js。</div>';
      return;
    }
    T.initTheme();
    readParams();
    // 搜索框由 searchcore.js 自动接管，并已按 ?q= 回填关键词
    bind();
    render();
  }

  init();
})();
