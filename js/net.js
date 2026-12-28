// Tapu Kapmaca: ağ katmanı (Firebase Realtime Database).
// Ev sahibi yok: oyun durumu odada durur, herkes kendi hamlesini transaction ile yazar.
// Böylece odayı kuran sekmesini kapatsa da oyun sürer, sayfa yenilenince kaldığı yerden devam eder.
//
// Karnaugh Football ile aynı Firebase projesi ve aynı veritabanı kuralları kullanılır:
//   rooms/{KOD}/host/at        kuruluş zamanı
//   rooms/{KOD}/toGuest/s      {j: "<durum JSON>"}
//   rooms/{KOD}/toGuest/o_{id} {j: "1"}  çevrimiçi kaydı, bağlantı kopunca sunucu siler
// Oda kodları 6 karakterdir; Karnaugh Football 5 karakter kullandığı için çakışmaz.
import { apply, newRoom } from "./engine.js";

const FB_VER = "10.12.2";
const CONFIG = {
  projectId: "karnaughfootball",
  databaseURL: "https://karnaughfootball-default-rtdb.europe-west1.firebasedatabase.app",
};
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // karışan harfler (0/O, 1/I) yok
export const CODE_LEN = 6;
export const cleanCode = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LEN);
const newCode = () => [...crypto.getRandomValues(new Uint32Array(CODE_LEN))].map(x => ALPHABET[x % ALPHABET.length]).join("");
export const newPid = () => [...crypto.getRandomValues(new Uint32Array(3))].map(x => x.toString(36)).join("").slice(0, 16);

const NET_ERR = "Sunucuya ulaşılamadı. İnternetini kontrol edip tekrar dene.";
const within = (p, ms = 15000) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(NET_ERR)), ms))]);

let fb = null;
async function firebase() {
  if (fb) return fb;
  try {
    const base = `https://www.gstatic.com/firebasejs/${FB_VER}/`;
    const [app, db] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-database.js")]);
    fb = { db, d: db.getDatabase(app.initializeApp(CONFIG)) };
    return fb;
  } catch { throw new Error(NET_ERR); }
}

export class Room {
  constructor(code, on) { this.code = code; this.on = on; this.unsubs = []; this.online = new Set(); this.pid = null; }

  static async create(on) {
    const { db, d } = await firebase();
    const r = new Room(newCode(), on);
    await within(db.set(db.ref(d, `rooms/${r.code}`), { host: { at: Date.now() }, toGuest: { s: { j: JSON.stringify(newRoom()) } } }));
    await r.listen();
    return r;
  }
  static async open(code, on) {
    const { db, d } = await firebase();
    const snap = await within(db.get(db.ref(d, `rooms/${code}/toGuest/s`)));
    if (!snap.exists()) throw new Error("Böyle bir oda yok. Kodu kontrol et.");
    const r = new Room(code, on);
    await r.listen();
    return r;
  }

  listen() {
    const { db, d } = fb;
    this.box = db.ref(d, `rooms/${this.code}/toGuest`);
    const first = new Promise(res => {
      this.unsubs.push(db.onValue(this.box, snap => {
        const v = snap.val() || {};
        this.online = new Set(Object.keys(v).filter(k => k.startsWith("o_")).map(k => k.slice(2)));
        let s = null;
        try { s = v.s ? JSON.parse(v.s.j) : null; } catch { /* bozuk kayıt: oda yok say */ }
        this.state = s;
        res();
        this.on.change?.(s, this.online);
      }, () => this.on.lost?.()));
    });
    this.unsubs.push(db.onValue(db.ref(d, ".info/connected"), snap => {
      this.connected = snap.val() === true;
      if (this.connected) this.announce();
      this.on.connection?.(this.connected);
    }));
    return within(first);
  }

  /** Bu sekmenin oyuncu kimliği; çevrimiçi kaydı bununla yazılır. */
  identify(pid) { this.pid = pid; this.announce(); }
  announce() {
    if (!this.pid || !this.connected || this.closed) return;
    const { db } = fb, me = db.child(this.box, "o_" + this.pid);
    db.onDisconnect(me).remove().catch(() => {});
    db.set(me, { j: "1" }).catch(() => {});
  }

  /** Hamleyi uygular. expect verilirse durum o sürümde değilse sessizce vazgeçer (botlar için). */
  async act(action, { pid = this.pid, expect = null } = {}) {
    const { db } = fb;
    let err = null;
    const res = await db.runTransaction(db.child(this.box, "s"), cur => {
      err = null;
      if (cur === null) return cur; // önbellek boş olabilir; sunucu gerçek değerle yeniden dener
      try {
        const s = JSON.parse(cur.j);
        if (expect !== null && s.v !== expect) return undefined;
        return { j: JSON.stringify(apply(s, pid, action)) };
      } catch (e) { err = e; return undefined; }
    }).catch(() => { throw new Error(NET_ERR); });
    if (err) throw err;
    return res.committed;
  }

  async leave() {
    const { db, d } = fb, others = [...this.online].some(x => x !== this.pid);
    try {
      if (this.pid) await this.act({ t: "ayril" }).catch(() => {});
      if (!others) await db.remove(db.ref(d, `rooms/${this.code}`));
      else if (this.pid) await db.remove(db.child(this.box, "o_" + this.pid));
    } catch { /* çıkarken hata önemsiz */ }
    this.close();
  }
  close() { this.closed = true; for (const u of this.unsubs) u(); this.unsubs = []; }
}
