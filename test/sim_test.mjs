// Otomatik Simülasyon Doğrulama Testleri v4 (24 Senaryo)
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CircuitEngine, getRayOriginLocalY } from '../src/sim/engine.js';
import { PRESETS } from '../src/sim/presets.js';
import { CATALOG_LIST } from '../src/sim/catalog.js';
import { FIRMWARE_TEMPLATES } from '../src/sim/firmware_lib.js';
import { computeDigitalBoresightViewOffset } from '../src/scene/workbench.js';

console.log(`--- TARAGAY 3D CircuitEngine v4 Testleri (${CATALOG_LIST.length} parça, ${FIRMWARE_TEMPLATES.length} firmware şablonu) ---`);

// Helper: exact 3D turret kinematics + vertical stacking + ray-sphere intersection matching meshes.js & workbench.js
function makeReal3DRaycast(eng) {
  return (part, kind) => {
    const turret = part.mountedOn ? eng.parts.get(part.mountedOn) : null;
    const ry = getRayOriginLocalY(part.type);
    const base = new THREE.Group();
    if (turret) {
      base.position.set(turret.pos[0], turret.pos[1], turret.pos[2]);
      base.rotation.y = turret.rotY || 0;
      const pan = new THREE.Group();
      pan.position.set(0, 0.22, 0);
      pan.rotation.y = (-turret.angle * Math.PI) / 180;
      const tilt = new THREE.Group();
      tilt.position.set(0, 1.1, 0);
      tilt.rotation.x = (turret.tiltAngle * Math.PI) / 180;
      const [lx, ly, lz] = eng.getMountLocalPos(part);
      const [bp, by] = part.mountAngles || [0, 0];
      const anchor = new THREE.Object3D();
      anchor.position.set(lx, ly, lz);
      if (bp !== 0 || by !== 0) {
        anchor.rotation.order = 'YXZ';
        anchor.rotation.set((bp * Math.PI) / 180, (-by * Math.PI) / 180, 0);
      }
      tilt.add(anchor); pan.add(tilt); base.add(pan);
      base.updateMatrixWorld(true);
      const origin = new THREE.Vector3(0, ry, -0.45).applyMatrix4(anchor.matrixWorld);
      const forward = new THREE.Vector3(0, 0, -1).transformDirection(anchor.matrixWorld).normalize();
      const localRight = new THREE.Vector3(1, 0, 0).transformDirection(anchor.matrixWorld).normalize();
      const localUp = new THREE.Vector3(0, 1, 0).transformDirection(anchor.matrixWorld).normalize();
      return castTargets(eng, origin, forward, localRight, localUp, kind);
    }
    base.position.set(part.pos[0], part.pos[1], part.pos[2]);
    base.rotation.y = part.rotY || 0;
    base.updateMatrixWorld(true);
    const origin = new THREE.Vector3(0, ry, -0.45).applyMatrix4(base.matrixWorld);
    const forward = new THREE.Vector3(0, 0, -1).transformDirection(base.matrixWorld).normalize();
    const localRight = new THREE.Vector3(1, 0, 0).transformDirection(base.matrixWorld).normalize();
    const localUp = new THREE.Vector3(0, 1, 0).transformDirection(base.matrixWorld).normalize();
    return castTargets(eng, origin, forward, localRight, localUp, kind);
  };
}

function castTargets(eng, origin, forward, localRight, localUp, kind) {
  const R = 0.48;
  const fovCone = kind === 'thermal' ? 52 : kind === 'camera' ? 40 : kind === 'ultrasonic' ? 24 : kind === 'lidar' ? 48 : 0;
  let best = null;
  for (const target of eng.parts.values()) {
    if (target.type !== 'target_balloon' || target.balloonPopped) continue;
    const tPos = new THREE.Vector3(target.pos[0], target.pos[1] + 1.05, target.pos[2]);
    const isEnemy = target.balloonColor !== 'blue';
    if (kind === 'laser') {
      const oc = origin.clone().sub(tPos);
      const b = oc.dot(forward);
      const c = oc.dot(oc) - R * R;
      const disc = b * b - c;
      if (disc < 0) continue;
      let t = -b - Math.sqrt(disc);
      if (t < 0) t = -b + Math.sqrt(disc);
      if (t <= 0 || t > 18) continue;
      const perp = Math.sqrt(Math.max(0, oc.dot(oc) - b * b));
      if (!best || t < best._rawDist) {
        best = { _rawDist: t, perp, detected: true, distance_m: Number((t * 2.2).toFixed(2)), targetId: target.id, isEnemy, targetAngleDeg: 0, targetPitchDeg: 0 };
      }
    } else {
      const toT = tPos.clone().sub(origin);
      const distUnits = toT.length();
      if (distUnits > 18) continue;
      const dot = Math.max(-1, Math.min(1, forward.dot(toT.clone().normalize())));
      const angleDeg = (Math.acos(dot) * 180) / Math.PI;
      if (angleDeg > fovCone) continue;
      const fwdDist = Math.max(0.2, toT.dot(forward));
      const signedYaw = Math.atan2(toT.dot(localRight), fwdDist) * (180 / Math.PI);
      const signedPitch = Math.atan2(toT.dot(localUp), fwdDist) * (180 / Math.PI);
      let monoDistance_m = null;
      let monoRawDist = null;
      let bboxWidthPx = null;
      if (kind === 'camera') {
        const fPx = (168 / 2) / Math.tan((48 * Math.PI) / 360);
        bboxWidthPx = Math.max(4, Math.round((fPx * 0.96) / Math.max(0.5, fwdDist)));
        monoRawDist = (fPx * 0.96) / bboxWidthPx;
        monoDistance_m = Number((monoRawDist * 2.2).toFixed(2));
      }
      const rec = { _rawDist: fwdDist, detected: true, distance_m: Number((distUnits * 2.2).toFixed(2)), monoDistance_m, monoRawDist, bboxWidthPx, targetId: target.id, isEnemy, targetAngleDeg: signedYaw, targetPitchDeg: signedPitch };
      const better = !best || (rec.isEnemy && !best.isEnemy) || (rec.isEnemy === best.isEnemy && rec._rawDist < best._rawDist);
      if (better) best = rec;
    }
  }
  return best;
}

