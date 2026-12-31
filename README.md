# TARAGAY 3D Donanım, Devre ve Sensör Simülasyon Laboratuvarı v4.3

**Sıfır çalışma zamanı bağımlılığıyla** tarayıcıda çalışan (`Three.js` + gerçek elektrik/sinyal/balistik/kablosuz/optik/firmware motoru) etkileşimli 3D laboratuvar.

- **Canlı Link (GitHub Pages — 7/24):** https://edizkrdnz58.github.io/taragay-3d-lab/
- **GitHub Kaynak Repo:** https://github.com/edizkrdnz58/taragay-3d-lab

## Nasıl Başlatılır?

- **Online (kurulumsuz):** Yukarıdaki GitHub Pages linkini aç.
- **Yerelde internetsiz:** `BASLAT.bat` dosyasına çift tıkla (`http://localhost:4173`) veya `node server.mjs` çalıştır.

## Öne Çıkan Özellikler (v4.3)

- **64 Donanım Bileşeni (7 Kategori):**
  - **Kartlar (9):** `STM32F446RE`, `ESP32`, `Arduino Uno R3`, `Arduino Nano V3`, `Arduino Mega 2560`, `Raspberry Pi 5`, `Jetson Orin Nano`, `RP2040 Pico`, `Teensy 4.1`
  - **Sensörler (13):** `TF02-Pro LiDAR`, `OV9782 Kamera`, `MLX90640 Termal IR`, `HC-SR04`, `MPU6050 IMU`, `Limit Switch`, `NEO-M8N GPS`, `INA219`, `AS5600 Enkoder`, `DHT22`, `HC-SR501 PIR`, `LDR Fotodirenç`, `MQ-2 Gaz/Duman`
  - **Aktüatörler (12):** `2-Eksen Pan-Tilt Taret`, `NEMA 17`, `TMC2209`, `MG996R Servo`, `BLDC Flywheel`, `Lazer Modülü`, `Balistik Mühimmat Atıcı`, `Soğutma Fanı`, `RGB NeoPixel`, `Fırçalı DC Motor`, `L298N H-Köprü`, `Solenoid Valf`
  - **Güç (10):** `SMPS 24V/5V`, `Buck 24→5V`, `E-Stop`, `1 Kanal Röle`, `IRLZ44N MOSFET`, `6S LiPo (canlı SoC)`, `Otomatik Sigorta (5/10/15A)`, `Lojik Seviye Dönüştürücü`, `9V Pil`, `Güneş Paneli (6V)`
  - **Haberleşme (2):** `LoRa SX1278` (kablosuz UART köprüsü), `MCP2515 CAN Bus`
  - **Pasif/Yapı (9):** `Breadboard`, `Direnç`, `Taktil Buton`, `1N4007 Diyot`, `1000µF Kondansatör`, `Alüminyum Montaj Plakası`, `Sürgülü Anahtar (SPDT)`, `2N2222 NPN Transistör`, `4-Kanal DIP Switch`
  - **Ekran/Test (9):** `OLED 0.96"`, `LCD 16x2 I2C`, `10-Segment LED Bar`, `7-Segment Gösterge`, `Durum LED`, `Aktif Buzzer`, `Potansiyometre`, `KY-023 Joystick`, `Hedef Balon / Hava Maketi (F-16, Helikopter, İHA)`
- **5-Yuvalı Taret Rayı & Dikey İstifleme (`Kat 0, 1, 2...`):** Aynı yuvaya birden fazla sensör/lazer/aktüatör üst üste takılır; metal spacer plakaları eklenir, dinamik yükseklik paralaksı otomatik hesaplanır.
- **Mekanik Boresight + Canlı CCIP (`◎`) + Dijital Boresight (`◎ Dijital`):**
  - Her monte modüle `±12°` `Pitch/Yaw` mekanik eğim + tek tık **`🎯 Kameraya Sıfırla (10m)`**.
  - PiP kamerada **`◎` (`LZR`/`ATC`)** işareti doğrudan lazerin kendi 3D ışınına bağlıdır (kırmızı: ateş, mavi: hedef üstünde, sarı: boşlukta sabit `10 m`).
  - **`◎ Dijital`** düğmesi `setViewOffset` ile görüntüyü kaydırıp lazer noktasını ekran merkezindeki `+` artısına tam ortalar.
  - LiDAR'sız **monoküler kamera mesafesi** (`d = f·W / w`) ve `camera_mono_digital_bs` sahnesi dahildir.
- **10 Hazır Sahne & 9 Firmware Şablonu:** `celikkubbe_ballistic_stacked`, `camera_mono_digital_bs`, `taragay_turret`, `celikkubbe_iff_arena`, `fritzing_classic_kit`, `lora_wireless_yki`, `mosfet_breadboard_lab`, `esp32_sensor_lab`, `rpi5_vision_servo`, `empty_bench`.
- **Otomatik Testler:** `npm test` (`node test/sim_test.mjs`) → **30/30** test.

## Kısayollar

- **Sol tık / Sürükle:** Seç ve taşı (`Shift`: Y yüksekliği).
- **W/A/S/D + F:** Taret `Manuel Mod` açıkken pan/tilt yönlendirme ve ateş.
- **R / Delete / Ctrl+Z / Ctrl+D:** Döndür / Sil / Geri Al / Çoğalt.

Ayrıntılı geliştirici devir özeti için [PROJE_OZETI_VE_DEVIR.md](PROJE_OZETI_VE_DEVIR.md) dosyasına bak.
