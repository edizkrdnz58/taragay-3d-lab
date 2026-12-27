// v4 Gerçek Elektrik (Union-Find Netlist), Modüler Dikey İstifleme (Stacking),
// Çoklu Taret Bağımsız Takip, LoRa/CAN Köprüleri, LiPo/Sigorta, Balistik Mermi Fiziği
import { CATALOG } from './catalog.js';

export const TURRET_SLOTS = {
  far_left: -0.92,
  left: -0.46,
  center: 0.0,
  right: 0.46,
  far_right: 0.92,
};

export const TURRET_SLOT_LIST = ['far_left', 'left', 'center', 'right', 'far_right'];
export const RISER_HEIGHT = 0.06;

export function getRayOriginLocalY(type) {
  if (type === 'laser_module') return 0.24;
  if (type === 'ballistic_launcher') return 0.30;
  if (type === 'ov9782_cam') return 0.36;
  if (type === 'thermal_mlx90640') return 0.32;
  return 0.34;
}

class UnionFind {
  constructor() { this.parent = new Map(); }
  find(x) {
    if (!this.parent.has(x)) this.parent.set(x, x);
    let r = x;
    while (this.parent.get(r) !== r) r = this.parent.get(r);
    let cur = x;
    while (cur !== r) {
      const p = this.parent.get(cur);
      this.parent.set(cur, r);
      cur = p;
    }
    return r;
  }
  union(a, b) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}

export function pinKey(partId, pinId) {
  return `${partId}:${pinId}`;
}

export class CircuitEngine {
  constructor(opts = {}) {
    this.parts = new Map();
    this.wires = new Map();
    this.running = true;
    this.time = 0;
    this.tick = 0;
    this.nextId = 1;
    this.raycastCallback = opts.raycastCallback || null;
    this.onBalloonPop = opts.onBalloonPop || null;
    this.onFaultChange = opts.onFaultChange || null;
    this.onProjectileFire = opts.onProjectileFire || null;
    this.onRfPulse = opts.onRfPulse || null;
    this.globalFaults = [];
    this.netCount = 0;
    this.netVoltages = new Map();
    this.netSignals = new Map();
    this.netUart = new Map();
    this.netI2cOled = new Map();
    this.pinStates = new Map();
    this._mcuFuncs = new Map();
    this.totalCurrentA = 0;
    this.totalPowerW = 0;
    // Headless ballistic projectiles
    this.projectiles = [];
    // Wireless & CAN queued packets relayed across ticks
    this._lastLoraPackets = [];
    this._lastCanPackets = [];
    // Scope circular history
    this.scopeCh1 = 'stm32_1:PB0';
    this.scopeCh2 = 'turret1:@pan';
    this.scopeHistory = [];
    this._scopeSampleAcc = 0;
    // Undo stack & hit statistics
    this._undoStack = [];
    this.stats = { enemyPopped: 0, friendlyPopped: 0 };
  }

  pushUndo() {
    try {
      const snap = JSON.stringify(this.exportJSON());
      if (this._undoStack.length > 0 && this._undoStack[this._undoStack.length - 1] === snap) return;
      this._undoStack.push(snap);
      if (this._undoStack.length > 25) this._undoStack.shift();
    } catch {}
  }

  canUndo() {
    return this._undoStack.length > 0;
  }

  undo() {
    if (this._undoStack.length === 0) return false;
    const raw = this._undoStack.pop();
    try {
      const data = JSON.parse(raw);
      this.loadJSON(data, true);
      return true;
    } catch {
      return false;
    }
  }

  clear() {
    this.parts.clear();
    this.wires.clear();
    this._mcuFuncs.clear();
    this.globalFaults = [];
    this.netVoltages.clear();
    this.netSignals.clear();
    this.netUart.clear();
    this.netI2cOled.clear();
    this.pinStates.clear();
    this.projectiles = [];
    this._lastLoraPackets = [];
    this._lastCanPackets = [];
    this.scopeHistory = [];
    this.totalCurrentA = 0;
    this.totalPowerW = 0;
    this.time = 0;
    this.tick = 0;
  }

  addPart(type, pos = [0, 0, 0], rotY = 0, customId = null, extra = {}) {
    const def = CATALOG[type];
    if (!def) throw new Error(`Bilinmeyen bileşen: ${type}`);
    const id = customId || `${type}_${this.nextId++}`;
    const part = {
      id,
      type,
      pos: [...pos],
      rotY,
      powered: false,
      fault: null,
      faultMsg: '',
      draw_mA: 0,
      // Interactive state
      psuOn: extra.psuOn ?? true,
      estopPressed: extra.estopPressed ?? false,
      switchPressed: extra.switchPressed ?? false,
      buttonPressed: extra.buttonPressed ?? false,
      mosfetOn: false,
      resistorOhms: extra.resistorOhms ?? 220,
      potValue: extra.potValue ?? 0.5,
      balloonColor: extra.balloonColor ?? 'red',
      targetModel: extra.targetModel ?? 'balloon',
      balloonPopped: extra.balloonPopped ?? false,
      balloonSway: extra.balloonSway ?? false,
      balloonBasePos: [...pos],
      balloonHeat: 0,
      // Turret & modular vertical stacking
      angle: 0,
      targetAngle: 0,
      tiltAngle: 0,
      targetTiltAngle: 0,
      mountedOn: extra.mountedOn ?? null,
      mountSlot: extra.mountSlot ?? null,
      mountTier: extra.mountTier ?? 0,
      mountOffset: Array.isArray(extra.mountOffset) ? [...extra.mountOffset] : [0, 0, 0],
      mountAngles: Array.isArray(extra.mountAngles) ? [...extra.mountAngles] : [0, 0], // [pitchDeg, yawDeg]
      noFireMin: extra.noFireMin ?? -15,
      noFireMax: extra.noFireMax ?? 15,
      noSlewMin: extra.noSlewMin ?? -110,
      noSlewMax: extra.noSlewMax ?? 110,
      inNoFireZone: false,
      manualMode: extra.manualMode ?? false,
      manualPanVel: 0,
      manualTiltVel: 0,
      manualFire: false,
      // v4 hardware state
      rfChannel: extra.rfChannel ?? 1,
      lastRxPacket: null,
      lastRxChannel: null,
      lastRxTime: -99,
      soc: extra.soc ?? 100,
      fuseRatingA: extra.fuseRatingA ?? 5.0,
      fuseTripped: extra.fuseTripped ?? false,
      rgb: [0, 0, 0],
      barLevel: 0,
      capVoltage: 0,
      fanRpm: 0,
      launcherCooldown: 0,
      lastShotTime: -10,
      thermalTempC: 24.0,
      gpsFix: { lat: 40.6549, lon: 29.2769, alt: 42, sats: 11 },
      inaData: { busV: 0, currentA: 0, powerW: 0 },
      encoderAngle: 0,
      // Fritzing core pack state
      tempC: extra.tempC ?? 24.5,
      humidity: extra.humidity ?? 48,
      pirTriggered: extra.pirTriggered ?? false,
      lightLevel: extra.lightLevel ?? 0.65,
      gasPpm: extra.gasPpm ?? 180,
      sunLevel: extra.sunLevel ?? 0.85,
      slidePos: extra.slidePos ?? 0,
      dipStates: Array.isArray(extra.dipStates) ? [...extra.dipStates] : [false, false, false, false],
      npnOn: false,
      joyX: extra.joyX ?? 0.5,
      joyY: extra.joyY ?? 0.5,
      joyPressed: extra.joyPressed ?? false,
      motorRpm: 0,
      motorDir: 1,
      solenoidExtended: false,
      segDigit: 0,
      // Actuators & telemetry
      rpm: 0,
      ledLevel: 0,
      buzzerOn: false,
      laserOn: false,
      relayEnergized: false,
      distance_m: null,
      sensorHit: null,
      oledLines: ['OLED HAZIR', 'Guc bekleniyor...', '', ''],
      code: extra.code ?? def.defaultCode ?? '',
      serial: [],
      userState: {},
      pinOut: {},
    };
    this.parts.set(id, part);
    if (def.category === 'mcu') this.compileMcuCode(part.id, part.code);
    return part;
  }

  // Returns parts mounted in a specific (turretId, slot), sorted by mountTier ascending
  getSlotOccupants(turretId, slot, excludeId = null) {
    const list = [];
    for (const p of this.parts.values()) {
      if (p.mountedOn === turretId && p.mountSlot === slot && p.id !== excludeId) {
        list.push(p);
      }
    }
    list.sort((a, b) => (a.mountTier || 0) - (b.mountTier || 0) || a.id.localeCompare(b.id));
    return list;
  }

  _repackSlot(turretId, slot) {
    if (!turretId || !slot) return;
    const occ = this.getSlotOccupants(turretId, slot);
    occ.forEach((p, idx) => { p.mountTier = idx; });
  }

  // NEVER evicts existing occupants — stacks cleanly on top (tier 0, 1, 2...)
  mountPart(childId, turretId, slot = 'center') {
    const child = this.parts.get(childId);
    const turret = this.parts.get(turretId);
    if (!child || !turret || turret.type !== 'pan_tilt_turret') return false;
    if (!CATALOG[child.type]?.mountable) return false;
    if (!(slot in TURRET_SLOTS)) slot = 'center';

    const oldTurret = child.mountedOn;
    const oldSlot = child.mountSlot;

    // If moving to the same turret & slot, leave in place
    if (oldTurret === turretId && oldSlot === slot) return true;

    const occupants = this.getSlotOccupants(turretId, slot, childId);
    child.mountedOn = turretId;
    child.mountSlot = slot;
    child.mountTier = occupants.length;
    if (oldTurret && oldSlot) this._repackSlot(oldTurret, oldSlot);
    return true;
  }

  moveStackOrder(childId, delta) {
    const child = this.parts.get(childId);
    if (!child || !child.mountedOn || !child.mountSlot) return false;
    const occ = this.getSlotOccupants(child.mountedOn, child.mountSlot);
    const idx = occ.indexOf(child);
    if (idx < 0) return false;
    const targetIdx = idx + (delta >= 0 ? 1 : -1);
    if (targetIdx < 0 || targetIdx >= occ.length) return false;
    const swap = occ[targetIdx];
    occ[targetIdx] = child;
    occ[idx] = swap;
    occ.forEach((p, i) => { p.mountTier = i; });
    return true;
  }

