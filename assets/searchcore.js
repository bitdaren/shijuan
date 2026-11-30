/* 拾卷 · 全站搜索内核 + 统一搜索框
 * 只依赖 books.js / common.js，首页不必加载拼音表；若页面额外加载了 taglib.js，
 * 会自动多出「标签拼音也能搜」的能力（例如输入 kehuan 命中「科幻」）。
 * 纯前端、无后端、无账号：搜索历史只存在访客自己的浏览器里。
 */
window.SHIJUAN_SEARCH = (function () {
  "use strict";

  var C = window.SHIJUAN;
  var BOOKS = window.SHIJUAN_BOOKS || [];
  var esc = C.esc;
  var HISTORY_KEY = "shijuan_search_history";
  var HISTORY_MAX = 8;

  function norm(s) {
    return String(s == null ? "" : s).replace(/\u3000/g, " ").trim().toLowerCase();
  }
  function tokens(q) { return norm(q).split(/\s+/).filter(Boolean); }

  function newest(a, b) {
    var d = String(b.added || "").localeCompare(String(a.added || ""));
    return d || BOOKS.indexOf(a) - BOOKS.indexOf(b);
  }

  /* 标签计数与拼音：taglib 已加载时用它算好的索引，否则只统计中文名 */
  var TAG_INDEX = window.SHIJUAN_TAGS ? window.SHIJUAN_TAGS.index : null;
  var tagCount = Object.create(null);
  var tagSlug = Object.create(null);
  BOOKS.forEach(function (b) {
    (Array.isArray(b.tags) ? b.tags : []).forEach(function (t) {
      var name = String(t == null ? "" : t).trim();
      if (name) tagCount[name] = (tagCount[name] || 0) + 1;
    });
  });
  if (TAG_INDEX) {
    TAG_INDEX.all.forEach(function (t) { tagSlug[t.name] = t.slug; });
  }

  function slugsOf(b) {
    var out = [];
    (Array.isArray(b.tags) ? b.tags : []).forEach(function (t) {
      var s = tagSlug[String(t == null ? "" : t).trim()];
      if (s) out.push(s);
    });
    return out.join(" ");
  }

  function fields(b) {
    return {
      title: norm(b.title), author: norm(b.author), intro: norm(b.intro),
      tags: norm((Array.isArray(b.tags) ? b.tags : []).join(" ")),
      pans: norm((Array.isArray(b.links) ? b.links : []).map(function (l) {
        return String(l.pan || "") + " " + String(l.format || "");
      }).join(" ")),
      slugs: slugsOf(b).toLowerCase()
    };
  }

  /* 加权打分：书名 > 标签 > 作者 > 简介 > 网盘/格式。
     多个词是 AND 关系——有一个词没命中就直接淘汰。 */
  function score(b, toks) {
    var f = fields(b);
    var total = 0;
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i], best = 0;
      if (f.title === t) best = 120;
      else if (f.title.indexOf(t) !== -1) best = 70;
      else if (f.tags.split(" ").indexOf(t) !== -1) best = 55;
      else if (f.author === t) best = 50;
      else if (f.author.indexOf(t) !== -1) best = 40;
      else if (f.tags.indexOf(t) !== -1) best = 32;
      else if (f.slugs.indexOf(t) !== -1) best = 28;
      else if (f.intro.indexOf(t) !== -1) best = 12;
      else if (f.pans.indexOf(t) !== -1) best = 5;
      if (!best) return -1;
      total += best;
    }
    return total;
  }

  /* sort: "relevance"（默认，相关度优先）| "newest"（入库顺序） */
  function query(q, sort) {
    var toks = tokens(q);
    if (!toks.length) return [];
    var hits = [];
    BOOKS.forEach(function (b) {
      var s = score(b, toks);
      if (s >= 0) hits.push({ book: b, score: s });
    });
    hits.sort(function (x, y) {
      if (sort !== "newest" && x.score !== y.score) return y.score - x.score;
      return newest(x.book, y.book);
    });
    return hits;
  }

  /* 关键词高亮：先在原文上算命中区间，再逐段 esc，绝不把转义后的字符当匹配目标 */
  function highlight(text, q) {
    var s = String(text == null ? "" : text);
    var toks = tokens(q);
    if (!toks.length || !s) return esc(s);
    var low = s.toLowerCase(), marks = [];
    toks.forEach(function (t) {
      var from = 0, idx;
      while ((idx = low.indexOf(t, from)) !== -1) {
        marks.push([idx, idx + t.length]);
        from = idx + t.length;
      }
    });
    if (!marks.length) return esc(s);
    marks.sort(function (a, b) { return a[0] - b[0]; });
    var merged = [];
    marks.forEach(function (m) {
      var last = merged[merged.length - 1];
      if (last && m[0] <= last[1]) last[1] = Math.max(last[1], m[1]);
      else merged.push([m[0], m[1]]);
    });
    var out = "", pos = 0;
    merged.forEach(function (m) {
      out += esc(s.slice(pos, m[0])) + "<mark>" + esc(s.slice(m[0], m[1])) + "</mark>";
      pos = m[1];
    });
    return out + esc(s.slice(pos));
  }

  /* 命中理由：关键词若不是命中书名/作者（书卡上看不见），就说明这本书
     为什么会出现，例如「命中标签 · 科幻」。避免搜标签时结果一片素净、看不出缘由。 */
  function matchReason(b, q) {
    var toks = tokens(q);
    if (!toks.length) return null;
    var f = fields(b), t = norm(b.title), a = norm(b.author);
    var list = Array.isArray(b.tags) ? b.tags : [];
    for (var i = 0; i < toks.length; i++) {
      var k = toks[i];
      if (t.indexOf(k) !== -1 || a.indexOf(k) !== -1) continue;
      var hit = "";
      for (var j = 0; j < list.length; j++) {
        var nm = String(list[j] == null ? "" : list[j]).trim();
        if (norm(nm).indexOf(k) !== -1 || (tagSlug[nm] && tagSlug[nm].indexOf(k) !== -1)) { hit = nm; break; }
      }
      if (hit) return { field: "标签", text: hit };
      if (f.intro.indexOf(k) !== -1) return { field: "简介", text: k };
      if (f.pans.indexOf(k) !== -1) return { field: "网盘 / 格式", text: k };
    }
    return null;
  }

  /* 输入联想：书名 / 作者 / 标签，命中越靠前、字段越重要排越前 */
  function suggest(q, limit) {
    var key = norm(q);
    if (!key) return [];
    var cand = [], seen = Object.create(null);
    function add(text, type, s) {
      var v = String(text || "").trim();
      if (!v || seen[v]) return;
      seen[v] = true;
      cand.push({ text: v, type: type, s: s });
    }
    BOOKS.forEach(function (b) {
      var t = norm(b.title), a = norm(b.author);
      if (t.indexOf(key) !== -1) add(b.title, "book", t.indexOf(key) === 0 ? 100 : 60);
      if (a.indexOf(key) !== -1) add(b.author, "author", a.indexOf(key) === 0 ? 52 : 24);
    });
    Object.keys(tagCount).forEach(function (t) {
      var n = norm(t), slug = tagSlug[t] || "";
      if (n.indexOf(key) !== -1) add(t, "tag", n.indexOf(key) === 0 ? 80 : 42);
      else if (slug && slug.indexOf(key) !== -1) add(t, "tag", 34);
    });
    cand.sort(function (x, y) { return y.s - x.s || x.text.localeCompare(y.text, "zh-CN"); });
    return cand.slice(0, limit || 6);
  }

  /* 最近搜索：只存本机，最多 8 条，可一键清空 */
  function getHistory() {
    try {
      var a = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      return Array.isArray(a) ? a.slice(0, HISTORY_MAX) : [];
    } catch (e) { return []; }
  }
  function addHistory(q) {
    var v = String(q == null ? "" : q).trim();
    if (!v) return;
    var a = getHistory().filter(function (x) { return norm(x) !== norm(v); });
    a.unshift(v);
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(a.slice(0, HISTORY_MAX))); } catch (e) { /* 忽略 */ }
  }
  function clearHistory() {
    try { localStorage.removeItem(HISTORY_KEY); } catch (e) { /* 忽略 */ }
  }

  function go(q) {
    var v = String(q == null ? "" : q).trim();
    if (!v) { window.location.href = "search.html"; return; }
    addHistory(v);
    window.location.href = "search.html?q=" + encodeURIComponent(v);
  }

  /* ── 统一搜索框：所有页面的 .header-search 都调用这里 ── */
  var TYPE_LABEL = { book: "书名", author: "作者", tag: "标签" };
  function attachBox(input, initial) {
    if (!input) return;
    var wrap = input.closest(".header-search");
    if (!wrap) return;
    if (initial) input.value = initial;

    var box = document.createElement("div");
    box.className = "search-suggest";
    box.hidden = true;
    wrap.appendChild(box);

    var items = [], active = -1;
    function close() { box.hidden = true; active = -1; wrap.classList.remove("suggesting"); }
    function open(list) {
      items = list; active = -1;
      if (!list.length) { close(); return; }
      box.innerHTML = list.map(function (it, i) {
        return '<button type="button" class="suggest-item" data-i="' + i + '">' +
          '<span class="suggest-type">' + TYPE_LABEL[it.type] + '</span>' +
          '<span class="suggest-text">' + highlight(it.text, input.value) + '</span>' +
          '<span class="suggest-go">↵</span></button>';
      }).join("") +
        '<div class="suggest-foot">按 <kbd>Enter</kbd> 搜索「' + esc(String(input.value).trim()) + '」的全部结果</div>';
      box.hidden = false;
      wrap.classList.add("suggesting");
    }
    function move(step) {
      if (!items.length || box.hidden) return;
      active = (active + step + items.length) % items.length;
      Array.prototype.forEach.call(box.querySelectorAll(".suggest-item"), function (el, i) {
        el.classList.toggle("active", i === active);
      });
    }
    function submit() {
      var v = active >= 0 && items[active] ? items[active].text : input.value;
      close();
      go(v);
    }

    var timer;
    input.addEventListener("input", function () {
      clearTimeout(timer);
      var v = input.value;
      timer = setTimeout(function () { open(norm(v) ? suggest(v, 6) : []); }, 90);
    });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); if (box.hidden) open(suggest(input.value, 6)); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Enter") { e.preventDefault(); submit(); }
      else if (e.key === "Escape") { close(); input.blur(); }
    });
    box.addEventListener("mousedown", function (e) {
      var el = e.target.closest(".suggest-item");
      if (el) { e.preventDefault(); go(items[Number(el.dataset.i)].text); }
    });
    document.addEventListener("click", function (e) {
      if (!wrap.contains(e.target)) close();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
        e.preventDefault(); input.focus(); input.select();
      }
    });
    return { close: close, setValue: function (v) { input.value = v; close(); } };
  }

  var API = {
    norm: norm, tokens: tokens, query: query, score: score,
    highlight: highlight, matchReason: matchReason, suggest: suggest, newest: newest,
    getHistory: getHistory, addHistory: addHistory, clearHistory: clearHistory,
    tagCount: tagCount, go: go, attachBox: attachBox
  };

  /* 本文件放在 body 末尾引入即可自动接管页面里的 #search；
     搜索结果页网址带 ?q= 时，自动把关键词回填进搜索框。 */
  (function () {
    var el = document.querySelector("#search");
    if (!el) return;
    var initial = "";
    try { initial = new URL(window.location.href).searchParams.get("q") || ""; } catch (e) { /* 忽略 */ }
    attachBox(el, initial);
  })();

  return API;
})();