// 1. Preset güç yayılımı
{
  const eng = new CircuitEngine();
  eng.loadJSON(PRESETS.taragay_turret);
  eng.step(0.016);
  assert.equal(eng.parts.get('psu1').powered, true, 'SMPS enerjili olmalı');
  assert.equal(eng.parts.get('buck1').powered, true, 'Buck 5V enerjili olmalı');
  assert.equal(eng.parts.get('stm32_1').powered, true, 'STM32 enerjili olmalı');
  assert.equal(eng.parts.get('turret1').powered, true, 'Pan-Tilt Taret enerjili olmalı');
  assert.equal(eng.globalFaults.length, 0, 'Varsayılan sahnede arıza olmamalı');
  console.log('[OK] Test 1: Varsayılan TARAGAY 2-eksen taret güç yayılımı');
}

// 2. E-Stop güç kesimi
{
  const eng = new CircuitEngine();
  eng.loadJSON(PRESETS.taragay_turret);
  eng.step(0.016);
  eng.parts.get('estop1').estopPressed = true;
  eng.step(0.016);
  assert.equal(eng.parts.get('buck1').powered, false, 'E-Stop basılıyken Buck kapanmalı');
  assert.equal(eng.parts.get('stm32_1').powered, false, 'E-Stop basılıyken STM32 kapanmalı');
  assert.equal(eng.parts.get('turret1').powered, false, 'E-Stop basılıyken Taret kapanmalı');
  assert.equal(eng.parts.get('laser1').laserOn, false, 'E-Stop basılıyken Lazer sönmeli');
  console.log('[OK] Test 2: E-Stop tüm alt sistemleri ve lazeri kesti');
}

// 3. Aşırı voltaj arızası (24V -> 5V STM32)
{
  const eng = new CircuitEngine();
  eng.addPart('smps_psu', [0, 0, 0], 0, 'psu');
  eng.addPart('stm32_f446re', [2, 0, 0], 0, 'mcu');
  eng.addWire('psu', '24V', 'mcu', '5V');
  eng.addWire('psu', 'GND', 'mcu', 'GND');
  eng.step(0.016);
  assert.equal(eng.parts.get('mcu').fault, 'OVER_VOLTAGE');
  assert.equal(eng.parts.get('mcu').powered, false);
  console.log('[OK] Test 3: Aşırı voltaj (OVER_VOLTAGE) koruması');
}

// 4. GND eksikliği
{
  const eng = new CircuitEngine();
  eng.addPart('smps_psu', [0, 0, 0], 0, 'psu');
  eng.addPart('tf02_pro', [2, 0, 0], 0, 'lidar');
  eng.addWire('psu', '5V', 'lidar', '5V');
  eng.step(0.016);
  assert.equal(eng.parts.get('lidar').fault, 'NO_GND');
  assert.equal(eng.parts.get('lidar').powered, false);
  console.log('[OK] Test 4: GND eksikliği (NO_GND) tespiti');
}

// 5. Kısa devre koruması
{
  const eng = new CircuitEngine();
  eng.addPart('smps_psu', [0, 0, 0], 0, 'psu');
  eng.addWire('psu', '24V', 'psu', 'GND');
  eng.step(0.016);
  assert.equal(eng.parts.get('psu').fault, 'SHORT_CIRCUIT');
  assert.equal(eng.parts.get('psu').powered, false);
  console.log('[OK] Test 5: Kısa devre (SHORT_CIRCUIT) koruması');
}

// 6. Uçtan uca LiDAR -> STM32 -> OLED + Lazer + Balon patlatma (yasak bölge dışı!)
{
  let popped = false;
  const eng = new CircuitEngine({
    raycastCallback: (part, kind) => {
      if (kind === 'lidar' || kind === 'laser') {
        const turret = eng.parts.get('turret1');
        const errYaw = kind === 'lidar' ? Math.max(-35, Math.min(35, 35.0 - (turret?.angle || 0))) : 0;
        return { detected: true, distance_m: 10.2, rawDist: 4.6, isEnemy: true, targetId: 'balloon1', targetAngleDeg: errYaw, targetPitchDeg: 0, label: 'DUSMAN' };
      }
      return null;
    },
    onBalloonPop: () => { popped = true; },
  });
  eng.loadJSON(PRESETS.taragay_turret);
  for (let i = 0; i < 60; i++) eng.step(0.03);
  const oled = eng.parts.get('oled1');
  assert.ok(oled.oledLines.some(l => l.includes('10.20 m')), `OLED mesafe göstermeli: ${oled.oledLines.join(' | ')}`);
  assert.equal(eng.parts.get('laser1').laserOn, true, 'Yasak bölge dışında lazer aktif olmalı');
  assert.equal(popped, true, 'Lazer temasla balonu patlatmalı');
  console.log('[OK] Test 6: TF02-Pro -> STM32 -> Taret -> OLED + Lazer + Balon patlatma');
}

// 7. MOSFET anahtarlama (Breadboard + Push Button -> MOSFET -> BLDC)
{
  const eng = new CircuitEngine();
  eng.loadJSON(PRESETS.mosfet_breadboard_lab);
  eng.step(0.016);
  assert.equal(eng.parts.get('mos1').mosfetOn, false, 'Buton açıkken MOSFET kesimde olmalı');
  assert.equal(eng.parts.get('bldc1').powered, false, 'Buton açıkken BLDC kapalı olmalı');
  eng.parts.get('btn1').buttonPressed = true;
  eng.step(0.016);
  eng.step(0.016);
  assert.equal(eng.parts.get('mos1').mosfetOn, true, 'Buton basılıyken MOSFET iletimde olmalı');
  assert.equal(eng.parts.get('bldc1').powered, true, 'MOSFET iletimdeyken BLDC enerjilenmeli');
  console.log('[OK] Test 7: Breadboard + Buton + Direnç + MOSFET + BLDC anahtarlama');
}

