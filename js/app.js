// Tapu Kapmaca: arayüz. Durumu ağdan alır, HTML üretir, tıklamayı hamleye çevirir.
import { ACTIONS, ORDER, REGIONS, card, cardName, colorsOf, isDeed } from "./cards.js";
import * as E from "./engine.js";
import { decide } from "./bot.js";
import { CODE_LEN, Room, cleanCode, newPid } from "./net.js";
import { cardHTML, deedHTML, esc, logo, miniIcon, noteHTML, thumbHTML } from "./art.js";

const $ = q => document.querySelector(q);
const app = $("#app"), layer = $("#layer"), toastEl = $("#toast");
const mem = (st, k, v) => { try { if (v === undefined) return st.getItem(k); st.setItem(k, v); } catch { /* gizli sekme */ } return null; };

const U = {
  room: null, s: null, online: new Set(), connected: true, busy: false,
  name: mem(localStorage, "tk_ad") || "", code: cleanCode(new URLSearchParams(location.search).get("oda")),
  sel: null, pay: new Set(), payKey: "", disc: null, look: null, sheet: null, showLog: false,
  fly: new Set(), more: false, pop: { n: 0, at: 0 }, sound: mem(localStorage, "tk_ses") !== "0",
};
const pid = () => U.room?.pid;
const meIdx = () => (U.s ? U.s.players.findIndex(p => p.id === pid()) : -1);
const me = (s = U.s) => s?.players.find(p => p.id === pid());
const nameOf = i => esc(U.s.players[i].name);
const canDraw = () => U.s?.phase === "oyun" && U.s.turn === meIdx() && U.s.cek > 0;
const myMove = () => U.s?.phase === "oyun" && !U.s.pending && U.s.turn === meIdx();

// ---------- Küçük yardımcılar ----------
const btn = (a, label, x = {}, cls = "", more = "") => `<button type="button" class="btn ${cls}" data-a="${a}" data-x="${esc(JSON.stringify(x))}" ${more}>${label}</button>`;
const chip = (a, label, x, { on = false, c = null, cls = "" } = {}) =>
  `<button type="button" class="chip ${cls}" data-a="${a}" data-x="${esc(JSON.stringify(x))}" aria-pressed="${on}" ${c ? `style="--c:${REGIONS[c].renk};--i:${REGIONS[c].ink}"` : ""}>${label}</button>`;
const group = (title, body) => `<div class="group"><span class="gt">${title}</span><div class="chips">${body}</div></div>`;

let toastT;
function toast(msg, bad = false) {
  toastEl.textContent = msg; toastEl.className = "show" + (bad ? " bad" : "");
  clearTimeout(toastT); toastT = setTimeout(() => { toastEl.className = ""; }, 3600);
}
let ac;
function beep(...notes) {
  if (!U.sound) return;
  try {
    ac ||= new AudioContext(); if (ac.state === "suspended") ac.resume();
    notes.forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.11;
      o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.22);
    });
  } catch { /* ses yoksa sessiz */ }
}

// ---------- Ana ekran ve lobi ----------
function homeView() {
  const fan = [21, 48, 88, 61, 42].map((id, i) => cardHTML(id, { attrs: `data-n="${i}"` })).join("");
  return `<div class="home">
    <section class="intro">
      <h1>${logo}<span>Tapu<br>Kapmaca</span></h1>
      <p class="lead">Tapuları topla, kirayı kes, rakibin arsasını kap. Üç bölgeyi ilk tamamlayan kazanır.</p>
      <form id="join" autocomplete="off">
        <label>Adın<input id="ad" maxlength="16" value="${esc(U.name)}" placeholder="Masadaki adın" required></label>
        ${U.code.length === CODE_LEN && U.fromLink
          ? `<button class="btn go big" data-m="katil" ${U.busy ? "disabled" : ""}>${esc(U.code)} odasına otur</button>
             <button type="button" class="btn ghost" data-a="baska">Başka oda</button>`
          : `<button class="btn go big" data-m="kur" ${U.busy ? "disabled" : ""}>Oda kur</button>
             <div class="or">Kodun varsa</div>
             <div class="row"><input id="kod" aria-label="Oda kodu" maxlength="6" value="${esc(U.code)}" placeholder="KOD" class="code">
             <button class="btn" data-m="katil" ${U.busy ? "disabled" : ""}>Katıl</button></div>`}
      </form>
      ${btn("kurallar", "Nasıl oynanır?", {}, "link")}
    </section>
    <div class="fanout" aria-hidden="true">${fan}</div>
  </div>`;
}

