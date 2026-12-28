// Basit bot: sıradaki tek hamleyi seçer. Lobide eklenen botlar ve bağlantısı
// kopan oyuncuların yerine oynayanlar bunu kullanır; testler de bununla oyun simüle eder.
import { ORDER, REGIONS, card, colorsOf, isDeed } from "./cards.js";
import * as E from "./engine.js";

const missing = (p, c) => REGIONS[c].n - (p.props[c] || []).length;
const sets = p => E.completeColors(p).length;

function bestColor(p, d) {
  // Bölgeyi en çok tamamlamaya yaklaştıran, eşitlikte kirası yüksek renk
  const score = c => {
    const m = missing(p, c);
    if (m <= 0) return -10;
    const start = (p.props[c] || []).length;
    if (d.k === "joker" && !start) return -5;
    return (m === 1 ? 50 : 0) + (start / REGIONS[c].n) * 20 + REGIONS[c].kira.at(-1);
  };
  return colorsOf(d).slice().sort((a, b) => score(b) - score(a))[0];
}

function respond(s, i) {
  const t = E.demandFor(s, i), p = s.players[i], pd = s.pending;
  if (!t) return null;
  if (t.w === "atan") return E.hasNo(p) && (pd.k !== "borc" || t.amt >= 5) ? { t: "yok", p: t.p } : { t: "tamam", p: t.p };
  if (pd.k !== "borc") return E.hasNo(p) ? { t: "yok" } : { t: "tamam" };
  const pay = E.suggestPayment(p, t.amt);
  const hurts = pay.some(id => isDeed(card(id)));
  if (E.hasNo(p) && (t.amt >= 5 || hurts)) return { t: "yok" };
  return { t: "ode", cards: pay };
}

function rentPlay(s, p, i, left) {
  let best = null;
  const zams = p.hand.filter(id => card(id).a === "zam");
  for (const id of p.hand) {
    const d = card(id);
    if (d.k !== "kira") continue;
    for (const c of d.cs) {
      const r = E.rentFor(p, c);
      if (r >= 2 && (!best || r > best.r)) best = { r, id, c, d };
    }
  }
  if (!best) return null;
  const zam = best.r >= 3 ? zams.slice(0, left - 1) : [];
  return { t: "kira", card: best.id, color: best.c, zam, ...(best.d.tek ? { target: richest(s, i) } : {}) };
}
function richest(s, i) {
  const worth = j => E.assets(s.players[j]).reduce((t, x) => t + card(x.id).v, 0) + sets(s.players[j]) * 5;
  return s.players.map((_, j) => j).filter(j => j !== i).sort((a, b) => worth(b) - worth(a))[0];
}

function takeTurn(s, i) {
  if (s.cek) return { t: "cek", hepsi: true };
  const p = s.players[i], left = E.MAX_PLAYS - s.plays;
  const act = a => p.hand.find(id => card(id).a === a);
  const foes = s.players.map((q, j) => ({ q, j })).filter(x => x.j !== i);

  // Masadaki oynak tapuyu taşımak yeni bölge tamamlıyorsa taşı (hamle harcamaz)
  for (const c of ORDER) for (const id of p.props[c] || []) {
    const d = card(id);
    if (d.k === "tapu") continue;
    const spare = !E.isComplete(p, c) || (p.props[c].length > REGIONS[c].n);
    if (!spare) continue;
    const to = colorsOf(d).find(x => x !== c && missing(p, x) === 1 && (p.props[x] || []).some(y => card(y).k !== "joker"));
    if (to) return { t: "tasi", card: id, color: to };
  }
  if (left > 0) {
    const deeds = p.hand.filter(id => isDeed(card(id)));
    const rankDeed = id => { const c = bestColor(p, card(id)); return (missing(p, c) === 1 ? 100 : 0) + (p.props[c] || []).length * 10 + REGIONS[c].v; };
    const deed = deeds.sort((a, b) => rankDeed(b) - rankDeed(a))[0];
    if (deed !== undefined && rankDeed(deed) >= 100) return { t: "tapu", card: deed, color: bestColor(p, card(deed)) };

    if (act("cokme") !== undefined) {
      const hit = foes.flatMap(({ q, j }) => E.completeColors(q).filter(c => !E.isComplete(p, c)).map(c => ({ j, c, w: sets(q) * 10 + REGIONS[c].kira.at(-1) }))).sort((a, b) => b.w - a.w)[0];
      if (hit) return { t: "cokme", card: act("cokme"), target: hit.j, color: hit.c };
    }
    if (act("maas") !== undefined) return { t: "maas", card: act("maas") };

    const loot = foes.flatMap(({ q, j }) => E.stealable(q).map(x => ({ ...x, j, w: (missing(p, x.c) === 1 ? 50 : 0) + (missing(p, x.c) > 0 ? (p.props[x.c] || []).length * 5 : -20) + REGIONS[x.c].v }))).sort((a, b) => b.w - a.w)[0];
    if (loot && loot.w > 0 && act("kapkac") !== undefined) return { t: "kapkac", card: act("kapkac"), target: loot.j, take: loot.id };
    if (loot && loot.w >= 50 && act("takas") !== undefined) {
      const give = E.stealable(p).filter(x => x.c !== loot.c).sort((a, b) => card(a.id).v - card(b.id).v)[0];
      if (give) return { t: "takas", card: act("takas"), target: loot.j, take: loot.id, give: give.id };
    }
    if (deed !== undefined) return { t: "tapu", card: deed, color: bestColor(p, card(deed)) };
    for (const a of ["ev", "otel"]) {
      const spot = act(a) !== undefined && E.buildSpots(p, a)[0];
      if (spot) return { t: "insa", card: act(a), color: spot };
    }
    const rent = rentPlay(s, p, i, left);
    if (rent) return rent;
    const payer = richest(s, i);
    if (act("tahsil") !== undefined && E.assets(s.players[payer]).length) return { t: "tahsil", card: act("tahsil"), target: payer };
    if (act("gun") !== undefined) return { t: "gun", card: act("gun") };

    const cash = p.hand.filter(id => card(id).k === "para").sort((a, b) => card(b).v - card(a).v)[0];
    if (cash !== undefined) return { t: "banka", card: cash };
    if (p.hand.length > E.HAND_LIMIT || E.bankTotal(p) < 3) {
      const spare = p.hand.filter(id => !isDeed(card(id)) && !["yok", "cokme"].includes(card(id).a)).sort((a, b) => card(b).v - card(a).v)[0];
      if (spare !== undefined) return { t: "banka", card: spare };
    }
  }
  const keep = id => (isDeed(card(id)) ? 20 : 0) + ({ yok: 30, cokme: 30, kapkac: 10 }[card(id).a] || 0) + card(id).v;
  const over = Math.max(0, p.hand.length - E.HAND_LIMIT);
  return { t: "bitir", discard: p.hand.slice().sort((a, b) => keep(a) - keep(b)).slice(0, over) };
}

/** i numaralı oyuncunun yapması gereken tek hamle; beklenen bir şey yoksa null. */
export function decide(s, i) {
  if (!E.waitingOn(s).includes(i)) return null;
  return s.pending ? respond(s, i) : takeTurn(s, i);
}
