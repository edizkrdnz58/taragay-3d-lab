// 8 Hazır Çalışan 3D Donanım Sahnesi Şablonu (v4: Dikey İstifleme, Balistik, Kablosuz LoRa)

export const PRESETS = {
  taragay_turret: {
    name: 'TARAGAY 2-Eksen Taret (STM32 + Kamera + LiDAR + Lazer)',
    summary: 'STM32 kontrolcüsü TF02-Pro LiDAR ile düşman hedefi (kırmızı F-16) takip eder, taretin sağındaki lazerin paralaks açısını otomatik hesaplar ve yasak bölge dışındaysa ateşler. E-Stop butonuna basarak acil güç kesimini test edebilirsin.',
    signalChain: ['24V Güç', 'E-Stop', 'Buck 5V', 'STM32', 'TF02 LiDAR + Taret + Lazer'],
    parts: [
      { id: 'psu1', type: 'smps_psu', pos: [-4.6, 0, 2.6], rotY: 0, psuOn: true },
      { id: 'estop1', type: 'estop_button', pos: [-2.2, 0, 2.8], rotY: 0, estopPressed: false },
      { id: 'buck1', type: 'buck_24_5', pos: [0.0, 0, 2.6], rotY: 0 },
      { id: 'stm32_1', type: 'stm32_f446re', pos: [0.0, 0, 0.7], rotY: 0 },
      { id: 'oled1', type: 'oled_i2c', pos: [3.2, 0, 1.8], rotY: -0.25 },
      { id: 'led1', type: 'led_indicator', pos: [3.3, 0, 0.0], rotY: 0 },
      { id: 'turret1', type: 'pan_tilt_turret', pos: [0.0, 0, -2.0], rotY: 0, noFireMin: -6, noFireMax: 6, noSlewMin: -100, noSlewMax: 100 },
      { id: 'cam1', type: 'ov9782_cam', pos: [-0.46, 1.8, -2.0], rotY: 0, mountedOn: 'turret1', mountSlot: 'left', mountTier: 0 },
      { id: 'lidar1', type: 'tf02_pro', pos: [0.0, 1.8, -2.0], rotY: 0, mountedOn: 'turret1', mountSlot: 'center', mountTier: 0 },
      { id: 'laser1', type: 'laser_module', pos: [0.46, 1.8, -2.0], rotY: 0, mountedOn: 'turret1', mountSlot: 'right', mountTier: 0 },
      { id: 'balloon1', type: 'target_balloon', pos: [1.6, 0.35, -6.2], rotY: 0, balloonColor: 'red', targetModel: 'f16', balloonSway: true },
    ],
    wires: [
      { fromPart: 'psu1', fromPin: '24V', toPart: 'estop1', toPin: 'IN', color: '#ef4444' },
      { fromPart: 'estop1', fromPin: 'OUT', toPart: 'buck1', toPin: 'IN+', color: '#ef4444' },
      { fromPart: 'estop1', fromPin: 'OUT', toPart: 'turret1', toPin: '24V', color: '#ef4444' },
      { fromPart: 'psu1', fromPin: 'GND', toPart: 'buck1', toPin: 'IN-', color: '#1e293b' },
      { fromPart: 'psu1', fromPin: 'GND', toPart: 'turret1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'buck1', fromPin: 'OUT-', toPart: 'stm32_1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'lidar1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'cam1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'laser1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'oled1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'led1', toPin: 'CATHODE', color: '#1e293b' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'stm32_1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'lidar1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'cam1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'laser1', toPin: '5V', color: '#f97316' },
      { fromPart: 'stm32_1', fromPin: '3V3', toPart: 'oled1', toPin: '3V3', color: '#ec4899' },
      { fromPart: 'lidar1', fromPin: 'TX', toPart: 'stm32_1', toPin: 'RX', color: '#f59e0b' },
      { fromPart: 'stm32_1', fromPin: 'SDA', toPart: 'oled1', toPin: 'SDA', color: '#10b981' },
      { fromPart: 'stm32_1', fromPin: 'SCL', toPart: 'oled1', toPin: 'SCL', color: '#3b82f6' },
      { fromPart: 'stm32_1', fromPin: 'PA0', toPart: 'turret1', toPin: 'PAN', color: '#a855f7' },
      { fromPart: 'stm32_1', fromPin: 'PA1', toPart: 'turret1', toPin: 'TILT', color: '#3b82f6' },
      { fromPart: 'stm32_1', fromPin: 'PB0', toPart: 'laser1', toPin: 'TTL', color: '#f59e0b' },
      { fromPart: 'stm32_1', fromPin: 'PB1', toPart: 'led1', toPin: 'ANODE', color: '#10b981' },
    ],
  },

  celikkubbe_iff_arena: {
    name: 'Çelikkubbe Aşama 3 — IFF Dost/Düşman Parkuru',
    summary: 'Sahada hem dost (mavi İHA/Heli) hem düşman (kırmızı F-16) hedefler bulunur. Sistem IFF renk ayrımı yaparak sadece düşman hedefe kilitlenir, dost hedeflere asla lazer ateşlemez.',
    signalChain: ['24V Güç', 'STM32 (IFF)', 'LiDAR + OV9782', 'Düşmana Kilit / Dosta Blok'],
    parts: [
      { id: 'psu1', type: 'smps_psu', pos: [-4.6, 0, 2.6], rotY: 0, psuOn: true },
      { id: 'estop1', type: 'estop_button', pos: [-2.2, 0, 2.8], rotY: 0, estopPressed: false },
      { id: 'buck1', type: 'buck_24_5', pos: [0.0, 0, 2.6], rotY: 0 },
      { id: 'stm32_1', type: 'stm32_f446re', pos: [0.0, 0, 0.7], rotY: 0 },
      { id: 'oled1', type: 'oled_i2c', pos: [3.2, 0, 1.8], rotY: -0.25 },
      { id: 'led1', type: 'led_indicator', pos: [3.3, 0, 0.0], rotY: 0 },
      { id: 'turret1', type: 'pan_tilt_turret', pos: [0.0, 0, -2.0], rotY: 0, noFireMin: -6, noFireMax: 6, noSlewMin: -100, noSlewMax: 100 },
      { id: 'cam1', type: 'ov9782_cam', pos: [-0.46, 1.8, -2.0], rotY: 0, mountedOn: 'turret1', mountSlot: 'left', mountTier: 0 },
      { id: 'lidar1', type: 'tf02_pro', pos: [0.0, 1.8, -2.0], rotY: 0, mountedOn: 'turret1', mountSlot: 'center', mountTier: 0 },
      { id: 'laser1', type: 'laser_module', pos: [0.46, 1.8, -2.0], rotY: 0, mountedOn: 'turret1', mountSlot: 'right', mountTier: 0 },
      { id: 'uav1', type: 'target_balloon', pos: [-2.8, 0.45, -6.8], rotY: 0.25, balloonColor: 'blue', targetModel: 'uav', balloonSway: false },
      { id: 'heli1', type: 'target_balloon', pos: [3.6, 0.35, -7.2], rotY: -0.3, balloonColor: 'blue', targetModel: 'helicopter', balloonSway: false },
      { id: 'f16_1', type: 'target_balloon', pos: [1.5, 0.55, -6.2], rotY: -0.15, balloonColor: 'red', targetModel: 'f16', balloonSway: true },
    ],
    wires: [
      { fromPart: 'psu1', fromPin: '24V', toPart: 'estop1', toPin: 'IN', color: '#ef4444' },
      { fromPart: 'estop1', fromPin: 'OUT', toPart: 'buck1', toPin: 'IN+', color: '#ef4444' },
      { fromPart: 'estop1', fromPin: 'OUT', toPart: 'turret1', toPin: '24V', color: '#ef4444' },
      { fromPart: 'psu1', fromPin: 'GND', toPart: 'buck1', toPin: 'IN-', color: '#1e293b' },
      { fromPart: 'psu1', fromPin: 'GND', toPart: 'turret1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'buck1', fromPin: 'OUT-', toPart: 'stm32_1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'lidar1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'cam1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'laser1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'oled1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'led1', toPin: 'CATHODE', color: '#1e293b' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'stm32_1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'lidar1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'cam1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'laser1', toPin: '5V', color: '#f97316' },
      { fromPart: 'stm32_1', fromPin: '3V3', toPart: 'oled1', toPin: '3V3', color: '#ec4899' },
      { fromPart: 'lidar1', fromPin: 'TX', toPart: 'stm32_1', toPin: 'RX', color: '#f59e0b' },
      { fromPart: 'stm32_1', fromPin: 'SDA', toPart: 'oled1', toPin: 'SDA', color: '#10b981' },
      { fromPart: 'stm32_1', fromPin: 'SCL', toPart: 'oled1', toPin: 'SCL', color: '#3b82f6' },
      { fromPart: 'stm32_1', fromPin: 'PA0', toPart: 'turret1', toPin: 'PAN', color: '#a855f7' },
      { fromPart: 'stm32_1', fromPin: 'PA1', toPart: 'turret1', toPin: 'TILT', color: '#3b82f6' },
      { fromPart: 'stm32_1', fromPin: 'PB0', toPart: 'laser1', toPin: 'TTL', color: '#f59e0b' },
      { fromPart: 'stm32_1', fromPin: 'PB1', toPart: 'led1', toPin: 'ANODE', color: '#10b981' },
    ],
  },

  celikkubbe_ballistic_stacked: {
    name: 'İstifli Taret (LiDAR+Lazer Üst Üste + Balistik + Termal)',
    summary: 'Ana geliştirme sahnesi: 6S LiPo batarya, E-Stop ve 10A sigorta üzerinden 5 yuvalı taret beslenir. Merkez yuvada LiDAR üstüne lazer istiflenmiştir; sağda balistik atıcı ve solda OV9782 kamera + termal sensör birlikte çalışır.',
    signalChain: ['6S LiPo', 'E-Stop', '10A Sigorta', 'Buck 5V + INA219', 'STM32', '5-Yuvalı İstifli Taret'],
    parts: [
      { id: 'lipo1', type: 'lipo_6s', pos: [-5.4, 0, 2.8], rotY: 0, psuOn: true, soc: 100 },
      { id: 'estop1', type: 'estop_button', pos: [-3.0, 0, 2.8], rotY: 0, estopPressed: false },
      { id: 'fuse1', type: 'fuse_10a', pos: [-1.4, 0, 2.8], rotY: 0, fuseRatingA: 10.0 },
      { id: 'buck1', type: 'buck_24_5', pos: [0.5, 0, 2.8], rotY: 0 },
      { id: 'stm32_1', type: 'stm32_f446re', pos: [-0.5, 0, 0.8], rotY: 0 },
      { id: 'oled1', type: 'oled_i2c', pos: [3.4, 0, 1.8], rotY: -0.25 },
      { id: 'ina1', type: 'ina219_sensor', pos: [2.2, 0, 2.8], rotY: 0 },
      { id: 'turret1', type: 'pan_tilt_turret', pos: [0.0, 0, -2.0], rotY: 0, noFireMin: -6, noFireMax: 6, noSlewMin: -105, noSlewMax: 105 },
      // DİKEY İSTİF: Center yuvada Kat 0 = LiDAR, Kat 1 = Lazer!
      { id: 'thermal1', type: 'thermal_mlx90640', pos: [-0.92, 1.8, -2.0], rotY: 0, mountedOn: 'turret1', mountSlot: 'far_left', mountTier: 0 },
      { id: 'cam1', type: 'ov9782_cam', pos: [-0.46, 1.8, -2.0], rotY: 0, mountedOn: 'turret1', mountSlot: 'left', mountTier: 0 },
      { id: 'lidar1', type: 'tf02_pro', pos: [0.0, 1.8, -2.0], rotY: 0, mountedOn: 'turret1', mountSlot: 'center', mountTier: 0 },
      { id: 'laser1', type: 'laser_module', pos: [0.0, 2.4, -2.0], rotY: 0, mountedOn: 'turret1', mountSlot: 'center', mountTier: 1 },
      { id: 'launcher1', type: 'ballistic_launcher', pos: [0.46, 1.8, -2.0], rotY: 0, mountedOn: 'turret1', mountSlot: 'right', mountTier: 0 },
      { id: 'rgb1', type: 'rgb_neopixel', pos: [0.92, 1.8, -2.0], rotY: 0, mountedOn: 'turret1', mountSlot: 'far_right', mountTier: 0 },
      { id: 'f16_1', type: 'target_balloon', pos: [1.7, 0.3, -6.2], rotY: -0.15, balloonColor: 'red', targetModel: 'f16', balloonSway: false },
      { id: 'uav1', type: 'target_balloon', pos: [-3.0, 0.4, -7.2], rotY: 0.2, balloonColor: 'blue', targetModel: 'uav', balloonSway: false },
    ],
    wires: [
      { fromPart: 'lipo1', fromPin: 'V+', toPart: 'estop1', toPin: 'IN', color: '#ef4444' },
      { fromPart: 'estop1', fromPin: 'OUT', toPart: 'fuse1', toPin: 'IN', color: '#ef4444' },
      { fromPart: 'fuse1', fromPin: 'OUT', toPart: 'buck1', toPin: 'IN+', color: '#ef4444' },
      { fromPart: 'fuse1', fromPin: 'OUT', toPart: 'turret1', toPin: '24V', color: '#ef4444' },
      { fromPart: 'fuse1', fromPin: 'OUT', toPart: 'launcher1', toPin: '24V', color: '#ef4444' },
      { fromPart: 'fuse1', fromPin: 'OUT', toPart: 'ina1', toPin: 'VIN+', color: '#ef4444' },
      { fromPart: 'lipo1', fromPin: 'GND', toPart: 'buck1', toPin: 'IN-', color: '#1e293b' },
      { fromPart: 'lipo1', fromPin: 'GND', toPart: 'turret1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'buck1', fromPin: 'OUT-', toPart: 'stm32_1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'lidar1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'cam1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'laser1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'launcher1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'thermal1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'rgb1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'oled1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'ina1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'stm32_1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'lidar1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'cam1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'laser1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'rgb1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'ina1', toPin: '5V', color: '#f97316' },
      { fromPart: 'stm32_1', fromPin: '3V3', toPart: 'oled1', toPin: '3V3', color: '#f97316' },
      { fromPart: 'stm32_1', fromPin: '3V3', toPart: 'thermal1', toPin: '3V3', color: '#f97316' },
      { fromPart: 'lidar1', fromPin: 'TX', toPart: 'stm32_1', toPin: 'RX', color: '#f59e0b' },
      { fromPart: 'stm32_1', fromPin: 'SDA', toPart: 'oled1', toPin: 'SDA', color: '#10b981' },
      { fromPart: 'stm32_1', fromPin: 'SCL', toPart: 'oled1', toPin: 'SCL', color: '#3b82f6' },
      { fromPart: 'stm32_1', fromPin: 'SDA', toPart: 'ina1', toPin: 'SDA', color: '#10b981' },
      { fromPart: 'stm32_1', fromPin: 'SCL', toPart: 'ina1', toPin: 'SCL', color: '#3b82f6' },
      { fromPart: 'stm32_1', fromPin: 'PA0', toPart: 'turret1', toPin: 'PAN', color: '#a855f7' },
      { fromPart: 'stm32_1', fromPin: 'PA1', toPart: 'turret1', toPin: 'TILT', color: '#3b82f6' },
      { fromPart: 'stm32_1', fromPin: 'PB0', toPart: 'laser1', toPin: 'TTL', color: '#f59e0b' },
      { fromPart: 'stm32_1', fromPin: 'PB0', toPart: 'launcher1', toPin: 'TTL', color: '#f59e0b' },
      { fromPart: 'stm32_1', fromPin: 'PB1', toPart: 'rgb1', toPin: 'R', color: '#ef4444' },
    ],
  },

  lora_wireless_yki: {
    name: 'Kablosuz LoRa Telemetri (2 Ayrı Devre + LCD 16x2)',
    summary: 'Sol ve sağ masa arasında fiziksel kablo yoktur! Soldaki STM32 + LiDAR hedef verisini LoRa SX1278 (CH1) ile kablosuz yayınlar; sağdaki ESP32 + YKİ alıcısı veriyi alıp 10-LED bar ve 16x2 LCD ekrana yansıtır.',
    signalChain: ['Saha: LiPo → STM32 → LoRa CH1', 'RF Kablosuz Köprü', 'YKİ: LoRa CH1 → ESP32 → LCD'],
    parts: [
      // Sol Devre: Saha Kulesi (Verici)
      { id: 'lipo1', type: 'lipo_6s', pos: [-6.5, 0, 2.2], rotY: 0, psuOn: true },
      { id: 'buck1', type: 'buck_24_5', pos: [-4.2, 0, 2.2], rotY: 0 },
      {
        id: 'stm32_tx', type: 'stm32_f446re', pos: [-4.2, 0, 0.2], rotY: 0,
        code: `const lidar = api.uartRead('RX');
if (lidar) {
  if (api.tick % 8 === 0) {
    api.uartSend('TX', {
      kind: 'telemetry',
      detected: Boolean(lidar.detected),
      distance_m: Number((lidar.distance_m || 0).toFixed(2)),
      label: lidar.label || 'YOK',
      isEnemy: Boolean(lidar.isEnemy),
      ts: Number(api.time.toFixed(1))
    });
  }
  api.digitalWrite('PB1', lidar.detected ? 1 : 0);
}`,
      },
      { id: 'lidar1', type: 'tf02_pro', pos: [-4.2, 0, -2.0], rotY: 0 },
      { id: 'lora_tx', type: 'lora_sx1278', pos: [-1.8, 0, 0.2], rotY: 0, rfChannel: 1 },
      { id: 'balloon1', type: 'target_balloon', pos: [-4.2, 0, -6.5], rotY: 0, balloonColor: 'red', targetModel: 'helicopter', balloonSway: true },
      // Sağ Devre: Yer Kontrol İstasyonu (Alıcı — KABLONSUZ!)
      { id: 'psu2', type: 'smps_psu', pos: [2.8, 0, 2.2], rotY: 0, psuOn: true },
      {
        id: 'esp_rx', type: 'esp32_devkit', pos: [5.2, 0, 0.2], rotY: 0,
        code: `const pkt = api.uartRead('RX2');
if (pkt && pkt.kind === 'telemetry') {
  const norm = Math.max(0, Math.min(1, 1 - (pkt.distance_m || 15) / 15));
  api.pwmWrite('GPIO12', norm);
  api.digitalWrite('GPIO13', pkt.detected && pkt.isEnemy ? 1 : 0);
  api.oledPrint([
    'YKI LORA CH1 OK',
    'd=' + (pkt.distance_m || 0).toFixed(1) + 'm ' + (pkt.detected ? 'TEHDIT' : 'TEMIZ'),
    't=' + (pkt.ts || 0).toFixed(1) + 's',
    ''
  ]);
} else {
  api.oledPrint(['YKI LORA RX', 'SINYAL YOK...', '', '']);
}`,
      },
      { id: 'lora_rx', type: 'lora_sx1278', pos: [2.8, 0, 0.2], rotY: 0, rfChannel: 1 },
      { id: 'lcd1', type: 'lcd_1602', pos: [5.6, 0, -1.8], rotY: -0.2 },
      { id: 'bar1', type: 'led_bar_10', pos: [3.2, 0, -1.8], rotY: 0 },
    ],
    wires: [
      { fromPart: 'lipo1', fromPin: 'V+', toPart: 'buck1', toPin: 'IN+', color: '#ef4444' },
      { fromPart: 'lipo1', fromPin: 'GND', toPart: 'buck1', toPin: 'IN-', color: '#1e293b' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'stm32_tx', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'lidar1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'lora_tx', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT-', toPart: 'stm32_tx', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_tx', fromPin: 'GND', toPart: 'lidar1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_tx', fromPin: 'GND', toPart: 'lora_tx', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'lidar1', fromPin: 'TX', toPart: 'stm32_tx', toPin: 'RX', color: '#f59e0b' },
      { fromPart: 'stm32_tx', fromPin: 'TX', toPart: 'lora_tx', toPin: 'RX', color: '#a855f7' },
      // Sağ Devre kabloları (sol devreyle hiçbir kablo bağlantısı yok!)
      { fromPart: 'psu2', fromPin: '5V', toPart: 'esp_rx', toPin: '5V', color: '#f97316' },
      { fromPart: 'psu2', fromPin: '5V', toPart: 'lora_rx', toPin: '5V', color: '#f97316' },
      { fromPart: 'psu2', fromPin: '5V', toPart: 'lcd1', toPin: '5V', color: '#f97316' },
      { fromPart: 'psu2', fromPin: '5V', toPart: 'bar1', toPin: '5V', color: '#f97316' },
      { fromPart: 'psu2', fromPin: 'GND', toPart: 'esp_rx', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'esp_rx', fromPin: 'GND', toPart: 'lora_rx', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'esp_rx', fromPin: 'GND', toPart: 'lcd1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'esp_rx', fromPin: 'GND', toPart: 'bar1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'lora_rx', fromPin: 'TX', toPart: 'esp_rx', toPin: 'RX2', color: '#a855f7' },
      { fromPart: 'esp_rx', fromPin: 'SDA', toPart: 'lcd1', toPin: 'SDA', color: '#10b981' },
      { fromPart: 'esp_rx', fromPin: 'SCL', toPart: 'lcd1', toPin: 'SCL', color: '#3b82f6' },
      { fromPart: 'esp_rx', fromPin: 'GPIO12', toPart: 'bar1', toPin: 'IN', color: '#f59e0b' },
    ],
  },

  mosfet_breadboard_lab: {
    name: 'Breadboard + MOSFET + Diyot + BLDC Güç Lab',
    summary: 'Mikrodenetleyici olmadan temel elektronik güç anahtarlama sahnesi: Butona bastığında 5V sinyal direnç üzerinden MOSFET Gate ucunu sürer ve 24V BLDC motoru döndürür; 1N4007 diyot ters akımı engeller.',
    signalChain: ['24V + 1N4007 Diyot', 'BLDC Motor', 'Breadboard + Buton', 'IRLZ44N MOSFET'],
    parts: [
      { id: 'psu1', type: 'smps_psu', pos: [-4.2, 0, 2.0], rotY: 0, psuOn: true },
      { id: 'board1', type: 'breadboard', pos: [-0.2, 0, 1.8], rotY: 0 },
      { id: 'btn1', type: 'push_button', pos: [-1.4, 0, -0.5], rotY: 0, buttonPressed: false },
      { id: 'res1', type: 'resistor_220', pos: [0.2, 0, -0.5], rotY: 0, resistorOhms: 220 },
      { id: 'diode1', type: 'diode_1n4007', pos: [-2.4, 0, -1.6], rotY: 0 },
      { id: 'mos1', type: 'mosfet_switch', pos: [1.6, 0, -0.6], rotY: 0 },
      { id: 'bldc1', type: 'bldc_flywheel', pos: [2.6, 0, -2.5], rotY: 0 },
      { id: 'led1', type: 'led_indicator', pos: [0.4, 0, -2.2], rotY: 0 },
    ],
    wires: [
      { fromPart: 'psu1', fromPin: '24V', toPart: 'diode1', toPin: 'ANODE', color: '#ef4444' },
      { fromPart: 'diode1', fromPin: 'CATHODE', toPart: 'bldc1', toPin: '24V', color: '#ef4444' },
      { fromPart: 'psu1', fromPin: '5V', toPart: 'board1', toPin: 'P1', color: '#f97316' },
      { fromPart: 'psu1', fromPin: 'GND', toPart: 'board1', toPin: 'G1', color: '#1e293b' },
      { fromPart: 'board1', fromPin: 'P2', toPart: 'btn1', toPin: 'A', color: '#f97316' },
      { fromPart: 'btn1', fromPin: 'B', toPart: 'res1', toPin: 'P1', color: '#f59e0b' },
      { fromPart: 'res1', fromPin: 'P2', toPart: 'mos1', toPin: 'GATE', color: '#f59e0b' },
      { fromPart: 'res1', fromPin: 'P2', toPart: 'led1', toPin: 'ANODE', color: '#10b981' },
      { fromPart: 'board1', fromPin: 'G2', toPart: 'led1', toPin: 'CATHODE', color: '#1e293b' },
      { fromPart: 'board1', fromPin: 'G3', toPart: 'mos1', toPin: 'SOURCE', color: '#1e293b' },
      { fromPart: 'bldc1', fromPin: 'GND', toPart: 'mos1', toPin: 'DRAIN', color: '#a855f7' },
    ],
  },

  esp32_sensor_lab: {
    name: 'ESP32 Sensör & Röle Lab',
    summary: 'Ultrasonik mesafe sensörü (HC-SR04) önündeki hedef 6 metreden yakınsa ESP32 uyarı LED’ini, röleyi ve buzzer’ı tetikler. Hedefi sürükleyip yaklaştırarak alarmı test edebilirsin.',
    signalChain: ['5V Güç', 'HC-SR04', 'ESP32', 'OLED + Röle + LED + Buzzer'],
    parts: [
      { id: 'psu1', type: 'smps_psu', pos: [-3.8, 0, 2.0], rotY: 0, psuOn: true },
      { id: 'esp1', type: 'esp32_devkit', pos: [0.0, 0, 0.2], rotY: 0 },
      { id: 'sr04_1', type: 'hcsr04', pos: [0.0, 0, -2.0], rotY: 0 },
      { id: 'oled1', type: 'oled_i2c', pos: [2.8, 0, 1.4], rotY: -0.2 },
      { id: 'relay1', type: 'relay_1ch', pos: [-2.6, 0, -1.6], rotY: 0 },
      { id: 'led1', type: 'led_indicator', pos: [2.7, 0, -0.8], rotY: 0 },
      { id: 'buz1', type: 'buzzer_active', pos: [1.5, 0, -1.8], rotY: 0 },
      { id: 'balloon1', type: 'target_balloon', pos: [0.0, 0, -6.0], rotY: 0, balloonColor: 'blue', balloonSway: true },
    ],
    wires: [
      { fromPart: 'psu1', fromPin: '5V', toPart: 'esp1', toPin: '5V', color: '#ef4444' },
      { fromPart: 'psu1', fromPin: '5V', toPart: 'sr04_1', toPin: '5V', color: '#ef4444' },
      { fromPart: 'psu1', fromPin: '5V', toPart: 'relay1', toPin: '5V', color: '#ef4444' },
      { fromPart: 'psu1', fromPin: 'GND', toPart: 'esp1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'esp1', fromPin: 'GND', toPart: 'sr04_1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'esp1', fromPin: 'GND', toPart: 'relay1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'esp1', fromPin: 'GND', toPart: 'oled1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'esp1', fromPin: 'GND', toPart: 'led1', toPin: 'CATHODE', color: '#1e293b' },
      { fromPart: 'esp1', fromPin: 'GND', toPart: 'buz1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'esp1', fromPin: '3V3', toPart: 'oled1', toPin: '3V3', color: '#f97316' },
      { fromPart: 'esp1', fromPin: 'SDA', toPart: 'oled1', toPin: 'SDA', color: '#10b981' },
      { fromPart: 'esp1', fromPin: 'SCL', toPart: 'oled1', toPin: 'SCL', color: '#3b82f6' },
      { fromPart: 'sr04_1', fromPin: 'ECHO', toPart: 'esp1', toPin: 'GPIO27', color: '#f59e0b' },
      { fromPart: 'esp1', fromPin: 'GPIO12', toPart: 'led1', toPin: 'ANODE', color: '#10b981' },
      { fromPart: 'esp1', fromPin: 'GPIO13', toPart: 'relay1', toPin: 'IN', color: '#a855f7' },
      { fromPart: 'esp1', fromPin: 'GPIO14', toPart: 'buz1', toPin: 'VCC', color: '#f59e0b' },
    ],
  },

  rpi5_vision_servo: {
    name: 'Raspberry Pi 5 + Kamera + Servo',
    summary: 'Raspberry Pi 5, OV9782 kameradan gelen hedef açısını okuyarak MG996R servoyu döndürür ve OLED ekrana durum bilgisi basar.',
    signalChain: ['5V Güç', 'OV9782 Kamera', 'Raspberry Pi 5', 'Servo MG996R + OLED'],
    parts: [
      { id: 'psu1', type: 'smps_psu', pos: [-3.8, 0, 2.0], rotY: 0, psuOn: true },
      { id: 'rpi1', type: 'rpi5', pos: [0.0, 0, 0.2], rotY: 0 },
      { id: 'cam1', type: 'ov9782_cam', pos: [0.0, 0, -2.0], rotY: 0 },
      { id: 'servo1', type: 'servo_mg996r', pos: [-2.4, 0, -1.6], rotY: 0 },
      { id: 'oled1', type: 'oled_i2c', pos: [3.0, 0, 1.0], rotY: -0.25 },
      { id: 'led1', type: 'led_indicator', pos: [2.8, 0, -1.0], rotY: 0 },
      { id: 'balloon1', type: 'target_balloon', pos: [0.5, 0, -6.2], rotY: 0, balloonColor: 'red', balloonSway: true },
    ],
    wires: [
      { fromPart: 'psu1', fromPin: '5V', toPart: 'rpi1', toPin: '5V', color: '#ef4444' },
      { fromPart: 'psu1', fromPin: '5V', toPart: 'cam1', toPin: '5V', color: '#ef4444' },
      { fromPart: 'psu1', fromPin: '5V', toPart: 'servo1', toPin: '5V', color: '#ef4444' },
      { fromPart: 'psu1', fromPin: 'GND', toPart: 'rpi1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'rpi1', fromPin: 'GND', toPart: 'cam1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'rpi1', fromPin: 'GND', toPart: 'servo1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'rpi1', fromPin: 'GND', toPart: 'oled1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'rpi1', fromPin: 'GND', toPart: 'led1', toPin: 'CATHODE', color: '#1e293b' },
      { fromPart: 'rpi1', fromPin: '3V3', toPart: 'oled1', toPin: '3V3', color: '#f97316' },
      { fromPart: 'rpi1', fromPin: 'SDA', toPart: 'oled1', toPin: 'SDA', color: '#10b981' },
      { fromPart: 'rpi1', fromPin: 'SCL', toPart: 'oled1', toPin: 'SCL', color: '#3b82f6' },
      { fromPart: 'cam1', fromPin: 'TX', toPart: 'rpi1', toPin: 'RX', color: '#f59e0b' },
      { fromPart: 'rpi1', fromPin: 'GPIO18', toPart: 'servo1', toPin: 'PWM', color: '#a855f7' },
      { fromPart: 'rpi1', fromPin: 'GPIO17', toPart: 'led1', toPin: 'ANODE', color: '#10b981' },
    ],
  },

  camera_mono_digital_bs: {
    name: 'Kamera Monoküler + Dijital Boresight (LiDARsız)',
    summary: 'LiDAR kullanmadan yalnızca OV9782 kamera görüntüsündeki hedef piksel genişliğinden mesafe kestirimi yapar. Sağ alt kamera penceresindeki "◎ Dijital" tuşuna basarak görüntüyü lazer vuruş noktasına sıfırlayabilirsin.',
    signalChain: ['24V Güç', 'STM32', 'OV9782 Monoküler', 'İstifli Lazer + Dijital Boresight'],
    parts: [
      { id: 'psu1', type: 'smps_psu', pos: [-4.6, 0, 2.6], rotY: 0, psuOn: true },
      { id: 'estop1', type: 'estop_button', pos: [-2.2, 0, 2.8], rotY: 0, estopPressed: false },
      { id: 'buck1', type: 'buck_24_5', pos: [0.0, 0, 2.6], rotY: 0 },
      {
        id: 'stm32_1', type: 'stm32_f446re', pos: [0.0, 0, 0.7], rotY: 0,
        code: `// OV9782 Monoküler Mesafe + Dijital Boresight (LiDAR YOK!)
const cam = api.uartRead('RX');
if (cam && cam.kind === 'camera') {
  const pan = api.state.panAngle || 0;
  const tilt = api.state.tiltAngle || 0;
  const monoM = cam.monoDistance_m || cam.distance_m || 0;
  const isEnemy = cam.isEnemy !== false;
  if (cam.detected && isEnemy && monoM > 0.4) {
    const rawDist = Math.max(0.8, cam.monoRawDist || (monoM / 2.2));
    const r2d = 180 / Math.PI;
    const pYaw = -Math.atan2(api.state.laserOffsetX || 0, rawDist) * r2d - (api.state.laserBoresightYaw || 0);
    const pPitch = -Math.atan2(api.state.laserOffsetY || 0, rawDist) * r2d - (api.state.laserBoresightPitch || 0);
    const eY = (cam.targetAngleDeg || 0) + pYaw;
    const eP = (cam.targetPitchDeg || 0) + pPitch;
    api.turretMove('PA0', 'PA1', Math.max(-95, Math.min(95, pan + eY)), Math.max(-25, Math.min(35, tilt + eP)));
    const lock = Math.abs(eY) < 6.0 && Math.abs(eP) < 6.0 && monoM <= 16.0;
    api.digitalWrite('PB0', lock ? 1 : 0);
    api.digitalWrite('PB1', lock ? 1 : 0);
    api.oledPrint([
      'MONO KAMERA + BS',
      'd(MONO): ' + monoM.toFixed(2) + ' m',
      'w=' + (cam.bboxWidthPx || 0) + 'px P:' + pan.toFixed(1),
      lock ? 'KILIT + ATESTE!' : 'TAKIP EDILIYOR'
    ]);
  } else {
    api.digitalWrite('PB0', 0);
    api.digitalWrite('PB1', 0);
    api.turretMove('PA0', 'PA1', Math.sin(api.time * 0.5) * 40, -3);
    api.oledPrint(['MONO KAMERA', cam.detected ? 'DOST! ATES YOK' : 'HEDEF ARANIYOR', 'LiDAR: YOK', '']);
  }
} else {
  api.digitalWrite('PB0', 0);
  api.oledPrint(['MONO KAMERA', 'VERI YOK', 'OV9782 TX->RX', 'kontrol edin!']);
}`,
      },
      { id: 'oled1', type: 'oled_i2c', pos: [3.2, 0, 1.8], rotY: -0.25 },
      { id: 'led1', type: 'led_indicator', pos: [3.3, 0, 0.0], rotY: 0 },
      { id: 'turret1', type: 'pan_tilt_turret', pos: [0.0, 0, -2.0], rotY: 0, noFireMin: -6, noFireMax: 6, noSlewMin: -100, noSlewMax: 100 },
      // Kameranın TAM ÜSTÜNDE Lazer (LiDAR YOK!)
      { id: 'cam1', type: 'ov9782_cam', pos: [0.0, 1.8, -2.0], rotY: 0, mountedOn: 'turret1', mountSlot: 'center', mountTier: 0 },
      { id: 'laser1', type: 'laser_module', pos: [0.0, 2.5, -2.0], rotY: 0, mountedOn: 'turret1', mountSlot: 'center', mountTier: 1 },
      { id: 'balloon1', type: 'target_balloon', pos: [1.5, 0.35, -6.2], rotY: 0, balloonColor: 'red', targetModel: 'f16', balloonSway: true },
    ],
    wires: [
      { fromPart: 'psu1', fromPin: '24V', toPart: 'estop1', toPin: 'IN', color: '#ef4444' },
      { fromPart: 'estop1', fromPin: 'OUT', toPart: 'buck1', toPin: 'IN+', color: '#ef4444' },
      { fromPart: 'estop1', fromPin: 'OUT', toPart: 'turret1', toPin: '24V', color: '#ef4444' },
      { fromPart: 'psu1', fromPin: 'GND', toPart: 'buck1', toPin: 'IN-', color: '#1e293b' },
      { fromPart: 'psu1', fromPin: 'GND', toPart: 'turret1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'buck1', fromPin: 'OUT-', toPart: 'stm32_1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'cam1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'laser1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'oled1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'stm32_1', fromPin: 'GND', toPart: 'led1', toPin: 'CATHODE', color: '#1e293b' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'stm32_1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'cam1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'laser1', toPin: '5V', color: '#f97316' },
      { fromPart: 'stm32_1', fromPin: '3V3', toPart: 'oled1', toPin: '3V3', color: '#ec4899' },
      { fromPart: 'cam1', fromPin: 'TX', toPart: 'stm32_1', toPin: 'RX', color: '#f59e0b' },
      { fromPart: 'stm32_1', fromPin: 'SDA', toPart: 'oled1', toPin: 'SDA', color: '#10b981' },
      { fromPart: 'stm32_1', fromPin: 'SCL', toPart: 'oled1', toPin: 'SCL', color: '#3b82f6' },
      { fromPart: 'stm32_1', fromPin: 'PA0', toPart: 'turret1', toPin: 'PAN', color: '#a855f7' },
      { fromPart: 'stm32_1', fromPin: 'PA1', toPart: 'turret1', toPin: 'TILT', color: '#3b82f6' },
      { fromPart: 'stm32_1', fromPin: 'PB0', toPart: 'laser1', toPin: 'TTL', color: '#f59e0b' },
      { fromPart: 'stm32_1', fromPin: 'PB1', toPart: 'led1', toPin: 'ANODE', color: '#10b981' },
    ],
  },

  fritzing_classic_kit: {
    name: 'Fritzing Klasik Kit (Nano + L298N + DC Motor + 7-Seg)',
    summary: 'Arduino Nano, KY-023 joystick’ten okuduğu yöne göre L298N sürücü ile DC motoru ileri/geri döndürür ve hızı 7-Segment göstergede 0–9 arası gösterir. Sürgülü anahtara tıklayarak devreyi kesebilirsin.',
    signalChain: ['9V Pil → Anahtar', 'Buck 5V', 'Joystick + Arduino Nano', 'L298N + DC Motor + 7-Seg'],
    parts: [
      { id: 'bat9', type: 'battery_9v', pos: [-5.0, 0, 2.2], rotY: 0, psuOn: true, soc: 100 },
      { id: 'sw1', type: 'slide_switch', pos: [-3.4, 0, 2.2], rotY: 0, slidePos: 0 },
      { id: 'buck1', type: 'buck_24_5', pos: [-1.4, 0, 2.2], rotY: 0 },
      { id: 'nano1', type: 'arduino_nano', pos: [0.4, 0, 0.2], rotY: 0 },
      { id: 'joy1', type: 'joystick_ky023', pos: [-2.8, 0, 0.0], rotY: 0, joyX: 0.85, joyY: 0.5 },
      { id: 'l298', type: 'l298n_driver', pos: [2.8, 0, 0.4], rotY: 0 },
      { id: 'dcm1', type: 'dc_motor', pos: [4.8, 0, -0.6], rotY: 0 },
      { id: 'seg1', type: 'seven_seg', pos: [0.4, 0, -2.0], rotY: 0 },
      { id: 'dht1', type: 'dht22_sensor', pos: [-2.0, 0, -2.0], rotY: 0, tempC: 25.0, humidity: 52 },
      { id: 'solar1', type: 'solar_panel', pos: [-5.2, 0, -1.6], rotY: 0, sunLevel: 0.85 },
      { id: 'npn1', type: 'npn_2n2222', pos: [2.6, 0, -2.0], rotY: 0 },
      { id: 'led1', type: 'led_indicator', pos: [4.2, 0, -2.2], rotY: 0 },
    ],
    wires: [
      { fromPart: 'bat9', fromPin: 'V+', toPart: 'sw1', toPin: 'COM', color: '#ef4444' },
      { fromPart: 'sw1', fromPin: 'A', toPart: 'buck1', toPin: 'IN+', color: '#ef4444' },
      { fromPart: 'sw1', fromPin: 'A', toPart: 'l298', toPin: '12V', color: '#ef4444' },
      { fromPart: 'bat9', fromPin: 'GND', toPart: 'buck1', toPin: 'IN-', color: '#1e293b' },
      { fromPart: 'bat9', fromPin: 'GND', toPart: 'l298', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'buck1', fromPin: 'OUT-', toPart: 'nano1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'nano1', fromPin: 'GND', toPart: 'joy1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'nano1', fromPin: 'GND', toPart: 'seg1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'nano1', fromPin: 'GND', toPart: 'dht1', toPin: 'GND', color: '#1e293b' },
      { fromPart: 'nano1', fromPin: 'GND', toPart: 'npn1', toPin: 'E', color: '#1e293b' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'nano1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'joy1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'seg1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'dht1', toPin: '5V', color: '#f97316' },
      { fromPart: 'buck1', fromPin: 'OUT+', toPart: 'led1', toPin: 'ANODE', color: '#f97316' },
      { fromPart: 'joy1', fromPin: 'VRX', toPart: 'nano1', toPin: 'A0', color: '#f59e0b' },
      { fromPart: 'nano1', fromPin: 'D5', toPart: 'l298', toPin: 'IN1', color: '#a855f7' },
      { fromPart: 'nano1', fromPin: 'D6', toPart: 'l298', toPin: 'IN2', color: '#3b82f6' },
      { fromPart: 'nano1', fromPin: 'D5', toPart: 'npn1', toPin: 'B', color: '#10b981' },
      { fromPart: 'led1', fromPin: 'CATHODE', toPart: 'npn1', toPin: 'C', color: '#1e293b' },
      { fromPart: 'nano1', fromPin: 'D9', toPart: 'seg1', toPin: 'IN', color: '#f59e0b' },
      { fromPart: 'l298', fromPin: 'OUT1', toPart: 'dcm1', toPin: 'M+', color: '#ef4444' },
      { fromPart: 'l298', fromPin: 'OUT2', toPart: 'dcm1', toPin: 'M-', color: '#1e293b' },
    ],
  },

  empty_bench: {
    name: 'Boş Laboratuvar Masası',
    summary: 'Sıfırdan kendi devreni kurmak için temiz başlangıç masası. Sol panelden istediğin kart, sensör ve aktüatörleri sürükleyip bırak, "〰 Kablo Bağla" veya sağdaki "Pinler" sekmesinden pinleri birleştir.',
    signalChain: ['Sol Panelden Parça Ekle', 'Pinleri Bağla', 'Kodu Çalıştır'],
    parts: [
      { id: 'psu1', type: 'smps_psu', pos: [-3.8, 0, 2.0], rotY: 0, psuOn: true },
    ],
    wires: [],
  },
};