const dot = p => `<i class="dot ${p.bot ? "bot" : U.online.has(p.id) ? "on" : "off"}" title="${p.bot ? "Bot oynuyor" : U.online.has(p.id) ? "Bağlı" : "Bağlı değil"}"></i>`;
function lobbyView() {
  const s = U.s, n = s.players.length, inIt = meIdx() >= 0;
  return `<div class="lobby">
    <h1>${logo}<span>Tapu Kapmaca</span></h1>
    <p>Bu linki Discord'a at, gelen masaya otursun.</p>
    <div class="invite"><b class="code">${U.room.code}</b>${btn("link", "Linki kopyala", {}, "go")}</div>
    <ul class="seats">${s.players.map(p => `<li>${dot(p)}<b>${esc(p.name)}</b>${p.id === pid() ? "<small>sen</small>" : p.ai ? "<small>bot</small>" : ""}${p.wins ? `<small>${p.wins} galibiyet</small>` : ""}
      ${inIt && p.id !== pid() ? btn("cikar", "Çıkar", { id: p.id }, "link") : ""}</li>`).join("")}</ul>
    <div class="row">
      ${btn("baslat", n < 2 ? "Birini bekliyoruz" : `${n} kişiyle başlat`, {}, "go big", n < 2 || U.busy || !inIt ? "disabled" : "")}
      ${n < E.MAX_PLAYERS && inIt ? btn("botEkle", "Bot ekle") : ""}
    </div>
    <p class="fine">2-8 kişi oynanır. 6 kişi ve üstünde iki deste karışır.</p>
    <div class="row">${btn("kurallar", "Nasıl oynanır?", {}, "link")}${btn("cik", "Odadan çık", {}, "link")}</div>
  </div>`;
}

// ---------- Masa ----------
const setDots = p => { const k = E.completeColors(p).length; return `<span class="sets" title="${k}/3 bölge tamam">${[0, 1, 2].map(i => `<i class="${i < k ? "on" : ""}"></i>`).join("")}</span>`; };
function setMini(p, c) {
  const a = p.props[c], full = E.isComplete(p, c), gap = Math.max(0, REGIONS[c].n - a.length);
  return `<span class="mini ${full ? "full" : ""}"><span class="ths">${a.map(id => thumbHTML(id, c)).join("")}${thumbHTML().repeat(gap)}</span>
    <span class="nm">${REGIONS[c].ad}</span><span class="rt">${E.rentFor(p, c)}M${(p.bld[c] || []).map(b => miniIcon(card(b).a)).join("")}</span></span>`;
}
function foeHTML(p, i) {
  const s = U.s, cols = ORDER.filter(c => p.props[c]), wait = E.waitingOn(s).includes(i);
  return `<button type="button" class="foe ${s.turn === i ? "turn" : ""} ${wait ? "wait" : ""}" data-a="bak" data-x='{"i":${i}}' aria-label="${esc(p.name)} masasına bak">
    <span class="who">${dot(p)}<b>${esc(p.name)}</b>${setDots(p)}</span>
    <span class="stat"><span class="backs">${"<i></i>".repeat(Math.min(p.hand.length, 12))}</span><span>Elinde <b>${p.hand.length}</b></span><span>Banka <b>${E.bankTotal(p)}M</b></span></span>
    <span class="tiles">${cols.map(c => setMini(p, c)).join("") || `<span class="none">Masası boş</span>`}</span>
  </button>`;
}
function setHTML(p, c, mine) {
  const a = p.props[c], full = E.isComplete(p, c), n = REGIONS[c].n;
  const cards = a.map(id => {
    const move = mine && card(id).k !== "tapu";
    return deedHTML(id, c, { cls: U.sel?.placed === id ? "sel" : "", tag: move ? "button" : "div", attrs: move ? `data-a="oynak" data-x='{"id":${id}}'` : "" });
  }).join("");
  const b = (p.bld[c] || []).map(x => `<span class="bld">${miniIcon(card(x).a)}${ACTIONS[card(x).a].ad}</span>`).join("");
  return `<div class="set ${full ? "full" : ""}" style="--c:${REGIONS[c].renk}">
    <div class="sh"><b>${REGIONS[c].ad}</b><span class="pips" title="${a.length}/${n} tapu">${Array.from({ length: n }, (_, i) => `<i class="${i < a.length ? "on" : ""}"></i>`).join("")}</span></div>
    <div class="cards">${cards}</div>${b}
    <div class="sf"><span>${full ? "Tamam" : `${a.length}/${n}`}</span><span>Kira <b>${E.rentFor(p, c)}M</b></span></div></div>`;
}
const bankHTML = p => `<div class="set bank"><div class="sh"><b>Banka</b></div><strong>${E.bankTotal(p)}M</strong><div class="notes">${p.bank.slice().sort((a, b) => card(b).v - card(a).v).map(noteHTML).join("") || "<small>Boş</small>"}</div></div>`;

function statusHTML() {
  const s = U.s, w = E.waitingOn(s), mi = meIdx();
  if (s.phase === "bitti") return `<b>${nameOf(s.winner)} kazandı!</b>${btn("tekrar", "Tekrar oyna", {}, "go", mi < 0 ? "disabled" : "")}`;
  const off = w.filter(i => !s.players[i].bot && !U.online.has(s.players[i].id) && i !== mi);
  const help = mi >= 0 ? off.map(i => btn("botaBirak", `${nameOf(i)} bağlı değil: bot oynasın`, { id: s.players[i].id }, "small")).join("") : "";
  if (s.pending) return `<b>${w.includes(mi) ? "Yanıtın bekleniyor" : `Yanıt bekleniyor: ${w.map(nameOf).join(", ")}`}</b>${help}`;
  const left = E.MAX_PLAYS - s.plays;
  if (s.cek) return s.turn === mi ? `<b class="yours">Sıra sende</b><span>Desteden ${s.cek} kart çek</span>` : `<b>Sıra: ${nameOf(s.turn)}</b><span>Kart çekiyor</span>${help}`;
  return s.turn === mi
    ? `<b class="yours">Sıra sende</b><span class="moves" title="${left} hamle kaldı">${[0, 1, 2].map(i => `<i class="${i < left ? "on" : ""}"></i>`).join("")}</span><span>${left ? `${left} hamlen var` : "Hamlen bitti"}</span>`
    : `<b>Sıra: ${nameOf(s.turn)}</b><span>${left} hamlesi var</span>${help}`;
}
const logLine = l => `<li class="${l.k}" data-n="${l.n}">${esc(l.txt)}</li>`;

