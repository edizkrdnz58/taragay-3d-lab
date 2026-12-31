# TARAGAY 3D Donanım & Devre Laboratuvarı — Tam Proje Özeti ve Devir Notu (v4.3)

**Son güncelleme:** 2026-12-31  
**Amaç:** Bu dosya, aynı proje içerisinde yeni bir sohbette çalışmaya sıfır bağlam kaybıyla devam edebilmek için hazırlanmış eksiksiz teknik devir özetidir.

---

## 1. Konumlar ve Yayın Linkleri

| Alan | Yol / URL |
|---|---|
| **Geliştirme reposu (Git + `node_modules`)** | `C:\Users\ekrdn\.gemini\antigravity\scratch\taragay-3d-lab` |
| **Masaüstü çevrimdışı kopya (`node_modules` YOK)** | `C:\Users\ekrdn\OneDrive\Desktop\TEKNOFEST\TARAGAY Hava Savunma\04_3D_Donanim_Simulasyon_Lab` |
| **Canlı GitHub Pages (7/24 HTTPS)** | https://edizkrdnz58.github.io/taragay-3d-lab/ |
| **GitHub Kaynak Repo (Public)** | https://github.com/edizkrdnz58/taragay-3d-lab |
| **Son Git Commit (Remote `origin/main`)** | `10fcdc6` — `v4.3: +16 Fritzing core parts (64 total) & fritzing_classic_kit preset` |

### Üst TEKNOFEST Proje Klasörü (Referans)
`C:\Users\ekrdn\OneDrive\Desktop\TEKNOFEST\TARAGAY Hava Savunma\`
- `01_Resmi_Referanslar/` (2026 Çelikkubbe v1.5 şartname PDF, KTR şablonu DOCX, parkur çizimi PDF)
- `02_Ekipsel_Calisma_Alani/` (analiz, BOM, alt sistem seçimleri)
- `03_Kisisel_Yazilim_ve_YKI_Alani/` (yazılım/YKİ taslağı, STM32 arayüz mutabakatı)
- `04_3D_Donanim_Simulasyon_Lab/` (bu uygulamanın çevrimdışı kopyası, `BASLAT.bat` + `server.mjs`)
- `99_Arsiv/`

---

## 2. Teknoloji Yığını ve Dosya Mimarisi

**Stack:** `Vite 6.4.6` + `Vanilla ES Modules` + `Three.js 0.172.0` (sıfır çalışma zamanı bağımlılığı; `vite.config.js` Three.js'i ayrı chunk olarak böler ve `base: './'` kullanır).

```text
taragay-3d-lab/
├── index.html                 # 3 bölgeli üst bar, sol kütüphane, viewport/PiP, ölçüm çekmecesi, sekmeli sağ panel
├── vite.config.js             # base: './', manualChunks: { three: ['three'] }
├── server.mjs                 # Sıfır bağımlılıklı yerel HTTP sunucu (127.0.0.1:4173, Cache-Control: no-store)
├── BASLAT.bat                 # Windows tek tık başlatıcı
├── package.json               # scripts: dev, build, preview, test
├── .gitignore                 # node_modules/ ve dist/ hariç; docs/ GitHub Pages için takip edilir
├── docs/                      # GitHub Pages yayın klasörü (dist/ kopyası + boş .nojekyll)
├── dist/                      # Vite build çıktısı (OneDrive masaüstü kopyasına gider)
├── README.md                  # Kullanıcı özeti
├── PROJE_OZETI_VE_DEVIR.md    # Bu teknik devir dosyası
├── src/
│   ├── main.js                # Engine + Workbench3D + LabUI başlatıcı (varsayılan: celikkubbe_ballistic_stacked)
│   ├── styles.css             # Koyu mühendislik teması, popover, tab, PiP, çekmece stilleri
│   ├── sim/
│   │   ├── catalog.js         # 64 donanım bileşeni (7 kategori, pin düzenleri, mA, boyut, mountable, MCU kodları)
│   │   ├── engine.js          # Union-Find netlist, güç/arıza, dikey istifleme, boresight, LoRa/CAN, balistik, undo
│   │   ├── firmware_lib.js    # 9 hazır JS firmware şablonu
│   │   └── presets.js         # 10 hazır çalışan sahne
│   ├── scene/
│   │   ├── meshes.js          # 64 bileşen için prosedürel Three.js 3D modeller, riser plakaları, canlı animasyonlar
│   │   └── workbench.js       # 36x32 arena, tiltPivot matris sync, ray-sphere, monoküler mesafe, CCIP, Dijital BS
│   └── ui/
│       └── app.js             # Popover menüler, sekmeli sağ panel (Kontrol/Pinler/Kod), WASD+F, Ctrl+Z/D
└── test/
    └── sim_test.mjs           # 30 otomatik uçtan uca ve fizik doğrulama testi
