// Tapu Kapmaca: saf oyun mantığı. apply(durum, oyuncuKimliği, eylem) yeni durumu döner,
// kural dışı eylemde Türkçe mesajlı Error fırlatır. DOM ve ağ bilmez.
import { ACTIONS, DECK_SIZE, NO_BUILD, ORDER, REGIONS, card, cardName, colorsOf, isDeed } from "./cards.js";

export const MAX_PLAYS = 3, HAND_LIMIT = 7, SETS_TO_WIN = 3, MIN_PLAYERS = 2, MAX_PLAYERS = 8;
const LOG_KEEP = 40;
const BOT_NAMES = ["Emlakçı Rıza", "Müteahhit Nuri", "Kapıcı Cafer", "Muhtar Şükrü", "Ev Sahibi Nermin", "Noter Selma", "Aidatçı Hikmet"];

const fail = m => { throw new Error(m); };
const sum = ids => ids.reduce((t, id) => t + card(id).v, 0);
const drop = (arr, id) => { const i = arr.indexOf(id); if (i < 0) return false; arr.splice(i, 1); return true; };

export function shuffle(a, rng) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export const newRoom = () => ({ v: 0, phase: "lobi", players: [], log: [], ln: 0 });
const newPlayer = (id, name, ai = false) => ({ id, name, ai, bot: ai, left: false, wins: 0, hand: [], bank: [], props: {}, bld: {} });
export const cleanName = s => String(s || "").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 16);

// ---------- Sorgular ----------
export const isComplete = (p, c) => {
  const a = p.props[c] || [];
  return a.length >= REGIONS[c].n && a.some(id => card(id).k !== "joker");
};
export const completeColors = p => ORDER.filter(c => isComplete(p, c));
export const bankTotal = p => sum(p.bank);

export function rentFor(p, c) {
  const a = p.props[c] || [];
  if (!a.some(id => card(id).k !== "joker")) return 0;
  let r = REGIONS[c].kira[Math.min(a.length, REGIONS[c].n) - 1];
  for (const b of p.bld[c] || []) r += card(b).a === "ev" ? 3 : 4;
  return r;
}
/** Tamamlanmış bölgenin parçası olmayan tapular (fazlalıklar dahil). */
export function stealable(p) {
  const out = [];
  for (const c of ORDER) for (const id of (p.props[c] || []).slice(isComplete(p, c) ? REGIONS[c].n : 0)) out.push({ id, c });
  return out;
}
/** Ödemede kullanılabilen masadaki her şey. Joker tapunun para değeri yoktur. */
export function assets(p) {
  const out = p.bank.map(id => ({ id, src: "bank" }));
  for (const c of ORDER) {
    for (const id of p.props[c] || []) if (card(id).v > 0) out.push({ id, src: "tapu", c });
    for (const id of p.bld[c] || []) out.push({ id, src: "bina", c });
  }
  return out;
}
export const colorOfPlaced = (p, id) => ORDER.find(c => (p.props[c] || []).includes(id));
export const buildSpots = (p, a) => completeColors(p).filter(c => {
  if (NO_BUILD.has(c)) return false;
  const has = (p.bld[c] || []).map(b => card(b).a);
  return a === "ev" ? !has.includes("ev") : has.includes("ev") && !has.includes("otel");
});
export const hasNo = p => p.hand.some(id => card(id).a === "yok");

/** Şu an karar vermesi gereken oyuncular (sıra numarası listesi). */
export function waitingOn(s) {
  if (s.phase !== "oyun") return [];
  if (!s.pending) return [s.turn];
  return [...new Set(s.pending.ts.filter(t => !t.done).map(t => (t.w === "hedef" ? t.p : s.pending.by)))];
}
/** Oyuncunun yanıtlaması gereken bekleyen istek. */
export const demandFor = (s, i) => s.pending?.ts.find(t => !t.done && (t.w === "hedef" ? t.p === i : s.pending.by === i)) || null;

