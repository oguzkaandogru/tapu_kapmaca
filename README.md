# Tapu Kapmaca

Arkadaşlarla tarayıcıdan oynanan, 2-8 kişilik tapu toplama kart oyunu. Üç bölgeyi ilk tamamlayan kazanır.

**Oyna:** https://oguzkaandogru.github.io/tapu_kapmaca/

1. Adını yaz, **Oda kur** de.
2. **Linki kopyala** ve Discord'a at.
3. Herkes oturunca başlat. Eksik kişi varsa bot eklenebilir.

Kurallar oyunun içinde, **Nasıl oynanır?** düğmesinde. Oyunun adı, kart isimleri, metinleri ve çizimleri bu projeye özgüdür.

## Online nasıl çalışıyor?

- Firebase Realtime Database kullanır. Proje Karnaugh Football ile ortaktır (`karnaughfootball`), kurallar `firebase/database.rules.json` dosyasındakiyle aynıdır.
- Kartları herkes kendisi çeker: sırası gelen desteye dokunur, her dokunuş bir karttır. Çekme hakkı durumda `cek` alanında tutulur, bitmeden kart oynanmaz.
- Ev sahibi yoktur. Oyun durumu odada durur, herkes hamlesini transaction ile yazar. Sayfayı yenileyen kaldığı yerden devam eder.
- Bağlantısı kopan oyuncunun sırası gelince diğerleri yerine bot oynatabilir. Oyuncu dönünce yerini geri alır.
- Kural denetimi tarayıcıda yapılır ve durum odadaki herkese gider. Geliştirici araçlarını açan biri kapalı kartları görebilir, yani oyun arkadaş arasında güvene dayanır.
- Ücretsiz planın 100 eşzamanlı bağlantı sınırı iki oyunun toplamı içindir.

## Dosyalar

| Yol | İçerik |
| --- | --- |
| `js/cards.js` | Bölgeler, kartlar, deste |
| `js/engine.js` | Oyun kuralları (saf fonksiyonlar) |
| `js/bot.js` | Bot kararları |
| `js/net.js` | Firebase oda katmanı |
| `js/art.js` | Kart çizimleri (SVG) |
| `js/app.js` | Arayüz |

## Geliştirme

Derleme adımı ve npm bağımlılığı yok, Node.js 22+ yeterli.

```bash
node scripts/serve.mjs   # http://localhost:8123
node scripts/test.mjs    # kural testleri + 4000 bot oyunu
```

`main` dalına giden her değişiklik GitHub Pages'te yayınlanır. Paylaşım görseli `scripts/og.html` sayfasının 1200×630 ekran görüntüsüdür.