  unmountPart(childId) {
    const child = this.parts.get(childId);
    if (!child) return;
    const oldTurretId = child.mountedOn;
    const oldSlot = child.mountSlot;
    const turret = oldTurretId ? this.parts.get(oldTurretId) : null;
    child.mountedOn = null;
    child.mountSlot = null;
    child.mountTier = 0;
    child.mountOffset = [0, 0, 0];
    child.mountAngles = [0, 0];
    // Land cleanly on bench beside turret so nothing floats or overlaps
    if (turret) {
      const slotX = TURRET_SLOTS[oldSlot] ?? 0;
      child.pos[0] = turret.pos[0] + (slotX >= 0 ? 1.9 : -1.9);
      child.pos[1] = 0;
      child.pos[2] = turret.pos[2] + 1.25;
    } else {
      child.pos[1] = 0;
    }
    if (oldTurretId && oldSlot) this._repackSlot(oldTurretId, oldSlot);
  }

  // Exact local position relative to turret tiltPivot
  getMountLocalPos(part) {
    if (!part || !part.mountedOn || !part.mountSlot) return [0, 0, 0];
    const slotX = TURRET_SLOTS[part.mountSlot] ?? 0;
    const [ox, oy, oz] = part.mountOffset || [0, 0, 0];
    const occ = this.getSlotOccupants(part.mountedOn, part.mountSlot);
    let y = 0.07; // top surface of turret crossbar
    for (const p of occ) {
      if (p.id === part.id) break;
      const h = CATALOG[p.type]?.size?.[1] ?? 0.5;
      y += h + RISER_HEIGHT;
    }
    if ((part.mountTier || 0) > 0) y += RISER_HEIGHT * 0.12;
    return [slotX + ox, y + oy, oz];
  }

  // Mechanically zeros a mounted module's ray onto a reference module on the same turret at rangeMeters
  zeroBoresightToReference(partId, refPartId, rangeMeters = 10.0) {
    const part = this.parts.get(partId);
    const ref = this.parts.get(refPartId);
    if (!part || !ref || !part.mountedOn || part.mountedOn !== ref.mountedOn) return false;
    const [px, py, pz] = this.getMountLocalPos(part);
    const [rx, ry, rz] = this.getMountLocalPos(ref);
    const partRy = getRayOriginLocalY(part.type);
    const refRy = getRayOriginLocalY(ref.type);
    const dU = Math.max(0.5, rangeMeters / 2.2);
    // Exact target point along reference optical axis (relative to part base pivot)
    const tx = rx - px;
    const ty = (ry + refRy) - py;
    const tz = (rz - 0.45 - dU) - pz; // negative Z forward
    const rad2deg = 180 / Math.PI;
    const clamp = (v) => Math.max(-12, Math.min(12, Number(v.toFixed(2))));

    // Iterate twice to account for rotated muzzle offset [0, partRy, -0.45] around module pivot
    let pitchDeg = 0;
    let yawDeg = 0;
    for (let i = 0; i < 3; i++) {
      const bp = (pitchDeg * Math.PI) / 180;
      const by = (-yawDeg * Math.PI) / 180;
      const my0 = partRy * Math.cos(bp) - (-0.45) * Math.sin(bp);
      const mz0 = partRy * Math.sin(bp) + (-0.45) * Math.cos(bp);
      const mx = mz0 * Math.sin(by);
      const mz = mz0 * Math.cos(by);
      const fwdDist = Math.max(0.2, -(tz - mz));
      pitchDeg = clamp(Math.atan2(ty - my0, fwdDist) * rad2deg);
      yawDeg = clamp(Math.atan2(tx - mx, fwdDist) * rad2deg);
    }
    part.mountAngles = [pitchDeg, yawDeg];
    return true;
  }

  removePart(id) {
    const target = this.parts.get(id);
    if (!target) return;
    const oldTurret = target.mountedOn;
    const oldSlot = target.mountSlot;

    // Unmount children if deleting a turret
    for (const p of this.parts.values()) {
      if (p.mountedOn === id) {
        p.mountedOn = null;
        p.mountSlot = null;
        p.mountTier = 0;
        p.pos[1] = 0;
      }
    }
    this.parts.delete(id);
    this._mcuFuncs.delete(id);
    if (oldTurret && oldSlot) this._repackSlot(oldTurret, oldSlot);
    for (const [wid, w] of this.wires) {
      if (w.fromPart === id || w.toPart === id) this.wires.delete(wid);
    }
  }

  addWire(fromPart, fromPin, toPart, toPin, color = '#ef4444', customId = null) {
    if (fromPart === toPart && fromPin === toPin) return null;
    if (!this.parts.has(fromPart) || !this.parts.has(toPart)) return null;
    const id = customId || `w_${this.nextId++}`;
    for (const w of this.wires.values()) {
      const same =
        (w.fromPart === fromPart && w.fromPin === fromPin && w.toPart === toPart && w.toPin === toPin) ||
        (w.fromPart === toPart && w.fromPin === toPin && w.toPart === fromPart && w.toPin === fromPin);
      if (same) return w;
    }
    const wire = { id, fromPart, fromPin, toPart, toPin, color, live: false, voltage: null, isGnd: false, short: false };
    this.wires.set(id, wire);
    return wire;
  }

  removeWire(id) {
    this.wires.delete(id);
  }

  compileMcuCode(partId, code) {
    const part = this.parts.get(partId);
    if (!part) return { ok: false, error: 'Kart bulunamadı' };
    part.code = code;
    try {
      const fn = new Function('api', code);
      this._mcuFuncs.set(partId, fn);
      if (part.fault === 'CODE_ERROR') {
        part.fault = null;
        part.faultMsg = '';
      }
      this._log(part, 'Firmware derlendi ve yüklendi.', false);
      return { ok: true };
    } catch (err) {
      part.fault = 'CODE_ERROR';
      part.faultMsg = err.message;
      this._mcuFuncs.delete(partId);
      this._log(part, `Derleme hatası: ${err.message}`, true);
      return { ok: false, error: err.message };
    }
  }

  _log(part, msg, isErr = false) {
    const ts = this.time.toFixed(1).padStart(5, ' ');
    part.serial.push({ ts, msg, isErr });
    if (part.serial.length > 60) part.serial.shift();
  }

  resetSimulation() {
    this.time = 0;
    this.tick = 0;
    this.scopeHistory = [];
    this.projectiles = [];
    this._lastLoraPackets = [];
    this._lastCanPackets = [];
    this.stats = { enemyPopped: 0, friendlyPopped: 0 };
    for (const p of this.parts.values()) {
      p.balloonPopped = false;
      p.balloonHeat = 0;
      if (p.type === 'target_balloon') p.pos = [...p.balloonBasePos];
      p.angle = 0;
      p.targetAngle = 0;
      p.tiltAngle = 0;
      p.targetTiltAngle = 0;
      p.manualPanVel = 0;
      p.manualTiltVel = 0;
      p.manualFire = false;
      p.rpm = 0;
      p.fanRpm = 0;
      p.ledLevel = 0;
      p.barLevel = 0;
      p.rgb = [0, 0, 0];
      p.buzzerOn = false;
      p.laserOn = false;
      p.launcherCooldown = 0;
      p.capVoltage = 0;
      p.motorRpm = 0;
      p.motorDir = 1;
      p.solenoidExtended = false;
      p.segDigit = 0;
      p.npnOn = false;
      if (p.type === 'lipo_6s' || p.type === 'battery_9v') p.soc = 100;
      if (p.type === 'fuse_10a') { p.fuseTripped = false; if (p.fault === 'FUSE_TRIPPED') { p.fault = null; p.faultMsg = ''; } }
      p.serial = [];
      p.userState = {};
      if (p.fault === 'OVER_VOLTAGE' || p.fault === 'SHORT_CIRCUIT' || p.fault === 'OVERLOAD') {
        p.fault = null;
        p.faultMsg = '';
      }
    }
    this.step(0.016);
  }

  exportJSON() {
    const parts = [];
    for (const p of this.parts.values()) {
      parts.push({
        id: p.id,
        type: p.type,
        pos: p.type === 'target_balloon' ? p.balloonBasePos : p.pos,
        rotY: p.rotY,
        psuOn: p.psuOn,
        estopPressed: p.estopPressed,
        switchPressed: p.switchPressed,
        buttonPressed: p.buttonPressed,
        resistorOhms: p.resistorOhms,
        potValue: p.potValue,
        balloonColor: p.balloonColor,
        targetModel: p.targetModel,
        balloonSway: p.balloonSway,
        mountedOn: p.mountedOn,
        mountSlot: p.mountSlot,
        mountTier: p.mountTier,
        mountOffset: p.mountOffset,
        mountAngles: p.mountAngles,
        noFireMin: p.noFireMin,
        noFireMax: p.noFireMax,
        noSlewMin: p.noSlewMin,
        noSlewMax: p.noSlewMax,
        manualMode: p.manualMode,
        rfChannel: p.rfChannel,
        soc: p.soc,
        fuseRatingA: p.fuseRatingA,
        fuseTripped: p.fuseTripped,
        tempC: p.tempC,
        humidity: p.humidity,
        pirTriggered: p.pirTriggered,
        lightLevel: p.lightLevel,
        gasPpm: p.gasPpm,
        sunLevel: p.sunLevel,
        slidePos: p.slidePos,
        dipStates: p.dipStates,
        joyX: p.joyX,
        joyY: p.joyY,
        code: CATALOG[p.type].category === 'mcu' ? p.code : undefined,
      });
    }
    const wires = [];
    for (const w of this.wires.values()) {
      wires.push({
        id: w.id,
        fromPart: w.fromPart,
        fromPin: w.fromPin,
        toPart: w.toPart,
        toPin: w.toPin,
        color: w.color,
      });
    }
    return { version: 4, parts, wires };
  }

