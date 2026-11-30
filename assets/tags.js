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
