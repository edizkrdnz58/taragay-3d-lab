// Three.js 3D Masa v3: Ray-Sphere Lazer, 2-Eksen Paralaks Raycast, PiP Bounding Box, Menzil Çizgileri, Kıvılcım ve Pin Vurgu
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CATALOG } from '../sim/catalog.js';
import { getRayOriginLocalY } from '../sim/engine.js';
import { checkPinCompatibility, getPinRoleInfo } from '../sim/pin_meta.js';
import { createPartMesh, updatePartVisuals } from './meshes.js';

const MAX_FLOW_BEADS = 240;

export function computeDigitalBoresightViewOffset(pw, ph, rawIx, rawIy, zoom = 1.35) {
  const fullW = pw * zoom;
  const fullH = ph * zoom;
  const dx = Math.max(-pw * 0.42, Math.min(pw * 0.42, rawIx - pw / 2));
  const dy = Math.max(-ph * 0.42, Math.min(ph * 0.42, rawIy - ph / 2));
  const ox = (fullW - pw) / 2 + dx * zoom;
  const oy = (fullH - ph) / 2 + dy * zoom;
  return { fullW, fullH, ox, oy, shiftPxX: Math.round(dx), shiftPxY: Math.round(dy) };
}

function makeBenchMatTexture() {
  const c = document.createElement('canvas');
  c.width = 1440;
  c.height = 1280;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f2031';
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle ESD mat dots
  ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
  for (let x = 24; x < c.width; x += 36) {
    for (let y = 24; y < c.height; y += 36) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Bench covers x in [-18, 18] (width 36), z in [-18.5, 13.5] (depth 32)
  const worldToCanvas = (wx, wz) => [((wx + 18) / 36) * c.width, ((wz + 18.5) / 32) * c.height];
  const [ox, oy] = worldToCanvas(0, -2.0);
  const pxPerUnitX = c.width / 36;
  const ranges = [
    { m: 5, u: 5 / 2.2, color: 'rgba(34, 197, 94, 0.42)', label: '5 m (Heli / İHA)' },
    { m: 10, u: 10 / 2.2, color: 'rgba(56, 189, 248, 0.45)', label: '10 m (F-16 Başlangıç)' },
    { m: 15, u: 15 / 2.2, color: 'rgba(245, 158, 11, 0.45)', label: '15 m (Parkur Sınırı)' },
  ];
  for (const r of ranges) {
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 9]);
    ctx.beginPath();
    ctx.arc(ox, oy, r.u * pxPerUnitX, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = r.color.replace(/0\.\d+/, '0.92');
    ctx.font = 'bold 22px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(r.label, ox, Math.max(28, oy - r.u * pxPerUnitX - 10));
  }

  // Electronics work-zone frame
  const [zx1, zy1] = worldToCanvas(-8.5, -0.5);
  const [zx2, zy2] = worldToCanvas(8.5, 5.5);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.strokeRect(zx1, zy1, zx2 - zx1, zy2 - zy1);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.font = '18px Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('ELEKTRONİK TEZGAHI', zx1 + 14, zy2 - 14);

  // Outer border frame
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, c.width - 20, c.height - 20);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function autoWireColorForPin(partType, pinId) {
  const def = CATALOG[partType];
  const pin = def?.pins?.find(p => p.id === pinId);
  if (!pin) return '#38bdf8';
  if (pin.role === 'gnd' || pin.role === 'gnd_src' || pin.role === 'gnd_pass') return '#1e293b';
  if (pin.role === 'pwr_out' || pin.role === 'pwr_in' || pin.role === 'buck_in' || pin.role === 'buck_out') {
    return (pin.outV >= 10 || pinId.includes('24V') || pinId === 'IN+' || pinId === 'VM') ? '#ef4444' : '#f97316';
  }
  if (pin.role === 'uart_tx' || pin.role === 'uart_rx') return '#f59e0b';
  if (pin.role === 'i2c_sda') return '#10b981';
  if (pin.role === 'i2c_scl') return '#3b82f6';
  return '#a855f7';
}

