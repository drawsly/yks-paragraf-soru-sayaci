# YKS Paragraf Defteri

YKS Türkçe paragraf çalışmaları için yerel bir süre sayacı, kitaplık ve çalışma geçmişi. Oturumu bitirince süre, soru turları ve isteğe bağlı not otomatik kaydedilir. Veriler tarayıcıda değil, sunucudaki `data/records.json` ve `data/books.json` dosyalarında saklanır.

## Çalıştırma

1. Docker Engine/Desktop'ın çalıştığından emin olun ve proje klasörünü açın.
2. `docker compose up -d --build` komutunu çalıştırın.
3. Tarayıcıda [http://localhost:3000](http://localhost:3000) adresini açın.

Durdurmak için `docker compose down` komutunu kullanın. Kayıtlar `./data/records.json`, kitaplık ise `./data/books.json` dosyasında kaldığı için container durdurulsa veya yeniden oluşturulsa da korunur. Gerçek veri dosyaları `.gitignore` kapsamındadır; örnek dosyalar `data/records.example.json` ve `data/books.example.json` olarak tutulur.

## Sayaç kısayolları

- `Space`: Oturum başlatma penceresini açar; çalışırken duraklatır, duraklatılmışken devam ettirir.
- `N`: Çalışan sayaçta mevcut soru süresini kaydedip sonraki soruya geçer.
- `R`: Yalnızca duraklatılmış oturumda onay isteyerek sıfırlar.

Metin ve form alanlarında kısayollar devre dışıdır. Son soru süresi oturum bitirilirken otomatik kaydedilir. Eski oturumlarda `lapTimes` alanı bulunmayabilir; arayüz bunları tur detayı olmadan göstermeye devam eder.

Soru sayısı, kaydedilen turlardan otomatik hesaplanır. İstatistik sekmesi toplam çalışma süresini, son 7 günün günlük çalışma grafiğini, toplam süre/toplam soru üzerinden ağırlıklı ortalama soru süresini ve kitap bazındaki süre özetlerini gösterir. Eski kayıt dosyaları korunur; yeni oturumlarda doğru/yanlış sonucu istenmez.

## Dosya yapısı

```text
.
├── data/
│   ├── books.example.json
│   └── records.example.json
├── public/
│   ├── app.js
│   ├── index.html
│   └── styles.css
├── test/
│   └── server.test.js
├── Dockerfile
├── docker-compose.yml
├── package.json
└── server.js
```

`server.js` Express API'sini ve JSON dosyasına kalıcı yazmayı sağlar. Sayaç geçen süreyi `Date.now()` farkından hesaplar; geçmiş tablosunda soru başına ortalama süre ve isteğe bağlı not gösterilir.

## Test

```sh
npm ci
npm test
```