// 8. Diyot tek yönlü engelleme (Ters bağlı 1N4007 bloklar, düz bağlı ~0.7V düşürür)
{
  const eng = new CircuitEngine();
  eng.addPart('smps_psu', [0, 0, 0], 0, 'psu');
  eng.addPart('diode_1n4007', [1, 0, 0], 0, 'd_fwd');
  eng.addPart('diode_1n4007', [2, 0, 0], 0, 'd_rev');
  eng.addPart('led_indicator', [3, 0, 0], 0, 'led_fwd');
  eng.addPart('led_indicator', [4, 0, 0], 0, 'led_rev');
  eng.addWire('psu', '5V', 'd_fwd', 'ANODE');
  eng.addWire('d_fwd', 'CATHODE', 'led_fwd', 'ANODE');
  eng.addWire('psu', 'GND', 'led_fwd', 'CATHODE');
  // Reverse diode
  eng.addWire('psu', '5V', 'd_rev', 'CATHODE');
  eng.addWire('d_rev', 'ANODE', 'led_rev', 'ANODE');
  eng.addWire('psu', 'GND', 'led_rev', 'CATHODE');
  eng.step(0.016);
  const vFwd = eng.pinStates.get('d_fwd:CATHODE').voltage;
  assert.ok(vFwd > 4.0 && vFwd < 4.5, `Düz diyot ~4.3V vermeli, gelen: ${vFwd}`);
  assert.equal(eng.parts.get('led_fwd').ledLevel, 1, 'Düz diyottan geçen akım LED yakmalı');
  assert.equal(eng.parts.get('led_rev').ledLevel, 0, 'Ters diyot akımı engellemeli');
  console.log('[OK] Test 8: 1N4007 Diyot tek yönlü iletim (~0.7V düşüm) & ters yön blokaj');
}

// 9. Pan-Tilt Taret montaj & Ateşe Yasak Alan lazer kilidi
{
  const eng = new CircuitEngine();
  eng.loadJSON(PRESETS.taragay_turret);
  eng.parts.get('turret1').noFireMin = -20;
  eng.parts.get('turret1').noFireMax = 20;
  eng.parts.get('turret1').angle = 0; // inside -20..20
  // Force PB0 high via wire to 5V for deterministic lock test
  eng.addWire('buck1', 'OUT+', 'laser1', 'TTL');
  eng.step(0.016);
  assert.equal(eng.parts.get('turret1').inNoFireZone, true, '0° yasak alan içinde olmalı');
  assert.equal(eng.parts.get('laser1').laserOn, false, 'Yasak alanda monte lazer donanımsal kilitli olmalı');
  eng.parts.get('turret1').angle = 35; // outside -20..20
  eng.step(0.016);
  assert.equal(eng.parts.get('turret1').inNoFireZone, false, '35° güvenli alanda olmalı');
  assert.equal(eng.parts.get('laser1').laserOn, true, 'Güvenli alanda lazer açılmalı');
  console.log('[OK] Test 9: Pan-Tilt Taret montaj & Ateşe Yasak Alan donanımsal lazer kilidi');
}

// 10. Akım/Güç hesabı & Tek tık Markdown Rapor çıktısı
{
  const eng = new CircuitEngine();
  eng.loadJSON(PRESETS.taragay_turret);
  eng.step(0.016);
  assert.ok(eng.totalCurrentA > 1.5, `Toplam akım > 1.5A olmalı, gelen: ${eng.totalCurrentA}`);
  assert.ok(eng.totalPowerW > 20, `Toplam güç > 20W olmalı, gelen: ${eng.totalPowerW}`);
  const md = eng.generateReportMarkdown();
  assert.ok(md.includes('Malzeme Listesi ve Güç Bütçesi (BOM)'));
  assert.ok(md.includes('Pin-to-Pin Bağlantı Matrisi (Netlist)'));
  assert.ok(md.includes('Fiziksel E-Stop Butonu:** MEVCUT'));
  console.log(`[OK] Test 10: Akım (${eng.totalCurrentA}A / ${eng.totalPowerW}W) & Otomatik Rapor çıktısı`);
}

// 11. 2-Eksen + Paralaks Telafisi Doğrulaması (Sağ slottaki lazer balonun tam merkezine oturmalı: perp < 0.08)
{
  const eng = new CircuitEngine();
  eng.raycastCallback = makeReal3DRaycast(eng);
  eng.loadJSON(PRESETS.taragay_turret);
  const b = eng.parts.get('balloon1');
  b.balloonSway = false;
  b.pos = [1.6, 0.0, -6.2]; // lower than laser + offset right!
  b.balloonBasePos = [1.6, 0.0, -6.2];

  let minPerp = 999;
  for (let i = 0; i < 90; i++) {
    eng.step(0.025);
    const lHit = eng.parts.get('laser1').sensorHit;
    if (lHit && lHit.perp < minPerp) minPerp = lHit.perp;
  }
  assert.ok(minPerp < 0.08, `Paralaks telafili lazer balon merkezine oturmalı (perp < 0.08), gelen: ${minPerp.toFixed(4)}`);
  assert.equal(b.balloonPopped, true, 'Tam merkezden vuruş balonu patlatmalı');
  console.log(`[OK] Test 11: 2-Eksen + Paralaks telafisi tam merkez vuruşu (perp=${minPerp.toFixed(4)})`);
}

// 12. Çelikkubbe Aşama 3 — IFF Dost/Düşman Ayrımı (Kırmızı F-16 imha, Mavi İHA/Heli sağlam!)
{
  const eng = new CircuitEngine();
  eng.raycastCallback = makeReal3DRaycast(eng);
  eng.loadJSON(PRESETS.celikkubbe_iff_arena);
  eng.parts.get('f16_1').balloonSway = false;
  for (let i = 0; i < 120; i++) eng.step(0.025);
  assert.equal(eng.stats.enemyPopped, 1, 'Düşman F-16 imha edilmeli');
  assert.equal(eng.stats.friendlyPopped, 0, 'Dost İHA ve Helikoptere ateş edilmemeli!');
  assert.equal(eng.parts.get('uav1').balloonPopped, false);
  assert.equal(eng.parts.get('heli1').balloonPopped, false);
  console.log('[OK] Test 12: Çelikkubbe Aşama 3 IFF (Düşman imha=1, Dost imha=0)');
}