function gameView() {
  const s = U.s, mi = meIdx(), p = me();
  const order = s.players.map((_, k) => (Math.max(mi, 0) + k) % s.players.length).filter(i => i !== mi);
  return `<div class="game">
    <header class="bar">
      <span class="brand">${logo}<b>Tapu Kapmaca</b></span>
      <button type="button" class="roomcode" data-a="link" data-x="{}" title="Davet linkini kopyala">${U.room.code}</button>
      <div class="status">${statusHTML()}</div>
      ${btn("gunluk", "Olaylar", {}, "link onlysmall")}${btn("kurallar", "Kurallar", {}, "link")}${btn("ses", U.sound ? "Ses açık" : "Ses kapalı", {}, "link")}${btn("cik", "Çık", {}, "link")}
    </header>
    <div class="board" data-keep="board">
      ${U.connected ? "" : `<p class="notice">Bağlantı koptu, yeniden deneniyor.</p>`}
      ${p?.bot ? `<p class="notice">Yerine bot oynuyor. ${btn("geriAl", "Yerime dön", {}, "small go")}</p>` : ""}
      ${mi < 0 ? spectate() : ""}
      <section class="foes" data-keep="foes" aria-label="Rakipler">${order.map(i => foeHTML(s.players[i], i)).join("")}</section>
      ${p ? `<section class="mine" aria-label="Senin masan"><h2>${dot(p)}Masan ${setDots(p)}</h2><div class="lay" data-keep="lay">${bankHTML(p)}${ORDER.filter(c => p.props[c]).map(c => setHTML(p, c, true)).join("") || `<p class="none">Tapuların burada birikecek.</p>`}</div></section>` : ""}
    </div>
    ${pilesHTML()}
    <aside class="log ${U.showLog ? "open" : ""}"><h2>Olaylar</h2><ol data-keep="log">${s.log.slice().reverse().map(logLine).join("")}</ol></aside>
    ${p && s.phase === "oyun" ? `<section class="dock"><div class="panel" data-keep="panel">${panelHTML()}</div>${handHTML(p)}</section>` : ""}
  </div>`;
}
/** Deste (dokununca çekilir) ve en son oynanan kart, kimin ne yaptığıyla. */
function pilesHTML() {
  const s = U.s, can = canDraw() && !me().bot, last = s.log.findLast(l => l.c !== undefined);
  if (last && last.n !== U.pop.n) U.pop = { n: last.n, at: performance.now() };
  const age = Math.round(performance.now() - U.pop.at), pop = age < 320 ? `style="animation-delay:-${age}ms"` : "";
  return `<section class="mid" aria-label="Deste ve son oynanan kart">
    <div class="pile"><button type="button" class="back ${can ? "can" : ""}" data-a="cek" data-x="{}" aria-label="Desteden kart çek" ${can ? "" : "disabled"}>${logo}</button>
      <small>${can ? `<b>Kart çek</b> ${s.cek} kaldı` : `Destede ${s.deck.length} kart`}</small></div>
    <div class="pile last">${last ? `<div class="${pop ? "pop" : ""}" ${pop}>${cardHTML(last.c)}</div><small>${esc(last.txt)}</small>` : `<div class="empty">Son oynanan kart burada görünecek</div>`}</div>
    <ol class="feed">${s.log.filter(l => l !== last).slice(-3).reverse().map(logLine).join("")}</ol>
  </section>`;
}
function spectate() {
  const bots = U.s.phase === "oyun" ? U.s.players.filter(p => p.bot) : [];
  return `<p class="notice">Oyun başlamış, izliyorsun. ${bots.map(b => btn("yerineGec", `${esc(b.name)} yerine geç`, { id: b.id }, "small go")).join("") || "Bitince lobiden katılabilirsin."}</p>`;
}
const HAND_RANK = { tapu: 0, cift: 1, joker: 2, kira: 3, aksiyon: 4, para: 5 };
function handHTML(p) {
  const key = id => { const d = card(id); return HAND_RANK[d.k] * 1000 + (d.c ? ORDER.indexOf(d.c) * 10 : d.cs ? ORDER.indexOf(d.cs[0]) * 10 : d.a ? Object.keys(ACTIONS).indexOf(d.a) * 10 : -d.v); };
  const ids = p.hand.slice().sort((a, b) => key(a) - key(b) || a - b);
  return `<div class="hand" data-keep="hand" style="--n:${ids.length}" aria-label="Elin">${ids.map(id => cardHTML(id, {
    tag: "button", attrs: `data-a="kart" data-x='{"id":${id}}' aria-pressed="${U.disc ? U.disc.has(id) : U.sel?.id === id}"`,
    cls: [U.sel?.id === id ? "sel" : "", U.disc?.has(id) ? "toss" : "", U.fly.has(id) ? "hid" : ""].join(" "),
  })).join("") || `<p class="none">Elin boş. Tur başında elin boşsa 5 kart çekersin.</p>`}</div>`;
}

