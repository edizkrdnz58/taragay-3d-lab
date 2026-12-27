// 48 Gerçekçi 3D Donanım Bileşeni Kataloğu (v4: Modüler Dikey İstifleme + Genişletilmiş Kütüphane)

export const CATEGORIES = [
  { id: 'all', label: 'Tümü' },
  { id: 'mcu', label: 'Kartlar' },
  { id: 'sensor', label: 'Sensör' },
  { id: 'actuator', label: 'Aktüatör' },
  { id: 'power', label: 'Güç' },
  { id: 'comms', label: 'Haberleşme' },
  { id: 'passive', label: 'Pasif/Yapı' },
  { id: 'io', label: 'Ekran/Test' },
];

function rowPins(defs, xStart, xStep, y, z) {
  return defs.map((d, i) => ({
    ...d,
    localPos: [Number((xStart + i * xStep).toFixed(3)), y, z],
  }));
}

export const CATALOG = {
  // ======================= KARTLAR / MCU (4) =======================
  stm32_f446re: {
    type: 'stm32_f446re',
    name: 'STM32F446RE Nucleo-64',
    short: 'STM32',
    category: 'mcu',
    color: '#1e3a8a',
    chipColor: '#2563eb',
    current_mA: 85,
    desc: '180 MHz Cortex-M4, dahili ST-LINK, TARAGAY ana kontrolcü',
    size: [2.2, 0.22, 1.5],
    defaultCode: `// STM32F446RE — TARAGAY 2-Eksen + Paralaks Telafili + IFF Kontrol Firmware
const lidar = api.uartRead('RX');
if (lidar && lidar.kind === 'lidar') {
  const dist = lidar.distance_m;
  api.state.dist = dist;
  const pan = api.state.panAngle || 0;
  const tilt = api.state.tiltAngle || 0;
  const isEnemy = lidar.isEnemy !== undefined ? lidar.isEnemy : true;
  const rawDist = Math.max(0.8, lidar.rawDist || (dist / 2.2) || 4.5);

  if (lidar.detected && isEnemy) {
    // Paralaks telafisi: Lazer lensi ile sensor arasindaki yatay/dikey offset
    const lx = api.state.laserOffsetX || 0;
    const ly = api.state.laserOffsetY || 0;
    const rad2deg = 180 / Math.PI;
    const pYaw = -Math.atan2(lx, rawDist) * rad2deg - (api.state.laserBoresightYaw || 0);
    const pPitch = -Math.atan2(ly, rawDist) * rad2deg - (api.state.laserBoresightPitch || 0);

    const errYaw = (lidar.targetAngleDeg || 0) + pYaw;
    const errPitch = (lidar.targetPitchDeg || 0) + pPitch;

    // Hedef dunya acisi + hafif hiz ileri besleme (salinan hedefte gecikmeyi sifirlar)
    const goalPan = pan + errYaw;
    const goalTilt = tilt + errPitch;
    const dt = api.dt || 0.016;
    const prevPan = api.state.prevGoalPan ?? goalPan;
    const velPan = Math.max(-55, Math.min(55, (goalPan - prevPan) / dt));
    api.state.prevGoalPan = goalPan;
    api.state.filtVel = (api.state.filtVel || 0) * 0.78 + velPan * 0.22;

    const targetPan = Math.max(-95, Math.min(95, goalPan + api.state.filtVel * 0.04));
    const targetTilt = Math.max(-25, Math.min(35, goalTilt));
    api.turretMove('PA0', 'PA1', targetPan, targetTilt);

    const locked = Math.abs(errYaw) < 6.0 && Math.abs(errPitch) < 6.0 && dist > 0.5 && dist <= 15.5;
    api.digitalWrite('PB0', locked ? 1 : 0);
    api.digitalWrite('PB1', locked ? 1 : 0);
    api.oledPrint([
      'TARAGAY STM32 v3',
      'DUSMAN: ' + dist.toFixed(2) + ' m',
      'P:' + pan.toFixed(1) + ' T:' + tilt.toFixed(1),
      api.state.inNoFire ? 'YASAK BOLGE KILIT' : (locked ? 'KILIT + LAZER!' : 'TAKIP EDILIYOR')
    ]);
    if (api.tick % 40 === 0) {
      api.serialLog('LOCK d=' + dist.toFixed(2) + 'm eY=' + errYaw.toFixed(1) + ' eP=' + errPitch.toFixed(1));
    }
  } else {
    // Dost hedefe ates etme veya hedef aranırken tarama yap
    const sweepPan = Math.sin(api.time * 0.55) * 44;
    api.state.prevGoalPan = sweepPan;
    api.turretMove('PA0', 'PA1', sweepPan, -4);
    api.digitalWrite('PB0', 0);
    api.digitalWrite('PB1', 0);
    const friendLabel = (lidar.detected && !isEnemy) ? 'DOST! ATES YOK' : 'TARAMA...';
    api.oledPrint([
      'TARAGAY STM32 v3',
      'Mesafe: ' + (lidar.detected ? dist.toFixed(2) + ' m' : '--'),
      'P:' + pan.toFixed(1) + ' T:' + tilt.toFixed(1),
      friendLabel
    ]);
    if (api.tick % 50 === 0) {
      api.serialLog(friendLabel + ' pan=' + pan.toFixed(1));
    }
  }
} else {
  api.digitalWrite('PB0', 0);
  api.digitalWrite('PB1', 0);
  api.oledPrint(['TARAGAY STM32 v3', 'LiDAR VERISI YOK', 'Kablo/E-Stop', 'kontrol edin!']);
}`,
    pins: [
      ...rowPins([
        { id: '5V', role: 'pwr_in', label: '5V', maxV: 6.0, reqV: 3.0 },
        { id: '3V3', role: 'pwr_out', label: '3V3', outV: 3.3 },
        { id: 'GND', role: 'gnd', label: 'GND' },
        { id: 'TX', role: 'uart_tx', label: 'TX' },
        { id: 'RX', role: 'uart_rx', label: 'RX' },
        { id: 'SDA', role: 'i2c_sda', label: 'SDA' },
        { id: 'SCL', role: 'i2c_scl', label: 'SCL' },
      ], -0.84, 0.28, 0.22, 0.62),
      ...rowPins([
        { id: 'PA0', role: 'gpio', label: 'PA0 (PAN)' },
        { id: 'PA1', role: 'gpio', label: 'PA1 (TILT)' },
        { id: 'PB0', role: 'gpio', label: 'PB0 (LAZER)' },
        { id: 'PB1', role: 'gpio', label: 'PB1 (LED)' },
      ], -0.42, 0.28, 0.22, -0.62),
    ],
  },

  esp32_devkit: {
    type: 'esp32_devkit',
    name: 'ESP32 DevKit V1',
    short: 'ESP32',
    category: 'mcu',
    color: '#0f172a',
    chipColor: '#475569',
    current_mA: 160,
    desc: 'Wi-Fi / BLE çift çekirdek MCU, 3.3V lojik, hızlı IoT testleri',
    size: [1.55, 0.22, 0.92],
    defaultCode: `// ESP32 — Ultrasonik / Röle / Buzzer Kontrol
const dist = api.state.echoDist ?? 9.9;
const alert = dist < 6.0;
api.digitalWrite('GPIO12', alert ? 1 : 0);
api.digitalWrite('GPIO13', alert ? 1 : 0);
api.digitalWrite('GPIO14', alert ? 1 : 0);
api.oledPrint([
  'ESP32 SENSOR LAB',
  'Mesafe: ' + (dist < 20 ? dist.toFixed(2) + ' m' : 'YOK'),
  alert ? 'ALARM! < 6m' : 'GUVENLI ALAN',
  'WiFi: READY'
]);
if (api.tick % 50 === 0) {
  api.serialLog('ESP32 d=' + dist.toFixed(2) + 'm alert=' + alert);
}`,
    pins: [
      ...rowPins([
        { id: '5V', role: 'pwr_in', label: 'VIN/5V', maxV: 6.5, reqV: 3.3 },
        { id: '3V3', role: 'pwr_out', label: '3V3', outV: 3.3 },
        { id: 'GND', role: 'gnd', label: 'GND' },
        { id: 'TX2', role: 'uart_tx', label: 'TX2' },
        { id: 'RX2', role: 'uart_rx', label: 'RX2' },
      ], -0.56, 0.28, 0.22, 0.38),
      ...rowPins([
        { id: 'SDA', role: 'i2c_sda', label: 'SDA' },
        { id: 'SCL', role: 'i2c_scl', label: 'SCL' },
        { id: 'GPIO12', role: 'gpio', label: 'IO12' },
        { id: 'GPIO13', role: 'gpio', label: 'IO13' },
        { id: 'GPIO14', role: 'gpio', label: 'IO14' },
        { id: 'GPIO27', role: 'gpio', label: 'IO27' },
      ], -0.62, 0.25, 0.22, -0.38),
    ],
  },

  arduino_uno: {
    type: 'arduino_uno',
    name: 'Arduino Uno R3',
    short: 'UNO',
    category: 'mcu',
    color: '#0e7490',
    chipColor: '#0891b2',
    current_mA: 45,
    desc: 'ATmega328P klasik 5V eğitim ve hızlı prototip kartı',
    size: [1.9, 0.24, 1.35],
    defaultCode: `// Arduino Uno — Basit Döngü & LED / Servo
const pot = api.analogRead('A4');
const ang = -60 + (pot * 120);
api.servoWrite('D9', ang);
api.digitalWrite('D10', pot > 0.5 ? 1 : 0);
if (api.tick % 60 === 0) {
  api.serialLog('UNO pot=' + pot.toFixed(2) + ' servo=' + ang.toFixed(0));
}`,
    pins: [
      ...rowPins([
        { id: '5V', role: 'pwr_in', label: '5V', maxV: 6.0, reqV: 4.0 },
        { id: '3V3', role: 'pwr_out', label: '3V3', outV: 3.3 },
        { id: 'GND', role: 'gnd', label: 'GND' },
        { id: 'A4', role: 'i2c_sda', label: 'A4/SDA' },
        { id: 'A5', role: 'i2c_scl', label: 'A5/SCL' },
      ], -0.56, 0.28, 0.24, 0.56),
      ...rowPins([
        { id: 'TX', role: 'uart_tx', label: 'TX' },
        { id: 'RX', role: 'uart_rx', label: 'RX' },
        { id: 'D9', role: 'gpio', label: 'D9 (PWM)' },
        { id: 'D10', role: 'gpio', label: 'D10' },
        { id: 'D11', role: 'gpio', label: 'D11' },
        { id: 'D12', role: 'gpio', label: 'D12' },
      ], -0.7, 0.28, 0.24, -0.56),
    ],
  },

  rpi5: {
    type: 'rpi5',
    name: 'Raspberry Pi 5',
    short: 'RPi 5',
    category: 'mcu',
    color: '#15803d',
    chipColor: '#16a34a',
    current_mA: 1200,
    desc: 'Dört çekirdek ARM SBC, 40-pin GPIO, kamera ve edge AI düğümü',
    size: [2.15, 0.28, 1.45],
    defaultCode: `// Raspberry Pi 5 — Kamera (OV9782) + Servo Takip
const cam = api.uartRead('RX');
if (cam && cam.kind === 'camera') {
  const errDeg = cam.targetAngleDeg ?? 0;
  api.servoWrite('GPIO18', Math.max(-75, Math.min(75, errDeg)));
  api.digitalWrite('GPIO17', cam.detected ? 1 : 0);
  api.oledPrint([
    'RPi5 VISION NODE',
    cam.detected ? 'HEDEF: ' + cam.label : 'HEDEF ARANIYOR',
    'Mesafe: ' + (cam.distance_m ? cam.distance_m.toFixed(1) + 'm' : '--'),
    'Servo: ' + errDeg.toFixed(1) + ' deg'
  ]);
  if (api.tick % 45 === 0) {
    api.serialLog('CAM det=' + cam.detected + ' cls=' + cam.label + ' d=' + (cam.distance_m||0).toFixed(1));
  }
} else {
  api.oledPrint(['RPi5 VISION NODE', 'KAMERA VERISI YOK', 'OV9782 TX->RX', 'kontrol edin!']);
}`,
    pins: [
      ...rowPins([
        { id: '5V', role: 'pwr_in', label: '5V', maxV: 5.5, reqV: 4.5 },
        { id: '3V3', role: 'pwr_out', label: '3V3', outV: 3.3 },
        { id: 'GND', role: 'gnd', label: 'GND' },
        { id: 'TX', role: 'uart_tx', label: 'TXD' },
        { id: 'RX', role: 'uart_rx', label: 'RXD' },
        { id: 'SDA', role: 'i2c_sda', label: 'SDA1' },
        { id: 'SCL', role: 'i2c_scl', label: 'SCL1' },
      ], -0.84, 0.28, 0.28, 0.58),
      ...rowPins([
        { id: 'GPIO17', role: 'gpio', label: 'GPIO17' },
        { id: 'GPIO18', role: 'gpio', label: 'GPIO18 (PWM)' },
        { id: 'GPIO22', role: 'gpio', label: 'GPIO22' },
        { id: 'GPIO27', role: 'gpio', label: 'GPIO27' },
      ], -0.42, 0.28, 0.28, -0.58),
    ],
  },

  // ======================= SENSÖRLER (5) =======================
  tf02_pro: {
    type: 'tf02_pro',
    name: 'Benewake TF02-Pro LiDAR',
    short: 'LiDAR',
    category: 'sensor',
    color: '#1e293b',
    chipColor: '#0284c7',
    current_mA: 180,
    mountable: true,
    desc: '0.1–40m (100 Hz) ToF LiDAR, 3° FoV — tarete monte edilebilir',
    size: [1.15, 0.62, 0.62],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: '5V (5–12V)', maxV: 12.5, reqV: 4.5 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'TX', role: 'uart_tx', label: 'TX' },
      { id: 'RX', role: 'uart_rx', label: 'RX' },
    ], -0.36, 0.24, 0.08, 0.36),
  },

  ov9782_cam: {
    type: 'ov9782_cam',
    name: 'OV9782 Global Shutter Kamera',
    short: 'CAM',
    category: 'sensor',
    color: '#111827',
    chipColor: '#6366f1',
    current_mA: 140,
    mountable: true,
    desc: '1280x800 120 FPS — canlı YKİ PiP kamera görüntüsü üretir!',
    size: [0.85, 0.72, 0.65],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: '5V', maxV: 5.8, reqV: 4.2 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'TX', role: 'uart_tx', label: 'TX (Meta)' },
    ], -0.24, 0.24, 0.1, 0.38),
  },

  hcsr04: {
    type: 'hcsr04',
    name: 'HC-SR04 Ultrasonik Sensör',
    short: 'SR04',
    category: 'sensor',
    color: '#1d4ed8',
    chipColor: '#3b82f6',
    current_mA: 15,
    mountable: true,
    desc: 'Klasik çift kapsüllü mesafe sensörü (3D raycast)',
    size: [1.1, 0.52, 0.4],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: 'VCC 5V', maxV: 5.8, reqV: 4.3 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'TRIG', role: 'sig_in', label: 'TRIG' },
      { id: 'ECHO', role: 'sig_out', label: 'ECHO' },
    ], -0.36, 0.24, 0.08, 0.24),
  },

  mpu6050: {
    type: 'mpu6050',
    name: 'MPU6050 IMU (6 Eksen)',
    short: 'IMU',
    category: 'sensor',
    color: '#1e40af',
    chipColor: '#60a5fa',
    current_mA: 4,
    mountable: true,
    desc: 'Gerçek 3D dönme açısını (Yaw/Pitch) I2C hattından raporlar',
    size: [0.7, 0.16, 0.55],
    pins: rowPins([
      { id: '3V3', role: 'pwr_in', label: 'VCC', maxV: 5.5, reqV: 2.8 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'SDA', role: 'i2c_sda', label: 'SDA' },
      { id: 'SCL', role: 'i2c_scl', label: 'SCL' },
    ], -0.27, 0.18, 0.16, 0.24),
  },

  limit_switch: {
    type: 'limit_switch',
    name: 'Limit / Home Switch',
    short: 'SW',
    category: 'sensor',
    color: '#334155',
    chipColor: '#94a3b8',
    current_mA: 0,
    desc: 'Harekete Yasak Alan donanımsal sınırı (tıklanabilir kol)',
    size: [0.72, 0.34, 0.42],
    pins: rowPins([
      { id: 'COM', role: 'switch', label: 'COM' },
      { id: 'NO', role: 'switch', label: 'NO' },
      { id: 'NC', role: 'switch', label: 'NC' },
    ], -0.22, 0.22, 0.16, 0.22),
  },

  // ======================= AKTÜATÖRLER (6) =======================
  pan_tilt_turret: {
    type: 'pan_tilt_turret',
    name: '2 Eksen Pan-Tilt Taret Kulesi',
    short: 'TARET',
    category: 'actuator',
    color: '#1f2937',
    chipColor: '#0ea5e9',
    current_mA: 1800,
    desc: '5-yuvalı üst üste istiflenebilir ray + çift yasak bölge kilidi',
    size: [2.5, 2.1, 1.8],
    pins: [
      ...rowPins([
        { id: '24V', role: 'pwr_in', label: 'VM (12–30V)', maxV: 32, reqV: 10 },
        { id: 'GND', role: 'gnd', label: 'GND' },
        { id: 'EN', role: 'sig_in', label: 'EN' },
      ], -0.42, 0.42, 0.2, 0.88),
      ...rowPins([
        { id: 'PAN', role: 'sig_in', label: 'PAN' },
        { id: 'TILT', role: 'sig_in', label: 'TILT' },
        { id: 'ALM', role: 'sig_out', label: 'ALM' },
      ], -0.42, 0.42, 0.2, -0.88),
    ],
  },

  nema17_closed: {
    type: 'nema17_closed',
    name: 'NEMA 17 Kapalı Çevrim Step',
    short: 'NEMA17',
    category: 'actuator',
    color: '#18181b',
    chipColor: '#0ea5e9',
    current_mA: 1200,
    desc: 'Entegre enkoderli step + dönen kol göstergesi (24V + STEP/DIR)',
    size: [1.1, 1.05, 1.1],
    pins: [
      ...rowPins([
        { id: '24V', role: 'pwr_in', label: 'VM (12–30V)', maxV: 32, reqV: 10 },
        { id: 'GND', role: 'gnd', label: 'GND' },
        { id: 'EN', role: 'sig_in', label: 'EN' },
      ], -0.32, 0.32, 0.18, 0.58),
      ...rowPins([
        { id: 'STEP', role: 'sig_in', label: 'STEP' },
        { id: 'DIR', role: 'sig_in', label: 'DIR' },
        { id: 'ALM', role: 'sig_out', label: 'ALM' },
      ], -0.32, 0.32, 0.18, -0.58),
    ],
  },

  tmc2209: {
    type: 'tmc2209',
    name: 'TMC2209 Step Sürücü',
    short: 'TMC',
    category: 'actuator',
    color: '#312e81',
    chipColor: '#6366f1',
    current_mA: 35,
    desc: 'Sessiz StealthChop step sürücü modülü (soğutuculu)',
    size: [0.85, 0.36, 0.68],
    pins: [
      ...rowPins([
        { id: 'VM', role: 'pwr_in', label: 'VM', maxV: 29, reqV: 6 },
        { id: 'VDD', role: 'pwr_in', label: 'VDD (3.3–5V)', maxV: 5.8, reqV: 2.8 },
        { id: 'GND', role: 'gnd', label: 'GND' },
      ], -0.26, 0.26, 0.16, 0.34),
      ...rowPins([
        { id: 'STEP', role: 'sig_in', label: 'STEP' },
        { id: 'DIR', role: 'sig_in', label: 'DIR' },
        { id: 'OUT', role: 'sig_out', label: 'OUT' },
      ], -0.26, 0.26, 0.16, -0.34),
    ],
  },

  servo_mg996r: {
    type: 'servo_mg996r',
    name: 'MG996R Metal Dişli Servo',
    short: 'SERVO',
    category: 'actuator',
    color: '#27272a',
    chipColor: '#eab308',
    current_mA: 450,
    desc: 'PWM kontrollü yüksek torklu RC servo (gerçekten dönen 3D kol)',
    size: [1.05, 0.72, 0.56],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: '5V', maxV: 7.2, reqV: 4.2 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'PWM', role: 'sig_in', label: 'PWM' },
    ], -0.24, 0.24, 0.18, 0.32),
  },

  bldc_flywheel: {
    type: 'bldc_flywheel',
    name: 'BLDC Flywheel Atıcı Motor',
    short: 'BLDC',
    category: 'actuator',
    color: '#3f3f46',
    chipColor: '#f97316',
    current_mA: 2200,
    desc: 'Kinetik mühimmat fırlatma çarkı (PWM hız kontrolü)',
    size: [0.95, 0.72, 0.95],
    pins: rowPins([
      { id: '24V', role: 'pwr_in', label: 'V+ (12–24V)', maxV: 28, reqV: 8 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'PWM', role: 'sig_in', label: 'ESC PWM' },
    ], -0.26, 0.26, 0.12, 0.5),
  },

  laser_module: {
    type: 'laser_module',
    name: 'Lazer Modülü (TTL)',
    short: 'LAZER',
    category: 'actuator',
    color: '#18181b',
    chipColor: '#ef4444',
    current_mA: 450,
    mountable: true,
    desc: 'TTL tetiklemeli lazer — tarete monte edilebilir, balon patlatır!',
    size: [0.95, 0.52, 0.48],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: '5V', maxV: 6.0, reqV: 4.0 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'TTL', role: 'sig_in', label: 'TTL' },
    ], -0.24, 0.24, 0.12, 0.28),
  },

  // ======================= GÜÇ & GÜVENLİK (5) =======================
  smps_psu: {
    type: 'smps_psu',
    name: 'SMPS Güç Kaynağı (24V / 5V)',
    short: 'PSU',
    category: 'power',
    color: '#475569',
    chipColor: '#f59e0b',
    current_mA: 0,
    desc: '220VAC → 24V & 5V, 10A korumalı endüstriyel güç kaynağı',
    size: [1.85, 0.78, 1.15],
    pins: rowPins([
      { id: '24V', role: 'pwr_out', label: '24V+', outV: 24.0 },
      { id: '5V', role: 'pwr_out', label: '5V+', outV: 5.0 },
      { id: 'GND', role: 'gnd_src', label: 'GND' },
    ], -0.45, 0.45, 0.24, 0.62),
  },

  buck_24_5: {
    type: 'buck_24_5',
    name: 'DC-DC Buck (24V → 5V)',
    short: 'BUCK',
    category: 'power',
    color: '#065f46',
    chipColor: '#10b981',
    current_mA: 25,
    desc: '7–36V girişi regüle 5.0V çıkışa düşürür (LM2596 / MP1584)',
    size: [1.05, 0.34, 0.72],
    pins: [
      ...rowPins([
        { id: 'IN+', role: 'buck_in', label: 'IN+' },
        { id: 'IN-', role: 'gnd', label: 'IN-' },
      ], -0.22, 0.44, 0.2, 0.36),
      ...rowPins([
        { id: 'OUT+', role: 'buck_out', label: 'OUT+ (5V)' },
        { id: 'OUT-', role: 'gnd_pass', label: 'OUT-' },
      ], -0.22, 0.44, 0.2, -0.36),
    ],
  },

  estop_button: {
    type: 'estop_button',
    name: 'Fiziksel E-Stop (Acil Durdur)',
    short: 'ESTOP',
    category: 'power',
    color: '#b91c1c',
    chipColor: '#ef4444',
    current_mA: 0,
    desc: 'NC kontaklı mantar buton — tıkla bas/çevir, gücü donanımsal kes!',
    size: [0.95, 0.92, 0.95],
    pins: rowPins([
      { id: 'IN', role: 'switch', label: 'NC-IN' },
      { id: 'OUT', role: 'switch', label: 'NC-OUT' },
      { id: 'AUX', role: 'sig_out', label: 'AUX' },
    ], -0.28, 0.28, 0.18, 0.5),
  },

  relay_1ch: {
    type: 'relay_1ch',
    name: '1 Kanal Röle Modülü (5V)',
    short: 'RÖLE',
    category: 'power',
    color: '#1d4ed8',
    chipColor: '#38bdf8',
    current_mA: 70,
    desc: 'Sinyalle NO/NC kontağını değiştiren izole güç rölesi',
    size: [1.15, 0.54, 0.8],
    pins: [
      ...rowPins([
        { id: '5V', role: 'pwr_in', label: 'VCC', maxV: 6.0, reqV: 4.0 },
        { id: 'GND', role: 'gnd', label: 'GND' },
        { id: 'IN', role: 'sig_in', label: 'IN' },
      ], -0.3, 0.3, 0.16, 0.42),
      ...rowPins([
        { id: 'COM', role: 'switch', label: 'COM' },
        { id: 'NO', role: 'switch', label: 'NO' },
        { id: 'NC', role: 'switch', label: 'NC' },
      ], -0.3, 0.3, 0.16, -0.42),
    ],
  },

  mosfet_switch: {
    type: 'mosfet_switch',
    name: 'N-Kanal MOSFET Güç Anahtarı',
    short: 'MOSFET',
    category: 'power',
    color: '#1e293b',
    chipColor: '#14b8a6',
    current_mA: 5,
    desc: 'GATE > 1.8V iken DRAIN↔SOURCE hattını iletime geçirir (IRLZ44N)',
    size: [0.9, 0.5, 0.66],
    pins: rowPins([
      { id: 'GATE', role: 'sig_in', label: 'GATE' },
      { id: 'DRAIN', role: 'switch', label: 'DRAIN' },
      { id: 'SOURCE', role: 'switch', label: 'SOURCE' },
    ], -0.26, 0.26, 0.16, 0.34),
  },

  // ======================= PASİF ELEMANLAR (4) =======================
  breadboard: {
    type: 'breadboard',
    name: 'Breadboard (400-Pin Dağıtım)',
    short: 'BOARD',
    category: 'passive',
    color: '#e2e8f0',
    chipColor: '#64748b',
    current_mA: 0,
    desc: 'P1–P3 ortak +, G1–G3 ortak GND, A1–A3 ve B1–B3 sinyal rayları',
    size: [2.4, 0.18, 1.35],
    pins: [
      ...rowPins([
        { id: 'P1', role: 'passive', label: '+ Ray 1' },
        { id: 'P2', role: 'passive', label: '+ Ray 2' },
        { id: 'P3', role: 'passive', label: '+ Ray 3' },
        { id: 'G1', role: 'passive', label: '- Ray 1' },
        { id: 'G2', role: 'passive', label: '- Ray 2' },
        { id: 'G3', role: 'passive', label: '- Ray 3' },
      ], -0.9, 0.36, 0.18, 0.52),
      ...rowPins([
        { id: 'A1', role: 'passive', label: 'A1' },
        { id: 'A2', role: 'passive', label: 'A2' },
        { id: 'A3', role: 'passive', label: 'A3' },
        { id: 'B1', role: 'passive', label: 'B1' },
        { id: 'B2', role: 'passive', label: 'B2' },
        { id: 'B3', role: 'passive', label: 'B3' },
      ], -0.9, 0.36, 0.18, -0.45),
    ],
  },

  resistor_220: {
    type: 'resistor_220',
    name: 'Direnç (220Ω / 1kΩ / 10kΩ)',
    short: 'RES',
    category: 'passive',
    color: '#d6bc8b',
    chipColor: '#ca8a04',
    current_mA: 0,
    desc: 'Akım sınırlama ve pull-up/down için seçilebilir değerli direnç',
    size: [0.88, 0.22, 0.3],
    pins: rowPins([
      { id: 'P1', role: 'passive', label: 'P1' },
      { id: 'P2', role: 'passive', label: 'P2' },
    ], -0.34, 0.68, 0.14, 0),
  },

  push_button: {
    type: 'push_button',
    name: 'Taktil Buton (NO Anahtar)',
    short: 'BTN',
    category: 'passive',
    color: '#334155',
    chipColor: '#38bdf8',
    current_mA: 0,
    desc: 'Tıklanabilir 3D test butonu — basınca A↔B kapanır',
    size: [0.64, 0.36, 0.64],
    pins: rowPins([
      { id: 'A', role: 'switch', label: 'A' },
      { id: 'B', role: 'switch', label: 'B' },
    ], -0.2, 0.4, 0.14, 0.32),
  },

  diode_1n4007: {
    type: 'diode_1n4007',
    name: '1N4007 Diyot (Tek Yönlü)',
    short: 'DİYOT',
    category: 'passive',
    color: '#18181b',
    chipColor: '#94a3b8',
    current_mA: 0,
    desc: 'ANODE → CATHODE geçirir (~0.7V düşüm), ters yönü bloklar!',
    size: [0.86, 0.24, 0.3],
    pins: rowPins([
      { id: 'ANODE', role: 'diode_a', label: 'A (+)' },
      { id: 'CATHODE', role: 'diode_k', label: 'K (-)' },
    ], -0.34, 0.68, 0.14, 0),
  },

  // ======================= EKRAN & TEST (5) =======================
  oled_i2c: {
    type: 'oled_i2c',
    name: 'OLED 0.96" I2C Ekran',
    short: 'OLED',
    category: 'io',
    color: '#0f172a',
    chipColor: '#38bdf8',
    current_mA: 25,
    mountable: true,
    desc: '128x64 canlı 3D CanvasTexture ekran — tarete de takılabilir',
    size: [1.22, 0.2, 0.95],
    pins: rowPins([
      { id: '3V3', role: 'pwr_in', label: 'VCC', maxV: 5.5, reqV: 2.8 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'SDA', role: 'i2c_sda', label: 'SDA' },
      { id: 'SCL', role: 'i2c_scl', label: 'SCL' },
    ], -0.36, 0.24, 0.18, 0.48),
  },

  led_indicator: {
    type: 'led_indicator',
    name: 'Durum LED Modülü',
    short: 'LED',
    category: 'io',
    color: '#1e293b',
    chipColor: '#22c55e',
    current_mA: 20,
    mountable: true,
    desc: 'Canlı parlayan 3D kubbe LED (anot/katot polarite kontrollü)',
    size: [0.55, 0.42, 0.55],
    pins: rowPins([
      { id: 'ANODE', role: 'sig_in', label: '+' },
      { id: 'CATHODE', role: 'gnd', label: '-' },
    ], -0.15, 0.3, 0.12, 0.28),
  },

  buzzer_active: {
    type: 'buzzer_active',
    name: 'Aktif Buzzer Modülü',
    short: 'BUZ',
    category: 'io',
    color: '#09090b',
    chipColor: '#f59e0b',
    current_mA: 30,
    mountable: true,
    desc: 'Gerçek Web Audio sesli uyarı modülü (üst menüden sesi aç)',
    size: [0.62, 0.45, 0.62],
    pins: rowPins([
      { id: 'VCC', role: 'sig_in', label: '+' },
      { id: 'GND', role: 'gnd', label: '-' },
    ], -0.16, 0.32, 0.12, 0.32),
  },

  potentiometer: {
    type: 'potentiometer',
    name: 'Potansiyometre (Analog)',
    short: 'POT',
    category: 'io',
    color: '#0f766e',
    chipColor: '#14b8a6',
    current_mA: 2,
    desc: '0–100% ayarlanabilir analog gerilim bölücü (slider ile çevir)',
    size: [0.76, 0.56, 0.72],
    pins: rowPins([
      { id: 'VCC', role: 'pwr_in', label: 'VCC', maxV: 6.0, reqV: 2.5 },
      { id: 'OUT', role: 'sig_out', label: 'OUT' },
      { id: 'GND', role: 'gnd', label: 'GND' },
    ], -0.22, 0.22, 0.14, 0.36),
  },

  target_balloon: {
    type: 'target_balloon',
    name: 'Hedef Balon / Hava Maketi',
    short: 'HEDEF',
    category: 'io',
    color: '#dc2626',
    chipColor: '#ef4444',
    current_mA: 0,
    desc: 'Şartname uyumlu kırmızı (düşman) / mavi (dost) F-16, Helikopter, İHA veya balon',
    size: [0.9, 2.25, 0.9],
    pins: [],
  },

  // ======================= v4 YENİ KARTLAR (3) =======================
  jetson_orin_nano: {
    type: 'jetson_orin_nano',
    name: 'NVIDIA Jetson Orin Nano',
    short: 'ORIN',
    category: 'mcu',
    color: '#14532d',
    chipColor: '#84cc16',
    current_mA: 1500,
    desc: '40 TOPS Edge AI süperbilgisayar — YOLO/IFF görüntü işleme düğümü',
    size: [2.25, 0.56, 1.55],
    defaultCode: `// Jetson Orin Nano — Edge AI Kamera + IFF + Taret Kontrol
const cam = api.uartRead('RX');
if (cam && (cam.kind === 'camera' || cam.kind === 'lidar' || cam.kind === 'thermal')) {
  const isEnemy = cam.isEnemy !== false;
  const dist = cam.distance_m || 0;
  if (cam.detected && isEnemy) {
    const rawDist = Math.max(0.8, cam.rawDist || 4.5);
    const r2d = 180 / Math.PI;
    const eY = (cam.targetAngleDeg || 0) - Math.atan2(api.state.laserOffsetX || 0, rawDist) * r2d - (api.state.laserBoresightYaw || 0);
    const eP = (cam.targetPitchDeg || 0) - Math.atan2(api.state.laserOffsetY || 0, rawDist) * r2d - (api.state.laserBoresightPitch || 0);
    api.turretMove('PA0', 'PA1', (api.state.panAngle || 0) + eY, (api.state.tiltAngle || 0) + eP);
    const lock = Math.abs(eY) < 6 && Math.abs(eP) < 6;
    api.digitalWrite('PB0', lock ? 1 : 0);
    api.oledPrint(['JETSON ORIN AI', 'IFF: ' + (cam.label || 'DUSMAN'), 'd=' + dist.toFixed(1) + 'm', lock ? 'KILIT!' : 'IZLENIYOR']);
  } else {
    api.digitalWrite('PB0', 0);
    api.oledPrint(['JETSON ORIN AI', 'YOLOv8 AKTIF', 'HEDEF: ' + (cam.detected ? 'DOST' : 'YOK'), 'FPS: 120']);
  }
}`,
    pins: [
      ...rowPins([
        { id: '5V', role: 'pwr_in', label: '5V IN', maxV: 5.8, reqV: 4.5 },
        { id: '3V3', role: 'pwr_out', label: '3V3', outV: 3.3 },
        { id: 'GND', role: 'gnd', label: 'GND' },
        { id: 'TX', role: 'uart_tx', label: 'TX' },
        { id: 'RX', role: 'uart_rx', label: 'RX' },
        { id: 'SDA', role: 'i2c_sda', label: 'SDA' },
        { id: 'SCL', role: 'i2c_scl', label: 'SCL' },
      ], -0.84, 0.28, 0.56, 0.64),
      ...rowPins([
        { id: 'PA0', role: 'gpio', label: 'PAN' },
        { id: 'PA1', role: 'gpio', label: 'TILT' },
        { id: 'PB0', role: 'gpio', label: 'FIRE' },
        { id: 'PB1', role: 'gpio', label: 'LED' },
      ], -0.42, 0.28, 0.56, -0.64),
    ],
  },

  rp2040_pico: {
    type: 'rp2040_pico',
    name: 'Raspberry Pi Pico (RP2040)',
    short: 'PICO',
    category: 'mcu',
    color: '#065f46',
    chipColor: '#10b981',
    current_mA: 35,
    desc: 'Çift çekirdek ARM Cortex-M0+, PIO state-machine, ultra hafif',
    size: [1.45, 0.18, 0.68],
    defaultCode: `// RP2040 Pico — Hızlı I/O & LED Bar
const d = api.state.echoDist ?? 15;
const norm = Math.max(0, Math.min(1, 1 - d / 15));
api.pwmWrite('GP15', norm);
api.digitalWrite('GP14', d < 5 ? 1 : 0);`,
    pins: [
      ...rowPins([
        { id: '5V', role: 'pwr_in', label: 'VSYS', maxV: 5.8, reqV: 3.0 },
        { id: '3V3', role: 'pwr_out', label: '3V3', outV: 3.3 },
        { id: 'GND', role: 'gnd', label: 'GND' },
        { id: 'TX', role: 'uart_tx', label: 'TX' },
        { id: 'RX', role: 'uart_rx', label: 'RX' },
      ], -0.52, 0.26, 0.18, 0.28),
      ...rowPins([
        { id: 'SDA', role: 'i2c_sda', label: 'SDA' },
        { id: 'SCL', role: 'i2c_scl', label: 'SCL' },
        { id: 'GP14', role: 'gpio', label: 'GP14' },
        { id: 'GP15', role: 'gpio', label: 'GP15' },
      ], -0.39, 0.26, 0.18, -0.28),
    ],
  },

  teensy_41: {
    type: 'teensy_41',
    name: 'Teensy 4.1 (600 MHz)',
    short: 'TNSY',
    category: 'mcu',
    color: '#064e3b',
    chipColor: '#22c55e',
    current_mA: 100,
    desc: '600 MHz Cortex-M7 yüksek hızlı gerçek zamanlı kontrolcü',
    size: [1.75, 0.2, 0.72],
    defaultCode: `// Teensy 4.1 — Yüksek Hızlı Taret Kontrol
const lidar = api.uartRead('RX');
if (lidar && lidar.detected && (lidar.isEnemy !== false)) {
  const rd = Math.max(0.8, lidar.rawDist || 4.5);
  const r2d = 180 / Math.PI;
  const eY = (lidar.targetAngleDeg || 0) - Math.atan2(api.state.laserOffsetX || 0, rd) * r2d - (api.state.laserBoresightYaw || 0);
  const eP = (lidar.targetPitchDeg || 0) - Math.atan2(api.state.laserOffsetY || 0, rd) * r2d - (api.state.laserBoresightPitch || 0);
  api.turretMove('PA0', 'PA1', (api.state.panAngle || 0) + eY, (api.state.tiltAngle || 0) + eP);
  api.digitalWrite('PB0', Math.abs(eY) < 5 && Math.abs(eP) < 5 ? 1 : 0);
}`,
    pins: [
      ...rowPins([
        { id: '5V', role: 'pwr_in', label: 'VIN 5V', maxV: 5.8, reqV: 3.6 },
        { id: '3V3', role: 'pwr_out', label: '3V3', outV: 3.3 },
        { id: 'GND', role: 'gnd', label: 'GND' },
        { id: 'TX', role: 'uart_tx', label: 'TX1' },
        { id: 'RX', role: 'uart_rx', label: 'RX1' },
        { id: 'SDA', role: 'i2c_sda', label: 'SDA' },
        { id: 'SCL', role: 'i2c_scl', label: 'SCL' },
      ], -0.75, 0.25, 0.2, 0.30),
      ...rowPins([
        { id: 'PA0', role: 'gpio', label: 'PA0' },
        { id: 'PA1', role: 'gpio', label: 'PA1' },
        { id: 'PB0', role: 'gpio', label: 'PB0' },
        { id: 'PB1', role: 'gpio', label: 'PB1' },
      ], -0.39, 0.26, 0.2, -0.30),
    ],
  },

  // ======================= v4 YENİ SENSÖRLER (4) =======================
  thermal_mlx90640: {
    type: 'thermal_mlx90640',
    name: 'MLX90640 Termal IR Kamera',
    short: 'TERMAL',
    category: 'sensor',
    color: '#7c2d12',
    chipColor: '#f97316',
    current_mA: 25,
    mountable: true,
    desc: '32x24 kızılötesi ısı haritası sensörü — gece/sis hedef tespiti',
    size: [0.8, 0.56, 0.58],
    pins: rowPins([
      { id: '3V3', role: 'pwr_in', label: 'VCC', maxV: 5.5, reqV: 2.8 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'TX', role: 'uart_tx', label: 'TX' },
      { id: 'SDA', role: 'i2c_sda', label: 'SDA' },
    ], -0.27, 0.18, 0.08, 0.32),
  },

  gps_neo_m8n: {
    type: 'gps_neo_m8n',
    name: 'NEO-M8N GPS + Pusula',
    short: 'GPS',
    category: 'sensor',
    color: '#1e293b',
    chipColor: '#38bdf8',
    current_mA: 45,
    mountable: true,
    desc: 'GNSS konum, irtifa ve zaman senkronu (UART TX paketi)',
    size: [0.78, 0.24, 0.78],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: 'VCC', maxV: 5.8, reqV: 3.0 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'TX', role: 'uart_tx', label: 'TX' },
    ], -0.22, 0.22, 0.12, 0.42),
  },

  ina219_sensor: {
    type: 'ina219_sensor',
    name: 'INA219 Akım / Voltaj Sensörü',
    short: 'INA219',
    category: 'sensor',
    color: '#0f172a',
    chipColor: '#06b6d4',
    current_mA: 3,
    desc: 'I2C üzerinden canlı bara voltajı, akım ve güç ölçümü yapar',
    size: [0.76, 0.2, 0.62],
    pins: [
      ...rowPins([
        { id: '5V', role: 'pwr_in', label: 'VCC', maxV: 5.8, reqV: 2.8 },
        { id: 'GND', role: 'gnd', label: 'GND' },
        { id: 'SDA', role: 'i2c_sda', label: 'SDA' },
        { id: 'SCL', role: 'i2c_scl', label: 'SCL' },
      ], -0.27, 0.18, 0.16, 0.28),
      ...rowPins([
        { id: 'VIN+', role: 'passive', label: 'VIN+' },
      ], 0, 0, 0.16, -0.28),
    ],
  },

  rotary_encoder: {
    type: 'rotary_encoder',
    name: 'AS5600 Manyetik Enkoder',
    short: 'ENC',
    category: 'sensor',
    color: '#1e3a8a',
    chipColor: '#60a5fa',
    current_mA: 7,
    mountable: true,
    desc: '12-bit temassız mutlak açı sensörü (taret pan açısını raporlar)',
    size: [0.62, 0.2, 0.62],
    pins: rowPins([
      { id: '3V3', role: 'pwr_in', label: 'VCC', maxV: 5.8, reqV: 2.8 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'OUT', role: 'sig_out', label: 'OUT' },
    ], -0.2, 0.2, 0.14, 0.28),
  },

  // ======================= v4 YENİ AKTÜATÖRLER (3) =======================
  ballistic_launcher: {
    type: 'ballistic_launcher',
    name: 'Balistik Mühimmat Atıcı',
    short: 'ATICI',
    category: 'actuator',
    color: '#27272a',
    chipColor: '#f59e0b',
    current_mA: 900,
    mountable: true,
    desc: 'Gerçek yerçekimli parabolik mermi atar — balona çarpınca patlatır!',
    size: [0.92, 0.54, 0.85],
    pins: rowPins([
      { id: '24V', role: 'pwr_in', label: 'V+ (12-24V)', maxV: 30, reqV: 5 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'TTL', role: 'sig_in', label: 'FIRE' },
    ], -0.24, 0.24, 0.16, 0.42),
  },

  cooling_fan: {
    type: 'cooling_fan',
    name: '5V / 12V Soğutma Fanı',
    short: 'FAN',
    category: 'actuator',
    color: '#0f172a',
    chipColor: '#38bdf8',
    current_mA: 150,
    mountable: true,
    desc: 'Dönen 5 kanatlı soğutma fanı (PWM hız kontrollü)',
    size: [0.76, 0.28, 0.76],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: 'VCC', maxV: 14, reqV: 3.5 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'PWM', role: 'sig_in', label: 'PWM' },
    ], -0.22, 0.22, 0.14, 0.40),
  },

  rgb_neopixel: {
    type: 'rgb_neopixel',
    name: 'RGB Durum LED Modülü',
    short: 'RGB',
    category: 'actuator',
    color: '#1e1b4b',
    chipColor: '#c084fc',
    current_mA: 60,
    mountable: true,
    desc: 'R/G/B girişleriyle IFF renk uyarısı veren parlak LED',
    size: [0.64, 0.36, 0.64],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: 'VCC', maxV: 5.8, reqV: 3.0 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'R', role: 'sig_in', label: 'R' },
      { id: 'G', role: 'sig_in', label: 'G' },
      { id: 'B', role: 'sig_in', label: 'B' },
    ], -0.28, 0.14, 0.14, 0.34),
  },

  // ======================= v4 YENİ GÜÇ (3) =======================
  lipo_6s: {
    type: 'lipo_6s',
    name: '6S LiPo Batarya (22.2V 5Ah)',
    short: 'LiPo',
    category: 'power',
    color: '#1e3a8a',
    chipColor: '#eab308',
    current_mA: 0,
    desc: 'Taşınabilir 6S batarya — canlı şarj/deşarj (SoC) göstergeli',
    size: [1.9, 0.72, 1.0],
    pins: rowPins([
      { id: 'V+', role: 'pwr_out', label: 'V+ (22.2V)', outV: 22.2 },
      { id: 'GND', role: 'gnd_src', label: 'GND' },
    ], -0.28, 0.56, 0.24, 0.54),
  },

  fuse_10a: {
    type: 'fuse_10a',
    name: 'Otomatik Sigorta (5/10/15A)',
    short: 'FUSE',
    category: 'power',
    color: '#3f3f46',
    chipColor: '#f87171',
    current_mA: 0,
    desc: 'Akım limiti aşılınca hattı keser — tıkla resetle!',
    size: [0.82, 0.34, 0.52],
    pins: rowPins([
      { id: 'IN', role: 'switch', label: 'IN' },
      { id: 'OUT', role: 'switch', label: 'OUT' },
    ], -0.28, 0.56, 0.16, 0.28),
  },

  logic_shifter: {
    type: 'logic_shifter',
    name: 'Lojik Seviye Dönüştürücü',
    short: '3V↔5V',
    category: 'power',
    color: '#1d4ed8',
    chipColor: '#60a5fa',
    current_mA: 2,
    desc: '3.3V ↔ 5V çift yönlü 2 kanallı sinyal köprüsü',
    size: [0.88, 0.16, 0.58],
    pins: [
      ...rowPins([
        { id: 'LV', role: 'pwr_in', label: 'LV (3.3V)', maxV: 4.5, reqV: 1.8 },
        { id: 'LV1', role: 'passive', label: 'LV1' },
        { id: 'LV2', role: 'passive', label: 'LV2' },
        { id: 'GND1', role: 'gnd', label: 'GND' },
      ], -0.3, 0.2, 0.16, 0.26),
      ...rowPins([
        { id: 'HV', role: 'pwr_in', label: 'HV (5V)', maxV: 6.5, reqV: 2.8 },
        { id: 'HV1', role: 'passive', label: 'HV1' },
        { id: 'HV2', role: 'passive', label: 'HV2' },
        { id: 'GND2', role: 'gnd_pass', label: 'GND' },
      ], -0.3, 0.2, 0.16, -0.26),
    ],
  },

  // ======================= v4 HABERLEŞME (2) =======================
  lora_sx1278: {
    type: 'lora_sx1278',
    name: 'LoRa SX1278 RF Modülü',
    short: 'LoRa',
    category: 'comms',
    color: '#0f172a',
    chipColor: '#8b5cf6',
    current_mA: 45,
    mountable: true,
    desc: 'Kablosuz UART köprüsü! Aynı kanaldaki iki LoRa kablosuz konuşur',
    size: [0.95, 0.34, 0.68],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: 'VCC', maxV: 5.8, reqV: 3.0 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'TX', role: 'uart_tx', label: 'TX' },
      { id: 'RX', role: 'uart_rx', label: 'RX' },
    ], -0.3, 0.2, 0.16, 0.36),
  },

  can_mcp2515: {
    type: 'can_mcp2515',
    name: 'MCP2515 CAN Bus Modülü',
    short: 'CAN',
    category: 'comms',
    color: '#1e3a8a',
    chipColor: '#0ea5e9',
    current_mA: 30,
    desc: 'Endüstriyel diferansiyel CANH/CANL veri yolu köprüsü',
    size: [1.05, 0.26, 0.65],
    pins: [
      ...rowPins([
        { id: '5V', role: 'pwr_in', label: 'VCC', maxV: 5.8, reqV: 4.0 },
        { id: 'GND', role: 'gnd', label: 'GND' },
        { id: 'TX', role: 'uart_tx', label: 'TX' },
        { id: 'RX', role: 'uart_rx', label: 'RX' },
      ], -0.33, 0.22, 0.16, 0.32),
      ...rowPins([
        { id: 'CANH', role: 'passive', label: 'CANH' },
        { id: 'CANL', role: 'passive', label: 'CANL' },
      ], -0.22, 0.44, 0.16, -0.32),
    ],
  },

  // ======================= v4 EKRAN / TEST & PASİF / YAPI (4) =======================
  lcd_1602: {
    type: 'lcd_1602',
    name: 'LCD 16x2 I2C Karakter Ekran',
    short: 'LCD',
    category: 'io',
    color: '#14532d',
    chipColor: '#84cc16',
    current_mA: 35,
    desc: 'Arkadan aydınlatmalı yeşil canlı 16x2 karakter ekran',
    size: [2.05, 0.32, 0.92],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: 'VCC', maxV: 5.8, reqV: 4.0 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'SDA', role: 'i2c_sda', label: 'SDA' },
      { id: 'SCL', role: 'i2c_scl', label: 'SCL' },
    ], -0.36, 0.24, 0.2, 0.46),
  },

  led_bar_10: {
    type: 'led_bar_10',
    name: '10-Segment LED Bar Gösterge',
    short: 'BAR',
    category: 'io',
    color: '#111827',
    chipColor: '#22c55e',
    current_mA: 45,
    desc: 'Voltaj veya PWM sinyaline göre 0–10 arası yanan çubuk gösterge',
    size: [1.35, 0.26, 0.52],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: 'VCC', maxV: 5.8, reqV: 3.0 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'IN', role: 'sig_in', label: 'SIG' },
    ], -0.26, 0.26, 0.16, 0.28),
  },

  capacitor_1000u: {
    type: 'capacitor_1000u',
    name: 'Elektrolitik Kondansatör (1000µF)',
    short: 'CAP',
    category: 'passive',
    color: '#1e3a8a',
    chipColor: '#3b82f6',
    current_mA: 0,
    desc: 'Motor ani akım darbelerini sönümleyen güç filtre kondansatörü',
    size: [0.56, 0.68, 0.56],
    pins: rowPins([
      { id: '+', role: 'passive', label: '+' },
      { id: '-', role: 'passive', label: '-' },
    ], -0.16, 0.32, 0.14, 0.30),
  },

  rail_mount_plate: {
    type: 'rail_mount_plate',
    name: 'Alüminyum Montaj Plakası (Base)',
    short: 'PLAKA',
    category: 'passive',
    color: '#475569',
    chipColor: '#94a3b8',
    current_mA: 0,
    desc: 'Kartları üstüne yerleştirebileceğin yapısal alüminyum taşıyıcı tabla',
    size: [3.4, 0.14, 2.2],
    pins: [],
  },

  // ======================= FRITZING KLASİK PAKETİ (16 YENİ -> TOPLAM 64) =======================
  arduino_nano: {
    type: 'arduino_nano',
    name: 'Arduino Nano V3 (Fritzing)',
    short: 'NANO',
    category: 'mcu',
    color: '#0e7490',
    chipColor: '#06b6d4',
    current_mA: 30,
    desc: 'Kompakt ATmega328P breadboard dostu kart (Fritzing klasiği)',
    size: [1.52, 0.2, 0.66],
    defaultCode: `// Arduino Nano — Joystick + L298N DC Motor + 7-Segment
const jx = api.analogRead('A0');
const dirFwd = jx >= 0.45;
const active = Math.abs(jx - 0.5) > 0.08;
api.digitalWrite('D5', active && dirFwd ? 1 : 0);
api.digitalWrite('D6', active && !dirFwd ? 1 : 0);
api.pwmWrite('D9', jx);
if (api.tick % 60 === 0) {
  api.serialLog('NANO joy=' + jx.toFixed(2) + ' seg=' + Math.round(jx * 9));
}`,
    pins: [
      ...rowPins([
        { id: '5V', role: 'pwr_in', label: '5V', maxV: 6.0, reqV: 4.0 },
        { id: '3V3', role: 'pwr_out', label: '3V3', outV: 3.3 },
        { id: 'GND', role: 'gnd', label: 'GND' },
        { id: 'TX', role: 'uart_tx', label: 'TX' },
        { id: 'RX', role: 'uart_rx', label: 'RX' },
        { id: 'A0', role: 'passive', label: 'A0' },
      ], -0.62, 0.25, 0.2, 0.27),
      ...rowPins([
        { id: 'A4', role: 'i2c_sda', label: 'A4/SDA' },
        { id: 'A5', role: 'i2c_scl', label: 'A5/SCL' },
        { id: 'D5', role: 'gpio', label: 'D5 (IN1)' },
        { id: 'D6', role: 'gpio', label: 'D6 (IN2)' },
        { id: 'D9', role: 'gpio', label: 'D9 (SEG)' },
      ], -0.5, 0.25, 0.2, -0.27),
    ],
  },

  arduino_mega: {
    type: 'arduino_mega',
    name: 'Arduino Mega 2560 (Fritzing)',
    short: 'MEGA',
    category: 'mcu',
    color: '#0e7490',
    chipColor: '#0284c7',
    current_mA: 70,
    desc: '54 dijital pin, 4 UART — çoklu sensör ve aktüatör projeleri için',
    size: [2.55, 0.24, 1.38],
    defaultCode: `// Arduino Mega 2560 — Çoklu Sensör Okuma
const pir = api.digitalRead('D22');
const mq = api.analogRead('A0');
api.digitalWrite('D13', (pir || mq > 0.4) ? 1 : 0);
api.pwmWrite('D9', Math.max(0, Math.min(1, mq)));
if (api.tick % 60 === 0) {
  api.serialLog('MEGA pir=' + pir + ' mq=' + mq.toFixed(2));
}`,
    pins: [
      ...rowPins([
        { id: '5V', role: 'pwr_in', label: '5V', maxV: 6.0, reqV: 4.0 },
        { id: '3V3', role: 'pwr_out', label: '3V3', outV: 3.3 },
        { id: 'GND', role: 'gnd', label: 'GND' },
        { id: 'TX', role: 'uart_tx', label: 'TX0' },
        { id: 'RX', role: 'uart_rx', label: 'RX0' },
        { id: 'SDA', role: 'i2c_sda', label: 'SDA20' },
        { id: 'SCL', role: 'i2c_scl', label: 'SCL21' },
      ], -0.96, 0.32, 0.24, 0.56),
      ...rowPins([
        { id: 'A0', role: 'passive', label: 'A0' },
        { id: 'A1', role: 'passive', label: 'A1' },
        { id: 'D9', role: 'gpio', label: 'D9' },
        { id: 'D10', role: 'gpio', label: 'D10' },
        { id: 'D13', role: 'gpio', label: 'D13' },
        { id: 'D22', role: 'gpio', label: 'D22' },
      ], -0.75, 0.3, 0.24, -0.56),
    ],
  },

  dht22_sensor: {
    type: 'dht22_sensor',
    name: 'DHT22 Sıcaklık & Nem Sensörü',
    short: 'DHT22',
    category: 'sensor',
    color: '#e2e8f0',
    chipColor: '#38bdf8',
    current_mA: 3,
    mountable: true,
    desc: 'Ortam sıcaklığı (°C) ve bağıl nem (%) ölçen klasik Fritzing sensörü',
    size: [0.66, 0.82, 0.42],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: 'VCC', maxV: 5.8, reqV: 3.0 },
      { id: 'DATA', role: 'sig_out', label: 'DATA' },
      { id: 'GND', role: 'gnd', label: 'GND' },
    ], -0.2, 0.2, 0.14, 0.24),
  },

  pir_hcsr501: {
    type: 'pir_hcsr501',
    name: 'HC-SR501 PIR Hareket Sensörü',
    short: 'PIR',
    category: 'sensor',
    color: '#15803d',
    chipColor: '#22c55e',
    current_mA: 5,
    mountable: true,
    desc: 'Kızılötesi hareket algılayıcı kubbe (tıkla tetikle veya hareketli hedef)',
    size: [0.88, 0.56, 0.88],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: 'VCC', maxV: 12.0, reqV: 4.5 },
      { id: 'OUT', role: 'sig_out', label: 'OUT' },
      { id: 'GND', role: 'gnd', label: 'GND' },
    ], -0.24, 0.24, 0.14, 0.44),
  },

  ldr_photoresistor: {
    type: 'ldr_photoresistor',
    name: 'LDR Fotodirenç (Işık Sensörü)',
    short: 'LDR',
    category: 'sensor',
    color: '#9a3412',
    chipColor: '#f59e0b',
    current_mA: 1,
    mountable: true,
    desc: 'Işık şiddetine göre 0–1 analog çıkış veren fotoresistör',
    size: [0.56, 0.34, 0.56],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: 'VCC', maxV: 6.0, reqV: 2.5 },
      { id: 'OUT', role: 'sig_out', label: 'OUT' },
      { id: 'GND', role: 'gnd', label: 'GND' },
    ], -0.18, 0.18, 0.12, 0.28),
  },

  mq2_gas: {
    type: 'mq2_gas',
    name: 'MQ-2 Gaz & Duman Sensörü',
    short: 'MQ-2',
    category: 'sensor',
    color: '#1e3a8a',
    chipColor: '#94a3b8',
    current_mA: 150,
    desc: 'LPG/duman ppm ölçer — AO analog ve DO dijital eşik (>400 ppm) çıkışı',
    size: [0.88, 0.68, 0.72],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: 'VCC', maxV: 5.8, reqV: 4.2 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'DO', role: 'sig_out', label: 'DO' },
      { id: 'AO', role: 'sig_out', label: 'AO' },
    ], -0.3, 0.2, 0.16, 0.36),
  },

  dc_motor: {
    type: 'dc_motor',
    name: 'Fırçalı DC Motor (M+/M−)',
    short: 'DC-M',
    category: 'actuator',
    color: '#475569',
    chipColor: '#38bdf8',
    current_mA: 350,
    desc: 'Çift yönlü DC motor — L298N H-köprü ile ileri/geri döner',
    size: [1.05, 0.68, 0.72],
    pins: rowPins([
      { id: 'M+', role: 'passive', label: 'M+' },
      { id: 'M-', role: 'passive', label: 'M-' },
    ], -0.22, 0.44, 0.16, 0.38),
  },

  l298n_driver: {
    type: 'l298n_driver',
    name: 'L298N Çift H-Köprü Motor Sürücü',
    short: 'L298N',
    category: 'actuator',
    color: '#b91c1c',
    chipColor: '#ef4444',
    current_mA: 45,
    desc: 'IN1/IN2 yön sinyalleriyle DC motoru ileri/geri süren klasik kırmızı modül',
    size: [1.32, 0.78, 1.15],
    pins: [
      ...rowPins([
        { id: '12V', role: 'pwr_in', label: '12V', maxV: 35, reqV: 5.5 },
        { id: 'GND', role: 'gnd', label: 'GND' },
        { id: 'IN1', role: 'sig_in', label: 'IN1' },
        { id: 'IN2', role: 'sig_in', label: 'IN2' },
      ], -0.42, 0.28, 0.18, 0.56),
      ...rowPins([
        { id: 'OUT1', role: 'passive', label: 'OUT1' },
        { id: 'OUT2', role: 'passive', label: 'OUT2' },
      ], -0.24, 0.48, 0.18, -0.56),
    ],
  },

  solenoid_valve: {
    type: 'solenoid_valve',
    name: 'Solenoid İtici / Valf (12V)',
    short: 'VALF',
    category: 'actuator',
    color: '#1e293b',
    chipColor: '#f59e0b',
    current_mA: 600,
    mountable: true,
    desc: 'Tetikleme / mühimmat bırakma için ileri çıkan pirinç pistonlu bobin',
    size: [0.95, 0.58, 0.68],
    pins: rowPins([
      { id: 'V+', role: 'pwr_in', label: 'V+ (6-24V)', maxV: 28, reqV: 5.5 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'SIG', role: 'sig_in', label: 'SIG' },
    ], -0.24, 0.24, 0.16, 0.34),
  },

  battery_9v: {
    type: 'battery_9v',
    name: '9V Alkalin Pil (Fritzing)',
    short: '9V',
    category: 'power',
    color: '#18181b',
    chipColor: '#ca8a04',
    current_mA: 0,
    desc: 'Klasik 9.0V taşınabilir pil — tıkla aç/kapat, canlı şarj yüzdesi',
    size: [0.85, 1.05, 0.58],
    pins: rowPins([
      { id: 'V+', role: 'pwr_out', label: 'V+ (9V)', outV: 9.0 },
      { id: 'GND', role: 'gnd_src', label: 'GND' },
    ], -0.2, 0.4, 0.18, 0.32),
  },

  solar_panel: {
    type: 'solar_panel',
    name: 'Güneş Paneli (6V Solar)',
    short: 'SOLAR',
    category: 'power',
    color: '#1e3a8a',
    chipColor: '#3b82f6',
    current_mA: 0,
    desc: 'Güneş ışığı sürgüsüne göre 0–6.0V DC gerilim üretir',
    size: [1.85, 0.24, 1.25],
    pins: rowPins([
      { id: 'V+', role: 'pwr_out', label: 'V+ (0-6V)', outV: 5.1 },
      { id: 'GND', role: 'gnd_src', label: 'GND' },
    ], -0.26, 0.52, 0.14, 0.64),
  },

  slide_switch: {
    type: 'slide_switch',
    name: 'Sürgülü Anahtar (SPDT)',
    short: 'SW-SL',
    category: 'passive',
    color: '#334155',
    chipColor: '#64748b',
    current_mA: 0,
    desc: 'Tıklanabilir 2 konumlu anahtar: COM↔A veya COM↔B',
    size: [0.84, 0.34, 0.46],
    pins: rowPins([
      { id: 'A', role: 'switch', label: 'A' },
      { id: 'COM', role: 'switch', label: 'COM' },
      { id: 'B', role: 'switch', label: 'B' },
    ], -0.24, 0.24, 0.14, 0.24),
  },

  npn_2n2222: {
    type: 'npn_2n2222',
    name: '2N2222 NPN Transistör (TO-92)',
    short: 'NPN',
    category: 'passive',
    color: '#18181b',
    chipColor: '#94a3b8',
    current_mA: 0,
    desc: 'B (Base) > 0.7V iken C (Collector) ↔ E (Emitter) hattını iletime geçirir',
    size: [0.64, 0.48, 0.44],
    pins: rowPins([
      { id: 'C', role: 'switch', label: 'C' },
      { id: 'B', role: 'sig_in', label: 'B' },
      { id: 'E', role: 'switch', label: 'E' },
    ], -0.2, 0.2, 0.12, 0.22),
  },

  dip_switch_4: {
    type: 'dip_switch_4',
    name: '4-Kanal DIP Switch',
    short: 'DIP4',
    category: 'passive',
    color: '#b91c1c',
    chipColor: '#dc2626',
    current_mA: 0,
    desc: '4 bağımsız A1↔B1 .. A4↔B4 anahtarı (ID/mod ayarı için)',
    size: [1.08, 0.3, 0.66],
    pins: [
      ...rowPins([
        { id: 'A1', role: 'switch', label: 'A1' },
        { id: 'A2', role: 'switch', label: 'A2' },
        { id: 'A3', role: 'switch', label: 'A3' },
        { id: 'A4', role: 'switch', label: 'A4' },
      ], -0.36, 0.24, 0.16, 0.32),
      ...rowPins([
        { id: 'B1', role: 'switch', label: 'B1' },
        { id: 'B2', role: 'switch', label: 'B2' },
        { id: 'B3', role: 'switch', label: 'B3' },
        { id: 'B4', role: 'switch', label: 'B4' },
      ], -0.36, 0.24, 0.16, -0.32),
    ],
  },

  seven_seg: {
    type: 'seven_seg',
    name: '7-Segment Rakam Gösterge',
    short: '7SEG',
    category: 'io',
    color: '#111827',
    chipColor: '#ef4444',
    current_mA: 35,
    desc: 'Canlı kırmızı 0–9 rakam gösteren klasik LED ekran',
    size: [0.84, 0.28, 1.12],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: 'VCC', maxV: 5.8, reqV: 3.0 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'IN', role: 'sig_in', label: 'DIG (0-9)' },
    ], -0.24, 0.24, 0.18, 0.56),
  },

  joystick_ky023: {
    type: 'joystick_ky023',
    name: 'KY-023 Çift Eksen Joystick',
    short: 'JOY',
    category: 'io',
    color: '#0f172a',
    chipColor: '#6366f1',
    current_mA: 4,
    desc: 'Analog X/Y eğim + basılabilir SW butonu (eğilen 3D başlık)',
    size: [1.05, 0.78, 1.05],
    pins: rowPins([
      { id: '5V', role: 'pwr_in', label: 'VCC', maxV: 6.0, reqV: 3.0 },
      { id: 'GND', role: 'gnd', label: 'GND' },
      { id: 'VRX', role: 'sig_out', label: 'VRX' },
      { id: 'VRY', role: 'sig_out', label: 'VRY' },
      { id: 'SW', role: 'sig_out', label: 'SW' },
    ], -0.4, 0.2, 0.16, 0.54),
  },
};

export const CATALOG_LIST = Object.values(CATALOG);