// 13. Manuel Mod (WASD + F) + Ateşe Yasak Alan Kilidi
{
  const eng = new CircuitEngine();
  eng.loadJSON(PRESETS.taragay_turret);
  const t = eng.parts.get('turret1');
  t.noFireMin = -10; t.noFireMax = 10;
  t.manualMode = true;
  t.angle = 0;
  t.manualFire = true;
  eng.step(0.016);
  assert.equal(eng.parts.get('laser1').laserOn, false, 'Manuel modda 0° yasak alanda lazer kilitli olmalı');
  t.angle = 35;
  eng.step(0.016);
  assert.equal(eng.parts.get('laser1').laserOn, true, 'Manuel modda 35° güvenli alanda lazer ateşlemeli');
  t.manualPanVel = 95;
  eng.step(0.05);
  assert.ok(t.angle > 38, `Manuel pan hızı tareti döndürmeli, gelen: ${t.angle}`);
  console.log('[OK] Test 13: Manuel mod (WASD + F) & yasak bölge donanımsal kilidi');
}

// 14. Undo Yığını (Silinen parça ve kablolar eksiksiz geri gelmeli)
{
  const eng = new CircuitEngine();
  eng.loadJSON(PRESETS.taragay_turret);
  const origParts = eng.parts.size;
  const origWires = eng.wires.size;
  eng.pushUndo();
  eng.removePart('oled1');
  assert.equal(eng.parts.size, origParts - 1);
  assert.ok(eng.wires.size < origWires);
  const ok = eng.undo();
  assert.equal(ok, true);
  assert.equal(eng.parts.size, origParts, 'Undo sonrası parça sayısı geri gelmeli');
  assert.equal(eng.wires.size, origWires, 'Undo sonrası kablo sayısı geri gelmeli');
  console.log('[OK] Test 14: Geri Al (Undo) silinen bileşeni ve kabloları kurtardı');
}

// 15. Dikey İstifleme (Lazeri ortaya, LiDAR'ın ÜSTÜNE çek — ikisi de bağlı & dönmeye devam etmeli!)
{
  const eng = new CircuitEngine();
  eng.loadJSON(PRESETS.taragay_turret);
  eng.mountPart('laser1', 'turret1', 'center');
  const lidar = eng.parts.get('lidar1');
  const laser = eng.parts.get('laser1');
  assert.equal(lidar.mountedOn, 'turret1', 'LiDAR taretten düşmemeli!');
  assert.equal(laser.mountedOn, 'turret1', 'Lazer tarete bağlı olmalı!');
  assert.equal(lidar.mountSlot, 'center');
  assert.equal(laser.mountSlot, 'center');
  assert.equal(lidar.mountTier, 0, 'LiDAR Kat 0 olmalı');
  assert.equal(laser.mountTier, 1, 'Lazer Kat 1 (üstte) olmalı');
  const [, y0] = eng.getMountLocalPos(lidar);
  const [, y1] = eng.getMountLocalPos(laser);
  assert.ok(y1 > y0 + 0.62, `Lazer LiDAR üstünde çakışmadan durmalı (y0=${y0.toFixed(2)}, y1=${y1.toFixed(2)})`);
  // Sıra değiştirme testi
  eng.moveStackOrder('laser1', -1);
  assert.equal(laser.mountTier, 0);
  assert.equal(lidar.mountTier, 1);
  eng.moveStackOrder('laser1', 1);
  assert.equal(laser.mountTier, 1);
  console.log(`[OK] Test 15: Dikey istifleme (${lidar.id} Kat0 y=${y0.toFixed(2)}, ${laser.id} Kat1 y=${y1.toFixed(2)})`);
}

// 16. İstifli Center Yuvası 2-Eksen + Dinamik Yükseklik Paralaksı (perp < 0.05!)
{
  const eng = new CircuitEngine();
  eng.raycastCallback = makeReal3DRaycast(eng);
  eng.loadJSON(PRESETS.taragay_turret);
  eng.mountPart('laser1', 'turret1', 'center'); // Stack laser on top of lidar!
  const b = eng.parts.get('balloon1');
  b.balloonSway = false;
  b.pos = [1.5, 0.25, -6.2];
  b.balloonBasePos = [1.5, 0.25, -6.2];

  let minPerp = 999;
  for (let i = 0; i < 100; i++) {
    eng.step(0.025);
    const lHit = eng.parts.get('laser1').sensorHit;
    if (lHit && lHit.perp < minPerp) minPerp = lHit.perp;
  }
  assert.ok(minPerp < 0.05, `İstifli center lazer tam merkezden vurmalı (perp < 0.05), gelen: ${minPerp.toFixed(4)}`);
  assert.equal(b.balloonPopped, true, 'İstifli lazer balonu patlatmalı');
  console.log(`[OK] Test 16: İstifli center-slot paralaks merkez vuruşu (perp=${minPerp.toFixed(4)})`);
}

// 17. Alt parçayı ayırınca üstteki otomatik Kat 0'a inmeli ve ayrılan parça y=0'a konmalı
{
  const eng = new CircuitEngine();
  eng.loadJSON(PRESETS.taragay_turret);
  eng.mountPart('laser1', 'turret1', 'center');
  eng.unmountPart('lidar1');
  assert.equal(eng.parts.get('lidar1').mountedOn, null);
  assert.equal(eng.parts.get('lidar1').pos[1], 0, 'Ayrılan parça masa yüzeyine (y=0) konmalı');
  assert.equal(eng.parts.get('laser1').mountedOn, 'turret1');
  assert.equal(eng.parts.get('laser1').mountTier, 0, 'Üstteki parça otomatik Kat 0 olmalı');
  console.log('[OK] Test 17: Alt parça ayrılınca üst kat otomatik repack edildi');
}