```

---

## 3. Uygulanan Tüm Özellikler (v1 → v4.3)

### Elektrik, Güvenlik ve Haberleşme Motoru (`src/sim/engine.js`)
- **Union-Find Netlist Çözücü:** Gerçek güç yayılımı (`SMPS`, `6S LiPo`, `9V Pil`, `Güneş Paneli 6V`, `Buck 24→5V`, MCU `3V3`).
- **Arıza & Koruma:** `SHORT_CIRCUIT`, `OVER_VOLTAGE`, `NO_GND`, `OVERLOAD` (>10A), `FUSE_TRIPPED` (5/10/15A resetlenebilir sigorta), `LOW_BATT` (canlı LiPo/9V SoC deşarjı), `CODE_ERROR`.
- **Yarıiletken / Pasif / Anahtarlama:** `1N4007` tek yönlü diyot (~0.7V düşüm), `IRLZ44N MOSFET`, `2N2222 NPN`, `1 Kanal Röle`, `E-Stop` (NC), `Limit Switch`, `Taktil Buton`, `SPDT Sürgülü Anahtar`, `4-Kanal DIP Switch`, `Logic Shifter`, `1000µF Kondansatör`, `Breadboard` iç rayları.
- **Kablosuz & Bus:** `LoRa SX1278` (RF kanal 1–8 izolasyonlu, 1.2s paket tamponlu, kanal değişiminde anında temizlenen kablosuz UART köprüsü) ve `MCP2515 CAN Bus` (`CANH`/`CANL` diferansiyel köprü).
- **Fizik & IFF:** `ballistic_launcher` parabolik mermi fiziği (`g = 9.81`, `v0 = 14`), `laser_module` gerçek ray–küre kesişimi ve balon patlatma istatistikleri (`enemyPopped` / `friendlyPopped`), çift yasak bölge (`noSlewMin..noSlewMax`, `noFireMin..noFireMax`), çoklu taret bağımsız MCU eşleşmesi.
- **Undo / Rapor:** 25 adımlı `pushUndo()` / `undo()` (`Ctrl+Z`), JSON export/import (`v4` şema), tek tıkla Markdown BOM + Netlist + Güvenlik Raporu.

### Optik, Dikey İstifleme ve Boresight (`v4` – `v4.2`)
- **5-Yuvalı Taret Rayı:** `far_left (-0.92)`, `left (-0.46)`, `center (0)`, `right (+0.46)`, `far_right (+0.92)`.
- **Dikey İstifleme (`Kat 0, 1, 2...`):** `mountPart()` asla mevcut parçayı silmez/atmaz; üstüne istifler, `RISER_HEIGHT = 0.06` metal spacer plakası çizer, `moveStackOrder()` kat sırasını değiştirir, `unmountPart()` alt parçayı yere (`y=0`) koyup üsttekileri `_repackSlot()` ile indirir.
- **Mekanik Boresight (`mountAngles: [pitchDeg, yawDeg]`, `±12°`):** `zeroBoresightToReference(partId, refId, 10)` pivot ofsetini 3 iterasyonla hesaba katarak ışını 10m'de referans eksenle kesiştirir. MCU `userState`'ine `laserBoresightPitch/Yaw` aktarılır (çift telafi önlenir).
- **Canlı CCIP (`◎`):** PiP kamerada `◎` (`LZR`/`ATC`) **doğrudan lazerin kendi 3D ışınına** bağlıdır (LiDAR bağımlılığı yok!): kırmızı = ateş, mavi = hedef üstünde, sarı = boşlukta sabit 10m.
- **Monoküler Mesafe + Dijital Boresight (`◎ Dijital`):** `OV9782` bilinen balon çapından (`0.96 u = 2.112 m`) piksel genişliğiyle mesafe çıkarır (`d = f·W/w`). `◎ Dijital` düğmesi `computeDigitalBoresightViewOffset()` + Three.js `setViewOffset` ile görüntüyü kaydırıp lazer noktasını `+` merkezine **0.000 px** hatayla oturtur.

### Kütüphane Envanteri (64 Parça / 9 Firmware / 10 Sahne)
- **Parça sayıları:** `mcu: 9`, `sensor: 13`, `actuator: 12`, `power: 10`, `passive: 9`, `io: 9`, `comms: 2` (**Toplam: 64**).
- **Son eklenen 16 Fritzing parçası (v4.3):** `arduino_nano`, `arduino_mega`, `dht22_sensor`, `pir_hcsr501`, `ldr_photoresistor`, `mq2_gas`, `dc_motor`, `l298n_driver`, `solenoid_valve`, `battery_9v`, `solar_panel`, `slide_switch`, `npn_2n2222`, `dip_switch_4`, `seven_seg`, `joystick_ky023`.
- **9 Firmware şablonu:** `taragay_parallax_iff`, `pid_tracker`, `ballistic_gravity_lead`, `lora_tx_telemetry`, `lora_rx_yki`, `ina219_power_monitor`, `thermal_rgb_alarm`, `ultrasonic_ledbar`, `camera_mono_digital_bs`.
- **10 Hazır sahne:** `celikkubbe_ballistic_stacked` (varsayılan açılış), `camera_mono_digital_bs`, `taragay_turret`, `celikkubbe_iff_arena`, `fritzing_classic_kit`, `lora_wireless_yki`, `mosfet_breadboard_lab`, `esp32_sensor_lab`, `rpi5_vision_servo`, `empty_bench`.

### Arayüz (`index.html`, `src/styles.css`, `src/ui/app.js`)
- İnce 3 bölgeli üst bar (`Görünüm ▾`, `Dosya ▾`, `A` kablo rengi popover).
- Sekmeli sağ denetleyici (`Kontrol` | `Pinler` | `Kod`), 5-yuvalı görsel ray ızgarası, `Boresight` sürgüleri, `Ray Envanteri`, `Firmware Kütüphanesi` dropdown.
- Alt ölçüm çekmecesi: 2 kanallı Osiloskop + Diferansiyel Dijital Multimetre.
- Canlı GPU PiP (`OV9782`): 2D bounding box, radar/yasak bölge, `◎` CCIP, `◎ Dijital` ve `⤢` boyut tuşu (dar ekranda `< 380px` otomatik gizlenir).

---

## 4. Test, Build, Masaüstü Sync ve GitHub Pages Akışı

Windows PowerShell 5.1 kullanılır (`&&` değil `;` kullan):

```powershell
# 1. Test (30/30) + Build + docs/ güncelleme
Set-Location "C:\Users\ekrdn\.gemini\antigravity\scratch\taragay-3d-lab"
node test/sim_test.mjs; if ($LASTEXITCODE -eq 0) { npm run build }
if ($LASTEXITCODE -eq 0) {
  if (Test-Path "docs") { Remove-Item "docs" -Recurse -Force }
  Copy-Item "dist" -Destination "docs" -Recurse -Force
  New-Item -ItemType File -Path "docs\.nojekyll" -Force | Out-Null
}

