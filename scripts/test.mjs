// Bağımlılıksız testler: node scripts/test.mjs
import assert from "node:assert/strict";
import { DECK, DECK_SIZE, card } from "../js/cards.js";
import * as E from "../js/engine.js";
import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
import { seeded } from "./sim.mjs";

let n = 0;
const test = (ad, f) => { f(); n++; console.log("  ok  " + ad); };
const find = (f, skip = []) => { const i = DECK.findIndex((d, id) => f(d) && !skip.includes(id)); assert(i >= 0); return i; };
const act = (a, k = 0) => DECK.map((d, i) => [d, i]).filter(([d]) => d.a === a)[k][1];
const deeds = c => DECK.map((d, i) => [d, i]).filter(([d]) => d.k === "tapu" && d.c === c).map(x => x[1]);
const cash = (v, k = 0) => DECK.map((d, i) => [d, i]).filter(([d]) => d.k === "para" && d.v === v)[k][1];
const joker = k => DECK.map((d, i) => [d, i]).filter(([d]) => d.k === "joker")[k][1];

function table(count, setup) {
  let s = E.newRoom();
  for (let i = 0; i < count; i++) s = E.apply(s, "p" + i, { t: "katil", name: "P" + i });
  s = E.apply(s, "p0", { t: "baslat" }, seeded(1));
  s.turn = 0; s.plays = 0; s.cek = 0;
  for (const p of s.players) Object.assign(p, { hand: [], bank: [], props: {}, bld: {} });
  setup(s.players, s);
  const used = new Set(s.players.flatMap(p => [...p.hand, ...p.bank, ...Object.values(p.props).flat(), ...Object.values(p.bld).flat()]));
  s.deck = DECK.map((_, i) => i).filter(i => !used.has(i)); s.discard = [];
  return s;
}
const no = (s, pid, a, re) => assert.throws(() => E.apply(s, pid, a), re);

console.log("Deste");
test("106 kart, 28 tapu, 11 oynak tapu, 13 kira, 34 aksiyon, 20 para", () => {
  const c = k => DECK.filter(d => d.k === k).length;
  assert.deepEqual([DECK_SIZE, c("tapu"), c("cift") + c("joker"), c("kira"), c("aksiyon"), c("para")], [106, 28, 11, 13, 34, 20]);
});

console.log("Tur");
test("turda en fazla 3 hamle, elde en fazla 7 kart", () => {
  const h = [cash(1), cash(1, 1), cash(1, 2), cash(1, 3), ...deeds("ege"), ...deeds("gar")];
  let s = table(2, p => { p[0].hand = h.slice(); });
  no(s, "p1", { t: "banka", card: h[0] }, /Sıra sende değil/);
  for (let k = 0; k < 3; k++) s = E.apply(s, "p0", { t: "banka", card: h[k] });
  no(s, "p0", { t: "banka", card: h[3] }, /hamlen kalmadı/);
  assert.equal(s.players[0].hand.length, 8);
  no(s, "p0", { t: "bitir" }, /1 kart atman/);
  s = E.apply(s, "p0", { t: "bitir", discard: [h[3]] });
  assert.equal(s.turn, 1); assert.equal(s.cek, 5, "eli boş olan 5 kart çeker");
});
test("kartları oyuncu çeker: çekmeden oynanmaz, hakkından fazla çekilmez", () => {
  let s = table(2, p => { p[0].hand = [act("maas"), cash(1)]; p[1].hand = [cash(2)]; });
  no(s, "p0", { t: "cek" }, /çekecek kartın yok/);
  s = E.apply(s, "p0", { t: "maas", card: act("maas") });
  assert.equal(s.players[0].hand.length, 1); assert.equal(s.cek, 2);
  no(s, "p0", { t: "banka", card: cash(1) }, /2 kart çek/); no(s, "p0", { t: "bitir" }, /2 kart çek/);
  no(s, "p1", { t: "cek" }, /Sıra sende değil/);
  s = E.apply(s, "p0", { t: "cek" }); assert.equal(s.cek, 1);
  s = E.apply(s, "p0", { t: "cek" }); assert.equal(s.players[0].hand.length, 3); assert.equal(s.plays, 1, "çekmek hamle sayılmaz");
  s = E.apply(s, "p0", { t: "bitir" }); assert.equal(s.cek, 2);
  s = E.apply(s, "p1", { t: "cek", hepsi: true }); assert.equal(s.players[1].hand.length, 3); assert.equal(s.cek, 0);
});
test("deste bitince atılanlar karışır; ortada kart yoksa çekmeden oynanır", () => {
  let s = table(2, p => { p[0].hand = [cash(1)]; p[1].hand = [cash(2)]; });
  s.discard = s.deck.splice(1); s.deck.length = 1;
  s = E.apply(s, "p0", { t: "bitir" });
  s = E.apply(s, "p1", { t: "cek" }); assert.equal(s.deck.length, 0);
  s = E.apply(s, "p1", { t: "cek" }); assert.equal(s.discard.length, 0); assert.equal(s.players[1].hand.length, 3);
  s.deck = []; s = E.apply(s, "p1", { t: "bitir" });
  assert.equal(s.cek, 0); E.apply(s, "p0", { t: "banka", card: cash(1) });
});
test("tapu bankaya konmaz, joker 0M eder", () => {
  const s = table(2, p => { p[0].hand = [deeds("ege")[0], joker(0)]; });
  no(s, "p0", { t: "banka", card: deeds("ege")[0] }, /bankaya konmaz/);
  assert.equal(card(joker(0)).v, 0);
});

