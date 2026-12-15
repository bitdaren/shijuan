/* 拾卷 · 分类标签总览页
 * A–Z 分区、标签计数、0 本标签显示 (0)，全部由 taglib.js 的索引决定。
 */
(function () {
  "use strict";

  var T = window.SHIJUAN_TAGS;
  var C = window.SHIJUAN;
  var esc = C.esc;
  var $ = function (s) { return document.querySelector(s); };

  function render() {
    var idx = T.index;
    var used = Object.create(null);
    idx.groups.forEach(function (g) { used[g.letter] = true; });

    $("#statTags").textContent = idx.all.length;

    /* 置顶的「暂未分类」：比普通标签大一号、用不同颜色；即使 0 本也常驻 */
    var uncat = null;
    for (var i = 0; i < idx.all.length; i++) {
      if (idx.all[i].special === "uncategorized") { uncat = idx.all[i]; break; }
    }
    $("#uncatPinned").innerHTML = uncat
      ? '<section class="pinned-uncat">' +
        '<a class="pinned-uncat-chip" href="' + T.tagURL(uncat.name) + '">' +
        '<span class="pin-dot" aria-hidden="true"></span>' +
        '<span class="pin-name">' + esc(uncat.name) + '</span>' +
        '<b class="pin-count">(' + uncat.count + ')</b></a>' +
        '<span class="pin-hint">还没分好类的书，点进去逐本补标签</span>' +
        '</section>'
      : "";

    $("#letterBar").innerHTML = T.LETTERS.map(function (L) {
      return used[L]
        ? '<a class="letter-on" href="#letter-' + L + '" aria-label="跳到 ' + L + ' 区">' + L + '</a>'
        : '<span class="letter-off" aria-hidden="true">' + L + '</span>';
    }).join("");

    $("#tagIndex").innerHTML = idx.groups.map(function (g) {
      var chips = g.tags.map(function (t) {
        return '<a class="tag-chip" href="' + T.tagURL(t.name) + '">' +
          '<span>' + esc(t.name) + '</span><b>(' + t.count + ')</b></a>';
      }).join("");
      return '<section class="tag-group" id="letter-' + g.letter + '">' +
        '<div class="tag-group-head">' +
        '<span class="tag-letter">' + g.letter + '</span>' +
        '<span class="tag-group-line"></span>' +
        '<span class="tag-group-count">' + g.tags.length + ' 个标签</span>' +
        '</div><div class="tag-cloud">' + chips + '</div></section>';
    }).join("");

    if (!idx.groups.length) {
      $("#tagIndex").innerHTML = '<p class="tags-empty">还没有可显示的标签。创建标签或给书籍挂上标签后，这里会自动出现。</p>';
    }
  }

  render();
  T.initTheme();
})();
