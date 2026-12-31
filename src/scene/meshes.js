// 48 Donanım Bileşeni için Detaylı Prosedürel Three.js 3D Modelleri (v4: 5-Yuva Ray, Riser Plakası, Yeni Kütüphane)
import * as THREE from 'three';
import { CATALOG } from '../sim/catalog.js';
import { TURRET_SLOTS } from '../sim/engine.js';

function makeSilkTexture(bgHex, title, subtitle = '', accent = '#38bdf8') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(20, 40 + i * 32);
    ctx.lineTo(140 + i * 28, 40 + i * 32);
    ctx.lineTo(170 + i * 28, 70 + i * 32);
    ctx.lineTo(490, 70 + i * 32);
    ctx.stroke();
  }

  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 46px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, c.width / 2, c.height / 2 - 4);
  if (subtitle) {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '24px Consolas, monospace';
    ctx.fillText(subtitle, c.width / 2, c.height / 2 + 40);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function pinColor(role) {
  switch (role) {
    case 'pwr_in':
    case 'pwr_out':
    case 'buck_in':
    case 'buck_out':
      return 0xef4444;
    case 'gnd':
    case 'gnd_src':
    case 'gnd_pass':
      return 0x334155;
    case 'uart_tx':
    case 'uart_rx':
      return 0xf59e0b;
    case 'i2c_sda':
      return 0x10b981;
    case 'i2c_scl':
      return 0x3b82f6;
    case 'switch':
      return 0xf97316;
    case 'diode_a':
    case 'diode_k':
      return 0xe2e8f0;
    default:
      return 0xd4af37;
  }
}

export function createPartMesh(part) {
  const def = CATALOG[part.type];
  const group = new THREE.Group();
  group.userData = { partId: part.id };

  const refs = {
    pinMeshes: new Map(),
    statusLed: null,
    faultRing: null,
    selectBox: null,
    rotor: null,
    panPivot: null,
    tiltPivot: null,
    mountAnchors: null,
    estopCap: null,
    switchLever: null,
    btnCap: null,
    potKnob: null,
    oledCtx: null,
    oledTex: null,
    ledDome: null,
    ledLight: null,
    balloonMesh: null,
    balloonString: null,
    modelGroups: null,
    modelMaterials: null,
    modelRotors: null,
    laserLens: null,
    resBands: null,
    riserPlate: null,
    fanRotor: null,
    rgbDome: null,
    rgbLight: null,
    socBar: null,
    fuseWire: null,
    barSegments: null,
    encDial: null,
    capFill: null,
    motorRotor: null,
    solenoidPlunger: null,
    slideKnob: null,
    dipLevers: null,
    segCtx: null,
    segTex: null,
    joyStick: null,
    pirDome: null,
  };

  const std = (color, rough = 0.45, metal = 0.25, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

  const addBox = (w, h, d, mat, x = 0, yBottom = 0, z = 0, parent = group) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, yBottom + h / 2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData = { partId: part.id };
    parent.add(m);
    return m;
  };

  const addCyl = (rt, rb, h, mat, x = 0, yBottom = 0, z = 0, seg = 24, parent = group) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, yBottom + h / 2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData = { partId: part.id };
    parent.add(m);
    return m;
  };

  switch (part.type) {
    case 'stm32_f446re': {
      addBox(2.2, 0.14, 1.5, std('#f8fafc', 0.55, 0.1), 0, 0, 0);
      const top = new THREE.Mesh(
        new THREE.PlaneGeometry(2.05, 1.35),
        new THREE.MeshStandardMaterial({ map: makeSilkTexture('#0f2d5e', 'STM32F446RE', 'NUCLEO-64 · 180MHz', '#60a5fa'), roughness: 0.45 })
      );
      top.rotation.x = -Math.PI / 2; top.position.y = 0.142; top.userData = { partId: part.id }; group.add(top);
      addBox(0.55, 0.08, 0.55, std('#111827', 0.35, 0.3), -0.1, 0.14, 0);
      addBox(0.28, 0.14, 0.34, std('#cbd5e1', 0.25, 0.85), -0.98, 0.14, 0);
      addBox(1.85, 0.11, 0.12, std('#1e293b', 0.5, 0.1), 0, 0.14, 0.62);
      addBox(1.25, 0.11, 0.12, std('#1e293b', 0.5, 0.1), 0, 0.14, -0.62);
      addCyl(0.08, 0.08, 0.07, std('#2563eb'), 0.72, 0.14, 0.22, 16);
      addCyl(0.08, 0.08, 0.07, std('#111827'), 0.72, 0.14, -0.22, 16);
      refs.statusLed = addCyl(0.045, 0.045, 0.05, std('#22c55e', 0.2, 0, { emissive: 0x000000 }), -0.7, 0.14, 0.3, 12);
      break;
    }

    case 'esp32_devkit': {
      addBox(1.55, 0.12, 0.92, std('#111827', 0.5, 0.15), 0, 0, 0);
      addBox(0.62, 0.11, 0.56, std('#cbd5e1', 0.25, 0.85), 0.12, 0.12, 0);
      const top = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.48),
        new THREE.MeshStandardMaterial({ map: makeSilkTexture('#cbd5e1', 'ESP32', 'WROOM-32', '#0ea5e9'), roughness: 0.3, metalness: 0.5 })
      );
      top.rotation.x = -Math.PI / 2; top.position.set(0.12, 0.232, 0); top.userData = { partId: part.id }; group.add(top);
      addBox(0.28, 0.02, 0.56, std('#0f172a', 0.4, 0.3), 0.62, 0.12, 0);
      addBox(0.22, 0.1, 0.28, std('#94a3b8', 0.3, 0.85), -0.68, 0.12, 0);
      refs.statusLed = addCyl(0.04, 0.04, 0.05, std('#38bdf8', 0.2, 0, { emissive: 0x000000 }), -0.45, 0.12, 0.18, 12);
      break;
    }

    case 'arduino_uno': {
      addBox(1.9, 0.12, 1.35, std('#0e7490', 0.45, 0.1), 0, 0, 0);
      const top = new THREE.Mesh(
        new THREE.PlaneGeometry(1.76, 1.2),
        new THREE.MeshStandardMaterial({ map: makeSilkTexture('#0c5e74', 'ARDUINO UNO', 'R3 · ATmega328P', '#67e8f9'), roughness: 0.45 })
      );
      top.rotation.x = -Math.PI / 2; top.position.y = 0.122; top.userData = { partId: part.id }; group.add(top);
      addBox(0.42, 0.24, 0.34, std('#cbd5e1', 0.25, 0.85), -0.82, 0.12, -0.25);
      addBox(0.38, 0.22, 0.28, std('#111827', 0.5, 0.1), -0.78, 0.12, 0.35);
      addBox(0.85, 0.09, 0.24, std('#18181b', 0.35, 0.2), 0.2, 0.12, 0.22);
      refs.statusLed = addCyl(0.04, 0.04, 0.05, std('#22c55e', 0.2, 0, { emissive: 0x000000 }), 0.68, 0.12, 0.0, 12);
      break;
    }

    case 'rpi5': {
      addBox(2.15, 0.12, 1.45, std('#15803d', 0.5, 0.1), 0, 0, 0);
      const top = new THREE.Mesh(
        new THREE.PlaneGeometry(1.98, 1.3),
        new THREE.MeshStandardMaterial({ map: makeSilkTexture('#14532d', 'Raspberry Pi 5', '40-PIN GPIO · SBC', '#86efac'), roughness: 0.45 })
      );
      top.rotation.x = -Math.PI / 2; top.position.y = 0.122; top.userData = { partId: part.id }; group.add(top);
      addBox(0.56, 0.18, 0.56, std('#334155', 0.3, 0.8), -0.1, 0.12, 0.05);
      addBox(0.36, 0.32, 0.36, std('#cbd5e1', 0.25, 0.85), 0.9, 0.12, -0.35);
      addBox(0.36, 0.32, 0.36, std('#93c5fd', 0.25, 0.85), 0.9, 0.12, 0.12);
      addBox(0.36, 0.32, 0.3, std('#cbd5e1', 0.25, 0.85), 0.9, 0.12, 0.5);
      refs.statusLed = addCyl(0.045, 0.045, 0.05, std('#22c55e', 0.2, 0, { emissive: 0x000000 }), -0.82, 0.12, 0.42, 12);
      break;
    }

    case 'pan_tilt_turret': {
      // Stationary heavy base
      addCyl(0.98, 1.05, 0.22, std('#334155', 0.4, 0.55), 0, 0, 0, 36);
      addBox(1.4, 0.14, 1.9, std('#1e293b', 0.5, 0.3), 0, 0, 0);
      // Pan pivot rotating around Y
      const panPivot = new THREE.Group();
      panPivot.position.set(0, 0.22, 0);
      group.add(panPivot);
      addCyl(0.76, 0.82, 0.2, std('#0f172a', 0.35, 0.65), 0, 0, 0, 32, panPivot);
      // Twin side uprights
      addBox(0.28, 1.15, 0.58, std('#334155', 0.38, 0.55), -0.92, 0.16, 0, panPivot);
      addBox(0.28, 1.15, 0.58, std('#334155', 0.38, 0.55), 0.92, 0.16, 0, panPivot);
      // Tilt pivot rotating around X
      const tiltPivot = new THREE.Group();
      tiltPivot.position.set(0, 1.1, 0);
      panPivot.add(tiltPivot);
      // Wider 5-slot anodized aluminum crossbar rail (far_left, left, center, right, far_right)
      addBox(2.44, 0.14, 0.62, std('#0284c7', 0.3, 0.55), 0, -0.07, 0, tiltPivot);
      // Side uprights widened slightly to clear the 5-slot rail
      const leftUp = panPivot.children.find(c => c.position && Math.abs(c.position.x + 0.92) < 0.05);
      const rightUp = panPivot.children.find(c => c.position && Math.abs(c.position.x - 0.92) < 0.05);
      if (leftUp) leftUp.position.x = -1.26;
      if (rightUp) rightUp.position.x = 1.26;
      // Side axles
      const axle = addCyl(0.11, 0.11, 2.86, std('#cbd5e1', 0.2, 0.9), 0, -0.1, 0, 16, tiltPivot);
      axle.rotation.z = Math.PI / 2;
      axle.position.set(0, 0, 0);

      // Visual slot pads on top of crossbar
      for (const [slotName, sx] of Object.entries(TURRET_SLOTS)) {
        const padMat = std(slotName === 'center' ? '#38bdf8' : '#1e293b', 0.35, 0.6);
        addBox(0.36, 0.018, 0.44, padMat, sx, 0.068, 0, tiltPivot);
      }

      // Legacy anchors kept for backward compatibility (workbench computes exact stacked positions via tiltPivot)
      const left = new THREE.Object3D();   left.position.set(TURRET_SLOTS.left, 0.07, 0);
      const center = new THREE.Object3D(); center.position.set(TURRET_SLOTS.center, 0.07, 0);
      const right = new THREE.Object3D();  right.position.set(TURRET_SLOTS.right, 0.07, 0);
      tiltPivot.add(left, center, right);

      refs.panPivot = panPivot;
      refs.tiltPivot = tiltPivot;
      refs.mountAnchors = { left, center, right };
      refs.statusLed = addCyl(0.055, 0.055, 0.05, std('#22c55e', 0.2, 0, { emissive: 0x000000 }), 0.62, 0.2, 0.58, 12, panPivot);
      break;
    }

    case 'tf02_pro': {
      addBox(1.15, 0.58, 0.62, std('#1e293b', 0.4, 0.35), 0, 0, 0);
      addBox(1.06, 0.06, 0.54, std('#0284c7', 0.35, 0.4), 0, 0.58, 0);
      const lensMat = std('#0f172a', 0.08, 0.9, { emissive: 0x0284c7, emissiveIntensity: 0.4 });
      const l1 = addCyl(0.18, 0.18, 0.08, lensMat, -0.25, 0.22, -0.32, 24);
      const l2 = addCyl(0.18, 0.18, 0.08, lensMat, 0.25, 0.22, -0.32, 24);
      l1.rotation.x = Math.PI / 2; l2.rotation.x = Math.PI / 2;
      l1.position.y = 0.29; l2.position.y = 0.29;
      refs.statusLed = addCyl(0.04, 0.04, 0.04, std('#38bdf8', 0.2, 0, { emissive: 0x000000 }), 0.42, 0.64, 0.16, 12);
      break;
    }

    case 'ov9782_cam': {
      addBox(0.85, 0.7, 0.5, std('#111827', 0.45, 0.3), 0, 0, 0.05);
      const barrel = addCyl(0.22, 0.26, 0.34, std('#27272a', 0.28, 0.75), 0, 0.18, -0.24, 24);
      barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.36, -0.3);
      const glass = addCyl(0.16, 0.16, 0.04, std('#6366f1', 0.05, 0.9, { emissive: 0x312e81, emissiveIntensity: 0.45 }), 0, 0.34, -0.47, 24);
      glass.rotation.x = Math.PI / 2; glass.position.set(0, 0.36, -0.47);
      refs.statusLed = addCyl(0.04, 0.04, 0.04, std('#818cf8', 0.2, 0, { emissive: 0x000000 }), 0.28, 0.7, 0.1, 12);
      break;
    }

    case 'hcsr04': {
      addBox(1.1, 0.48, 0.12, std('#1d4ed8', 0.45, 0.2), 0, 0.02, 0);
      const cone1 = addCyl(0.19, 0.19, 0.28, std('#cbd5e1', 0.2, 0.85), -0.3, 0.1, -0.14, 24);
      const cone2 = addCyl(0.19, 0.19, 0.28, std('#cbd5e1', 0.2, 0.85), 0.3, 0.1, -0.14, 24);
      cone1.rotation.x = Math.PI / 2; cone2.rotation.x = Math.PI / 2;
      cone1.position.y = 0.28; cone2.position.y = 0.28;
      refs.statusLed = addCyl(0.035, 0.035, 0.04, std('#38bdf8', 0.2, 0, { emissive: 0x000000 }), 0, 0.5, 0, 12);
      break;
    }

    case 'mpu6050': {
      addBox(0.7, 0.12, 0.55, std('#1e40af', 0.4, 0.2), 0, 0, 0);
      addBox(0.22, 0.06, 0.22, std('#111827', 0.35, 0.3), 0, 0.12, 0.04);
      refs.statusLed = addCyl(0.035, 0.035, 0.04, std('#22c55e', 0.2, 0, { emissive: 0x000000 }), 0.24, 0.12, 0.14, 12);
      break;
    }

    case 'limit_switch': {
      addBox(0.72, 0.28, 0.42, std('#1f2937', 0.5, 0.2), 0, 0, 0);
      const leverGroup = new THREE.Group();
      leverGroup.position.set(-0.28, 0.29, 0);
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.16), std('#cbd5e1', 0.25, 0.9));
      lever.position.set(0.31, 0.06, 0);
      lever.userData = { partId: part.id, interact: 'limit_switch' };
      leverGroup.add(lever); leverGroup.rotation.z = 0.22; group.add(leverGroup);
      refs.switchLever = leverGroup;
      break;
    }

    case 'nema17_closed': {
      addBox(1.06, 0.86, 1.06, std('#18181b', 0.4, 0.45), 0, 0.1, 0);
      addBox(1.1, 0.1, 1.1, std('#3f3f46', 0.35, 0.65), 0, 0.0, 0);
      addBox(0.9, 0.14, 0.9, std('#0284c7', 0.35, 0.4), 0, 0.96, 0);
      const rotor = new THREE.Group(); rotor.position.set(0, 1.1, 0);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.26, 20), std('#e2e8f0', 0.2, 0.9));
      shaft.position.y = 0.13;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.95), std('#38bdf8', 0.3, 0.4));
      arm.position.set(0, 0.26, -0.35);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.18), std('#ef4444', 0.3, 0.2));
      tip.position.set(0, 0.27, -0.78);
      rotor.add(shaft, arm, tip); group.add(rotor); refs.rotor = rotor;
      refs.statusLed = addCyl(0.045, 0.045, 0.05, std('#22c55e', 0.2, 0, { emissive: 0x000000 }), 0.34, 0.96, 0.34, 12);
      break;
    }

    case 'tmc2209': {
      addBox(0.85, 0.12, 0.68, std('#312e81', 0.45, 0.2), 0, 0, 0);
      for (let i = -2; i <= 2; i++) addBox(0.04, 0.22, 0.44, std('#60a5fa', 0.25, 0.85), i * 0.1, 0.12, 0);
      refs.statusLed = addCyl(0.035, 0.035, 0.04, std('#a855f7', 0.2, 0, { emissive: 0x000000 }), 0.32, 0.12, 0.22, 12);
      break;
    }

    case 'servo_mg996r': {
      addBox(1.05, 0.62, 0.56, std('#27272a', 0.42, 0.35), 0, 0, 0);
      addBox(1.3, 0.08, 0.56, std('#3f3f46', 0.45, 0.4), 0, 0.44, 0);
      const rotor = new THREE.Group(); rotor.position.set(0.24, 0.62, 0);
      const gear = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 20), std('#eab308', 0.25, 0.8));
      gear.position.y = 0.05;
      const horn = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.82), std('#f8fafc', 0.35, 0.2));
      horn.position.set(0, 0.12, -0.3);
      rotor.add(gear, horn); group.add(rotor); refs.rotor = rotor;
      refs.statusLed = addCyl(0.035, 0.035, 0.04, std('#eab308', 0.2, 0, { emissive: 0x000000 }), -0.36, 0.62, 0, 12);
      break;
    }

    case 'bldc_flywheel': {
      addCyl(0.46, 0.48, 0.24, std('#27272a', 0.4, 0.5), 0, 0, 0, 28);
      const rotor = new THREE.Group(); rotor.position.set(0, 0.24, 0);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.32, 28), std('#f97316', 0.3, 0.55));
      wheel.position.y = 0.16;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.12), std('#111827', 0.4, 0.4));
      bar.position.y = 0.34;
      rotor.add(wheel, bar); group.add(rotor); refs.rotor = rotor;
      refs.statusLed = addCyl(0.04, 0.04, 0.04, std('#f97316', 0.2, 0, { emissive: 0x000000 }), 0.34, 0.24, 0.32, 12);
      break;
    }

    case 'laser_module': {
      addBox(0.82, 0.42, 0.48, std('#18181b', 0.35, 0.7), 0, 0, 0);
      const nozzle = addCyl(0.12, 0.15, 0.22, std('#ca8a04', 0.22, 0.9), 0, 0.18, -0.26, 20);
      nozzle.rotation.x = Math.PI / 2; nozzle.position.set(0, 0.24, -0.34);
      refs.laserLens = addCyl(0.075, 0.075, 0.04, std('#ef4444', 0.1, 0, { emissive: 0x450a0a }), 0, 0.24, -0.45, 16);
      refs.laserLens.rotation.x = Math.PI / 2; refs.laserLens.position.set(0, 0.24, -0.45);
      refs.statusLed = addCyl(0.04, 0.04, 0.04, std('#ef4444', 0.2, 0, { emissive: 0x000000 }), 0.28, 0.42, 0.1, 12);
      break;
    }

    case 'smps_psu': {
      addBox(1.85, 0.72, 1.15, std('#64748b', 0.32, 0.78), 0, 0, 0);
      const top = new THREE.Mesh(
        new THREE.PlaneGeometry(1.65, 0.96),
        new THREE.MeshStandardMaterial({ map: makeSilkTexture('#334155', 'SMPS 24V / 5V', '220VAC -> DC · 10A MAX', '#f59e0b'), roughness: 0.35, metalness: 0.5 })
      );
      top.rotation.x = -Math.PI / 2; top.position.y = 0.722; top.userData = { partId: part.id }; group.add(top);
      addBox(1.3, 0.24, 0.18, std('#111827', 0.5, 0.1), 0, 0.06, 0.58);
      refs.statusLed = addCyl(0.06, 0.06, 0.06, std('#22c55e', 0.2, 0, { emissive: 0x000000 }), 0.7, 0.72, 0.34, 14);
      break;
    }

    case 'buck_24_5': {
      addBox(1.05, 0.12, 0.72, std('#065f46', 0.45, 0.15), 0, 0, 0);
      addBox(0.32, 0.22, 0.32, std('#334155', 0.35, 0.6), -0.1, 0.12, 0);
      addCyl(0.11, 0.11, 0.22, std('#1e3a8a', 0.3, 0.5), 0.32, 0.12, -0.12, 16);
      addCyl(0.11, 0.11, 0.22, std('#1e3a8a', 0.3, 0.5), -0.36, 0.12, 0.12, 16);
      refs.statusLed = addCyl(0.04, 0.04, 0.04, std('#10b981', 0.2, 0, { emissive: 0x000000 }), 0.34, 0.12, 0.2, 12);
      break;
    }

    case 'estop_button': {
      addBox(0.95, 0.52, 0.95, std('#eab308', 0.4, 0.1), 0, 0, 0);
      addCyl(0.24, 0.26, 0.12, std('#111827', 0.4, 0.2), 0, 0.52, 0, 24);
      const cap = addCyl(0.36, 0.3, 0.28, std('#dc2626', 0.25, 0.15, { emissive: 0x450a0a, emissiveIntensity: 0.2 }), 0, 0.64, 0, 28);
      cap.userData = { partId: part.id, interact: 'estop' };
      refs.estopCap = cap;
      break;
    }

    case 'relay_1ch': {
      addBox(1.15, 0.12, 0.8, std('#1e3a8a', 0.45, 0.15), 0, 0, 0);
      addBox(0.62, 0.42, 0.46, std('#0284c7', 0.35, 0.15), 0, 0.12, 0);
      refs.statusLed = addCyl(0.04, 0.04, 0.04, std('#ef4444', 0.2, 0, { emissive: 0x000000 }), 0.44, 0.12, 0.22, 12);
      break;
    }

    case 'mosfet_switch': {
      addBox(0.9, 0.12, 0.66, std('#0f172a', 0.45, 0.2), 0, 0, 0);
      addBox(0.42, 0.3, 0.16, std('#18181b', 0.35, 0.3), 0, 0.12, -0.05);
      addBox(0.42, 0.38, 0.06, std('#cbd5e1', 0.2, 0.9), 0, 0.12, -0.16); // heatsink tab
      refs.statusLed = addCyl(0.04, 0.04, 0.04, std('#14b8a6', 0.2, 0, { emissive: 0x000000 }), 0.3, 0.12, 0.16, 12);
      break;
    }

    case 'breadboard': {
      addBox(2.4, 0.14, 1.35, std('#e2e8f0', 0.55, 0.05), 0, 0, 0);
      // Center trough
      addBox(2.26, 0.02, 0.1, std('#94a3b8', 0.6, 0.1), 0, 0.14, 0.02);
      // Red/Blue power rails
      addBox(2.26, 0.015, 0.035, std('#ef4444', 0.4, 0.1), 0, 0.14, 0.62);
      addBox(2.26, 0.015, 0.035, std('#2563eb', 0.4, 0.1), 0, 0.14, 0.42);
      // Bus labels
      addBox(2.26, 0.01, 0.26, std('#cbd5e1', 0.55, 0.05), 0, 0.14, -0.45);
      break;
    }

    case 'resistor_220': {
      const lead = addCyl(0.022, 0.022, 0.72, std('#cbd5e1', 0.25, 0.9), 0, 0.12, 0, 12);
      lead.rotation.z = Math.PI / 2; lead.position.set(0, 0.14, 0);
      const body = addCyl(0.08, 0.08, 0.36, std('#d6bc8b', 0.45, 0.1), 0, 0.14, 0, 18);
      body.rotation.z = Math.PI / 2; body.position.set(0, 0.14, 0);
      const b1 = addCyl(0.084, 0.084, 0.04, std('#dc2626'), -0.1, 0.14, 0, 18);
      const b2 = addCyl(0.084, 0.084, 0.04, std('#dc2626'), -0.02, 0.14, 0, 18);
      const b3 = addCyl(0.084, 0.084, 0.04, std('#78350f'), 0.06, 0.14, 0, 18);
      b1.rotation.z = Math.PI / 2; b2.rotation.z = Math.PI / 2; b3.rotation.z = Math.PI / 2;
      b1.position.set(-0.1, 0.14, 0); b2.position.set(-0.02, 0.14, 0); b3.position.set(0.06, 0.14, 0);
      refs.resBands = [b1, b2, b3];
      break;
    }

    case 'push_button': {
      addBox(0.64, 0.22, 0.64, std('#334155', 0.45, 0.25), 0, 0, 0);
      const cap = addCyl(0.19, 0.21, 0.18, std('#0ea5e9', 0.3, 0.2), 0, 0.22, 0, 20);
      cap.userData = { partId: part.id, interact: 'push_button' };
      refs.btnCap = cap;
      break;
    }

    case 'diode_1n4007': {
      const lead = addCyl(0.022, 0.022, 0.72, std('#cbd5e1', 0.25, 0.9), 0, 0.14, 0, 12);
      lead.rotation.z = Math.PI / 2; lead.position.set(0, 0.14, 0);
      const body = addCyl(0.09, 0.09, 0.36, std('#18181b', 0.35, 0.3), 0, 0.14, 0, 18);
      body.rotation.z = Math.PI / 2; body.position.set(0, 0.14, 0);
      // Silver cathode band on +X side (matches CATHODE pin at +0.34)
      const band = addCyl(0.093, 0.093, 0.06, std('#e2e8f0', 0.2, 0.8), 0.12, 0.14, 0, 18);
      band.rotation.z = Math.PI / 2; band.position.set(0.12, 0.14, 0);
      break;
    }

    case 'oled_i2c': {
      addBox(1.22, 0.14, 0.95, std('#0f172a', 0.4, 0.2), 0, 0, 0);
      const canvas = document.createElement('canvas');
      canvas.width = 256; canvas.height = 128;
      const ctx = canvas.getContext('2d');
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.06, 0.58),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      screen.rotation.x = -Math.PI / 2; screen.position.set(0, 0.145, -0.06);
      screen.userData = { partId: part.id }; group.add(screen);
      refs.oledCtx = ctx; refs.oledTex = tex;
      break;
    }

    case 'led_indicator': {
      addBox(0.55, 0.12, 0.55, std('#1e293b', 0.45, 0.2), 0, 0, 0);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.0, roughness: 0.18, transparent: true, opacity: 0.92 })
      );
      dome.position.y = 0.12; dome.userData = { partId: part.id }; group.add(dome);
      const light = new THREE.PointLight(0x22c55e, 0, 4.5);
      light.position.set(0, 0.55, 0); group.add(light);
      refs.ledDome = dome; refs.ledLight = light;
      break;
    }

    case 'buzzer_active': {
      addCyl(0.3, 0.3, 0.36, std('#09090b', 0.35, 0.25), 0, 0, 0, 24);
      addCyl(0.08, 0.08, 0.04, std('#f59e0b', 0.3, 0.6), 0, 0.36, 0, 16);
      refs.statusLed = addCyl(0.04, 0.04, 0.04, std('#f59e0b', 0.2, 0, { emissive: 0x000000 }), 0.18, 0.36, 0.12, 12);
      break;
    }

    case 'potentiometer': {
      addBox(0.76, 0.16, 0.72, std('#0f766e', 0.45, 0.2), 0, 0, 0);
      const knob = new THREE.Group(); knob.position.set(0, 0.16, 0);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.34, 24), std('#1e293b', 0.35, 0.3));
      body.position.y = 0.17;
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.2), std('#38bdf8', 0.2, 0.2));
      tick.position.set(0, 0.35, -0.1);
      knob.add(body, tick); group.add(knob); refs.potKnob = knob;
      break;
    }

    case 'target_balloon': {
      addCyl(0.34, 0.4, 0.12, std('#334155', 0.5, 0.4), 0, 0, 0, 20);
      const str = addCyl(0.015, 0.015, 0.52, std('#e2e8f0', 0.6, 0.1), 0, 0.12, 0, 8);
      const bColor = part.balloonColor === 'blue' ? 0x2563eb : 0xef4444;
      const balloon = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 28, 24),
        new THREE.MeshStandardMaterial({ color: bColor, roughness: 0.22, metalness: 0.08, emissive: bColor, emissiveIntensity: 0.08 })
      );
      balloon.position.set(0, 1.05, 0);
      balloon.castShadow = true;
      balloon.userData = { partId: part.id, isBalloonTarget: true };
      group.add(balloon);

      // Shared aircraft IFF material (red = enemy, blue = friendly)
      const bodyMat = std(bColor, 0.32, 0.35, { emissive: bColor, emissiveIntensity: 0.08 });
      const darkMat = std('#0f172a', 0.35, 0.5);
      const modelRotors = [];

      // Tether from balloon top to aircraft model
      const tether = addCyl(0.012, 0.012, 0.34, std('#cbd5e1', 0.6, 0.1), 0, 1.5, 0, 8);

      // --- F-16 Fighter Jet Model ---
      const f16 = new THREE.Group();
      f16.position.set(0, 1.92, 0);
      const fBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.25, 14), bodyMat);
      fBody.rotation.x = Math.PI / 2; fBody.userData = { partId: part.id };
      const fNose = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 14), bodyMat);
      fNose.rotation.x = Math.PI / 2; fNose.position.z = 0.8; fNose.userData = { partId: part.id };
      const fCanopy = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.34), std('#38bdf8', 0.1, 0.8));
      fCanopy.position.set(0, 0.11, 0.22); fCanopy.userData = { partId: part.id };
      const fWing = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.04, 0.42), bodyMat);
      fWing.position.set(0, 0, -0.08); fWing.userData = { partId: part.id };
      const fTail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.28), bodyMat);
      fTail.position.set(0, 0.2, -0.48); fTail.userData = { partId: part.id };
      const fStab = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.035, 0.2), bodyMat);
      fStab.position.set(0, 0, -0.52); fStab.userData = { partId: part.id };
      f16.add(fBody, fNose, fCanopy, fWing, fTail, fStab);
      f16.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData = { partId: part.id }; } });
      group.add(f16);

      // --- Helicopter Model ---
      const heli = new THREE.Group();
      heli.position.set(0, 1.92, 0);
      const hCab = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.72), bodyMat);
      const hWin = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.22), std('#38bdf8', 0.12, 0.7));
      hWin.position.set(0, 0.05, 0.3);
      const hBoom = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.72), bodyMat);
      hBoom.position.set(0, 0.04, -0.68);
      const hTailFin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.16), bodyMat);
      hTailFin.position.set(0, 0.14, -1.0);
      const hSkidL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.68), darkMat); hSkidL.position.set(-0.2, -0.22, 0);
      const hSkidR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.68), darkMat); hSkidR.position.set(0.2, -0.22, 0);
      const hMast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 10), darkMat); hMast.position.set(0, 0.24, 0);
      const mainRotor = new THREE.Group(); mainRotor.position.set(0, 0.34, 0);
      const blade1 = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.025, 0.09), darkMat);
      const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 1.38), darkMat);
      mainRotor.add(blade1, blade2);
      modelRotors.push(mainRotor);
      heli.add(hCab, hWin, hBoom, hTailFin, hSkidL, hSkidR, hMast, mainRotor);
      heli.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData = { partId: part.id }; } });
      group.add(heli);

      // --- Quadcopter UAV Model ---
      const uav = new THREE.Group();
      uav.position.set(0, 1.9, 0);
      const uBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.32), bodyMat);
      const arm1 = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.045, 0.06), darkMat); arm1.rotation.y = Math.PI / 4;
      const arm2 = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.045, 0.06), darkMat); arm2.rotation.y = -Math.PI / 4;
      uav.add(uBody, arm1, arm2);
      for (const [rx, rz] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 12), bodyMat);
        pod.position.set(rx, 0.04, rz);
        const rGrp = new THREE.Group(); rGrp.position.set(rx, 0.1, rz);
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.015, 0.045), darkMat);
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.015, 0.42), darkMat);
        rGrp.add(b, b2);
        uav.add(pod, rGrp);
        modelRotors.push(rGrp);
      }
      uav.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData = { partId: part.id }; } });
      group.add(uav);

      refs.balloonMesh = balloon;
      refs.balloonString = str;
      refs.modelTether = tether;
      refs.modelGroups = { f16, helicopter: heli, uav };
      refs.modelMaterials = [bodyMat];
      refs.modelRotors = modelRotors;
      break;
    }

    // ======================= v4 YENİ 3D BİLEŞENLER =======================
    case 'jetson_orin_nano': {
      addBox(2.25, 0.14, 1.55, std('#14532d', 0.45, 0.15), 0, 0, 0);
      addBox(1.45, 0.28, 1.15, std('#1e293b', 0.3, 0.72), -0.1, 0.14, 0);
      for (let i = -5; i <= 5; i++) addBox(0.05, 0.08, 1.12, std('#475569', 0.3, 0.8), -0.1 + i * 0.12, 0.42, 0);
      const fanGrp = new THREE.Group(); fanGrp.position.set(-0.1, 0.52, 0);
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.025, 0.11), std('#84cc16', 0.3, 0.3));
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.68), std('#84cc16', 0.3, 0.3));
      fanGrp.add(b1, b2); group.add(fanGrp); refs.fanRotor = fanGrp;
      const lbl = new THREE.Mesh(
        new THREE.PlaneGeometry(0.58, 0.9),
        new THREE.MeshStandardMaterial({ map: makeSilkTexture('#052e16', 'ORIN', '40 TOPS', '#84cc16'), roughness: 0.45 })
      );
      lbl.rotation.x = -Math.PI / 2; lbl.position.set(0.78, 0.145, 0); group.add(lbl);
      refs.statusLed = addCyl(0.045, 0.045, 0.05, std('#84cc16', 0.2, 0, { emissive: 0x000000 }), 0.92, 0.14, 0.52, 12);
      break;
    }

    case 'rp2040_pico': {
      addBox(1.45, 0.1, 0.68, std('#065f46', 0.45, 0.12), 0, 0, 0);
      const top = new THREE.Mesh(
        new THREE.PlaneGeometry(1.32, 0.58),
        new THREE.MeshStandardMaterial({ map: makeSilkTexture('#047857', 'PICO', 'RP2040', '#6ee7b7'), roughness: 0.45 })
      );
      top.rotation.x = -Math.PI / 2; top.position.y = 0.102; group.add(top);
      addBox(0.22, 0.08, 0.24, std('#cbd5e1', 0.25, 0.85), -0.62, 0.1, 0);
      addBox(0.22, 0.04, 0.22, std('#111827', 0.35, 0.3), 0.0, 0.1, 0);
      refs.statusLed = addCyl(0.035, 0.035, 0.04, std('#34d399', 0.2, 0, { emissive: 0x000000 }), 0.45, 0.1, 0, 12);
      break;
    }

    case 'teensy_41': {
      addBox(1.75, 0.1, 0.72, std('#064e3b', 0.45, 0.15), 0, 0, 0);
      const top = new THREE.Mesh(
        new THREE.PlaneGeometry(1.6, 0.62),
        new THREE.MeshStandardMaterial({ map: makeSilkTexture('#022c22', 'TEENSY 4.1', '600 MHz M7', '#22c55e'), roughness: 0.45 })
      );
      top.rotation.x = -Math.PI / 2; top.position.y = 0.102; group.add(top);
      addBox(0.24, 0.09, 0.26, std('#cbd5e1', 0.25, 0.85), -0.78, 0.1, 0);
      addBox(0.32, 0.06, 0.34, std('#94a3b8', 0.3, 0.8), 0.68, 0.1, 0);
      refs.statusLed = addCyl(0.038, 0.038, 0.04, std('#f97316', 0.2, 0, { emissive: 0x000000 }), -0.45, 0.1, 0.18, 12);
      break;
    }

    case 'thermal_mlx90640': {
      addBox(0.8, 0.52, 0.46, std('#7c2d12', 0.4, 0.3), 0, 0, 0.04);
      const lens = addCyl(0.18, 0.21, 0.2, std('#d97706', 0.2, 0.85), 0, 0.16, -0.22, 22);
      lens.rotation.x = Math.PI / 2; lens.position.set(0, 0.28, -0.24);
      const glass = addCyl(0.13, 0.13, 0.04, std('#f59e0b', 0.1, 0.9, { emissive: 0x9a3412, emissiveIntensity: 0.5 }), 0, 0.28, -0.35, 20);
      glass.rotation.x = Math.PI / 2; glass.position.set(0, 0.28, -0.35);
      refs.statusLed = addCyl(0.038, 0.038, 0.04, std('#fb923c', 0.2, 0, { emissive: 0x000000 }), 0.26, 0.52, 0.12, 12);
      break;
    }

    case 'gps_neo_m8n': {
      addBox(0.78, 0.12, 0.78, std('#1e293b', 0.45, 0.2), 0, 0, 0);
      addBox(0.54, 0.12, 0.54, std('#e2e8f0', 0.35, 0.15), 0, 0.12, -0.02);
      addCyl(0.05, 0.05, 0.02, std('#f59e0b', 0.3, 0.8), 0, 0.24, -0.02, 14);
      refs.statusLed = addCyl(0.035, 0.035, 0.04, std('#38bdf8', 0.2, 0, { emissive: 0x000000 }), 0.28, 0.12, 0.28, 12);
      break;
    }

    case 'ina219_sensor': {
      addBox(0.76, 0.12, 0.62, std('#0f172a', 0.45, 0.2), 0, 0, 0);
      addBox(0.32, 0.08, 0.18, std('#334155', 0.35, 0.5), 0, 0.12, -0.1);
      addBox(0.42, 0.14, 0.2, std('#0284c7', 0.35, 0.2), 0, 0.12, -0.22);
      refs.statusLed = addCyl(0.032, 0.032, 0.04, std('#22d3ee', 0.2, 0, { emissive: 0x000000 }), 0.26, 0.12, 0.12, 12);
      break;
    }

    case 'rotary_encoder': {
      addBox(0.62, 0.1, 0.62, std('#1e3a8a', 0.45, 0.2), 0, 0, 0);
      const dial = new THREE.Group(); dial.position.set(0, 0.1, 0);
      const mag = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.1, 20), std('#cbd5e1', 0.2, 0.9));
      mag.position.y = 0.05;
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.22), std('#38bdf8'));
      tick.position.set(0, 0.11, -0.08);
      dial.add(mag, tick); group.add(dial); refs.encDial = dial;
      break;
    }

    case 'ballistic_launcher': {
      addBox(0.92, 0.36, 0.66, std('#27272a', 0.4, 0.55), 0, 0, 0.08);
      addBox(0.46, 0.22, 0.36, std('#f59e0b', 0.35, 0.35), 0, 0.36, 0.1); // ammo hopper
      const bL = addCyl(0.075, 0.085, 0.52, std('#94a3b8', 0.2, 0.9), -0.18, 0.26, -0.34, 16);
      const bR = addCyl(0.075, 0.085, 0.52, std('#94a3b8', 0.2, 0.9), 0.18, 0.26, -0.34, 16);
      bL.rotation.x = Math.PI / 2; bL.position.set(-0.18, 0.3, -0.32);
      bR.rotation.x = Math.PI / 2; bR.position.set(0.18, 0.3, -0.32);
      refs.statusLed = addCyl(0.04, 0.04, 0.04, std('#f59e0b', 0.2, 0, { emissive: 0x000000 }), 0.32, 0.36, 0.22, 12);
      break;
    }

    case 'cooling_fan': {
      addBox(0.76, 0.24, 0.76, std('#0f172a', 0.45, 0.3), 0, 0, 0);
      addCyl(0.32, 0.32, 0.04, std('#1e293b', 0.5, 0.2), 0, 0.24, 0, 24);
      const fRot = new THREE.Group(); fRot.position.set(0, 0.27, 0);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 16), std('#38bdf8', 0.3, 0.5));
      fRot.add(hub);
      for (let i = 0; i < 5; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.015, 0.09), std('#cbd5e1', 0.35, 0.4));
        const a = (i / 5) * Math.PI * 2;
        blade.position.set(Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18);
        blade.rotation.y = -a;
        fRot.add(blade);
      }
      group.add(fRot); refs.fanRotor = fRot;
      break;
    }

    case 'rgb_neopixel': {
      addBox(0.64, 0.12, 0.64, std('#1e1b4b', 0.45, 0.2), 0, 0, 0);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.18 })
      );
      dome.position.y = 0.12; dome.userData = { partId: part.id }; group.add(dome);
      const light = new THREE.PointLight(0xffffff, 0, 5.0);
      light.position.set(0, 0.55, 0); group.add(light);
      refs.rgbDome = dome; refs.rgbLight = light;
      break;
    }

    case 'lipo_6s': {
      addBox(1.9, 0.66, 1.0, std('#1d4ed8', 0.38, 0.2), 0, 0, 0);
      const top = new THREE.Mesh(
        new THREE.PlaneGeometry(1.72, 0.8),
        new THREE.MeshStandardMaterial({ map: makeSilkTexture('#1e3a8a', '6S LiPo 22.2V', '5000mAh · 100C', '#facc15'), roughness: 0.35 })
      );
      top.rotation.x = -Math.PI / 2; top.position.y = 0.662; top.userData = { partId: part.id, interact: 'lipo' }; group.add(top);
      // Dynamic SoC charge bar
      addBox(1.4, 0.04, 0.12, std('#0f172a'), 0, 0.665, 0.34);
      const socBar = addBox(1.36, 0.05, 0.09, std('#22c55e', 0.2, 0, { emissive: 0x16a34a, emissiveIntensity: 0.7 }), 0, 0.67, 0.34);
      refs.socBar = socBar;
      break;
    }

    case 'fuse_10a': {
      addBox(0.82, 0.16, 0.52, std('#3f3f46', 0.45, 0.3), 0, 0, 0);
      const capL = addCyl(0.11, 0.11, 0.16, std('#cbd5e1', 0.2, 0.9), -0.24, 0.16, 0, 14);
      const capR = addCyl(0.11, 0.11, 0.16, std('#cbd5e1', 0.2, 0.9), 0.24, 0.16, 0, 14);
      capL.rotation.z = Math.PI / 2; capL.position.set(-0.24, 0.24, 0);
      capR.rotation.z = Math.PI / 2; capR.position.set(0.24, 0.24, 0);
      const glass = addCyl(0.095, 0.095, 0.36, std('#e0f2fe', 0.08, 0.1, { transparent: true, opacity: 0.38 }), 0, 0.16, 0, 16);
      glass.rotation.z = Math.PI / 2; glass.position.set(0, 0.24, 0);
      glass.userData = { partId: part.id, interact: 'fuse' };
      const wire = addCyl(0.018, 0.018, 0.36, std('#22c55e', 0.2, 0.4, { emissive: 0x22c55e, emissiveIntensity: 0.8 }), 0, 0.24, 0, 8);
      wire.rotation.z = Math.PI / 2; wire.position.set(0, 0.24, 0);
      refs.fuseWire = wire;
      break;
    }

    case 'logic_shifter': {
      addBox(0.88, 0.1, 0.58, std('#1d4ed8', 0.45, 0.15), 0, 0, 0);
      const top = new THREE.Mesh(
        new THREE.PlaneGeometry(0.78, 0.46),
        new THREE.MeshStandardMaterial({ map: makeSilkTexture('#1e40af', '3V ↔ 5V', 'LEVEL SHIFT', '#93c5fd'), roughness: 0.45 })
      );
      top.rotation.x = -Math.PI / 2; top.position.y = 0.102; group.add(top);
      refs.statusLed = addCyl(0.032, 0.032, 0.035, std('#38bdf8', 0.2, 0, { emissive: 0x000000 }), 0.32, 0.1, 0, 10);
      break;
    }

    case 'lora_sx1278': {
      addBox(0.95, 0.14, 0.68, std('#0f172a', 0.45, 0.2), 0, 0, 0);
      addBox(0.56, 0.1, 0.46, std('#cbd5e1', 0.25, 0.85), -0.06, 0.14, 0);
      addCyl(0.035, 0.05, 1.05, std('#18181b', 0.35, 0.6), 0.36, 0.14, -0.18, 12); // SMA antenna
      addCyl(0.06, 0.06, 0.08, std('#ca8a04', 0.2, 0.9), 0.36, 0.14, -0.18, 12);
      refs.statusLed = addCyl(0.04, 0.04, 0.04, std('#a855f7', 0.2, 0, { emissive: 0x000000 }), -0.34, 0.14, 0.18, 12);
      break;
    }

    case 'can_mcp2515': {
      addBox(1.05, 0.12, 0.65, std('#1e3a8a', 0.45, 0.2), 0, 0, 0);
      addBox(0.42, 0.1, 0.24, std('#111827', 0.35, 0.3), -0.14, 0.12, 0);
      addBox(0.48, 0.16, 0.2, std('#0284c7', 0.35, 0.2), 0, 0.12, -0.22);
      refs.statusLed = addCyl(0.035, 0.035, 0.04, std('#38bdf8', 0.2, 0, { emissive: 0x000000 }), 0.34, 0.12, 0.1, 12);
      break;
    }

    case 'lcd_1602': {
      addBox(2.05, 0.18, 0.92, std('#14532d', 0.45, 0.15), 0, 0, 0);
      const canvas = document.createElement('canvas');
      canvas.width = 320; canvas.height = 128;
      const ctx = canvas.getContext('2d');
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.76, 0.56),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      screen.rotation.x = -Math.PI / 2; screen.position.set(0, 0.186, -0.05);
      screen.userData = { partId: part.id }; group.add(screen);
      refs.oledCtx = ctx; refs.oledTex = tex;
      break;
    }

    case 'led_bar_10': {
      addBox(1.35, 0.16, 0.52, std('#111827', 0.45, 0.2), 0, 0, 0);
      const segs = [];
      for (let i = 0; i < 10; i++) {
        const col = i >= 8 ? 0xef4444 : i >= 5 ? 0xf59e0b : 0x22c55e;
        const s = addBox(0.085, 0.08, 0.24, std(col, 0.2, 0, { emissive: col, emissiveIntensity: 0 }), -0.54 + i * 0.12, 0.16, -0.06);
        segs.push(s);
      }
      refs.barSegments = segs;
      break;
    }

    case 'capacitor_1000u': {
      addCyl(0.24, 0.24, 0.62, std('#1e3a8a', 0.3, 0.55), 0, 0.06, 0, 24);
      addCyl(0.21, 0.21, 0.02, std('#e2e8f0', 0.2, 0.9), 0, 0.68, 0, 20);
      const fill = addCyl(0.248, 0.248, 0.08, std('#38bdf8', 0.2, 0, { emissive: 0x38bdf8, emissiveIntensity: 0.7 }), 0, 0.08, 0, 24);
      refs.capFill = fill;
      break;
    }

    case 'rail_mount_plate': {
      addBox(3.4, 0.14, 2.2, std('#475569', 0.35, 0.78), 0, 0, 0);
      for (const [hx, hz] of [[-1.4, -0.85], [1.4, -0.85], [-1.4, 0.85], [1.4, 0.85]]) {
        addCyl(0.09, 0.09, 0.03, std('#1e293b'), hx, 0.135, hz, 12);
      }
      break;
    }

    // ======================= FRITZING KLASİK 3D MODELLER (16) =======================
    case 'arduino_nano': {
      addBox(1.52, 0.11, 0.66, std('#0e7490', 0.45, 0.12), 0, 0, 0);
      const top = new THREE.Mesh(
        new THREE.PlaneGeometry(1.38, 0.56),
        new THREE.MeshStandardMaterial({ map: makeSilkTexture('#0c5e74', 'NANO V3', 'ATmega328P', '#67e8f9'), roughness: 0.45 })
      );
      top.rotation.x = -Math.PI / 2; top.position.y = 0.112; group.add(top);
      addBox(0.24, 0.09, 0.24, std('#cbd5e1', 0.25, 0.85), -0.66, 0.11, 0);
      addBox(0.18, 0.05, 0.18, std('#111827', 0.35, 0.3), 0.05, 0.11, 0);
      refs.statusLed = addCyl(0.032, 0.032, 0.04, std('#22c55e', 0.2, 0, { emissive: 0x000000 }), 0.48, 0.11, 0, 10);
      break;
    }

    case 'arduino_mega': {
      addBox(2.55, 0.13, 1.38, std('#0e7490', 0.45, 0.12), 0, 0, 0);
      const top = new THREE.Mesh(
        new THREE.PlaneGeometry(2.38, 1.24),
        new THREE.MeshStandardMaterial({ map: makeSilkTexture('#0c5e74', 'ARDUINO MEGA', '2560 · 54 I/O', '#38bdf8'), roughness: 0.45 })
      );
      top.rotation.x = -Math.PI / 2; top.position.y = 0.132; group.add(top);
      addBox(0.42, 0.22, 0.34, std('#cbd5e1', 0.25, 0.85), -1.1, 0.13, -0.25);
      addBox(0.36, 0.2, 0.28, std('#111827', 0.5, 0.1), -1.06, 0.13, 0.34);
      addBox(0.46, 0.06, 0.46, std('#111827', 0.35, 0.3), 0.1, 0.13, 0);
      refs.statusLed = addCyl(0.042, 0.042, 0.045, std('#22c55e', 0.2, 0, { emissive: 0x000000 }), 0.9, 0.13, 0.2, 12);
      break;
    }

    case 'dht22_sensor': {
      addBox(0.66, 0.78, 0.42, std('#f1f5f9', 0.45, 0.05), 0, 0, 0);
      for (let i = 0; i < 4; i++) {
        addBox(0.46, 0.05, 0.03, std('#94a3b8', 0.5, 0.1), 0, 0.18 + i * 0.13, -0.215);
      }
      refs.statusLed = addCyl(0.03, 0.03, 0.04, std('#38bdf8', 0.2, 0, { emissive: 0x000000 }), 0.2, 0.78, 0.08, 10);
      break;
    }

    case 'pir_hcsr501': {
      addBox(0.88, 0.14, 0.88, std('#15803d', 0.45, 0.12), 0, 0, 0);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.34, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        std('#f8fafc', 0.35, 0.05, { emissive: 0x000000, emissiveIntensity: 0 })
      );
      dome.position.y = 0.14;
      dome.userData = { partId: part.id, interact: 'pir' };
      group.add(dome);
      refs.pirDome = dome;
      break;
    }

    case 'ldr_photoresistor': {
      addBox(0.56, 0.12, 0.56, std('#1e293b', 0.45, 0.2), 0, 0, 0);
      addCyl(0.18, 0.18, 0.16, std('#d97706', 0.35, 0.25), 0, 0.12, 0, 20);
      addBox(0.24, 0.02, 0.04, std('#fef08a'), 0, 0.28, -0.05);
      addBox(0.24, 0.02, 0.04, std('#fef08a'), 0, 0.28, 0.05);
      refs.statusLed = addCyl(0.03, 0.03, 0.035, std('#f59e0b', 0.2, 0, { emissive: 0x000000 }), 0.18, 0.12, 0.18, 10);
      break;
    }

    case 'mq2_gas': {
      addBox(0.88, 0.14, 0.72, std('#1e3a8a', 0.45, 0.2), 0, 0, 0);
      addCyl(0.25, 0.25, 0.48, std('#cbd5e1', 0.32, 0.85), 0, 0.14, -0.04, 24);
      addCyl(0.22, 0.22, 0.04, std('#475569', 0.5, 0.7), 0, 0.62, -0.04, 24);
      refs.statusLed = addCyl(0.036, 0.036, 0.04, std('#ef4444', 0.2, 0, { emissive: 0x000000 }), 0.3, 0.14, 0.22, 10);
      break;
    }

    case 'dc_motor': {
      const body = addCyl(0.28, 0.28, 0.72, std('#94a3b8', 0.3, 0.82), -0.06, 0.3, 0, 24);
      body.rotation.z = Math.PI / 2; body.position.set(-0.08, 0.3, 0);
      addBox(0.68, 0.08, 0.54, std('#334155', 0.5, 0.4), -0.08, 0, 0);
      const rotor = new THREE.Group(); rotor.position.set(0.36, 0.3, 0);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.22, 12), std('#e2e8f0', 0.2, 0.9));
      shaft.rotation.z = Math.PI / 2;
      const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.62, 0.1), std('#38bdf8', 0.3, 0.3));
      blade1.position.x = 0.09;
      const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.62), std('#38bdf8', 0.3, 0.3));
      blade2.position.x = 0.09;
      rotor.add(shaft, blade1, blade2); group.add(rotor); refs.motorRotor = rotor;
      break;
    }

    case 'l298n_driver': {
      addBox(1.32, 0.12, 1.15, std('#b91c1c', 0.42, 0.15), 0, 0, 0);
      addBox(0.62, 0.54, 0.42, std('#18181b', 0.35, 0.78), 0, 0.12, -0.08);
      for (let i = -2; i <= 2; i++) addBox(0.06, 0.58, 0.46, std('#334155', 0.35, 0.8), i * 0.11, 0.12, -0.08);
      addBox(0.56, 0.2, 0.22, std('#0284c7', 0.35, 0.2), -0.24, 0.12, -0.44);
      addBox(0.56, 0.2, 0.22, std('#0284c7', 0.35, 0.2), 0.34, 0.12, 0.38);
      refs.statusLed = addCyl(0.04, 0.04, 0.04, std('#ef4444', 0.2, 0, { emissive: 0x000000 }), -0.46, 0.12, 0.36, 12);
      break;
    }

    case 'solenoid_valve': {
      addBox(0.62, 0.42, 0.56, std('#1e293b', 0.4, 0.55), 0.08, 0.06, 0);
      addBox(0.86, 0.08, 0.64, std('#475569', 0.4, 0.6), 0, 0, 0);
      const plunger = addCyl(0.11, 0.11, 0.52, std('#eab308', 0.22, 0.9), -0.3, 0.26, 0, 18);
      plunger.rotation.z = Math.PI / 2; plunger.position.set(-0.28, 0.28, 0);
      refs.solenoidPlunger = plunger;
      refs.statusLed = addCyl(0.036, 0.036, 0.04, std('#f59e0b', 0.2, 0, { emissive: 0x000000 }), 0.28, 0.48, 0.16, 10);
      break;
    }

    case 'battery_9v': {
      addBox(0.82, 0.88, 0.52, std('#18181b', 0.35, 0.25), 0, 0, 0);
      addBox(0.83, 0.28, 0.53, std('#ca8a04', 0.3, 0.5), 0, 0.6, 0);
      const top = new THREE.Mesh(
        new THREE.PlaneGeometry(0.76, 0.42),
        new THREE.MeshStandardMaterial({ map: makeSilkTexture('#18181b', '9V', 'ALKALINE', '#facc15'), roughness: 0.35 })
      );
      top.rotation.x = -Math.PI / 2; top.position.y = 0.882; top.userData = { partId: part.id, interact: 'battery_9v' }; group.add(top);
      addCyl(0.08, 0.08, 0.12, std('#cbd5e1', 0.2, 0.9), -0.18, 0.88, 0, 12);
      addCyl(0.1, 0.1, 0.12, std('#94a3b8', 0.2, 0.9), 0.18, 0.88, 0, 6);
      refs.statusLed = addCyl(0.035, 0.035, 0.04, std('#22c55e', 0.2, 0, { emissive: 0x000000 }), 0, 0.88, 0.18, 10);
      break;
    }

    case 'solar_panel': {
      addBox(1.85, 0.12, 1.25, std('#cbd5e1', 0.3, 0.85), 0, 0, 0);
      const canvas = document.createElement('canvas');
      canvas.width = 256; canvas.height = 176;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#0f2d5e'; ctx.fillRect(0, 0, 256, 176);
      ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 2;
      for (let x = 32; x < 256; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 176); ctx.stroke(); }
      for (let y = 44; y < 176; y += 44) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
      const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
      const cell = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 1.12), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.15, metalness: 0.5 }));
      cell.rotation.x = -Math.PI / 2; cell.position.y = 0.124; group.add(cell);
      refs.statusLed = addCyl(0.04, 0.04, 0.04, std('#facc15', 0.2, 0, { emissive: 0x000000 }), 0.78, 0.12, 0.5, 10);
      break;
    }

    case 'slide_switch': {
      addBox(0.84, 0.18, 0.46, std('#334155', 0.45, 0.4), 0, 0, 0);
      addBox(0.56, 0.06, 0.18, std('#0f172a'), 0, 0.18, 0);
      const knob = addBox(0.22, 0.16, 0.22, std('#e2e8f0', 0.3, 0.3), -0.15, 0.2, 0);
      knob.userData = { partId: part.id, interact: 'slide_switch' };
      refs.slideKnob = knob;
      break;
    }

    case 'npn_2n2222': {
      addBox(0.64, 0.1, 0.44, std('#1e293b', 0.45, 0.2), 0, 0, 0);
      addCyl(0.16, 0.16, 0.32, std('#09090b', 0.35, 0.3), 0, 0.1, -0.04, 16);
      refs.statusLed = addCyl(0.032, 0.032, 0.035, std('#22c55e', 0.2, 0, { emissive: 0x000000 }), 0.2, 0.1, 0.12, 10);
      break;
    }

    case 'dip_switch_4': {
      addBox(1.08, 0.2, 0.66, std('#b91c1c', 0.42, 0.15), 0, 0, 0);
      const levers = [];
      for (let i = 0; i < 4; i++) {
        addBox(0.14, 0.05, 0.36, std('#450a0a'), -0.36 + i * 0.24, 0.2, 0);
        const lv = addBox(0.12, 0.09, 0.14, std('#f8fafc', 0.3, 0.2), -0.36 + i * 0.24, 0.22, 0.08);
        lv.userData = { partId: part.id, interact: `dip${i + 1}` };
        levers.push(lv);
      }
      refs.dipLevers = levers;
      break;
    }

    case 'seven_seg': {
      addBox(0.84, 0.2, 1.12, std('#111827', 0.4, 0.2), 0, 0, 0);
      const canvas = document.createElement('canvas');
      canvas.width = 128; canvas.height = 168;
      const ctx = canvas.getContext('2d');
      const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.92), new THREE.MeshBasicMaterial({ map: tex }));
      face.rotation.x = -Math.PI / 2; face.position.set(0, 0.204, -0.04); group.add(face);
      refs.segCtx = ctx; refs.segTex = tex;
      break;
    }

    case 'joystick_ky023': {
      addBox(1.05, 0.14, 1.05, std('#0f172a', 0.45, 0.2), 0, 0, 0);
      addBox(0.68, 0.24, 0.68, std('#cbd5e1', 0.3, 0.8), 0, 0.14, -0.05);
      const stick = new THREE.Group(); stick.position.set(0, 0.36, -0.05);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 12), std('#334155'));
      post.position.y = 0.15;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.14, 20), std('#1e293b', 0.35, 0.2));
      cap.position.y = 0.32; cap.userData = { partId: part.id, interact: 'joy_sw' };
      stick.add(post, cap); group.add(stick); refs.joyStick = stick;
      break;
    }
  }

  // Metallic riser spacer plate for vertically stacked turret modules (visible when mountTier > 0!)
  if (def.mountable) {
    const rw = Math.min(0.76, def.size[0] * 0.84);
    const rd = Math.min(0.56, def.size[2] * 0.84);
    const riser = new THREE.Group();
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(rw, 0.055, rd),
      std('#64748b', 0.28, 0.82)
    );
    plate.position.set(0, -0.028, 0);
    riser.add(plate);
    for (const [px, pz] of [[-rw / 2 + 0.06, -rd / 2 + 0.06], [rw / 2 - 0.06, -rd / 2 + 0.06], [-rw / 2 + 0.06, rd / 2 - 0.06], [rw / 2 - 0.06, rd / 2 - 0.06]]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.075, 8), std('#cbd5e1', 0.2, 0.9));
      bolt.position.set(px, -0.028, pz);
      riser.add(bolt);
    }
    riser.visible = Boolean(part.mountedOn && (part.mountTier || 0) > 0);
    group.add(riser);
    refs.riserPlate = riser;
  }

  // Interactive 3D pins (visual sphere + larger invisible hit-collider for effortless clicking)
  const pinGeo = new THREE.SphereGeometry(0.072, 14, 12);
  const pinHitGeo = new THREE.SphereGeometry(0.135, 10, 8);
  const pinHitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const collarGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.06, 10);
  for (const pin of def.pins) {
    const pMat = new THREE.MeshStandardMaterial({ color: pinColor(pin.role), roughness: 0.25, metalness: 0.55 });
    const pm = new THREE.Mesh(pinGeo, pMat);
    pm.position.set(pin.localPos[0], pin.localPos[1], pin.localPos[2]);
    pm.userData = { partId: part.id, pinId: pin.id, pinLabel: pin.label, pinRole: pin.role, isPin: true, visualPin: pm };
    group.add(pm);
    const hit = new THREE.Mesh(pinHitGeo, pinHitMat);
    hit.position.copy(pm.position);
    hit.userData = { partId: part.id, pinId: pin.id, pinLabel: pin.label, pinRole: pin.role, isPin: true, visualPin: pm };
    group.add(hit);
    const col = new THREE.Mesh(collarGeo, std('#94a3b8', 0.3, 0.8));
    col.position.set(pin.localPos[0], Math.max(0.03, pin.localPos[1] - 0.05), pin.localPos[2]);
    group.add(col);
    refs.pinMeshes.set(pin.id, pm);
  }

  // Selection / fault rings
  const ringR = Math.max(def.size[0], def.size[2]) * 0.65;
  const selRing = new THREE.Mesh(
    new THREE.RingGeometry(ringR - 0.04, ringR + 0.03, 40),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  selRing.rotation.x = -Math.PI / 2; selRing.position.y = 0.015; selRing.visible = false;
  group.add(selRing); refs.selectBox = selRing;

  const faultRing = new THREE.Mesh(
    new THREE.RingGeometry(ringR + 0.04, ringR + 0.13, 40),
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  faultRing.rotation.x = -Math.PI / 2; faultRing.position.y = 0.02; faultRing.visible = false;
  group.add(faultRing); refs.faultRing = faultRing;

  group.position.set(part.pos[0], part.pos[1], part.pos[2]);
  group.rotation.y = part.rotY;
  return { group, refs };
}

export function updatePartVisuals(part, refs, isSelected, time) {
  if (refs.statusLed) {
    const mat = refs.statusLed.material;
    if (part.fault) {
      mat.emissive.setHex(0xef4444);
      mat.emissiveIntensity = Math.sin(time * 12) > 0 ? 1.8 : 0.1;
    } else if (part.type === 'mosfet_switch') {
      mat.emissive.setHex(part.mosfetOn ? 0x14b8a6 : 0x000000);
      mat.emissiveIntensity = part.mosfetOn ? 1.8 : 0;
    } else if (part.type === 'pan_tilt_turret' && part.inNoFireZone) {
      mat.emissive.setHex(0xef4444);
      mat.emissiveIntensity = 1.6;
    } else if (part.powered) {
      mat.emissive.copy(mat.color);
      mat.emissiveIntensity = 1.25;
    } else {
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
    }
  }

  if (refs.selectBox) refs.selectBox.visible = Boolean(isSelected);
  if (refs.faultRing) {
    refs.faultRing.visible = Boolean(part.fault);
    if (part.fault) refs.faultRing.material.opacity = 0.45 + 0.45 * Math.abs(Math.sin(time * 8));
  }

  if (refs.estopCap) {
    refs.estopCap.position.y = part.estopPressed ? 0.65 : 0.78;
    refs.estopCap.material.emissiveIntensity = part.estopPressed ? 1.1 : 0.15;
  }
  if (refs.btnCap) {
    refs.btnCap.position.y = part.buttonPressed ? 0.23 : 0.31;
    refs.btnCap.material.color.setHex(part.buttonPressed ? 0x22c55e : 0x0ea5e9);
  }
  if (refs.switchLever) refs.switchLever.rotation.z = part.switchPressed ? 0.02 : 0.24;
  if (refs.potKnob) refs.potKnob.rotation.y = 2.1 - part.potValue * 4.2;

  if (refs.panPivot && refs.tiltPivot) {
    refs.panPivot.rotation.y = (-part.angle * Math.PI) / 180;
    refs.tiltPivot.rotation.x = (part.tiltAngle * Math.PI) / 180;
  }

  if (refs.rotor) {
    if (part.type === 'bldc_flywheel') refs.rotor.rotation.y += (part.rpm / 60) * 0.04;
    else refs.rotor.rotation.y = (-part.angle * Math.PI) / 180;
  }

  if (refs.ledDome) {
    const lvl = part.ledLevel || 0;
    refs.ledDome.material.emissiveIntensity = lvl * 2.2;
    if (refs.ledLight) refs.ledLight.intensity = lvl * 2.5;
  }

  if (refs.laserLens) refs.laserLens.material.emissiveIntensity = part.laserOn ? 2.5 : 0.12;

  if (refs.resBands) {
    const c = part.resistorOhms === 10000 ? 0xf97316 : part.resistorOhms === 1000 ? 0xdc2626 : 0x78350f;
    refs.resBands[2].material.color.setHex(c);
  }

  if (refs.balloonMesh) {
    refs.balloonMesh.visible = !part.balloonPopped;
    if (refs.balloonString) refs.balloonString.visible = !part.balloonPopped;
    const baseHex = part.balloonColor === 'blue' ? 0x2563eb : 0xef4444;
    refs.balloonMesh.material.color.setHex(baseHex);
    refs.balloonMesh.material.emissive.setHex(part.balloonHeat > 0.04 ? 0xfbbf24 : baseHex);
    refs.balloonMesh.material.emissiveIntensity = part.balloonHeat > 0.04 ? 0.4 + part.balloonHeat * 2.2 : 0.08;
    const modelKey = part.targetModel || 'balloon';
    if (refs.modelTether) refs.modelTether.visible = modelKey !== 'balloon';
    if (refs.modelGroups) {
      refs.modelGroups.f16.visible = modelKey === 'f16';
      refs.modelGroups.helicopter.visible = modelKey === 'helicopter';
      refs.modelGroups.uav.visible = modelKey === 'uav';
    }
    if (refs.modelMaterials) {
      for (const m of refs.modelMaterials) {
        m.color.setHex(baseHex);
        m.emissive.setHex(baseHex);
      }
    }
    if (refs.modelRotors && modelKey !== 'balloon' && modelKey !== 'f16') {
      for (const r of refs.modelRotors) r.rotation.y = time * 18;
    }
  }

  if (refs.riserPlate) {
    refs.riserPlate.visible = Boolean(part.mountedOn && (part.mountTier || 0) > 0);
  }
  if (refs.fanRotor) {
    const spd = part.type === 'cooling_fan' ? (part.fanRpm / 60) * 0.08 : (part.powered ? 0.22 : 0);
    refs.fanRotor.rotation.y += spd;
  }
  if (refs.encDial) {
    refs.encDial.rotation.y = (-(part.encoderAngle || 0) * Math.PI) / 180;
  }
  if (refs.rgbDome) {
    const [r, g, b] = part.rgb || [0, 0, 0];
    const col = new THREE.Color(r, g, b);
    const bright = Math.max(r, g, b);
    refs.rgbDome.material.emissive.copy(col);
    refs.rgbDome.material.emissiveIntensity = bright > 0.05 ? 2.2 : 0;
    if (refs.rgbLight) {
      refs.rgbLight.color.copy(col);
      refs.rgbLight.intensity = bright > 0.05 ? 2.6 : 0;
    }
  }
  if (refs.socBar) {
    const frac = Math.max(0.02, (part.soc ?? 100) / 100);
    refs.socBar.scale.x = frac;
    refs.socBar.position.x = -(1 - frac) * 0.68;
    const hex = frac < 0.25 ? 0xef4444 : frac < 0.55 ? 0xf59e0b : 0x22c55e;
    refs.socBar.material.color.setHex(hex);
    refs.socBar.material.emissive.setHex(hex);
  }
  if (refs.fuseWire) {
    const blown = Boolean(part.fuseTripped);
    refs.fuseWire.visible = !blown;
    refs.fuseWire.material.color.setHex(blown ? 0xef4444 : 0x22c55e);
  }
  if (refs.barSegments) {
    const lvl = part.barLevel || 0;
    refs.barSegments.forEach((seg, idx) => {
      seg.material.emissiveIntensity = idx < lvl ? 1.9 : 0.04;
    });
  }
  if (refs.capFill) {
    const frac = Math.max(0.04, Math.min(1, (part.capVoltage || 0) / 24));
    refs.capFill.scale.y = frac * 5.2;
  }
  if (refs.motorRotor) {
    refs.motorRotor.rotation.x += ((part.motorRpm || 0) / 60) * 0.06 * (part.motorDir || 1);
  }
  if (refs.solenoidPlunger) {
    refs.solenoidPlunger.position.x = part.solenoidExtended ? -0.48 : -0.28;
  }
  if (refs.slideKnob) {
    refs.slideKnob.position.x = (part.slidePos || 0) === 0 ? -0.16 : 0.16;
  }
  if (refs.dipLevers) {
    refs.dipLevers.forEach((lv, i) => {
      lv.position.z = part.dipStates?.[i] ? -0.09 : 0.09;
    });
  }
  if (refs.pirDome) {
    refs.pirDome.material.emissive.setHex(part.pirTriggered ? 0x22c55e : 0x000000);
    refs.pirDome.material.emissiveIntensity = part.pirTriggered ? 1.1 : 0;
  }
  if (refs.joyStick) {
    refs.joyStick.rotation.z = ((0.5 - (part.joyX ?? 0.5)) * 0.9);
    refs.joyStick.rotation.x = (((part.joyY ?? 0.5) - 0.5) * 0.9);
    refs.joyStick.position.y = part.joyPressed ? 0.30 : 0.36;
  }
  if (refs.segCtx && refs.segTex) {
    const ctx = refs.segCtx;
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, 128, 168);
    if (part.powered && part.segDigit >= 0) {
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 132px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(part.segDigit), 64, 92);
    } else {
      ctx.fillStyle = '#27272a';
      ctx.font = 'bold 132px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('8', 64, 92);
    }
    refs.segTex.needsUpdate = true;
  }

  if (refs.oledCtx && refs.oledTex) {
    const ctx = refs.oledCtx;
    const isLcd = part.type === 'lcd_1602';
    const cw = ctx.canvas.width;
    const ch = ctx.canvas.height;
    if (isLcd) {
      ctx.fillStyle = part.powered ? '#78b832' : '#263318';
      ctx.fillRect(0, 0, cw, ch);
      if (part.powered) {
        ctx.fillStyle = '#0c1d06';
        ctx.font = 'bold 22px Consolas, monospace';
        ctx.fillText((part.oledLines[0] || '').slice(0, 18), 12, 34);
        ctx.font = '20px Consolas, monospace';
        ctx.fillText((part.oledLines[1] || '').slice(0, 20), 12, 68);
        ctx.font = '16px Consolas, monospace';
        ctx.fillText((part.oledLines[2] || '').slice(0, 22), 12, 102);
      }
    } else {
      ctx.fillStyle = part.powered ? '#040a14' : '#020408';
      ctx.fillRect(0, 0, cw, ch);
      if (part.powered) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(0, 0, cw, 28);
        ctx.fillStyle = '#04101f';
        ctx.font = 'bold 17px Consolas, monospace';
        ctx.fillText((part.oledLines[0] || '').slice(0, 21), 8, 20);
        ctx.fillStyle = '#e0f2fe';
        ctx.font = '16px Consolas, monospace';
        for (let i = 1; i < 4; i++) {
          ctx.fillText((part.oledLines[i] || '').slice(0, 22), 8, 28 + i * 29);
        }
      }
    }
    refs.oledTex.needsUpdate = true;
  }
}
