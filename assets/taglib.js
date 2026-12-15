/* 拾卷 · 分类标签公共层
 * 标签实体：正式数据读 books.js 里随附的 SHIJUAN_TAGLIST（由本地管理工具导出，
 *   管理者亲自创建；网址代号固定，改名不会让旧链接失效）。没有名单的演示数据
 *   才退回按书目聚合，页面照常显示。网站运行时只读取，绝不自己造标签。
 * 标签后面的数字 = 全库实际带该标签的书籍数，实时统计、不手填、不受分页影响；
 *   0 本的标签同样保留在索引里，总览页显示 (0)，点进去会看到空列表提示。
 * 依赖：books.js / common.js / pinyin.js；首页不加载本文件。
 */
window.SHIJUAN_TAGS = (function () {
  "use strict";

  var C = window.SHIJUAN;
  var P = window.SHIJUAN_PINYIN;
  var BOOKS = window.SHIJUAN_BOOKS || [];
  var esc = C.esc;
  var PAGE_SIZE = 50;
  var LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#".split("");

  function newest(list) {
    return list.slice().sort(function (a, b) {
      var d = String(b.added || "").localeCompare(String(a.added || ""));
      return d || BOOKS.indexOf(a) - BOOKS.indexOf(b);
    });
  }

  /* 正式上线的数据由本地管理工具导出，标签名单随 books.js 一起发布。
     有名单时：只显示名单里的标签，网址代号与字母区固定不变，网站绝不自己造标签。
     没名单时（现有演示数据）：才退回按书目聚合，保证页面照常显示。 */
  var TAGLIST = Array.isArray(window.SHIJUAN_TAGLIST) ? window.SHIJUAN_TAGLIST : null;

  function buildIndex() {
    /* 无论哪种模式，标签后面的数字都从全库实际挂书数实时统计，绝不手填。 */
    var byName = Object.create(null);
    BOOKS.forEach(function (b) {
      (Array.isArray(b.tags) ? b.tags : []).forEach(function (raw) {
        var name = String(raw == null ? "" : raw).trim();
        if (!name) return;
        if (!byName[name]) byName[name] = { name: name, ids: [] };
        if (byName[name].ids.indexOf(b.id) === -1) byName[name].ids.push(b.id);
      });
    });

    var used = Object.create(null);
    function entry(name, slug, letter, ids, aliases) {
      var base = slug || (P ? P.slugOf(name) : "tag");
      var fixed = base, n = 2;
      while (used[fixed]) { fixed = base + "-" + (n++); }
      used[fixed] = true;
      return {
        name: name, slug: fixed,
        letter: letter || (P ? P.letterOf(name) : "#"),
        count: ids.length, ids: ids,
        aliases: aliases || []
      };
    }

    /* 名单里建过的标签一律保留，哪怕当前 0 本；计数照样实时算，0 就显示 (0)。 */
    var all = TAGLIST
      ? TAGLIST.map(function (t) {
          var name = String(t.name == null ? "" : t.name).trim();
          if (!name) return null;
          var ids = byName[name] ? byName[name].ids.slice() : [];
          return entry(name, String(t.slug || ""), t.letter, ids,
            Array.isArray(t.aliases) ? t.aliases.slice() : []);
        }).filter(function (t) { return !!t; })
      : Object.keys(byName).map(function (name) {
          return entry(name, "", P ? P.letterOf(name) : "#", byName[name].ids, []);
        });

    /* ── 置顶「暂未分类」：网站运行时合成的虚拟标签，不写进任何书里 ──
       判定只有一条：这本书的标签全是空的。以后给它补上任意一个真实标签，
       它就自动从这里移走，不需要手动摘标签。letter 用一个不在 A–Z 里的
       特殊符号，所以它不进下面的字母分区，只由总览页置顶单独显示。 */
    var uncatIds = BOOKS.filter(function (b) {
      var arr = Array.isArray(b.tags) ? b.tags : [];
      for (var i = 0; i < arr.length; i++) {
        if (String(arr[i] == null ? "" : arr[i]).trim()) return false;
      }
      return true;
    }).map(function (b) { return b.id; });

    var uncat = null;
    for (var u = 0; u < all.length; u++) {
      if (all[u].name === "暂未分类") { uncat = all[u]; break; }
    }
    if (uncat) {
      /* 极端情况：名单里真有人建了同名标签，就借它来置顶，计数按零标签书重算 */
      uncat.letter = "★";
      uncat.count = uncatIds.length;
      uncat.ids = uncatIds;
      uncat.special = "uncategorized";
    } else {
      uncat = entry("暂未分类", "zanweifenlei", "★", uncatIds, []);
      uncat.special = "uncategorized";
      all.push(uncat);
    }

    var bySlug = Object.create(null);
    all.forEach(function (t) {
      bySlug[t.slug] = t;
      /* 改过名的标签：旧名字（与旧网址代号）仍然能打开同一个标签页。 */
      t.aliases.forEach(function (a) {
        a = String(a || "").trim();
        if (a && !bySlug[a]) bySlug[a] = t;
      });
    });

    /* 字母区只要名下有标签就出现（哪怕全是 0 本）；一个标签都没有的字母区不露脸。 */
    var groups = LETTERS.map(function (L) {
      return {
        letter: L,
        tags: all.filter(function (t) { return t.letter === L; })
          .sort(function (a, b) {
            return b.count - a.count || a.name.localeCompare(b.name, "zh-CN");
          })
      };
    }).filter(function (g) { return g.tags.length > 0; });

    return { all: all, bySlug: bySlug, groups: groups };
  }

  var INDEX = buildIndex();

  function slugFor(name) {
    var found = null, i;
    for (i = 0; i < INDEX.all.length; i++) {
      if (INDEX.all[i].name === name) { found = INDEX.all[i]; break; }
    }
    if (!found) {
      for (i = 0; i < INDEX.all.length; i++) {
        if (INDEX.all[i].aliases.indexOf(name) !== -1) { found = INDEX.all[i]; break; }
      }
    }
    return found ? found.slug : (P ? P.slugOf(name) : "tag");
  }

  function tagURL(name) {
    return "tag.html?t=" + encodeURIComponent(slugFor(name));
  }

  /* 与首页书卡完全相同的极简样式：封面、书名、作者 */
  function card(b, i) {
    return '<a class="book-card" href="book.html?id=' + encodeURIComponent(b.id) + '" ' +
      'target="_blank" rel="noopener noreferrer" title="在新标签页打开《' + esc(b.title) + '》" ' +
      'style="animation-delay:' + Math.min(i, 11) * 25 + 'ms">' +
      '<div class="cover-wrap">' + C.coverImg(b) + '</div>' +
      '<div class="book-meta"><h3 class="book-title">' + esc(b.title) + '</h3>' +
      '<p class="book-author">' + esc(C.authorText(b)) + '</p></div></a>';
  }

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

  function pagerHTML(totalBooks, cur, pages) {
    var nums = pageNumbers(cur, pages).map(function (n) {
      if (n === "…") return '<span class="pager-ellipsis">…</span>';
      return '<button type="button" class="pager-num' + (n === cur ? " active" : "") +
        '" data-go="' + n + '"' + (n === cur ? ' aria-current="page"' : "") + '>' + n + '</button>';
    }).join("");
    var disabled = function (on) { return on ? " disabled" : ""; };
    return '<p class="pager-summary">共 <b>' + totalBooks + '</b> 册 · 每页 ' + PAGE_SIZE +
      ' 册 · 分 <b>' + pages + '</b> 页 · 当前第 <b>' + cur + '</b> 页</p>' +
      '<div class="pager-row"><div class="pager-btns">' +
      '<button type="button" class="pager-edge" data-go="1"' + disabled(cur === 1) + '>首页</button>' +
      '<button type="button" class="pager-edge" data-go="prev"' + disabled(cur === 1) + '>' + C.ICON.arrowLeft + ' 上一页</button>' +
      '<span class="pager-nums">' + nums + '</span>' +
      '<button type="button" class="pager-edge" data-go="next"' + disabled(cur === pages) + '>下一页 ' + C.ICON.arrowRight + '</button>' +
      '<button type="button" class="pager-edge" data-go="last"' + disabled(cur === pages) + '>尾页</button>' +
      '</div>' +
      '<form class="pager-jump" id="jumpForm" novalidate>' +
      '<label for="jumpInput">跳至</label>' +
      '<input id="jumpInput" type="number" min="1" max="' + pages + '" step="1" value="' + cur + '" ' +
      'inputmode="numeric" aria-label="输入页码">' +
      '<span>页</span><button type="submit">前往</button></form></div>';
  }

  function initTheme() {
    var btn = document.querySelector("#themeBtn");
    var theme = C.getTheme();
    C.applyTheme(theme, btn);
    if (!btn) return;
    btn.addEventListener("click", function () {
      theme = theme === "dark" ? "light" : "dark";
      C.applyTheme(theme, btn);
    });
    window.addEventListener("storage", function (e) {
      if (e.key === "shijuan_theme" && e.newValue) {
        theme = e.newValue; C.applyTheme(theme, btn);
      }
    });
  }

  return {
    PAGE_SIZE: PAGE_SIZE, LETTERS: LETTERS,
    index: INDEX, newest: newest, slugFor: slugFor, tagURL: tagURL,
    card: card, pageNumbers: pageNumbers, pagerHTML: pagerHTML, initTheme: initTheme
  };
})();
