// TARAGAY 3D Lab — Hazır Firmware Kütüphanesi (8 Gerçek Algoritma Şablonu)

export const FIRMWARE_TEMPLATES = [
  {
    id: 'taragay_parallax_iff',
    name: 'TARAGAY 2-Eksen + Paralaks + IFF',
    desc: 'Üst üste istifli veya yan yuvalı lazer/sensör için tam paralaks telafili düşman kilidi.',
    code: `// STM32 / Teensy — TARAGAY 2-Eksen + Dinamik Paralaks + IFF
const lidar = api.uartRead('RX');
if (lidar && (lidar.kind === 'lidar' || lidar.kind === 'thermal' || lidar.kind === 'camera')) {
  const dist = lidar.distance_m || 0;
  api.state.dist = dist;
  const pan = api.state.panAngle || 0;
  const tilt = api.state.tiltAngle || 0;
  const isEnemy = lidar.isEnemy !== undefined ? lidar.isEnemy : true;
  const rawDist = Math.max(0.8, lidar.rawDist || (dist / 2.2) || 4.5);

  if (lidar.detected && isEnemy) {
    const lx = api.state.laserOffsetX || 0;
    const ly = api.state.laserOffsetY || 0;
    const rad2deg = 180 / Math.PI;
    const pYaw = -Math.atan2(lx, rawDist) * rad2deg - (api.state.laserBoresightYaw || 0);
    const pPitch = -Math.atan2(ly, rawDist) * rad2deg - (api.state.laserBoresightPitch || 0);

    const errYaw = (lidar.targetAngleDeg || 0) + pYaw;
    const errPitch = (lidar.targetPitchDeg || 0) + pPitch;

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

    const locked = Math.abs(errYaw) < 6.0 && Math.abs(errPitch) < 6.0 && dist > 0.5 && dist <= 16.0;
    api.digitalWrite('PB0', locked ? 1 : 0);
    api.digitalWrite('PB1', locked ? 1 : 0);
    api.oledPrint([
      'TARAGAY v4 LOCK',
      'DUSMAN: ' + dist.toFixed(2) + ' m',
      'P:' + pan.toFixed(1) + ' T:' + tilt.toFixed(1),
      api.state.inNoFire ? 'YASAK BOLGE KILIT' : (locked ? 'KILIT + ATESTE!' : 'TAKIP EDILIYOR')
    ]);
    if (api.tick % 45 === 0) {
      api.serialLog('LOCK d=' + dist.toFixed(2) + 'm eY=' + errYaw.toFixed(1) + ' eP=' + errPitch.toFixed(1));
    }
  } else {
    const sweepPan = Math.sin(api.time * 0.55) * 44;
    api.state.prevGoalPan = sweepPan;
    api.turretMove('PA0', 'PA1', sweepPan, -3);
    api.digitalWrite('PB0', 0);
    api.digitalWrite('PB1', 0);
    api.oledPrint([
      'TARAGAY v4 SCAN',
      'Mesafe: ' + (lidar.detected ? dist.toFixed(2) + ' m' : '--'),
      'P:' + pan.toFixed(1) + ' T:' + tilt.toFixed(1),
      (lidar.detected && !isEnemy) ? 'DOST! ATES YOK' : 'TARAMA...'
    ]);
  }
} else {
  api.digitalWrite('PB0', 0);
  api.digitalWrite('PB1', 0);
  api.oledPrint(['TARAGAY v4', 'SENSOR VERISI YOK', 'Kablo/Guc/Sigorta', 'kontrol edin!']);
}`,
  },
  {
    id: 'pid_tracker',
    name: 'PID 2-Eksen Hassas Takip',
    desc: 'Kp / Ki / Kd kazançlı yumuşak hedef takip ve sönümleme kontrolcüsü.',
    code: `// PID 2-Eksen Takip Kontrolcüsü (Kp=0.85, Ki=0.05, Kd=0.10)
const sensor = api.uartRead('RX');
const Kp = 0.85, Ki = 0.05, Kd = 0.10;
const dt = api.dt || 0.016;
const pan = api.state.panAngle || 0;
const tilt = api.state.tiltAngle || 0;

if (sensor && sensor.detected && (sensor.isEnemy !== false)) {
  const rawDist = Math.max(0.8, sensor.rawDist || 4.5);
  const r2d = 180 / Math.PI;
  const eY = (sensor.targetAngleDeg || 0) - Math.atan2(api.state.laserOffsetX || 0, rawDist) * r2d - (api.state.laserBoresightYaw || 0);
  const eP = (sensor.targetPitchDeg || 0) - Math.atan2(api.state.laserOffsetY || 0, rawDist) * r2d - (api.state.laserBoresightPitch || 0);

  api.state.iY = Math.max(-15, Math.min(15, (api.state.iY || 0) + eY * dt));
  api.state.iP = Math.max(-10, Math.min(10, (api.state.iP || 0) + eP * dt));
  const dY = (eY - (api.state.prevEY ?? eY)) / dt;
  const dP = (eP - (api.state.prevEP ?? eP)) / dt;
  api.state.prevEY = eY;
  api.state.prevEP = eP;

  const outPan = Math.max(-95, Math.min(95, pan + Kp * eY + Ki * api.state.iY + Kd * dY * 0.08));
  const outTilt = Math.max(-25, Math.min(35, tilt + Kp * eP + Ki * api.state.iP + Kd * dP * 0.08));
  api.turretMove('PA0', 'PA1', outPan, outTilt);

  const lock = Math.abs(eY) < 5.0 && Math.abs(eP) < 5.0;
  api.digitalWrite('PB0', lock ? 1 : 0);
  api.digitalWrite('PB1', lock ? 1 : 0);
  api.oledPrint(['PID TRACKER', 'eY:' + eY.toFixed(1) + ' eP:' + eP.toFixed(1), 'd:' + (sensor.distance_m || 0).toFixed(1) + 'm', lock ? 'KILITLI' : 'YAKLASIYOR']);
} else {
  api.digitalWrite('PB0', 0);
  api.digitalWrite('PB1', 0);
  api.turretMove('PA0', 'PA1', Math.sin(api.time * 0.5) * 35, 0);
}`,
  },
  {
    id: 'ballistic_gravity_lead',
    name: 'Balistik Atıcı (Yerçekimi Kompanzasyonu)',
    desc: 'Mermi düşümünü (0.5 * g * t²) hesaplayıp namluyu yukarı kaldırır ve ateşler.',
    code: `// Balistik Atıcı + Lazer Paralaks (g = 9.81 m/s^2, v0 = 14 u/s)
const lidar = api.uartRead('RX');
if (lidar && lidar.detected && (lidar.isEnemy !== false)) {
  const rawDist = Math.max(1.0, lidar.rawDist || (lidar.distance_m / 2.2) || 4.5);
  const v0 = 14.0;
  const g = 9.81;
  const tFlight = rawDist / v0;
  const drop = 0.5 * g * tFlight * tFlight;
  const rad2deg = 180 / Math.PI;
  const gravPitchDeg = Math.atan2(drop, rawDist) * rad2deg;

  const lx = api.state.laserOffsetX || 0;
  const ly = api.state.laserOffsetY || 0;
  const eY = (lidar.targetAngleDeg || 0) - Math.atan2(lx, rawDist) * rad2deg - (api.state.laserBoresightYaw || 0);
  const eP = (lidar.targetPitchDeg || 0) - Math.atan2(ly, rawDist) * rad2deg - (api.state.laserBoresightPitch || 0) + gravPitchDeg;

  const targetPan = (api.state.panAngle || 0) + eY;
  const targetTilt = (api.state.tiltAngle || 0) + eP;
  api.turretMove('PA0', 'PA1', targetPan, targetTilt);

  const ready = Math.abs(eY) < 4.5 && Math.abs(eP) < 4.5;
  api.digitalWrite('PB0', ready ? 1 : 0);
  api.digitalWrite('PB1', ready ? 1 : 0);
  api.oledPrint([
    'BALISTIK ATICI',
    'd=' + lidar.distance_m.toFixed(1) + 'm +' + gravPitchDeg.toFixed(1) + '°',
    'P:' + (api.state.panAngle || 0).toFixed(1) + ' T:' + (api.state.tiltAngle || 0).toFixed(1),
    ready ? 'ATES!' : 'NISAN ALINIYOR'
  ]);
} else {
  api.digitalWrite('PB0', 0);
  api.digitalWrite('PB1', 0);
  api.turretMove('PA0', 'PA1', Math.sin(api.time * 0.45) * 30, 4);
}`,
  },
  {
    id: 'lora_tx_telemetry',
    name: 'LoRa Kablosuz Telemetri Verici (TX)',
    desc: 'LiDAR hedef verisini kablosuz LoRa TX pininden yer istasyonuna gönderir.',
    code: `// LoRa Verici (STM32 / Jetson -> LoRa RX -> Havada Yayin)
const lidar = api.uartRead('RX');
if (lidar) {
  const dist = lidar.distance_m || 0;
  if (api.tick % 10 === 0) {
    api.uartSend('TX', {
      kind: 'telemetry',
      detected: Boolean(lidar.detected),
      distance_m: Number(dist.toFixed(2)),
      label: lidar.label || 'YOK',
      isEnemy: Boolean(lidar.isEnemy),
      pan: Number((api.state.panAngle || 0).toFixed(1)),
      ts: Number(api.time.toFixed(1)),
    });
  }
  api.digitalWrite('PB1', lidar.detected ? 1 : 0);
  api.oledPrint([
    'LORA TX AKTIF',
    'd: ' + dist.toFixed(2) + ' m',
    lidar.detected ? (lidar.isEnemy ? 'DUSMAN TESPIT' : 'DOST TESPIT') : 'HEDEF YOK',
    'CH -> YKI OK'
  ]);
  if (api.tick % 60 === 0) {
    api.serialLog('TX tlm d=' + dist.toFixed(2) + 'm det=' + lidar.detected);
  }
}`,
  },
  {
    id: 'lora_rx_yki',
    name: 'LoRa Kablosuz YKİ Alıcı + LCD',
    desc: 'Havadan gelen telemetri paketini okuyup 16x2 LCD ve LED Bar üzerinde gösterir.',
    code: `// ESP32 / STM32 — Kablosuz YKİ Alıcısı (LoRa TX -> MCU RX/RX2)
const pkt = api.uartRead('RX2') || api.uartRead('RX');
if (pkt && pkt.kind === 'telemetry') {
  const norm = Math.max(0, Math.min(1, 1 - (pkt.distance_m || 15) / 15));
  api.pwmWrite('GPIO12', norm);
  api.digitalWrite('GPIO13', pkt.detected && pkt.isEnemy ? 1 : 0);
  api.digitalWrite('GPIO14', pkt.detected && pkt.isEnemy ? 1 : 0);
  api.oledPrint([
    'YKI LORA RX OK',
    'Mesafe: ' + (pkt.distance_m || 0).toFixed(1) + ' m',
    pkt.detected ? ('Sinif: ' + (pkt.label || 'HEDEF')) : 'HAVA TEMIZ',
    't=' + (pkt.ts || 0).toFixed(1) + 's'
  ]);
  if (api.tick % 60 === 0) {
    api.serialLog('RX d=' + (pkt.distance_m || 0).toFixed(1) + 'm cls=' + pkt.label);
  }
} else {
  api.digitalWrite('GPIO13', 0);
  api.digitalWrite('GPIO14', 0);
  api.oledPrint(['YKI LORA RX', 'SINYAL BEKLENIYOR', 'Kanal esit mi?', '']);
}`,
  },
  {
    id: 'ina219_power_monitor',
    name: 'INA219 & LiPo Güç Monitörü',
    desc: 'I2C üzerinden canlı voltaj, akım ve güç okuyup kritik seviyede uyarı verir.',
    code: `// INA219 + LiPo Batarya Izleme
const ina = api.i2cRead('ina219_sensor');
if (ina) {
  const lowV = ina.busV > 0 && ina.busV < 20.5;
  api.digitalWrite('PB1', lowV ? 1 : 0);
  api.oledPrint([
    'GUC MONITO. INA219',
    'V: ' + ina.busV.toFixed(1) + ' V',
    'I: ' + ina.currentA.toFixed(2) + ' A',
    'P: ' + ina.powerW.toFixed(1) + ' W'
  ]);
  if (api.tick % 60 === 0) {
    api.serialLog('INA V=' + ina.busV.toFixed(1) + ' I=' + ina.currentA.toFixed(2) + ' P=' + ina.powerW.toFixed(1));
  }
} else {
  api.oledPrint(['INA219 YOK', 'SDA/SCL baglayin', '', '']);
}`,
  },
  {
    id: 'thermal_rgb_alarm',
    name: 'Termal Kamera + RGB İkaz',
    desc: 'Isı izine göre RGB LED rengini değiştirir (Yeşil: temiz, Sarı: dost, Kırmızı: düşman).',
    code: `// MLX90640 Termal + RGB NeoPixel Durum Ikazi
const th = api.uartRead('RX');
if (th && (th.kind === 'thermal' || th.kind === 'lidar')) {
  if (th.detected && th.isEnemy) {
    api.digitalWrite('GPIO12', 1); // R
    api.digitalWrite('GPIO13', 0); // G
    api.digitalWrite('GPIO14', 0); // B
  } else if (th.detected) {
    api.digitalWrite('GPIO12', 0);
    api.digitalWrite('GPIO13', 0);
    api.digitalWrite('GPIO14', 1); // Dost: Mavi
  } else {
    api.digitalWrite('GPIO12', 0);
    api.digitalWrite('GPIO13', 1); // Temiz: Yesil
    api.digitalWrite('GPIO14', 0);
  }
  api.oledPrint([
    'TERMAL MLX90640',
    'Sicaklik: ' + ((th.tempC || 24).toFixed(1)) + ' C',
    th.detected ? (th.isEnemy ? 'TEHDIT! KIRMIZI' : 'DOST! MAVI') : 'GUVENLI YESIL',
    'd=' + (th.distance_m ? th.distance_m.toFixed(1) + 'm' : '--')
  ]);
}`,
  },
  {
    id: 'ultrasonic_ledbar',
    name: 'Ultrasonik Yaklaşma + LED Bar',
    desc: 'HC-SR04 mesafesine göre 10 segmentli LED Bar ve sesli alarmı sürer.',
    code: `// HC-SR04 -> 10-Segment LED Bar + Buzzer
const dist = api.state.echoDist ?? 18.0;
const prox = Math.max(0, Math.min(1, 1 - dist / 15));
api.pwmWrite('GPIO12', prox);
const alarm = dist < 6.0;
api.digitalWrite('GPIO13', alarm ? 1 : 0);
api.digitalWrite('GPIO14', alarm ? 1 : 0);
api.oledPrint([
  'YAKLASMA RADARI',
  'Mesafe: ' + (dist < 20 ? dist.toFixed(2) + ' m' : 'YOK'),
  'Seviye: %' + Math.round(prox * 100),
  alarm ? 'ALARM! < 6m' : 'GUVENLI ALAN'
]);`,
  },
  {
    id: 'camera_mono_digital_bs',
    name: 'Kamera Monoküler Mesafe + Paralaks (LiDARsız)',
    desc: 'Balon piksel genişliğinden mesafe hesaplar (d = f·W/w) ve LiDAR olmadan lazeri tam ortalar.',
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
    if (api.tick % 45 === 0) {
      api.serialLog('MONO d=' + monoM.toFixed(2) + 'm w=' + (cam.bboxWidthPx || 0) + 'px eP=' + eP.toFixed(1));
    }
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
];
