// Kart çizimleri: hepsi elle yazılmış basit SVG. Bölge sahneleri 100×56, ikonlar 48×48.
import { ACTIONS, REGIONS, card, cardName } from "./cards.js";

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const scene = (sky, body) => `<svg viewBox="0 0 100 56" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="100" height="56" fill="${sky}"/>${body}</svg>`;
const SCENES = {
  dogu: scene("#d8eefa", `<circle cx="82" cy="13" r="6" fill="#fff"/><path d="M-4 56 34 12 62 44 72 32 104 56Z" fill="#5c88a6"/><path d="M34 12 23 25l6 3 5-4 6 5 6-3Z" fill="#fff"/><path d="m72 32-7 8 6 2 5-3 5 1Z" fill="#fff"/><path d="M0 50q25-6 50 0t50 0v6H0Z" fill="#a9cfe4"/>`),
  gdogu: scene("#fbe3bd", `<circle cx="76" cy="15" r="8" fill="#f0a13a"/><path d="M0 32h100v24H0Z" fill="#d49a5e"/><path d="M12 20h30v12H12zM52 25h22v7H52Z" fill="#bd8049"/><g fill="#7a4720"><path d="M8 56V44a6 6 0 0 1 12 0v12zM28 56V44a6 6 0 0 1 12 0v12zM48 56V44a6 6 0 0 1 12 0v12zM68 56V44a6 6 0 0 1 12 0v12zM88 56V44a6 6 0 0 1 12 0v12z"/><path d="M18 32v-5a3 3 0 0 1 6 0v5zM30 32v-5a3 3 0 0 1 6 0v5z"/></g>`),
  karadeniz: scene("#cfe6dd", `<path d="M0 40 22 16l20 20 18-24 40 34v10H0Z" fill="#2f7d50"/><path d="M0 46q30-14 60-3t40-3v16H0Z" fill="#16603a"/><path d="M4 50q28-10 54-2M20 55q28-9 58-3M58 47q18-4 38-3" stroke="#6cbb86" stroke-width="1.6" fill="none"/><path d="M66 14a5 5 0 0 1 9-3 6 6 0 0 1 11 3 4 4 0 0 1 0 7H67a4 4 0 0 1-1-7Z" fill="#fff"/><path d="m70 24-2 5m8-5-2 5m8-5-2 5" stroke="#5b8fa8" stroke-width="1.5"/>`),
  icanadolu: scene("#fdeaa8", `<path d="M0 46h100v10H0Z" fill="#c98f35"/><g fill="#e0b36a"><path d="m12 48 6-26h4l6 26zM36 48l7-32h3l8 32zM64 48l5-20h4l5 20z"/></g><g fill="#7d5320"><path d="M14 24q6-9 12 0zM37 18q7-10 15 0zM65 30q6-8 12 0z"/></g><path d="M78 13a8 8 0 0 1 16 0c0 5-5 7-6 11h-4c-1-4-6-6-6-11Z" fill="#d6473a"/><path d="M86 5v19" stroke="#fff" stroke-width="3"/><path d="M83.500 26h5v4h-5z" fill="#6b4218"/>`),
  marmara: scene("#e2d6f4", `<path d="M0 34 24 18l16 12 14-8 46 16v18H0Z" fill="#a88bd0"/><path d="M0 38h100v18H0Z" fill="#54379a"/><path d="M26 38h50l-6 9H33Z" fill="#fff"/><path d="M36 30h28v8H36Z" fill="#f4eefc"/><path d="M47 21h7v9h-7z" fill="#f2832b"/><path d="M39 33h4v3h-4zM46 33h4v3h-4zM53 33h4v3h-4z" fill="#54379a"/><path d="M0 50q6-3 12 0t12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0" stroke="#a88bd0" stroke-width="1.8" fill="none"/>`),
  akdeniz: scene("#ffd9a6", `<circle cx="66" cy="28" r="13" fill="#f2832b"/><path d="M0 34h100v22H0Z" fill="#1f9aa8"/><path d="M52 40h28M56 45h20" stroke="#ffd9a6" stroke-width="2"/><path d="M0 56q4-12 24-12 18 0 24 12Z" fill="#f6e3b4"/><path d="M22 46q3-14-1-27" stroke="#7a4a1c" stroke-width="3" fill="none"/><path d="M21 19Q10 12 4 20q9-3 17-1Zm0 0Q32 12 38 21q-9-4-17-2Zm0 0q-9 0-11 11 5-7 11-11Zm0 0q9 1 10 12-4-8-10-12Z" fill="#2c7a45"/>`),
  ege: scene("#cfe9f5", `<path d="M0 44h100v12H0Z" fill="#2b88b8"/><path d="M6 50V28h26v22zM32 50V34h18v16z" fill="#fff"/><path d="M14 50V39h8v11zM38 38h6v5h-6z" fill="#2a63b0"/><path d="M4 27q5-7 12-3t14-1 5 7q-6 4-12 1t-12 2-7-6Z" fill="#de4390"/><path d="M70 50V24h14v26z" fill="#fff"/><path d="m68 24 9-9 9 9z" fill="#8b5a34"/><path d="M77 24 63 13m14 11 13-12M77 24 65 37m12-13 13 12" stroke="#5a3a20" stroke-width="1.8"/>`),
  istanbul: scene("#f6cfa8", `<path d="M0 40h100v16H0Z" fill="#2a4cc0"/><path d="M0 40V30h10v-6h8v8h10v8zM60 40v-9h12v-5h9v7h19v7z" fill="#7c86c4"/><path d="M38 40V18h13v22z" fill="#e9e2f2"/><path d="m36 18 8.500-13L53 18z" fill="#1c2f7d"/><path d="M36 18h17v3H36z" fill="#1c2f7d"/><path d="M41 25h2v4h-2zM46 25h2v4h-2zM41 32h2v4h-2zM46 32h2v4h-2z" fill="#1c2f7d"/><path d="M66 49h20l-3 4H69zM72 49v-4h7v4z" fill="#fff"/><path d="M4 48q5-2 10 0t10 0 10 0 10 0" stroke="#8ea6ef" stroke-width="1.6" fill="none"/>`),
  gar: scene("#dfe3e6", `<path d="M0 46h100v3H0Z" fill="#7d858c"/><path d="M4 49h4v4H4zm14 0h4v4h-4zm14 0h4v4h-4zm14 0h4v4h-4zm14 0h4v4h-4zm14 0h4v4h-4zm14 0h4v4h-4z" fill="#6b4a2d"/><path d="M22 24h32v16H22zM54 14h20v26H54z" fill="#b3322a"/><path d="M58 19h12v8H58z" fill="#cfe9f5"/><path d="M28 14h7v10h-7z" fill="#394049"/><path d="M52 11h24v4H52zM16 40h62v3H16z" fill="#394049"/><g fill="#394049"><circle cx="30" cy="42" r="5"/><circle cx="44" cy="42" r="5"/><circle cx="66" cy="41" r="7"/></g><path d="M31 11q-3-7 5-7t11-2q-2 8-10 7-4 0-6 2Z" fill="#fff"/>`),
  enerji: scene("#fde0d3", `<path d="M0 46q26-12 52-5t48-3v18H0Z" fill="#8fae5d"/><path d="M29 48 31 22h2l2 26zM69 46l1.500-18h2L74 46z" fill="#fff"/><g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M32 22V7M32 22l13 7M32 22l-13 7M71.500 28V17M71.500 28l9 5M71.500 28l-9 5"/></g><circle cx="32" cy="22" r="2.500" fill="#cf3a30"/><circle cx="71.500" cy="28" r="2" fill="#cf3a30"/><path d="m53 6-7 11h5l-2 9 8-12h-5z" fill="#f2c230"/>`),
};