// 18. 5-Yuva Ray & Çoklu Taret Bağımsız Takip (2 ayrı taret + 2 ayrı MCU)
{
  const eng = new CircuitEngine();
  eng.raycastCallback = makeReal3DRaycast(eng);
  eng.addPart('smps_psu', [0, 0, 5], 0, 'psu');
  eng.addPart('stm32_f446re', [-4, 0, 2], 0, 'mA');
  eng.addPart('stm32_f446re', [4, 0, 2], 0, 'mB');
  eng.addPart('pan_tilt_turret', [-4, 0, -2], 0, 'tA', { noFireMin: -2, noFireMax: 2 });
  eng.addPart('pan_tilt_turret', [4, 0, -2], 0, 'tB', { noFireMin: -2, noFireMax: 2 });
  eng.addPart('tf02_pro', [-4, 0, -2], 0, 'lA', { mountedOn: 'tA', mountSlot: 'center' });
  eng.addPart('tf02_pro', [4, 0, -2], 0, 'lB', { mountedOn: 'tB', mountSlot: 'center' });
  eng.addPart('target_balloon', [-5.8, 0, -6.5], 0, 'bL', { balloonColor: 'red' });
  eng.addPart('target_balloon', [6.0, 0, -6.5], 0, 'bR', { balloonColor: 'red' });
  for (const id of ['mA', 'mB', 'lA', 'lB']) { eng.addWire('psu', '5V', id, '5V'); eng.addWire('psu', 'GND', id, 'GND'); }
  for (const id of ['tA', 'tB']) { eng.addWire('psu', '24V', id, '24V'); eng.addWire('psu', 'GND', id, 'GND'); }
  eng.addWire('lA', 'TX', 'mA', 'RX'); eng.addWire('mA', 'PA0', 'tA', 'PAN'); eng.addWire('mA', 'PA1', 'tA', 'TILT');
  eng.addWire('lB', 'TX', 'mB', 'RX'); eng.addWire('mB', 'PA0', 'tB', 'PAN'); eng.addWire('mB', 'PA1', 'tB', 'TILT');
  // Test 5 slots on tA
  eng.addPart('thermal_mlx90640', [0, 0, 0], 0, 's1'); eng.mountPart('s1', 'tA', 'far_left');
  eng.addPart('rgb_neopixel', [0, 0, 0], 0, 's2'); eng.mountPart('s2', 'tA', 'far_right');
  for (let i = 0; i < 40; i++) eng.step(0.025);
  assert.ok(eng.parts.get('tA').angle < -10, `Sol taret sola dönmeli (tA=${eng.parts.get('tA').angle.toFixed(1)})`);
  assert.ok(eng.parts.get('tB').angle > 10, `Sağ taret sağa dönmeli (tB=${eng.parts.get('tB').angle.toFixed(1)})`);
  console.log(`[OK] Test 18: 5-yuva ray & bağımsız 2 taret (tA=${eng.parts.get('tA').angle.toFixed(1)}°, tB=${eng.parts.get('tB').angle.toFixed(1)}°)`);
}

// 19. 6S LiPo Deşarj & Otomatik Sigorta Aşırı Akım Atma/Reset
{
  const eng = new CircuitEngine();
  eng.addPart('lipo_6s', [0, 0, 0], 0, 'bat', { soc: 100 });
  eng.addPart('fuse_10a', [1, 0, 0], 0, 'fuse', { fuseRatingA: 1.0 });
  eng.addPart('bldc_flywheel', [2, 0, 0], 0, 'm');
  eng.addWire('bat', 'V+', 'fuse', 'IN');
  eng.addWire('fuse', 'OUT', 'm', '24V');
  eng.addWire('bat', 'GND', 'm', 'GND');
  for (let i = 0; i < 30; i++) eng.step(0.05);
  assert.equal(eng.parts.get('fuse').fuseTripped, true, '1.0A sigorta ~1.43A BLDC yükünde atmalı');
  assert.equal(eng.parts.get('m').powered, false, 'Sigorta atınca motor durmalı');
  eng.parts.get('fuse').fuseRatingA = 10.0;
  eng.parts.get('fuse').fuseTripped = false;
  eng.step(0.05);
  assert.equal(eng.parts.get('m').powered, true, 'Reset sonrası motor çalışmalı');
  assert.ok(eng.parts.get('bat').soc < 100, 'LiPo şarj yüzdesi deşarjla azalmalı');
  console.log(`[OK] Test 19: LiPo 6S deşarj (SoC=%${eng.parts.get('bat').soc.toFixed(2)}) & Sigorta koruma/reset`);
}

// 20. LoRa SX1278 Kablosuz Haberleşme (Aynı kanal geçer, farklı kanal izole!)
{
  const eng = new CircuitEngine();
  eng.loadJSON(PRESETS.lora_wireless_yki);
  eng.raycastCallback = makeReal3DRaycast(eng);
  eng.parts.get('balloon1').balloonSway = false;
  for (let i = 0; i < 35; i++) eng.step(0.03);
  const lcd = eng.parts.get('lcd1');
  assert.ok(lcd.oledLines.some(l => l.includes('YKI LORA CH1 OK')), `Aynı kanalda LCD veri almalı: ${lcd.oledLines.join(' | ')}`);
  // Kanalı değiştir -> izolasyon!
  eng.parts.get('lora_rx').rfChannel = 4;
  for (let i = 0; i < 15; i++) eng.step(0.03);
  assert.ok(lcd.oledLines.some(l => l.includes('SINYAL YOK')), `Farklı kanal izole olmalı: ${lcd.oledLines.join(' | ')}`);
  console.log('[OK] Test 20: LoRa kablosuz köprü (Kanal 1 OK, Kanal 4 izole)');
}

// 21. Balistik Mühimmat Atıcı (Parabolik mermi fiziği & balon imhası!)
{
  const eng = new CircuitEngine();
  eng.addPart('smps_psu', [0, 0, 2], 0, 'psu');
  eng.addPart('pan_tilt_turret', [0, 0, -2], 0, 't', { noFireMin: -2, noFireMax: 2 });
  eng.addPart('ballistic_launcher', [0, 0, -2], 0, 'bl', { mountedOn: 't', mountSlot: 'center' });
  eng.addPart('target_balloon', [0, 0.25, -6.0], 0, 'b', { balloonColor: 'red' });
  eng.addWire('psu', '24V', 't', '24V'); eng.addWire('psu', 'GND', 't', 'GND');
  eng.addWire('psu', '24V', 'bl', '24V'); eng.addWire('psu', 'GND', 'bl', 'GND');
  eng.addWire('psu', '5V', 'bl', 'TTL');
  // Aim turret straight at balloon with exact gravity drop compensation:
  // muzzle y≈1.69, target center y=1.20 (dist=3.35), drop≈0.28 => tilt≈-3.6°
  const t = eng.parts.get('t');
  t.manualMode = true; t.angle = 3.8; t.tiltAngle = -3.6; t.manualFire = true;
  // Move target straight along 3.8° line at z=-5.8
  eng.parts.get('b').pos = [0.22, 0.15, -5.8];
  for (let i = 0; i < 60; i++) eng.step(0.025);
  assert.equal(eng.parts.get('b').balloonPopped, true, 'Balistik mermi balonu vurup patlatmalı');
  console.log('[OK] Test 21: Balistik mermi yerçekimli parabol fiziği ile balonu vurdu');
}

