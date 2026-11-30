/* 拾卷 · 单个标签下的书籍列表页
 * 网址 tag.html?t=<slug>，也兼容直接传标签名；按入库顺序分页，每页 50 册。
 */
(function () {
  "use strict";

  var T = window.SHIJUAN_TAGS;
  var C = window.SHIJUAN;
  var BOOKS = window.SHIJUAN_BOOKS || [];
  var $ = function (s) { return document.querySelector(s); };
  var state = { page: 1, list: [], tag: null };

  function param(name) {
    try { return new URL(window.location.href).searchParams.get(name) || ""; }
    catch (e) { return ""; }
  }

  function findTag() {
    var key = param("t");
    if (!key) return null;
    var hit = T.index.bySlug[key];
    if (hit) return hit;
    for (var i = 0; i < T.index.all.length; i++) {
      if (T.index.all[i].name === key) return T.index.all[i];
    }
    return null;
  }

  function booksOf(tag) {
    var map = Object.create(null);
    BOOKS.forEach(function (b) { map[b.id] = b; });
    return T.newest(tag.ids.map(function (id) { return map[id]; }).filter(Boolean));
  }

  function syncURL() {
    try {
      var u = new URL(window.location.href);
      if (state.page > 1) u.searchParams.set("p", state.page);
      else u.searchParams.delete("p");
      window.history.replaceState(null, "", u.pathname + u.search + u.hash);
    } catch (e) { /* file:// 下忽略 */ }
  }

  function render() {
    var list = state.list;
    var pages = Math.max(1, Math.ceil(list.length / T.PAGE_SIZE));
    if (state.page > pages) state.page = pages;
    if (state.page < 1) state.page = 1;

    var start = (state.page - 1) * T.PAGE_SIZE;
    $("#tagBookGrid").innerHTML = list.slice(start, start + T.PAGE_SIZE).map(T.card).join("");
    var pager = $("#tagPager");
    pager.hidden = list.length === 0;
    if (list.length) pager.innerHTML = T.pagerHTML(list.length, state.page, pages);
    $("#tagEmpty").hidden = list.length !== 0;
    syncURL();
  }

  function goToPage(n, pages) {
    n = Math.max(1, Math.min(pages, n));
    if (n === state.page) return;
    state.page = n;
    render();
    var el = $(".tags-head");
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function bind() {
    $("#tagPager").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-go]");
      if (!btn || btn.disabled) return;
      var pages = Math.max(1, Math.ceil(state.list.length / T.PAGE_SIZE));
      var v = btn.dataset.go;
      var target = v === "prev" ? state.page - 1
        : v === "next" ? state.page + 1
          : v === "last" ? pages
            : parseInt(v, 10);
      goToPage(target, pages);
    });

    $("#tagPager").addEventListener("submit", function (e) {
      if (e.target.id !== "jumpForm") return;
      e.preventDefault();
      var pages = Math.max(1, Math.ceil(state.list.length / T.PAGE_SIZE));
      var raw = $("#jumpInput").value.trim();
      var n = parseInt(raw, 10);
      if (isNaN(n)) { C.toast("请输入页码（1 – " + pages + "）"); return; }
      if (n < 1 || n > pages) {
        C.toast("只有 1 – " + pages + " 页，已跳到最接近的一页");
        n = Math.max(1, Math.min(pages, n));
      }
      goToPage(n, pages);
    });
  }

  function init() {
    var tag = findTag();
    if (!tag) {
      document.title = "标签不存在 · 拾卷";
      $("#tagTitle").textContent = "没有找到这个标签";
      $("#crumbTag").textContent = "标签不存在";
      $("#tagSummary").textContent = "标签可能已改名或暂时没有书籍";
      $("#tagEmpty").hidden = false;
      T.initTheme();
      return;
    }
    state.tag = tag;
    state.list = booksOf(tag);
    document.title = tag.name + " · 分类标签 · 拾卷";
    $("#tagTitle").textContent = tag.name;
    $("#crumbTag").textContent = tag.name;
    $("#tagSummary").innerHTML = "共 <b>" + tag.count + "</b> 册 · 按入库顺序";
    try {
      var p = parseInt(param("p"), 10);
      if (p > 1) state.page = p;
    } catch (e) { /* 忽略 */ }
    bind();
    render();
    T.initTheme();
  }

  init();
})();