  loadJSON(data, preserveUndo = false) {
    if (!preserveUndo) this._undoStack = [];
    this.stats = { enemyPopped: 0, friendlyPopped: 0 };
    this.clear();
    if (!data || !Array.isArray(data.parts)) return;
    for (const p of data.parts) {
      if (CATALOG[p.type]) {
        this.addPart(p.type, p.pos || [0, 0, 0], p.rotY || 0, p.id, p);
      }
    }
    // Repack every turret slot cleanly in tier order
    for (const t of this.parts.values()) {
      if (t.type === 'pan_tilt_turret') {
        for (const s of TURRET_SLOT_LIST) this._repackSlot(t.id, s);
      }
    }
    if (Array.isArray(data.wires)) {
      for (const w of data.wires) {
        this.addWire(w.fromPart, w.fromPin, w.toPart, w.toPin, w.color || '#ef4444', w.id);
      }
    }
    const firstMcu = [...this.parts.values()].find(p => CATALOG[p.type].category === 'mcu');
    const turret = [...this.parts.values()].find(p => p.type === 'pan_tilt_turret');
    if (firstMcu) {
      const defPin = firstMcu.type === 'stm32_f446re' ? 'PB0' : CATALOG[firstMcu.type].pins[0]?.id;
      if (defPin) this.scopeCh1 = `${firstMcu.id}:${defPin}`;
    }
    if (turret) this.scopeCh2 = `${turret.id}:@pan`;
    this.step(0.016);
  }

  _buildNets() {
    const uf = new UnionFind();
    for (const p of this.parts.values()) {
      for (const pin of CATALOG[p.type].pins) uf.find(pinKey(p.id, pin.id));
    }
    for (const w of this.wires.values()) {
      uf.union(pinKey(w.fromPart, w.fromPin), pinKey(w.toPart, w.toPin));
    }
    for (const p of this.parts.values()) {
      if (p.type === 'estop_button') {
        if (!p.estopPressed) uf.union(pinKey(p.id, 'IN'), pinKey(p.id, 'OUT'));
      } else if (p.type === 'fuse_10a') {
        if (!p.fuseTripped) uf.union(pinKey(p.id, 'IN'), pinKey(p.id, 'OUT'));
      } else if (p.type === 'push_button') {
        if (p.buttonPressed) uf.union(pinKey(p.id, 'A'), pinKey(p.id, 'B'));
      } else if (p.type === 'slide_switch') {
        if ((p.slidePos || 0) === 0) uf.union(pinKey(p.id, 'COM'), pinKey(p.id, 'A'));
        else uf.union(pinKey(p.id, 'COM'), pinKey(p.id, 'B'));
      } else if (p.type === 'dip_switch_4') {
        for (let i = 0; i < 4; i++) {
          if (p.dipStates?.[i]) uf.union(pinKey(p.id, `A${i + 1}`), pinKey(p.id, `B${i + 1}`));
        }
      } else if (p.type === 'npn_2n2222') {
        if (p.npnOn) uf.union(pinKey(p.id, 'C'), pinKey(p.id, 'E'));
      } else if (p.type === 'limit_switch') {
        if (p.switchPressed) uf.union(pinKey(p.id, 'COM'), pinKey(p.id, 'NO'));
        else uf.union(pinKey(p.id, 'COM'), pinKey(p.id, 'NC'));
      } else if (p.type === 'relay_1ch') {
        if (p.relayEnergized) uf.union(pinKey(p.id, 'COM'), pinKey(p.id, 'NO'));
        else uf.union(pinKey(p.id, 'COM'), pinKey(p.id, 'NC'));
      } else if (p.type === 'mosfet_switch') {
        if (p.mosfetOn) uf.union(pinKey(p.id, 'DRAIN'), pinKey(p.id, 'SOURCE'));
      } else if (p.type === 'buck_24_5') {
        uf.union(pinKey(p.id, 'IN-'), pinKey(p.id, 'OUT-'));
      } else if (p.type === 'logic_shifter') {
        uf.union(pinKey(p.id, 'GND1'), pinKey(p.id, 'GND2'));
      } else if (p.type === 'breadboard') {
        uf.union(pinKey(p.id, 'P1'), pinKey(p.id, 'P2'));
        uf.union(pinKey(p.id, 'P2'), pinKey(p.id, 'P3'));
        uf.union(pinKey(p.id, 'G1'), pinKey(p.id, 'G2'));
        uf.union(pinKey(p.id, 'G2'), pinKey(p.id, 'G3'));
        uf.union(pinKey(p.id, 'A1'), pinKey(p.id, 'A2'));
        uf.union(pinKey(p.id, 'A2'), pinKey(p.id, 'A3'));
        uf.union(pinKey(p.id, 'B1'), pinKey(p.id, 'B2'));
        uf.union(pinKey(p.id, 'B2'), pinKey(p.id, 'B3'));
      } else if (p.type === 'resistor_220') {
        uf.union(pinKey(p.id, 'P1'), pinKey(p.id, 'P2'));
      }
    }
    return uf;
  }