// 22. Yeni Sensör/Kart/Aktüatör Doğrulaması (INA219, Thermal, GPS, Jetson, Pico, Teensy, RGB, Fan, LED Bar, LCD)
{
  const eng = new CircuitEngine();
  eng.raycastCallback = makeReal3DRaycast(eng);
  eng.addPart('smps_psu', [0, 0, 2], 0, 'psu');
  for (const id of ['ina219_sensor', 'thermal_mlx90640', 'gps_neo_m8n', 'jetson_orin_nano', 'rp2040_pico', 'teensy_41', 'rgb_neopixel', 'cooling_fan', 'led_bar_10', 'lcd_1602']) {
    eng.addPart(id, [0, 0, 0], 0, id);
    const pwr = id === 'thermal_mlx90640' ? '3V3' : '5V';
    eng.addWire('psu', pwr === '3V3' ? '5V' : '5V', id, pwr);
    eng.addWire('psu', 'GND', id, 'GND');
  }
  eng.addWire('psu', '24V', 'ina219_sensor', 'VIN+');
  eng.addWire('psu', '5V', 'rgb_neopixel', 'R');
  eng.addWire('psu', '5V', 'led_bar_10', 'IN');
  for (let i = 0; i < 20; i++) eng.step(0.03);
  assert.ok(eng.parts.get('ina219_sensor').inaData.busV >= 23.5, 'INA219 24V bara ölçmeli');
  assert.equal(eng.parts.get('rgb_neopixel').rgb[0], 1, 'RGB kırmızı kanalı yanmalı');
  assert.equal(eng.parts.get('led_bar_10').barLevel, 10, '5V sinyalde LED Bar 10/10 olmalı');
  assert.ok(eng.parts.get('cooling_fan').fanRpm > 500, 'Soğutma fanı dönmeli');
  assert.equal(eng.parts.get('jetson_orin_nano').powered, true);
  assert.equal(eng.parts.get('rp2040_pico').powered, true);
  assert.equal(eng.parts.get('teensy_41').powered, true);
  assert.equal(eng.parts.get('gps_neo_m8n').gpsFix.sats, 11);
  console.log('[OK] Test 22: 10 yeni kart/sensör/aktüatör eksiksiz çalıştı');
}

// 23. Yeni Preset: celikkubbe_ballistic_stacked Uçtan Uca
{
  const eng = new CircuitEngine();
  eng.raycastCallback = makeReal3DRaycast(eng);
  eng.loadJSON(PRESETS.celikkubbe_ballistic_stacked);
  assert.equal(eng.parts.get('lidar1').mountTier, 0);
  assert.equal(eng.parts.get('laser1').mountTier, 1);
  assert.equal(eng.globalFaults.length, 0, `Preset arızasız olmalı: ${eng.globalFaults.join(', ')}`);
  for (let i = 0; i < 120; i++) eng.step(0.025);
  assert.equal(eng.parts.get('f16_1').balloonPopped, true, 'Düşman F-16 imha edilmeli');
  assert.equal(eng.parts.get('uav1').balloonPopped, false, 'Dost İHA korunmalı');
  console.log('[OK] Test 23: celikkubbe_ballistic_stacked preset uçtan uca doğrulandı');
}

// 24. Yeni Pasif & Haberleşme: logic_shifter, can_mcp2515, capacitor_1000u, rail_mount_plate
{
  const eng = new CircuitEngine();
  eng.addPart('smps_psu', [0, 0, 0], 0, 'psu');
  eng.addPart('logic_shifter', [1, 0, 0], 0, 'ls');
  eng.addPart('capacitor_1000u', [2, 0, 0], 0, 'cap');
  eng.addPart('rail_mount_plate', [3, 0, 0], 0, 'plate');
  eng.addPart('can_mcp2515', [0, 0, 2], 0, 'canA');
  eng.addPart('can_mcp2515', [2, 0, 2], 0, 'canB');
  eng.addPart('stm32_f446re', [-2, 0, 2], 0, 'mA', { code: `api.uartSend('TX', { kind:'can', val:42 });` });
  eng.addPart('esp32_devkit', [4, 0, 2], 0, 'mB', { code: `const p = api.uartRead('RX2'); if (p) api.state.rx = p.val;` });
  eng.addWire('psu', '5V', 'ls', 'HV'); eng.addWire('psu', 'GND', 'ls', 'GND1');
  eng.addWire('psu', '24V', 'cap', '+'); eng.addWire('psu', 'GND', 'cap', '-');
  for (const id of ['canA', 'canB', 'mA', 'mB']) { eng.addWire('psu', '5V', id, '5V'); eng.addWire('psu', 'GND', id, 'GND'); }
  eng.addWire('mA', 'TX', 'canA', 'RX');
  eng.addWire('canA', 'CANH', 'canB', 'CANH');
  eng.addWire('canA', 'CANL', 'canB', 'CANL');
  eng.addWire('canB', 'TX', 'mB', 'RX2');
  for (let i = 0; i < 30; i++) eng.step(0.03);
  assert.equal(eng.parts.get('ls').powered, true);
  assert.ok(eng.parts.get('cap').capVoltage > 20, 'Kondansatör 24V civarına dolmalı');
  assert.equal(eng.parts.get('mB').userState.rx, 42, 'CAN Bus paketi ikinci MCU ya ulaşmalı');
  assert.equal(eng.parts.get('plate').powered, true);
  console.log(`[OK] Test 24: CAN Bus (rx=42), Logic Shifter, Kondansatör (${eng.parts.get('cap').capVoltage.toFixed(1)}V) & Montaj Plakası`);
}

