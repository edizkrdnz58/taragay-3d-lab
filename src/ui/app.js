// Arayüz Kontrolcüsü v4: Sade 3 Bölgeli Üst Bar, Popover Menüler, Sekmeli Denetleyici,
// Görsel 5-Yuvalı Taret İstifleyici ve Firmware Şablon Kütüphanesi
import { CATALOG, CATALOG_LIST } from '../sim/catalog.js';
import { PRESETS } from '../sim/presets.js';
import { FIRMWARE_TEMPLATES } from '../sim/firmware_lib.js';
import { TURRET_SLOT_LIST, pinKey } from '../sim/engine.js';
import { checkPinCompatibility, classifyWireCategory, getPinRoleInfo } from '../sim/pin_meta.js';

const SLOT_SHORT = { far_left: 'FL', left: 'L', center: 'C', right: 'R', far_right: 'FR' };
const ONBOARD_STORAGE_KEY = 'taragay_hide_onboard_v1';

export class LabUI {
  constructor(engine, workbench) {
    this.engine = engine;
    this.wb = workbench;
    this.activeCategory = 'all';
    this.searchTerm = '';
    this.audioEnabled = false;
    this.audioCtx = null;
    this.osc = null;
    this.selectedPartId = null;
    this.selectedWireId = null;
    this.activePresetKey = 'celikkubbe_iff_arena';
    this.activeTab = 'control';
    this.openPinPickerKey = null;
    this.mapCategory = 'all';
    this.mapSearch = '';
    this._toastTimer = null;
    this._lastInspUpdate = 0;
    this.dmmPos = '';
    this.dmmNeg = '';

    this._cacheDom();
    this._bindPopovers();
    this._bindToolbar();
    this._bindModals();
    this._bindPanels();
    this._bindDragAndDrop();
    this._bindKeyboard();
    this.renderCatalog();
    this.updateStatusBar(60);
    this._maybeShowOnboarding();
  }

  _cacheDom() {
    this.el = {
      leftPanel: document.getElementById('left-panel'),
      rightPanel: document.getElementById('right-panel'),
      btnLeft: document.getElementById('btn-toggle-left'),
      btnRight: document.getElementById('btn-toggle-right'),
      btnRun: document.getElementById('btn-run'),
      runLabel: document.getElementById('run-label'),
      btnReset: document.getElementById('btn-reset-sim'),
      btnUndo: document.getElementById('btn-undo'),
      btnWireColor: document.getElementById('btn-wire-color'),
      activeColorDot: document.getElementById('active-color-dot'),
      btnMenuView: document.getElementById('btn-menu-view'),
      btnMenuFile: document.getElementById('btn-menu-file'),
      popColor: document.getElementById('pop-color'),
      popView: document.getElementById('pop-view'),
      popFile: document.getElementById('pop-file'),
      btnPip: document.getElementById('btn-pip'),
      btnPipSize: document.getElementById('btn-pip-size'),
      btnPipBs: document.getElementById('btn-pip-bs'),
      btnDrawer: document.getElementById('btn-drawer'),
      btnLabels: document.getElementById('btn-labels'),
      btnFocusWires: document.getElementById('btn-focus-wires'),
      btnFlow: document.getElementById('btn-flow'),
      btnSnap: document.getElementById('btn-snap'),
      btnAudio: document.getElementById('btn-audio'),
      btnWiringMap: document.getElementById('btn-wiring-map'),
      btnHelp: document.getElementById('btn-help'),
      wireAssistBar: document.getElementById('wire-assist-bar'),
      standbyStartPill: document.getElementById('standby-start-pill'),
      wiringMapModal: document.getElementById('wiring-map-modal'),
      btnCloseMap: document.getElementById('btn-close-map'),
      mapSearch: document.getElementById('map-search'),
      mapCatTabs: document.getElementById('map-cat-tabs'),
      mapBody: document.getElementById('map-body'),
      mapCount: document.getElementById('map-count'),
      helpModal: document.getElementById('help-modal'),
      btnCloseHelp: document.getElementById('btn-close-help'),
      helpBody: document.getElementById('help-body'),
      chkHideOnboard: document.getElementById('chk-hide-onboard'),
      btnStartLab: document.getElementById('btn-start-lab'),
      btnSave: document.getElementById('btn-save-json'),
      btnLoad: document.getElementById('btn-load-json'),
      btnReport: document.getElementById('btn-report'),
      btnDup: document.getElementById('btn-dup'),
      btnClearAll: document.getElementById('btn-clear-all'),
      fileLoad: document.getElementById('file-load-json'),
      presetSelect: document.getElementById('preset-select'),
      btnEmptyBench: document.getElementById('btn-empty-bench'),
      search: document.getElementById('part-search'),
      catTabs: document.getElementById('category-tabs'),
      partList: document.getElementById('part-list'),
      catalogCount: document.getElementById('catalog-count'),
      viewportWrap: document.getElementById('viewport-wrap'),
      pipHud: document.getElementById('pip-hud'),
      drawer: document.getElementById('bottom-drawer'),
      scopeCanvas: document.getElementById('scope-canvas'),
      scopeCh1: document.getElementById('scope-ch1'),
      scopeCh2: document.getElementById('scope-ch2'),
      dmmValue: document.getElementById('dmm-value'),
      dmmPos: document.getElementById('dmm-pos'),
      dmmNeg: document.getElementById('dmm-neg'),
      dmmPwr: document.getElementById('dmm-pwr'),
      tooltip: document.getElementById('hover-tooltip'),
      hudMode: document.getElementById('hud-mode'),
      hudWiring: document.getElementById('hud-wiring'),
      hudParts: document.getElementById('hud-parts'),
      faultBanner: document.getElementById('fault-banner'),
      inspTitle: document.getElementById('insp-title'),
      inspStatus: document.getElementById('insp-status'),
      inspTabs: document.getElementById('insp-tabs'),
      tabBtnCode: document.getElementById('tab-btn-code'),
      inspBody: document.getElementById('insp-body'),
      sbPower: document.getElementById('sb-power'),
      sbDraw: document.getElementById('sb-draw'),
      sbFaults: document.getElementById('sb-faults'),
      sbNets: document.getElementById('sb-nets'),
      sbFps: document.getElementById('sb-fps'),
      sbToast: document.getElementById('sb-toast'),
    };
  }

  _closePopovers() {
    this.el.popColor.classList.add('hidden');
    this.el.popView.classList.add('hidden');
    this.el.popFile.classList.add('hidden');
  }

