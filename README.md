# TARAGAY 3D Donanım, Devre ve Sensör Simülasyon Laboratuvarı v4

**Sıfır çalışma zamanı bağımlılığıyla** tarayıcıda çalışan (`Three.js` + gerçek elektrik/sinyal/balistik/kablosuz/firmware motoru) etkileşimli 3D laboratuvar.

## Nasıl Başlatılır?

- **En kolay yol:** `BASLAT.bat` dosyasına çift tıkla; tarayıcıda `http://localhost:4173` otomatik açılır.
- **Komut satırından:** Bu klasörde `node server.mjs` çalıştır ve tarayıcıdan `http://localhost:4173` adresine gir.

## v4 Yenilikleri

- **Modüler 5-Yuvalı Taret Rayı & Dikey İstifleme (Stacking):** Artık aynı yuvaya birden fazla sensör/lazer/aktüatör **üst üste** (`Kat 0, Kat 1, Kat 2...`) eklenebilir. Hiçbir parça diğerini silmez veya üzerine binmez; arada metal spacer plakaları oluşur, dinamik yükseklik paralaksı otomatik hesaplanır ve hepsi pan/tilt ile birlikte döner.
- **48 Donanım Bileşeni & 7 Kategori:** `Jetson Orin Nano`, `RP2040 Pico`, `Teensy 4.1`, `MLX90640 Termal IR`, `NEO-M8N GPS`, `INA219 Akım/Voltaj`, `AS5600 Enkoder`, `Balistik Mühimmat Atıcı`, `Soğutma Fanı`, `RGB NeoPixel`, `6S LiPo Batarya (canlı SoC)`, `Otomatik Sigorta (5/10/15A)`, `Lojik Seviye Dönüştürücü`, `LoRa SX1278 (kablosuz UART)`, `MCP2515 CAN Bus`, `LCD 16x2 I2C`, `10-Segment LED Bar`, `1000µF Kondansatör`, `Alüminyum Montaj Plakası` ve önceki 29 bileşen.
- **8 Hazır Firmware Şablonu:** `Kod` sekmesindeki dropdown ile tek tıkla yüklenebilir (`Paralaks+IFF`, `PID`, `Balistik Yerçekimi Kompanzasyonu`, `LoRa TX/RX`, `INA219`, `Termal+RGB`, `Ultrasonik+LED Bar`).
- **Genişletilmiş Özgür Alan (`36 × 32`):** Çoklu devre ve çoklu taret için geniş ESD tezgahı, `5 m / 10 m / 15 m` parkur yayları, `Grid Snap`, `Ctrl+D` çoğaltma, 4 kamera açısı (`Genel`, `Tezgah`, `Taret`, `Parkur`).
- **Sadeleştirilmiş Arayüz:** 3 bölgeli temiz üst bar (`Görünüm ▾` ve `Dosya ▾` popover menüleri), sekmeli sağ denetleyici (`Kontrol` | `Pinler` | `Kod`), büyütülebilir canlı OV9782 YKİ kamera penceresi (`⤢`) ve `Ctrl+Z` geri alma.

## Kısayollar

- **Sol tık / Sürükle:** Seç ve taşı (`Shift`: Y yüksekliği).
- **W/A/S/D + F:** Taret `Manuel Mod` açıkken pan/tilt yönlendirme ve lazer/atıcı ateşleme.
- **R / Delete / Ctrl+Z / Ctrl+D:** Döndür / Sil / Geri Al / Çoğalt.