// ---------- Karar paneli ----------
function panelHTML() {
  const s = U.s, mi = meIdx(), p = me(), t = E.demandFor(s, mi);
  if (t) return demandPanel(t);
  if (U.disc) {
    const over = p.hand.length - E.HAND_LIMIT;
    return `<h3>Elinde en fazla 7 kart kalabilir</h3><p>Atacağın ${over} kartı elinden seç.</p><div class="acts">${btn("at", `Seçilenleri at (${U.disc.size}/${over})`, {}, "go", U.disc.size === over ? "" : "disabled")}${btn("vazgec", "Vazgeç", {}, "link")}</div>`;
  }
  if (U.sel?.placed !== undefined) {
    const id = U.sel.placed, from = E.colorOfPlaced(p, id);
    if (!from) { U.sel = null; return panelHTML(); }
    const breaks = E.isComplete(p, from) && p.props[from].length === REGIONS[from].n && p.bld[from];
    return `<h3>${esc(cardName(id))} tapusunu taşı</h3><p>Hamle harcamaz.${breaks ? " Bölge bozulursa binaların bankaya iner." : ""}</p>
      <div class="chips">${colorsOf(card(id)).filter(c => c !== from).map(c => chip("tasi", REGIONS[c].ad, { card: id, color: c }, { c })).join("")}</div><div class="acts">${btn("vazgec", "Vazgeç", {}, "link")}</div>`;
  }
  if (U.sel) return cardPanel(U.sel.id);
  if (canDraw()) return `<div class="idle"><span>${s.cek === s.cekN ? `Desteden ${s.cek} kart çek, sonra oyna.` : `${s.cek} kart daha çek.`}</span>${btn("cek", "Kart çek", {}, "go")}</div>`;
  if (!myMove()) return `<p class="idle">${s.pending ? "Karşı tarafın yanıtı bekleniyor." : `Sıra ${nameOf(s.turn)} oyuncusunda. Kartlarına dokunup inceleyebilirsin.`}</p>`;
  return `<div class="idle"><span>${s.plays < E.MAX_PLAYS ? "Oynamak için bir kart seç. Çifte ve joker tapularını masada bedava taşırsın." : "Hamlen bitti. Tapularını düzenleyip turu bitirebilirsin."}</span>${btn("bitir", "Turu bitir", {}, s.plays < E.MAX_PLAYS ? "" : "go", U.busy ? "disabled" : "")}</div>`;
}

function demandPanel(t) {
  const s = U.s, pd = s.pending, p = me(), no = E.hasNo(p), by = nameOf(pd.by);
  const noBtn = x => (no ? btn("yanit", "Yok Öyle!", { t: "yok", ...x }, "no") : "");
  if (t.w === "atan") return `<h3>${nameOf(t.p)}: Yok Öyle!</h3><p>${no ? "Sen de bir Yok Öyle! ile karşılık verebilirsin." : "Karşılık verecek kartın yok."}</p><div class="acts">${noBtn({ p: t.p })}${btn("yanit", "Tamam, geçsin", { t: "tamam", p: t.p }, "go")}</div>`;
  if (pd.k === "borc") {
    const all = E.assets(p), total = [...U.pay].reduce((a, id) => a + card(id).v, 0), ok = total >= t.amt || U.pay.size === all.length;
    const item = x => chip("sec", `${x.src === "bank" ? "" : esc(cardName(x.id))} <b>${card(x.id).v}M</b>`, { id: x.id }, { on: U.pay.has(x.id), c: x.src === "tapu" ? x.c : null, cls: x.src === "bank" ? "cash" : "" });
    const part = (src, title) => { const a = all.filter(x => x.src === src); if (src === "bank") a.sort((x, y) => card(x.id).v - card(y.id).v); return a.length ? group(title, a.map(item).join("")) : ""; };
    const poor = all.reduce((a, x) => a + card(x.id).v, 0) <= t.amt;
    return `<h3>${by} senden ${t.amt}M istiyor</h3><p>${esc(pd.why)}. ${poor ? "Masandakilerin hepsi gidiyor." : "Vereceğin kartları seç, para üstü verilmez."}</p>${part("bank", "Bankan")}${part("tapu", "Tapuların")}${part("bina", "Binaların")}
      <div class="acts">${btn("ode", `${total}M öde`, {}, "go", ok && !U.busy ? "" : "disabled")}${noBtn()}${poor ? "" : btn("oner", "Benim yerime seç", {}, "link")}<span class="fine">${ok ? "" : `En az ${t.amt}M seç`}</span></div>`;
  }
  const what = pd.k === "cokme" ? `${REGIONS[pd.color].ad} bölgenin tamamına çöküyor` : pd.k === "kapkac" ? `${esc(cardName(pd.take))} tapunu almak istiyor` : `${esc(cardName(pd.take))} tapunu istiyor, karşılığında ${esc(cardName(pd.give))} veriyor`;
  return `<h3>${by}, ${what}</h3><p>${no ? "Yok Öyle! oynarsan boşa çıkar." : "Elinde Yok Öyle! kartı olmadığı için geri çeviremezsin."}</p><div class="acts">${btn("yanit", "Ver gitsin", { t: "tamam" }, "go")}${noBtn()}</div>`;
}