const icon = b => `<svg viewBox="0 0 48 48" aria-hidden="true">${b}</svg>`;
export const ICONS = {
  maas: icon(`<path d="M6 14h30v24H6z" fill="#fff"/><path d="m6 14 15 13 15-13" fill="none" stroke="#12806f" stroke-width="3"/><circle cx="35" cy="34" r="9" fill="#f2c230"/><path d="M35 29v10m-5-5h10" stroke="#6b4a00" stroke-width="3"/>`),
  yok: icon(`<path d="M15 45V22l-6-5 3-4 7 5V6h5v14h1V3h5v17h1V6h5v16h1V11h5v20q0 14-13 14Z" fill="#fff"/><path d="M15 45h17v-4H15z" fill="#f2c230"/>`),
  cokme: icon(`<path d="M8 44V24l12-9 12 9v20z" fill="#fff"/><path d="M16 44V31h8v13z" fill="#7d1d3f"/><path d="M27 3h14v11l6 0-13 15-13-15h6z" fill="#f2c230"/>`),
  kapkac: icon(`<path d="M20 6h22v28H20z" fill="#fff"/><path d="M20 6h22v8H20z" fill="#1fb5ad"/><path d="M2 32q8-9 17-6l9 1q4 1 2 5h-9l13-2q5 0 3 5L22 46H2Z" fill="#f4c9a0"/><path d="M0 30h7v17H0z" fill="#22313f"/>`),
  takas: icon(`<path d="M5 10h17v24H5zM26 14h17v24H26z" fill="#fff"/><path d="M5 10h17v7H5z" fill="#de4390"/><path d="M26 14h17v7H26z" fill="#2a4cc0"/><path d="M12 42h16m-5-5 5 5-5 5M36 6H20m5-5-5 5 5 5" stroke="#f2c230" stroke-width="3.500" fill="none"/>`),
  tahsil: icon(`<path d="M9 16h30v26H9z" fill="#6b4218"/><path d="M18 16v-5h12v5" fill="none" stroke="#6b4218" stroke-width="4"/><path d="M9 25h30v4H9z" fill="#3f260c"/><path d="M20 23h8v8h-8z" fill="#f2c230"/>`),
  gun: icon(`<path d="M12 20h22v10a11 11 0 0 1-22 0z" fill="#fff"/><path d="M34 22q8-1 7 6t-9 6" fill="none" stroke="#fff" stroke-width="3"/><path d="M8 42h30" stroke="#fff" stroke-width="3"/><path d="M18 15q-3-4 0-7t0-6M27 15q-3-4 0-7t0-6" stroke="#fff" stroke-width="2.500" fill="none"/><circle cx="23" cy="28" r="6" fill="#f2c230"/>`),
  zam: icon(`<path d="M6 42V30h9v12zM19 42V21h9v21zM32 42V11h9v31z" fill="#fff"/><path d="M5 22 20 10l5 4L38 2m-9 0h9v9" fill="none" stroke="#f2c230" stroke-width="3.500"/>`),
  ev: icon(`<path d="M9 44V22L24 9l15 13v22z" fill="#fff"/><path d="M4 24 24 6l20 18" fill="none" stroke="#c0392b" stroke-width="5"/><path d="M20 44V32h8v12z" fill="#1c8a50"/>`),
  otel: icon(`<path d="M11 45V9h26v36z" fill="#fff"/><path d="M8 5h32v6H8z" fill="#f2c230"/><path d="M16 16h5v5h-5zm11 0h5v5h-5zM16 26h5v5h-5zm11 0h5v5h-5z" fill="#2a4cc0"/><path d="M20 45v-9h8v9z" fill="#7d1d3f"/>`),
};
export const miniIcon = a => ICONS[a];
const ACT_BG = { maas: "#12806f", yok: "#c8322b", cokme: "#7d1d3f", kapkac: "#46536b", takas: "#5b3f9e", tahsil: "#b8862b", gun: "#c2487c", zam: "#1e6fa8", ev: "#1c8a50", otel: "#22408f" };
const CASH_BG = { 1: "#e7efe9", 2: "#f7dfe3", 3: "#dcebf6", 4: "#eae1f5", 5: "#fbe9c6", 10: "#ffd766" };