# 2. Masaüstü kopyasına eşitleme (node_modules KOPYALAMA!)
$src = "C:\Users\ekrdn\.gemini\antigravity\scratch\taragay-3d-lab"
$dst = "C:\Users\ekrdn\OneDrive\Desktop\TEKNOFEST\TARAGAY Hava Savunma\04_3D_Donanim_Simulasyon_Lab"
if (Test-Path "$dst\dist") { Remove-Item "$dst\dist" -Recurse -Force }
Copy-Item "$src\dist","$src\src","$src\test","$src\index.html","$src\package.json","$src\vite.config.js","$src\server.mjs","$src\BASLAT.bat","$src\README.md" -Destination $dst -Recurse -Force

# 3. Git commit & push (GitHub Pages main -> /docs otomatik derler)
git add .; git commit -m "<mesaj>"
git push origin main

# 4. Pages durum kontrolü (eklenti launcher ile)
& "C:\Users\ekrdn\.gemini\config\plugins\github\skills\github\scripts\gh.cmd" api repos/edizkrdnz58/taragay-3d-lab/pages --jq "{status: .status, url: .html_url}"
```

### Önemli Notlar ve Tuzaklar
- `node_modules/` klasörünü **asla** OneDrive masaüstü klasörüne kopyalama.
- `vite.config.js` içinde `base: './'` korunmalı (GitHub Pages alt klasör yolu için şart).
- `docs/.nojekyll` boş dosyası silinmemeli.
- `api.pwmWrite(pin, duty)` değeri `[0, 1]` aralığına sınırlar (ör. `seven_seg` için `0..1` gönderilir, ekran otomatik `0..9` eşler).
- Klavye kısayolları (`W/A/S/D`, `F`, `R`, `Delete`, `Ctrl+Z`, `Ctrl+D`) `INPUT`/`TEXTAREA`/`SELECT` odaklıyken çalışmamalıdır.
- Doğrulanan son sürümde **30/30 test geçiyor** (Test 11: `perp=0.0004`, Test 16 istifli merkez: `perp=0.0003`, Test 25 boresight 10m: `0.0125 u`, Test 26 çift telafisiz: `perp=0.0365`, Test 27 LiDARsız monoküler: `perp=0.0033`, Test 28 Dijital Boresight: `0.000 px`, Test 29–30 Fritzing: `64` parça, `motor=1796 RPM`, `7seg=8`, `arıza=0`).

---

## 5. Yeni Sohbet Başlangıç Mesajı (Kopyala-Yapıştır)

```text
C:\Users\ekrdn\.gemini\antigravity\scratch\taragay-3d-lab reposundaki TARAGAY 3D Donanım & Devre Laboratuvarı v4.3 projesiyle devam edeceğiz (canlı: https://edizkrdnz58.github.io/taragay-3d-lab/, masaüstü kopya: C:\Users\ekrdn\OneDrive\Desktop\TEKNOFEST\TARAGAY Hava Savunma\04_3D_Donanim_Simulasyon_Lab).
Önce PROJE_OZETI_VE_DEVIR.md dosyasını oku. Tüm mevcut mimariyi ve 30/30 testi koru. Yapacağım yeni değişiklik: <BURAYA İSTEĞİNİ YAZ>
```
