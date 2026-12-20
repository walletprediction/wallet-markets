(function () {
  var CFG = window.WPM_CONFIG || { feePct: 2, feeBps: 200, escrowMode: "closed", marketWindowHours: 24 };
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var st = { result: null, round: null, view: "home", sort: "hot", q: "", m: null, detail: null, pick: null, usd: 25, range: "6H", me: null, markets: [], showAll: false, busy: false };

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function trunc(w) { return w ? w.slice(0, 4) + "\u2026" + w.slice(-4) : ""; }
  function fmt(n) { return Math.floor(n).toLocaleString("en-US"); }
  function short(n) { if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "M"; if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, "") + "K"; return fmt(n); }
  function usd(n) { return n == null ? "" : "$" + short(n); }
  function px() { var p = CFG.wpmPriceUsd; return (p > 0 && Number.isFinite(p)) ? p : null; }
  function formatUsd(n) {
    if (!Number.isFinite(n) || n < 0) return "";
    if (n === 0) return "$0.00";
    if (n >= 1e6) { var m = n / 1e6; return "$" + (m >= 10 ? m.toFixed(0) : m.toFixed(1).replace(/\.0$/, "")) + "M"; }
    if (n >= 10000) return "$" + Math.round(n).toLocaleString("en-US");
    if (n >= 1) return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (n >= 0.01) return "$" + n.toFixed(2);
    if (n >= 0.0001) return "$" + n.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
    return "<$0.0001";
  }
  function usdOf(n) { var p = px(); return p == null ? "" : formatUsd(n * p); }
  function about(n) { var u = usdOf(n); return u ? "about " + u : ""; }
  function tokenUnit() {
    var t = String((CFG && CFG.ticker) || "wpm").replace(/^\$/, "");
    return "$" + t;
  }
  function money(n, compact) {
    var a = (compact ? short(n) : fmt(n)) + " " + tokenUnit();
    var u = about(n);
    return u ? a + " (" + u + ")" : a;
  }
  function slipWpm() {
    var p = px();
    if (p == null || !(st.usd > 0)) return null;
    return Math.floor(st.usd / p);
  }
  function usdLabel(n) { return "$" + fmt(n); }
  function paintPrice() {
    var el = $("amt-usd");
    if (el) {
      var n = slipWpm();
      if (n != null && n >= 1) el.textContent = usdLabel(st.usd) + " = " + fmt(n) + " " + tokenUnit();
      else if (n != null && st.usd > 0) el.textContent = "That is less than 1 " + tokenUnit() + " at the current price.";
      else if (!CFG.wpmMint) el.textContent = tokenUnit() + " amount shows at launch";
      else el.textContent = "A live " + tokenUnit() + " price is not available right now.";
    }
    all("[data-usd-of]").forEach(function (n) {
      var v = Number(CFG[n.getAttribute("data-usd-of")]);
      var u = about(v);
      n.textContent = u ? " (" + u + ")" : "";
    });
  }
  function pct(p) { return Math.round(p * 100); }
  function ago(t) {
    var s = Math.max(1, Math.round((Date.now() - t) / 1000));
    if (s < 60) return s + (s === 1 ? " second ago" : " seconds ago");
    var m = Math.round(s / 60); if (m < 60) return m + (m === 1 ? " minute ago" : " minutes ago");
    var h = Math.round(m / 60); if (h < 48) return h + (h === 1 ? " hour ago" : " hours ago");
    return Math.round(h / 24) + " days ago";
  }
  function dur(s) { s = Math.max(0, Math.round(s)); if (s < 90) return s + (s === 1 ? " second" : " seconds"); var m = Math.round(s / 60); if (m < 90) return m + " minutes"; var h = Math.round(m / 60); if (h < 48) return h + " hours"; return Math.round(h / 24) + " days"; }
  function agoShort(t) { var s = Math.max(1, Math.round((Date.now() - t) / 1000)); if (s < 60) return s + "s\u00a0ago"; var m = Math.round(s / 60); if (m < 60) return m + "m\u00a0ago"; var h = Math.round(m / 60); return h < 48 ? h + "h\u00a0ago" : Math.round(h / 24) + "d\u00a0ago"; }
  function left(t) { var m = Math.max(0, Math.round((t - Date.now()) / 60000)); if (m < 60) return m + " min left"; var h = Math.floor(m / 60); return h + "h " + (m % 60) + "m left"; }
  function sym(s) { return "$" + esc(s); }
  function initial(s) { var c = String(s || "").replace(/^\$/, "").trim().charAt(0); return c ? c.toUpperCase() : "?"; }
  function av(k, cls) { return '<img class="av ' + (cls || "") + '" src="/' + esc(k.pfp) + '" alt="" data-fb="' + esc(initial(k.name)) + '" loading="lazy" decoding="async">'; }
  function coinImg(m, size, cls) { return '<img class="ck' + (cls ? " " + cls : "") + '" src="' + esc(m.image) + '" alt="" data-fb="' + esc(initial(m.symbol)) + '" loading="lazy" decoding="async" width="' + size + '" height="' + size + '">'; }
  function notWpm(m) { var t = String(m.symbol || "").replace(/^\$/, "").toUpperCase(); return t !== "WPM" && t !== "WPD"; }
  function toast(msg) {
    var t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600);
  }
  function offlineErr() { var e = new Error("Betting is not open yet."); e.offline = true; return e; }
  async function api(path, opts) {
    opts = opts || {};
    var r;
    try {
      r = await fetch(path, { method: opts.method || "GET", headers: opts.body ? { "content-type": "application/json" } : {}, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: "same-origin" });
    } catch (e) { throw offlineErr(); }
    var j = await r.json().catch(function () { return null; });
    if (!j || j.offline) throw offlineErr();
    if (r.status === 202) return { pending: true };
    if (!r.ok) { var err = new Error(j.error || "Something went wrong."); err.status = r.status; throw err; }
    return j;
  }

  all("[data-fee]").forEach(function (el) { el.textContent = String(CFG.feePct); });
  all("[data-window]").forEach(function (el) { el.textContent = String(CFG.marketWindowHours); });
  all("[data-cfg]").forEach(function (el) { var v = CFG[el.getAttribute("data-cfg")]; if (v != null) el.textContent = Number(v).toLocaleString("en-US"); });

  /* ---------- account ---------- */
  function paintMe() {
    var on = !!(st.me && st.me.wallet);
    var hasBal = on && st.me.balance != null;
    all("[data-bal]").forEach(function (el) { el.hidden = !hasBal; });
    all("[data-bal-amt]").forEach(function (el) { el.textContent = hasBal ? fmt(st.me.balance) : "0"; });
    all("[data-bal-usd]").forEach(function (el) { var u = hasBal ? about(st.me.balance) : ""; el.textContent = u; el.hidden = !u; });
    all("[data-connect]").forEach(function (el) {
      var mob = el.hasAttribute("data-mobile-connect");
      el.hidden = mob && on;
      el.textContent = on ? trunc(st.me.wallet) : (mob ? "Connect" : "Connect wallet");
      el.classList.toggle("on", on);
    });
  }
  async function loadMe() { try { st.me = await api("/api/me"); } catch (e) { st.me = null; } paintMe(); }

  function closeSheet() { var s = document.querySelector(".sheet-bg"); if (s) s.remove(); }
  function openSheet(html) {
    closeSheet();
    var bg = document.createElement("div"); bg.className = "sheet-bg";
    bg.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + html + '<button class="x" type="button" data-close>Close</button></div>';
    bg.addEventListener("click", function (e) { if (e.target === bg || e.target.closest("[data-close]")) closeSheet(); });
    document.body.appendChild(bg);
    return bg;
  }
  function walletSheet(after) {
    var opts = window.WPMWallet.WALLETS.map(function (w) {
      var here = !!w.get();
      var mark = '<img src="/wallets/' + w.id + '.svg" alt="" width="28" height="28">';
      return '<button class="wopt" type="button" data-w="' + w.id + '">' + mark + w.name + '<span>' + (here ? "Detected" : "Open app") + '</span></button>';
    }).join("");
    var bg = openSheet('<h2 class="display">Connect wallet</h2><p>Sign one message to prove the wallet is yours. It is not a transaction and costs nothing.</p><div class="wopts">' + opts + '</div><p class="err" id="w-err" hidden></p>');
    bg.querySelector(".wopts").addEventListener("click", async function (e) {
      var b = e.target.closest("[data-w]"); if (!b) return;
      var w = window.WPMWallet.WALLETS.filter(function (x) { return x.id === b.getAttribute("data-w"); })[0];
      var err = $("w-err");
      if (!w.get()) {
        if (/Android|iPhone|iPad/i.test(navigator.userAgent)) { location.href = w.deeplink(location.href); return; }
        window.open(w.install, "_blank", "noopener"); return;
      }
      try {
        b.querySelector("span").textContent = "Check your wallet";
        var c = await window.WPMWallet.connect(w.id);
        var n = await api("/api/auth/nonce", { method: "POST", body: { wallet: c.address } });
        var sig = await window.WPMWallet.signText(c.provider, n.message);
        await api("/api/auth/verify", { method: "POST", body: { wallet: c.address, signature: sig } });
        closeSheet(); await loadMe(); toast("Connected " + trunc(c.address));
        if (after) after();
      } catch (ex) {
        b.querySelector("span").textContent = "Detected";
        err.hidden = false; err.textContent = (ex && ex.offline) ? "Betting is not open yet." : (ex && ex.message ? ex.message : "Could not connect.");
      }
    });
  }
  function accountSheet() {
    if (!st.me || !st.me.wallet) return walletSheet();
    var bg = openSheet('<h2 class="display">Your wallet</h2><div class="acct"><div><span>Address</span><b>' + trunc(st.me.wallet) + '</b></div>' + (st.me.balance != null ? '<div><span>Token balance</span><b>' + money(st.me.balance) + '</b></div>' : "") + '</div><div class="wopts"><a class="wopt" href="#/portfolio">Portfolio</a><button class="wopt" type="button" data-out>Disconnect</button></div>');
    bg.querySelector("a.wopt").addEventListener("click", closeSheet);
    bg.querySelector("[data-out]").addEventListener("click", async function () { await api("/api/auth/logout", { method: "POST" }); st.me = null; paintMe(); closeSheet(); route(); });
  }
  all("[data-connect]").forEach(function (b) { b.addEventListener("click", function () { st.me && st.me.wallet ? accountSheet() : walletSheet(); }); });
  all("[data-profile]").forEach(function (b) { b.addEventListener("click", accountSheet); });

  /* ---------- home ---------- */
  var kolMap = null;
  function kolInfo(id) { return kolMap && kolMap[id] || null; }
  async function ensureKols() {
    if (!land.kols) { try { land.kols = await api("/api/kols"); } catch (e) { land.kols = window.WPM_KOLS || []; } }
    if (!kolMap) { kolMap = {}; land.kols.forEach(function (k) { kolMap[k.id] = k; }); }
  }
  function seenLine(k) { var x = kolInfo(k.id); var n = x && x.buysSeen; return n > 0 ? n + (n === 1 ? " buy tracked" : " buys tracked") : esc(k.lane || ""); }
  function solscanToken(m) { return "https://solscan.io/token/" + encodeURIComponent(m.mint || m.id); }
  function cardHtml(m) {
    var live = m.volume > 0;
    var rows = m.top.map(function (o) {
      var k = o.kol;
      return '<div class="orow" data-pick="' + esc(k.id) + '">' + av(k) + '<div class="mid"><span class="nm">' + esc(k.name) + '</span><span class="sub">' + seenLine(k) + '</span></div>' +
        (live ? '<span class="pc">' + pct(o.pct) + '<i>%</i></span>' : "") +
        (o.in ? '<span class="buy off">Bought</span>' : '<span class="buy">Buy</span>') + '</div>';
    }).join("");
    var lead = live && m.top[0] ? '<div class="card-lead"><b>' + pct(m.top[0].pct) + '<i>%</i></b><span>' + esc(m.top[0].kol.name) + '</span></div>' : "";
    var foot = '<span class="cf"><b>' + (live ? money(m.volume, true) : (m.mcapUsd ? usd(m.mcapUsd) : "")) + '</b>' + (live ? " vol" : (m.mcapUsd ? " MC" : "")) + '</span>' +
      '<span class="cf">Round ' + m.round.number + '</span>' +
      '<span class="cf">' + (m.closesAt ? left(m.closesAt) : "Graduated " + agoShort(m.graduatedAt)) + '</span>' +
      '<a class="cf-sol" href="' + solscanToken(m) + '" target="_blank" rel="noopener" aria-label="' + sym(m.symbol) + ' on Solscan">Solscan</a>';
    return '<div class="card" role="link" tabindex="0" data-m="' + esc(m.id) + '" aria-label="Who buys ' + sym(m.symbol) + ' next">' +
      '<div class="card-head">' + coinImg(m, 40, "sq") + '<div class="card-q">Who buys <span class="tk">' + sym(m.symbol) + '</span> next?</div>' + lead + '</div>' +
      '<div class="rows">' + rows + '</div><div class="card-foot">' + foot + '</div></div>';
  }
  function skCards(n) {
    var one = '<div class="card sk" aria-hidden="true"><div class="sk-head"><i class="sk-c"></i><div><i class="sk-l w70"></i><i class="sk-l w40"></i></div></div><div class="sk-rows"><i class="sk-r"></i><i class="sk-r"></i><i class="sk-r"></i></div><i class="sk-l w55 sk-foot"></i></div>';
    return new Array(n + 1).join(one);
  }
  async function loadList() {
    var grid = $("grid");
    if (!st.markets.length) grid.innerHTML = skCards(6);
    var lh = $("list-h"); if (lh) lh.textContent = st.q ? "Results for " + st.q : ({ hot: "Hot markets", "new": "New markets", closing: "Closing soon" })[st.sort] || "Markets";
    await ensureKols();
    try {
      st.markets = (await api("/api/markets?sort=" + st.sort + "&q=" + encodeURIComponent(st.q))).filter(notWpm);
      grid.innerHTML = st.markets.length ? st.markets.map(cardHtml).join("") :
        (st.q ? '<div class="empty"><b>Nothing matches that.</b>Search by ticker, coin name or KOL.</div>' : '<div class="empty"><b>No open markets right now.</b>A market opens as soon as the next coin graduates. This page updates on its own.</div>');
      fillBars();
    } catch (e) { st.markets = []; grid.innerHTML = '<div class="empty"><b>Markets did not load.</b>The board refreshes on its own every 15 seconds.</div>'; }
    loadFeeds();
    loadBuys();
  }
  async function loadFeeds() {
    var host = $("feeds"), html = "";
    try {
      var paid = await api("/api/paid");
      if (paid.length) html += '<div class="paid"><h3>Just settled</h3>' + paid.map(function (p) {
        return '<a class="pr" href="#/market/' + esc(p.marketId) + '">' + av(p.kol) + '<div class="tx"><b>' + esc(p.kol.name) + '</b> bought ' + sym(p.symbol) + ', round ' + p.round + '</div><div class="got">' + (p.paid > 0 ? money(p.paid, true) + " paid" : '<span class="mute">Settled</span>') + '</div></a>';
      }).join("") + '</div>';
    } catch (e) { /* no feed until the API answers */ }
    host.innerHTML = html; host.hidden = !html;
  }
  function trimAmt(n, d) {
    var s = Number(n).toFixed(d);
    if (s.indexOf(".") >= 0) s = s.replace(/0+$/, "").replace(/\.$/, "");
    return s;
  }
  function buysPaid(b) {
    if (b.paidSol != null && b.paidSol > 0) return trimAmt(b.paidSol, b.paidSol >= 1 ? 2 : 3) + " SOL";
    if (b.paidUsdc != null && b.paidUsdc > 0) return trimAmt(b.paidUsdc, 2) + " USDC";
    return "";
  }
  function buysHtml(list) {
    if (!list.length) return '<p class="buys-empty">No buys from the watched wallets yet. They show up here within seconds of landing on chain.</p>';
    return '<ul class="buys-list">' + list.map(function (b) {
      var href = b.open && b.marketId ? "#/market/" + b.marketId : (b.coinUrl || b.proof || "");
      var ext = href && href.charAt(0) !== "#";
      var coin = '<span class="tk">' + sym(b.symbol) + '</span>';
      coin = href ? '<a class="trow-coin" href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener"' : "") + '>' + coin + '</a>' : '<span class="trow-coin">' + coin + '</span>';
      var meta = [b.at ? agoShort(b.at) : "", b.mcapUsd ? usd(b.mcapUsd) + " MC" : ""].filter(Boolean).join(", ");
      var tx = b.proof ? '<a class="trow-tx" href="' + esc(b.proof) + '" target="_blank" rel="noopener">Solscan</a>' : "";
      return '<li class="trow"><span class="trow-av">' + av(b.kol) + coinImg(b, 20, "trow-badge") + '</span>' +
        '<div class="trow-main"><div class="trow-who"><b>' + esc(b.kol.name) + '</b> bought ' + coin + '</div><div class="trow-meta">' + meta + '</div></div>' +
        '<div class="trow-side"><b class="trow-sz">' + esc(buysPaid(b)) + '</b>' + tx + '</div></li>';
    }).join("") + "</ul>";
  }
  var buysKey = null;
  function paintBuys(list) {
    var html = '<div class="buys-head"><h2 class="display">Tracked buys</h2><span class="live-dot" aria-hidden="true"></span><span class="buys-sub">Live from chain</span></div>' + buysHtml(list);
    var el = $("list-buys");
    if (el) el.innerHTML = html;
  }
  async function loadBuys() {
    try {
      var b = await api("/api/buys?limit=30");
      if (!Array.isArray(b)) return;
      var key = JSON.stringify(b);
      if (key === buysKey) return;
      buysKey = key;
      paintBuys(b);
    } catch (e) {
      if (!buysKey) paintBuys([]);
    }
  }

  /* ---------- landing ---------- */
  /* illustrative token showcase only: not a market, not fetched, not bettable.
     a live-looking odds chart: every second a new point is added and the window scrolls left. */
  var SAMPLE = [
    { id: "cupseyy", name: "Cupsey", pfp: "pfps/Cupseyy.jpg", base: [28, 26, 30, 33, 36, 34, 40, 43, 47, 50, 53, 55, 57, 58, 59, 60] },
    { id: "cented7", name: "Cented", pfp: "pfps/Cented7.jpg", base: [30, 31, 29, 28, 27, 29, 26, 25, 26, 24, 25, 24, 23, 24, 23, 23] },
    { id: "dior100x", name: "Dior", pfp: "pfps/Dior100x.jpg", base: [22, 21, 20, 21, 19, 20, 18, 19, 18, 17, 18, 17, 17, 16, 17, 17] }
  ];
  var SAMPLE_LEN = 32, SAMPLE_TICK = 1000;
  var sampleHist = null, sampleIncoming = null, sampleTickAt = 0, sampleRo, sampleLoop, sampleReduce = false;
  function sampleKol(row) {
    var k = (land.kols || []).filter(function (x) { return x.id === row.id; })[0];
    return k ? { id: k.id, name: k.name, pfp: k.pfp } : { id: row.id, name: row.name, pfp: row.pfp };
  }
  function sampleReduceOn() {
    try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
  }
  function sampleJitter(n) { return (Math.random() + Math.random() - 1) * n; }
  function sampleWalk(prev) {
    /* Cupsey stays the favorite in a 55-65 band; the other two split the rest. */
    var a = Math.max(55, Math.min(65, prev[0] + sampleJitter(1.4)));
    var rest = 100 - a;
    var bMin = Math.max(10, rest - 28), bMax = Math.min(32, rest - 8);
    var b = Math.max(bMin, Math.min(bMax, prev[1] + sampleJitter(1.8)));
    var c = rest - b;
    return [a, b, c];
  }
  function sampleShare(vals) {
    var p = vals.slice(), r = p.map(Math.floor), rem = 100 - r.reduce(function (s, n) { return s + n; }, 0);
    var order = [0, 1, 2].sort(function (i, j) { return (p[j] - r[j]) - (p[i] - r[i]); });
    for (var k = 0; k < rem; k++) r[order[k % 3]]++;
    return r;
  }
  function sampleSeed() {
    var hist = SAMPLE.map(function (row) { return row.base.slice(); });
    var last = [hist[0][hist[0].length - 1], hist[1][hist[1].length - 1], hist[2][hist[2].length - 1]];
    while (hist[0].length < SAMPLE_LEN) {
      last = sampleWalk(last);
      hist[0].push(last[0]); hist[1].push(last[1]); hist[2].push(last[2]);
    }
    return hist;
  }
  function sampleLatest() {
    if (sampleIncoming) return sampleIncoming;
    if (!sampleHist) return [60, 23, 17];
    var n = sampleHist[0].length;
    return [sampleHist[0][n - 1], sampleHist[1][n - 1], sampleHist[2][n - 1]];
  }
  function samplePaintPcts(vals) {
    var share = sampleShare(vals), colors = COL();
    var leg = $("sample-legend"), rows = $("sample-rows");
    if (leg) {
      var labels = leg.querySelectorAll("[data-sample-pct]");
      if (labels.length === SAMPLE.length) {
        labels.forEach(function (el, i) { el.textContent = share[i] + "%"; });
      } else {
        leg.innerHTML = SAMPLE.map(function (row, i) {
          return '<span class="lg"><i style="background:' + colors[i] + '"></i><b>' + esc(sampleKol(row).name) + '</b> <span data-sample-pct>' + share[i] + '%</span></span>';
        }).join("");
      }
    }
    if (rows) {
      var pcs = rows.querySelectorAll(".pc");
      if (pcs.length === SAMPLE.length) {
        pcs.forEach(function (el, i) { el.innerHTML = share[i] + "<span>%</span>"; });
      }
    }
  }
  function paintExample() {
    var rows = $("sample-rows"), leg = $("sample-legend");
    if (!rows || !leg) return;
    sampleReduce = sampleReduceOn();
    if (!sampleHist) sampleHist = sampleSeed();
    var colors = COL();
    var share = sampleShare(sampleLatest());
    if (!rows.childElementCount) {
      rows.innerHTML = SAMPLE.map(function (row, i) {
        var k = sampleKol(row);
        return '<div class="orow">' + av(k) + '<div class="nm">' + esc(k.name) + '</div><div class="pc">' + share[i] + '<span>%</span></div></div>';
      }).join("");
    } else {
      /* pfps can arrive after the first paint, once the wallet list loads */
      rows.querySelectorAll("img.av").forEach(function (img, i) {
        var k = sampleKol(SAMPLE[i]);
        if (img.getAttribute("src") !== "/" + k.pfp) { img.setAttribute("src", "/" + k.pfp); img.setAttribute("data-fb", initial(k.name)); }
      });
    }
    samplePaintPcts(sampleLatest());
    if (!sampleRo && typeof ResizeObserver !== "undefined") {
      sampleRo = new ResizeObserver(function () { drawSampleChart(); });
      if ($("sample-plot")) sampleRo.observe($("sample-plot"));
    }
    drawSampleChart();
    if (!sampleLoop) startSampleLoop();
  }
  function startSampleLoop() {
    if (sampleLoop) return;
    sampleLoop = true;
    if (sampleReduce) return;
    sampleIncoming = sampleWalk(sampleLatest());
    sampleTickAt = performance.now();
    var step = function (now) {
      if (!sampleLoop || sampleReduceOn()) return;
      if (now - sampleTickAt >= SAMPLE_TICK) {
        if (sampleIncoming) {
          sampleHist[0].push(sampleIncoming[0]);
          sampleHist[1].push(sampleIncoming[1]);
          sampleHist[2].push(sampleIncoming[2]);
          if (sampleHist[0].length > SAMPLE_LEN) {
            sampleHist[0].shift(); sampleHist[1].shift(); sampleHist[2].shift();
          }
          samplePaintPcts([sampleHist[0][sampleHist[0].length - 1], sampleHist[1][sampleHist[1].length - 1], sampleHist[2][sampleHist[2].length - 1]]);
        }
        sampleIncoming = sampleWalk(sampleLatest());
        sampleTickAt = now;
      }
      if (document.body.getAttribute("data-view") === "home" && !document.hidden) drawSampleChart(now);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function sampleBuildChart(host, W, H, colors, reduce) {
    var padR = 32, padT = 16, padB = 6, w = W - padR, h = H - padT - padB, ymax = 80, out = "";
    for (var g = 0; g <= 4; g++) {
      var y = Math.round(padT + h - (h * g / 4)) + 0.5;
      out += '<line x1="0" x2="' + w + '" y1="' + y + '" y2="' + y + '" stroke="currentColor" stroke-width="1" shape-rendering="crispEdges"/>';
      out += '<text x="' + (W - 2) + '" y="' + (y + 3) + '" text-anchor="end">' + Math.round(ymax * g / 4) + '%</text>';
    }
    out += '<defs><clipPath id="sample-clip"><rect x="0" y="' + (padT - 2) + '" width="' + w + '" height="' + (h + 8) + '"/></clipPath></defs>';
    out += '<g clip-path="url(#sample-clip)">';
    colors.forEach(function (c, i) {
      out += '<path data-sample-line="' + i + '" d="" fill="none" stroke="' + c + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>';
      out += '<circle data-sample-dot="' + i + '" cx="0" cy="0" r="3.5" fill="' + c + '"/>';
      if (!reduce) out += '<circle class="sample-pulse" data-sample-pulse="' + i + '" cx="0" cy="0" r="3.5" fill="none" stroke="' + c + '" stroke-width="1.25"/>';
    });
    out += "</g>";
    host.innerHTML = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Odds for who buys $wpm next">' + out + '</svg>';
    host.setAttribute("data-sw", W); host.setAttribute("data-sh", H); host.setAttribute("data-st", theme());
  }
  function drawSampleChart(now) {
    var host = $("sample-plot"); if (!host) return;
    var W = Math.round(host.clientWidth || 340), H = Math.max(120, Math.round(W * 0.36));
    var colors = COL();
    var padR = 32, padT = 16, padB = 6, w = W - padR, h = H - padT - padB, ymax = 80;
    var reduce = sampleReduceOn();
    if (host.getAttribute("data-sw") !== String(W) || host.getAttribute("data-sh") !== String(H) || host.getAttribute("data-st") !== theme() || !host.querySelector("svg")) {
      sampleBuildChart(host, W, H, colors, reduce);
    }
    var frac = 0, pts = [];
    if (!sampleHist) sampleHist = sampleSeed();
    for (var s = 0; s < 3; s++) pts[s] = sampleHist[s].slice();
    if (!reduce && sampleIncoming) {
      frac = Math.max(0, Math.min(1, ((now != null ? now : performance.now()) - sampleTickAt) / SAMPLE_TICK));
      pts[0].push(sampleIncoming[0]); pts[1].push(sampleIncoming[1]); pts[2].push(sampleIncoming[2]);
    }
    var span = SAMPLE_LEN - 1;
    pts.forEach(function (series, i) {
      var dd = "", py = null, px = null;
      series.forEach(function (v, k) {
        var x = w * (k - frac) / span;
        var yy = padT + h - h * Math.max(0, Math.min(ymax, v)) / ymax;
        if (k === 0) dd += "M" + x.toFixed(1) + " " + yy.toFixed(1);
        else dd += "L" + x.toFixed(1) + " " + yy.toFixed(1);
        if (x <= w) { px = x; py = yy; }
      });
      var line = host.querySelector('[data-sample-line="' + i + '"]');
      var dot = host.querySelector('[data-sample-dot="' + i + '"]');
      var pulse = host.querySelector('[data-sample-pulse="' + i + '"]');
      if (line) line.setAttribute("d", dd);
      var show = px != null && px >= 0;
      if (dot) {
        dot.setAttribute("cx", show ? px.toFixed(1) : "-20");
        dot.setAttribute("cy", show ? py.toFixed(1) : "-20");
      }
      if (pulse) {
        pulse.setAttribute("cx", show ? px.toFixed(1) : "-20");
        pulse.setAttribute("cy", show ? py.toFixed(1) : "-20");
      }
    });
  }

  var land = { kols: null, pick: null };
  function shortAddr(w) { return trunc(w); }
  function whoHtml(k) {
    var seen = k.buysSeen > 0 ? k.buysSeen + (k.buysSeen === 1 ? " buy" : " buys") + " seen so far" : "No buys seen yet";
    return '<img class="av" src="/' + esc(k.pfp) + '" alt="" data-fb="' + esc(initial(k.name)) + '" width="56" height="56"><div class="who-t"><b>' + esc(k.name) + '</b><span>@' + esc(k.handle) + ' on ' + esc(k.lane) + '</span><span>' + seen + '</span></div><a class="who-l" aria-label="' + esc(k.name) + ' wallet on Solscan" href="https://solscan.io/account/' + esc(k.wallet) + '" target="_blank" rel="noopener">' + shortAddr(k.wallet) + '</a>';
  }
  function pickFace(id) {
    land.pick = id;
    var k = land.kols.filter(function (x) { return x.id === id; })[0]; if (!k) return;
    all(".face").forEach(function (f) { f.classList.toggle("on", f.getAttribute("data-k") === id); });
    var w = document.querySelector(".who-card"); if (w) w.innerHTML = whoHtml(k);
  }
  function paintWall() {
    var wall = $("wall"), ks = land.kols; if (!wall || !ks || !ks.length) { if (wall) wall.innerHTML = ""; return; }
    var kc = $("kol-count"); if (kc) kc.textContent = ks.length;
    paintExample();
    var sorted = ks.slice().sort(function (a, b) { return (b.buysSeen || 0) - (a.buysSeen || 0) || String(a.name).localeCompare(b.name); });
    var show = land.allWallets ? sorted : sorted.slice(0, 12);
    wall.innerHTML = '<div class="sec-head"><h2 class="display">Watched wallets</h2><span class="sec-sub">' + ks.length + ' KOL wallets, every buy read on chain</span></div>' +
      '<div class="wtiles">' + show.map(function (k) {
        var n = k.buysSeen || 0;
        return '<a class="wt" href="https://solscan.io/account/' + esc(k.wallet) + '" target="_blank" rel="noopener" aria-label="' + esc(k.name) + ' wallet on Solscan">' + av(k) +
          '<span class="wt-t"><b>' + esc(k.name) + '</b><span>@' + esc(k.handle) + '</span></span>' +
          '<span class="wt-n"><b>' + n + '</b><span>' + (n === 1 ? "buy" : "buys") + '</span></span></a>';
      }).join("") + '</div>' +
      (ks.length > 12 ? '<button class="more-w" type="button" id="wall-all">' + (land.allWallets ? "Show fewer" : "Show all " + ks.length + " wallets") + '</button>' : "");
  }
  function paintStats(n) {
    var box = $("land-live"); if (!box) return;
    $("ls-open").hidden = !n; $("ls-n").textContent = n ? fmt(n) : "";
    $("ls-cap").textContent = "$" + fmt(CFG.minMcapUsd || 20000);
    $("ls-hrs").textContent = fmt(CFG.maxKeepAgeHours || 24);
    box.hidden = false;
  }
  async function loadHome() {
    var h = $("land-h");
    if (h && !h.querySelector("em")) { var t = h.textContent, i = t.indexOf("? "); if (i > 0) h.innerHTML = esc(t.slice(0, i + 2)) + "<em>" + esc(t.slice(i + 2)) + "</em>"; }
    await ensureKols();
    paintWall();
    try {
      var ms = (await api("/api/markets?sort=new")).filter(notWpm);
      st.markets = ms;
      paintStats(ms.length);
      $("rail").hidden = !ms.length;
      $("rail-row").innerHTML = ms.slice(0, 6).map(cardHtml).join(""); fillBars();
      if (0) ms.map(function (m) {
        return '<a class="rc" href="#/market/' + esc(m.id) + '">' + coinImg(m, 48) + '<div class="rc-t"><b>' + sym(m.symbol) + '</b><span>' + (m.mcapUsd ? usd(m.mcapUsd) + " market cap" : "Graduated " + ago(m.graduatedAt)) + '</span></div></a>';
      }).join("");
    } catch (e) { $("rail").hidden = true; paintStats(0); }
    loadBuys();
  }
  $("wall").addEventListener("click", function (e) { if (e.target.closest("#wall-all")) { land.allWallets = !land.allWallets; paintWall(); } });
  /* a coin image that fails to load is asked for once more, then the server's own fallback shows */
  document.addEventListener("error", function (e) {
    var im = e.target;
    if (!(im instanceof HTMLImageElement) || !im.hasAttribute("data-fb")) return;
    if (im.classList.contains("ck") && !im.dataset.retry) { im.dataset.retry = "1"; setTimeout(function () { im.src = im.src.split("?")[0] + "?r=" + Date.now(); }, 1500); return; }
    var fb = document.createElement("span");
    fb.className = im.className + " fb"; if (im.id) fb.id = im.id; fb.setAttribute("aria-hidden", "true"); fb.textContent = im.getAttribute("data-fb") || "?";
    var w = im.getAttribute("width"); if (w) { fb.style.width = w + "px"; fb.style.height = w + "px"; }
    im.replaceWith(fb);
  }, true);
  function gridClick(e) {
    if (e.target.closest("a")) return;
    var c = e.target.closest(".card"); if (!c || c.classList.contains("sk")) return;
    var b = e.target.closest("[data-pick]");
    st.pick = b ? b.getAttribute("data-pick") : null;
    location.hash = "#/market/" + c.getAttribute("data-m");
  }
  function gridKey(e) { if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("card")) { e.preventDefault(); gridClick(e); } }
  ["grid", "rail-row"].forEach(function (id) { $(id).addEventListener("click", gridClick); $(id).addEventListener("keydown", gridKey); });
  function paintCats() {
    var pane = document.body.getAttribute("data-list-pane") === "buys" && st.view === "list";
    all("#sorts button").forEach(function (x) {
      var on = x.hasAttribute("data-pane") ? pane : (!pane && (st.view === "list" || st.view === "home") && x.getAttribute("data-sort") === st.sort);
      x.classList.toggle("on", on); x.setAttribute("aria-selected", on ? "true" : "false");
    });
  }
  $("sorts").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.hasAttribute("data-pane")) document.body.setAttribute("data-list-pane", "buys");
    else { document.body.removeAttribute("data-list-pane"); st.sort = b.getAttribute("data-sort"); }
    if (st.view !== "list") location.hash = "#/markets"; else { paintCats(); loadList(); }
  });
  var qt; $("q").addEventListener("input", function () {
    clearTimeout(qt); var v = this.value.trim(); qt = setTimeout(function () { st.q = v; if (st.view !== "list") location.hash = "#/markets"; else loadList(); }, 200);
  });

  /* ---------- chart ---------- */
  function COL() {
    return document.documentElement.getAttribute("data-theme") === "light" ? ["#3D5EF0", "#0B1228", "#5C6884"] : ["#4C6FFF", "#EEF1FA", "#8A98B8"];
  }
  var RANGE = { "1H": 3600e3, "6H": 6 * 3600e3, "1D": 24 * 3600e3, "All": Infinity };
  function clock(t) { return new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); }
  function drawChart() {
    var d = st.detail; if (!d) return;
    var host = $("plot"); if (!host) return;
    var W = Math.round(host.clientWidth || 340), H = Math.round(Math.max(220, Math.min(380, W * (W > 500 ? 0.42 : 0.62))));
    var now = Date.now(), from = Math.max(d.openedAt, now - RANGE[st.range]);
    if (d.status !== "open" && d.closedAt) now = Math.max(d.closedAt, from + 1);
    var colors = COL();
    var empty = !(d.history && d.history.length);
    var padR = 44, padT = 12, padB = 28, w = W - padR, h = H - padT - padB, out = "", ymax = 100, series = [];
    if (!empty) {
      series = d.top.slice(0, 3).map(function (_, i) {
        var pts = [], before = 0;
        d.history.forEach(function (x) { if (x.t < from) before = x.pct[i]; else pts.push([x.t, x.pct[i] * 100]); });
        pts.unshift([from, before * 100]);
        pts.push([now, pts[pts.length - 1][1]]);
        return pts;
      });
      var mx = 0; series.forEach(function (sr) { sr.forEach(function (pt) { if (pt[1] > mx) mx = pt[1]; }); });
      ymax = Math.min(100, Math.max(20, Math.ceil((mx + 4) / 20) * 20));
    } else {
      /* no bets yet: flat lines at the current odds for the wallets in the legend */
      series = d.top.slice(0, 3).map(function (o) { var v = (o.pct || 0) * 100; return [[from, v], [now, v]]; });
      var fm = 0; series.forEach(function (sr) { if (sr[0][1] > fm) fm = sr[0][1]; });
      ymax = Math.min(100, Math.max(20, Math.ceil((fm + 4) / 20) * 20));
    }
    for (var g = 0; g <= 4; g++) {
      var y = Math.round(padT + h - (h * g / 4)) + 0.5;
      out += '<line x1="0" x2="' + w + '" y1="' + y + '" y2="' + y + '" stroke="currentColor" stroke-width="1" stroke-dasharray="' + (g === 0 ? "0" : "2 4") + '" shape-rendering="crispEdges"/>';
      out += '<text x="' + (W - 2) + '" y="' + (y + 4) + '" text-anchor="end">' + Math.round(ymax * g / 4) + '%</text>';
    }
    var span = Math.max(1, now - from);
    for (var tx = 0; tx <= 3; tx++) {
      var t = from + span * tx / 3, xx = w * tx / 3;
      out += '<text class="xl" x="' + xx.toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + (tx === 0 ? "start" : tx === 3 ? "end" : "middle") + '">' + clock(t) + '</text>';
    }
    {
      series.slice().reverse().forEach(function (sr, ri) { var i = series.length - 1 - ri;
        var dd = "", py = null;
        sr.forEach(function (pt, k) {
          var x = (w * (pt[0] - from) / span).toFixed(1), yy = (padT + h - h * pt[1] / ymax - (empty ? (series.length - 1 - i) * 8 + 2 : 0)).toFixed(1);
          if (k === 0) dd += "M" + x + " " + yy; else dd += "L" + x + " " + py + "L" + x + " " + yy;
          py = yy;
        });
        out += '<path d="' + dd + '" fill="none" stroke="' + colors[i] + '" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round"/>';
        out += '<circle cx="' + w + '" cy="' + py + '" r="' + (empty ? 3.5 : 4) + '" fill="' + colors[i] + '"/>';
      });
    }
    host.innerHTML = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Odds over time">' + out + '</svg>';
  }
  $("range").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    st.range = b.textContent; all("#range button").forEach(function (x) { x.classList.toggle("on", x === b); }); drawChart();
  });

  /* ---------- market ---------- */
  function outcome(id) { var d = st.detail; for (var i = 0; i < d.outcomes.length; i++) if (d.outcomes[i].kol.id === id) return d.outcomes[i]; return d.outcomes[0]; }
  function quoteLocal() {
    var d = st.detail, o = outcome(st.pick), stake = slipWpm() || 0;
    var total = d.volume + stake, win = o.pool + stake, losing = total - win;
    var winnings = win > 0 ? stake * losing / win : 0, fee = winnings * CFG.feeBps / 10000;
    return { share: total > 0 ? win / total : 0, net: Math.floor(winnings - fee), whole: winnings <= 0 };
  }
  function pickable() { return st.detail.outcomes.filter(function (o) { return !o.in; }); }
  function renderMarket() {
    var d = st.detail; if (!d) return;
    var pk = pickable();
    if (!st.pick || !pk.some(function (o) { return o.kol.id === st.pick; })) st.pick = (pk[0] || d.outcomes[0]).kol.id;
    document.title = "$" + d.symbol + " | wallet prediction market";
    $("m-tkr").textContent = "$" + d.symbol;
    var ck = $("m-ck");
    if (ck.tagName !== "IMG") { var ni = document.createElement("img"); ni.className = "ck"; ni.id = "m-ck"; ck.replaceWith(ni); ck = ni; }
    if (ck.getAttribute("src") !== d.image) { ck.setAttribute("data-fb", initial(d.symbol)); ck.alt = ""; ck.src = d.image; }
    $("m-gt").textContent = (d.launchpad ? d.launchpad + ", " : "") + "graduated " + ago(d.graduatedAt) + ", round " + d.round.number;
    $("m-q2").innerHTML = $("m-q").innerHTML = 'Who buys <span class="tk">' + sym(d.symbol) + "</span> next?";
    var open = d.status === "open", empty = open && d.poolTotal === 0;
    $("m-meta").innerHTML = '<span><b>' + (d.volume > 0 ? money(d.volume, true) : money(0)) + '</b> vol</span>' + (open ? '<span><b>' + left(d.closesAt) + '</b></span>' : "") + (d.mcapUsd ? '<span><b>' + usd(d.mcapUsd) + '</b> MC</span>' : "") + '<span><b>' + d.bettors + '</b> ' + (d.bettors === 1 ? "bettor" : "bettors") + '</span>' + (d.alreadyIn ? '<span><b>' + d.alreadyIn + ' of ' + d.listed + '</b> already in</span>' : "");
    var s = "";
    if (!open) s = '<div class="status-line"><span>' + esc(d.closeReason || "This market is closed.") + '</span></div>';
    else s = "";
    $("m-status").innerHTML = s;
    $("chart-sec").hidden = false;
    $("outs").classList.toggle("is-empty", empty);
    $("legend").innerHTML = d.top.slice(0, 3).map(function (o, i) { return '<span class="lg"><i style="background:' + COL()[i] + '"></i>' + esc(o.kol.name) + (empty ? "" : ' <b>' + pct(o.pct) + "%</b>") + '</span>'; }).join("");
    var live = pk, already = d.outcomes.filter(function (o) { return o.in; });
    var list = st.showAll ? live : live.slice(0, 8);
    if (!st.showAll && list.every(function (o) { return o.kol.id !== st.pick; })) list = list.concat([outcome(st.pick)]);
    $("outs").innerHTML = list.map(function (o) {
      var k = o.kol, cls = (k.id === st.pick ? " on" : "");
      return '<div class="out' + cls + '" data-pick="' + esc(k.id) + '" role="button" tabindex="0" aria-pressed="' + (k.id === st.pick) + '">' + av(k) + '<div class="who"><div class="n">' + esc(k.name) + '</div><div class="l">' + seenLine(k) + '<span class="wm">' + trunc(k.wallet) + '</span></div></div>' + (empty ? '<div class="pc idle">No bets</div>' : '<div class="pc">' + pct(o.pct) + '<i>%</i><span class="bar" aria-hidden="true"><i data-w="' + pct(o.pct) + '"></i></span></div>') + (open ? '<span class="buy' + (k.id === st.pick ? " on" : "") + '">' + (k.id === st.pick ? "Picked" : "Buy") + '</span>' : '') + '</div>';
    }).join("") + (live.length > 8 ? '<button class="more" type="button" id="more">' + (st.showAll ? "Show top 8" : "Show all " + live.length + " wallets") + '</button>' : "") +
    already.map(function (o) {
      var k = o.kol;
      return '<div class="out in" aria-disabled="true">' + av(k) + '<div class="who"><div class="n">' + esc(k.name) + '</div><div class="l">Bought ' + agoShort(o.boughtAt) + '</div></div><div class="inl">Already in</div>' + (o.proof && o.proof.solscan ? '<a class="inl-proof" href="' + esc(o.proof.solscan) + '" target="_blank" rel="noopener">Proof</a>' : "") + '</div>';
    }).join("");
    var rows = [];
    d.rounds.forEach(function (r) {
      var ws = r.winners && r.winners.length ? r.winners : (r.winner ? [{ kol: r.winner, solscan: r.proof && r.proof.solscan }] : []);
      if (r.status === "settled" && ws.length) {
        var names = ws.map(function (w) { return esc(w.kol.name); }).join(" and ");
        var proofs = ws.map(function (w) { return '<a href="' + esc(w.solscan) + '" target="_blank" rel="noopener">' + (ws.length > 1 ? "Proof for " + esc(w.kol.name) : "Proof") + '</a>'; }).join("");
        rows.push({ t: r.settledAt || 0, html: '<div class="act">' + av(ws[0].kol) + '<div class="tx"><b>' + names + '</b> bought' + (ws.length > 1 ? " in the same slot" : "") + ', round ' + r.number + '<br>' + (r.proof.secondsAfterOpen != null ? dur(r.proof.secondsAfterOpen) + ' after the round opened, ' : "") + (r.paid > 0 ? money(r.paid, true) + " paid" : r.pool > 0 ? "stakes returned" : "no bets") + '</div><div class="ago">' + proofs + '</div></div>' });
      } else rows.push({ t: r.settledAt || 0, html: '<div class="act"><div class="tx"><b>Round ' + r.number + '</b> was refunded<br>' + esc(r.voidReason || "") + '</div></div>' });
    });
    d.alsoIn.forEach(function (a) { rows.push({ t: a.at, html: '<div class="act">' + av(a.kol) + '<div class="tx"><b>' + esc(a.kol.name) + '</b> also bought<br>between rounds, no payout</div><div class="ago"><a href="' + esc(a.solscan) + '" target="_blank" rel="noopener">Proof</a></div></div>' }); });
    rows.sort(function (a, b) { return b.t - a.t; });
    var rowsHtml = rows.map(function (r) { return r.html; }).join("");
    $("hist-block").hidden = !rows.length || empty;
    $("hist").innerHTML = rowsHtml;
    /* a round with no bets: a calm note and the earlier rounds where the empty chart would be */
    /* the chart stays up with an honest empty state; this block is only earlier rounds */
    $("fresh").hidden = !empty || !rows.length;
    if (empty && rows.length) {
      $("fresh-t").textContent = "Earlier rounds";
      $("fresh-s").textContent = "";
      $("fresh-hist").hidden = false;
      $("fresh-rows").innerHTML = rowsHtml;
    }
    $("rules").innerHTML =
      '<p><b>Only graduated coins.</b> ' + sym(d.symbol) + ' graduated ' + ago(d.graduatedAt) + (d.launchpad ? ' on ' + esc(d.launchpad) : "") + '. Mint <a href="https://solscan.io/token/' + esc(d.mint) + '" target="_blank" rel="noopener">' + trunc(d.mint) + '</a>.</p>' +
      '<p><b>Any real buy from these wallets settles the round.</b> The wallet must have paid at least ' + CFG.minBuySol + ' SOL or ' + CFG.minBuyStable + ' USDC for ' + sym(d.symbol) + '. The earliest buy after the round opened wins, and a new round opens without the wallets that already bought if the coin is still at least $' + (CFG.minMcapUsd || 20000).toLocaleString("en-US") + ' market cap and still inside the ' + (CFG.maxKeepAgeHours || 24) + ' hour window. Two wallets buying in the same slot both win and split the pool.</p>' +
      '<p>Each wallet is that KOL\u2019s main wallet for their lane, shown next to their name. Buys from any other wallet do not count.</p>' +
      '<p>If you call the next buy right, you get paid. Bets on the other wallets lose their stake. ' + tokenUnit() + ' keeps a ' + CFG.feePct + '% fee on winnings. Bets placed in the last ' + CFG.betCutoffSeconds + ' seconds before the buy, or after it, are refunded.</p>' +
      '<p>If no listed wallet buys within ' + CFG.marketWindowHours + ' hours of a round opening, that round is refunded and the market closes. It also closes after ' + CFG.maxRounds + ' rounds, or when the coin stops trading.</p>';
    $("acts").innerHTML = d.activity.length ? d.activity.map(function (a) {
      return '<div class="act"><div class="ck fb">' + esc(a.wallet.charAt(0)) + '</div><div class="tx"><b>' + trunc(a.wallet) + '</b> bet ' + money(a.amount) + ' on ' + esc(a.kol.name) + '</div><div class="ago">' + agoShort(a.at) + '</div></div>';
    }).join("") : '<div class="act"><div class="tx">No bets in round ' + d.round.number + ' yet.</div></div>';
    renderBet(); drawChart(); requestAnimationFrame(drawChart); fillBars();
    var more = $("more"); if (more) more.addEventListener("click", function () { st.showAll = !st.showAll; renderMarket(); });
  }
  function renderBet() {
    var d = st.detail, o = outcome(st.pick), k = o.kol, q = quoteLocal(), open = d.status === "open";
    $("bet").classList.toggle("closed", !open);
    var empty = open && d.poolTotal === 0;
    $("bet-sel").innerHTML = av(k) + '<div class="t"><div class="n">' + esc(k.name) + '</div><div class="l">to buy ' + sym(d.symbol) + ' next</div></div>' + (empty ? "" : '<div class="od">' + pct(o.pct) + '<i>%</i></div>');
    var bs = $("bet-state"); if (bs) bs.textContent = !open ? "Closed" : (CFG.escrowMode === "closed" ? "Opens at launch" : "Round " + d.round.number);
    $("i-odds").textContent = empty ? "No bets yet" : pct(o.pct) + "%";
    $("i-win").innerHTML = q.whole ? "The whole pool" : fmt(q.net) + ' <i>' + tokenUnit() + '</i>';
    paintPrice();
    var note = $("bet-note");
    note.hidden = !open;
    if (open) note.textContent = (empty ? "Nobody else is in yet, so a win returns your stake and grows with every bet after yours. " : "") + "Bets in the last " + ((d.limits && d.limits.cutoffSeconds) || CFG.betCutoffSeconds || 30) + " seconds before a buy are refunded.";
    var cta = $("cta");
    if (!open) {
      var anyBets = d.myBets.length > 0;
      cta.disabled = !anyBets;
      $("c1").textContent = anyBets ? "See your result" : "This market is closed";
      $("c2").textContent = d.roundsSettled + (d.roundsSettled === 1 ? " round settled" : " rounds settled");
    } else {
      var soon = CFG.escrowMode === "closed";
      cta.disabled = st.busy || soon;
      if (soon) { $("c1").textContent = "Betting opens at launch"; $("c2").textContent = "Round " + d.round.number; } else {
      $("c1").textContent = st.busy ? "Placing bet" : (st.me && st.me.wallet ? "Bet " + usdLabel(st.usd) + " on " + k.name : "Connect wallet to bet");
      $("c2").textContent = "Round " + d.round.number + (q.whole ? ", you would take the whole pool" : ", to win " + money(q.net)); }
    }
    if (document.activeElement !== $("amt")) $("amt").value = st.usd;
    all("#quick button").forEach(function (b) { b.classList.toggle("on", +b.getAttribute("data-a") === st.usd); });
  }
  $("outs").addEventListener("click", function (e) {
    var o = e.target.closest(".out"); if (!o || o.classList.contains("in")) return; st.pick = o.getAttribute("data-pick"); renderMarket();
  });
  $("outs").addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("out")) { e.preventDefault(); e.target.click(); } });
  $("quick").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; st.usd = +b.getAttribute("data-a"); renderBet(); });
  $("amt").addEventListener("input", function () { st.usd = Math.max(0, parseInt(this.value.replace(/\D/g, ""), 10) || 0); renderBet(); });
  $("cta").addEventListener("click", async function () {
    var d = st.detail; if (!d || st.busy) return;
    if (d.status !== "open") { if (d.myBets.length) location.hash = "#/market/" + d.id + "/result"; return; }
    if (!st.me || !st.me.wallet) { walletSheet(function () { renderBet(); }); return; }
    if (CFG.escrowMode === "closed") return;
    if (!(st.usd > 0)) { toast("Bet a dollar amount greater than 0."); return; }
    var wpm = slipWpm();
    if (wpm != null && wpm < 1) { toast("That dollar amount is less than 1 " + tokenUnit() + " at the current price."); return; }
    if (wpm != null && st.me.balance != null && wpm > st.me.balance) { toast("Not enough tokens for that bet."); return; }
    st.busy = true; renderBet();
    try {
      var r;
      if (CFG.escrowMode === "real") {
        /* real token: the wallet signs one transfer into the pot, the server confirms it on chain, then the bet is recorded */
        var t = await api("/api/markets/" + d.id + "/bet-tx?kol=" + encodeURIComponent(st.pick) + "&usd=" + st.usd);
        toast("Approve the transfer in your wallet");
        var tsig = await window.WPMWallet.sendTx(st.me.wallet, t.tx);
        toast("Confirming on chain");
        for (var tries = 0; tries < 40; tries++) {
          r = await api("/api/markets/" + d.id + "/bets", { method: "POST", body: { kol: st.pick, usd: st.usd, amount: t.amount, sig: tsig } });
          if (!r.pending) break;
          await new Promise(function (res) { setTimeout(res, 2500); });
        }
        if (!r || r.pending) throw new Error("Your transfer is still confirming. Check My bets in a minute; it is safe.");
      } else {
        r = await api("/api/markets/" + d.id + "/bets", { method: "POST", body: { kol: st.pick, usd: st.usd } });
      }
      if (r.balance != null) st.me.balance = r.balance; paintMe();
      toast("Bet " + usdLabel(st.usd) + " on " + outcome(st.pick).kol.name);
      st.busy = false; await loadMarket(d.id, true);
    } catch (e) {
      st.busy = false; renderBet();
      if (e.status === 401) walletSheet(); else toast(e.offline ? "Betting is not open yet." : e.message);
    }
  });

  async function loadMarket(id, keep) {
    try {
      await ensureKols();
      st.detail = await api("/api/markets/" + id);
      if (st.view === "won") st.result = await api("/api/markets/" + id + "/result" + (st.round ? "?round=" + st.round : ""));
      if (!keep) st.showAll = false;
      document.body.classList.remove("m-loading");
      renderMarket();
      if (st.view === "won") renderWon();
    } catch (e) {
      $("m-q").textContent = $("m-q2").textContent = e.offline ? "Markets are offline for a moment." : (e.status === 404 ? "This market is gone." : "This market did not load.");
      document.body.classList.remove("m-loading");
    }
  }

  /* ---------- result of one round ---------- */
  function renderWon() {
    var d = st.detail, r = st.result; if (!d || !r) return;
    var mine = r.mine, staked = r.staked, paid = r.paid;
    var held = mine.some(function (b) { return b.status === "held"; });
    var won = held || mine.some(function (b) { return b.status === "won"; });
    var html = "";
    if (r.status === "settled" && r.winner) {
      var k = r.winner, net = paid - staked;
      var ws = r.winners && r.winners.length ? r.winners : [{ kol: r.winner, solscan: r.proof.solscan }];
      var tie = ws.length > 1, names = ws.map(function (w) { return esc(w.kol.name); }).join(" and ");
      html += '<div class="won-check' + (won ? "" : " lost") + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' + (won ? '<path d="M5 12.5l4.5 4.5L19 7.5"/>' : '<path d="M6 6l12 12M18 6L6 18"/>') + '</svg></div>';
      html += '<h1 class="display">' + names + ' bought' + (tie ? " in the same slot" : "") + '.' + (held ? " Your payout is under review." : won ? ' You won ' + money(Math.max(0, net)) : "") + '</h1>';
      html += '<p class="sub">' + names + ' bought ' + sym(d.symbol) + ' ' + dur(r.proof.secondsAfterOpen) + ' after round ' + r.round + ' opened.' + (tie ? " Both win, and their bettors split the pool." : "") + ' ' + (held ? "You called it. Your payout is being checked before it is released." : won ? "You called it, so you got paid." : mine.length ? "Your pick was not the buy that settled this round." : "You had no bet on this round.") + '</p>';
      var shown = won ? paid : mine.length ? staked : r.pool;
      html += '<div class="won-amt"><div class="k">' + (won ? "Paid to your wallet" : mine.length ? "Stake lost" : "Pool in round " + r.round) + '</div><div class="v' + (won ? "" : " lost") + '">' + fmt(shown) + '<small>' + tokenUnit() + '</small>' + (about(shown) ? '<div class="usd">' + about(shown) + "</div>" : "") + '</div></div>';
      var pick = mine.length ? mine[mine.length - 1].kol : null;
      html += '<div class="won-list"><div><span class="k">Round</span><b>Round ' + r.round + '</b></div>' + (mine.length ? '<div><span class="k">Your bet</span><b>' + money(staked) + '</b></div><div><span class="k">Your pick</span><span class="won-who">' + av(pick) + '<b>' + esc(pick.name) + '</b></span></div>' : "") +
        '<div><span class="k">Bought</span><span class="won-who">' + ws.map(function (w) { return av(w.kol) + '<b>' + esc(w.kol.name) + '</b>'; }).join("") + '</span></div>' +
        ws.map(function (w) { return '<div><span class="k">' + (tie ? "Proof for " + esc(w.kol.name) : "Proof") + '</span><a href="' + esc(w.solscan) + '" target="_blank" rel="noopener"><b>On Solscan</b></a></div>'; }).join("") + '</div>';
    } else if (r.status === "void") {
      html += '<div class="won-check lost"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 12h14"/></svg></div><h1 class="display">Refunded.</h1><p class="sub">' + esc(r.voidReason || "") + '</p><div class="won-amt"><div class="k">Back in your wallet</div><div class="v lost">' + fmt(paid) + '<small>' + tokenUnit() + '</small>' + (about(paid) ? '<div class="usd">' + about(paid) + "</div>" : "") + '</div></div>';
    } else {
      html += '<h1 class="display">No round has settled yet.</h1><p class="sub">Round ' + d.round.number + ' settles the moment a listed wallet buys ' + sym(d.symbol) + '.</p>';
    }
    var open = d.status === "open";
    html += '<div class="won-back">' + (open ? '<a class="btn" href="#/market/' + esc(d.id) + '">Bet on round ' + d.round.number + '</a><a class="alt" href="#/markets">Back to Open Markets</a>' : '<a class="btn" href="#/markets">Back to Open Markets</a>') + '</div>';
    $("won").innerHTML = html;
  }

  /* ---------- my bets ---------- */
  function usdLine(n) {
    var u = about(n);
    if (u) return u;
    if (!CFG.wpmMint) return "USD shows at launch";
    return "";
  }
  function portBetHtml(b) {
    var href = "#/market/" + esc(b.marketId) + (b.status === "open" ? "" : "/result/" + b.round);
    var label, small;
    if (b.status === "open") {
      label = b.share != null ? pct(b.share) + "%" : money(b.amount);
      small = b.share != null ? "of the pool" : "waiting on a buy";
      if (b.potentialPayout) small = "Pays " + money(b.potentialPayout) + " if it wins";
    } else if (b.status === "won") {
      label = "+" + money(b.pnl);
      small = "won";
    } else if (b.status === "lost") {
      label = "Lost " + money(b.amount);
      small = b.winner ? esc(b.winner.name) + " bought" : "lost";
    } else if (b.status === "refunded") {
      label = "Refunded";
      small = "stake back";
    } else if (b.status === "held") {
      label = "Under review";
      small = "being checked";
    } else {
      label = b.status;
      small = "";
    }
    return '<a class="bl" href="' + href + '">' + coinImg(b, 40) + '<div class="tx"><b>' + esc(b.kol.name) + '</b> to buy ' + sym(b.symbol) + ' next<br>Round ' + b.round + ', ' + agoShort(b.placedAt) + (b.status === "open" ? ", " + money(b.amount) + " staked" : "") + '</div><div class="st ' + esc(b.status) + '">' + label + (small ? '<small>' + small + '</small>' : "") + '</div></a>';
  }
  async function loadRules() {
    if (!land.kols) {
      try { land.kols = await api("/api/kols"); } catch (e) { land.kols = window.WPM_KOLS || []; }
    }
    var kc = $("kol-count"); if (kc && land.kols) kc.textContent = land.kols.length;
  }
  async function loadPortfolio() {
    var sub = $("port-sub"), connect = $("port-connect"), body = $("port-body");
    var sum = $("port-sum"), openH = $("port-open-h"), openBox = $("port-open");
    var settledH = $("port-settled-h"), settledBox = $("port-settled"), empty = $("port-empty");
    document.title = "Portfolio | wallet prediction market";
    if (!st.me || !st.me.wallet) {
      sub.textContent = "Connect your wallet to see your " + tokenUnit() + " balance, open bets and PnL.";
      connect.hidden = false;
      body.hidden = true;
      return;
    }
    connect.hidden = true;
    try {
      var p = await api("/api/me/portfolio");
      st.me.balance = p.balance;
      paintMe();
      var open = p.open || [], settled = p.settled || [];
      var any = open.length + settled.length;
      sub.textContent = any ? "" : "Your " + tokenUnit() + " balance and bets show up here once you place one.";
      body.hidden = false;
      var rows = "";
      if (p.balance != null) rows += '<div class="row"><span class="k">Balance</span><span class="v">' + fmt(p.balance) + ' ' + tokenUnit() + '<small>' + usdLine(p.balance) + '</small></span></div>';
      if (open.length) {
        var staked = open.reduce(function (n, b) { return n + b.amount; }, 0);
        rows += '<div class="row"><span class="k">Open bets</span><span class="v">' + money(staked) + '<small>' + open.length + (open.length === 1 ? " bet" : " bets") + '</small></span></div>';
      }
      if (p.pnl != null) {
        var up = p.pnl > 0, down = p.pnl < 0;
        var signed = (up ? "+" : "") + fmt(p.pnl) + " " + tokenUnit();
        rows += '<div class="row"><span class="k">PnL</span><span class="v' + (up ? " up" : down ? " down" : "") + '">' + signed + '<small>' + usdLine(Math.abs(p.pnl)) + '</small></span></div>';
      }
      sum.innerHTML = rows;
      openH.hidden = !open.length;
      openBox.hidden = !open.length;
      openBox.innerHTML = open.map(portBetHtml).join("");
      settledH.hidden = !settled.length;
      settledBox.hidden = !settled.length;
      settledBox.innerHTML = settled.map(portBetHtml).join("");
      empty.hidden = !!any;
    } catch (e) {
      body.hidden = true;
      connect.hidden = true;
      sub.textContent = e.offline ? "Betting is not open yet." : e.message;
    }
  }

  /* ---------- shared ---------- */
  function fillBars() {
    var bars = all(".bar i[data-w]");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    bars.forEach(function (el) { if (!el.style.width) el.style.width = reduce ? el.getAttribute("data-w") + "%" : "0%"; });
    requestAnimationFrame(function () { requestAnimationFrame(function () { bars.forEach(function (el) { el.style.width = el.getAttribute("data-w") + "%"; }); }); });
  }
  function route() {
    var lost = !/^\/(index\.html)?$/.test(location.pathname);
    if (lost && location.hash && location.hash !== "#") { location.replace("/" + location.hash); return; }
    var h = location.hash || "#/", mm = h.match(/^#\/market\/([1-9A-HJ-NP-Za-km-z]{32,44})(\/result(?:\/(\d+))?)?/);
    var prev = st.view;
    if (lost) st.view = "lost";
    else if (mm) { st.view = mm[2] ? "won" : "market"; st.round = mm[3] ? Number(mm[3]) : null; if (st.m !== mm[1]) { st.detail = null; st.m = mm[1]; } }
    else if (h === "#/bets") { location.replace("#/portfolio"); return; }
    else if (h === "#/portfolio") st.view = "portfolio";
    else if (h === "#/rules" || h === "#how") st.view = "rules";
    else if (h === "#/markets") st.view = "list";
    else st.view = "home";
    document.body.dataset.view = st.view;
    if (st.view !== "list") document.body.removeAttribute("data-list-pane");
    document.body.classList.toggle("bet-off", CFG.escrowMode === "closed");
    paintCats();
    all(".tabs .tab").forEach(function (t) { t.classList.toggle("on", t.getAttribute("data-tab") === (st.view === "home" ? "list" : st.view)); });
    all(".nav-link").forEach(function (t) { t.classList.toggle("on", t.getAttribute("data-nav") === st.view); });
    document.body.classList.toggle("m-loading", (st.view === "market" || st.view === "won") && !st.detail);
    if (st.view === "lost") { document.title = "Page not found | wallet prediction market"; }
    else if (st.view === "home") { document.title = "wallet prediction market"; loadHome(); }
    else if (st.view === "list") { document.title = "Open markets | wallet prediction market"; loadList(); }
    else if (st.view === "rules") { document.title = "Rules | wallet prediction market"; loadRules(); }
    else if (st.view === "portfolio") loadPortfolio();
    else loadMarket(st.m);
    if (prev !== st.view || (st.view !== "list" && st.view !== "rules")) window.scrollTo(0, 0);
  }
  all("[data-back]").forEach(function (b) { b.addEventListener("click", function (e) { e.preventDefault(); location.hash = "#/markets"; }); });
  window.addEventListener("hashchange", route);
  var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { if (st.view !== "list") drawChart(); }, 100); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet(); });

  /* live refresh: markets and the open market every 15 seconds; tracked buys every 5 */
  setInterval(function () {
    if (document.hidden || document.querySelector(".sheet-bg")) return;
    if (st.view === "list") loadList();
    else if (st.view === "home") loadHome();
    else if (st.view === "portfolio" && st.me && st.me.wallet) loadPortfolio();
    else if ((st.view === "market" || st.view === "won") && st.m && document.activeElement !== $("amt") && !st.busy) loadMarket(st.m, true);
  }, 15000);
  setInterval(function () {
    if (document.hidden) return;
    if (st.view === "list" || st.view === "home") loadBuys();
  }, 5000);
  loadBuys();
  var listTabs = $("list-tabs");
  if (listTabs) listTabs.addEventListener("click", function (e) {
    var b = e.target.closest("[data-list-pane]");
    if (!b) return;
    var pane = b.getAttribute("data-list-pane");
    document.body.setAttribute("data-list-pane", pane);
    all("#list-tabs [data-list-pane]").forEach(function (x) {
      var on = x === b;
      x.classList.toggle("on", on);
      x.setAttribute("aria-selected", on ? "true" : "false");
    });
  });

  async function refreshPrice() {
    if (!CFG.wpmMint) { CFG.wpmPriceUsd = null; CFG.wpmPriceAt = null; paintPrice(); return; }
    try {
      var p = await api("/api/price");
      CFG.wpmPriceUsd = (p && p.priceUsd > 0) ? p.priceUsd : null;
      CFG.wpmPriceAt = p && p.at ? p.at : null;
      paintMe();
      paintPrice();
      if (st.view === "list") loadList();
      else if (st.view === "market" && st.detail) renderBet();
      else if (st.view === "won") renderWon();
      else if (st.view === "portfolio" && st.me && st.me.wallet) loadPortfolio();
    } catch (e) { /* keep the last live price, or nothing */ }
  }
  if (CFG.wpmMint) { refreshPrice(); setInterval(refreshPrice, 30000); }


  /* ---------- theme ---------- */
  function theme() {
    try { if (localStorage.getItem("wpm-theme-v2") === "light") return "light"; } catch (e) {}
    return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "night";
  }
  function setTheme(t) {
    if (t === "light") document.documentElement.setAttribute("data-theme", "light");
    else document.documentElement.removeAttribute("data-theme");
    try { localStorage.setItem("wpm-theme-v2", t === "light" ? "light" : "night"); } catch (e) {}
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", t === "light" ? "#F3F5FB" : "#050B1F");
    all("[data-theme-toggle]").forEach(function (b) {
      b.textContent = t === "light" ? "Night" : "Light";
      b.setAttribute("aria-label", t === "light" ? "Switch to night mode" : "Switch to light mode");
    });
    if ((st.view === "market" || st.view === "won") && st.detail) renderMarket();
    drawSampleChart();
  }
  all("[data-theme-toggle]").forEach(function (b) {
    b.addEventListener("click", function () { setTheme(theme() === "light" ? "night" : "light"); });
  });
  setTheme(theme());

  loadMe().then(route);
})();
