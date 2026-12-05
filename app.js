(function () {
  "use strict";

  var cfg = window.APP_CONFIG || {};
  var survey = window.SURVEY || { categories: [] };
  var CATS = survey.categories;
  var app = document.getElementById("app");
  var stats = {};

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function message(title, detail, hint) {
    app.innerHTML = '<main class="empty"><h1>' + esc(title) + '</h1><p>' + esc(detail) + '</p>' +
      (hint ? '<p style="margin-top:10px">' + hint + '</p>' : "") + '</main>';
  }

  function pct(part, total) {
    if (!total) return 0;
    return Math.round((part / total) * 100);
  }

  function render() {
    var totals = Object.keys(stats).map(function (k) { return stats[k].total; });
    var responses = totals.length ? Math.max.apply(null, totals) : 0;
    var rated = 0;
    var weighted = 0;

    CATS.forEach(function (cat) {
      cat.dishes.forEach(function (dish) {
        var s = stats[dish.id];
        if (!s || !s.total) return;
        rated += s.total;
        weighted += s.avg * s.total;
      });
    });

    var overall = rated ? (weighted / rated) : 0;

    var sections = CATS.map(function (cat) {
      return '<section class="section">' +
        '<div class="section-head"><h2>' + esc(cat.name) + '</h2>' +
          '<span>' + cat.dishes.length + ' 道菜</span></div>' +
        '<div class="grid">' + cat.dishes.map(dishCard).join("") + '</div>' +
      '</section>';
    }).join("");

    app.innerHTML =
      '<header class="hero"><div class="hero-inner">' +
        '<span class="eyebrow">評分結果</span>' +
        '<h1>' + esc(survey.title) + '</h1>' +
        '<p>每道菜的平均星數與各星等占比，資料即時來自問卷回覆。</p>' +
        '<div class="hero-stats">' +
          '<div><b>' + responses + '</b><span>份回覆</span></div>' +
          '<div><b>' + (rated ? overall.toFixed(2) : "—") + '</b><span>整體平均</span></div>' +
          '<div><b>' + CATS.reduce(function (n, c) { return n + c.dishes.length; }, 0) + '</b><span>道菜色</span></div>' +
        '</div>' +
        (cfg.SURVEY_URL ? '<a href="' + esc(cfg.SURVEY_URL) + '">← 回到問卷</a>' : "") +
      '</div></header>' +
      '<div class="shell">' +
        (responses ? sections : '<main class="empty"><h1>尚無評分資料</h1>' +
          '<p>把問卷分享出去，收到第一份回覆後這裡就會出現統計。</p></main>') +
      '</div>';
  }

  function dishCard(dish) {
    var s = stats[dish.id] || { total: 0, avg: 0, counts: [0, 0, 0, 0, 0] };
    var bars = "";
    for (var star = 5; star >= 1; star--) {
      var count = s.counts[star - 1] || 0;
      var width = pct(count, s.total);
      bars += '<div class="bar-row">' +
        '<span>' + star + '★</span>' +
        '<div class="bar"><i style="width:' + width + '%"></i></div>' +
        '<span>' + width + '%</span>' +
      '</div>';
    }

    return '<article class="dish">' +
      '<img src="' + esc(dish.img) + '" alt="' + esc(dish.name) + '" loading="lazy" width="900" height="675">' +
      '<div class="dish-head"><h3>' + esc(dish.name) + '</h3>' +
        '<div class="avg"><b>' + (s.total ? s.avg.toFixed(1) : "—") + '</b><span> / 5</span></div>' +
      '</div>' +
      '<p class="meta">' + (s.total ? s.total + ' 人評分' : "尚無評分") + '</p>' +
      '<div class="bars">' + bars + '</div>' +
    '</article>';
  }

  function load() {
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
      message(
        "尚未設定資料庫",
        "請先在 config.js 填入 Supabase 的 SUPABASE_URL 與 SUPABASE_ANON_KEY。",
        '這兩個值在 Supabase 的 <code>Connect</code> 或 <code>Settings → API Keys</code> 裡，兩個網站要填同一個專案。'
      );
      return;
    }

    fetch(cfg.SUPABASE_URL.replace(/\/+$/, "") + "/rest/v1/rpc/dish_stats", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.SUPABASE_ANON_KEY,
        Authorization: "Bearer " + cfg.SUPABASE_ANON_KEY
      },
      body: "{}"
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (text) {
          throw new Error(text || ("HTTP " + res.status));
        });
      }
      return res.json();
    }).then(function (rows) {
      stats = {};
      (rows || []).forEach(function (row) {
        stats[row.dish_id] = {
          total: Number(row.total) || 0,
          avg: Number(row.avg_stars) || 0,
          counts: [
            Number(row.s1) || 0,
            Number(row.s2) || 0,
            Number(row.s3) || 0,
            Number(row.s4) || 0,
            Number(row.s5) || 0
          ]
        };
      });
      render();
    }).catch(function (err) {
      message(
        "讀取失敗",
        err && err.message ? err.message : "請稍後重新整理頁面。",
        "請確認 <code>supabase.sql</code> 已執行，且 <code>dish_stats()</code> 已授權給 anon。"
      );
    });
  }

  load();
})();
