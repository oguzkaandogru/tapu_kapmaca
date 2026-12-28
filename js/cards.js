// Tapu Kapmaca: bölgeler ve deste (106 kart). Kart kimliği destedeki sıradır;
// 6+ oyuncuda ikinci deste aynı tanımları +106 kimlikle kullanır.

export const REGIONS = {
  dogu:      { ad: "Doğu Anadolu", renk: "#7cc4e6", ink: "#0c2b3a", v: 1, kira: [1, 2],       yer: ["Kars", "Van"] },
  gdogu:     { ad: "Güneydoğu",    renk: "#a5683a", ink: "#ffffff", v: 1, kira: [1, 2, 3],    yer: ["Mardin", "Şanlıurfa", "Gaziantep"] },
  karadeniz: { ad: "Karadeniz",    renk: "#1c8a50", ink: "#ffffff", v: 2, kira: [1, 2, 4],    yer: ["Trabzon", "Rize", "Amasra"] },
  icanadolu: { ad: "İç Anadolu",   renk: "#f2c230", ink: "#3a2b00", v: 2, kira: [1, 3, 5],    yer: ["Konya", "Eskişehir", "Göreme"] },
  marmara:   { ad: "Marmara",      renk: "#7b52b9", ink: "#ffffff", v: 3, kira: [2, 3, 6],    yer: ["Bursa", "Edirne", "Çanakkale"] },
  akdeniz:   { ad: "Akdeniz",      renk: "#f2832b", ink: "#331500", v: 3, kira: [2, 4, 6],    yer: ["Kaş", "Side", "Alanya"] },
  ege:       { ad: "Ege",          renk: "#de4390", ink: "#ffffff", v: 4, kira: [2, 4, 7],    yer: ["Çeşme", "Bodrum", "Datça"] },
  istanbul:  { ad: "İstanbul",     renk: "#2a4cc0", ink: "#ffffff", v: 4, kira: [3, 8],       yer: ["Bebek", "Moda"] },
  gar:       { ad: "Garlar",       renk: "#394049", ink: "#ffffff", v: 2, kira: [1, 2, 3, 4], yer: ["Haydarpaşa", "Sirkeci", "Ankara Garı", "Alsancak"] },
  enerji:    { ad: "Enerji",       renk: "#cf3a30", ink: "#ffffff", v: 2, kira: [1, 2],       yer: ["Keban Barajı", "Karapınar GES"] },
};
export const ORDER = Object.keys(REGIONS);
for (const r of Object.values(REGIONS)) r.n = r.kira.length;
export const NO_BUILD = new Set(["gar", "enerji"]);

export const ACTIONS = {
  maas:   { ad: "Maaş Günü",      v: 1, n: 10, txt: "Desteden 2 kart çek." },
  yok:    { ad: "Yok Öyle!",      v: 4, n: 3,  txt: "Sana karşı oynanan kartı boşa çıkar. Sıra sende olmasa da oynanır." },
  cokme:  { ad: "Çökme",          v: 5, n: 2,  txt: "Bir rakibin tamamladığı bölgeye, binalarıyla birlikte el koy." },
  kapkac: { ad: "El Çabukluğu",   v: 3, n: 3,  txt: "Bir rakipten bir tapu al. Tamamlanmış bölgeden alınmaz." },
  takas:  { ad: "Becayiş",        v: 3, n: 3,  txt: "Bir tapunu rakibin bir tapusuyla değiştir. Tamamlanmış bölgeden alınmaz." },
  tahsil: { ad: "Tahsildar",      v: 3, n: 3,  txt: "Seçtiğin bir oyuncudan 5M topla." },
  gun:    { ad: "Altın Günü",     v: 2, n: 3,  txt: "Sıra sende! Herkes sana 2M getirir." },
  zam:    { ad: "Zam",            v: 1, n: 2,  txt: "Kira kartıyla birlikte oyna, kirayı ikiye katla." },
  ev:     { ad: "Kat Çık",        v: 3, n: 3,  txt: "Tamamlanmış bölgeye dik: kira +3M. Gar ve enerjiye olmaz." },
  otel:   { ad: "Butik Otel",     v: 4, n: 2,  txt: "Kat çıkılmış bölgeye aç: kira +4M." },
};

const deck = [];
const add = (n, c) => { for (let i = 0; i < n; i++) deck.push(c); };
for (const [v, n] of [[1, 6], [2, 5], [3, 3], [4, 3], [5, 2], [10, 1]]) add(n, { k: "para", v });
for (const c of ORDER) for (const ad of REGIONS[c].yer) add(1, { k: "tapu", c, ad, v: REGIONS[c].v });
add(1, { k: "cift", cs: ["istanbul", "ege"], v: 4 });
add(1, { k: "cift", cs: ["ege", "gar"], v: 4 });
add(1, { k: "cift", cs: ["enerji", "gar"], v: 2 });
add(1, { k: "cift", cs: ["gdogu", "gar"], v: 4 });
add(1, { k: "cift", cs: ["gdogu", "dogu"], v: 1 });
add(2, { k: "cift", cs: ["karadeniz", "icanadolu"], v: 2 });
add(2, { k: "cift", cs: ["marmara", "akdeniz"], v: 3 });
add(2, { k: "joker", cs: ORDER, v: 0 });
for (const cs of [["istanbul", "ege"], ["marmara", "akdeniz"], ["karadeniz", "icanadolu"], ["gdogu", "dogu"], ["gar", "enerji"]]) add(2, { k: "kira", cs, v: 1 });
add(3, { k: "kira", cs: ORDER, tek: true, v: 3 });
for (const [a, d] of Object.entries(ACTIONS)) add(d.n, { k: "aksiyon", a, v: d.v });

export const DECK = Object.freeze(deck);
export const DECK_SIZE = deck.length;
export const card = id => DECK[id % DECK_SIZE];
export const isDeed = d => d.k === "tapu" || d.k === "cift" || d.k === "joker";
export const colorsOf = d => (d.k === "tapu" ? [d.c] : d.cs || []);

export function cardName(id) {
  const d = card(id);
  if (d.k === "para") return `${d.v}M`;
  if (d.k === "tapu") return d.ad;
  if (d.k === "cift") return `${REGIONS[d.cs[0]].ad} / ${REGIONS[d.cs[1]].ad}`;
  if (d.k === "joker") return "Joker Tapu";
  if (d.k === "kira") return d.tek ? "Serbest Kira" : `Kira: ${REGIONS[d.cs[0]].ad} / ${REGIONS[d.cs[1]].ad}`;
  return ACTIONS[d.a].ad;
}
