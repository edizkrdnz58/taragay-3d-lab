import { CircuitEngine } from './sim/engine.js';
import { Workbench3D } from './scene/workbench.js';
import { LabUI } from './ui/app.js';

const engine = new CircuitEngine();
const container = document.getElementById('viewport');
const pipHud = document.getElementById('pip-hud');

let ui = null;
const wb = new Workbench3D(container, engine, {
  onSelect: (id) => ui?.onSelectPart(id),
  onSelectWire: (wid) => ui?.onSelectWire(wid),
  onWireStartChange: (ws) => ui?.onWireStartChange(ws),
  onHover: (info) => ui?.onHover(info),
  onToast: (msg) => ui?.toast(msg),
  onStateChange: () => {
    engine.step(0.016);
    ui?.renderInspector(wb.selectedPartId);
  },
});

ui = new LabUI(engine, wb);
ui.loadPreset('celikkubbe_iff_arena');
ui.setSimulationRunning(false, true);

let lastTime = performance.now();
let fpsAcc = 0;
let fpsFrames = 0;
let currentFps = 60;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  fpsAcc += dt;
  fpsFrames += 1;
  if (fpsAcc >= 0.4) {
    currentFps = fpsFrames / fpsAcc;
    fpsAcc = 0;
    fpsFrames = 0;
  }

  engine.step(dt);
  wb.renderFrame(dt, pipHud);
  ui.updateStatusBar(currentFps);
}

requestAnimationFrame(animate);