/** En az zararla ödeme önerisi: önce banka, sonra yarım bölgeler. */
export function suggestPayment(p, amt) {
  const all = assets(p);
  if (sum(all.map(x => x.id)) <= amt) return all.map(x => x.id);
  const cost = x => {
    const v = card(x.id).v;
    if (x.src === "bank") return v + 0.01;
    if (x.src === "bina") return 40 + v;
    const full = isComplete(p, x.c), extra = full && (p.props[x.c] || []).indexOf(x.id) >= REGIONS[x.c].n;
    return (full && !extra ? 80 : 15) + v * 2 + (p.props[x.c].length / REGIONS[x.c].n) * 5 + (card(x.id).k === "cift" ? 4 : 0);
  };
  let best = Array(amt + 1).fill(null); best[0] = { c: 0, ids: [] };
  for (const x of all) {
    const next = best.slice(), v = card(x.id).v, c = cost(x);
    best.forEach((b, t) => {
      if (!b) return;
      const nt = Math.min(amt, t + v);
      if (!next[nt] || b.c + c < next[nt].c) next[nt] = { c: b.c + c, ids: [...b.ids, x.id] };
    });
    best = next;
  }
  return best[amt].ids;
}

// ---------- Yardımcılar ----------
const say = (s, k, txt, x = {}) => { s.log.push({ n: ++s.ln, k, txt, ...x }); };

function draw(s, p, n, rng) {
  let got = 0;
  while (got < n) {
    if (!s.deck.length) {
      if (!s.discard.length) break;
      s.deck = shuffle(s.discard, rng); s.discard = [];
      say(s, "bilgi", "Deste bitti, atılan kartlar karıştırıldı.");
    }
    p.hand.push(s.deck.pop()); got++;
  }
  return got;
}
/** Sıradaki oyuncuya kart çekme hakkı yazar. Kartları "cek" hamlesiyle kendisi çeker. */
const owe = (s, n) => { s.cek = s.cekN = Math.min(n, s.deck.length + s.discard.length); };
function beginTurn(s) {
  s.plays = 0;
  const p = s.players[s.turn];
  owe(s, p.hand.length ? 2 : 5);
  say(s, "sira", `Sıra: ${p.name}.`, { p: s.turn });
}
const RANK = { tapu: 0, cift: 1, joker: 2 };
/** Tapuları sıralar; bozulan bölgenin binalarını sahibinin bankasına indirir. */
function tidy(p) {
  for (const c of ORDER) {
    const a = p.props[c];
    if (a) { if (a.length) a.sort((x, y) => RANK[card(x).k] - RANK[card(y).k]); else delete p.props[c]; }
    const b = p.bld[c];
    if (!b) continue;
    const ev = b.find(id => card(id).a === "ev"), otel = b.find(id => card(id).a === "otel");
    const keep = isComplete(p, c) && ev !== undefined ? [ev, ...(otel !== undefined ? [otel] : [])] : [];
    for (const id of b) if (!keep.includes(id)) p.bank.push(id);
    if (keep.length) p.bld[c] = keep; else delete p.bld[c];
  }
}
const place = (p, id, c) => { (p.props[c] ||= []).push(id); };
const unplace = (p, id) => { const c = colorOfPlaced(p, id); if (!c) return null; drop(p.props[c], id); return c; };

function myTurn(s, i, cost = 1) {
  if (s.phase !== "oyun") fail("Oyun şu an oynanmıyor.");
  if (i < 0 || s.turn !== i) fail("Sıra sende değil.");
  if (s.pending) fail("Önce bekleyen yanıtlar gelsin.");
  if (s.cek) fail(`Önce desteden ${s.cek} kart çek.`);
  if (s.plays + cost > MAX_PLAYS) fail("Bu tur için hamlen kalmadı.");
  return s.players[i];
}
function useAction(s, i, id, a) {
  const p = myTurn(s, i);
  if (card(id)?.a !== a) fail("Bu kart böyle oynanmaz.");
  if (!drop(p.hand, id)) fail("Bu kart elinde değil.");
  s.discard.push(id); s.plays++;
  return p;
}
function rival(s, i, t) {
  if (!Number.isInteger(t) || t === i || !s.players[t]) fail("Bir rakip seç.");
  return s.players[t];
}
const others = (s, i) => s.players.map((_, j) => j).filter(j => j !== i);
const demand = (s, k, by, id, ts, x = {}) => { s.pending = { k, by, card: id, ts: ts.map(t => ({ w: "hedef", nos: 0, ...t })), ...x }; };