function cardPanel(id) {
  const s = U.s, d = card(id), p = me(), mi = meIdx(), S = U.sel, left = E.MAX_PLAYS - s.plays;
  if (!p.hand.includes(id)) { U.sel = null; return panelHTML(); }
  const foes = s.players.map((q, j) => ({ q, j })).filter(x => x.j !== mi);
  const head = `<h3>${esc(cardName(id))}</h3>`, cancel = btn("vazgec", "Vazgeç", {}, "link");
  const info = d.k === "aksiyon" ? `<p>${ACTIONS[d.a].txt}</p>` : "";
  if (canDraw()) return `${head}${info}<p>Oynamadan önce desteden ${s.cek} kart çek.</p><div class="acts">${btn("cek", "Kart çek", {}, "go")}${cancel}</div>`;
  if (!myMove() || left < 1) return `${head}${info}<p>${!myMove() ? "Sıra sana gelince oynayabilirsin." : "Bu tur için hamlen kalmadı."}</p><div class="acts">${cancel}</div>`;
  const bank = isDeed(d) ? "" : btn("oyna", `Bankaya koy (${d.v}M)`, { t: "banka", card: id }, d.k === "para" ? "go" : "");
  const end = (main = "") => `<div class="acts">${main}${bank}${cancel}</div>`;
  const go = (label, a, ready = true) => btn("oyna", label, a, "go", ready && !U.busy ? "" : "disabled");
  const targets = (list = foes) => group("Kimden?", list.map(({ q, j }) => chip("ayar", esc(q.name), { target: j }, { on: S.target === j })).join(""));

  if (d.k === "para") return head + end();
  if (d.k === "tapu") return `${head}<p>${REGIONS[d.c].ad} bölgesi, ${(p.props[d.c] || []).length}/${REGIONS[d.c].n} tapun var.</p>` + end(go("Masaya koy", { t: "tapu", card: id }));
  if (isDeed(d)) return `${head}<p>Hangi bölgeye sayılsın? Kendi turunda sonra da taşıyabilirsin.</p><div class="chips">${d.cs.map(c => chip("oyna", `${REGIONS[c].ad} <b>${(p.props[c] || []).length}/${REGIONS[c].n}</b>`, { t: "tapu", card: id, color: c }, { c })).join("")}</div>` + end();

  if (d.k === "kira") {
    const cs = d.cs.filter(c => E.rentFor(p, c));
    if (!cs.length) return `${head}<p>Bu bölgelerde kira kesecek tapun yok.</p>` + end();
    if (cs.length === 1) S.color = cs[0];
    if (d.tek && foes.length === 1) S.target = foes[0].j;
    const zams = p.hand.filter(x => card(x).a === "zam").slice(0, left - 1);
    const zam = zams.slice(0, S.zam || 0), amt = S.color ? E.rentFor(p, S.color) * 2 ** zam.length : 0;
    return `${head}${group("Bölge", cs.map(c => chip("ayar", `${REGIONS[c].ad} <b>${E.rentFor(p, c)}M</b>`, { color: c }, { c, on: S.color === c })).join(""))}
      ${zams.length ? group("Zam ekle", zams.map((_, k) => chip("ayar", `×${2 ** (k + 1)}`, { zam: S.zam === k + 1 ? 0 : k + 1 }, { on: S.zam === k + 1 })).join("")) : ""}${d.tek ? targets() : ""}`
      + end(go(amt ? `${amt}M kira kes` : "Kira kes", { t: "kira", card: id, color: S.color, zam, target: S.target }, amt > 0 && (!d.tek || S.target !== undefined)));
  }
  const none = m => `${head}${info}<p>${m}</p>` + end();
  switch (d.a) {
    case "maas": return head + info + end(go("Oyna, 2 kart çek", { t: "maas", card: id }));
    case "gun": return head + info + end(go("Herkesten 2M topla", { t: "gun", card: id }));
    case "tahsil": if (foes.length === 1) S.target = foes[0].j; return head + info + targets() + end(go("5M iste", { t: "tahsil", card: id, target: S.target }, S.target !== undefined));
    case "kapkac": case "takas": {
      const can = foes.filter(({ q }) => E.stealable(q).length), mine = ORDER.flatMap(c => (p.props[c] || []).map(x => ({ id: x, c })));
      if (!can.length) return none("Şu an rakiplerde alınabilecek tapu yok.");
      if (d.a === "takas" && !mine.length) return none("Karşılığında verecek tapun yok.");
      const pick = can.map(({ q, j }) => group(esc(q.name), E.stealable(q).map(x => chip("ayar", esc(cardName(x.id)), { target: j, take: x.id }, { c: x.c, on: S.take === x.id })).join(""))).join("");
      if (d.a === "kapkac") return head + info + pick + end(go("Tapuyu kap", { t: "kapkac", card: id, target: S.target, take: S.take }, S.take !== undefined));
      return head + info + pick + group("Senin vereceğin", mine.map(x => chip("ayar", esc(cardName(x.id)), { give: x.id }, { c: x.c, on: S.give === x.id })).join("")) + end(go("Değiştir", { t: "takas", card: id, target: S.target, take: S.take, give: S.give }, S.take !== undefined && S.give !== undefined));
    }
    case "cokme": {
      const can = foes.filter(({ q }) => E.completeColors(q).length);
      if (!can.length) return none("Şu an rakiplerde tamamlanmış bölge yok.");
      return head + info + can.map(({ q, j }) => group(esc(q.name), E.completeColors(q).map(c => chip("ayar", REGIONS[c].ad, { target: j, color: c }, { c, on: S.target === j && S.color === c })).join(""))).join("") + end(go("Çök", { t: "cokme", card: id, target: S.target, color: S.color }, S.target !== undefined));
    }
    case "ev": case "otel": {
      const spots = E.buildSpots(p, d.a);
      if (!spots.length) return none(d.a === "ev" ? "Kat çıkacak tamamlanmış bölgen yok." : "Önce tamamlanmış bir bölgeye Kat Çık oynaman gerekiyor.");
      return `${head}${info}<div class="chips">${spots.map(c => chip("oyna", REGIONS[c].ad, { t: "insa", card: id, color: c }, { c })).join("")}</div>` + end();
    }
    case "zam": return none("Tek başına oynanmaz: önce kira kartını seç, orada Zam ekle.");
    default: return none("Biri sana karşı kart oynayınca kullanırsın.");
  }
}

