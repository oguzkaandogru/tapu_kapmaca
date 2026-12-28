// Bot oyunu simülasyonu. test.mjs bunu birkaç işçi iş parçacığında paralel çalıştırır.
import assert from "node:assert/strict";
import { parentPort, workerData } from "node:worker_threads";
import { DECK_SIZE, ORDER, card } from "../js/cards.js";
import * as E from "../js/engine.js";
import { decide } from "../js/bot.js";

export const seeded = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export function simulate(from, to) {
  const r = { moves: 0, maxLen: 0, stuck: 0 };
  for (let g = from; g < to; g++) {
    const rng = seeded(g + 7), cnt = 2 + (g % 7);
    let s = E.apply(E.newRoom(), "h", { t: "katil", name: "H" }, rng);
    while (s.players.length < cnt) s = E.apply(s, "h", { t: "botEkle" }, rng);
    s = E.apply(s, "h", { t: "baslat" }, rng);
    const total = DECK_SIZE * (cnt >= 6 ? 2 : 1);
    let k = 0;
    while (s.phase === "oyun" && k++ < 6000) {
      const w = E.waitingOn(s), i = w[Math.floor(rng() * w.length)], a = decide(s, i);
      assert(a, "bekleyen oyuncunun hamlesi olmalı");
      s = E.apply(s, s.players[i].id, a, rng);
      if (k % 10 === 0 || s.phase !== "oyun") {
        const all = [...s.deck, ...s.discard, ...s.players.flatMap(p => [...p.hand, ...p.bank, ...Object.values(p.props).flat(), ...Object.values(p.bld).flat()])];
        assert.equal(all.length, total); assert.equal(new Set(all).size, total);
        for (const p of s.players) for (const c of ORDER) {
          if (p.bld[c]) assert(E.isComplete(p, c));
          for (const id of p.props[c] || []) assert(card(id).c === c || card(id).cs?.includes(c));
        }
        r.maxLen = Math.max(r.maxLen, JSON.stringify(s).length);
      }
    }
    if (s.phase !== "bitti") r.stuck++;
    r.moves += k;
  }
  return r;
}
if (parentPort) parentPort.postMessage(simulate(workerData.from, workerData.to));