const rents = c => REGIONS[c].kira.map((r, i) => `<li><span>${i + 1 === REGIONS[c].n ? "Tamamı" : `${i + 1} tapu`}</span><b>${r}M</b></li>`).join("");
const col = c => `--c:${REGIONS[c].renk};--i:${REGIONS[c].ink}`;
const val = v => `<span class="val">${v}M</span>`;

function face(id, as) {
  const d = card(id);
  if (d.k === "para") return [`para`, `--c:${CASH_BG[d.v]}`, `<i class="ring"></i><b class="big">${d.v}<small>M</small></b><em>${d.v === 10 ? "On" : ["", "Bir", "İki", "Üç", "Dört", "Beş"][d.v]} milyon</em>`];
  if (d.k === "tapu") return ["tapu", col(d.c), `<header><b>${d.ad}</b><small>${REGIONS[d.c].ad}</small></header><div class="scene">${SCENES[d.c]}</div><ol>${rents(d.c)}</ol>${val(d.v)}`];
  if (d.k === "cift") {
    const a = as && d.cs.includes(as) ? as : d.cs[0], b = d.cs.find(c => c !== a);
    const half = c => `<div class="half" style="${col(c)}"><header><b>${REGIONS[c].ad}</b><small>kira ${REGIONS[c].kira.join(" · ")}</small></header></div>`;
    return ["cift", col(a), `${half(a)}<p>Çifte tapu<small>İkisinden birine say</small></p>${half(b)}${val(d.v)}`];
  }
  if (d.k === "joker") return ["joker", as ? col(as) : "--c:#22313f;--i:#fff", `<header><b>Joker Tapu</b><small>${as ? REGIONS[as].ad : "Her bölge"}</small></header><div class="fan">${Object.values(REGIONS).map(r => `<i style="background:${r.renk}"></i>`).join("")}</div><p>Her bölgenin yerine geçer. Para değeri yoktur.</p>`];
  if (d.k === "kira") {
    const bg = d.tek ? `conic-gradient(${Object.values(REGIONS).map((r, i) => `${r.renk} ${i * 36}deg ${(i + 1) * 36}deg`).join(",")})` : `linear-gradient(115deg,${REGIONS[d.cs[0]].renk} 50%,${REGIONS[d.cs[1]].renk} 50%)`;
    return ["kira", "", `<div class="disk" style="background:${bg}"><b>KİRA</b></div><h4>${d.tek ? "Serbest kira" : d.cs.map(c => REGIONS[c].ad).join(" ya da ")}</h4><p>${d.tek ? "Herhangi bir bölgen için tek oyuncudan kira al." : "Seçtiğin bölge için herkesten kira al."}</p>${val(d.v)}`];
  }
  const a = ACTIONS[d.a];
  return ["aksiyon", `--c:${ACT_BG[d.a]};--i:#fff`, `<div class="ico">${ICONS[d.a]}</div><h4>${a.ad}</h4><p>${a.txt}</p>${val(d.v)}`];
}