// ---------- Katman (masa ayrıntısı, kurallar, zafer) ----------
function layerHTML() {
  const s = U.s;
  if (U.sheet === "kurallar") return sheet(RULES, "Kurallar");
  if (U.look !== null && s?.players[U.look] && s.phase !== "lobi") {
    const p = s.players[U.look];
    return sheet(`<h2>${dot(p)} ${esc(p.name)} ${setDots(p)}</h2><p>Elinde ${p.hand.length} kart var.</p><div class="lay">${bankHTML(p)}${ORDER.filter(c => p.props[c]).map(c => setHTML(p, c, false)).join("") || "<p>Henüz tapusu yok.</p>"}</div>`, p.name);
  }
  if (U.sheet === "zafer" && s?.phase === "bitti") {
    const p = s.players[s.winner], mine = s.winner === meIdx();
    return sheet(`<div class="win"><h2>${mine ? "Köşeyi döndün!" : `${esc(p.name)} köşeyi döndü`}</h2><p>Tamamlanan bölgeler</p><div class="lay">${E.completeColors(p).map(c => setHTML(p, c, false)).join("")}</div>${meIdx() >= 0 ? btn("tekrar", "Tekrar oyna", {}, "go big") : ""}</div>${mine ? `<div class="confetti">${Array.from({ length: 28 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${REGIONS[ORDER[i % 10]].renk};animation-delay:${(i % 9) * 0.13}s"></i>`).join("")}</div>` : ""}`, "Oyun bitti");
  }
  return "";
}
const sheet = (body, label) => `<div class="veil" data-a="kapat" data-x="{}"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}">${btn("kapat", "Kapat", {}, "link close")}${body}</div>`;
const RULES = `<h2>Nasıl oynanır?</h2>
<p><b>Amaç:</b> Masanda üç farklı bölgeyi ilk tamamlayan sen ol.</p>
<h3>Turun</h3><ul><li>Tur başında desteden 2 kart çekersin, elin boşsa 5. Çekmek için desteye dokun, her dokunuş bir kart.</li><li>En fazla 3 kart oynarsın. Oynamadan da geçebilirsin.</li><li>Tur sonunda elinde en fazla 7 kart kalır, fazlasını atarsın.</li></ul>
<h3>Kart oynamak</h3><ul><li><b>Bankaya koy:</b> Para kartları ve üstünde değer yazan aksiyon ya da kira kartları. Bankaya giren aksiyon artık yalnızca paradır.</li><li><b>Tapu aç:</b> Tapular bölgesine dizilir. Çifte ve joker tapuları kendi turunda bedava taşırsın.</li><li><b>Aksiyon oyna:</b> Kira kes, tapu kap, borç topla.</li></ul>
<h3>Ödeme</h3><ul><li>Masandan ödersin: bankandan, tapularından ya da binalarından. Elindeki kartlar sayılmaz.</li><li>Para üstü yoktur. Masan boşsa hiçbir şey ödemezsin.</li><li>Verdiğin tapu alacaklının masasına, para bankasına gider.</li><li>Biri tapunu isterse ya da borç çıkarırsa kaçış yalnızca Yok Öyle! kartıdır. Elinde yoksa vermek zorundasın.</li></ul>
<h3>Aksiyonlar</h3><dl>${Object.entries(ACTIONS).map(([k, a]) => `<dt>${miniIcon(k)}${a.ad}</dt><dd>${a.txt}</dd>`).join("")}</dl>
<h3>Küçük ayrıntılar</h3><ul><li>Yok Öyle! kartına karşı da Yok Öyle! oynanır, hamle saymaz.</li><li>Yalnızca jokerlerden oluşan bölge kira getirmez, tamamlanmış sayılmaz.</li><li>Bölge bozulursa üstündeki binalar sahibinin bankasına iner.</li><li>Oyundan düşen olursa yerine bot oynatabilirsiniz. Dönünce kaldığı yerden sürer.</li></ul>`;

// ---------- Çizim ----------
function render() {
  const keep = {}; app.querySelectorAll("[data-keep]").forEach(e => { keep[e.dataset.keep] = [e.scrollLeft, e.scrollTop]; });
  const f = document.activeElement, fk = f?.dataset?.a ? `[data-a="${f.dataset.a}"][data-x="${CSS.escape(f.dataset.x || "")}"]` : null;
  if (!U.room || !U.s) { if (!app.querySelector(".home") || U.redraw) app.innerHTML = homeView(); U.redraw = false; }
  else app.innerHTML = U.s.phase === "lobi" ? lobbyView() : gameView();
  app.querySelectorAll("[data-keep]").forEach(e => { const k = keep[e.dataset.keep]; if (k) [e.scrollLeft, e.scrollTop] = k; });
  const html = layerHTML(); if (layer.dataset.h !== html) { layer.innerHTML = html; layer.dataset.h = html; }
  if (fk) try { document.querySelector(fk)?.focus({ preventScroll: true }); } catch { /* seçici uymadı */ }
}

function onChange(s, online) {
  const prev = U.s; U.s = s; U.online = online;
  if (!s) { if (U.room && !U.leaving) { goHome(); toast("Oda kapandı.", true); } return; }
  const mi = meIdx(), p = me();
  if (prev && prev.phase !== s.phase) { U.sel = U.disc = U.look = null; U.sheet = s.phase === "bitti" ? "zafer" : null; if (s.phase === "bitti") beep(523, 659, 784, 1047); }
  if (prev && prev.turn !== s.turn) { U.sel = U.disc = null; }
  const t = mi >= 0 ? E.demandFor(s, mi) : null;
  const key = t ? [s.turn, s.plays, s.pending.card, t.nos].join() : "";
  if (t && key !== U.payKey) { 
    // Vereceğini oyuncu seçer; masası borca ancak yetiyorsa seçecek bir şey yoktur, hepsi işaretli gelir
    const all = s.pending.k === "borc" && t.w === "hedef" ? E.assets(p).map(x => x.id) : [];
    U.pay = new Set(all.reduce((a, id) => a + card(id).v, 0) <= t.amt ? all : []); U.sel = null;
  }
  U.payKey = key;
  const waits = x => x && mi >= 0 && E.waitingOn(x).includes(mi);
  if (waits(s) && (!waits(prev) || prev.turn !== s.turn || !!prev.pending !== !!s.pending)) s.pending ? beep(440, 330) : prev?.turn !== s.turn && beep(523, 784);
  document.title = waits(s) ? (s.pending ? "Yanıt ver! · Tapu Kapmaca" : "Sıra sende! · Tapu Kapmaca") : "Tapu Kapmaca";
  const fresh = prev && p && s.phase === "oyun" ? p.hand.filter(id => prev.phase !== "oyun" || !me(prev)?.hand.includes(id)) : [];
  if (calm()) fresh.length = 0;
  fresh.forEach(id => U.fly.add(id));
  render();
  fresh.forEach((id, k) => fly(id, k * 90));
  driveBots();
}

/** Çekilen kart desteden ele uçar ve yolda açılır. Kart inene kadar eldeki yeri boş görünür. */
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function fly(id, delay) {
  const spot = () => app.querySelector(`.hand [data-x='{"id":${id}}']`);
  const land = () => { U.fly.delete(id); spot()?.classList.remove("hid"); };
  const from = app.querySelector(".mid .back")?.getBoundingClientRect(), el = spot();
  if (!from || !el || document.hidden) return land();
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
  const to = el.getBoundingClientRect(), g = document.createElement("div");
  g.className = "fly"; g.style.cssText = `left:${to.left}px;top:${to.top}px;width:${to.width}px;height:${to.height}px;--fw:${to.width}px`;
  g.innerHTML = `<div class="back">${logo}</div>${cardHTML(id)}`;
  document.body.append(g);
  const start = `perspective(900px) translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}) rotateY(180deg)`;
  // Sekme arkadayken animasyon donabilir: süre dolunca kart her durumda yerine iner
  const late = new Promise(res => setTimeout(res, delay + 700));
  const move = g.animate([{ transform: start }, { transform: "perspective(900px) rotateY(0deg)" }], { duration: 430, delay, easing: "cubic-bezier(.3,.7,.3,1)", fill: "both" });
  Promise.race([move.finished, late]).catch(() => {}).then(() => { g.remove(); land(); });
}

// Botları herkesin tarayıcısı oynatabilir: ilk bağlı oyuncu hemen, diğerleri gecikmeli dener.
// Sürüm kontrolü (expect) sayesinde aynı hamle iki kez yazılmaz.
let botT;
function driveBots() {
  clearTimeout(botT);
  const s = U.s; if (s?.phase !== "oyun" || meIdx() < 0) return;
  const i = E.waitingOn(s).find(j => s.players[j].bot); if (i === undefined) return;
  const rank = s.players.filter(p => !p.bot && U.online.has(p.id)).findIndex(p => p.id === pid());
  botT = setTimeout(() => {
    const a = decide(s, i);
    if (a && U.room) U.room.act(a, { pid: s.players[i].id, expect: s.v }).catch(e => console.warn("bot:", e.message));
  }, (s.cek ? 700 : 1200) + Math.max(0, rank) * 1600);
}

// ---------- Akış ----------
const handlers = { change: onChange, connection: ok => { if (U.connected !== ok) { U.connected = ok; render(); } }, lost: () => toast("Odaya erişilemiyor.", true) };
function enter(room) {
  U.room = room; U.code = room.code;
  const k = "tk_" + room.code, seated = id => id && room.state?.players.some(p => p.id === id);
  const tab = mem(sessionStorage, k), old = mem(localStorage, k);
  const id = tab || (seated(old) && !room.online.has(old) ? old : newPid());
  mem(sessionStorage, k, id); mem(localStorage, k, id);
  room.identify(id);
  history.replaceState(null, "", "?oda=" + room.code);
  return seated(id);
}
async function sit(make) {
  if (U.busy) return;
  U.busy = true; U.redraw = true; render();
  try {
    const room = await make(), seated = enter(room);
    if (seated || room.state?.phase === "lobi") await room.act({ t: "katil", name: U.name });
  } catch (e) { toast(e.message, true); U.room?.close(); U.room = null; U.s = null; }
  U.busy = false; U.redraw = true;
  if (U.room) onChange(U.room.state, U.room.online); else render();
}
function goHome() {
  clearTimeout(botT); U.room?.close(); Object.assign(U, { room: null, s: null, sel: null, disc: null, look: null, sheet: null, code: "", fromLink: false, redraw: true });
  history.replaceState(null, "", location.pathname); document.title = "Tapu Kapmaca"; render();
}
async function play(a, keepSel = false) {
  if (U.busy) return;
  U.busy = true;
  try { await U.room.act(a); if (!keepSel) U.sel = U.disc = null; }
  catch (e) { toast(e.message, true); }
  U.busy = false; if (U.s) render();
}

const ACT = {
  baska: () => { U.fromLink = false; U.code = ""; U.redraw = true; render(); },
  link: async () => {
    const url = `${location.origin}${location.pathname}?oda=${U.room.code}`;
    try { await navigator.clipboard.writeText(url); toast("Davet linki kopyalandı."); } catch { prompt("Davet linki:", url); }
  },
  kurallar: () => { U.sheet = "kurallar"; render(); },
  kapat: () => { U.sheet = null; U.look = null; render(); },
  bak: x => { U.look = x.i; render(); },
  gunluk: () => { U.showLog = !U.showLog; render(); },
  ses: () => { U.sound = !U.sound; mem(localStorage, "tk_ses", U.sound ? "1" : "0"); beep(660); render(); },
  cik: async () => {
    if (U.s?.phase === "oyun" && meIdx() >= 0 && !confirm("Oyundan çıkıyorsun, yerine bot oynayacak. Emin misin?")) return;
    const r = U.room; U.leaving = true; await r.leave(); goHome(); U.leaving = false;
  },
  baslat: () => play({ t: "baslat" }), botEkle: () => play({ t: "botEkle" }), cikar: x => play({ t: "cikar", id: x.id }),
  tekrar: () => play({ t: "tekrar" }), botaBirak: x => play({ t: "botaBirak", id: x.id }, true),
  geriAl: () => play({ t: "katil", name: U.name }, true), yerineGec: x => play({ t: "yerineGec", id: x.id, name: U.name }),
  kart: ({ id }) => {
    if (U.disc) { const over = me().hand.length - E.HAND_LIMIT; if (!U.disc.delete(id) && U.disc.size < over) U.disc.add(id); }
    else U.sel = U.sel?.id === id ? null : { id };
    render();
  },
  oynak: ({ id }) => { if (!myMove()) return toast("Tapularını kendi turunda taşırsın."); U.disc = null; U.sel = U.sel?.placed === id ? null : { placed: id }; render(); },
  ayar: x => { Object.assign(U.sel, x); render(); },
  vazgec: () => { U.sel = U.disc = null; render(); },
  // Her dokunuş bir kart. Önceki yazılırken gelen dokunuş kaybolmaz, sırasını bekler.
  cek: async () => {
    if (U.busy) { U.more = true; return; }
    if (!canDraw()) return;
    beep(620); await play({ t: "cek" });
    if (U.more) { U.more = false; ACT.cek(); }
  },
  oner: () => { U.pay = new Set(E.suggestPayment(me(), E.demandFor(U.s, meIdx()).amt)); render(); },
  oyna: x => play(x), tasi: x => play({ t: "tasi", ...x }), yanit: x => play(x),
  sec: ({ id }) => { if (!U.pay.delete(id)) U.pay.add(id); render(); },
  ode: () => play({ t: "ode", cards: [...U.pay] }),
  bitir: () => { if (me().hand.length > E.HAND_LIMIT) { U.sel = null; U.disc = new Set(); render(); } else play({ t: "bitir" }); },
  at: () => play({ t: "bitir", discard: [...U.disc] }),
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-a]"); if (!b || b.disabled) return;
  ACT[b.dataset.a]?.(JSON.parse(b.dataset.x || "{}"));
});
document.addEventListener("submit", e => {
  e.preventDefault();
  U.name = E.cleanName($("#ad").value); if (!U.name) return toast("Önce adını yaz.", true);
  mem(localStorage, "tk_ad", U.name);
  const typed = cleanCode($("#kod")?.value), mode = e.submitter?.dataset.m;
  if (!U.fromLink) U.code = typed;
  if (mode === "kur" && !typed) return sit(() => Room.create(handlers));
  if (U.code.length !== CODE_LEN) return toast(`Oda kodu ${CODE_LEN} karakter.`, true);
  sit(() => Room.open(U.code, handlers));
});
document.addEventListener("keydown", e => { if (e.key === "Escape") { if (U.sheet || U.look !== null) ACT.kapat(); else if (U.sel || U.disc) ACT.vazgec(); } });

U.fromLink = U.code.length === CODE_LEN;
render();
// Sayfa yenilendiyse aynı sekme doğrudan yerine döner
if (U.fromLink && U.name && mem(sessionStorage, "tk_" + U.code)) sit(() => Room.open(U.code, handlers));