console.log("Kira ve ödeme");
test("kira herkesten alınır; zam ikiye katlar ve hamle sayılır", () => {
  const rent = find(d => d.k === "kira" && !d.tek && d.cs.includes("ege"));
  let s = table(3, p => { p[0].props = { ege: deeds("ege").slice(0, 2) }; p[0].hand = [rent, act("zam")]; p[1].bank = [cash(10)]; p[2].bank = [cash(5)]; });
  s = E.apply(s, "p0", { t: "kira", card: rent, color: "ege", zam: [act("zam")] });
  assert.equal(s.plays, 2); assert.deepEqual(s.pending.ts.map(t => t.amt), [8, 8]);
  no(s, "p0", { t: "bitir" }, /bekleyen/);
  s = E.apply(s, "p2", { t: "ode", cards: [cash(5)] });
  s = E.apply(s, "p1", { t: "ode", cards: [cash(10)] });
  assert.equal(s.pending, null); assert.equal(E.bankTotal(s.players[0]), 15, "para üstü yok");
});
test("yetersiz ödeme reddedilir; masası boş olan ödemez", () => {
  let s = table(3, p => { p[0].hand = [act("gun")]; p[1].bank = [cash(1), cash(1, 1)]; });
  s = E.apply(s, "p0", { t: "gun", card: act("gun") });
  assert(s.pending.ts[1].done);
  no(s, "p1", { t: "ode", cards: [cash(1)] }, /En az 2M/);
  s = E.apply(s, "p1", { t: "ode", cards: [cash(1), cash(1, 1)] });
  assert.equal(s.pending, null);
});
test("tapuyla ödeme alacaklının masasına, bina bankasına gider", () => {
  let s = table(2, p => { p[0].hand = [act("tahsil")]; p[1].props = { istanbul: deeds("istanbul") }; p[1].bld = { istanbul: [act("ev")] }; });
  s = E.apply(s, "p0", { t: "tahsil", card: act("tahsil"), target: 1 });
  s = E.apply(s, "p1", { t: "ode", cards: [deeds("istanbul")[0], act("ev")] });
  assert.deepEqual(s.players[0].props.istanbul, [deeds("istanbul")[0]]);
  assert.deepEqual(s.players[0].bank, [act("ev")]);
});
test("bozulan bölgenin binası sahibinin bankasına iner", () => {
  let s = table(2, p => { p[0].hand = [act("tahsil")]; p[1].props = { istanbul: deeds("istanbul") }; p[1].bld = { istanbul: [act("ev"), act("otel")] }; });
  assert.equal(E.rentFor(s.players[1], "istanbul"), 15);
  s = E.apply(s, "p0", { t: "tahsil", card: act("tahsil"), target: 1 });
  s = E.apply(s, "p1", { t: "ode", cards: deeds("istanbul") });
  assert.deepEqual(s.players[1].bank, [act("ev"), act("otel")]);
});

console.log("Yok Öyle!");
test("hedef boşa çıkarır, atan karşılık verebilir", () => {
  const [a, b] = [act("yok", 0), act("yok", 1)];
  let s = table(2, p => { p[0].hand = [act("tahsil"), b]; p[1].hand = [a]; p[1].bank = [cash(5)]; });
  s = E.apply(s, "p0", { t: "tahsil", card: act("tahsil"), target: 1 });
  s = E.apply(s, "p1", { t: "yok" });
  assert.deepEqual(E.waitingOn(s), [0]);
  const gaveUp = E.apply(s, "p0", { t: "tamam", p: 1 });
  assert.equal(gaveUp.pending, null); assert.equal(E.bankTotal(gaveUp.players[1]), 5);
  s = E.apply(s, "p0", { t: "yok", p: 1 });
  assert.deepEqual(E.waitingOn(s), [1]); assert.equal(s.plays, 1, "Yok Öyle! hamle sayılmaz");
  s = E.apply(s, "p1", { t: "ode", cards: [cash(5)] });
  assert.equal(E.bankTotal(s.players[0]), 5);
});