  _solvePower(uf) {
    const gndNets = new Set();
    const posNets = new Map();
    const faults = [];

    for (const p of this.parts.values()) {
      if (p.type === 'smps_psu' && p.psuOn) {
        gndNets.add(uf.find(pinKey(p.id, 'GND')));
      } else if ((p.type === 'lipo_6s' || p.type === 'battery_9v') && p.psuOn && p.soc > 0) {
        gndNets.add(uf.find(pinKey(p.id, 'GND')));
      } else if (p.type === 'solar_panel' && (p.sunLevel ?? 0) > 0.05) {
        gndNets.add(uf.find(pinKey(p.id, 'GND')));
      }
    }

    const activeBucks = new Set();
    let shortCircuit = false;

    for (let iter = 0; iter < 4; iter++) {
      posNets.clear();
      shortCircuit = false;
      for (const p of this.parts.values()) {
        if (p.type === 'smps_psu' && p.psuOn) {
          const n24 = uf.find(pinKey(p.id, '24V'));
          const n5 = uf.find(pinKey(p.id, '5V'));
          const ng = uf.find(pinKey(p.id, 'GND'));
          if (n24 === ng || n5 === ng) {
            shortCircuit = true;
            p.fault = 'SHORT_CIRCUIT';
            p.faultMsg = 'Kısa devre! Pozitif hat doğrudan GND ile birleşmiş.';
          } else {
            if (p.fault === 'SHORT_CIRCUIT' || p.fault === 'OVERLOAD') { p.fault = null; p.faultMsg = ''; }
            posNets.set(n24, Math.max(posNets.get(n24) || 0, 24.0));
            posNets.set(n5, Math.max(posNets.get(n5) || 0, 5.0));
          }
        } else if (p.type === 'lipo_6s' && p.psuOn && p.soc > 0) {
          const nV = uf.find(pinKey(p.id, 'V+'));
          const ng = uf.find(pinKey(p.id, 'GND'));
          if (nV === ng) {
            shortCircuit = true;
            p.fault = 'SHORT_CIRCUIT';
            p.faultMsg = 'LiPo kısa devre! Pozitif hat GND ile birleşmiş.';
          } else {
            if (p.fault === 'SHORT_CIRCUIT' || p.fault === 'LOW_BATT') { p.fault = null; p.faultMsg = ''; }
            const battV = 19.8 + (p.soc / 100) * 5.4; // 6S: 19.8V empty -> 25.2V full
            posNets.set(nV, Math.max(posNets.get(nV) || 0, Number(battV.toFixed(1))));
          }
        } else if (p.type === 'lipo_6s' && p.soc <= 0) {
          p.fault = 'LOW_BATT';
          p.faultMsg = '6S LiPo boşaldı! Sağ panelden şarj et.';
          faults.push(`${p.id}: Batarya boş (SoC %0)!`);
        } else if (p.type === 'battery_9v' && p.psuOn && p.soc > 0) {
          const nV = uf.find(pinKey(p.id, 'V+'));
          const ng = uf.find(pinKey(p.id, 'GND'));
          if (nV === ng) {
            shortCircuit = true;
            p.fault = 'SHORT_CIRCUIT';
            p.faultMsg = '9V pil kısa devre!';
          } else {
            if (p.fault === 'SHORT_CIRCUIT' || p.fault === 'LOW_BATT') { p.fault = null; p.faultMsg = ''; }
            const v9 = 7.4 + (p.soc / 100) * 1.6;
            posNets.set(nV, Math.max(posNets.get(nV) || 0, Number(v9.toFixed(2))));
          }
        } else if (p.type === 'solar_panel' && (p.sunLevel ?? 0) > 0.05) {
          const nV = uf.find(pinKey(p.id, 'V+'));
          const ng = uf.find(pinKey(p.id, 'GND'));
          if (nV !== ng) {
            posNets.set(nV, Math.max(posNets.get(nV) || 0, Number((6.0 * p.sunLevel).toFixed(2))));
          }
        }
      }
      if (shortCircuit) {
        posNets.clear();
        faults.push('KISA DEVRE! Güç kaynakları koruma moduna geçti.');
        break;
      }

      // One-way Diodes (ANODE -> CATHODE with ~0.7V drop)
      for (const p of this.parts.values()) {
        if (p.type === 'diode_1n4007') {
          const vA = posNets.get(uf.find(pinKey(p.id, 'ANODE'))) || 0;
          if (vA > 0.7) {
            const nK = uf.find(pinKey(p.id, 'CATHODE'));
            if (!gndNets.has(nK)) {
              posNets.set(nK, Math.max(posNets.get(nK) || 0, vA - 0.7));
            }
          }
        }
      }

      // Buck regulators (7..36V + GND -> regulated 5.0V)
      for (const p of this.parts.values()) {
        if (p.type === 'buck_24_5') {
          const vin = posNets.get(uf.find(pinKey(p.id, 'IN+'))) || 0;
          const hasGnd = gndNets.has(uf.find(pinKey(p.id, 'IN-')));
          if (vin >= 7.0 && vin <= 36.0 && hasGnd) {
            activeBucks.add(p.id);
            const nOut = uf.find(pinKey(p.id, 'OUT+'));
            if (gndNets.has(nOut)) {
              shortCircuit = true;
              p.fault = 'SHORT_CIRCUIT';
              p.faultMsg = 'Buck çıkışı kısa devre!';
              faults.push('KISA DEVRE! Buck 5V çıkışı GND ile birleşmiş.');
            } else {
              p.fault = null; p.faultMsg = '';
              posNets.set(nOut, Math.max(posNets.get(nOut) || 0, 5.0));
            }
          } else {
            activeBucks.delete(p.id);
            p.fault = (vin > 0 && !hasGnd) ? 'NO_GND' : null;
            p.faultMsg = p.fault ? 'Buck girişinde GND eksik!' : '';
          }
        }
      }

      // MCU 3V3 regulated outputs
      for (const p of this.parts.values()) {
        const def = CATALOG[p.type];
        if (def.category === 'mcu') {
          const p5 = def.pins.find(x => x.id === '5V');
          const pG = def.pins.find(x => x.role === 'gnd');
          const p33 = def.pins.find(x => x.id === '3V3' && x.role === 'pwr_out');
          if (p5 && pG && p33) {
            const v5 = posNets.get(uf.find(pinKey(p.id, '5V'))) || 0;
            const hasGnd = gndNets.has(uf.find(pinKey(p.id, pG.id)));
            if (v5 >= 3.0 && v5 <= 6.5 && hasGnd) {
              const n33 = uf.find(pinKey(p.id, '3V3'));
              if (!gndNets.has(n33)) posNets.set(n33, Math.max(posNets.get(n33) || 0, 3.3));
            }
          }
        }
      }
    }

    // Evaluate each part power state & current draw
    let totalMA = 0;
    let totalW = 0;

    for (const p of this.parts.values()) {
      const def = CATALOG[p.type];
      p.draw_mA = 0;

      if (p.type === 'smps_psu') {
        p.powered = p.psuOn && !shortCircuit;
        continue;
      }
      if (p.type === 'lipo_6s' || p.type === 'battery_9v') {
        p.powered = p.psuOn && p.soc > 0 && !shortCircuit;
        continue;
      }
      if (p.type === 'solar_panel') {
        p.powered = (p.sunLevel ?? 0) > 0.05 && !shortCircuit;
        continue;
      }
      if (p.type === 'buck_24_5') {
        p.powered = activeBucks.has(p.id) && !shortCircuit;
        if (p.powered) { p.draw_mA = def.current_mA; totalMA += p.draw_mA; totalW += 0.15; }
        continue;
      }
      if (p.type === 'fuse_10a') {
        p.powered = !p.fuseTripped;
        if (p.fuseTripped) {
          p.fault = 'FUSE_TRIPPED';
          p.faultMsg = `Sigorta attı! (${p.fuseRatingA.toFixed(1)}A limiti aşıldı)`;
          faults.push(`${p.id}: Sigorta attı (${p.fuseRatingA}A). Resetle!`);
        } else if (p.fault === 'FUSE_TRIPPED') {
          p.fault = null; p.faultMsg = '';
        }
        continue;
      }
      if (['target_balloon', 'estop_button', 'limit_switch', 'breadboard', 'resistor_220', 'push_button', 'diode_1n4007', 'rail_mount_plate', 'capacitor_1000u', 'slide_switch', 'dip_switch_4', 'npn_2n2222'].includes(p.type)) {
        p.powered = true;
        p.fault = null; p.faultMsg = '';
        continue;
      }
      if (p.type === 'dc_motor') {
        p.powered = true;
        p.fault = null; p.faultMsg = '';
        continue;
      }
      if (p.type === 'logic_shifter') {
        const vL = posNets.get(uf.find(pinKey(p.id, 'LV'))) || 0;
        const vH = posNets.get(uf.find(pinKey(p.id, 'HV'))) || 0;
        const hasG = gndNets.has(uf.find(pinKey(p.id, 'GND1')));
        p.powered = Boolean(hasG && (vL > 1.5 || vH > 2.5));
        p.fault = null; p.faultMsg = '';
        continue;
      }
      if (p.type === 'mosfet_switch') {
        const vG = posNets.get(uf.find(pinKey(p.id, 'GATE'))) || 0;
        const sigG = this.netSignals.get(uf.find(pinKey(p.id, 'GATE')));
        p.powered = true;
        p.mosfetOn = Boolean(vG > 1.8 || (typeof sigG === 'number' && sigG > 0.5));
        p.fault = null; p.faultMsg = '';
        continue;
      }
      if (p.type === 'led_indicator' || p.type === 'buzzer_active') {
        const gPin = p.type === 'led_indicator' ? 'CATHODE' : 'GND';
        p.powered = gndNets.has(uf.find(pinKey(p.id, gPin)));
        p.fault = null; p.faultMsg = '';
        if (p.powered && (p.ledLevel > 0.1 || p.buzzerOn)) {
          p.draw_mA = def.current_mA;
          totalMA += p.draw_mA;
          totalW += (p.draw_mA / 1000) * 5.0;
        }
        continue;
      }

      const pwrPins = def.pins.filter(pin => pin.role === 'pwr_in');
      const gndPin = def.pins.find(pin => pin.role === 'gnd');
      const hasGnd = gndPin ? gndNets.has(uf.find(pinKey(p.id, gndPin.id))) : true;

      let okPower = pwrPins.length === 0;
      let overV = false;
      let gotAnyV = false;
      let appliedV = 5.0;
      for (const pp of pwrPins) {
        const v = posNets.get(uf.find(pinKey(p.id, pp.id))) || 0;
        if (v > 0) { gotAnyV = true; appliedV = v; }
        if (pp.maxV && v > pp.maxV) {
          overV = true;
          p.fault = 'OVER_VOLTAGE';
          p.faultMsg = `Aşırı voltaj! ${pp.id} pinine ${v.toFixed(1)}V geliyor (maks ${pp.maxV}V).`;
          faults.push(`${def.short}: ${p.faultMsg}`);
        } else if (v >= (pp.reqV || 2.5)) {
          okPower = true;
        }
      }

      if (overV) {
        p.powered = false;
      } else if (gotAnyV && !hasGnd) {
        p.powered = false;
        p.fault = 'NO_GND';
        p.faultMsg = 'GND bağlantısı eksik! Besleme var ama dönüş hattı açık.';
      } else {
        p.powered = okPower && hasGnd && !shortCircuit;
        if (p.fault === 'OVER_VOLTAGE' || p.fault === 'NO_GND') { p.fault = null; p.faultMsg = ''; }
        if (p.powered) {
          const factor = p.type === 'laser_module' ? (p.laserOn ? 1 : 0.08)
            : p.type === 'bldc_flywheel' ? Math.max(0.06, p.rpm / 2200)
            : p.type === 'cooling_fan' ? Math.max(0.15, p.fanRpm / 3200)
            : 1;
          p.draw_mA = Math.round((def.current_mA || 0) * factor);
          totalMA += p.draw_mA;
          totalW += (p.draw_mA / 1000) * appliedV;
        }
      }
    }

    this.totalCurrentA = Number((totalMA / 1000).toFixed(2));
    this.totalPowerW = Number(totalW.toFixed(1));
    if (this.totalCurrentA > 10.0) {
      faults.push(`AŞIRI AKIM! Toplam ${this.totalCurrentA.toFixed(2)}A (SMPS limiti 10.0A).`);
      for (const p of this.parts.values()) {
        if (p.type === 'smps_psu' && p.psuOn) { p.fault = 'OVERLOAD'; p.faultMsg = '10A üzeri aşırı yük!'; }
      }
    }

    return { gndNets, posNets, faults, shortCircuit };
  }

  readProbeValue(spec) {
    if (!spec) return null;
    const [partId, field] = spec.split(':');
    const p = this.parts.get(partId);
    if (!p) return null;
    if (field === '@pan' || field === '@angle') return p.angle;
    if (field === '@tilt') return p.tiltAngle;
    if (field === '@dist') return p.distance_m ?? 0;
    if (field === '@rpm') return (p.type === 'cooling_fan' ? p.fanRpm : p.rpm) / 100;
    if (field === '@soc') return p.soc;
    const st = this.pinStates.get(pinKey(partId, field));
    if (!st) return 0;
    if (st.signal !== undefined && typeof st.signal === 'number') {
      return st.signal <= 1.0 && !st.voltage ? st.signal * 3.3 : st.signal;
    }
    return st.voltage ?? 0;
  }

  _fireProjectile(launcherPart) {
    // Compute muzzle world origin and launch direction using simple kinematics matching meshes.js
    const muzzle = this._getWorldRayForPart(launcherPart, 'laser');
    const speed = 14.0;
    const proj = {
      id: `proj_${this.nextId++}`,
      pos: [muzzle.origin[0], muzzle.origin[1], muzzle.origin[2]],
      vel: [muzzle.forward[0] * speed, muzzle.forward[1] * speed, muzzle.forward[2] * speed],
      life: 2.2,
    };
    this.projectiles.push(proj);
    launcherPart.lastShotTime = this.time;
    if (this.onProjectileFire) this.onProjectileFire(launcherPart, proj);
  }