  _bindPopovers() {
    const toggle = (btn, pop) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const wasHidden = pop.classList.contains('hidden');
        this._closePopovers();
        if (wasHidden) pop.classList.remove('hidden');
      });
    };
    toggle(this.el.btnWireColor, this.el.popColor);
    toggle(this.el.btnMenuView, this.el.popView);
    toggle(this.el.btnMenuFile, this.el.popFile);
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.popover-anchor')) this._closePopovers();
    });
  }

  _setCheck(btn, on) {
    btn.classList.toggle('active', on);
    const chk = btn.querySelector('.chk');
    if (chk) chk.textContent = on ? '✓' : '';
  }

  _bindToolbar() {
    this.el.btnLeft.addEventListener('click', () => {
      const c = this.el.leftPanel.classList.toggle('collapsed');
      this.el.btnLeft.textContent = c ? '▶' : '◀';
      setTimeout(() => window.dispatchEvent(new Event('resize')), 220);
    });
    this.el.btnRight.addEventListener('click', () => {
      const c = this.el.rightPanel.classList.toggle('collapsed');
      this.el.btnRight.textContent = c ? '◀' : '▶';
      setTimeout(() => window.dispatchEvent(new Event('resize')), 220);
    });

    this.el.btnRun.addEventListener('click', () => {
      this.setSimulationRunning(!this.engine.running);
    });
    this.el.standbyStartPill?.addEventListener('click', () => {
      this.setSimulationRunning(true);
    });

    this.el.btnReset.addEventListener('click', () => {
      this.engine.resetSimulation();
      this.wb.syncAllFromEngine();
      this.renderInspector(this.selectedPartId);
      this.toast('Simülasyon sıfırlandı.');
    });

    this.el.btnUndo.addEventListener('click', () => this.performUndo());

    this.el.btnPip.addEventListener('click', () => {
      this.wb.showPip = !this.wb.showPip;
      this._setCheck(this.el.btnPip, this.wb.showPip);
      this.el.pipHud.classList.toggle('hidden', !this.wb.showPip);
      this.el.btnPipSize.classList.toggle('hidden', !this.wb.showPip);
      this.el.btnPipBs.classList.toggle('hidden', !this.wb.showPip);
    });

    this.el.btnPipSize.addEventListener('click', () => {
      const enlarged = this.wb.pipScale < 1.25;
      this.wb.pipScale = enlarged ? 1.5 : 1;
      this.el.pipHud.classList.toggle('pip-lg', enlarged);
      this.el.btnPipSize.classList.toggle('pip-lg', enlarged);
      this.el.btnPipBs.classList.toggle('pip-lg', enlarged);
      this.el.btnPipSize.textContent = enlarged ? '⤡' : '⤢';
    });

    this.el.btnPipBs.addEventListener('click', () => {
      this.wb.digitalBoresight = !this.wb.digitalBoresight;
      this.el.btnPipBs.classList.toggle('active', this.wb.digitalBoresight);
      this.toast(this.wb.digitalBoresight
        ? 'Dijital Boresight AÇIK: PiP görüntüsü lazer noktasına ortalandı!'
        : 'Dijital Boresight kapalı (ham kamera merkezi).');
    });

    this.el.btnDrawer.addEventListener('click', () => {
      const c = this.el.drawer.classList.toggle('collapsed');
      this._setCheck(this.el.btnDrawer, !c);
      if (!c) this.refreshProbeDropdowns();
      setTimeout(() => window.dispatchEvent(new Event('resize')), 200);
    });

    this.el.btnFlow.addEventListener('click', () => {
      this.wb.showCurrentFlow = !this.wb.showCurrentFlow;
      this._setCheck(this.el.btnFlow, this.wb.showCurrentFlow);
      this.toast(this.wb.showCurrentFlow ? 'Akım akışı açık.' : 'Akım akışı gizlendi.');
    });

    this.el.btnLabels?.addEventListener('click', () => {
      this.wb.showLabels = !this.wb.showLabels;
      this._setCheck(this.el.btnLabels, this.wb.showLabels);
      this.toast(this.wb.showLabels ? '3D parça etiketleri açık.' : '3D parça etiketleri gizlendi.');
    });

    this.el.btnFocusWires?.addEventListener('click', () => {
      this.wb.focusSelectedWires = !this.wb.focusSelectedWires;
      this._setCheck(this.el.btnFocusWires, this.wb.focusSelectedWires);
      this.toast(this.wb.focusSelectedWires ? 'Seçili parça kabloları vurgulanıyor.' : 'Tüm kablolar tam parlak.');
    });

    this.el.btnWiringMap?.addEventListener('click', () => this.openWiringMap());
    this.el.hudWiring?.addEventListener('click', () => this.openWiringMap());
    this.el.btnHelp?.addEventListener('click', () => this.openHelpModal());

    this.el.btnSnap.addEventListener('click', () => {
      this.wb.snapToGrid = !this.wb.snapToGrid;
      this._setCheck(this.el.btnSnap, this.wb.snapToGrid);
      this.toast(this.wb.snapToGrid ? 'Grid Snap açık (0.25).' : 'Grid Snap kapalı.');
    });

    this.el.btnAudio.addEventListener('click', () => {
      this.audioEnabled = !this.audioEnabled;
      this._setCheck(this.el.btnAudio, this.audioEnabled);
      this.el.btnAudio.querySelector('span').textContent = this.audioEnabled ? '🔊 Buzzer Sesi' : '🔇 Buzzer Sesi';
      if (this.audioEnabled && !this.audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.audioCtx = new AC();
      }
      if (!this.audioEnabled) this._stopBuzzer();
    });

    document.querySelectorAll('.cam-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.wb.setCameraPreset(btn.dataset.cam);
        this._closePopovers();
      });
    });

    this.el.btnReport.addEventListener('click', () => {
      const md = this.engine.generateReportMarkdown();
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TARAGAY_3D_Devre_Raporu_${new Date().toISOString().slice(0, 10)}.md`;
      a.click();
      URL.revokeObjectURL(url);
      this._closePopovers();
      this.toast('BOM + Netlist + Güvenlik raporu indirildi!');
    });

    this.el.btnDup.addEventListener('click', () => {
      if (this.selectedPartId) {
        this.wb.duplicatePart(this.selectedPartId);
        this.refreshProbeDropdowns();
      } else {
        this.toast('Önce çoğaltılacak bir bileşen seç.');
      }
      this._closePopovers();
    });

    this.el.btnClearAll.addEventListener('click', () => {
      this.engine.pushUndo();
      this.engine.clear();
      this.wb.syncAllFromEngine();
      this.refreshProbeDropdowns();
      this.wb.selectPart(null);
      this._closePopovers();
      this.toast('Masa temizlendi (Ctrl+Z ile geri alabilirsin).');
    });

    this.el.scopeCh1.addEventListener('change', () => { this.engine.scopeCh1 = this.el.scopeCh1.value; });
    this.el.scopeCh2.addEventListener('change', () => { this.engine.scopeCh2 = this.el.scopeCh2.value; });
    this.el.dmmPos.addEventListener('change', () => { this.dmmPos = this.el.dmmPos.value; });
    this.el.dmmNeg.addEventListener('change', () => { this.dmmNeg = this.el.dmmNeg.value; });

    const modeNames = { move: 'Taşı', wire: 'Kablo', rotate: 'Döndür', delete: 'Sil' };
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const mode = btn.dataset.mode;
        this.wb.setMode(mode);
        this.el.hudMode.textContent = modeNames[mode];
      });
    });

    document.querySelectorAll('.swatch').forEach(sw => {
      sw.addEventListener('click', () => {
        document.querySelectorAll('.swatch').forEach(s => s.classList.remove('active'));
        sw.classList.add('active');
        const c = sw.dataset.color;
        this.wb.setWireColor(c);
        const dot = this.el.activeColorDot;
        if (c === 'auto') {
          dot.className = 'swatch-mini auto';
          dot.style.background = '';
          dot.textContent = 'A';
        } else {
          dot.className = 'swatch-mini';
          dot.style.background = c;
          dot.textContent = '';
        }
        this._closePopovers();
      });
    });

    this.el.presetSelect.addEventListener('change', () => {
      this.loadPreset(this.el.presetSelect.value);
    });
    this.el.btnEmptyBench?.addEventListener('click', () => {
      this.engine.pushUndo();
      this.loadPreset('empty_bench', true);
    });

    this.el.btnSave.addEventListener('click', () => {
      const json = JSON.stringify(this.engine.exportJSON(), null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `taragay_3d_sahne_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      this._closePopovers();
      this.toast('Sahne JSON olarak kaydedildi.');
    });

    this.el.btnLoad.addEventListener('click', () => {
      this._closePopovers();
      this.el.fileLoad.click();
    });
    this.el.fileLoad.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        this.engine.loadJSON(data);
        this.wb.syncAllFromEngine();
        this.refreshProbeDropdowns();
        this.wb.selectPart(null);
        this.toast(`Yüklendi: ${file.name}`);
      } catch (err) {
        this.toast(`JSON hatası: ${err.message}`);
      }
      e.target.value = '';
    });
  }

  _bindPanels() {
    this.el.search.addEventListener('input', () => {
      this.searchTerm = this.el.search.value.trim().toLowerCase();
      this.renderCatalog();
    });
    this.el.catTabs.querySelectorAll('.cat-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        this.el.catTabs.querySelectorAll('.cat-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        this.activeCategory = tab.dataset.cat;
        this.renderCatalog();
      });
    });
    this.el.inspTabs.querySelectorAll('.insp-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        this.activeTab = tab.dataset.tab;
        this.renderInspector(this.selectedPartId);
      });
    });
  }

  _bindDragAndDrop() {
    const wrap = this.el.viewportWrap;
    wrap.addEventListener('dragover', (e) => { e.preventDefault(); wrap.classList.add('drag-over'); });
    wrap.addEventListener('dragleave', () => wrap.classList.remove('drag-over'));
    wrap.addEventListener('drop', (e) => {
      e.preventDefault();
      wrap.classList.remove('drag-over');
      const partType = e.dataTransfer.getData('text/taragay-part');
      if (partType && CATALOG[partType]) {
        const pos = this.wb.getWorldPointAtClient(e.clientX, e.clientY);
        this.wb.addPart(partType, pos);
        this.refreshProbeDropdowns();
      }
    });
  }

  performUndo() {
    if (this.engine.undo()) {
      this.wb.syncAllFromEngine();
      this.refreshProbeDropdowns();
      if (this.selectedPartId && !this.engine.parts.has(this.selectedPartId)) {
        this.wb.selectPart(null);
      } else {
        this.renderInspector(this.selectedPartId);
      }
      this.toast('Son işlem geri alındı.');
    } else {
      this.toast('Geri alınacak işlem yok.');
    }
  }

  _bindKeyboard() {
    const keys = new Set();
    const applyManual = () => {
      for (const p of this.engine.parts.values()) {
        if (p.type !== 'pan_tilt_turret') continue;
        if (!p.manualMode) {
          p.manualPanVel = 0; p.manualTiltVel = 0; p.manualFire = false;
          continue;
        }
        p.manualPanVel = (keys.has('d') ? 95 : 0) - (keys.has('a') ? 95 : 0);
        p.manualTiltVel = (keys.has('w') ? 65 : 0) - (keys.has('s') ? 65 : 0);
        p.manualFire = keys.has('f');
      }
    };
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!this.el.wiringMapModal.classList.contains('hidden')) { this.closeWiringMap(); return; }
        if (!this.el.helpModal.classList.contains('hidden')) { this.closeHelpModal(); return; }
      }
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        this.performUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (this.selectedPartId) {
          this.wb.duplicatePart(this.selectedPartId);
          this.refreshProbeDropdowns();
        }
        return;
      }
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'f'].includes(k)) {
        keys.add(k);
        applyManual();
      }
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (keys.delete(k)) applyManual();
    });
    window.addEventListener('blur', () => { keys.clear(); applyManual(); });
  }

  loadPreset(key, preserveUndo = false) {
    const preset = PRESETS[key];
    if (!preset) return;
    this.activePresetKey = key;
    this.selectedWireId = null;
    this.openPinPickerKey = null;
    this.engine.loadJSON(preset, preserveUndo);
    this.wb.syncAllFromEngine();
    this.refreshProbeDropdowns();
    this.el.presetSelect.value = key;
    this.el.btnEmptyBench?.classList.toggle('active', key === 'empty_bench');
    this.setSimulationRunning(false, true);
    const turret = [...this.engine.parts.values()].find(p => p.type === 'pan_tilt_turret');
    const firstMcu = [...this.engine.parts.values()].find(p => CATALOG[p.type].category === 'mcu');
    this.wb.selectPart(turret ? turret.id : firstMcu ? firstMcu.id : null);
    if (!this.el.helpModal.classList.contains('hidden')) this.renderHelpModal();
    if (!this.el.wiringMapModal.classList.contains('hidden')) this.renderWiringMap();
    this.toast(`Sahne yüklendi: ${preset.name} (Başlatmak için ▶ Başlat'a tıkla)`);
  }

  refreshProbeDropdowns() {
    const opts = [];
    for (const p of this.engine.parts.values()) {
      for (const pin of CATALOG[p.type].pins) {
        opts.push({ value: `${p.id}:${pin.id}`, label: `${p.id}.${pin.id}` });
      }
      if (p.type === 'pan_tilt_turret' || p.type === 'nema17_closed' || p.type === 'servo_mg996r') {
        opts.push({ value: `${p.id}:@pan`, label: `${p.id} (Pan°)` });
      }
      if (p.type === 'tf02_pro' || p.type === 'hcsr04' || p.type === 'thermal_mlx90640') {
        opts.push({ value: `${p.id}:@dist`, label: `${p.id} (Mesafe m)` });
      }
      if (p.type === 'bldc_flywheel' || p.type === 'cooling_fan') {
        opts.push({ value: `${p.id}:@rpm`, label: `${p.id} (RPM/100)` });
      }
      if (p.type === 'lipo_6s') {
        opts.push({ value: `${p.id}:@soc`, label: `${p.id} (SoC %)` });
      }
    }
    const html = opts.map(o => `<option value="${o.value}">${o.label}</option>`).join('');
    for (const sel of [this.el.scopeCh1, this.el.scopeCh2, this.el.dmmPos, this.el.dmmNeg]) {
      sel.innerHTML = html;
    }
    if (opts.some(o => o.value === this.engine.scopeCh1)) this.el.scopeCh1.value = this.engine.scopeCh1;
    if (opts.some(o => o.value === this.engine.scopeCh2)) this.el.scopeCh2.value = this.engine.scopeCh2;
    const firstPos = opts.find(o => o.label.includes('.24V') || o.label.includes('.V+') || o.label.includes('.5V') || o.label.includes('.OUT+'));
    const firstGnd = opts.find(o => o.label.includes('.GND'));
    this.dmmPos = firstPos?.value || opts[0]?.value || '';
    this.dmmNeg = firstGnd?.value || opts[0]?.value || '';
    if (this.dmmPos) this.el.dmmPos.value = this.dmmPos;
    if (this.dmmNeg) this.el.dmmNeg.value = this.dmmNeg;
  }

  renderCatalog() {
    const items = CATALOG_LIST.filter(item => {
      if (this.activeCategory !== 'all' && item.category !== this.activeCategory) return false;
      if (this.searchTerm) {
        return `${item.name} ${item.short} ${item.desc} ${item.type}`.toLowerCase().includes(this.searchTerm);
      }
      return true;
    });
    this.el.catalogCount.textContent = String(items.length);
    this.el.partList.innerHTML = '';

    for (const item of items) {
      const card = document.createElement('div');
      card.className = 'part-card';
      card.draggable = true;
      card.innerHTML = `
        <div class="part-chip" style="background:${item.chipColor}">${item.short}</div>
        <div class="part-meta">
          <div class="part-name">${item.name}</div>
          <div class="part-desc">${item.desc}</div>
        </div>
      `;
      card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/taragay-part', item.type);
        e.dataTransfer.effectAllowed = 'copy';
      });
      card.addEventListener('click', () => {
        const j = () => Number(((Math.random() - 0.5) * 3.0).toFixed(2));
        this.wb.addPart(item.type, [j(), 0, j() + 2]);
        this.refreshProbeDropdowns();
      });
      this.el.partList.appendChild(card);
    }
  }

  onSelectPart(partId) {
    this.selectedPartId = partId;
    this.openPinPickerKey = null;
    if (partId) {
      const p = this.engine.parts.get(partId);
      const isMcu = p && CATALOG[p.type].category === 'mcu';
      if (this.activeTab === 'code' && !isMcu) this.activeTab = 'control';
    }
    this.renderInspector(partId);
  }

  onSelectWire(wireId) {
    this.selectedWireId = wireId || null;
    this.renderInspector(this.selectedPartId);
  }

  onWireStartChange(ws) {
    const bar = this.el.wireAssistBar;
    if (!bar) return;
    if (!ws) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      this._syncStandbyPill();
      return;
    }
    const p = this.engine.parts.get(ws.partId);
    const pinDef = p ? CATALOG[p.type]?.pins?.find(x => x.id === ws.pinId) : null;
    const rInfo = pinDef ? getPinRoleInfo(pinDef.role) : null;
    bar.innerHTML = `
      <span>〰 <b>Kablo Bağlanıyor:</b> <code>${ws.partId}.${ws.pinId}</code> ${rInfo ? `(${rInfo.label})` : ''} → 3D'de <b style="color:#86efac;">yeşil parlayan</b> pine veya sağ panelden seç</span>
      <button class="assist-cancel" id="btn-cancel-wire">İptal (Esc)</button>
    `;
    bar.classList.remove('hidden');
    this._syncStandbyPill();
    bar.querySelector('#btn-cancel-wire').addEventListener('click', () => {
      this.wb.cancelWire();
      this.openPinPickerKey = null;
      this.renderInspector(this.selectedPartId);
    });
  }

  onHover(info) {
    if (!info) { this.el.tooltip.classList.add('hidden'); return; }
    this.el.tooltip.textContent = info.text;
    this.el.tooltip.style.left = `${info.x + 14}px`;
    this.el.tooltip.style.top = `${info.y - 10}px`;
    this.el.tooltip.classList.remove('hidden');
  }

  toast(msg) {
    this.el.sbToast.textContent = msg;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      if (this.el.sbToast.textContent === msg) this.el.sbToast.textContent = 'Hazır';
    }, 3600);
  }

  renderInspector(partId) {
    const part = partId ? this.engine.parts.get(partId) : null;
    const selWire = this.selectedWireId ? this.engine.wires.get(this.selectedWireId) : null;
    if (!part) {
      this.el.inspTitle.textContent = selWire ? 'Kablo İnceleme' : 'Sahne & Rehber';
      this.el.inspStatus.className = 'status-pill neutral';
      this.el.inspStatus.textContent = selWire ? 'Kablo Seçili' : 'Seçim Yok';
      this.el.inspTabs.classList.add('hidden');
      this.el.inspBody.innerHTML = '';
      if (selWire) this.el.inspBody.appendChild(this._buildWireInspectorCard(selWire));

      const preset = PRESETS[this.activePresetKey];
      const chainHtml = (preset?.signalChain || [])
        .map((c, idx) => `${idx > 0 ? '<span class="chain-arrow">→</span>' : ''}<span class="chain-chip">${c}</span>`)
        .join('');
      const brief = document.createElement('div');
      brief.className = 'scene-brief-card';
      brief.innerHTML = `
        <h4>Bu Sahne Nedir?</h4>
        <div style="font-weight:700;font-size:12px;color:#f1f5f9;">${preset?.name || 'Aktif Laboratuvar'}</div>
        <p>${preset?.summary || 'Sol panelden parça ekleyip pinleri bağlayarak devreni kurabilirsin.'}</p>
        ${chainHtml ? `<div class="chain-row">${chainHtml}</div>` : ''}
        <div class="pin-helper-note" style="margin-top:4px;">
          <b>Hızlı İpuçları:</b><br/>
          • 3D parçaya veya etiketine tıkla → ayarları ve pinleri gör.<br/>
          • Bir pine tıkla → uyumlu hedef pinler <b>yeşil parlar</b>.<br/>
          • <b>Bağlantılar</b> ile tüm pin-pin hatlarını tek listede oku.
        </div>
        <div class="ctrl-row" style="margin-top:4px;">
          <button class="ctrl-btn" id="empty-open-help">🧭 Rehberi Aç</button>
          <button class="ctrl-btn" id="empty-open-map">🔌 Bağlantılar (${this.engine.wires.size})</button>
        </div>
      `;
      brief.querySelector('#empty-open-help').addEventListener('click', () => this.openHelpModal());
      brief.querySelector('#empty-open-map').addEventListener('click', () => this.openWiringMap());
      this.el.inspBody.appendChild(brief);
      return;
    }

    const def = CATALOG[part.type];
    const isMcu = def.category === 'mcu';
    this.el.inspTitle.textContent = def.name;
    this._setStatusPill(part);
    this.el.inspTabs.classList.remove('hidden');
    this.el.tabBtnCode.classList.toggle('hidden', !isMcu);
    this.el.inspTabs.querySelectorAll('.insp-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.tab === this.activeTab);
    });

    const body = this.el.inspBody;
    body.innerHTML = '';

    if (selWire) body.appendChild(this._buildWireInspectorCard(selWire));

    if (this.activeTab === 'control') {
      this._renderControlTab(part, def, body);
    } else if (this.activeTab === 'pins') {
      this._renderPinsTab(part, def, body);
    } else if (this.activeTab === 'code' && isMcu) {
      this._renderCodeTab(part, body);
    }

    this.updateDynamicInspector();
  }

  _buildWireInspectorCard(w) {
    const card = document.createElement('div');
    card.className = 'wire-inspector-card';
    const vTxt = w.short ? 'KISA DEVRE!' : w.live ? `${(w.voltage || 0).toFixed(1)} V (Aktif)` : 'Sinyal / Pasif';
    card.innerHTML = `
      <div class="kv-row">
        <span style="color:#7dd3fc;font-weight:700;">🔌 Seçili Kablo</span>
        <b>${vTxt}</b>
      </div>
      <div class="wire-route-box">
        <span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${w.color};margin-right:4px;"></span><b>${w.fromPart}</b>.${w.fromPin}</span>
        <span style="color:#38bdf8;">━━▶</span>
        <span><b>${w.toPart}</b>.${w.toPin}</span>
      </div>
      <div class="ctrl-row" style="margin:0;">
        <button class="ctrl-btn" id="w-go-src">${w.fromPart}</button>
        <button class="ctrl-btn" id="w-go-dst">${w.toPart}</button>
        <button class="ctrl-btn danger" id="w-del">✕ Sök</button>
      </div>
    `;
    card.querySelector('#w-go-src').addEventListener('click', () => {
      this.activeTab = 'pins';
      this.wb.selectPart(w.fromPart);
    });
    card.querySelector('#w-go-dst').addEventListener('click', () => {
      this.activeTab = 'pins';
      this.wb.selectPart(w.toPart);
    });
    card.querySelector('#w-del').addEventListener('click', () => {
      this.wb.removeWire(w.id);
      this.renderInspector(this.selectedPartId);
    });
    return card;
  }

  _renderControlTab(part, def, body) {
    const wireCount = [...this.engine.wires.values()].filter(w => w.fromPart === part.id || w.toPart === part.id).length;
    const descDiv = document.createElement('div');
    descDiv.className = 'part-desc-banner';
    descDiv.textContent = def.desc;
    body.appendChild(descDiv);

    const infoSec = document.createElement('div');
    infoSec.className = 'insp-section';
    infoSec.innerHTML = `
      <h4>Genel (${part.id})</h4>
      <div class="kv-row"><span>Akım / Konum</span><b id="insp-pos">—</b></div>
      <div class="kv-row"><span>Canlı Veri</span><b id="insp-live">—</b></div>
      <div class="kv-row"><span>Bağlantılar</span><button class="pin-jump-btn" id="act-go-pins">${wireCount} kablo → Pinleri Gör</button></div>
      ${part.faultMsg ? `<div style="margin-top:4px;color:#fca5a5;font-size:10.5px;"><b>Arıza:</b> ${part.faultMsg}</div>` : ''}
      <div class="ctrl-row" style="margin-top:7px;">
        <button class="ctrl-btn" id="act-rot">⟳ 45°</button>
        <button class="ctrl-btn" id="act-dup">⧉ Çoğalt</button>
        <button class="ctrl-btn danger" id="act-del">✕ Sil</button>
      </div>
    `;
    body.appendChild(infoSec);
    infoSec.querySelector('#act-go-pins').addEventListener('click', () => {
      this.activeTab = 'pins';
      this.renderInspector(part.id);
    });
    infoSec.querySelector('#act-rot').addEventListener('click', () => this.wb.rotatePart(part.id, Math.PI / 4));
    infoSec.querySelector('#act-dup').addEventListener('click', () => { this.wb.duplicatePart(part.id); this.refreshProbeDropdowns(); });
    infoSec.querySelector('#act-del').addEventListener('click', () => { this.wb.removePart(part.id); this.refreshProbeDropdowns(); });

    // 5-Slot Turret Vertical Stacking Control (Never overwrites!)
    if (def.mountable) {
      const turrets = [...this.engine.parts.values()].filter(p => p.type === 'pan_tilt_turret');
      if (turrets.length > 0) {
        const tId = part.mountedOn || turrets[0].id;
        const mSec = document.createElement('div');
        mSec.className = 'insp-section';
        const gridHtml = TURRET_SLOT_LIST.map(s => {
          const occ = this.engine.getSlotOccupants(tId, s);
          const isHere = part.mountedOn === tId && part.mountSlot === s;
          return `<button class="rail-slot-btn ${isHere ? 'active' : ''}" data-slot="${s}" title="Üstüne istifle">
            <b>${SLOT_SHORT[s]}</b>
            <small>${occ.length > 0 ? `×${occ.length}` : 'boş'}</small>
          </button>`;
        }).join('');
        mSec.innerHTML = `
          <h4>Taret İstifleme (${tId})</h4>
          <div class="rail-grid">${gridHtml}</div>
          ${part.mountedOn ? `
            <div class="kv-row"><span>Aktif Yuva / Kat</span><b>${SLOT_SHORT[part.mountSlot]} · Kat ${part.mountTier || 0}</b></div>
            <div class="ctrl-row">
              <button class="ctrl-btn" id="btn-tier-up">↑ Üste Al</button>
              <button class="ctrl-btn" id="btn-tier-dn">↓ Alta Al</button>
              <button class="ctrl-btn danger" id="btn-unmount">Ayır</button>
            </div>
            <div class="slider-wrap">
              <label><span>İnce X / Y / Z Ofset</span><b id="off-lbl">${part.mountOffset.map(v => v.toFixed(2)).join(', ')}</b></label>
              <div class="ctrl-row">
                <input type="range" id="off-x" min="-0.4" max="0.4" step="0.02" value="${part.mountOffset[0]}" title="X Ofset" />
                <input type="range" id="off-y" min="-0.2" max="0.6" step="0.02" value="${part.mountOffset[1]}" title="Y Ofset" />
                <input type="range" id="off-z" min="-0.4" max="0.4" step="0.02" value="${part.mountOffset[2]}" title="Z Ofset" />
              </div>
            </div>
            <div class="slider-wrap" style="margin-top:6px;">
              <label><span>Boresight Pitch / Yaw (°)</span><b id="bs-lbl">${(part.mountAngles?.[0] || 0).toFixed(1)}°, ${(part.mountAngles?.[1] || 0).toFixed(1)}°</b></label>
              <div class="ctrl-row">
                <input type="range" id="bs-p" min="-12" max="12" step="0.2" value="${part.mountAngles?.[0] || 0}" title="Boresight Pitch" />
                <input type="range" id="bs-y" min="-12" max="12" step="0.2" value="${part.mountAngles?.[1] || 0}" title="Boresight Yaw" />
              </div>
            </div>
            <div class="ctrl-row">
              <button class="ctrl-btn" id="btn-bs-zero" title="Kameraya veya LiDAR'a 10 m'de sıfırla">🎯 Kameraya Sıfırla (10m)</button>
              <button class="ctrl-btn" id="btn-bs-rst" style="flex:0 0 auto;">↺ 0°</button>
            </div>
          ` : `<div style="font-size:10px;color:#94a3b8;">Bir yuvaya tıkla: mevcut parçaların <b>üstüne</b> eklenir (hiçbiri silinmez!).</div>`}
        `;
        mSec.querySelectorAll('button[data-slot]').forEach(btn => {
          btn.addEventListener('click', () => {
            this.engine.pushUndo();
            this.engine.mountPart(part.id, tId, btn.dataset.slot);
            this.wb._syncMountedParts(true);
            this.toast(`${part.id} → ${SLOT_SHORT[btn.dataset.slot]} (Kat ${part.mountTier})`);
            this.renderInspector(part.id);
          });
        });
        if (part.mountedOn) {
          mSec.querySelector('#btn-tier-up').addEventListener('click', () => {
            this.engine.moveStackOrder(part.id, 1);
            this.wb._syncMountedParts(true);
            this.renderInspector(part.id);
          });
          mSec.querySelector('#btn-tier-dn').addEventListener('click', () => {
            this.engine.moveStackOrder(part.id, -1);
            this.wb._syncMountedParts(true);
            this.renderInspector(part.id);
          });
          mSec.querySelector('#btn-unmount').addEventListener('click', () => {
            this.engine.pushUndo();
            this.engine.unmountPart(part.id);
            this.wb._rebuildWiresForPart(part.id);
            this.wb._syncMountedParts(true);
            this.toast(`${part.id} taretten ayrıldı.`);
            this.renderInspector(part.id);
          });
          const bindOff = (id, idx) => {
            mSec.querySelector(id).addEventListener('input', (e) => {
              part.mountOffset[idx] = Number(e.target.value);
              mSec.querySelector('#off-lbl').textContent = part.mountOffset.map(v => v.toFixed(2)).join(', ');
              this.wb._syncMountedParts(true);
            });
          };
          bindOff('#off-x', 0); bindOff('#off-y', 1); bindOff('#off-z', 2);
          const bindBs = (id, idx) => {
            mSec.querySelector(id).addEventListener('input', (e) => {
              if (!part.mountAngles) part.mountAngles = [0, 0];
              part.mountAngles[idx] = Number(e.target.value);
              mSec.querySelector('#bs-lbl').textContent = `${part.mountAngles[0].toFixed(1)}°, ${part.mountAngles[1].toFixed(1)}°`;
              this.wb._syncMountedParts(true);
            });
          };
          bindBs('#bs-p', 0); bindBs('#bs-y', 1);
          mSec.querySelector('#btn-bs-zero').addEventListener('click', () => {
            const ref = [...this.engine.parts.values()].find(
              x => x.mountedOn === part.mountedOn && x.id !== part.id && (x.type === 'ov9782_cam' || x.type === 'tf02_pro')
            );
            if (!ref) {
              this.toast('Aynı tarette referans kamera veya LiDAR bulunamadı.');
              return;
            }
            this.engine.zeroBoresightToReference(part.id, ref.id, 10.0);
            this.wb._syncMountedParts(true);
            this.toast(`${part.id} → ${ref.id} (10m) sıfırlandı: ${part.mountAngles[0]}°, ${part.mountAngles[1]}°`);
            this.renderInspector(part.id);
          });
          mSec.querySelector('#btn-bs-rst').addEventListener('click', () => {
            part.mountAngles = [0, 0];
            this.wb._syncMountedParts(true);
            this.renderInspector(part.id);
          });
        }
        body.appendChild(mSec);
      }
    }

    const ctrlSec = this._buildInteractiveSection(part);
    if (ctrlSec) body.appendChild(ctrlSec);
  }

  _renderPinsTab(part, def, body) {
    if (def.pins.length === 0) {
      body.innerHTML += `<div class="insp-section" style="color:var(--muted);font-size:11px;">Bu bileşenin elektriksel pini yok.</div>`;
      return;
    }

    const helper = document.createElement('div');
    helper.className = 'pin-helper-note';
    helper.innerHTML = `Her pindeki <b>+ Bağla</b> tuşuna basıp listeden seçebilir veya doğrudan 3D'de pine tıklayabilirsin. Bağlı satırın üstüne gelince kablo 3D'de parlar.`;
    body.appendChild(helper);

    const listWrap = document.createElement('div');
    listWrap.className = 'pin-card-list';
    const allWires = [...this.engine.wires.values()];

    for (const pin of def.pins) {
      const rInfo = getPinRoleInfo(pin.role);
      const wiresOnPin = allWires.filter(
        w => (w.fromPart === part.id && w.fromPin === pin.id) || (w.toPart === part.id && w.toPin === pin.id)
      );
      const pickerKey = `${part.id}:${pin.id}`;
      const isPickerOpen = this.openPinPickerKey === pickerKey;

      const card = document.createElement('div');
      card.className = `pin-card ${wiresOnPin.length > 0 ? 'has-wire' : ''}`;
      card.innerHTML = `
        <div class="pin-card-hdr">
          <div class="pin-card-left">
            <span class="pin-role-dot" style="background:${rInfo.color}"></span>
            <span class="pin-name-b">${pin.label}</span>
            <span class="pin-role-tag">${rInfo.label}</span>
          </div>
          <div class="pin-card-right">
            <span class="pin-v-badge" id="pv-${pin.id}">—</span>
            <span class="pin-v-badge" id="ps-${pin.id}" style="font-size:9.5px;">—</span>
            <button class="pin-connect-btn ${isPickerOpen ? 'active' : ''}" data-pin="${pin.id}" title="Bu pine kablo bağla">${isPickerOpen ? 'İptal' : '+ Bağla'}</button>
          </div>
        </div>
        ${rInfo.hint ? `<div class="pin-hint-line">${rInfo.hint}</div>` : ''}
        <div class="pin-wire-list"></div>
      `;

      card.querySelector('.pin-connect-btn').addEventListener('click', () => {
        if (this.openPinPickerKey === pickerKey) {
          this.openPinPickerKey = null;
          this.wb.cancelWire();
        } else {
          this.openPinPickerKey = pickerKey;
          this.wb.startWiringFrom(part.id, pin.id);
        }
        this.renderInspector(part.id);
      });

      const wListEl = card.querySelector('.pin-wire-list');
      if (wiresOnPin.length === 0) {
        wListEl.innerHTML = `<div style="font-size:10px;color:#64748b;padding-left:2px;">Boşta (bağlı kablo yok)</div>`;
      } else {
        for (const w of wiresOnPin) {
          const isSrc = w.fromPart === part.id && w.fromPin === pin.id;
          const peerPartId = isSrc ? w.toPart : w.fromPart;
          const peerPinId = isSrc ? w.toPin : w.fromPin;
          const peerPart = this.engine.parts.get(peerPartId);
          const peerShort = peerPart ? CATALOG[peerPart.type]?.short : peerPartId;

          const row = document.createElement('div');
          row.className = 'pin-wire-row';
          row.innerHTML = `
            <span class="pin-wire-target">
              <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${w.color};flex-shrink:0;"></span>
              <span>━━▶</span>
              <button class="pin-jump-btn" title="${peerPartId} bileşenine git">${peerPartId}</button>
              <span style="color:#94a3b8;">(${peerShort})</span>
              <span>· <b>${peerPinId}</b></span>
            </span>
            <button class="pin-del-btn" title="Bu kabloyu sök">✕</button>
          `;
          row.addEventListener('mouseenter', () => this.wb.setHighlightedWire(w.id));
          row.addEventListener('mouseleave', () => this.wb.setHighlightedWire(null));
          row.querySelector('.pin-jump-btn').addEventListener('click', () => {
            this.wb.setHighlightedWire(null);
            this.wb.selectPart(peerPartId);
          });
          row.querySelector('.pin-del-btn').addEventListener('click', () => {
            this.wb.setHighlightedWire(null);
            this.wb.removeWire(w.id);
            this.renderInspector(part.id);
          });
          wListEl.appendChild(row);
        }
      }

      if (isPickerOpen) {
        card.appendChild(this._buildPinPicker(part, pin));
      }

      listWrap.appendChild(card);
    }

    body.appendChild(listWrap);
  }

  _buildPinPicker(srcPart, srcPin) {
    const picker = document.createElement('div');
    picker.className = 'pin-picker';
    picker.innerHTML = `
      <input type="text" id="pin-picker-q" placeholder="Hedef parça/pin ara (ör: lidar, 5V, GND)..." />
      <div class="pin-picker-list"></div>
    `;
    const input = picker.querySelector('#pin-picker-q');
    const listEl = picker.querySelector('.pin-picker-list');

    const candidates = [];
    for (const target of this.engine.parts.values()) {
      const tDef = CATALOG[target.type];
      for (const tPin of tDef.pins) {
        if (target.id === srcPart.id && tPin.id === srcPin.id) continue;
        const c = checkPinCompatibility(srcPart, srcPin, target, tPin);
        candidates.push({
          target,
          tDef,
          tPin,
          compat: c.compat,
          danger: c.danger,
          reason: c.reason,
        });
      }
    }
    candidates.sort((a, b) => {
      if (a.compat !== b.compat) return a.compat ? -1 : 1;
      if (a.danger !== b.danger) return a.danger ? 1 : -1;
      return `${a.target.id}.${a.tPin.id}`.localeCompare(`${b.target.id}.${b.tPin.id}`);
    });

    const renderList = () => {
      const q = input.value.trim().toLowerCase();
      listEl.innerHTML = '';
      const filtered = candidates.filter(item => {
        if (!q) return true;
        return `${item.target.id} ${item.tDef.name} ${item.tDef.short} ${item.tPin.id} ${item.tPin.label} ${item.reason}`
          .toLowerCase()
          .includes(q);
      });
      if (filtered.length === 0) {
        listEl.innerHTML = `<div style="font-size:10px;color:var(--muted);padding:4px;">Eşleşen hedef pin yok.</div>`;
        return;
      }
      for (const item of filtered.slice(0, 40)) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `pin-picker-item ${item.compat ? 'compat' : ''} ${item.danger ? 'danger' : ''}`;
        const badge = item.compat
          ? `<span class="compat-tag">✓ ${item.reason}</span>`
          : item.danger
            ? `<span class="danger-tag">⚠ ${item.reason}</span>`
            : '';
        btn.innerHTML = `
          <span><b>${item.target.id}</b> · ${item.tPin.label} <small style="color:#94a3b8;">(${item.tDef.short})</small></span>
          ${badge}
        `;
        btn.addEventListener('click', () => {
          this.wb.connectPins(srcPart.id, srcPin.id, item.target.id, item.tPin.id);
          this.openPinPickerKey = null;
          this.wb.cancelWire();
          this.renderInspector(srcPart.id);
        });
        listEl.appendChild(btn);
      }
    };

    input.addEventListener('input', renderList);
    renderList();
    setTimeout(() => input.focus(), 20);
    return picker;
  }

  _bindModals() {
    this.el.btnCloseMap?.addEventListener('click', () => this.closeWiringMap());
    this.el.wiringMapModal?.addEventListener('click', (e) => {
      if (e.target === this.el.wiringMapModal) this.closeWiringMap();
    });
    this.el.mapSearch?.addEventListener('input', () => {
      this.mapSearch = this.el.mapSearch.value.trim().toLowerCase();
      this.renderWiringMap();
    });
    this.el.mapCatTabs?.querySelectorAll('.cat-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        this.el.mapCatTabs.querySelectorAll('.cat-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        this.mapCategory = tab.dataset.cat;
        this.renderWiringMap();
      });
    });

    this.el.btnCloseHelp?.addEventListener('click', () => this.closeHelpModal(false));
    this.el.btnStartLab?.addEventListener('click', () => this.closeHelpModal(true));
    this.el.helpModal?.addEventListener('click', (e) => {
      if (e.target === this.el.helpModal) this.closeHelpModal(false);
    });
  }

  setSimulationRunning(running, silent = false) {
    this.engine.running = Boolean(running);
    this.el.btnRun.classList.toggle('active', this.engine.running);
    this.el.btnRun.classList.toggle('standby', !this.engine.running);
    this.el.runLabel.textContent = this.engine.running ? 'Çalışıyor' : '▶ Başlat';
    this._syncStandbyPill();
    if (!silent) {
      this.toast(this.engine.running ? 'Simülasyon başlatıldı.' : 'Simülasyon duraklatıldı.');
    }
  }

  _syncStandbyPill() {
    const pill = this.el.standbyStartPill;
    if (!pill) return;
    const helpOpen = this.el.helpModal && !this.el.helpModal.classList.contains('hidden');
    const wireBarOpen = this.el.wireAssistBar && !this.el.wireAssistBar.classList.contains('hidden');
    const show = !this.engine.running && !helpOpen && !wireBarOpen && this.engine.globalFaults.length === 0;
    pill.classList.toggle('hidden', !show);
  }

  _maybeShowOnboarding() {
    try {
      if (localStorage.getItem(ONBOARD_STORAGE_KEY) === '1') return;
    } catch {}
    setTimeout(() => this.openHelpModal(), 180);
  }

  openHelpModal() {
    this.renderHelpModal();
    try {
      this.el.chkHideOnboard.checked = localStorage.getItem(ONBOARD_STORAGE_KEY) === '1';
    } catch {}
    this.el.helpModal.classList.remove('hidden');
    this._syncStandbyPill();
  }

  closeHelpModal(startSim = false) {
    try {
      localStorage.setItem(ONBOARD_STORAGE_KEY, this.el.chkHideOnboard.checked ? '1' : '0');
    } catch {}
    this.el.helpModal.classList.add('hidden');
    if (startSim) {
      this.setSimulationRunning(true);
    } else {
      this._syncStandbyPill();
    }
  }

  renderHelpModal() {
    const preset = PRESETS[this.activePresetKey];
    const chainHtml = (preset?.signalChain || [])
      .map((c, idx) => `${idx > 0 ? '<span class="chain-arrow">→</span>' : ''}<span class="chain-chip">${c}</span>`)
      .join('');

    this.el.helpBody.innerHTML = `
      <div class="scene-brief-card">
        <h4>1. Şu An Ekranda Ne Var? (${this.engine.parts.size} parça · ${this.engine.wires.size} kablo)</h4>
        <div style="font-weight:700;font-size:13px;color:#f8fafc;">${preset?.name || 'TARAGAY 3D Sahnesi'}</div>
        <p>${preset?.summary || 'İnteraktif 3D donanım ve devre simülasyonu.'}</p>
        ${chainHtml ? `<div class="chain-row">${chainHtml}</div>` : ''}
      </div>

      <div class="help-grid">
        <div class="help-card">
          <h5>🎥 3D Kamera &amp; Parçalar</h5>
          <ul>
            <li><b>Döndür:</b> Sol tık basılı sürükle · <b>Kaydır:</b> Sağ tık sürükle</li>
            <li><b>Yakınlaş:</b> Fare tekerleği · <b>Taşı:</b> Parçayı sürükle (<code>Shift</code> ile yükseklik)</li>
            <li><b>Parça Ekle:</b> Sol kütüphaneden sürükle-bırak veya tıkla</li>
            <li><b>3D Etiketler:</b> Üstteki etiketlere tıklayarak da parça seçebilirsin</li>
          </ul>
        </div>
        <div class="help-card">
          <h5>〰 Kolay Kablo Bağlama (2 Yol)</h5>
          <ul>
            <li><b>3D’den:</b> Bir pine tıkla → uyumlu hedef pinler <b style="color:#86efac;">yeşil parlar</b> → hedef pine tıkla</li>
            <li><b>Sağ Panelden:</b> Parça seç → <b>Pinler</b> sekmesi → <b>+ Bağla</b> tuşuna bas ve listeden uyumlu pini seç</li>
            <li><b>İptal / Geri Al:</b> <code>Esc</code> iptal eder, <code>Ctrl+Z</code> son işlemi geri alır</li>
          </ul>
        </div>
        <div class="help-card">
          <h5>🔌 Hangi Pin Nereye Gidiyor?</h5>
          <ul>
            <li>Bir parçayı seçtiğinde diğer kablolar otomatik <b>soluklaşır</b>, sadece o parçanın kabloları net kalır</li>
            <li>Üstteki <b>🔌 Bağlantılar</b> (veya sol alttaki <i>kablo</i> yazısı) tüm devreyi <b>Güç / GND / Veri / Sinyal</b> olarak listeler</li>
            <li>Herhangi bir kabloya tıklayarak uç pinlerini görebilir ve tek tıkla sökebilirsin</li>
          </ul>
        </div>
        <div class="help-card">
          <h5>🎯 Taret &amp; YKİ Kamerası (Sağ Alt)</h5>
          <ul>
            <li><b>5-Yuvalı İstifleme:</b> Sensör/lazer seçip sağdan yuva seçersen üstüne metal plakayla istiflenir</li>
            <li><b>Sağ Alt PiP:</b> Tarete bağlı OV9782 kameranın canlı görüntüsüdür; <b>◎</b> lazerin vuruş noktasını gösterir</li>
            <li><b>◎ Dijital:</b> Kamera görüntüsünü lazer vuruş noktasına tam sıfırlar</li>
          </ul>
        </div>
      </div>

      <div>
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#93c5fd;margin-bottom:6px;">Kablo ve Pin Renk Sözlüğü</div>
        <div class="legend-grid">
          <div class="legend-item"><span class="legend-dot" style="background:#ef4444"></span><span><b>Kırmızı:</b> 24V / Ana +Güç</span></div>
          <div class="legend-item"><span class="legend-dot" style="background:#f97316"></span><span><b>Turuncu:</b> 5V / 3.3V Besleme</span></div>
          <div class="legend-item"><span class="legend-dot" style="background:#475569;border:1px solid #94a3b8;"></span><span><b>Siyah/Gri:</b> GND (Toprak)</span></div>
          <div class="legend-item"><span class="legend-dot" style="background:#f59e0b"></span><span><b>Sarı:</b> UART (TX ↔ RX)</span></div>
          <div class="legend-item"><span class="legend-dot" style="background:#10b981"></span><span><b>Yeşil:</b> I2C SDA (Veri)</span></div>
          <div class="legend-item"><span class="legend-dot" style="background:#3b82f6"></span><span><b>Mavi:</b> I2C SCL (Saat)</span></div>
        </div>
      </div>
    `;
  }

  openWiringMap() {
    this.renderWiringMap();
    this.el.wiringMapModal.classList.remove('hidden');
    setTimeout(() => this.el.mapSearch?.focus(), 20);
  }

  closeWiringMap() {
    this.wb.setHighlightedWire(null);
    this.el.wiringMapModal.classList.add('hidden');
  }

  renderWiringMap() {
    const wires = [...this.engine.wires.values()];
    this.el.mapCount.textContent = String(wires.length);
    const body = this.el.mapBody;
    body.innerHTML = '';

    const groups = {
      power: { title: '⚡ Güç Hatları (+24V / +5V / +3.3V)', items: [] },
      gnd:   { title: '⏚ Toprak (GND) Hatları', items: [] },
      data:  { title: '📡 Haberleşme (UART / I2C / CAN)', items: [] },
      signal:{ title: '🎛 Kontrol & Sinyal (PWM / GPIO / Taret / Lazer)', items: [] },
    };

    for (const w of wires) {
      const cat = classifyWireCategory(w, this.engine);
      if (this.mapCategory !== 'all' && cat !== this.mapCategory) continue;
      const pA = this.engine.parts.get(w.fromPart);
      const pB = this.engine.parts.get(w.toPart);
      const nameA = pA ? CATALOG[pA.type]?.name : w.fromPart;
      const nameB = pB ? CATALOG[pB.type]?.name : w.toPart;
      if (this.mapSearch) {
        const hay = `${w.fromPart} ${w.fromPin} ${nameA} ${w.toPart} ${w.toPin} ${nameB}`.toLowerCase();
        if (!hay.includes(this.mapSearch)) continue;
      }
      groups[cat].items.push({ w, pA, pB });
    }

    let rendered = 0;
    for (const g of Object.values(groups)) {
      if (g.items.length === 0) continue;
      rendered += g.items.length;
      const sec = document.createElement('div');
      sec.className = 'map-group';
      sec.innerHTML = `<div class="map-group-hdr">${g.title} (${g.items.length})</div>`;
      for (const { w, pA, pB } of g.items) {
        const shortA = pA ? CATALOG[pA.type]?.short : '';
        const shortB = pB ? CATALOG[pB.type]?.short : '';
        const vTxt = w.short ? 'KISA DEVRE!' : w.live ? `${(w.voltage || 0).toFixed(1)}V` : 'Sinyal';
        const row = document.createElement('div');
        row.className = 'map-row';
        row.innerHTML = `
          <div class="map-end">
            <span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${w.color};flex-shrink:0;"></span>
            <button class="map-part-link" data-jump="${w.fromPart}">${w.fromPart}</button>
            <small style="color:#94a3b8;">(${shortA})</small>
            <span class="map-pin-pill">${w.fromPin}</span>
          </div>
          <span class="map-arrow">━━▶</span>
          <div class="map-end">
            <button class="map-part-link" data-jump="${w.toPart}">${w.toPart}</button>
            <small style="color:#94a3b8;">(${shortB})</small>
            <span class="map-pin-pill">${w.toPin}</span>
          </div>
          <span class="map-v-tag" style="${w.short ? 'color:#f87171' : ''}">${vTxt}</span>
          <button class="pin-del-btn" title="Bu kabloyu sök">✕</button>
        `;
        row.addEventListener('mouseenter', () => this.wb.setHighlightedWire(w.id));
        row.addEventListener('mouseleave', () => this.wb.setHighlightedWire(null));
        row.querySelectorAll('.map-part-link').forEach(btn => {
          btn.addEventListener('click', () => {
            this.closeWiringMap();
            this.activeTab = 'pins';
            this.wb.selectPart(btn.dataset.jump);
          });
        });
        row.querySelector('.pin-del-btn').addEventListener('click', () => {
          this.wb.removeWire(w.id);
          this.renderWiringMap();
        });
        sec.appendChild(row);
      }
      body.appendChild(sec);
    }

    if (rendered === 0) {
      body.innerHTML = `<div class="empty-state" style="padding:20px;">Eşleşen kablo bağlantısı bulunamadı.</div>`;
    }
  }

  _renderCodeTab(part, body) {
    const codeSec = document.createElement('div');
    codeSec.className = 'insp-section';
    const opts = FIRMWARE_TEMPLATES.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
    codeSec.innerHTML = `
      <h4>Firmware Kütüphanesi</h4>
      <div class="ctrl-row">
        <select id="fw-tpl" class="mini-select" style="flex:1;max-width:none;">
          <option value="">Şablon seç…</option>${opts}
        </select>
        <button class="ctrl-btn" id="btn-load-tpl" style="flex:0 0 auto;">Yükle</button>
      </div>
      <h4 style="margin-top:8px;">Kaynak Kodu (JS API)</h4>
      <textarea class="code-editor" id="mcu-code" spellcheck="false"></textarea>
      <div class="ctrl-row" style="margin-top:6px;">
        <button class="ctrl-btn success" id="btn-flash">⚡ Flash Et</button>
        <button class="ctrl-btn" id="btn-clear-serial">Log Temizle</button>
      </div>
      <h4 style="margin-top:8px;">Seri Monitör</h4>
      <div class="serial-log" id="mcu-serial"></div>
    `;
    body.appendChild(codeSec);
    const ta = codeSec.querySelector('#mcu-code');
    ta.value = part.code;
    codeSec.querySelector('#btn-load-tpl').addEventListener('click', () => {
      const id = codeSec.querySelector('#fw-tpl').value;
      const tpl = FIRMWARE_TEMPLATES.find(x => x.id === id);
      if (!tpl) return;
      ta.value = tpl.code;
      const res = this.engine.compileMcuCode(part.id, tpl.code);
      this.toast(res.ok ? `Şablon yüklendi: ${tpl.name}` : `Hata: ${res.error}`);
    });
    codeSec.querySelector('#btn-flash').addEventListener('click', () => {
      const res = this.engine.compileMcuCode(part.id, ta.value);
      this.toast(res.ok ? `${part.id}: Firmware yüklendi!` : `Derleme hatası: ${res.error}`);
      this.renderInspector(part.id);
    });
    codeSec.querySelector('#btn-clear-serial').addEventListener('click', () => { part.serial = []; this.updateDynamicInspector(); });
  }

  _buildInteractiveSection(part) {
    const sec = document.createElement('div');
    sec.className = 'insp-section';

    if (part.type === 'pan_tilt_turret') {
      const mounted = [];
      for (const s of TURRET_SLOT_LIST) {
        for (const m of this.engine.getSlotOccupants(part.id, s)) mounted.push(m);
      }
      const invHtml = mounted.length > 0
        ? mounted.map(m => `<div class="rail-inv-item" data-pick="${m.id}"><span><b>${SLOT_SHORT[m.mountSlot]}</b>·Kat${m.mountTier || 0}</span><span>${CATALOG[m.type].short} (${m.id})</span></div>`).join('')
        : `<div style="font-size:10.5px;color:var(--muted);">Ray boş — bir sensör/lazer seçip tak.</div>`;
      sec.innerHTML = `
        <h4>Ray Envanteri (${mounted.length} modül)</h4>
        ${invHtml}
        <h4 style="margin-top:8px;">Kontrol Modu</h4>
        <div class="ctrl-row">
          <button class="ctrl-btn ${part.manualMode ? 'active-manual' : ''}" id="btn-manual">
            ${part.manualMode ? '🎮 Manuel: AÇIK (WASD + F)' : '🤖 Otonom (Tıkla: Manuel)'}
          </button>
        </div>
        <h4 style="margin-top:8px;">Çift Yasak Bölge</h4>
        <div class="slider-wrap">
          <label><span>Ateşe Yasak Min</span><b id="nf-min-l">${part.noFireMin}°</b></label>
          <input type="range" id="nf-min" min="-90" max="0" value="${part.noFireMin}" />
        </div>
        <div class="slider-wrap">
          <label><span>Ateşe Yasak Max</span><b id="nf-max-l">${part.noFireMax}°</b></label>
          <input type="range" id="nf-max" min="0" max="90" value="${part.noFireMax}" />
        </div>
        <div class="slider-wrap">
          <label><span>Harekete Yasak (±°)</span><b id="ns-l">±${part.noSlewMax}°</b></label>
          <input type="range" id="ns-rng" min="25" max="135" value="${part.noSlewMax}" />
        </div>
      `;
      sec.querySelectorAll('.rail-inv-item').forEach(el => {
        el.addEventListener('click', () => this.wb.selectPart(el.dataset.pick));
      });
      sec.querySelector('#btn-manual').addEventListener('click', () => {
        part.manualMode = !part.manualMode;
        part.manualPanVel = 0; part.manualTiltVel = 0; part.manualFire = false;
        this.renderInspector(part.id);
      });
      sec.querySelector('#nf-min').addEventListener('input', (e) => {
        part.noFireMin = Number(e.target.value); sec.querySelector('#nf-min-l').textContent = `${part.noFireMin}°`;
      });
      sec.querySelector('#nf-max').addEventListener('input', (e) => {
        part.noFireMax = Number(e.target.value); sec.querySelector('#nf-max-l').textContent = `${part.noFireMax}°`;
      });
      sec.querySelector('#ns-rng').addEventListener('input', (e) => {
        const v = Number(e.target.value); part.noSlewMin = -v; part.noSlewMax = v; sec.querySelector('#ns-l').textContent = `±${v}°`;
      });
      return sec;
    }

    if (part.type === 'lipo_6s') {
      sec.innerHTML = `
        <h4>6S LiPo Batarya</h4>
        <div class="kv-row"><span>Şarj (SoC)</span><b>%${part.soc.toFixed(1)}</b></div>
        <div class="ctrl-row">
          <button class="ctrl-btn success" id="btn-charge">⚡ %100 Şarj Et</button>
          <button class="ctrl-btn ${part.psuOn ? 'danger' : 'success'}" id="act-psu">${part.psuOn ? 'Kapat' : 'Aç'}</button>
        </div>
      `;
      sec.querySelector('#btn-charge').addEventListener('click', () => { part.soc = 100; this.renderInspector(part.id); });
      sec.querySelector('#act-psu').addEventListener('click', () => { part.psuOn = !part.psuOn; this.renderInspector(part.id); });
      return sec;
    }

    if (part.type === 'fuse_10a') {
      sec.innerHTML = `
        <h4>Otomatik Sigorta</h4>
        <div class="ctrl-row">
          ${[5, 10, 15].map(a => `<button class="ctrl-btn ${part.fuseRatingA === a ? 'active-manual' : ''}" data-amp="${a}">${a} A</button>`).join('')}
        </div>
        <div class="ctrl-row"><button class="ctrl-btn success" id="btn-fuse-rst">↻ Sigortayı Resetle</button></div>
      `;
      sec.querySelectorAll('button[data-amp]').forEach(b => b.addEventListener('click', () => {
        part.fuseRatingA = Number(b.dataset.amp); this.renderInspector(part.id);
      }));
      sec.querySelector('#btn-fuse-rst').addEventListener('click', () => {
        part.fuseTripped = false; part.fault = null; part.faultMsg = ''; this.renderInspector(part.id);
      });
      return sec;
    }

    if (part.type === 'lora_sx1278') {
      sec.innerHTML = `
        <h4>Kablosuz RF Kanalı</h4>
        <div class="ctrl-row" style="flex-wrap:wrap;">
          ${[1, 2, 3, 4, 5, 6, 7, 8].map(ch => `<button class="ctrl-btn ${part.rfChannel === ch ? 'active-manual' : ''}" style="flex:0 0 22%;" data-ch="${ch}">CH${ch}</button>`).join('')}
        </div>
      `;
      sec.querySelectorAll('button[data-ch]').forEach(b => b.addEventListener('click', () => {
        part.rfChannel = Number(b.dataset.ch); this.toast(`${part.id}: RF Kanal ${part.rfChannel}`); this.renderInspector(part.id);
      }));
      return sec;
    }

    if (part.type === 'ballistic_launcher') {
      sec.innerHTML = `<h4>Balistik Atıcı</h4><div class="ctrl-row"><button class="ctrl-btn danger" id="btn-test-fire">🔥 Test Atışı Yap</button></div>`;
      sec.querySelector('#btn-test-fire').addEventListener('click', () => {
        if (!part.powered) { this.toast('Güç yok! Önce 24V/GND bağla.'); return; }
        this.engine._fireProjectile(part);
        this.toast('Balistik mühimmat ateşlendi!');
      });
      return sec;
    }

    if (part.type === 'resistor_220') {
      sec.innerHTML = `<h4>Direnç Değeri</h4><div class="ctrl-row">
        <button class="ctrl-btn" data-ohm="220">220 Ω</button>
        <button class="ctrl-btn" data-ohm="1000">1 kΩ</button>
        <button class="ctrl-btn" data-ohm="10000">10 kΩ</button>
      </div>`;
      sec.querySelectorAll('button[data-ohm]').forEach(b => b.addEventListener('click', () => { part.resistorOhms = Number(b.dataset.ohm); }));
      return sec;
    }

    if (part.type === 'push_button') {
      sec.innerHTML = `<h4>Taktil Buton</h4><div class="ctrl-row"><button class="ctrl-btn" id="act-btn">${part.buttonPressed ? 'Bırak' : 'Bas (A↔B)'}</button></div>`;
      sec.querySelector('#act-btn').addEventListener('click', () => { part.buttonPressed = !part.buttonPressed; this.renderInspector(part.id); });
      return sec;
    }

    if (part.type === 'smps_psu') {
      sec.innerHTML = `<h4>Güç Kaynağı</h4><div class="ctrl-row"><button class="ctrl-btn ${part.psuOn ? 'danger' : 'success'}" id="act-psu">${part.psuOn ? '⏻ Kapat' : '⏻ Aç'}</button></div>`;
      sec.querySelector('#act-psu').addEventListener('click', () => { part.psuOn = !part.psuOn; this.renderInspector(part.id); });
      return sec;
    }

    if (part.type === 'estop_button') {
      sec.innerHTML = `<h4>Acil Durdurma (NC)</h4><div class="ctrl-row"><button class="ctrl-btn ${part.estopPressed ? 'success' : 'danger'}" id="act-estop">${part.estopPressed ? '↻ Çevir ve Aç' : '🛑 E-STOP BAS'}</button></div>`;
      sec.querySelector('#act-estop').addEventListener('click', () => { part.estopPressed = !part.estopPressed; this.renderInspector(part.id); });
      return sec;
    }

    if (part.type === 'limit_switch') {
      sec.innerHTML = `<h4>Limit Switch</h4><div class="ctrl-row"><button class="ctrl-btn" id="act-sw">${part.switchPressed ? 'Bırak (NC)' : 'Bas (NO)'}</button></div>`;
      sec.querySelector('#act-sw').addEventListener('click', () => { part.switchPressed = !part.switchPressed; this.renderInspector(part.id); });
      return sec;
    }

    if (part.type === 'potentiometer') {
      sec.innerHTML = `<h4>Analog Değer</h4><div class="slider-wrap"><label><span>Pot</span><b id="pot-lbl">%${Math.round(part.potValue * 100)}</b></label><input type="range" id="pot-rng" min="0" max="100" value="${Math.round(part.potValue * 100)}" /></div>`;
      sec.querySelector('#pot-rng').addEventListener('input', (e) => { part.potValue = Number(e.target.value) / 100; sec.querySelector('#pot-lbl').textContent = `%${e.target.value}`; });
      return sec;
    }

    if (part.type === 'target_balloon') {
      const m = part.targetModel || 'balloon';
      sec.innerHTML = `
        <h4>IFF &amp; Maket Tipi</h4>
        <div class="ctrl-row">
          <button class="ctrl-btn ${part.balloonColor === 'red' ? 'danger' : ''}" id="act-red">Düşman (Kırmızı)</button>
          <button class="ctrl-btn ${part.balloonColor === 'blue' ? 'success' : ''}" id="act-blue">Dost (Mavi)</button>
        </div>
        <div class="ctrl-row">
          <button class="ctrl-btn ${m === 'balloon' ? 'active-manual' : ''}" data-model="balloon">Balon</button>
          <button class="ctrl-btn ${m === 'f16' ? 'active-manual' : ''}" data-model="f16">F-16</button>
          <button class="ctrl-btn ${m === 'helicopter' ? 'active-manual' : ''}" data-model="helicopter">Heli</button>
          <button class="ctrl-btn ${m === 'uav' ? 'active-manual' : ''}" data-model="uav">İHA</button>
        </div>
        <div class="ctrl-row">
          <button class="ctrl-btn" id="act-sway">${part.balloonSway ? 'Salınım Dur' : 'Salınım Başlat'}</button>
          <button class="ctrl-btn success" id="act-reinflate">Şişir</button>
        </div>
      `;
      sec.querySelector('#act-red').addEventListener('click', () => { part.balloonColor = 'red'; this.renderInspector(part.id); });
      sec.querySelector('#act-blue').addEventListener('click', () => { part.balloonColor = 'blue'; this.renderInspector(part.id); });
      sec.querySelectorAll('button[data-model]').forEach(btn => btn.addEventListener('click', () => { part.targetModel = btn.dataset.model; this.renderInspector(part.id); }));
      sec.querySelector('#act-sway').addEventListener('click', () => { part.balloonSway = !part.balloonSway; this.renderInspector(part.id); });
      sec.querySelector('#act-reinflate').addEventListener('click', () => { part.balloonPopped = false; part.balloonHeat = 0; });
      return sec;
    }

    // ---- Fritzing Classic Pack Controls ----
    if (part.type === 'dht22_sensor') {
      sec.innerHTML = `
        <h4>Ortam Değerleri (DHT22)</h4>
        <div class="slider-wrap"><label><span>Sıcaklık</span><b id="dht-t">${part.tempC.toFixed(1)} °C</b></label><input type="range" id="dht-tr" min="-10" max="60" step="0.5" value="${part.tempC}" /></div>
        <div class="slider-wrap"><label><span>Nem</span><b id="dht-h">%${Math.round(part.humidity)}</b></label><input type="range" id="dht-hr" min="5" max="98" value="${part.humidity}" /></div>
      `;
      sec.querySelector('#dht-tr').addEventListener('input', (e) => { part.tempC = Number(e.target.value); sec.querySelector('#dht-t').textContent = `${part.tempC.toFixed(1)} °C`; });
      sec.querySelector('#dht-hr').addEventListener('input', (e) => { part.humidity = Number(e.target.value); sec.querySelector('#dht-h').textContent = `%${Math.round(part.humidity)}`; });
      return sec;
    }
    if (part.type === 'pir_hcsr501') {
      sec.innerHTML = `<h4>PIR Hareket Algılayıcı</h4><div class="ctrl-row"><button class="ctrl-btn ${part.pirTriggered ? 'active-manual' : ''}" id="act-pir">${part.pirTriggered ? 'Hareketi Durdur' : 'Hareket Tetikle'}</button></div>`;
      sec.querySelector('#act-pir').addEventListener('click', () => { part.pirTriggered = !part.pirTriggered; this.renderInspector(part.id); });
      return sec;
    }
    if (part.type === 'ldr_photoresistor') {
      sec.innerHTML = `<h4>Işık Şiddeti (LDR)</h4><div class="slider-wrap"><label><span>Parlaklık</span><b id="ldr-l">%${Math.round(part.lightLevel * 100)}</b></label><input type="range" id="ldr-r" min="0" max="100" value="${Math.round(part.lightLevel * 100)}" /></div>`;
      sec.querySelector('#ldr-r').addEventListener('input', (e) => { part.lightLevel = Number(e.target.value) / 100; sec.querySelector('#ldr-l').textContent = `%${e.target.value}`; });
      return sec;
    }
    if (part.type === 'mq2_gas') {
      sec.innerHTML = `<h4>Gaz / Duman Seviyesi</h4><div class="slider-wrap"><label><span>Konsantrasyon</span><b id="mq-l">${Math.round(part.gasPpm)} ppm</b></label><input type="range" id="mq-r" min="50" max="1000" step="10" value="${part.gasPpm}" /></div>`;
      sec.querySelector('#mq-r').addEventListener('input', (e) => { part.gasPpm = Number(e.target.value); sec.querySelector('#mq-l').textContent = `${e.target.value} ppm`; });
      return sec;
    }
    if (part.type === 'solar_panel') {
      sec.innerHTML = `<h4>Güneş Paneli (6V)</h4><div class="slider-wrap"><label><span>Güneş Işığı</span><b id="sol-l">%${Math.round(part.sunLevel * 100)} (${(6 * part.sunLevel).toFixed(1)}V)</b></label><input type="range" id="sol-r" min="0" max="100" value="${Math.round(part.sunLevel * 100)}" /></div>`;
      sec.querySelector('#sol-r').addEventListener('input', (e) => { part.sunLevel = Number(e.target.value) / 100; sec.querySelector('#sol-l').textContent = `%${e.target.value} (${(6 * part.sunLevel).toFixed(1)}V)`; });
      return sec;
    }
    if (part.type === 'battery_9v') {
      sec.innerHTML = `<h4>9V Pil</h4><div class="kv-row"><span>Şarj</span><b>%${part.soc.toFixed(1)}</b></div><div class="ctrl-row"><button class="ctrl-btn success" id="btn-chg9">Yenile (%100)</button><button class="ctrl-btn ${part.psuOn ? 'danger' : 'success'}" id="act-p9">${part.psuOn ? 'Kapat' : 'Aç'}</button></div>`;
      sec.querySelector('#btn-chg9').addEventListener('click', () => { part.soc = 100; this.renderInspector(part.id); });
      sec.querySelector('#act-p9').addEventListener('click', () => { part.psuOn = !part.psuOn; this.renderInspector(part.id); });
      return sec;
    }
    if (part.type === 'slide_switch') {
      sec.innerHTML = `<h4>Sürgülü Anahtar (SPDT)</h4><div class="ctrl-row"><button class="ctrl-btn ${(part.slidePos || 0) === 0 ? 'active-manual' : ''}" id="sw-a">COM ↔ A</button><button class="ctrl-btn ${(part.slidePos || 0) === 1 ? 'active-manual' : ''}" id="sw-b">COM ↔ B</button></div>`;
      sec.querySelector('#sw-a').addEventListener('click', () => { part.slidePos = 0; this.renderInspector(part.id); });
      sec.querySelector('#sw-b').addEventListener('click', () => { part.slidePos = 1; this.renderInspector(part.id); });
      return sec;
    }
    if (part.type === 'dip_switch_4') {
      sec.innerHTML = `<h4>4-Kanal DIP Switch</h4><div class="ctrl-row">${[0, 1, 2, 3].map(i => `<button class="ctrl-btn ${part.dipStates?.[i] ? 'success' : ''}" data-dip="${i}">SW${i + 1}: ${part.dipStates?.[i] ? 'ON' : 'OFF'}</button>`).join('')}</div>`;
      sec.querySelectorAll('button[data-dip]').forEach(b => b.addEventListener('click', () => { const i = Number(b.dataset.dip); part.dipStates[i] = !part.dipStates[i]; this.renderInspector(part.id); }));
      return sec;
    }
    if (part.type === 'joystick_ky023') {
      sec.innerHTML = `
        <h4>KY-023 Joystick</h4>
        <div class="slider-wrap"><label><span>X Ekseni</span><b id="jx-l">%${Math.round(part.joyX * 100)}</b></label><input type="range" id="jx-r" min="0" max="100" value="${Math.round(part.joyX * 100)}" /></div>
        <div class="slider-wrap"><label><span>Y Ekseni</span><b id="jy-l">%${Math.round(part.joyY * 100)}</b></label><input type="range" id="jy-r" min="0" max="100" value="${Math.round(part.joyY * 100)}" /></div>
        <div class="ctrl-row"><button class="ctrl-btn ${part.joyPressed ? 'active-manual' : ''}" id="act-jsw">${part.joyPressed ? 'SW: Basılı' : 'SW Bas'}</button><button class="ctrl-btn" id="act-jc">Ortala</button></div>
      `;
      sec.querySelector('#jx-r').addEventListener('input', (e) => { part.joyX = Number(e.target.value) / 100; sec.querySelector('#jx-l').textContent = `%${e.target.value}`; });
      sec.querySelector('#jy-r').addEventListener('input', (e) => { part.joyY = Number(e.target.value) / 100; sec.querySelector('#jy-l').textContent = `%${e.target.value}`; });
      sec.querySelector('#act-jsw').addEventListener('click', () => { part.joyPressed = !part.joyPressed; this.renderInspector(part.id); });
      sec.querySelector('#act-jc').addEventListener('click', () => { part.joyX = 0.5; part.joyY = 0.5; this.renderInspector(part.id); });
      return sec;
    }

    return null;
  }

  _setStatusPill(part) {
    if (part.fault) {
      this.el.inspStatus.className = 'status-pill err';
      this.el.inspStatus.textContent = part.fault;
    } else if (part.type === 'pan_tilt_turret' && part.inNoFireZone) {
      this.el.inspStatus.className = 'status-pill err';
      this.el.inspStatus.textContent = 'YASAK BÖLGE';
    } else if (part.powered) {
      this.el.inspStatus.className = 'status-pill ok';
      this.el.inspStatus.textContent = 'ENERJİLİ';
    } else {
      this.el.inspStatus.className = 'status-pill warn';
      this.el.inspStatus.textContent = 'GÜÇ YOK';
    }
  }

  updateDynamicInspector() {
    if (!this.selectedPartId) return;
    const part = this.engine.parts.get(this.selectedPartId);
    if (!part) return;
    this._setStatusPill(part);

    const posEl = document.getElementById('insp-pos');
    if (posEl) posEl.textContent = `${part.draw_mA} mA | (${part.pos[0].toFixed(1)}, ${part.pos[2].toFixed(1)})`;

    const liveEl = document.getElementById('insp-live');
    if (liveEl) {
      if (part.type === 'tf02_pro' || part.type === 'hcsr04' || part.type === 'ov9782_cam') liveEl.textContent = part.distance_m !== null ? `${part.distance_m.toFixed(2)} m` : 'Veri Yok';
      else if (part.type === 'thermal_mlx90640') liveEl.textContent = `${part.thermalTempC.toFixed(1)} °C`;
      else if (part.type === 'gps_neo_m8n') liveEl.textContent = `${part.gpsFix.lat}, ${part.gpsFix.lon}`;
      else if (part.type === 'ina219_sensor') liveEl.textContent = `${part.inaData.busV}V / ${part.inaData.currentA}A / ${part.inaData.powerW}W`;
      else if (part.type === 'rotary_encoder') liveEl.textContent = `${part.encoderAngle.toFixed(1)}°`;
      else if (part.type === 'lipo_6s') liveEl.textContent = `%${part.soc.toFixed(1)} SoC`;
      else if (part.type === 'fuse_10a') liveEl.textContent = part.fuseTripped ? 'ATTI!' : `OK (${part.fuseRatingA}A)`;
      else if (part.type === 'lora_sx1278') liveEl.textContent = `Kanal ${part.rfChannel}`;
      else if (part.type === 'cooling_fan') liveEl.textContent = `${Math.round(part.fanRpm)} RPM`;
      else if (part.type === 'led_bar_10') liveEl.textContent = `${part.barLevel}/10`;
      else if (part.type === 'capacitor_1000u') liveEl.textContent = `${part.capVoltage.toFixed(1)} V`;
      else if (part.type === 'dht22_sensor') liveEl.textContent = `${part.tempC.toFixed(1)}°C / %${Math.round(part.humidity)}`;
      else if (part.type === 'pir_hcsr501') liveEl.textContent = part.pirTriggered ? 'HAREKET!' : 'Sakin';
      else if (part.type === 'ldr_photoresistor') liveEl.textContent = `Işık %${Math.round(part.lightLevel * 100)}`;
      else if (part.type === 'mq2_gas') liveEl.textContent = `${Math.round(part.gasPpm)} ppm${part.gasPpm > 400 ? ' [ALARM]' : ''}`;
      else if (part.type === 'solar_panel') liveEl.textContent = `${(6 * part.sunLevel).toFixed(1)} V (%${Math.round(part.sunLevel * 100)})`;
      else if (part.type === 'battery_9v') liveEl.textContent = `${(7.4 + (part.soc / 100) * 1.6).toFixed(1)} V (%${Math.round(part.soc)})`;
      else if (part.type === 'dc_motor') liveEl.textContent = `${Math.round(part.motorRpm)} RPM (${part.motorDir > 0 ? 'İLERİ' : 'GERİ'})`;
      else if (part.type === 'solenoid_valve') liveEl.textContent = part.solenoidExtended ? 'İTİLDİ (AÇIK)' : 'GERİDE';
      else if (part.type === 'npn_2n2222') liveEl.textContent = part.npnOn ? 'İLETİMDE' : 'KESİMDE';
      else if (part.type === 'seven_seg') liveEl.textContent = part.powered ? `Rakam: ${part.segDigit}` : 'KAPALI';
      else if (part.type === 'joystick_ky023') liveEl.textContent = `X:${Math.round(part.joyX * 100)}% Y:${Math.round(part.joyY * 100)}%`;
      else if (part.type === 'pan_tilt_turret') liveEl.textContent = `P:${part.angle.toFixed(1)}° T:${part.tiltAngle.toFixed(1)}°${part.inNoFireZone ? ' [KİLİT]' : ''}`;
      else if (part.type === 'nema17_closed' || part.type === 'servo_mg996r') liveEl.textContent = `${part.angle.toFixed(1)}°`;
      else if (part.type === 'bldc_flywheel') liveEl.textContent = `${Math.round(part.rpm)} RPM`;
      else if (part.type === 'laser_module') liveEl.textContent = part.laserOn ? 'ATEŞTE' : 'KAPALI';
      else if (part.type === 'mosfet_switch') liveEl.textContent = part.mosfetOn ? 'İLETİMDE' : 'KESİMDE';
      else if (part.type === 'target_balloon') liveEl.textContent = part.balloonPopped ? 'İMHA!' : `${part.balloonColor.toUpperCase()} (${Math.round(part.balloonHeat / 0.35 * 100)}%)`;
      else liveEl.textContent = part.powered ? 'Çalışıyor' : 'Beklemede';
    }

    for (const pin of CATALOG[part.type].pins) {
      const pv = document.getElementById(`pv-${pin.id}`);
      const ps = document.getElementById(`ps-${pin.id}`);
      const st = this.engine.pinStates.get(pinKey(part.id, pin.id));
      if (!pv || !ps || !st) continue;
      if (st.voltage !== null && st.voltage > 0) {
        pv.textContent = `${st.voltage.toFixed(1)} V`;
        pv.className = `pin-v-badge ${st.voltage >= 10 ? 'pin-v-hi' : 'pin-v-mid'}`;
      } else if (st.isGnd) { pv.textContent = '0.0 V'; pv.className = 'pin-v-badge pin-v-gnd'; }
      else { pv.textContent = 'Boşta'; pv.className = 'pin-v-badge pin-v-gnd'; }
      if (st.hasUart) { ps.textContent = 'UART'; ps.className = 'pin-v-badge pin-v-sig'; ps.style.display = ''; }
      else if (st.signal !== undefined) {
        ps.textContent = typeof st.signal === 'number' ? st.signal.toFixed(2) : st.signal.kind.toUpperCase();
        ps.className = 'pin-v-badge pin-v-sig';
        ps.style.display = '';
      } else { ps.textContent = ''; ps.style.display = 'none'; }
    }

    const serEl = document.getElementById('mcu-serial');
    if (serEl) {
      serEl.innerHTML = part.serial.slice(-24).map(l => `<div class="${l.isErr ? 'err-line' : ''}">[${l.ts}s] ${l.msg}</div>`).join('');
      serEl.scrollTop = serEl.scrollHeight;
    }
  }

  _drawScopeAndDmm() {
    if (this.el.drawer.classList.contains('collapsed')) return;
    const vp = this.engine.readProbeValue(this.dmmPos) ?? 0;
    const vn = this.engine.readProbeValue(this.dmmNeg) ?? 0;
    const dv = vp - vn;
    this.el.dmmValue.textContent = `${dv >= 0 ? '' : '-'}${Math.abs(dv).toFixed(2)} V`;
    this.el.dmmPwr.textContent = `Toplam: ${this.engine.totalCurrentA.toFixed(2)} A · ${this.engine.totalPowerW.toFixed(1)} W`;

    const c = this.el.scopeCanvas;
    const ctx = c.getContext('2d');
    const w = c.width, h = c.height;
    ctx.fillStyle = '#04080f';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#132033'; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    const hist = this.engine.scopeHistory;
    if (hist.length < 2) return;
    const plot = (key, color, isAngle) => {
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i < hist.length; i++) {
        const x = (i / (hist.length - 1)) * w;
        const val = hist[i][key];
        const norm = isAngle ? (val + 90) / 180 : val / 26;
        const y = h - 8 - Math.max(0, Math.min(1, norm)) * (h - 16);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    const isA1 = this.engine.scopeCh1.includes('@pan') || this.engine.scopeCh1.includes('@angle');
    const isA2 = this.engine.scopeCh2.includes('@pan') || this.engine.scopeCh2.includes('@angle');
    plot('ch1', '#38bdf8', isA1);
    plot('ch2', '#f59e0b', isA2);
    const last = hist[hist.length - 1];
    ctx.font = 'bold 11px Consolas, monospace';
    ctx.fillStyle = '#7dd3fc'; ctx.fillText(`CH1: ${last.ch1.toFixed(1)}${isA1 ? '°' : 'V'}`, 8, 14);
    ctx.fillStyle = '#fcd34d'; ctx.fillText(`CH2: ${last.ch2.toFixed(1)}${isA2 ? '°' : 'V'}`, 125, 14);
  }

  _updateBuzzerAudio() {
    if (!this.audioEnabled || !this.audioCtx) return;
    const anyOn = [...this.engine.parts.values()].some(p => p.type === 'buzzer_active' && p.buzzerOn);
    if (anyOn && !this.osc) {
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      this.osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      gain.gain.value = 0.06;
      this.osc.type = 'square';
      this.osc.frequency.value = 1850;
      this.osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      this.osc.start();
    } else if (!anyOn && this.osc) this._stopBuzzer();
  }

  _stopBuzzer() {
    if (this.osc) { try { this.osc.stop(); this.osc.disconnect(); } catch {} this.osc = null; }
  }

  updateStatusBar(fps) {
    const psu = [...this.engine.parts.values()].find(p => ['smps_psu', 'lipo_6s', 'battery_9v', 'solar_panel'].includes(p.type));
    this.el.sbPower.textContent = psu
      ? (psu.powered
          ? (psu.type === 'lipo_6s' ? `LiPo: %${psu.soc.toFixed(0)}`
            : psu.type === 'battery_9v' ? `9V Pil: %${psu.soc.toFixed(0)}`
            : psu.type === 'solar_panel' ? `Solar: ${(6 * psu.sunLevel).toFixed(1)}V`
            : 'Güç: 24V/5V OK')
          : psu.psuOn ? 'Güç: KORUMA' : 'Güç: OFF')
      : 'Güç: Yok';
    this.el.sbDraw.textContent = `${this.engine.totalCurrentA.toFixed(2)} A · ${this.engine.totalPowerW.toFixed(1)} W`;
    const fCount = this.engine.globalFaults.length;
    this.el.sbFaults.textContent = `Arıza: ${fCount}`;
    this.el.sbFaults.classList.toggle('has-fault', fCount > 0);
    this.el.sbNets.textContent = `Net: ${this.engine.netCount}`;
    this.el.sbFps.textContent = `FPS: ${Math.round(fps)}`;
    this.el.hudParts.textContent = `${this.engine.parts.size} parça`;
    this.el.hudWiring.textContent = `${this.engine.wires.size} kablo`;

    if (fCount > 0) {
      this.el.faultBanner.textContent = `⚠ ${this.engine.globalFaults[0]}`;
      this.el.faultBanner.classList.remove('hidden');
    } else {
      this.el.faultBanner.classList.add('hidden');
    }
    this._syncStandbyPill();

    this._updateBuzzerAudio();
    this._drawScopeAndDmm();
    const now = performance.now();
    if (now - this._lastInspUpdate > 160) {
      this._lastInspUpdate = now;
      this.updateDynamicInspector();
    }
  }
}