// 25. Mekanik Boresight Sıfırlama (Kameranın üstüne takılı lazeri 10m'de kameraya sıfırla!)
{
  const eng = new CircuitEngine();
  eng.loadJSON(PRESETS.taragay_turret);
  eng.mountPart('laser1', 'turret1', 'left'); // Stack laser on top of cam1!
  eng.zeroBoresightToReference('laser1', 'cam1', 10.0);
  const cam = eng.parts.get('cam1');
  const laser = eng.parts.get('laser1');
  assert.ok(laser.mountAngles[0] < -5.0, `Üstteki lazer aşağı eğilmeli (pitch=${laser.mountAngles[0]}°)`);
  // Compare 3D ray positions at 10m (d = 10/2.2 units ahead)
  const dU = 10.0 / 2.2;
  const rCam = eng._getWorldRayForPart(cam, 'camera');
  const rLas = eng._getWorldRayForPart(laser, 'laser');
  const pCam = rCam.origin.map((v, i) => v + rCam.forward[i] * dU);
  const pLas = rLas.origin.map((v, i) => v + rLas.forward[i] * dU);
  const err = Math.hypot(pCam[0] - pLas[0], pCam[1] - pLas[1], pCam[2] - pLas[2]);
  assert.ok(err < 0.02, `10m sıfırlama noktasında kamera ve lazer ışınları kesişmeli (err=${err.toFixed(4)})`);
  console.log(`[OK] Test 25: Boresight sıfırlama (pitch=${laser.mountAngles[0]}°, 10m sapma=${err.toFixed(4)} birim)`);
}

// 26. Otonom Takip + Mekanik Boresight Birlikte (6m hedefte çift telafi OLMAMALI!)
{
  const eng = new CircuitEngine();
  eng.raycastCallback = makeReal3DRaycast(eng);
  eng.loadJSON(PRESETS.taragay_turret);
  eng.zeroBoresightToReference('laser1', 'lidar1', 10.0); // Zero laser at 10m
  const b = eng.parts.get('balloon1');
  b.balloonSway = false;
  b.pos = [1.1, 0.25, -4.7]; // ~6m away (different from 10m zero!)
  b.balloonBasePos = [1.1, 0.25, -4.7];

  let minPerp = 999;
  for (let i = 0; i < 110; i++) {
    eng.step(0.025);
    const lHit = eng.parts.get('laser1').sensorHit;
    if (lHit && lHit.perp < minPerp) minPerp = lHit.perp;
  }
  assert.ok(minPerp < 0.05, `Boresight açıkken çift telafi olmamalı (perp < 0.05), gelen: ${minPerp.toFixed(4)}`);
  assert.equal(b.balloonPopped, true, 'Balon tam merkezden vurulup patlamalı');
  console.log(`[OK] Test 26: Boresight + otonom takip çift telafisiz vuruş (perp=${minPerp.toFixed(4)})`);
}

// 27. Kamera Monoküler Mesafe (LiDAR YOK!) — Lazer kameranın tam üstünde, piksel genişliğinden mesafe ile imha!
{
  const eng = new CircuitEngine();
  eng.raycastCallback = makeReal3DRaycast(eng);
  eng.loadJSON(PRESETS.camera_mono_digital_bs);
  assert.equal([...eng.parts.values()].some(p => p.type === 'tf02_pro'), false, 'Bu sahnede LiDAR olmamalı');
  const b = eng.parts.get('balloon1');
  b.balloonSway = false;
  b.pos = [1.5, 0.35, -6.2];
  b.balloonBasePos = [1.5, 0.35, -6.2];

  let minPerp = 999;
  for (let i = 0; i < 110; i++) {
    eng.step(0.025);
    const lHit = eng.parts.get('laser1').sensorHit;
    if (lHit && lHit.perp < minPerp) minPerp = lHit.perp;
  }
  assert.ok(minPerp < 0.05, `Monoküler kamera ile lazer merkezden vurmalı (perp < 0.05), gelen: ${minPerp.toFixed(4)}`);
  assert.equal(b.balloonPopped, true, 'LiDARsız monoküler takip balonu patlatmalı');
  console.log(`[OK] Test 27: LiDARsız Monoküler Kamera takibi (perp=${minPerp.toFixed(4)}, balon imha)`);
}

// 28. Dijital Boresight setViewOffset (Üstteki lazer noktası PiP ekranının tam ortasına oturmalı!)
{
  const pw = 280, ph = 168;
  const cam = new THREE.PerspectiveCamera(48, pw / ph, 0.15, 60);
  cam.position.set(0, 1.75, -2.45);
  cam.lookAt(0, 1.75, -8.45);
  cam.updateProjectionMatrix();

  // Laser sits ~0.66 units above camera lens, aiming straight ahead at 10m (4.55 units)
  const aimPt = new THREE.Vector3(0, 1.75 + 0.66, -2.45 - 4.55);
  const rawNdc = aimPt.clone().project(cam);
  const rawIx = (rawNdc.x * 0.5 + 0.5) * pw;
  const rawIy = (-rawNdc.y * 0.5 + 0.5) * ph;
  assert.ok(Math.abs(rawIy - ph / 2) > 20, `Ham kamerada üstteki lazer merkezden >20px yukarıda olmalı (rawIy=${rawIy.toFixed(1)})`);

  const vo = computeDigitalBoresightViewOffset(pw, ph, rawIx, rawIy, 1.35);
  cam.setViewOffset(vo.fullW, vo.fullH, vo.ox, vo.oy, pw, ph);
  const bsNdc = aimPt.clone().project(cam);
  const bsIx = (bsNdc.x * 0.5 + 0.5) * pw;
  const bsIy = (-bsNdc.y * 0.5 + 0.5) * ph;
  const errPx = Math.hypot(bsIx - pw / 2, bsIy - ph / 2);
  assert.ok(errPx < 1.0, `Dijital Boresight sonrası lazer tam merkezde olmalı (<1px), gelen: ${errPx.toFixed(3)}px`);
  console.log(`[OK] Test 28: Dijital Boresight setViewOffset (${rawIy.toFixed(1)}px → ${bsIy.toFixed(1)}px, hata=${errPx.toFixed(3)}px)`);
}