function settle(s) {
  const pd = s.pending;
  if (!pd) return;
  if (pd.k === "borc") for (const t of pd.ts) {
    if (!t.done && t.w === "hedef" && !assets(s.players[t.p]).length) {
      t.done = true; say(s, "bilgi", `${s.players[t.p].name}: masasında ödeyecek bir şey yok.`, { p: t.p });
    }
  }
  if (pd.ts.every(t => t.done)) s.pending = null;
}
function checkWin(s) {
  const n = s.players.length;
  for (let k = 0; k < n; k++) {
    const i = (s.turn + k) % n, p = s.players[i];
    if (completeColors(p).length >= SETS_TO_WIN) {
      s.phase = "bitti"; s.winner = i; s.pending = null; p.wins++;
      say(s, "zafer", `${p.name} üç bölgeyi tamamladı ve kazandı!`, { p: i });
      return;
    }
  }
}
function carryOut(s, t) {
  const pd = s.pending, me = s.players[pd.by], him = s.players[t.p];
  t.done = true;
  if (pd.k === "kapkac") {
    place(me, pd.take, unplace(him, pd.take));
    say(s, "kapma", `${me.name}, ${him.name} masasından ${cardName(pd.take)} tapusunu kaptı.`, { p: pd.by, c: pd.take });
  } else if (pd.k === "takas") {
    const a = unplace(him, pd.take), b = unplace(me, pd.give);
    place(me, pd.take, a); place(him, pd.give, b);
    say(s, "kapma", `Becayiş: ${me.name} ${cardName(pd.take)} aldı, ${him.name} ${cardName(pd.give)} aldı.`, { p: pd.by, c: pd.take });
  } else if (pd.k === "cokme") {
    const got = him.props[pd.color].splice(0, REGIONS[pd.color].n), b = him.bld[pd.color] || [];
    delete him.bld[pd.color];
    (me.props[pd.color] ||= []).push(...got);
    (me.bld[pd.color] ||= []).push(...b);
    say(s, "kapma", `${me.name} çöktü! ${REGIONS[pd.color].ad} artık ${him.name} masasında değil.`, { p: pd.by });
  }
}