export class Workbench3D {
  constructor(container, engine, callbacks = {}) {
    this.container = container;
    this.engine = engine;
    this.cb = callbacks;

    this.mode = 'move';
    this.wireColor = 'auto';
    this.selectedPartId = null;
    this.wireStart = null;
    this.showCurrentFlow = true;
    this.showLabels = true;
    this.focusSelectedWires = true;
    this.showPip = true;
    this.pipScale = 1;
    this.digitalBoresight = false;
    this.snapToGrid = false;
    this.highlightedWireId = null;
    this.hoveredWireId = null;
    this.selectedWireId = null;

    this.partViews = new Map();
    this.wireViews = new Map(); // wireId -> { mesh, curve }
    this.beamObjects = new Map();
    this.projMeshes = new Map();
    this.rfRings = [];
    this.particles = [];
    this._lastTurretAngles = new Map();
    this._hoveredPin = null;
    this._faultEmitAcc = 0;
    this._labelPool = new Map();
    this._pinLabelEls = [];
    this._labelsOverlay = null;

    this._initScene();
    this._initEvents();
    this.engine.raycastCallback = (part, kind) => this._performSensorRaycast(part, kind);
    this.engine.onBalloonPop = (part) => this._spawnBalloonPop(part);
    this.engine.onRfPulse = (part) => this._spawnRfPulse(part);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b111b);
    this.scene.fog = new THREE.Fog(0x0b111b, 38, 90);

    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 140);
    this.camera.position.set(7.4, 8.2, 9.6);

    // Secondary camera for live OV9782 YKİ PiP (zero second WebGL context!)
    this.pipCamera = new THREE.PerspectiveCamera(48, 280 / 172, 0.15, 60);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setScissorTest(true);
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 0.4, -1.2);
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 55;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };

    // Lights
    this.scene.add(new THREE.HemisphereLight(0xcbe0ff, 0x1e293b, 0.92));
    const dir = new THREE.DirectionalLight(0xffffff, 1.35);
    dir.position.set(8, 14, 9);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.left = -12; dir.shadow.camera.right = 12;
    dir.shadow.camera.top = 12; dir.shadow.camera.bottom = -12;
    this.scene.add(dir);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.45);
    rim.position.set(-10, 6, -10);
    this.scene.add(rim);

    // Expanded 36x32 free-space ESD workbench + 5m / 10m / 15m range arcs
    const benchMat = new THREE.MeshStandardMaterial({
      map: makeBenchMatTexture(),
      roughness: 0.78,
      metalness: 0.12,
    });
    const bench = new THREE.Mesh(new THREE.BoxGeometry(36, 0.16, 32), benchMat);
    bench.position.set(0, -0.08, -2.5);
    bench.receiveShadow = true;
    this.scene.add(bench);

    const grid = new THREE.GridHelper(36, 72, 0x244266, 0x17283d);
    grid.position.set(0, 0.004, -2.5);
    grid.material.transparent = true;
    grid.material.opacity = 0.35;
    this.scene.add(grid);

    // Single InstancedMesh for current-flow beads (1 draw call!)
    const beadGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const beadMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    this.flowMesh = new THREE.InstancedMesh(beadGeo, beadMat, MAX_FLOW_BEADS);
    this.flowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.flowMesh.count = 0;
    this.scene.add(this.flowMesh);
    this._dummy = new THREE.Object3D();

    // Temp wiring preview curve (18-point arch)
    const pts = Array.from({ length: 18 }, () => new THREE.Vector3());
    const tmpGeo = new THREE.BufferGeometry().setFromPoints(pts);
    this.tempWire = new THREE.Line(tmpGeo, new THREE.LineBasicMaterial({ color: 0x38bdf8 }));
    this.tempWire.visible = false;
    this.tempWire.frustumCulled = false;
    this.scene.add(this.tempWire);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.dragging = null;
  }

  _initEvents() {
    const dom = this.renderer.domElement;
    this._onResize = () => {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', this._onResize);

    dom.addEventListener('pointerdown', (e) => this._handlePointerDown(e));
    window.addEventListener('pointermove', (e) => this._handlePointerMove(e));
    window.addEventListener('pointerup', () => this._handlePointerUp());
    dom.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.key === 'Escape') {
        this.cancelWire();
        this.selectWire(null);
        this.selectPart(null);
      } else if ((e.key === 'r' || e.key === 'R') && this.selectedPartId) {
        this.rotatePart(this.selectedPartId, Math.PI / 4);
      } else if (e.key === 'Delete' && this.selectedPartId) {
        this.removePart(this.selectedPartId);
      }
    });
  }

  _updatePointer(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  getWorldPointAtClient(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * 2 - 1;
    const py = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(px, py), this.camera);
    const out = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), out)) {
      return [
        Math.max(-17, Math.min(17, Number(out.x.toFixed(2)))),
        0,
        Math.max(-17.5, Math.min(12.5, Number(out.z.toFixed(2)))),
      ];
    }
    return [0, 0, 0];
  }

  _raycastAll() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets = [];
    for (const v of this.partViews.values()) targets.push(v.group);
    for (const wv of this.wireViews.values()) targets.push(wv.mesh);
    return this.raycaster.intersectObjects(targets, true);
  }

  _handlePointerDown(e) {
    if (e.button !== 0) return;
    this._updatePointer(e);
    const hits = this._raycastAll();
    const pinHit = hits.find(h => h.object.userData?.isPin);
    const wireHit = hits.find(h => h.object.userData?.isWire);
    const partHit = hits.find(h => h.object.userData?.partId);

    // Direct 3D interactive controls (E-Stop, Limit Switch, Push Button)
    if (partHit && this.mode === 'move') {
      const inter = partHit.object.userData.interact;
      const p = this.engine.parts.get(partHit.object.userData.partId);
      if (p && inter === 'estop') {
        p.estopPressed = !p.estopPressed;
        this.selectPart(p.id);
        this.cb.onToast?.(p.estopPressed ? 'E-STOP BASILDI! Tüm güç kesildi.' : 'E-STOP serbest bırakıldı.');
        this.cb.onStateChange?.();
        return;
      }
      if (p && inter === 'limit_switch') {
        p.switchPressed = !p.switchPressed;
        this.selectPart(p.id);
        this.cb.onToast?.(p.switchPressed ? 'Limit Switch: Basılı (NO kapalı)' : 'Limit Switch: Açık (NC kapalı)');
        this.cb.onStateChange?.();
        return;
      }
      if (p && inter === 'push_button') {
        p.buttonPressed = !p.buttonPressed;
        this.selectPart(p.id);
        this.cb.onToast?.(p.buttonPressed ? 'Buton: Basılı (A↔B kapalı)' : 'Buton: Açık');
        this.cb.onStateChange?.();
        return;
      }
      if (p && inter === 'fuse') {
        p.fuseTripped = false;
        p.fault = null; p.faultMsg = '';
        this.selectPart(p.id);
        this.cb.onToast?.('Sigorta resetlendi (OK).');
        this.cb.onStateChange?.();
        return;
      }
      if (p && inter === 'lipo') {
        p.psuOn = !p.psuOn;
        this.selectPart(p.id);
        this.cb.onToast?.(p.psuOn ? '6S LiPo gücü açıldı.' : '6S LiPo gücü kapatıldı.');
        this.cb.onStateChange?.();
        return;
      }
      if (p && inter === 'battery_9v') {
        p.psuOn = !p.psuOn;
        this.selectPart(p.id);
        this.cb.onToast?.(p.psuOn ? '9V pil bağlandı.' : '9V pil devreden çıkarıldı.');
        this.cb.onStateChange?.();
        return;
      }
      if (p && inter === 'slide_switch') {
        p.slidePos = (p.slidePos || 0) === 0 ? 1 : 0;
        this.selectPart(p.id);
        this.cb.onToast?.(p.slidePos === 0 ? 'Sürgülü Anahtar: COM↔A' : 'Sürgülü Anahtar: COM↔B');
        this.cb.onStateChange?.();
        return;
      }
      if (p && inter === 'pir') {
        p.pirTriggered = !p.pirTriggered;
        this.selectPart(p.id);
        this.cb.onToast?.(p.pirTriggered ? 'PIR: Hareket algılandı!' : 'PIR: Beklemede.');
        this.cb.onStateChange?.();
        return;
      }
      if (p && inter === 'joy_sw') {
        p.joyPressed = !p.joyPressed;
        this.selectPart(p.id);
        this.cb.onToast?.(p.joyPressed ? 'Joystick SW: Basılı' : 'Joystick SW: Bırakıldı');
        this.cb.onStateChange?.();
        return;
      }
      if (p && inter && inter.startsWith('dip')) {
        const idx = Number(inter.slice(3)) - 1;
        if (idx >= 0 && idx < 4) {
          p.dipStates[idx] = !p.dipStates[idx];
          this.selectPart(p.id);
          this.cb.onToast?.(`DIP ${idx + 1}: ${p.dipStates[idx] ? 'AÇIK' : 'KAPALI'}`);
          this.cb.onStateChange?.();
          return;
        }
      }
    }

    // Wire mode or clicking directly on a pin
    if (this.mode === 'wire' || (pinHit && !this.dragging && this.mode === 'move')) {
      if (pinHit) {
        const { partId, pinId } = pinHit.object.userData;
        if (!this.wireStart) {
          this.startWiringFrom(partId, pinId);
        } else {
          this.connectPins(this.wireStart.partId, this.wireStart.pinId, partId, pinId);
          this.cancelWire();
        }
        this.controls.enabled = false;
        setTimeout(() => { if (!this.dragging) this.controls.enabled = true; }, 120);
        return;
      } else if (this.mode === 'wire') {
        this.cancelWire();
        return;
      }
    }

    if (this.mode === 'delete') {
      if (wireHit) { this.removeWire(wireHit.object.userData.wireId); return; }
      if (partHit) { this.removePart(partHit.object.userData.partId); return; }
    }

    if (this.mode === 'rotate' && partHit) {
      this.rotatePart(partHit.object.userData.partId, Math.PI / 4);
      this.selectPart(partHit.object.userData.partId);
      return;
    }

    if (partHit) {
      const partId = partHit.object.userData.partId;
      const p = this.engine.parts.get(partId);
      if (!p) return;
      this.selectWire(null);
      this.selectPart(partId);
      if (p.mountedOn) {
        this.cb.onToast?.(`${CATALOG[p.type].short} tarete monte — taşımak için önce sağ panelden ayır.`);
        return;
      }
      this.controls.enabled = false;
      this.dragPlane.set(new THREE.Vector3(0, 1, 0), -p.pos[1]);
      const hitPt = new THREE.Vector3();
      this.raycaster.ray.intersectPlane(this.dragPlane, hitPt);
      this.dragging = {
        partId,
        offsetX: p.pos[0] - hitPt.x,
        offsetZ: p.pos[2] - hitPt.z,
        verticalMode: e.shiftKey,
        startY: p.pos[1],
        startClientY: e.clientY,
        undoSaved: false,
      };
    } else if (wireHit) {
      const wid = wireHit.object.userData.wireId;
      this.selectWire(wid);
      this.cb.onToast?.(`Kablo seçildi: ${wireHit.object.userData.label}`);
    } else {
      this.selectWire(null);
    }
  }

  _handlePointerMove(e) {
    const local = this._updatePointer(e);

    if (this.dragging) {
      const p = this.engine.parts.get(this.dragging.partId);
      const view = this.partViews.get(this.dragging.partId);
      if (p && view) {
        if (!this.dragging.undoSaved) {
          this.engine.pushUndo();
          this.dragging.undoSaved = true;
        }
        if (this.dragging.verticalMode || e.shiftKey) {
          const dy = (this.dragging.startClientY - e.clientY) * 0.015;
          p.pos[1] = Math.max(0, Math.min(4.0, this.dragging.startY + dy));
          if (p.type === 'target_balloon') p.balloonBasePos[1] = p.pos[1];
        } else {
          this.raycaster.setFromCamera(this.pointer, this.camera);
          const hitPt = new THREE.Vector3();
          if (this.raycaster.ray.intersectPlane(this.dragPlane, hitPt)) {
            let nx = Math.max(-17.2, Math.min(17.2, hitPt.x + this.dragging.offsetX));
            let nz = Math.max(-17.5, Math.min(12.5, hitPt.z + this.dragging.offsetZ));
            if (this.snapToGrid) {
              nx = Math.round(nx * 4) / 4;
              nz = Math.round(nz * 4) / 4;
            }
            p.pos[0] = nx;
            p.pos[2] = nz;
            // Rest cleanly on top of any rail_mount_plate underneath
            if (p.type !== 'rail_mount_plate' && p.type !== 'target_balloon' && !this.dragging.verticalMode) {
              let plateY = 0;
              for (const other of this.engine.parts.values()) {
                if (other.type !== 'rail_mount_plate' || other.id === p.id) continue;
                if (Math.abs(nx - other.pos[0]) < 1.65 && Math.abs(nz - other.pos[2]) < 1.05) {
                  plateY = Math.max(plateY, other.pos[1] + 0.14);
                }
              }
              p.pos[1] = plateY;
            }
            if (p.type === 'target_balloon') {
              p.balloonBasePos[0] = p.pos[0];
              p.balloonBasePos[2] = p.pos[2];
            }
          }
        }
        view.group.position.set(p.pos[0], p.pos[1], p.pos[2]);
        this._rebuildWiresForPart(p.id);
        if (p.type === 'pan_tilt_turret') {
          this._syncMountedParts(true);
        }
      }
      return;
    }

    const hits = this._raycastAll();
    const pinHit = hits.find(h => h.object.userData?.isPin);
    const wireHit = !pinHit ? hits.find(h => h.object.userData?.isWire) : null;
    const nextPin = pinHit ? (pinHit.object.userData.visualPin || pinHit.object) : null;
    if (this._hoveredPin !== nextPin) {
      if (this._hoveredPin) {
        this._hoveredPin.scale.setScalar(1);
        if (this._hoveredPin.material?.emissive) {
          this._hoveredPin.material.emissive.setHex(0x000000);
          this._hoveredPin.material.emissiveIntensity = 0;
        }
      }
      this._hoveredPin = nextPin;
    }

    if (this.wireStart) {
      const p1 = this.getPinWorldPos(this.wireStart.partId, this.wireStart.pinId);
      let p2 = null;
      let lineHex = 0x38bdf8;
      if (pinHit) {
        const { partId, pinId } = pinHit.object.userData;
        p2 = this.getPinWorldPos(partId, pinId);
        const fromP = this.engine.parts.get(this.wireStart.partId);
        const toP = this.engine.parts.get(partId);
        const fromDef = fromP ? CATALOG[fromP.type]?.pins?.find(x => x.id === this.wireStart.pinId) : null;
        const toDef = toP ? CATALOG[toP.type]?.pins?.find(x => x.id === pinId) : null;
        const compat = checkPinCompatibility(fromP, fromDef, toP, toDef);
        lineHex = compat.danger ? 0xef4444 : compat.compat ? 0x22c55e : 0x38bdf8;
      } else {
        this.raycaster.setFromCamera(this.pointer, this.camera);
        p2 = new THREE.Vector3();
        this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.35), p2);
      }
      if (p1 && p2) {
        const curve = this._buildWireCurve(p1, p2);
        const sampled = curve.getPoints(17);
        const attr = this.tempWire.geometry.attributes.position;
        for (let i = 0; i < sampled.length; i++) {
          attr.setXYZ(i, sampled[i].x, sampled[i].y, sampled[i].z);
        }
        attr.needsUpdate = true;
        this.tempWire.material.color.setHex(lineHex);
      }
    }

    this.hoveredWireId = wireHit ? wireHit.object.userData.wireId : null;

    if (pinHit) {
      const { partId, pinId, pinLabel } = pinHit.object.userData;
      const p = this.engine.parts.get(partId);
      const pinDef = p ? CATALOG[p.type]?.pins?.find(x => x.id === pinId) : null;
      const roleInfo = pinDef ? getPinRoleInfo(pinDef.role) : null;
      const st = this.engine.pinStates.get(`${partId}:${pinId}`);
      const vTxt = st?.voltage !== null && st?.voltage !== undefined ? `${st.voltage.toFixed(1)}V` : 'Boşta';
      let compatHint = '';
      if (this.wireStart) {
        const fromP = this.engine.parts.get(this.wireStart.partId);
        const fromDef = fromP ? CATALOG[fromP.type]?.pins?.find(x => x.id === this.wireStart.pinId) : null;
        const c = checkPinCompatibility(fromP, fromDef, p, pinDef);
        if (c.danger) compatHint = ` · ⚠ ${c.reason}`;
        else if (c.compat) compatHint = ` · ✓ ${c.reason}`;
      }
      this.cb.onHover?.({
        x: local.x,
        y: local.y,
        text: `${partId} · ${pinLabel}${roleInfo ? ` [${roleInfo.label}]` : ''} (${vTxt})${compatHint}`,
      });
      this.renderer.domElement.style.cursor = 'crosshair';
      return;
    }
    if (wireHit) {
      const w = this.engine.wires.get(wireHit.object.userData.wireId);
      if (w) {
        const vTxt = w.short ? 'KISA DEVRE!' : w.live ? `${(w.voltage || 0).toFixed(1)}V` : 'Sinyal / Pasif';
        this.cb.onHover?.({
          x: local.x,
          y: local.y,
          text: `🔌 ${w.fromPart}.${w.fromPin} ━━▶ ${w.toPart}.${w.toPin} (${vTxt})`,
        });
        this.renderer.domElement.style.cursor = this.mode === 'delete' ? 'not-allowed' : 'pointer';
        return;
      }
    }
    const partHit = hits.find(h => h.object.userData?.partId);
    if (partHit) {
      const p = this.engine.parts.get(partHit.object.userData.partId);
      if (p) {
        const hint = p.type === 'estop_button' ? ' [Tıkla: E-Stop]'
          : p.type === 'push_button' ? ' [Tıkla: Buton]'
          : p.type === 'limit_switch' ? ' [Tıkla: Switch]' : '';
        this.cb.onHover?.({ x: local.x, y: local.y, text: `${CATALOG[p.type].name}${hint}` });
        this.renderer.domElement.style.cursor = this.mode === 'delete' ? 'not-allowed' : 'pointer';
        return;
      }
    }
    this.cb.onHover?.(null);
    this.renderer.domElement.style.cursor = this.mode === 'wire' ? 'crosshair' : 'default';
  }

  _handlePointerUp() {
    if (this.dragging) {
      this.dragging = null;
      this.controls.enabled = true;
      this.cb.onStateChange?.();
    }
  }

  startWiringFrom(partId, pinId) {
    this.wireStart = { partId, pinId };
    this.tempWire.visible = true;
    const p1 = this.getPinWorldPos(partId, pinId);
    if (p1) {
      const attr = this.tempWire.geometry.attributes.position;
      for (let i = 0; i < attr.count; i++) attr.setXYZ(i, p1.x, p1.y, p1.z);
      attr.needsUpdate = true;
    }
    this.cb.onWireStartChange?.(this.wireStart);
    this.cb.onToast?.(`Kablo: ${partId}.${pinId} → Yeşil yanan uyumlu pine tıkla`);
  }

  connectPins(fromPartId, fromPinId, toPartId, toPinId) {
    const fromP = this.engine.parts.get(fromPartId);
    const toP = this.engine.parts.get(toPartId);
    const fromDef = fromP ? CATALOG[fromP.type]?.pins?.find(x => x.id === fromPinId) : null;
    const toDef = toP ? CATALOG[toP.type]?.pins?.find(x => x.id === toPinId) : null;
    const compat = checkPinCompatibility(fromP, fromDef, toP, toDef);
    const color = this.wireColor === 'auto'
      ? autoWireColorForPin(fromP?.type, fromPinId)
      : this.wireColor;
    this.engine.pushUndo();
    const w = this.engine.addWire(fromPartId, fromPinId, toPartId, toPinId, color);
    if (w) {
      this._createWireMesh(w);
      this.selectWire(w.id);
      const warnTxt = compat.danger ? ` (⚠ ${compat.reason})` : '';
      this.cb.onToast?.(`Bağlandı: ${w.fromPart}.${w.fromPin} ↔ ${w.toPart}.${w.toPin}${warnTxt}`);
      this.cb.onStateChange?.();
    }
    return w;
  }

  cancelWire() {
    this.wireStart = null;
    this.tempWire.visible = false;
    this.cb.onWireStartChange?.(null);
  }
  setMode(mode) { this.mode = mode; if (mode !== 'wire') this.cancelWire(); }
  setWireColor(color) { this.wireColor = color; }
  setHighlightedWire(wireId) { this.highlightedWireId = wireId || null; }
  selectWire(wireId) {
    this.selectedWireId = wireId || null;
    this.cb.onSelectWire?.(this.selectedWireId);
  }
  selectPart(partId) {
    this.selectedPartId = partId;
    this.cb.onSelect?.(partId);
  }

  rotatePart(partId, deltaRad) {
    const p = this.engine.parts.get(partId);
    const v = this.partViews.get(partId);
    if (!p || !v || p.mountedOn) return;
    p.rotY += deltaRad;
    v.group.rotation.y = p.rotY;
    this._rebuildWiresForPart(partId);
    if (p.type === 'pan_tilt_turret') this._syncMountedParts(true);
    this.cb.onStateChange?.();
  }

  syncAllFromEngine() {
    this.cancelWire();
    this.selectedWireId = null;
    this.hoveredWireId = null;
    this.highlightedWireId = null;
    for (const v of this.partViews.values()) this.scene.remove(v.group);
    this.partViews.clear();
    for (const wv of this.wireViews.values()) {
      this.scene.remove(wv.mesh);
      wv.mesh.geometry.dispose();
      wv.mesh.material.dispose();
    }
    this.wireViews.clear();
    for (const bm of this.beamObjects.values()) this.scene.remove(bm.group);
    this.beamObjects.clear();
    this._lastTurretAngles.clear();

    for (const p of this.engine.parts.values()) this._createPartView(p);
    // Sync mount positions BEFORE building wires so wires attach cleanly!
    for (const [id, view] of this.partViews) {
      const p = this.engine.parts.get(id);
      if (p) updatePartVisuals(p, view.refs, false, this.engine.time);
    }
    this._syncMountedParts(true);
    for (const w of this.engine.wires.values()) this._createWireMesh(w);
  }

  _createPartView(part) {
    const view = createPartMesh(part);
    this.scene.add(view.group);
    this.partViews.set(part.id, view);
    if (['tf02_pro', 'ov9782_cam', 'thermal_mlx90640', 'hcsr04', 'laser_module'].includes(part.type)) {
      this._createBeamObject(part);
    }
    return view;
  }

  duplicatePart(partId) {
    const src = this.engine.parts.get(partId);
    if (!src) return null;
    this.engine.pushUndo();
    const pos = src.mountedOn
      ? [src.pos[0] + 1.4, 0, src.pos[2] + 1.2]
      : [src.pos[0] + 1.6, src.pos[1], src.pos[2] + 0.6];
    const extra = {
      resistorOhms: src.resistorOhms,
      potValue: src.potValue,
      balloonColor: src.balloonColor,
      targetModel: src.targetModel,
      balloonSway: src.balloonSway,
      rfChannel: src.rfChannel,
      fuseRatingA: src.fuseRatingA,
      code: src.code,
    };
    const p = this.engine.addPart(src.type, pos, src.rotY, null, extra);
    this._createPartView(p);
    this.selectPart(p.id);
    this.cb.onToast?.(`Çoğaltıldı: ${p.id}`);
    this.cb.onStateChange?.();
    return p;
  }

  setCameraPreset(name) {
    if (name === 'overview') {
      this.camera.position.set(7.4, 8.2, 9.6);
      this.controls.target.set(0, 0.4, -1.2);
    } else if (name === 'bench') {
      this.camera.position.set(0, 8.8, 7.6);
      this.controls.target.set(0, 0.2, 1.5);
    } else if (name === 'turret') {
      const t = [...this.engine.parts.values()].find(p => p.type === 'pan_tilt_turret');
      const tx = t ? t.pos[0] : 0, tz = t ? t.pos[2] : -2.0;
      this.camera.position.set(tx + 2.8, 2.8, tz + 3.6);
      this.controls.target.set(tx, 1.5, tz);
    } else if (name === 'range') {
      this.camera.position.set(-10.5, 6.2, -5.5);
      this.controls.target.set(0, 1.2, -5.5);
    }
    this.controls.update();
  }

  addPart(type, pos) {
    this.engine.pushUndo();
    const p = this.engine.addPart(type, pos, 0);
    this._createPartView(p);
    this.selectPart(p.id);
    this.cb.onToast?.(`Eklendi: ${CATALOG[type].name}`);
    this.cb.onStateChange?.();
    return p;
  }

  removePart(partId) {
    this.engine.pushUndo();
    const view = this.partViews.get(partId);
    if (view) { this.scene.remove(view.group); this.partViews.delete(partId); }
    const bm = this.beamObjects.get(partId);
    if (bm) { this.scene.remove(bm.group); this.beamObjects.delete(partId); }
    this.engine.removePart(partId);
    for (const [wid, wv] of this.wireViews) {
      if (!this.engine.wires.has(wid)) {
        this.scene.remove(wv.mesh);
        wv.mesh.geometry.dispose();
        wv.mesh.material.dispose();
        this.wireViews.delete(wid);
      }
    }
    if (this.selectedPartId === partId) this.selectPart(null);
    this.cb.onToast?.('Bileşen silindi.');
    this.cb.onStateChange?.();
  }

  removeWire(wireId) {
    this.engine.pushUndo();
    if (this.selectedWireId === wireId) this.selectWire(null);
    if (this.highlightedWireId === wireId) this.highlightedWireId = null;
    if (this.hoveredWireId === wireId) this.hoveredWireId = null;
    const wv = this.wireViews.get(wireId);
    if (wv) {
      this.scene.remove(wv.mesh);
      wv.mesh.geometry.dispose();
      wv.mesh.material.dispose();
      this.wireViews.delete(wireId);
    }
    this.engine.removeWire(wireId);
    this.cb.onToast?.('Kablo silindi.');
    this.cb.onStateChange?.();
  }

  _syncMountedParts(forceWireRebuild = false) {
    const localVec = new THREE.Vector3();
    const wPos = new THREE.Vector3();
    const wQuat = new THREE.Quaternion();

    for (const [id, p] of this.engine.parts) {
      if (p.type !== 'pan_tilt_turret') continue;
      const tv = this.partViews.get(id);
      if (!tv) continue;
      tv.group.updateMatrixWorld(true);
    }

    for (const [id, p] of this.engine.parts) {
      if (!p.mountedOn || !p.mountSlot) continue;
      const tv = this.partViews.get(p.mountedOn);
      const tp = this.engine.parts.get(p.mountedOn);
      const cv = this.partViews.get(id);
      const pivot = tv?.refs.tiltPivot;
      if (!pivot || !cv || !tp) continue;

      const [lx, ly, lz] = this.engine.getMountLocalPos(p);
      const [bp, by] = p.mountAngles || [0, 0];
      localVec.set(lx, ly, lz).applyMatrix4(pivot.matrixWorld);
      pivot.getWorldQuaternion(wQuat);
      if (bp !== 0 || by !== 0) {
        const bQuat = new THREE.Quaternion().setFromEuler(
          new THREE.Euler((bp * Math.PI) / 180, (-by * Math.PI) / 180, 0, 'YXZ')
        );
        wQuat.multiply(bQuat);
      }
      cv.group.position.copy(localVec);
      cv.group.quaternion.copy(wQuat);
      p.pos[0] = localVec.x; p.pos[1] = localVec.y; p.pos[2] = localVec.z;

      const prev = this._lastTurretAngles.get(id);
      const changed = forceWireRebuild || !prev
        || Math.abs(prev.a - tp.angle) > 0.15
        || Math.abs(prev.t - tp.tiltAngle) > 0.15
        || prev.tier !== (p.mountTier || 0)
        || prev.slot !== p.mountSlot
        || Math.abs((prev.ox || 0) - lx) > 0.005
        || Math.abs((prev.oy || 0) - ly) > 0.005
        || Math.abs((prev.bp || 0) - bp) > 0.05
        || Math.abs((prev.by || 0) - by) > 0.05;
      if (changed) {
        this._rebuildWiresForPart(id);
        this._lastTurretAngles.set(id, { a: tp.angle, t: tp.tiltAngle, tier: p.mountTier || 0, slot: p.mountSlot, ox: lx, oy: ly, bp, by });
      }
    }
  }

  getPinWorldPos(partId, pinId) {
    const view = this.partViews.get(partId);
    const pm = view?.refs.pinMeshes.get(pinId);
    if (!pm) return null;
    view.group.updateMatrixWorld(true);
    const out = new THREE.Vector3();
    pm.getWorldPosition(out);
    return out;
  }

  _buildWireCurve(p1, p2) {
    const dist = p1.distanceTo(p2);
    const arcH = Math.min(1.6, 0.32 + dist * 0.14);
    const mid1 = new THREE.Vector3().lerpVectors(p1, p2, 0.25); mid1.y += arcH * 0.85;
    const mid2 = new THREE.Vector3().lerpVectors(p1, p2, 0.75); mid2.y += arcH * 0.85;
    return new THREE.CatmullRomCurve3([p1, mid1, mid2, p2]);
  }

  _createWireMesh(wire) {
    const p1 = this.getPinWorldPos(wire.fromPart, wire.fromPin);
    const p2 = this.getPinWorldPos(wire.toPart, wire.toPin);
    if (!p1 || !p2) return;
    const curve = this._buildWireCurve(p1, p2);
    const geo = new THREE.TubeGeometry(curve, 20, 0.03, 8, false);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(wire.color),
      roughness: 0.42,
      metalness: 0.12,
      transparent: true,
      opacity: 1,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.userData = {
      isWire: true,
      wireId: wire.id,
      label: `${wire.fromPart}.${wire.fromPin} ↔ ${wire.toPart}.${wire.toPin}`,
    };
    this.scene.add(mesh);
    this.wireViews.set(wire.id, { mesh, curve });
  }

  _rebuildWiresForPart(partId) {
    for (const w of this.engine.wires.values()) {
      if (w.fromPart === partId || w.toPart === partId) {
        const wv = this.wireViews.get(w.id);
        const p1 = this.getPinWorldPos(w.fromPart, w.fromPin);
        const p2 = this.getPinWorldPos(w.toPart, w.toPin);
        if (wv && p1 && p2) {
          const curve = this._buildWireCurve(p1, p2);
          wv.curve = curve;
          wv.mesh.geometry.dispose();
          wv.mesh.geometry = new THREE.TubeGeometry(curve, 20, 0.03, 8, false);
        }
      }
    }
  }

  _createBeamObject(part) {
    const grp = new THREE.Group();
    const isLaser = part.type === 'laser_module';
    const isCam = part.type === 'ov9782_cam';
    const beamColor = isLaser ? 0xff1e42 : isCam ? 0x6366f1 : part.type === 'hcsr04' ? 0x38bdf8 : 0x0ea5e9;

    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -5)]);
    const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: beamColor, transparent: true, opacity: isLaser ? 0.95 : 0.72 }));
    grp.add(line);

    let tube = null;
    if (isLaser) {
      const tGeo = new THREE.CylinderGeometry(0.025, 0.025, 1, 8);
      tGeo.rotateX(Math.PI / 2);
      tube = new THREE.Mesh(tGeo, new THREE.MeshBasicMaterial({ color: 0xff2b4a, transparent: true, opacity: 0.92 }));
      grp.add(tube);
    }

    let cone = null;
    if (isCam || part.type === 'hcsr04') {
      const cGeo = new THREE.ConeGeometry(isCam ? 1.85 : 1.05, 7.0, isCam ? 4 : 20, 1, true);
      cGeo.rotateX(-Math.PI / 2); cGeo.translate(0, 0, -3.5);
      cone = new THREE.Mesh(cGeo, new THREE.MeshBasicMaterial({ color: beamColor, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false }));
      grp.add(cone);
    }

    const hitDot = new THREE.Mesh(
      new THREE.SphereGeometry(isLaser ? 0.1 : 0.08, 12, 10),
      new THREE.MeshBasicMaterial({ color: isLaser ? 0xfef08a : 0x38bdf8 })
    );
    hitDot.visible = false;
    grp.add(hitDot);

    grp.visible = false;
    this.scene.add(grp);
    this.beamObjects.set(part.id, { group: grp, line, tube, cone, hitDot });
  }

  _performSensorRaycast(part, kind) {
    const view = this.partViews.get(part.id);
    if (!view) return null;
    view.group.updateMatrixWorld(true);

    const originY = getRayOriginLocalY(part.type);
    const origin = new THREE.Vector3(0, originY, -0.45);
    origin.applyMatrix4(view.group.matrixWorld);
    const forward = new THREE.Vector3(0, 0, -1).transformDirection(view.group.matrixWorld).normalize();
    const localRight = new THREE.Vector3(1, 0, 0).transformDirection(view.group.matrixWorld).normalize();
    const localUp = new THREE.Vector3(0, 1, 0).transformDirection(view.group.matrixWorld).normalize();

    const R = 0.48; // exact balloon sphere radius
    const fovCone = kind === 'thermal' ? 52 : kind === 'camera' ? 40 : kind === 'ultrasonic' ? 24 : kind === 'lidar' ? 48 : 0;
    const detections = [];
    let best = null;

    for (const target of this.engine.parts.values()) {
      if (target.type !== 'target_balloon' || target.balloonPopped) continue;
      const tPos = new THREE.Vector3(target.pos[0], target.pos[1] + 1.05, target.pos[2]);
      const isEnemy = target.balloonColor !== 'blue';
      const modelTag = (target.targetModel || 'balloon').toUpperCase();
      const label = `${isEnemy ? 'DUSMAN' : 'DOST'} ${modelTag === 'BALLOON' ? '' : modelTag}`.trim();

      if (kind === 'laser') {
        // Exact ray-sphere intersection: |origin + t*forward - tPos|^2 = R^2
        const oc = origin.clone().sub(tPos);
        const b = oc.dot(forward);
        const c = oc.dot(oc) - R * R;
        const disc = b * b - c;
        if (disc < 0) continue;
        let t = -b - Math.sqrt(disc);
        if (t < 0) t = -b + Math.sqrt(disc);
        if (t <= 0 || t > 18) continue;
        const hitPt = origin.clone().addScaledVector(forward, t);
        const perp = Math.sqrt(Math.max(0, oc.dot(oc) - b * b));
        if (!best || t < best._rawDist) {
          best = {
            _rawDist: t,
            perp: Number(perp.toFixed(4)),
            detected: true,
            distance_m: Number((t * 2.2).toFixed(2)),
            targetId: target.id,
            isEnemy,
            label,
            targetAngleDeg: 0,
            targetPitchDeg: 0,
            hitPoint: [hitPt.x, hitPt.y, hitPt.z],
          };
        }
      } else {
        const toT = tPos.clone().sub(origin);
        const distUnits = toT.length();
        if (distUnits > 18 || distUnits < 0.05) continue;
        const dirT = toT.clone().normalize();
        const dot = Math.max(-1, Math.min(1, forward.dot(dirT)));
        const angleDeg = (Math.acos(dot) * 180) / Math.PI;
        if (angleDeg > fovCone) continue;

        const fwdDist = Math.max(0.2, toT.dot(forward));
        const signedYaw = Math.atan2(toT.dot(localRight), fwdDist) * (180 / Math.PI);
        const signedPitch = Math.atan2(toT.dot(localUp), fwdDist) * (180 / Math.PI);

        // Monocular pinhole distance from known balloon diameter (0.96 u = 2.112 m) & OV9782 48° VFOV
        let monoDistance_m = null;
        let monoRawDist = null;
        let bboxWidthPx = null;
        if (kind === 'camera') {
          const fPx = (168 / 2) / Math.tan((48 * Math.PI) / 360);
          bboxWidthPx = Math.max(4, Math.round((fPx * 0.96) / Math.max(0.5, fwdDist)));
          monoRawDist = (fPx * 0.96) / bboxWidthPx;
          monoDistance_m = Number((monoRawDist * 2.2).toFixed(2));
        }

        const rec = {
          _rawDist: fwdDist,
          detected: true,
          distance_m: Number((distUnits * 2.2).toFixed(2)),
          monoDistance_m,
          monoRawDist,
          bboxWidthPx,
          targetId: target.id,
          isEnemy,
          label,
          targetAngleDeg: Number(signedYaw.toFixed(2)),
          targetPitchDeg: Number(signedPitch.toFixed(2)),
          hitPoint: [tPos.x, tPos.y, tPos.z],
        };
        detections.push(rec);
        // Prioritize enemy (red) targets over friendly (blue) targets!
        const better = !best
          || (rec.isEnemy && !best.isEnemy)
          || (rec.isEnemy === best.isEnemy && rec._rawDist < best._rawDist);
        if (better) best = rec;
      }
    }

    if (best && kind !== 'laser') {
      best.allDetections = detections;
    }
    return best;
  }

  _emitFaultParticles(dt) {
    this._faultEmitAcc += dt;
    if (this._faultEmitAcc < 0.09) return;
    this._faultEmitAcc = 0;
    const sparkGeo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
    const smokeGeo = new THREE.SphereGeometry(0.09, 6, 6);
    for (const p of this.engine.parts.values()) {
      if (p.fault !== 'OVER_VOLTAGE' && p.fault !== 'SHORT_CIRCUIT') continue;
      if (this.particles.length > 90) break;
      const isSpark = Math.random() > 0.4;
      const m = new THREE.Mesh(
        isSpark ? sparkGeo : smokeGeo,
        new THREE.MeshBasicMaterial({
          color: isSpark ? (Math.random() > 0.4 ? 0xf97316 : 0xfef08a) : 0x64748b,
          transparent: true,
          opacity: isSpark ? 0.95 : 0.45,
        })
      );
      m.position.set(p.pos[0] + (Math.random() - 0.5) * 0.5, p.pos[1] + 0.35, p.pos[2] + (Math.random() - 0.5) * 0.4);
      const vel = isSpark
        ? new THREE.Vector3((Math.random() - 0.5) * 3.2, 2.2 + Math.random() * 2.5, (Math.random() - 0.5) * 3.2)
        : new THREE.Vector3((Math.random() - 0.5) * 0.4, 1.3 + Math.random() * 0.6, (Math.random() - 0.5) * 0.4);
      this.scene.add(m);
      this.particles.push({ mesh: m, vel, life: isSpark ? 0.45 : 1.0, isSmoke: !isSpark });
    }
  }

  _spawnBalloonPop(part) {
    const color = part.balloonColor === 'blue' ? 0x3b82f6 : 0xef4444;
    const center = new THREE.Vector3(part.pos[0], part.pos[1] + 1.05, part.pos[2]);
    const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
      m.position.copy(center);
      const vel = new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 5 + 1.5, (Math.random() - 0.5) * 6);
      this.scene.add(m);
      this.particles.push({ mesh: m, vel, life: 1.0 });
    }
    this.cb.onToast?.(`HEDEF İMHA EDİLDİ! (${part.id})`);
  }

  _spawnRfPulse(part) {
    if (this.rfRings.length > 6) return;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.25, 28),
      new THREE.MeshBasicMaterial({ color: 0xa855f7, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(part.pos[0] + 0.36, part.pos[1] + 0.9, part.pos[2] - 0.18);
    this.scene.add(ring);
    this.rfRings.push({ mesh: ring, life: 0.7 });
  }

  _updateProjectilesAndRf(dt) {
    const aliveIds = new Set();
    for (const pr of this.engine.projectiles) {
      aliveIds.add(pr.id);
      let m = this.projMeshes.get(pr.id);
      if (!m) {
        m = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        this.scene.add(m);
        this.projMeshes.set(pr.id, m);
      }
      m.position.set(pr.pos[0], pr.pos[1], pr.pos[2]);
    }
    for (const [id, m] of this.projMeshes) {
      if (!aliveIds.has(id)) {
        this.scene.remove(m);
        m.geometry.dispose();
        m.material.dispose();
        this.projMeshes.delete(id);
      }
    }

    for (let i = this.rfRings.length - 1; i >= 0; i--) {
      const r = this.rfRings[i];
      r.life -= dt;
      const s = 1 + (0.7 - r.life) * 8.5;
      r.mesh.scale.setScalar(Math.max(0.1, s));
      r.mesh.material.opacity = Math.max(0, r.life);
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mesh.material.dispose();
        this.rfRings.splice(i, 1);
      }
    }
  }

  _updateBeams() {
    for (const [partId, bm] of this.beamObjects) {
      const p = this.engine.parts.get(partId);
      const view = this.partViews.get(partId);
      if (!p || !view) { bm.group.visible = false; continue; }

      const active = p.type === 'laser_module' ? p.laserOn : p.powered;
      bm.group.visible = active;
      if (!active) continue;

      view.group.updateMatrixWorld(true);
      const origin = new THREE.Vector3(0, getRayOriginLocalY(p.type), -0.45);
      origin.applyMatrix4(view.group.matrixWorld);
      const forward = new THREE.Vector3(0, 0, -1).transformDirection(view.group.matrixWorld).normalize();
      const hit = p.sensorHit;
      const endPt = hit?.hitPoint ? new THREE.Vector3(...hit.hitPoint) : origin.clone().addScaledVector(forward, 9.0);

      const posAttr = bm.line.geometry.attributes.position;
      posAttr.setXYZ(0, origin.x, origin.y, origin.z);
      posAttr.setXYZ(1, endPt.x, endPt.y, endPt.z);
      posAttr.needsUpdate = true;

      if (bm.tube) {
        bm.tube.scale.set(1, 1, Math.max(0.1, origin.distanceTo(endPt)));
        bm.tube.position.copy(origin).lerp(endPt, 0.5);
        bm.tube.lookAt(endPt);
      }
      if (bm.cone) {
        bm.cone.position.copy(origin);
        bm.cone.quaternion.copy(view.group.quaternion);
      }
      if (bm.hitDot) {
        bm.hitDot.visible = Boolean(hit?.hitPoint);
        if (hit?.hitPoint) bm.hitDot.position.copy(endPt);
      }
    }
  }

  _updateFlowBeads() {
    if (!this.showCurrentFlow) { this.flowMesh.count = 0; return; }
    let idx = 0;
    const tBase = this.engine.time * 0.55;
    const pt = new THREE.Vector3();
    for (const [wid, wv] of this.wireViews) {
      const w = this.engine.wires.get(wid);
      if (!w || !w.live || !wv.curve) continue;
      for (let k = 0; k < 3; k++) {
        if (idx >= MAX_FLOW_BEADS) break;
        const u = (tBase + k / 3) % 1;
        wv.curve.getPointAt(u, pt);
        this._dummy.position.copy(pt);
        this._dummy.scale.setScalar(w.voltage >= 10 ? 1.2 : 0.9);
        this._dummy.updateMatrix();
        this.flowMesh.setMatrixAt(idx++, this._dummy.matrix);
      }
    }
    this.flowMesh.count = idx;
    this.flowMesh.instanceMatrix.needsUpdate = true;
  }

  _renderPipAndHud(pipHudCanvas) {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const sizeBtn = document.getElementById('btn-pip-size');
    const bsBtn = document.getElementById('btn-pip-bs');
    const tooNarrow = !this.showPip || !pipHudCanvas || w < 380 || h < 260;
    if (pipHudCanvas) pipHudCanvas.style.visibility = tooNarrow ? 'hidden' : 'visible';
    if (sizeBtn) sizeBtn.style.visibility = tooNarrow ? 'hidden' : 'visible';
    if (bsBtn) bsBtn.style.visibility = tooNarrow ? 'hidden' : 'visible';
    if (tooNarrow) return;

    const camPart = [...this.engine.parts.values()].find(p => p.type === 'ov9782_cam' && p.powered);
    const pw = Math.round(280 * this.pipScale);
    const ph = Math.round(168 * this.pipScale);
    if (pipHudCanvas.width !== pw || pipHudCanvas.height !== ph) {
      pipHudCanvas.width = pw;
      pipHudCanvas.height = ph;
    }
    const ctx = pipHudCanvas.getContext('2d');

    if (!camPart) {
      ctx.clearRect(0, 0, pw, ph);
      ctx.fillStyle = 'rgba(7, 12, 22, 0.92)';
      ctx.fillRect(0, 0, pw, ph);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '12px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('OV9782 KAMERA', pw / 2, ph / 2 - 8);
      ctx.fillText('GUC YOK / EKLENMEDI', pw / 2, ph / 2 + 12);
      return;
    }

    const camView = this.partViews.get(camPart.id);
    if (!camView) return;
    camView.group.updateMatrixWorld(true);
    const origin = new THREE.Vector3(0, 0.36, -0.52).applyMatrix4(camView.group.matrixWorld);
    const forward = new THREE.Vector3(0, 0, -1).transformDirection(camView.group.matrixWorld).normalize();
    const look = origin.clone().addScaledVector(forward, 6);
    this.pipCamera.clearViewOffset();
    this.pipCamera.position.copy(origin);
    this.pipCamera.lookAt(look);
    this.pipCamera.aspect = pw / ph;
    this.pipCamera.updateProjectionMatrix();

    // Compute effector rays & apply optional Digital Boresight (shifts PiP crop so laser impact sits dead-center!)
    const effRecords = [];
    let digShift = null;
    if (camPart.mountedOn) {
      const effs = [...this.engine.parts.values()].filter(
        e => e.mountedOn === camPart.mountedOn && (e.type === 'laser_module' || e.type === 'ballistic_launcher')
      );
      for (const eff of effs) {
        const effView = this.partViews.get(eff.id);
        if (!effView) continue;
        effView.group.updateMatrixWorld(true);
        const lOrig = new THREE.Vector3(0, getRayOriginLocalY(eff.type), -0.45).applyMatrix4(effView.group.matrixWorld);
        const lFwd = new THREE.Vector3(0, 0, -1).transformDirection(effView.group.matrixWorld).normalize();
        const previewHit = eff.sensorHit?.hitPoint ? eff.sensorHit : this._performSensorRaycast(eff, 'laser');
        // Aim priority: laser's own surface hit -> camera monocular range -> fixed 10 m
        const fallbackDistU = camPart.sensorHit?.monoRawDist || (10.0 / 2.2);
        const aimPt = previewHit?.hitPoint
          ? new THREE.Vector3(...previewHit.hitPoint)
          : lOrig.clone().addScaledVector(lFwd, fallbackDistU);
        effRecords.push({ eff, previewHit, aimPt });
      }
      if (this.digitalBoresight && effRecords.length > 0) {
        const primary = effRecords.find(r => r.eff.type === 'laser_module') || effRecords[0];
        const rawNdc = primary.aimPt.clone().project(this.pipCamera);
        if (rawNdc.z >= -1 && rawNdc.z <= 1) {
          const rawIx = (rawNdc.x * 0.5 + 0.5) * pw;
          const rawIy = (-rawNdc.y * 0.5 + 0.5) * ph;
          const vo = computeDigitalBoresightViewOffset(pw, ph, rawIx, rawIy, 1.35);
          this.pipCamera.setViewOffset(vo.fullW, vo.fullH, vo.ox, vo.oy, pw, ph);
          digShift = vo;
        }
      }
    }

    // Hide camera beam cone while rendering from inside the lens
    const camBeam = this.beamObjects.get(camPart.id);
    if (camBeam) camBeam.group.visible = false;

    const left = w - pw - 14;
    const bottom = 14;
    this.renderer.setViewport(left, bottom, pw, ph);
    this.renderer.setScissor(left, bottom, pw, ph);
    this.renderer.render(this.scene, this.pipCamera);

    if (camBeam) camBeam.group.visible = camPart.powered;

    // Draw crisp YKİ HUD overlay + live 2D Bounding Boxes on transparent canvas
    const turret = [...this.engine.parts.values()].find(p => p.type === 'pan_tilt_turret');
    const lidar = [...this.engine.parts.values()].find(p => p.type === 'tf02_pro' && p.powered);
    const inNoFire = Boolean(turret?.inNoFireZone);

    ctx.clearRect(0, 0, pw, ph);

    // 2D bounding boxes projected from 3D active targets
    const proj = new THREE.Vector3();
    for (const target of this.engine.parts.values()) {
      if (target.type !== 'target_balloon' || target.balloonPopped) continue;
      const cx = target.pos[0], cy = target.pos[1] + 1.05, cz = target.pos[2];
      proj.set(cx, cy, cz).project(this.pipCamera);
      if (proj.z < -1 || proj.z > 1) continue; // skip behind camera!
      const sx = (proj.x * 0.5 + 0.5) * pw;
      const sy = (-proj.y * 0.5 + 0.5) * ph;
      if (sx < -40 || sx > pw + 40 || sy < -40 || sy > ph + 40) continue;

      const distU = origin.distanceTo(new THREE.Vector3(cx, cy, cz));
      const half = Math.max(12, Math.min(68, (0.62 * ph) / Math.max(1.2, distU)));
      const isEnemy = target.balloonColor !== 'blue';
      const boxCol = isEnemy ? '#ef4444' : '#3b82f6';
      const mName = target.targetModel && target.targetModel !== 'balloon' ? target.targetModel.toUpperCase() : 'BALON';
      const tag = `${isEnemy ? 'DUSMAN' : 'DOST'} ${mName} · ${(distU * 2.2).toFixed(1)}m`;

      ctx.strokeStyle = boxCol;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(sx - half, sy - half, half * 2, half * 2);
      ctx.fillStyle = isEnemy ? 'rgba(239,68,68,0.85)' : 'rgba(59,130,246,0.85)';
      ctx.font = `bold ${this.pipScale > 1.2 ? 10 : 9}px Consolas, monospace`;
      const tw = ctx.measureText(tag).width + 6;
      ctx.fillRect(sx - half, Math.max(0, sy - half - 13), tw, 12);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.fillText(tag, sx - half + 3, Math.max(9, sy - half - 4));
    }

    // Border (red when in no-fire zone!)
    ctx.strokeStyle = inNoFire ? '#ef4444' : '#38bdf8';
    ctx.lineWidth = inNoFire ? 3 : 1.5;
    ctx.strokeRect(1, 1, pw - 2, ph - 2);

    // Center optical crosshair (+)
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pw / 2 - 12, ph / 2); ctx.lineTo(pw / 2 + 12, ph / 2);
    ctx.moveTo(pw / 2, ph / 2 - 12); ctx.lineTo(pw / 2, ph / 2 + 12);
    ctx.stroke();

    // Live CCIP Impact Point Reticle (◎) bound directly to each laser / launcher's OWN 3D ray (or Digital Boresight center)
    for (const { eff, previewHit, aimPt } of effRecords) {
      const pNdc = aimPt.clone().project(this.pipCamera);
      if (pNdc.z < -1 || pNdc.z > 1) continue;
      const ix = (pNdc.x * 0.5 + 0.5) * pw;
      const iy = (-pNdc.y * 0.5 + 0.5) * ph;
      if (ix < -20 || ix > pw + 20 || iy < -20 || iy > ph + 20) continue;

      const isActive = eff.type === 'laser_module' ? eff.laserOn : (this.engine.time - (eff.lastShotTime || -10)) < 0.35;
      const onTarget = Boolean(previewHit?.hitPoint);
      const ccipCol = isActive ? '#ef4444' : onTarget ? '#38bdf8' : '#f59e0b';
      const lineCol = isActive ? 'rgba(239,68,68,0.65)' : onTarget ? 'rgba(56,189,248,0.6)' : 'rgba(245,158,11,0.5)';
      const distPx = Math.hypot(ix - pw / 2, iy - ph / 2);
      if (distPx > 6) {
        ctx.save();
        ctx.strokeStyle = lineCol;
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(pw / 2, ph / 2);
        ctx.lineTo(ix, iy);
        ctx.stroke();
        ctx.restore();
      }
      // Double-ring CCIP target marker ◎
      ctx.strokeStyle = ccipCol;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ix, iy, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = ccipCol;
      ctx.beginPath();
      ctx.arc(ix, iy, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 8.5px Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(eff.type === 'laser_module' ? 'LZR' : 'ATC', ix + 9, iy + 3);
    }

    // Circular radar with No-Fire zone
    const rx = pw - 34, ry = 34, rr = 24;
    ctx.fillStyle = 'rgba(8, 15, 28, 0.72)';
    ctx.beginPath(); ctx.arc(rx, ry, rr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1; ctx.stroke();

    if (turret) {
      const a1 = ((turret.noFireMin - 90) * Math.PI) / 180;
      const a2 = ((turret.noFireMax - 90) * Math.PI) / 180;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.58)';
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.arc(rx, ry, rr - 1, a1, a2); ctx.closePath(); ctx.fill();

      const pa = ((turret.angle - 90) * Math.PI) / 180;
      ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + Math.cos(pa) * (rr - 2), ry + Math.sin(pa) * (rr - 2)); ctx.stroke();
    }

    // Telemetry + Score + Manual / Digital Boresight badges
    const extraLines = (turret?.manualMode ? 1 : 0) + (digShift ? 1 : 0);
    ctx.fillStyle = 'rgba(8, 15, 28, 0.74)';
    ctx.fillRect(4, 4, 178, 38 + extraLines * 14);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 10px Consolas, monospace';
    ctx.textAlign = 'left';
    const rngLabel = camPart.sensorHit?.monoDistance_m && !lidar?.sensorHit
      ? `MONO ${camPart.sensorHit.monoDistance_m.toFixed(1)}m`
      : (lidar?.distance_m ? `${lidar.distance_m.toFixed(1)}m` : '--');
    ctx.fillText(`YKI | ${rngLabel} | IMHA: ${this.engine.stats.enemyPopped}`, 9, 17);
    ctx.fillStyle = inNoFire ? '#f87171' : '#86efac';
    ctx.fillText(inNoFire ? 'ATESE YASAK ALAN!' : `P:${(turret?.angle ?? 0).toFixed(1)}° T:${(turret?.tiltAngle ?? 0).toFixed(1)}°`, 9, 32);
    let ty = 46;
    if (digShift) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`DIG-BS (${digShift.shiftPxX >= 0 ? '+' : ''}${digShift.shiftPxX},${digShift.shiftPxY >= 0 ? '+' : ''}${digShift.shiftPxY}px)`, 9, ty);
      ty += 14;
    }
    if (turret?.manualMode) {
      ctx.fillStyle = '#fde047';
      ctx.fillText('MANUEL (WASD + F)', 9, ty);
    }
  }

  renderFrame(dt, pipHudCanvas = null) {
    // 1. Update visual poses (turret pivots first!)
    for (const [id, view] of this.partViews) {
      const p = this.engine.parts.get(id);
      if (!p) continue;
      if (!p.mountedOn) view.group.position.set(p.pos[0], p.pos[1], p.pos[2]);
      updatePartVisuals(p, view.refs, id === this.selectedPartId, this.engine.time);
    }

    // 2. Sync mounted accessories & live cables
    this._syncMountedParts(false);

    // 3. Animate pins (wiring guidance + active wire endpoints), wire glow/focus & instanced current beads
    this._updatePinHighlights();
    const activeWireId = this.highlightedWireId || this.hoveredWireId || this.selectedWireId;
    const focusPartId = this.selectedPartId;
    for (const [wid, wv] of this.wireViews) {
      const w = this.engine.wires.get(wid);
      if (!w) continue;
      const mat = wv.mesh.material;
      const isFocusedWire = activeWireId === wid;
      const touchesPart = focusPartId && (w.fromPart === focusPartId || w.toPart === focusPartId);
      const shouldDim = this.focusSelectedWires && !this.wireStart && (
        (activeWireId && !isFocusedWire && !touchesPart)
        || (!activeWireId && focusPartId && !touchesPart)
      );
      mat.opacity = shouldDim ? 0.14 : 1.0;

      if (isFocusedWire) {
        mat.emissive.setHex(0x38bdf8);
        mat.emissiveIntensity = 1.15 + 0.45 * Math.sin(this.engine.time * 9);
        wv.mesh.scale.setScalar(1.0);
      } else if (w.short) {
        mat.emissive.setHex(0xef4444);
        mat.emissiveIntensity = 0.8 + 0.8 * Math.sin(this.engine.time * 18);
      } else if (touchesPart && this.focusSelectedWires) {
        mat.emissive.setHex(w.live ? 0x38bdf8 : 0x64748b);
        mat.emissiveIntensity = w.live ? 0.42 : 0.2;
      } else if (w.live) {
        mat.emissive.setHex(w.voltage && w.voltage >= 10 ? 0xf97316 : 0x38bdf8);
        mat.emissiveIntensity = 0.22 + 0.22 * Math.sin(this.engine.time * 7);
      } else {
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    }
    this._updateFlowBeads();
    this._updateBeams();
    this._updateProjectilesAndRf(dt);
    this._emitFaultParticles(dt);

    // 4. Particles (balloon debris, sparks & rising smoke)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt * (pt.isSmoke ? 0.8 : 1.1);
      if (!pt.isSmoke) pt.vel.y -= 9.8 * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      if (pt.isSmoke) {
        pt.mesh.scale.setScalar(1 + (1 - pt.life) * 1.4);
        pt.mesh.material.opacity = Math.max(0, pt.life * 0.42);
      } else {
        pt.mesh.scale.setScalar(Math.max(0.01, pt.life));
      }
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        pt.mesh.material.dispose();
        this.particles.splice(i, 1);
      }
    }

    this.controls.update();

    // 5. Render main 3D viewport
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.renderer.setViewport(0, 0, w, h);
    this.renderer.setScissor(0, 0, w, h);
    this.renderer.render(this.scene, this.camera);

    // 6. Render live GPU YKİ PiP viewport & floating 3D labels
    this._renderPipAndHud(pipHudCanvas);
    this._updateOverlayLabels(w, h);
  }

  _updatePinHighlights() {
    const activeWireId = this.highlightedWireId || this.hoveredWireId || this.selectedWireId;
    const activeWire = activeWireId ? this.engine.wires.get(activeWireId) : null;
    const fromP = this.wireStart ? this.engine.parts.get(this.wireStart.partId) : null;
    const fromDef = fromP ? CATALOG[fromP.type]?.pins?.find(x => x.id === this.wireStart.pinId) : null;

    for (const [partId, view] of this.partViews) {
      const p = this.engine.parts.get(partId);
      if (!p) continue;
      const defs = CATALOG[p.type]?.pins || [];
      for (const pinDef of defs) {
        const pm = view.refs.pinMeshes.get(pinDef.id);
        if (!pm) continue;
        const isHover = this._hoveredPin === pm;
        const isStart = this.wireStart && this.wireStart.partId === partId && this.wireStart.pinId === pinDef.id;
        const isWireEnd = activeWire && (
          (activeWire.fromPart === partId && activeWire.fromPin === pinDef.id)
          || (activeWire.toPart === partId && activeWire.toPin === pinDef.id)
        );

        if (isStart) {
          pm.scale.setScalar(1.65);
          pm.material.emissive.setHex(0xfef08a);
          pm.material.emissiveIntensity = 1.9;
        } else if (isWireEnd) {
          pm.scale.setScalar(1.55);
          pm.material.emissive.setHex(0x38bdf8);
          pm.material.emissiveIntensity = 1.8;
        } else if (isHover) {
          pm.scale.setScalar(1.5);
          pm.material.emissive.setHex(0x38bdf8);
          pm.material.emissiveIntensity = 1.6;
        } else if (this.wireStart && fromP && fromDef) {
          const compat = checkPinCompatibility(fromP, fromDef, p, pinDef);
          if (compat.compat) {
            const pulse = 1.32 + 0.14 * Math.sin(this.engine.time * 7);
            pm.scale.setScalar(pulse);
            pm.material.emissive.setHex(0x22c55e);
            pm.material.emissiveIntensity = 1.4;
          } else {
            pm.scale.setScalar(0.82);
            pm.material.emissive.setHex(0x000000);
            pm.material.emissiveIntensity = 0;
          }
        } else {
          pm.scale.setScalar(1);
          pm.material.emissive.setHex(0x000000);
          pm.material.emissiveIntensity = 0;
        }
      }
    }
  }

  _updateOverlayLabels(w, h) {
    if (!this._labelsOverlay) {
      this._labelsOverlay = document.getElementById('labels-overlay');
    }
    const layer = this._labelsOverlay;
    if (!layer) return;

    const proj = new THREE.Vector3();
    const pipBlocked = (sx, sy) => {
      if (!this.showPip || w < 380 || h < 260) return false;
      const pw = Math.round(280 * this.pipScale);
      const ph = Math.round(168 * this.pipScale);
      return sx > w - pw - 26 && sy > h - ph - 36;
    };

    // 1. Part nameplates
    const activeIds = new Set();
    if (this.showLabels) {
      for (const [id, p] of this.engine.parts) {
        activeIds.add(id);
        let el = this._labelPool.get(id);
        if (!el) {
          el = document.createElement('button');
          el.type = 'button';
          el.className = 'part-label-3d';
          el.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (this.mode === 'delete') this.removePart(id);
            else {
              this.selectWire(null);
              this.selectPart(id);
            }
          });
          layer.appendChild(el);
          this._labelPool.set(id, el);
        }

        const def = CATALOG[p.type];
        const yOff = p.type === 'pan_tilt_turret' ? 1.85
          : p.type === 'target_balloon' ? 1.75
          : p.mountedOn ? 0.55 + (p.mountTier || 0) * 0.24
          : Math.max(0.42, (def?.size?.[1] || 0.3) + 0.24);
        proj.set(p.pos[0], p.pos[1] + yOff, p.pos[2]).project(this.camera);

        if (proj.z < -1 || proj.z > 1) {
          el.style.display = 'none';
          continue;
        }
        const sx = (proj.x * 0.5 + 0.5) * w;
        const sy = (-proj.y * 0.5 + 0.5) * h;
        if (sx < 18 || sx > w - 18 || sy < 14 || sy > h - 22 || pipBlocked(sx, sy)) {
          el.style.display = 'none';
          continue;
        }

        const statusCls = p.fault ? 'err' : p.powered ? 'ok' : 'off';
        const shortLabel = p.type === 'target_balloon'
          ? `${p.balloonColor === 'blue' ? 'DOST' : 'DÜŞMAN'}`
          : `${def?.short || p.type}`;
        if (el.dataset.key !== `${shortLabel}|${statusCls}|${id === this.selectedPartId}`) {
          el.dataset.key = `${shortLabel}|${statusCls}|${id === this.selectedPartId}`;
          el.innerHTML = `<span class="lbl-dot ${statusCls}"></span><span>${shortLabel}</span>`;
          el.classList.toggle('selected', id === this.selectedPartId);
        }
        el.style.display = 'inline-flex';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    }
    for (const [id, el] of this._labelPool) {
      if (!activeIds.has(id) || !this.showLabels) {
        el.remove();
        this._labelPool.delete(id);
      }
    }

    // 2. Pin-to-pin floating tags for active/hovered wire or active wireStart
    const pinPins = [];
    const activeWireId = this.highlightedWireId || this.hoveredWireId || this.selectedWireId;
    if (this.wireStart) {
      pinPins.push({ partId: this.wireStart.partId, pinId: this.wireStart.pinId, cls: 'src', text: `${this.wireStart.partId}.${this.wireStart.pinId} (Kaynak)` });
    } else if (activeWireId) {
      const wObj = this.engine.wires.get(activeWireId);
      if (wObj) {
        pinPins.push({ partId: wObj.fromPart, pinId: wObj.fromPin, cls: 'end', text: `${wObj.fromPart}.${wObj.fromPin}` });
        pinPins.push({ partId: wObj.toPart, pinId: wObj.toPin, cls: 'end', text: `${wObj.toPart}.${wObj.toPin}` });
      }
    }

    while (this._pinLabelEls.length < pinPins.length) {
      const d = document.createElement('div');
      d.className = 'pin-label-3d';
      layer.appendChild(d);
      this._pinLabelEls.push(d);
    }
    for (let i = 0; i < this._pinLabelEls.length; i++) {
      const el = this._pinLabelEls[i];
      if (i >= pinPins.length) { el.style.display = 'none'; continue; }
      const item = pinPins[i];
      const wp = this.getPinWorldPos(item.partId, item.pinId);
      if (!wp) { el.style.display = 'none'; continue; }
      wp.y += 0.16;
      wp.project(this.camera);
      if (wp.z < -1 || wp.z > 1) { el.style.display = 'none'; continue; }
      const sx = (wp.x * 0.5 + 0.5) * w;
      const sy = (-wp.y * 0.5 + 0.5) * h;
      el.className = `pin-label-3d ${item.cls}`;
      el.textContent = item.text;
      el.style.display = 'block';
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
  }
}