// 29. Fritzing Klasik Paket Doğrulaması (16 yeni bileşenin tamamı elektriksel olarak çalışmalı!)
{
  assert.equal(CATALOG_LIST.length, 64, `Toplam katalog 64 bileşen olmalı, gelen: ${CATALOG_LIST.length}`);
  const eng = new CircuitEngine();
  eng.addPart('battery_9v', [0, 0, 0], 0, 'b9', { soc: 100 });
  eng.addPart('solar_panel', [0, 0, 2], 0, 'sol', { sunLevel: 0.75 });
  eng.addPart('slide_switch', [1, 0, 0], 0, 'sw', { slidePos: 0 });
  eng.addPart('dip_switch_4', [2, 0, 0], 0, 'dip', { dipStates: [true, false, false, false] });
  eng.addPart('npn_2n2222', [3, 0, 0], 0, 'npn');
  eng.addPart('l298n_driver', [1, 0, 2], 0, 'drv');
  eng.addPart('dc_motor', [2, 0, 2], 0, 'mot');
  eng.addPart('solenoid_valve', [3, 0, 2], 0, 'valf');
  eng.addPart('dht22_sensor', [4, 0, 0], 0, 'dht', { tempC: 27.5, humidity: 55 });
  eng.addPart('pir_hcsr501', [4, 0, 1], 0, 'pir', { pirTriggered: true });
  eng.addPart('ldr_photoresistor', [4, 0, 2], 0, 'ldr', { lightLevel: 0.8 });
  eng.addPart('mq2_gas', [5, 0, 0], 0, 'mq', { gasPpm: 550 });
  eng.addPart('seven_seg', [5, 0, 1], 0, 'seg');
  eng.addPart('joystick_ky023', [5, 0, 2], 0, 'joy', { joyX: 0.9, joyY: 0.2 });
  eng.addPart('arduino_mega', [6, 0, 0], 0, 'mega');
  eng.addPart('buck_24_5', [0, 0, 1], 0, 'buck');
  eng.addWire('b9', 'V+', 'sw', 'COM');
  eng.addWire('sw', 'A', 'buck', 'IN+');
  eng.addWire('sw', 'A', 'drv', '12V');
  eng.addWire('sw', 'A', 'valf', 'V+');
  eng.addWire('b9', 'GND', 'buck', 'IN-');
  eng.addWire('b9', 'GND', 'drv', 'GND');
  eng.addWire('b9', 'GND', 'valf', 'GND');
  eng.addWire('b9', 'GND', 'npn', 'E');
  eng.addWire('buck', 'OUT+', 'npn', 'B');
  eng.addWire('buck', 'OUT+', 'drv', 'IN1');
  eng.addWire('buck', 'OUT+', 'valf', 'SIG');
  eng.addWire('drv', 'OUT1', 'mot', 'M+');
  eng.addWire('drv', 'OUT2', 'mot', 'M-');
  for (const id of ['dht', 'pir', 'ldr', 'mq', 'seg', 'joy', 'mega']) {
    eng.addWire('buck', 'OUT+', id, '5V');
    eng.addWire('buck', 'OUT-', id, 'GND');
  }
  eng.addWire('sw', 'A', 'dip', 'A1');
  eng.addWire('dip', 'B1', 'dip', 'B2'); // connectivity sanity
  for (let i = 0; i < 20; i++) eng.step(0.03);
  assert.ok(eng.pinStates.get('sol:V+').voltage > 4.2, 'Güneş paneli 0.75 * 6V = 4.5V üretmeli');
  assert.equal(eng.parts.get('npn').npnOn, true, 'NPN Base high iken iletimde olmalı');
  assert.ok(eng.parts.get('mot').motorRpm > 400, 'L298N IN1=1 iken DC motor ileri dönmeli');
  assert.equal(eng.parts.get('mot').motorDir, 1);
  assert.equal(eng.parts.get('valf').solenoidExtended, true, 'Solenoid tetiklenince itilmeli');
  assert.equal(eng.pinStates.get('mq:DO').signal, 1, '550 ppm gazda MQ-2 DO=1 olmalı');
  assert.equal(eng.pinStates.get('pir:OUT').signal, 1, 'Tetikli PIR OUT=1 vermeli');
  assert.equal(eng.pinStates.get('ldr:OUT').signal, 0.8);
  assert.equal(eng.pinStates.get('dht:DATA').signal, 27.5);
  assert.equal(eng.pinStates.get('joy:VRX').signal, 0.9);
  assert.equal(eng.parts.get('mega').powered, true);
  // Flip slide switch to B -> disconnects buck/drv/valf from 9V battery!
  eng.parts.get('sw').slidePos = 1;
  eng.step(0.03);
  assert.equal(eng.parts.get('valf').solenoidExtended, false, 'Sürgülü anahtar B konumunda valf kapanmalı');
  console.log(`[OK] Test 29: 16 Fritzing bileşeni doğrulandı (toplam ${CATALOG_LIST.length} parça, motor=${Math.round(eng.parts.get('mot').motorRpm)} RPM)`);
}

// 30. Fritzing Klasik Kit Preset Uçtan Uca (9V Pil -> Switch -> Buck -> Nano -> L298N -> DC Motor + 7-Seg + NPN LED)
{
  const eng = new CircuitEngine();
  eng.loadJSON(PRESETS.fritzing_classic_kit);
  for (let i = 0; i < 30; i++) eng.step(0.03);
  assert.equal(eng.globalFaults.length, 0, `Preset arızasız olmalı: ${eng.globalFaults.join(', ')}`);
  assert.equal(eng.parts.get('nano1').powered, true, 'Arduino Nano enerjili olmalı');
  assert.ok(eng.parts.get('dcm1').motorRpm > 400, `DC motor dönmeli, gelen: ${eng.parts.get('dcm1').motorRpm}`);
  assert.equal(eng.parts.get('seg1').segDigit, 8, `7-Segment 0.85 joystick için 8 göstermeli, gelen: ${eng.parts.get('seg1').segDigit}`);
  assert.equal(eng.parts.get('npn1').npnOn, true, 'NPN transistör LED i yakmalı');
  assert.equal(eng.parts.get('led1').ledLevel, 1);
  console.log(`[OK] Test 30: fritzing_classic_kit preset (motor=${Math.round(eng.parts.get('dcm1').motorRpm)} RPM, 7seg=${eng.parts.get('seg1').segDigit}, arıza=0)`);
}

console.log(`TÜM v4.3 FRITZING TESTLERİ BAŞARIYLA GEÇTİ (30/30)!`);