// ---------- Eylemler ----------
const DO = {
  // Oda
  katil(s, i, a, rng, pid) {
    const name = cleanName(a.name) || "Oyuncu";
    if (i >= 0) {
      const p = s.players[i];
      if (p.bot && !p.ai) say(s, "bilgi", `${p.name} geri döndü.`);
      p.bot = p.ai; p.left = false; if (s.phase === "lobi") p.name = name;
      return;
    }
    if (s.phase !== "lobi") fail("Oyun başlamış. Bir botun yerine geçebilirsin.");
    if (s.players.length >= MAX_PLAYERS) fail("Oda dolu.");
    s.players.push(newPlayer(pid, name));
  },
  ayril(s, i) {
    if (i < 0) return;
    if (s.phase === "lobi") { s.players.splice(i, 1); return; }
    s.players[i].bot = true; s.players[i].left = true;
    say(s, "bilgi", `${s.players[i].name} ayrıldı, yerine bot oynuyor.`);
  },
  botEkle(s, i, a, rng) {
    if (i < 0 || s.phase !== "lobi") fail("Bot yalnızca lobide eklenir.");
    if (s.players.length >= MAX_PLAYERS) fail("Oda dolu.");
    const name = BOT_NAMES.find(n => !s.players.some(p => p.name === n)) || "Bot";
    s.players.push(newPlayer("b" + Math.floor(rng() * 1e12).toString(36), name, true));
  },
  cikar(s, i, a) {
    if (i < 0 || s.phase !== "lobi") fail("Yalnızca lobide çıkarabilirsin.");
    const j = s.players.findIndex(p => p.id === a.id);
    if (j >= 0) s.players.splice(j, 1);
  },
  botaBirak(s, i, a) {
    const p = s.players.find(x => x.id === a.id);
    if (i < 0 || !p || s.phase !== "oyun" || p.bot) fail("Bu oyuncu bota bırakılamaz.");
    p.bot = true; say(s, "bilgi", `${p.name} bağlı değil, yerine bot oynuyor.`);
  },
  yerineGec(s, i, a, rng, pid) {
    const p = s.players.find(x => x.id === a.id);
    if (i >= 0 || !p?.bot || s.phase !== "oyun") fail("Bu yere geçilemez.");
    const name = cleanName(a.name) || "Oyuncu";
    say(s, "bilgi", `${name}, ${p.name} yerine geçti.`);
    Object.assign(p, { id: pid, name, ai: false, bot: false, left: false });
  },
  baslat(s, i, a, rng) {
    if (i < 0 || s.phase !== "lobi") fail("Oyun zaten başladı.");
    const n = s.players.length;
    if (n < MIN_PLAYERS) fail("En az 2 oyuncu gerekli.");
    const size = DECK_SIZE * (n >= 6 ? 2 : 1);
    s.deck = shuffle(Array.from({ length: size }, (_, k) => k), rng);
    s.discard = []; s.pending = null; s.winner = null; s.log = []; s.phase = "oyun";
    for (const p of s.players) Object.assign(p, { hand: s.deck.splice(-5), bank: [], props: {}, bld: {} });
    s.turn = Math.floor(rng() * n);
    beginTurn(s);
  },
  tekrar(s, i) {
    if (i < 0 || s.phase !== "bitti") fail("Oyun henüz bitmedi.");
    s.players = s.players.filter(p => p.ai || !p.left);
    for (const p of s.players) Object.assign(p, { bot: p.ai, hand: [], bank: [], props: {}, bld: {} });
    s.phase = "lobi"; s.deck = []; s.discard = []; s.log = [];
  },

  // Tur
  cek(s, i, a, rng) {
    if (s.phase !== "oyun" || s.turn !== i) fail("Sıra sende değil.");
    if (!s.cek) fail("Şu an çekecek kartın yok.");
    s.cek -= draw(s, s.players[i], a.hepsi ? s.cek : 1, rng);
    if (!s.cek) say(s, "bilgi", `${s.players[i].name} ${s.cekN} kart çekti.`, { p: i });
  },
  banka(s, i, a) {
    const p = myTurn(s, i), d = card(a.card);
    if (isDeed(d)) fail("Tapular bankaya konmaz.");
    if (!drop(p.hand, a.card)) fail("Bu kart elinde değil.");
    p.bank.push(a.card); s.plays++;
    say(s, "para", `${p.name} bankasına ${d.v}M koydu${d.k === "para" ? "" : ` (${cardName(a.card)})`}.`, { p: i, c: a.card });
  },
  tapu(s, i, a) {
    const p = myTurn(s, i), d = card(a.card);
    if (!isDeed(d)) fail("Bu kart tapu değil.");
    const c = d.k === "tapu" ? d.c : a.color;
    if (!colorsOf(d).includes(c)) fail("Bu tapu o bölgeye konmaz.");
    if (!drop(p.hand, a.card)) fail("Bu kart elinde değil.");
    place(p, a.card, c); s.plays++;
    say(s, "tapu", `${p.name} masaya tapu koydu: ${cardName(a.card)}${d.k === "tapu" ? "" : ` → ${REGIONS[c].ad}`}.`, { p: i, c: a.card });
  },
  tasi(s, i, a) {
    const p = myTurn(s, i, 0), d = card(a.card);
    if (d.k !== "cift" && d.k !== "joker") fail("Yalnızca çift renkli ve joker tapular taşınır.");
    const from = colorOfPlaced(p, a.card);
    if (!from) fail("Bu tapu masanda değil.");
    if (from === a.color || !colorsOf(d).includes(a.color)) fail("Bu tapu o bölgeye taşınmaz.");
    unplace(p, a.card); place(p, a.card, a.color);
    say(s, "tapu", `${p.name} tapusunu taşıdı: ${REGIONS[from].ad} → ${REGIONS[a.color].ad}.`, { p: i, c: a.card });
  },
  maas(s, i, a) {
    const p = useAction(s, i, a.card, "maas");
    owe(s, 2);
    say(s, "kart", `${p.name}: Maaş Günü, ${s.cek} kart çekecek.`, { p: i, c: a.card });
  },
  kira(s, i, a) {
    const zam = a.zam || [], p = myTurn(s, i, 1 + zam.length), d = card(a.card);
    if (d.k !== "kira" || !d.cs.includes(a.color)) fail("Bu kart o bölgede kira kesmez.");
    let amt = rentFor(p, a.color);
    if (!amt) fail("O bölgede kira kesecek tapun yok.");
    if (new Set(zam).size !== zam.length || zam.some(z => card(z).a !== "zam")) fail("Geçersiz Zam kartı.");
    if (d.tek) rival(s, i, a.target);
    for (const id of [a.card, ...zam]) { if (!drop(p.hand, id)) fail("Bu kart elinde değil."); s.discard.push(id); }
    amt *= 2 ** zam.length; s.plays += 1 + zam.length;
    const why = `${REGIONS[a.color].ad} kirası${zam.length ? ` ×${2 ** zam.length}` : ""}`;
    say(s, "kart", `${p.name}: ${why}, ${d.tek ? s.players[a.target].name : "herkes"} ${amt}M öder.`, { p: i, c: a.card });
    demand(s, "borc", i, a.card, (d.tek ? [a.target] : others(s, i)).map(t => ({ p: t, amt })), { why });
  },
  tahsil(s, i, a) {
    const t = rival(s, i, a.target), p = useAction(s, i, a.card, "tahsil");
    say(s, "kart", `${p.name}: Tahsildar kapıda, ${t.name} 5M öder.`, { p: i, c: a.card });
    demand(s, "borc", i, a.card, [{ p: a.target, amt: 5 }], { why: "Tahsildar" });
  },
  gun(s, i, a) {
    const p = useAction(s, i, a.card, "gun");
    say(s, "kart", `${p.name}: Altın Günü, herkes 2M getirir.`, { p: i, c: a.card });
    demand(s, "borc", i, a.card, others(s, i).map(t => ({ p: t, amt: 2 })), { why: "Altın Günü" });
  },
  kapkac(s, i, a) {
    const t = rival(s, i, a.target);
    if (!stealable(t).some(x => x.id === a.take)) fail("Bu tapu alınamaz.");
    const p = useAction(s, i, a.card, "kapkac");
    say(s, "kart", `${p.name}: El Çabukluğu, hedef ${t.name} (${cardName(a.take)}).`, { p: i, c: a.card });
    demand(s, "kapkac", i, a.card, [{ p: a.target }], { take: a.take });
  },
  takas(s, i, a) {
    const t = rival(s, i, a.target);
    if (!stealable(t).some(x => x.id === a.take)) fail("Bu tapu alınamaz.");
    if (!colorOfPlaced(s.players[i] || {props: {}}, a.give)) fail("Vereceğin tapuyu seç.");
    const p = useAction(s, i, a.card, "takas");
    say(s, "kart", `${p.name}: Becayiş, ${t.name} ile ${cardName(a.give)} ↔ ${cardName(a.take)}.`, { p: i, c: a.card });
    demand(s, "takas", i, a.card, [{ p: a.target }], { take: a.take, give: a.give });
  },
  cokme(s, i, a) {
    const t = rival(s, i, a.target);
    if (!REGIONS[a.color] || !isComplete(t, a.color)) fail("Tamamlanmış bir bölge seç.");
    const p = useAction(s, i, a.card, "cokme");
    say(s, "kart", `${p.name}: Çökme! Hedef ${t.name}, ${REGIONS[a.color].ad}.`, { p: i, c: a.card });
    demand(s, "cokme", i, a.card, [{ p: a.target }], { color: a.color });
  },
  insa(s, i, a) {
    const p = myTurn(s, i), d = card(a.card);
    if (d.a !== "ev" && d.a !== "otel") fail("Bu kart bina değil.");
    if (!buildSpots(p, d.a).includes(a.color)) fail("Buraya inşa edilmez.");
    if (!drop(p.hand, a.card)) fail("Bu kart elinde değil.");
    (p.bld[a.color] ||= []).push(a.card); s.plays++;
    say(s, "tapu", `${p.name}: ${REGIONS[a.color].ad} bölgesine ${ACTIONS[d.a].ad}.`, { p: i, c: a.card });
  },
  bitir(s, i, a) {
    const p = myTurn(s, i, 0), out = a.discard || [], over = Math.max(0, p.hand.length - HAND_LIMIT);
    if (out.length !== over || new Set(out).size !== out.length) fail(over ? `${over} kart atman gerekiyor.` : "Kart atman gerekmiyor.");
    for (const id of out) { if (!drop(p.hand, id)) fail("Bu kart elinde değil."); s.discard.push(id); }
    if (over) say(s, "bilgi", `${p.name} ${over} kart attı.`, { p: i });
    s.turn = (s.turn + 1) % s.players.length;
    beginTurn(s);
  },

  // Yanıtlar
  yok(s, i, a) {
    const pd = s.pending || fail("Bekleyen bir şey yok.");
    const t = pd.ts.find(x => !x.done && (x.w === "hedef" ? x.p === i : pd.by === i && (a.p == null || x.p === a.p)));
    if (!t) fail("Yanıt sırası sende değil.");
    const p = s.players[i], id = p.hand.find(x => card(x).a === "yok");
    if (id === undefined) fail("Elinde Yok Öyle! kartı yok.");
    drop(p.hand, id); s.discard.push(id);
    t.nos++; t.w = t.w === "hedef" ? "atan" : "hedef";
    say(s, "yok", `${p.name}: Yok Öyle!`, { p: i, c: id });
  },
  tamam(s, i, a) {
    const pd = s.pending || fail("Bekleyen bir şey yok.");
    const t = pd.ts.find(x => !x.done && (x.w === "hedef" ? x.p === i : pd.by === i && (a.p == null || x.p === a.p)));
    if (!t) fail("Yanıt sırası sende değil.");
    if (t.w === "atan") { t.done = true; say(s, "bilgi", `${s.players[t.p].name} kurtuldu.`, { p: t.p }); return; }
    if (pd.k === "borc") fail("Bu borç ödenmeli.");
    carryOut(s, t);
  },
  ode(s, i, a) {
    const pd = s.pending, t = pd?.k === "borc" && pd.ts.find(x => !x.done && x.w === "hedef" && x.p === i);
    if (!t) fail("Ödemen gereken bir borç yok.");
    const p = s.players[i], to = s.players[pd.by], all = assets(p), ids = a.cards || [];
    if (new Set(ids).size !== ids.length || ids.some(id => !all.some(x => x.id === id))) fail("Geçersiz ödeme.");
    if (sum(ids) < t.amt && ids.length < all.length) fail(`En az ${t.amt}M seçmelisin.`);
    for (const id of ids) {
      const x = all.find(y => y.id === id);
      if (x.src === "tapu") { drop(p.props[x.c], id); place(to, id, x.c); }
      else { drop(x.src === "bank" ? p.bank : p.bld[x.c], id); to.bank.push(id); }
    }
    t.done = true;
    const deeds = ids.filter(id => isDeed(card(id))).map(cardName);
    say(s, "para", `${p.name} → ${to.name}: ${sum(ids)}M${deeds.length ? ` (${deeds.join(", ")})` : ""}.`, { p: i });
  },
};

export function apply(prev, pid, a, rng = Math.random) {
  if (!Object.hasOwn(DO, a?.t)) fail("Bilinmeyen hamle.");
  const s = JSON.parse(JSON.stringify(prev));
  DO[a.t](s, s.players.findIndex(p => p.id === pid), a, rng, pid);
  for (const p of s.players) tidy(p);
  if (s.phase === "oyun") { settle(s); checkWin(s); }
  if (s.log.length > LOG_KEEP) s.log = s.log.slice(-LOG_KEEP);
  s.v++;
  return s;
}