/** Kart HTML'i. tag="button" tıklanabilir yapar; attrs data-* öznitelikleri taşır. */
export function cardHTML(id, { as, cls = "", tag = "div", attrs = "" } = {}) {
  const [k, style, body] = face(id, as);
  return `<${tag} class="card ${k} ${cls}" style="${style}" ${tag === "button" ? `type="button" aria-label="${esc(cardName(id))}"` : ""} ${attrs}>${body}</${tag}>`;
}
const MOVE = `<svg class="mv" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7h13m-4-4 4 4M17 13H4m4 4-4-4" fill="none" stroke="currentColor" stroke-width="2.200"/></svg>`;
/** Masadaki tapu: el kartının sadeleştirilmiş, küçükken de okunan hali. as = sayıldığı bölge. */
export function deedHTML(id, as, { cls = "", tag = "div", attrs = "" } = {}) {
  const d = card(id), alt = d.k === "cift" ? d.cs.find(c => c !== as) : null;
  const name = d.k === "tapu" ? d.ad : d.k === "cift" ? "Çifte tapu" : "Joker";
  const art = d.k === "joker" ? `<div class="fan">${Object.values(REGIONS).map(r => `<i style="background:${r.renk}"></i>`).join("")}</div>` : SCENES[as];
  return `<${tag} class="deed ${d.k} ${cls}" style="${col(as)}${alt ? `;--c2:${REGIONS[alt].renk}` : ""}" ${tag === "button" ? `type="button" aria-label="${esc(cardName(id))} tapusunu taşı"` : ""} ${attrs}>
    <header><b>${name}</b>${d.k === "tapu" ? "" : MOVE}</header><div class="scene">${art}</div>${alt ? `<small class="alt" style="${col(alt)}">↔ ${REGIONS[alt].ad}</small>` : ""}${d.v ? val(d.v) : ""}</${tag}>`;
}
/** Rakip masası için minik kart; id verilmezse boş yer. */
export function thumbHTML(id, as) {
  if (id === undefined) return `<i class="th no"></i>`;
  const d = card(id), alt = d.k === "cift" ? d.cs.find(c => c !== as) : null;
  return `<i class="th ${d.k}" style="--c:${REGIONS[as].renk}${alt ? `;--c2:${REGIONS[alt].renk}` : ""}" title="${esc(cardName(id))}"></i>`;
}
/** Bankadaki kart: para banknotu ya da paraya dönmüş aksiyon. */
export function noteHTML(id) {
  const d = card(id), cash = d.k === "para";
  return `<i class="note ${cash ? "" : "act"}" style="--c:${cash ? CASH_BG[d.v] : ACT_BG[d.a] || "#5c7480"}" title="${esc(cardName(id))}">${d.v}M</i>`;
}
export const logo = `<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 2l9 10 13-2-2 13 10 9-10 9 2 13-13-2-9 10-9-10-13 2 2-13L2 32l10-9-2-13 13 2z" fill="#1fb5ad"/><path d="M20 19h24v28H20z" fill="#fff"/><path d="M20 19h24v8H20z" fill="#e8503a"/><path d="M24 33h16M24 38h16M24 43h9" stroke="#0d3a4a" stroke-width="2.500"/></svg>`;