console.log("Kapma kartları");
test("tamamlanmış bölgeden tek tapu alınmaz, Çökme hepsini binalarıyla alır", () => {
  let s = table(2, p => { p[0].hand = [act("kapkac"), act("cokme")]; p[1].props = { dogu: deeds("dogu"), ege: [deeds("ege")[0]] }; p[1].bld = { dogu: [act("ev")] }; });
  no(s, "p0", { t: "kapkac", card: act("kapkac"), target: 1, take: deeds("dogu")[0] }, /alınamaz/);
  s = E.apply(s, "p0", { t: "kapkac", card: act("kapkac"), target: 1, take: deeds("ege")[0] });
  s = E.apply(s, "p1", { t: "tamam" });
  assert.deepEqual(s.players[0].props.ege, [deeds("ege")[0]]);
  s = E.apply(s, "p0", { t: "cokme", card: act("cokme"), target: 1, color: "dogu" });
  s = E.apply(s, "p1", { t: "tamam" });
  assert(E.isComplete(s.players[0], "dogu")); assert.deepEqual(s.players[0].bld.dogu, [act("ev")]); assert.deepEqual(s.players[1].props, {});
});
test("becayiş iki tapuyu değiştirir", () => {
  let s = table(2, p => { p[0].hand = [act("takas")]; p[0].props = { gar: [deeds("gar")[0]] }; p[1].props = { ege: [deeds("ege")[0]] }; });
  s = E.apply(s, "p0", { t: "takas", card: act("takas"), target: 1, take: deeds("ege")[0], give: deeds("gar")[0] });
  s = E.apply(s, "p1", { t: "tamam" });
  assert.deepEqual([s.players[0].props, s.players[1].props], [{ ege: [deeds("ege")[0]] }, { gar: [deeds("gar")[0]] }]);
});

console.log("Bölge, bina, zafer");
test("yalnız jokerlerle bölge tamamlanmaz ve kira kesilmez", () => {
  const s = table(2, p => { p[0].props = { dogu: [joker(0), joker(1)] }; });
  assert(!E.isComplete(s.players[0], "dogu")); assert.equal(E.rentFor(s.players[0], "dogu"), 0);
});
test("otel için önce kat gerekir; gar ve enerjiye bina olmaz", () => {
  let s = table(2, p => { p[0].hand = [act("ev"), act("otel")]; p[0].props = { dogu: deeds("dogu"), enerji: deeds("enerji") }; });
  no(s, "p0", { t: "insa", card: act("otel"), color: "dogu" }, /inşa edilmez/);
  no(s, "p0", { t: "insa", card: act("ev"), color: "enerji" }, /inşa edilmez/);
  s = E.apply(s, "p0", { t: "insa", card: act("ev"), color: "dogu" });
  s = E.apply(s, "p0", { t: "insa", card: act("otel"), color: "dogu" });
  assert.equal(E.rentFor(s.players[0], "dogu"), 2 + 3 + 4);
});
test("tapu taşımak bedava; üçüncü farklı bölge oyunu bitirir", () => {
  const w = find(d => d.k === "cift" && d.cs.includes("gdogu") && d.cs.includes("dogu"));
  let s = table(2, p => { p[0].props = { istanbul: deeds("istanbul"), enerji: deeds("enerji"), dogu: [deeds("dogu")[0]], gdogu: [w] }; });
  s.plays = 3;
  s = E.apply(s, "p0", { t: "tasi", card: w, color: "dogu" });
  assert.equal(s.phase, "bitti"); assert.equal(s.winner, 0); assert.equal(s.players[0].wins, 1);
});

console.log("Oda");
test("ayrılanın yerine bot geçer, dönünce yerini alır; bot yerine geçilebilir", () => {
  let s = E.newRoom();
  for (const id of ["a", "b"]) s = E.apply(s, id, { t: "katil", name: id });
  s = E.apply(s, "a", { t: "botEkle" }); s = E.apply(s, "a", { t: "baslat" });
  s = E.apply(s, "b", { t: "ayril" }); assert(s.players[1].bot);
  s = E.apply(s, "b", { t: "katil", name: "b" }); assert(!s.players[1].bot);
  no(s, "c", { t: "katil", name: "c" }, /başlamış/);
  s = E.apply(s, "c", { t: "yerineGec", id: s.players[2].id, name: "c" });
  assert.equal(s.players[2].id, "c"); assert(!s.players[2].bot);
});

console.log("Simülasyon");
const GAMES = 4000, W = Math.max(1, Math.min(6, availableParallelism() - 2));
const parts = await Promise.all(Array.from({ length: W }, (_, k) => new Promise((res, rej) => {
  const w = new Worker(new URL("./sim.mjs", import.meta.url), { workerData: { from: Math.floor(GAMES * k / W), to: Math.floor(GAMES * (k + 1) / W) } });
  w.once("message", res); w.once("error", rej);
})));
const total = k => parts.reduce((t, p) => t + p[k], 0), maxLen = Math.max(...parts.map(p => p.maxLen));
console.log(`       ${W} iş parçacığı, ort. ${(total("moves") / GAMES).toFixed(0)} hamle, en büyük durum ${maxLen} bayt`);
test(`${GAMES} bot oyunu: kart kaybolmaz, her oyun biter, durum 20 KB altında`, () => {
  assert.equal(total("stuck"), 0); assert(maxLen < 20000);
});
console.log(`\n${n} test geçti.`);