  _getWorldRayForPart(part, kind = 'laser') {
    const ry = getRayOriginLocalY(part.type);
    if (!part.mountedOn) {
      const c = Math.cos(part.rotY || 0), s = Math.sin(part.rotY || 0);
      return {
        origin: [part.pos[0] + (-0.45) * s, part.pos[1] + ry, part.pos[2] + (-0.45) * c],
        forward: [-s, 0, -c],
      };
    }
    const turret = this.parts.get(part.mountedOn);
    if (!turret) return { origin: [...part.pos], forward: [0, 0, -1] };
    const [lx, ly, lz] = this.getMountLocalPos(part);
    const tiltRad = (turret.tiltAngle * Math.PI) / 180;
    const panRad = (-turret.angle * Math.PI) / 180;
    const baseRad = turret.rotY || 0;
    const rotX = (v, a) => [v[0], v[1] * Math.cos(a) - v[2] * Math.sin(a), v[1] * Math.sin(a) + v[2] * Math.cos(a)];
    const rotY = (v, a) => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];
    // Local mechanical boresight Euler('YXZ'): rotX(pitch) then rotY(-yaw) matching Three.js
    const [bPitchDeg, bYawDeg] = part.mountAngles || [0, 0];
    const bPitchRad = (bPitchDeg * Math.PI) / 180;
    const bYawRad = (-bYawDeg * Math.PI) / 180;
    // Rotate muzzle offset [0, ry, -0.45] around module origin [lx, ly, lz] by local boresight
    const localMuzzle = rotY(rotX([0, ry, -0.45], bPitchRad), bYawRad);
    const pt = [lx + localMuzzle[0], ly + localMuzzle[1], lz + localMuzzle[2]];
    // Tilt around X, add tiltPivot offset (0,1.1,0), pan around Y, add panPivot (0,0.22,0), base rotY + pos
    const p1 = rotX(pt, tiltRad);
    p1[1] += 1.1;
    const p2 = rotY(p1, panRad);
    p2[1] += 0.22;
    const p3 = rotY(p2, baseRad);
    const origin = [turret.pos[0] + p3[0], turret.pos[1] + p3[1], turret.pos[2] + p3[2]];
    const f0 = rotY(rotX([0, 0, -1], bPitchRad), bYawRad);
    const f1 = rotX(f0, tiltRad);
    const f2 = rotY(f1, panRad);
    const forward = rotY(f2, baseRad);
    return { origin, forward };
  }

  _updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.vel[1] -= 9.81 * dt;
      pr.pos[0] += pr.vel[0] * dt;
      pr.pos[1] += pr.vel[1] * dt;
      pr.pos[2] += pr.vel[2] * dt;

      let hit = false;
      for (const target of this.parts.values()) {
        if (target.type !== 'target_balloon' || target.balloonPopped) continue;
        const dx = pr.pos[0] - target.pos[0];
        const dy = pr.pos[1] - (target.pos[1] + 1.05);
        const dz = pr.pos[2] - target.pos[2];
        if (dx * dx + dy * dy + dz * dz <= 0.58 * 0.58) {
          target.balloonPopped = true;
          if (target.balloonColor === 'blue') this.stats.friendlyPopped += 1;
          else this.stats.enemyPopped += 1;
          if (this.onBalloonPop) this.onBalloonPop(target);
          hit = true;
          break;
        }
      }
      if (hit || pr.life <= 0 || pr.pos[1] < 0) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  step(dt) {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
    if (this.running) {
      this.time += safeDt;
      this.tick += 1;
    }

    // Swaying balloons
    for (const p of this.parts.values()) {
      if (p.type === 'target_balloon' && p.balloonSway && !p.balloonPopped && this.running) {
        p.pos[0] = p.balloonBasePos[0] + Math.sin(this.time * 0.75) * 1.9;
      }
      if (p.type === 'ballistic_launcher' && p.launcherCooldown > 0 && this.running) {
        p.launcherCooldown = Math.max(0, p.launcherCooldown - safeDt);
      }
    }

    // 1. Netlist + power solve
    let uf = this._buildNets();
    let { gndNets, posNets, faults, shortCircuit } = this._solvePower(uf);

    // Fuse overcurrent check (sum active load current on the net downstream of fuse OUT)
    if (this.running && !shortCircuit) {
      for (const f of this.parts.values()) {
        if (f.type !== 'fuse_10a' || f.fuseTripped) continue;
        const nOut = uf.find(pinKey(f.id, 'OUT'));
        let netLoadA = 0;
        for (const p of this.parts.values()) {
          if (p.id === f.id || !p.powered) continue;
          const pp = CATALOG[p.type].pins.find(x => x.role === 'pwr_in' || x.role === 'buck_in');
          if (pp && uf.find(pinKey(p.id, pp.id)) === nOut) {
            netLoadA += (p.draw_mA || CATALOG[p.type].current_mA || 0) / 1000;
          }
        }
        if (netLoadA > f.fuseRatingA) {
          f.fuseTripped = true;
          f.fault = 'FUSE_TRIPPED';
          f.faultMsg = `Sigorta attı! (${netLoadA.toFixed(1)}A > ${f.fuseRatingA.toFixed(1)}A)`;
          faults.push(`${f.id}: ${f.faultMsg}`);
          uf = this._buildNets();
          const rF = this._solvePower(uf);
          gndNets = rF.gndNets; posNets = rF.posNets; shortCircuit = rF.shortCircuit;
        }
      }
    }

    // LiPo live discharge (slightly accelerated so users actually see SoC moving)
    if (this.running && this.totalCurrentA > 0) {
      for (const p of this.parts.values()) {
        if (p.type === 'lipo_6s' && p.psuOn && p.soc > 0 && p.powered) {
          // 5000mAh = 18000 As; x30 demo speed so ~2.5A drains ~0.4%/s? Keep gentle: x10 => ~0.14%/s
          p.soc = Math.max(0, p.soc - (this.totalCurrentA / 18000) * 100 * safeDt * 8);
        }
      }
    }

    const roots = new Set();
    for (const p of this.parts.values()) {
      for (const pin of CATALOG[p.type].pins) roots.add(uf.find(pinKey(p.id, pin.id)));
    }
    this.netCount = roots.size;

    // Reset transient buses
    this.netSignals.clear();
    this.netUart.clear();
    this.netI2cOled.clear();

    // Propagate previous tick's wireless LoRa & CAN packets to receivers' TX nets!
    for (const lp of this._lastLoraPackets) {
      for (const rx of this.parts.values()) {
        if (rx.type !== 'lora_sx1278' || !rx.powered || rx.id === lp.srcId) continue;
        if (rx.rfChannel === lp.channel) {
          rx.lastRxPacket = lp.payload;
          rx.lastRxChannel = lp.channel;
          rx.lastRxTime = this.time;
        }
      }
    }
    // Hold last valid LoRa packet for 1.2s (real radio RX buffer behavior), cleared instantly if channel changes!
    for (const rx of this.parts.values()) {
      if (rx.type !== 'lora_sx1278' || !rx.powered) continue;
      if (rx.lastRxPacket && rx.lastRxChannel === rx.rfChannel && (this.time - rx.lastRxTime) <= 1.2) {
        this.netUart.set(uf.find(pinKey(rx.id, 'TX')), rx.lastRxPacket);
      } else if (rx.lastRxChannel !== rx.rfChannel) {
        rx.lastRxPacket = null;
      }
    }
    for (const cp of this._lastCanPackets) {
      for (const rx of this.parts.values()) {
        if (rx.type !== 'can_mcp2515' || !rx.powered || rx.id === cp.srcId) continue;
        const sameBus = uf.find(pinKey(rx.id, 'CANH')) === cp.netH;
        if (sameBus) this.netUart.set(uf.find(pinKey(rx.id, 'TX')), cp.payload);
      }
    }
    const nextLoraPackets = [];
    const nextCanPackets = [];

    // 2. Drive sensors
    for (const p of this.parts.values()) {
      if (!p.powered) { p.distance_m = null; p.sensorHit = null; continue; }
      if (p.type === 'tf02_pro') {
        const hit = this.raycastCallback ? this.raycastCallback(p, 'lidar') : null;
        p.sensorHit = hit;
        p.distance_m = hit ? hit.distance_m : 40.0;
        this.netUart.set(uf.find(pinKey(p.id, 'TX')), {
          kind: 'lidar',
          distance_m: p.distance_m,
          rawDist: hit?._rawDist ?? (hit ? hit.distance_m / 2.2 : 18.0),
          detected: Boolean(hit?.detected),
          targetAngleDeg: hit?.targetAngleDeg ?? 0,
          targetPitchDeg: hit?.targetPitchDeg ?? 0,
          isEnemy: hit?.isEnemy !== undefined ? hit.isEnemy : true,
          label: hit?.label || 'YOK',
          srcSensorId: p.id,
        });
      } else if (p.type === 'ov9782_cam') {
        const hit = this.raycastCallback ? this.raycastCallback(p, 'camera') : null;
        p.sensorHit = hit;
        p.distance_m = hit ? (hit.monoDistance_m ?? hit.distance_m) : null;
        this.netUart.set(uf.find(pinKey(p.id, 'TX')), {
          kind: 'camera',
          detected: Boolean(hit?.detected),
          label: hit?.label || 'YOK',
          distance_m: hit?.distance_m ?? null,
          monoDistance_m: hit?.monoDistance_m ?? hit?.distance_m ?? null,
          monoRawDist: hit?.monoRawDist ?? hit?._rawDist ?? null,
          bboxWidthPx: hit?.bboxWidthPx ?? null,
          rawDist: hit?.monoRawDist ?? hit?._rawDist ?? null,
          targetAngleDeg: hit?.targetAngleDeg ?? 0,
          targetPitchDeg: hit?.targetPitchDeg ?? 0,
          isEnemy: hit?.isEnemy !== undefined ? hit.isEnemy : true,
          srcSensorId: p.id,
        });
      } else if (p.type === 'thermal_mlx90640') {
        const hit = this.raycastCallback ? this.raycastCallback(p, 'thermal') : null;
        p.sensorHit = hit;
        p.distance_m = hit ? hit.distance_m : null;
        p.thermalTempC = hit?.detected ? (hit.isEnemy ? 68.5 : 36.2) : 24.0;
        this.netUart.set(uf.find(pinKey(p.id, 'TX')), {
          kind: 'thermal',
          detected: Boolean(hit?.detected),
          label: hit?.label || 'YOK',
          distance_m: hit?.distance_m ?? null,
          rawDist: hit?._rawDist ?? null,
          targetAngleDeg: hit?.targetAngleDeg ?? 0,
          targetPitchDeg: hit?.targetPitchDeg ?? 0,
          isEnemy: hit?.isEnemy !== undefined ? hit.isEnemy : true,
          tempC: p.thermalTempC,
          srcSensorId: p.id,
        });
      } else if (p.type === 'gps_neo_m8n') {
        p.gpsFix = {
          lat: Number((40.6549 + Math.sin(this.time * 0.1) * 0.0001).toFixed(5)),
          lon: Number((29.2769 + Math.cos(this.time * 0.1) * 0.0001).toFixed(5)),
          alt: 42,
          sats: 11,
        };
        this.netUart.set(uf.find(pinKey(p.id, 'TX')), { kind: 'gps', ...p.gpsFix });
      } else if (p.type === 'hcsr04') {
        const hit = this.raycastCallback ? this.raycastCallback(p, 'ultrasonic') : null;
        p.sensorHit = hit;
        p.distance_m = hit ? hit.distance_m : 18.0;
        this.netSignals.set(uf.find(pinKey(p.id, 'ECHO')), p.distance_m);
      } else if (p.type === 'ina219_sensor') {
        const bv = posNets.get(uf.find(pinKey(p.id, 'VIN+'))) || 0;
        p.inaData = {
          busV: Number(bv.toFixed(2)),
          currentA: this.totalCurrentA,
          powerW: Number((bv * this.totalCurrentA).toFixed(1)),
        };
      } else if (p.type === 'rotary_encoder') {
        const turret = p.mountedOn ? this.parts.get(p.mountedOn) : [...this.parts.values()].find(x => x.type === 'pan_tilt_turret');
        p.encoderAngle = turret ? turret.angle : 0;
        this.netSignals.set(uf.find(pinKey(p.id, 'OUT')), (p.encoderAngle + 135) / 270);
      } else if (p.type === 'potentiometer') {
        this.netSignals.set(uf.find(pinKey(p.id, 'OUT')), p.potValue);
      } else if (p.type === 'dht22_sensor') {
        this.netSignals.set(uf.find(pinKey(p.id, 'DATA')), p.tempC);
      } else if (p.type === 'pir_hcsr501') {
        const hit = this.raycastCallback ? this.raycastCallback(p, 'ultrasonic') : null;
        const active = Boolean(p.pirTriggered || hit?.detected);
        this.netSignals.set(uf.find(pinKey(p.id, 'OUT')), active ? 1 : 0);
      } else if (p.type === 'ldr_photoresistor') {
        this.netSignals.set(uf.find(pinKey(p.id, 'OUT')), p.lightLevel);
      } else if (p.type === 'mq2_gas') {
        this.netSignals.set(uf.find(pinKey(p.id, 'AO')), Math.min(1, p.gasPpm / 1000));
        this.netSignals.set(uf.find(pinKey(p.id, 'DO')), p.gasPpm > 400 ? 1 : 0);
      } else if (p.type === 'joystick_ky023') {
        this.netSignals.set(uf.find(pinKey(p.id, 'VRX')), p.joyX);
        this.netSignals.set(uf.find(pinKey(p.id, 'VRY')), p.joyY);
        this.netSignals.set(uf.find(pinKey(p.id, 'SW')), p.joyPressed ? 1 : 0);
      } else if (p.type === 'estop_button') {
        this.netSignals.set(uf.find(pinKey(p.id, 'AUX')), p.estopPressed ? 1 : 0);
      }
    }

    // 3. Execute MCU firmware (DECOUPLED per-MCU turret & dynamic stacked parallax!)
    for (const p of this.parts.values()) {
      const def = CATALOG[p.type];
      if (def.category !== 'mcu') continue;
      if (!p.powered) { p.pinOut = {}; continue; }

      // Locate the turret wired to THIS MCU (fallback to first powered turret only if none wired)
      let myTurret = null;
      for (const pin of def.pins) {
        const n = uf.find(pinKey(p.id, pin.id));
        for (const t of this.parts.values()) {
          if (t.type !== 'pan_tilt_turret') continue;
          if (uf.find(pinKey(t.id, 'PAN')) === n || uf.find(pinKey(t.id, 'TILT')) === n) {
            myTurret = t; break;
          }
        }
        if (myTurret) break;
      }
      if (!myTurret) myTurret = [...this.parts.values()].find(t => t.type === 'pan_tilt_turret' && t.powered) || null;

      // HC-SR04 echo on this MCU
      for (const other of this.parts.values()) {
        if (other.type === 'hcsr04' && other.powered) {
          const nEcho = uf.find(pinKey(other.id, 'ECHO'));
          for (const pin of def.pins) {
            if (uf.find(pinKey(p.id, pin.id)) === nEcho) p.userState.echoDist = other.distance_m;
          }
        }
      }

      if (myTurret) {
        p.userState.panAngle = myTurret.angle;
        p.userState.angle = myTurret.angle;
        p.userState.tiltAngle = myTurret.tiltAngle;
        p.userState.inNoFire = myTurret.inNoFireZone;
      }

      // Compute exact dynamic parallax from THIS MCU's UART sensor -> effector on myTurret
      let rxSensor = null;
      const rxPin = def.pins.find(x => x.role === 'uart_rx');
      if (rxPin) {
        const pkt = this.netUart.get(uf.find(pinKey(p.id, rxPin.id)));
        if (pkt?.srcSensorId) rxSensor = this.parts.get(pkt.srcSensorId);
      }
      let myLaser = null;
      if (myTurret) {
        myLaser = [...this.parts.values()].find(x => x.mountedOn === myTurret.id && x.type === 'laser_module')
          || [...this.parts.values()].find(x => x.mountedOn === myTurret.id && x.type === 'ballistic_launcher')
          || null;
      }
      if (myLaser && rxSensor && myLaser.mountedOn === rxSensor.mountedOn) {
        const [lx, ly, lz] = this.getMountLocalPos(myLaser);
        const [sx, sy, sz] = this.getMountLocalPos(rxSensor);
        p.userState.laserOffsetX = Number((lx - sx).toFixed(4));
        p.userState.laserOffsetY = Number(((ly + getRayOriginLocalY(myLaser.type)) - (sy + getRayOriginLocalY(rxSensor.type))).toFixed(4));
        p.userState.laserOffsetZ = Number((lz - sz).toFixed(4));
        const [bp, by] = myLaser.mountAngles || [0, 0];
        p.userState.laserBoresightPitch = bp;
        p.userState.laserBoresightYaw = by;
      } else {
        p.userState.laserOffsetX = 0;
        p.userState.laserOffsetY = 0;
        p.userState.laserOffsetZ = 0;
        p.userState.laserBoresightPitch = 0;
        p.userState.laserBoresightYaw = 0;
      }

      const fn = this._mcuFuncs.get(p.id);
      if (fn && this.running) {
        const api = {
          time: this.time,
          tick: this.tick,
          dt: safeDt,
          state: p.userState,
          digitalWrite: (pinId, val) => {
            p.pinOut[pinId] = val ? 1 : 0;
            this.netSignals.set(uf.find(pinKey(p.id, pinId)), val ? 1 : 0);
          },
          pwmWrite: (pinId, duty) => {
            const d = Math.max(0, Math.min(1, Number(duty) || 0));
            p.pinOut[pinId] = d;
            this.netSignals.set(uf.find(pinKey(p.id, pinId)), d);
          },
          digitalRead: (pinId) => {
            const v = this.netSignals.get(uf.find(pinKey(p.id, pinId)));
            return v > 0.5 ? 1 : 0;
          },
          analogRead: (pinId) => {
            const v = this.netSignals.get(uf.find(pinKey(p.id, pinId)));
            return typeof v === 'number' ? v : 0;
          },
          servoWrite: (pinId, deg) => {
            const clamped = Math.max(-90, Math.min(90, Number(deg) || 0));
            p.pinOut[pinId] = clamped;
            this.netSignals.set(uf.find(pinKey(p.id, pinId)), { kind: 'servo', angle: clamped });
          },
          stepTo: (stepPin, dirPin, deg) => {
            const clamped = Math.max(-135, Math.min(135, Number(deg) || 0));
            p.pinOut[stepPin] = clamped;
            this.netSignals.set(uf.find(pinKey(p.id, stepPin)), { kind: 'step', angle: clamped });
          },
          turretMove: (panPin, tiltPin, panDeg, tiltDeg = 0) => {
            const cp = Math.max(-135, Math.min(135, Number(panDeg) || 0));
            const ct = Math.max(-30, Math.min(35, Number(tiltDeg) || 0));
            p.pinOut[panPin] = cp;
            p.pinOut[tiltPin] = ct;
            this.netSignals.set(uf.find(pinKey(p.id, panPin)), { kind: 'pan', angle: cp });
            this.netSignals.set(uf.find(pinKey(p.id, tiltPin)), { kind: 'tilt', angle: ct });
          },
          uartRead: (pinId) => this.netUart.get(uf.find(pinKey(p.id, pinId))) || null,
          uartSend: (pinId, payload) => {
            this.netUart.set(uf.find(pinKey(p.id, pinId)), payload);
          },
          i2cRead: (sensorType) => {
            const s = [...this.parts.values()].find(x => x.type === sensorType && x.powered);
            if (!s) return null;
            if (sensorType === 'ina219_sensor') return s.inaData;
            if (sensorType === 'rotary_encoder') return { angle: s.encoderAngle };
            if (sensorType === 'thermal_mlx90640') return { tempC: s.thermalTempC, distance_m: s.distance_m };
            if (sensorType === 'mpu6050') return { yaw: myTurret?.angle || 0, pitch: myTurret?.tiltAngle || 0 };
            return null;
          },
          oledPrint: (lines) => {
            const arr = Array.isArray(lines) ? lines.map(String).slice(0, 4) : [String(lines)];
            const sdaPin = def.pins.find(x => x.role === 'i2c_sda');
            const sclPin = def.pins.find(x => x.role === 'i2c_scl');
            if (sdaPin && sclPin) {
              this.netI2cOled.set(`${uf.find(pinKey(p.id, sdaPin.id))}|${uf.find(pinKey(p.id, sclPin.id))}`, arr);
            }
          },
          serialLog: (msg) => this._log(p, String(msg), false),
        };
        try {
          fn(api);
        } catch (err) {
          p.fault = 'CODE_ERROR';
          p.faultMsg = err.message;
          this._log(p, `Çalışma hatası: ${err.message}`, true);
        }
      } else if (!this.running) {
        for (const [pinId, val] of Object.entries(p.pinOut)) {
          if (typeof val === 'number') this.netSignals.set(uf.find(pinKey(p.id, pinId)), val);
        }
      }
    }

    // Bridge LoRa / CAN packets emitted this tick for next tick's receivers
    for (const m of this.parts.values()) {
      if (m.type === 'lora_sx1278' && m.powered) {
        const pkt = this.netUart.get(uf.find(pinKey(m.id, 'RX')));
        if (pkt) {
          nextLoraPackets.push({ srcId: m.id, channel: m.rfChannel, payload: pkt });
          if (this.onRfPulse) this.onRfPulse(m);
        }
      } else if (m.type === 'can_mcp2515' && m.powered) {
        const pkt = this.netUart.get(uf.find(pinKey(m.id, 'RX')));
        if (pkt) {
          nextCanPackets.push({ srcId: m.id, netH: uf.find(pinKey(m.id, 'CANH')), payload: pkt });
        }
      } else if (m.type === 'logic_shifter' && m.powered) {
        for (const [a, b] of [['LV1', 'HV1'], ['LV2', 'HV2']]) {
          const nA = uf.find(pinKey(m.id, a));
          const nB = uf.find(pinKey(m.id, b));
          const sA = this.netSignals.get(nA);
          const sB = this.netSignals.get(nB);
          if (sA !== undefined && sB === undefined) this.netSignals.set(nB, sA);
          else if (sB !== undefined && sA === undefined) this.netSignals.set(nA, sB);
        }
      }
    }
    this._lastLoraPackets = nextLoraPackets;
    this._lastCanPackets = nextCanPackets;

    // 4. Update relays, MOSFETs, turrets, displays, actuators, laser & ballistic launcher
    let topologyChanged = false;
    for (const p of this.parts.values()) {
      if (p.type === 'relay_1ch') {
        const sig = p.powered ? this.netSignals.get(uf.find(pinKey(p.id, 'IN'))) : 0;
        const nextEn = Boolean(p.powered && Number(sig) > 0.5);
        if (nextEn !== p.relayEnergized) { p.relayEnergized = nextEn; topologyChanged = true; }
      } else if (p.type === 'mosfet_switch') {
        const vG = posNets.get(uf.find(pinKey(p.id, 'GATE'))) || 0;
        const sigG = this.netSignals.get(uf.find(pinKey(p.id, 'GATE')));
        const nextOn = Boolean(vG > 1.8 || (typeof sigG === 'number' && sigG > 0.5));
        if (nextOn !== p.mosfetOn) { p.mosfetOn = nextOn; topologyChanged = true; }
      } else if (p.type === 'npn_2n2222') {
        const vB = posNets.get(uf.find(pinKey(p.id, 'B'))) || 0;
        const sigB = this.netSignals.get(uf.find(pinKey(p.id, 'B')));
        const nextOn = Boolean(vB > 0.7 || (typeof sigB === 'number' && sigB > 0.5));
        if (nextOn !== p.npnOn) { p.npnOn = nextOn; topologyChanged = true; }
      } else if (p.type === 'l298n_driver') {
        if (p.powered) {
          const vm = posNets.get(uf.find(pinKey(p.id, '12V'))) || 9.0;
          const s1 = this.netSignals.get(uf.find(pinKey(p.id, 'IN1')));
          const v1 = posNets.get(uf.find(pinKey(p.id, 'IN1'))) || 0;
          const s2 = this.netSignals.get(uf.find(pinKey(p.id, 'IN2')));
          const v2 = posNets.get(uf.find(pinKey(p.id, 'IN2'))) || 0;
          const on1 = Boolean((typeof s1 === 'number' && s1 > 0.5) || v1 >= 2.0);
          const on2 = Boolean((typeof s2 === 'number' && s2 > 0.5) || v2 >= 2.0);
          if (on1 !== on2) {
            this.netSignals.set(uf.find(pinKey(p.id, 'OUT1')), { kind: 'hbridge', v: on1 ? vm : 0 });
            this.netSignals.set(uf.find(pinKey(p.id, 'OUT2')), { kind: 'hbridge', v: on2 ? vm : 0 });
          } else {
            this.netSignals.set(uf.find(pinKey(p.id, 'OUT1')), { kind: 'hbridge', v: 0 });
            this.netSignals.set(uf.find(pinKey(p.id, 'OUT2')), { kind: 'hbridge', v: 0 });
          }
        }
      } else if (p.type === 'dc_motor') {
        const sP = this.netSignals.get(uf.find(pinKey(p.id, 'M+')));
        const sN = this.netSignals.get(uf.find(pinKey(p.id, 'M-')));
        const vp = (sP && typeof sP === 'object' && sP.kind === 'hbridge') ? sP.v : (posNets.get(uf.find(pinKey(p.id, 'M+'))) || 0);
        const vn = (sN && typeof sN === 'object' && sN.kind === 'hbridge') ? sN.v : (posNets.get(uf.find(pinKey(p.id, 'M-'))) || 0);
        const diff = vp - vn;
        const targetRpm = Math.abs(diff) >= 1.5 ? Math.min(2400, Math.abs(diff) * 200) : 0;
        p.motorDir = diff >= 0 ? 1 : -1;
        p.motorRpm += (targetRpm - p.motorRpm) * Math.min(1, safeDt * 6);
        p.powered = targetRpm > 0;
        if (p.powered) p.draw_mA = Math.round(350 * (p.motorRpm / 2400));
      } else if (p.type === 'solenoid_valve') {
        const sig = this.netSignals.get(uf.find(pinKey(p.id, 'SIG')));
        const vSig = posNets.get(uf.find(pinKey(p.id, 'SIG'))) || 0;
        p.solenoidExtended = Boolean(p.powered && ((typeof sig === 'number' && sig > 0.5) || vSig >= 2.0));
      } else if (p.type === 'seven_seg') {
        if (!p.powered) p.segDigit = -1;
        else {
          const sig = this.netSignals.get(uf.find(pinKey(p.id, 'IN')));
          if (typeof sig === 'number') {
            p.segDigit = Math.max(0, Math.min(9, Math.round(sig <= 1 && sig > 0 ? sig * 9 : sig)));
          } else {
            p.segDigit = 0;
          }
        }
      } else if (p.type === 'oled_i2c' || p.type === 'lcd_1602') {
        if (!p.powered) p.oledLines = ['', '', '', ''];
        else {
          const key = `${uf.find(pinKey(p.id, 'SDA'))}|${uf.find(pinKey(p.id, 'SCL'))}`;
          p.oledLines = this.netI2cOled.has(key)
            ? this.netI2cOled.get(key)
            : [p.type === 'lcd_1602' ? 'LCD 16x2 I2C' : 'OLED 0.96" I2C', 'Guc: OK', 'I2C bekleniyor...', ''];
        }
      } else if (p.type === 'led_indicator') {
        const sig = this.netSignals.get(uf.find(pinKey(p.id, 'ANODE')));
        const vPos = posNets.get(uf.find(pinKey(p.id, 'ANODE'))) || 0;
        p.ledLevel = p.powered ? Math.max(typeof sig === 'number' ? sig : 0, vPos >= 2.0 ? 1 : 0) : 0;
      } else if (p.type === 'led_bar_10') {
        const sig = this.netSignals.get(uf.find(pinKey(p.id, 'IN')));
        const vPos = posNets.get(uf.find(pinKey(p.id, 'IN'))) || 0;
        const lvl = p.powered ? Math.max(typeof sig === 'number' ? sig : 0, vPos > 0 ? Math.min(1, vPos / 5) : 0) : 0;
        p.barLevel = Math.round(Math.max(0, Math.min(1, lvl)) * 10);
      } else if (p.type === 'rgb_neopixel') {
        if (!p.powered) p.rgb = [0, 0, 0];
        else {
          const ch = (id) => {
            const s = this.netSignals.get(uf.find(pinKey(p.id, id)));
            const v = posNets.get(uf.find(pinKey(p.id, id))) || 0;
            return Math.max(0, Math.min(1, typeof s === 'number' ? s : (v >= 2 ? 1 : 0)));
          };
          p.rgb = [ch('R'), ch('G'), ch('B')];
        }
      } else if (p.type === 'cooling_fan') {
        if (p.powered) {
          const s = this.netSignals.get(uf.find(pinKey(p.id, 'PWM')));
          const duty = typeof s === 'number' ? Math.max(0.25, Math.min(1, s)) : 1.0;
          p.fanRpm += (duty * 3200 - p.fanRpm) * Math.min(1, safeDt * 5);
        } else {
          p.fanRpm *= Math.pow(0.2, safeDt);
        }
      } else if (p.type === 'capacitor_1000u') {
        const v = posNets.get(uf.find(pinKey(p.id, '+'))) || 0;
        const g = gndNets.has(uf.find(pinKey(p.id, '-')));
        const targetV = g ? v : 0;
        p.capVoltage += (targetV - p.capVoltage) * Math.min(1, safeDt * 4.5);
      } else if (p.type === 'buzzer_active') {
        const sig = this.netSignals.get(uf.find(pinKey(p.id, 'VCC')));
        const vPos = posNets.get(uf.find(pinKey(p.id, 'VCC'))) || 0;
        p.buzzerOn = Boolean(p.powered && ((typeof sig === 'number' && sig > 0.5) || vPos >= 2.5));
      } else if (p.type === 'pan_tilt_turret') {
        if (p.powered) {
          if (p.manualMode) {
            if (this.running) {
              p.angle = Math.max(p.noSlewMin, Math.min(p.noSlewMax, p.angle + (p.manualPanVel || 0) * safeDt));
              p.tiltAngle = Math.max(-25, Math.min(35, p.tiltAngle + (p.manualTiltVel || 0) * safeDt));
              p.targetAngle = p.angle;
              p.targetTiltAngle = p.tiltAngle;
            }
          } else {
            const sPan = this.netSignals.get(uf.find(pinKey(p.id, 'PAN')));
            const sTilt = this.netSignals.get(uf.find(pinKey(p.id, 'TILT')));
            if (sPan && typeof sPan === 'object' && (sPan.kind === 'pan' || sPan.kind === 'step')) {
              p.targetAngle = Math.max(p.noSlewMin, Math.min(p.noSlewMax, sPan.angle));
            }
            if (sTilt && typeof sTilt === 'object' && sTilt.kind === 'tilt') {
              p.targetTiltAngle = Math.max(-25, Math.min(35, sTilt.angle));
            }
            if (this.running) {
              const dp = p.targetAngle - p.angle;
              const maxP = 175 * safeDt;
              p.angle += Math.abs(dp) <= maxP ? dp : Math.sign(dp) * maxP;
              const dtilt = p.targetTiltAngle - p.tiltAngle;
              const maxT = 120 * safeDt;
              p.tiltAngle += Math.abs(dtilt) <= maxT ? dtilt : Math.sign(dtilt) * maxT;
            }
          }
          p.inNoFireZone = (p.angle >= p.noFireMin && p.angle <= p.noFireMax);
        } else {
          p.inNoFireZone = false;
        }
      } else if (p.type === 'nema17_closed') {
        if (p.powered) {
          const sig = this.netSignals.get(uf.find(pinKey(p.id, 'STEP')));
          if (sig && typeof sig === 'object' && sig.kind === 'step') p.targetAngle = sig.angle;
          if (this.running) {
            const diff = p.targetAngle - p.angle;
            const maxStep = 140 * safeDt;
            p.angle += Math.abs(diff) <= maxStep ? diff : Math.sign(diff) * maxStep;
          }
        }
      } else if (p.type === 'servo_mg996r') {
        if (p.powered) {
          const sig = this.netSignals.get(uf.find(pinKey(p.id, 'PWM')));
          if (sig && typeof sig === 'object' && sig.kind === 'servo') p.targetAngle = sig.angle;
          else if (typeof sig === 'number') p.targetAngle = -90 + sig * 180;
          if (this.running) {
            const diff = p.targetAngle - p.angle;
            const maxStep = 180 * safeDt;
            p.angle += Math.abs(diff) <= maxStep ? diff : Math.sign(diff) * maxStep;
          }
        }
      } else if (p.type === 'bldc_flywheel') {
        if (p.powered) {
          const sig = this.netSignals.get(uf.find(pinKey(p.id, 'PWM')));
          const duty = typeof sig === 'number' ? sig : 0.65;
          p.rpm += (duty * 2200 - p.rpm) * Math.min(1, safeDt * 4);
        } else {
          p.rpm *= Math.pow(0.25, safeDt);
        }
      } else if (p.type === 'laser_module') {
        const sig = this.netSignals.get(uf.find(pinKey(p.id, 'TTL')));
        const vTtl = posNets.get(uf.find(pinKey(p.id, 'TTL'))) || 0;
        const turret = p.mountedOn ? this.parts.get(p.mountedOn) : null;
        const noFireBlocked = Boolean(turret && turret.type === 'pan_tilt_turret' && turret.inNoFireZone);
        const manualReq = Boolean(turret && turret.manualMode && turret.manualFire);
        const autoReq = !(turret && turret.manualMode) && ((typeof sig === 'number' && sig > 0.5) || vTtl >= 2.5);
        p.laserOn = Boolean(p.powered && !noFireBlocked && (manualReq || autoReq));
        if (p.laserOn && this.running && this.raycastCallback) {
          const hit = this.raycastCallback(p, 'laser');
          p.sensorHit = hit;
          if (hit && hit.targetId) {
            const target = this.parts.get(hit.targetId);
            if (target && target.type === 'target_balloon' && !target.balloonPopped) {
              target.balloonHeat += safeDt;
              if (target.balloonHeat >= 0.35) {
                target.balloonPopped = true;
                if (target.balloonColor === 'blue') this.stats.friendlyPopped += 1;
                else this.stats.enemyPopped += 1;
                if (this.onBalloonPop) this.onBalloonPop(target);
              }
            }
          }
        } else {
          p.sensorHit = null;
        }
      } else if (p.type === 'ballistic_launcher') {
        const sig = this.netSignals.get(uf.find(pinKey(p.id, 'TTL')));
        const vTtl = posNets.get(uf.find(pinKey(p.id, 'TTL'))) || 0;
        const turret = p.mountedOn ? this.parts.get(p.mountedOn) : null;
        const noFireBlocked = Boolean(turret && turret.type === 'pan_tilt_turret' && turret.inNoFireZone);
        const trig = Boolean((turret && turret.manualMode && turret.manualFire) || (!(turret && turret.manualMode) && ((typeof sig === 'number' && sig > 0.5) || vTtl >= 2.5)));
        if (p.powered && !noFireBlocked && trig && p.launcherCooldown <= 0 && this.running) {
          this._fireProjectile(p);
          p.launcherCooldown = 0.55;
        }
      }
    }

    if (this.running) this._updateProjectiles(safeDt);

    for (const p of this.parts.values()) {
      if (p.type === 'target_balloon' && p.balloonHeat > 0 && !p.balloonPopped) {
        p.balloonHeat = Math.max(0, p.balloonHeat - safeDt * 0.25);
      }
    }

    if (topologyChanged) {
      uf = this._buildNets();
      const r2 = this._solvePower(uf);
      gndNets = r2.gndNets;
      posNets = r2.posNets;
      faults = r2.faults;
      shortCircuit = r2.shortCircuit;
    }

    // 5. Cache pin & wire states
    this.netVoltages = posNets;
    this.pinStates.clear();
    for (const p of this.parts.values()) {
      for (const pin of CATALOG[p.type].pins) {
        const k = pinKey(p.id, pin.id);
        const net = uf.find(k);
        const v = posNets.get(net);
        const isGnd = gndNets.has(net);
        this.pinStates.set(k, {
          net,
          voltage: v ?? (isGnd ? 0 : null),
          isGnd,
          hasUart: this.netUart.has(net),
          signal: this.netSignals.get(net),
        });
      }
    }
    for (const w of this.wires.values()) {
      const s = this.pinStates.get(pinKey(w.fromPart, w.fromPin));
      w.voltage = s?.voltage ?? null;
      w.isGnd = Boolean(s?.isGnd);
      w.live = Boolean((w.voltage !== null && w.voltage > 0.5) || s?.hasUart || (typeof s?.signal === 'number' && s.signal > 0.5) || (s?.signal && typeof s.signal === 'object'));
      w.short = shortCircuit;
    }

    // 6. Sample oscilloscope (~25 Hz)
    if (this.running) {
      this._scopeSampleAcc += safeDt;
      if (this._scopeSampleAcc >= 0.04) {
        this._scopeSampleAcc = 0;
        this.scopeHistory.push({
          ch1: this.readProbeValue(this.scopeCh1) ?? 0,
          ch2: this.readProbeValue(this.scopeCh2) ?? 0,
        });
        if (this.scopeHistory.length > 220) this.scopeHistory.shift();
      }
    }

    this.globalFaults = faults;
    if (this.onFaultChange) this.onFaultChange(faults);
  }

  generateReportMarkdown() {
    const date = new Date().toISOString().slice(0, 10);
    const hasEstop = [...this.parts.values()].some(p => p.type === 'estop_button');
    const turrets = [...this.parts.values()].filter(p => p.type === 'pan_tilt_turret');
    const lines = [
      `# TARAGAY 3D Lab v4 — Otomatik Devre ve Malzeme Raporu`,
      ``,
      `**Tarih:** ${date} · **Bileşen:** ${this.parts.size} · **Kablo:** ${this.wires.size} · **Ağ (Net):** ${this.netCount}  `,
      `**Toplam Anlık Akım:** ${this.totalCurrentA.toFixed(2)} A · **Toplam Güç:** ${this.totalPowerW.toFixed(1)} W · **Aktif Arıza:** ${this.globalFaults.length}`,
      ``,
      `## 1. Malzeme Listesi ve Güç Bütçesi (BOM)`,
      ``,
      `| ID | Bileşen | Durum | Akım (mA) | Montaj / Kat / Not |`,
      `|---|---|---|---|---|`,
    ];
    for (const p of this.parts.values()) {
      const def = CATALOG[p.type];
      const st = p.fault ? `ARIZA (${p.fault})` : (p.powered ? 'ENERJİLİ' : 'KAPALI');
      const note = p.mountedOn
        ? `${p.mountedOn} · ${p.mountSlot} (Kat ${p.mountTier || 0})`
        : p.type === 'resistor_220' ? `${p.resistorOhms} Ω`
        : p.type === 'lora_sx1278' ? `RF Kanal ${p.rfChannel}`
        : p.type === 'lipo_6s' ? `SoC %${p.soc.toFixed(0)}`
        : p.type === 'fuse_10a' ? `${p.fuseRatingA}A ${p.fuseTripped ? '(ATTI)' : '(OK)'}` : '';
      lines.push(`| \`${p.id}\` | ${def.name} | ${st} | ${p.draw_mA} | ${note} |`);
    }
    lines.push(``, `## 2. Pin-to-Pin Bağlantı Matrisi (Netlist)`, ``, `| Kaynak | Hedef | Renk | Canlı Gerilim |`, `|---|---|---|---|`);
    for (const w of this.wires.values()) {
      const vTxt = w.voltage !== null ? `${w.voltage.toFixed(1)} V` : '—';
      lines.push(`| \`${w.fromPart}.${w.fromPin}\` | \`${w.toPart}.${w.toPin}\` | \`${w.color}\` | ${vTxt} |`);
    }
    lines.push(``, `## 3. Güvenlik Denetimi`, ``);
    lines.push(`- **Fiziksel E-Stop Butonu:** ${hasEstop ? 'MEVCUT' : 'EKSİK (Şartname zorunluluğu!)'}`);
    for (const turret of turrets) {
      lines.push(`- **${turret.id}:** Harekete Yasak \`${turret.noSlewMin}°..${turret.noSlewMax}°\` · Ateşe Yasak \`${turret.noFireMin}°..${turret.noFireMax}°\``);
    }
    lines.push(`- **Aktif Hatalar:** ${this.globalFaults.length === 0 ? 'Yok (Temiz)' : this.globalFaults.join('; ')}`);
    return lines.join('\n');
  }
}
