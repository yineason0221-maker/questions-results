(function () {
  "use strict";

  var cfg = window.APP_CONFIG || {};
  var survey = window.SURVEY || { categories: [] };
  var CATS = survey.categories;
  var app = document.getElementById("app");
  var stats = {};
  var details = []; // 每份回覆：{ name, created_at, ratings }
  var detailsOk = false;
  var status = null; // { count, max }
  var ready = false;

  // 星等顏色：5★ 最亮，1★ 最暗，暗色背景上都看得出來。
  var STAR_COLORS = { 5: "#f5c563", 4: "#e39a45", 3: "#c96f43", 2: "#9a5a44", 1: "#6b4a3f" };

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

  function pieStyle(s) {
    if (!s.total) return "background:#2c2520";
    var acc = 0;
    var stops = [];
    for (var star = 5; star >= 1; star--) {
      var count = s.counts[star - 1] || 0;
      if (!count) continue;
      var width = (count / s.total) * 100;
      stops.push(STAR_COLORS[star] + " " + acc.toFixed(3) + "% " + (acc + width).toFixed(3) + "%");
      acc += width;
    }
    return "background:conic-gradient(" + stops.join(",") + ")";
  }

  function pieLabel(s) {
    if (!s.total) return "尚無評分";
    var parts = [];
    for (var star = 5; star >= 1; star--) {
      parts.push(star + " 星 " + pct(s.counts[star - 1] || 0, s.total) + "%");
    }
    return "星等分布：" + parts.join("、");
  }

  // 每個階段內依平均星數由高到低排；還沒有人評分的排在最後。
  function sortedDishes(dishes) {
    return dishes.slice().sort(function (a, b) {
      var sa = stats[a.id];
      var sb = stats[b.id];
      var ta = sa ? sa.total : 0;
      var tb = sb ? sb.total : 0;
      if (!ta && !tb) return 0;
      if (!ta) return 1;
      if (!tb) return -1;
      if (sb.avg !== sa.avg) return sb.avg - sa.avg;
      return tb - ta;
    });
  }

  function pickCount(cat) {
    return cat.pick || 1;
  }

  // 這位填寫者在這個階段「最後選的」幾道：自己給星最高的前 N 道。
  function picksOf(ratings, cat) {
    var rated = cat.dishes.map(function (dish, i) {
      return { dish: dish, stars: Number(ratings[dish.id]) || 0, i: i };
    }).filter(function (x) { return x.stars > 0; });
    rated.sort(function (a, b) { return b.stars - a.stars || a.i - b.i; });
    return rated.slice(0, pickCount(cat));
  }

  function fmtTime(value) {
    var d = new Date(value);
    if (isNaN(d.getTime())) return "";
    return (d.getMonth() + 1) + "/" + d.getDate() + " " +
      String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }

  function whoSection() {
    if (!detailsOk || !details.length) return "";

    var cards = details.map(function (person) {
      var ratings = person.ratings || {};
      var groups = CATS.map(function (cat) {
        var picks = picksOf(ratings, cat);
        if (!picks.length) return "";
        return '<div class="pick-group">' +
          '<p class="pick-cat">' + esc(cat.name) + ' · 選 ' + pickCount(cat) + ' 道</p>' +
          '<ul class="chips">' + picks.map(function (p) {
            return '<li>' + esc(p.dish.name) + '<b>' + p.stars + '★</b></li>';
          }).join("") + '</ul>' +
        '</div>';
      }).join("");

      return '<article class="person">' +
        '<header><h3>' + esc(person.name || "匿名") + '</h3>' +
          '<span>' + esc(fmtTime(person.created_at)) + '</span></header>' +
        groups +
      '</article>';
    }).join("");

    return '<section class="section who">' +
      '<div class="section-head"><h2>誰選了什麼</h2><span>' + details.length + ' 位填寫者</span></div>' +
      '<p class="who-note">名稱由填寫者自己填。每階段依指定道數，取他自己評分最高的菜色。</p>' +
      '<div class="people">' + cards + '</div>' +
    '</section>';
  }

  function render() {
    var totals = Object.keys(stats).map(function (k) { return stats[k].total; });
    var responses = totals.length ? Math.max.apply(null, totals) : 0;
    var count = status ? status.count : responses;
    var max = status ? status.max : 0;
    var full = max > 0 && count >= max;

    var sections = CATS.map(function (cat) {
      return '<section class="section">' +
        '<div class="section-head"><h2>' + esc(cat.name) + '</h2>' +
          '<span>' + cat.dishes.length + ' 道菜</span></div>' +
        '<div class="grid">' + sortedDishes(cat.dishes).map(dishCard).join("") + '</div>' +
      '</section>';
    }).join("");

    app.innerHTML =
      '<header class="hero"><div class="hero-inner">' +
        '<span class="eyebrow">評分結果</span>' +
        '<h1>' + esc(survey.title) + '</h1>' +
        '<p>每道菜的平均星數與 5～1 星的圓餅圖，資料即時來自問卷回覆。</p>' +
        '<div class="hero-stats">' +
          '<div><b>' + count + (max ? '<small> / ' + max + '</small>' : '') + '</b><span>份回覆</span></div>' +
          '<div><b>' + CATS.reduce(function (n, c) { return n + c.dishes.length; }, 0) + '</b><span>道菜色</span></div>' +
        '</div>' +
        (status
          ? '<p class="quota">' + (full
              ? "名額已滿（" + max + " 份），感謝填寫。"
              : "還有 " + (max - count) + " 個名額。") + '</p>'
          : "") +
        (cfg.SURVEY_URL ? '<a href="' + esc(cfg.SURVEY_URL) + '">← 回到問卷</a>' : "") +
      '</div></header>' +
      '<div class="shell">' +
        (count ? sections + whoSection() : '<main class="empty"><h1>尚無評分資料</h1>' +
          '<p>把問卷分享出去，收到第一份回覆後這裡就會出現統計。</p></main>') +
      '</div>';
  }

  function dishCard(dish) {
    var s = stats[dish.id] || { total: 0, avg: 0, counts: [0, 0, 0, 0, 0] };
    var legend = "";
    for (var star = 5; star >= 1; star--) {
      legend += '<li><i style="background:' + STAR_COLORS[star] + '"></i>' +
        '<span>' + star + '★</span>' +
        '<b>' + pct(s.counts[star - 1] || 0, s.total) + '%</b></li>';
    }

    return '<article class="dish">' +
      '<img src="' + esc(dish.img) + '" alt="' + esc(dish.name) + '" loading="lazy" width="900" height="675">' +
      '<div class="dish-head"><h3>' + esc(dish.name) + '</h3>' +
        '<div class="avg"><b>' + (s.total ? s.avg.toFixed(1) : "—") + '</b><span> / 5</span></div>' +
      '</div>' +
      '<p class="meta">' + (s.total ? s.total + ' 人評分' : "尚無評分") + '</p>' +
      '<div class="pie-row">' +
        '<div class="pie" style="' + pieStyle(s) + '" role="img" aria-label="' + esc(dish.name) + ' ' + esc(pieLabel(s)) + '"></div>' +
        '<ul class="legend">' + legend + '</ul>' +
      '</div>' +
    '</article>';
  }

  function rpc(name, body) {
    return fetch(cfg.SUPABASE_URL.replace(/\/+$/, "") + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.SUPABASE_ANON_KEY,
        Authorization: "Bearer " + cfg.SUPABASE_ANON_KEY
      },
      body: body
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (text) {
          throw new Error(text || ("HTTP " + res.status));
        });
      }
      return res.json();
    });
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

    rpc("dish_stats", "{}").then(function (rows) {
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
      ready = true;
      render();
    }).catch(function (err) {
      message(
        "讀取失敗",
        err && err.message ? err.message : "請稍後重新整理頁面。",
        "請確認 <code>supabase.sql</code> 已執行，且 <code>dish_stats()</code> 已授權給 anon。"
      );
    });

    // 誰選了什麼；舊版資料庫還沒建這個函式時就整區不顯示。
    rpc("response_details", "{}").then(function (rows) {
      details = Array.isArray(rows) ? rows : [];
      detailsOk = true;
      if (ready) render();
    }).catch(function () { /* 忽略 */ });

    // 名額資訊拿不到不影響統計顯示。
    rpc("survey_status", "{}").then(function (data) {
      if (data && typeof data.count === "number" && typeof data.max === "number") {
        status = { count: data.count, max: data.max };
        if (ready) render();
      }
    }).catch(function () { /* 舊版資料庫還沒建這個函式時就只顯示已收份數 */ });
  }

  load();
})();
