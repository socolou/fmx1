import {
  loadPresetsStore,
  savePresetsStore,
  captureSnapshot,
  applyPresetToGame,
  buildScriptsExportText,
} from './presets.js';

export const GRAPHICS_CONFIG = {
  panelEnabled: true,
  brightnessPct: 100,
  contrastPct: 105,
  saturationPct: 100,
  exposure: 1.25,
  fogScale: 1.0,
};

let baseFogDensity = null;

export function applyGraphicsToScene(renderer, scene, cfg = GRAPHICS_CONFIG) {
  if (renderer) {
    renderer.toneMappingExposure = cfg.exposure;
    const dom = renderer.domElement;
    if (dom) {
      const b = Math.max(0, cfg.brightnessPct) / 100;
      const c = Math.max(0, cfg.contrastPct) / 100;
      const s = Math.max(0, cfg.saturationPct) / 100;
      dom.style.filter = `brightness(${b.toFixed(2)}) contrast(${c.toFixed(2)}) saturate(${s.toFixed(2)})`;
    }
  }
  if (scene && scene.fog && typeof scene.fog.density === 'number') {
    if (baseFogDensity === null) baseFogDensity = scene.fog.density;
    scene.fog.density = baseFogDensity * cfg.fogScale;
  }
}

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function createGraphicsPanel(renderer, scene, cfg = GRAPHICS_CONFIG, carApi = null, carConfig = null) {
  if (!cfg.panelEnabled) {
    applyGraphicsToScene(renderer, scene, cfg);
    return { destroy() {} };
  }

  let store = loadPresetsStore();

  const wrap = document.createElement('div');
  wrap.id = 'gfx-panel';
  wrap.style.cssText = [
    'position:fixed', 'right:18px', 'top:96px', 'z-index:35',
    'width:308px', 'max-height:78vh', 'overflow-y:auto',
    'background:rgba(10,16,26,0.92)', 'backdrop-filter:blur(12px)',
    'border:1px solid rgba(255,255,255,0.16)', 'border-radius:14px',
    'padding:10px 12px', 'color:#f0f4f8', 'font-size:12px', 'pointer-events:auto'
  ].join(';');

  wrap.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
      <strong style="font-size:11px;letter-spacing:0.08em;color:#5ce1e6;">TUNING // STUDIO</strong>
      <button type="button" id="gfx-toggle" style="background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.2);color:#fff;border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer;">Открыть</button>
    </div>

    <div id="gfx-body" style="display:none;margin-top:10px;flex-direction:column;gap:10px;">
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;">
        <button type="button" data-tab="gfx" class="t-tab" style="padding:5px 4px;border-radius:7px;border:1px solid rgba(92,225,230,0.5);background:rgba(92,225,230,0.24);color:#fff;font-size:10.5px;font-weight:700;cursor:pointer;">Графика</button>
        <button type="button" data-tab="car" class="t-tab" style="padding:5px 4px;border-radius:7px;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.07);color:#dce6f2;font-size:10.5px;font-weight:700;cursor:pointer;">Машина</button>
        <button type="button" data-tab="mesh" class="t-tab" style="padding:5px 4px;border-radius:7px;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.07);color:#dce6f2;font-size:10.5px;font-weight:700;cursor:pointer;">Меши</button>
        <button type="button" data-tab="slots" class="t-tab" style="padding:5px 4px;border-radius:7px;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.07);color:#dce6f2;font-size:10.5px;font-weight:700;cursor:pointer;">Слоты ★</button>
      </div>

      <div id="tab-gfx" style="display:flex;flex-direction:column;gap:7px;">
        <label>Яркость: <b id="gfx-b-val">${cfg.brightnessPct}%</b><input id="gfx-b" type="range" min="0" max="180" value="${cfg.brightnessPct}" style="width:100%" /></label>
        <label>Контраст: <b id="gfx-c-val">${cfg.contrastPct}%</b><input id="gfx-c" type="range" min="0" max="180" value="${cfg.contrastPct}" style="width:100%" /></label>
        <label>Насыщенность: <b id="gfx-s-val">${cfg.saturationPct}%</b><input id="gfx-s" type="range" min="0" max="160" value="${cfg.saturationPct}" style="width:100%" /></label>
        <label>Экспозиция: <b id="gfx-e-val">${cfg.exposure.toFixed(2)}</b><input id="gfx-e" type="range" min="0.4" max="2.4" step="0.05" value="${cfg.exposure}" style="width:100%" /></label>
        <label>Туман: <b id="gfx-f-val">${cfg.fogScale.toFixed(2)}x</b><input id="gfx-f" type="range" min="0" max="2" step="0.05" value="${cfg.fogScale}" style="width:100%" /></label>
        <button type="button" id="gfx-reset" style="padding:6px;border-radius:8px;border:1px solid rgba(92,225,230,0.45);background:rgba(92,225,230,0.18);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">Сбросить графику</button>
      </div>

      <div id="tab-car" style="display:none;flex-direction:column;gap:7px;">
        <label>Разгон: <b id="car-accel-val"></b><input id="car-accel" type="range" min="0.003" max="0.024" step="0.0005" style="width:100%" /></label>
        <label>Макс. скорость: <b id="car-max-val"></b><input id="car-max" type="range" min="0.5" max="2.4" step="0.05" style="width:100%" /></label>
        <label>Плавность газа: <b id="car-thr-val"></b><input id="car-thr" type="range" min="0.02" max="0.35" step="0.01" style="width:100%" /></label>
        <label>Руль: <b id="car-steer-val"></b><input id="car-steer" type="range" min="0.06" max="0.8" step="0.02" style="width:100%" /></label>
        <label>Поворот (обычн.): <b id="car-turn-val"></b><input id="car-turn" type="range" min="0.008" max="0.06" step="0.002" style="width:100%" /></label>
        <label>Поворот (ручник): <b id="car-turnhb-val"></b><input id="car-turnhb" type="range" min="0.015" max="0.09" step="0.002" style="width:100%" /></label>
        <label>Держак: <b id="car-grip-val"></b><input id="car-grip" type="range" min="0.02" max="0.35" step="0.01" style="width:100%" /></label>
        <label>Держак (ручник): <b id="car-griphb-val"></b><input id="car-griphb" type="range" min="0.01" max="0.18" step="0.004" style="width:100%" /></label>
        <label>Накат: <b id="car-drag-val"></b><input id="car-drag" type="range" min="0.95" max="0.998" step="0.002" style="width:100%" /></label>
        <label>Высота осей Y: <b id="car-wy-val"></b><input id="car-wy" type="range" min="0.25" max="0.65" step="0.01" style="width:100%" /></label>
        <button type="button" id="car-reset" style="padding:6px;border-radius:8px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.1);color:#fff;font-size:11px;cursor:pointer;">Сброс машины</button>
      </div>

      <div id="tab-mesh" style="display:none;flex-direction:column;gap:7px;">
        <div style="display:flex;gap:6px;">
          <input id="mesh-search" type="text" placeholder="Поиск (glass, light, tail...)" style="flex:1;padding:5px 8px;border-radius:7px;border:1px solid rgba(255,255,255,0.2);background:rgba(0,0,0,0.35);color:#fff;font-size:11px;" />
          <button type="button" id="mesh-refresh" style="padding:5px 8px;border-radius:7px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.1);color:#fff;font-size:11px;cursor:pointer;">↻</button>
        </div>
        <div id="mesh-list" style="max-height:150px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;border:1px solid rgba(255,255,255,0.12);border-radius:8px;padding:5px;"></div>
        <div id="mesh-editor" style="display:none;flex-direction:column;gap:6px;background:rgba(255,255,255,0.05);padding:8px;border-radius:8px;">
          <div id="mesh-selected-name" style="font-size:11px;font-weight:700;color:#ffbe55;word-break:break-all;"></div>
          <label>Opacity: <b id="m-op-val">1.00</b><input id="m-op" type="range" min="0" max="1" step="0.02" value="1" style="width:100%" /></label>
          <label style="display:flex;align-items:center;gap:6px;font-size:11px;"><input id="m-trans" type="checkbox" /> Transparent</label>
          <label style="display:flex;align-items:center;gap:6px;font-size:11px;"><input id="m-ds" type="checkbox" checked /> DoubleSide</label>
          <label style="display:flex;align-items:center;gap:6px;font-size:11px;">Цвет свечения: <input id="m-em-col" type="color" value="#ff2b2b" /></label>
          <label>Emission intensity: <b id="m-em-val">0.0</b><input id="m-em" type="range" min="0" max="5" step="0.1" value="0" style="width:100%" /></label>
          <button type="button" id="m-stock" style="padding:5px;border-radius:7px;border:1px solid rgba(255,190,85,0.45);background:rgba(255,190,85,0.16);color:#fff;font-size:11px;cursor:pointer;">Вернуть в сток</button>
        </div>
      </div>

      <div id="tab-slots" style="display:none;flex-direction:column;gap:7px;">
        <div style="display:flex;gap:6px;">
          <input id="slot-name" type="text" placeholder="Имя слота (напр. CarX Drift)" style="flex:1;padding:5px 8px;border-radius:7px;border:1px solid rgba(255,255,255,0.2);background:rgba(0,0,0,0.35);color:#fff;font-size:11px;" />
          <button type="button" id="slot-add" style="padding:5px 8px;border-radius:7px;border:1px solid rgba(92,225,230,0.5);background:rgba(92,225,230,0.22);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">+ Слот</button>
        </div>
        <div id="slots-list" style="display:flex;flex-direction:column;gap:5px;max-height:190px;overflow-y:auto;"></div>
      </div>

      <div style="border-top:1px solid rgba(255,255,255,0.12);padding-top:8px;display:flex;flex-direction:column;gap:5px;">
        <div style="display:flex;gap:6px;">
          <button type="button" id="export-txt" style="flex:1;padding:6px;border-radius:8px;border:1px solid rgba(143,240,184,0.45);background:rgba(143,240,184,0.2);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">Экспорт блоков (.txt)</button>
          <button type="button" id="copy-blocks" style="padding:6px 10px;border-radius:8px;border:1px solid rgba(92,225,230,0.45);background:rgba(92,225,230,0.18);color:#fff;font-size:11px;cursor:pointer;">Копировать</button>
        </div>
        <div id="export-status" style="font-size:10.5px;color:#b8d8f8;">Готово к экспорту блоков под скрипты</div>
      </div>
    </div>
  `;
  document.body.appendChild(wrap);

  const body = wrap.querySelector('#gfx-body');
  const toggle = wrap.querySelector('#gfx-toggle');
  toggle.addEventListener('click', () => {
    const open = body.style.display === 'flex';
    body.style.display = open ? 'none' : 'flex';
    toggle.textContent = open ? 'Открыть' : 'Скрыть';
  });

  const tabMap = {
    gfx: wrap.querySelector('#tab-gfx'),
    car: wrap.querySelector('#tab-car'),
    mesh: wrap.querySelector('#tab-mesh'),
    slots: wrap.querySelector('#tab-slots'),
  };
  const tabBtns = [...wrap.querySelectorAll('.t-tab')];
  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      Object.entries(tabMap).forEach(([k, el]) => { el.style.display = k === target ? 'flex' : 'none'; });
      tabBtns.forEach((b) => {
        const active = b === btn;
        b.style.border = active ? '1px solid rgba(92,225,230,0.5)' : '1px solid rgba(255,255,255,0.18)';
        b.style.background = active ? 'rgba(92,225,230,0.24)' : 'rgba(255,255,255,0.07)';
      });
      if (target === 'mesh') renderMeshList();
      if (target === 'slots') renderSlots();
    });
  });

  // Графика
  const gfxDefaults = { ...cfg };
  const bInp = wrap.querySelector('#gfx-b'), cInp = wrap.querySelector('#gfx-c'), sInp = wrap.querySelector('#gfx-s'), eInp = wrap.querySelector('#gfx-e'), fInp = wrap.querySelector('#gfx-f');
  const syncGfx = () => {
    cfg.brightnessPct = Number(bInp.value); cfg.contrastPct = Number(cInp.value);
    cfg.saturationPct = Number(sInp.value); cfg.exposure = Number(eInp.value); cfg.fogScale = Number(fInp.value);
    wrap.querySelector('#gfx-b-val').textContent = `${cfg.brightnessPct}%`;
    wrap.querySelector('#gfx-c-val').textContent = `${cfg.contrastPct}%`;
    wrap.querySelector('#gfx-s-val').textContent = `${cfg.saturationPct}%`;
    wrap.querySelector('#gfx-e-val').textContent = cfg.exposure.toFixed(2);
    wrap.querySelector('#gfx-f-val').textContent = `${cfg.fogScale.toFixed(2)}x`;
    applyGraphicsToScene(renderer, scene, cfg);
  };
  [bInp, cInp, sInp, eInp, fInp].forEach((i) => i.addEventListener('input', syncGfx));
  wrap.querySelector('#gfx-reset').addEventListener('click', () => {
    Object.assign(cfg, gfxDefaults);
    bInp.value = cfg.brightnessPct; cInp.value = cfg.contrastPct; sInp.value = cfg.saturationPct; eInp.value = cfg.exposure; fInp.value = cfg.fogScale;
    syncGfx();
  });
  applyGraphicsToScene(renderer, scene, cfg);

  // Машина
  let refreshCarInputs = () => {};
  if (carApi && carConfig) {
    const carDefaults = { ...carConfig };
    const bindings = [
      ['#car-accel', '#car-accel-val', 'accelForce', 4],
      ['#car-max', '#car-max-val', 'maxSpeedNormal', 2],
      ['#car-thr', '#car-thr-val', 'throttleSmoothing', 2],
      ['#car-steer', '#car-steer-val', 'steerSmoothing', 2],
      ['#car-turn', '#car-turn-val', 'turnRateNormal', 3],
      ['#car-turnhb', '#car-turnhb-val', 'turnRateHandbrake', 3],
      ['#car-grip', '#car-grip-val', 'gripNormal', 2],
      ['#car-griphb', '#car-griphb-val', 'gripHandbrake', 3],
      ['#car-drag', '#car-drag-val', 'dragNormal', 3],
      ['#car-wy', '#car-wy-val', 'wheelHeightY', 2],
    ];
    refreshCarInputs = () => {
      bindings.forEach(([si, sv, k, d]) => {
        wrap.querySelector(si).value = carConfig[k];
        wrap.querySelector(sv).textContent = Number(carConfig[k]).toFixed(d);
      });
    };
    refreshCarInputs();
    bindings.forEach(([si, sv, k, d]) => {
      const inp = wrap.querySelector(si);
      inp.addEventListener('input', () => {
        const num = Number(inp.value);
        wrap.querySelector(sv).textContent = num.toFixed(d);
        const patch = { [k]: num };
        if (k === 'maxSpeedNormal') patch.maxSpeedHandbrake = num;
        carApi.applyConfig(patch);
      });
    });
    wrap.querySelector('#car-reset').addEventListener('click', () => { carApi.applyConfig(carDefaults); refreshCarInputs(); });
  }

  // Меши
  let selectedMeshKey = null;
  const meshSearch = wrap.querySelector('#mesh-search');
  const meshListEl = wrap.querySelector('#mesh-list');
  const meshEditor = wrap.querySelector('#mesh-editor');
  const mOp = wrap.querySelector('#m-op'), mTrans = wrap.querySelector('#m-trans'), mDs = wrap.querySelector('#m-ds'), mEmCol = wrap.querySelector('#m-em-col'), mEm = wrap.querySelector('#m-em');

  function syncMeshEditor() {
    if (!selectedMeshKey || !carApi) return;
    const ov = {
      opacity: Number(mOp.value),
      transparent: !!mTrans.checked,
      doubleSide: !!mDs.checked,
      emissiveHex: mEmCol.value,
      emissiveIntensity: Number(mEm.value),
    };
    wrap.querySelector('#m-op-val').textContent = ov.opacity.toFixed(2);
    wrap.querySelector('#m-em-val').textContent = ov.emissiveIntensity.toFixed(1);
    const current = carApi.getMeshOverrides();
    current[selectedMeshKey] = ov;
    carApi.applyMeshOverrides(current);
  }

  function renderMeshList() {
    if (!carApi?.getMeshList) return;
    const q = meshSearch.value.trim().toLowerCase();
    const items = carApi.getMeshList().filter((it) => !q || it.name.toLowerCase().includes(q) || it.materialName.toLowerCase().includes(q));
    meshListEl.innerHTML = items.length ? '' : '<div style="opacity:0.6;font-size:11px;">Меши не найдены (дождись загрузки .glb)</div>';
    items.forEach((it) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = `text-align:left;padding:5px 7px;border-radius:6px;border:1px solid ${it.key === selectedMeshKey ? '#5ce1e6' : 'rgba(255,255,255,0.12)'};background:${it.override ? 'rgba(255,190,85,0.16)' : 'rgba(255,255,255,0.05)'};color:#fff;font-size:10.5px;cursor:pointer;`;
      btn.textContent = `${it.override ? '★ ' : ''}${it.name} (${it.materialName})`;
      btn.addEventListener('click', () => {
        selectedMeshKey = it.key;
        meshEditor.style.display = 'flex';
        wrap.querySelector('#mesh-selected-name').textContent = `${it.name} • ${it.materialName}`;
        const ov = it.override || { opacity: 1, transparent: false, doubleSide: true, emissiveHex: '#ff2b2b', emissiveIntensity: 0 };
        mOp.value = ov.opacity ?? 1;
        mTrans.checked = !!ov.transparent;
        mDs.checked = ov.doubleSide ?? true;
        mEmCol.value = ov.emissiveHex || '#ff2b2b';
        mEm.value = ov.emissiveIntensity ?? 0;
        wrap.querySelector('#m-op-val').textContent = Number(mOp.value).toFixed(2);
        wrap.querySelector('#m-em-val').textContent = Number(mEm.value).toFixed(1);
        renderMeshList();
      });
      meshListEl.appendChild(btn);
    });
  }

  meshSearch.addEventListener('input', renderMeshList);
  wrap.querySelector('#mesh-refresh').addEventListener('click', renderMeshList);
  [mOp, mTrans, mDs, mEmCol, mEm].forEach((el) => el.addEventListener('input', syncMeshEditor));
  wrap.querySelector('#m-stock').addEventListener('click', () => {
    if (!selectedMeshKey || !carApi) return;
    carApi.resetMeshToStock(selectedMeshKey);
    mOp.value = 1; mTrans.checked = false; mDs.checked = true; mEm.value = 0;
    wrap.querySelector('#m-op-val').textContent = '1.00';
    wrap.querySelector('#m-em-val').textContent = '0.0';
    renderMeshList();
  });

  // Слоты ★
  const slotsListEl = wrap.querySelector('#slots-list');
  function renderSlots() {
    slotsListEl.innerHTML = '';
    store.slots.forEach((slot) => {
      const row = document.createElement('div');
      row.style.cssText = `display:flex;align-items:center;gap:5px;padding:6px;border-radius:8px;border:1px solid ${slot.id === store.activeId ? '#5ce1e6' : 'rgba(255,255,255,0.14)'};background:rgba(255,255,255,0.05);`;
      row.innerHTML = `
        <button type="button" class="s-star" style="background:none;border:none;color:${slot.starred ? '#ffbe55' : '#7f93a8'};font-size:14px;cursor:pointer;">★</button>
        <span style="flex:1;font-size:11px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${slot.name}</span>
        <button type="button" class="s-save" style="padding:3px 6px;border-radius:6px;border:1px solid rgba(143,240,184,0.4);background:rgba(143,240,184,0.18);color:#fff;font-size:10px;cursor:pointer;">Сохр</button>
        <button type="button" class="s-load" style="padding:3px 6px;border-radius:6px;border:1px solid rgba(92,225,230,0.4);background:rgba(92,225,230,0.18);color:#fff;font-size:10px;cursor:pointer;">Загр</button>
      `;
      row.querySelector('.s-star').addEventListener('click', () => { slot.starred = !slot.starred; savePresetsStore(store); renderSlots(); });
      row.querySelector('.s-save').addEventListener('click', () => {
        const snap = captureSnapshot(cfg, carConfig, carApi?.getMeshOverrides?.() || {});
        Object.assign(slot, snap);
        store.activeId = slot.id;
        savePresetsStore(store);
        renderSlots();
      });
      row.querySelector('.s-load').addEventListener('click', () => {
        store.activeId = slot.id;
        savePresetsStore(store);
        applyPresetToGame(slot, { renderer, scene, graphicsCfg: cfg, applyGraphics: applyGraphicsToScene, carApi });
        bInp.value = cfg.brightnessPct; cInp.value = cfg.contrastPct; sInp.value = cfg.saturationPct; eInp.value = cfg.exposure; fInp.value = cfg.fogScale;
        syncGfx(); refreshCarInputs(); renderMeshList(); renderSlots();
      });
      slotsListEl.appendChild(row);
    });
  }

  wrap.querySelector('#slot-add').addEventListener('click', () => {
    const inp = wrap.querySelector('#slot-name');
    const name = inp.value.trim() || `Preset ${store.slots.length + 1}`;
    const snap = captureSnapshot(cfg, carConfig, carApi?.getMeshOverrides?.() || {});
    const id = `slot-${Date.now()}`;
    store.slots.push({ id, name, starred: true, ...snap });
    store.activeId = id;
    inp.value = '';
    savePresetsStore(store);
    renderSlots();
  });

  // Экспорт блоков с инструкциями
  const exportStatus = wrap.querySelector('#export-status');
  wrap.querySelector('#export-txt').addEventListener('click', () => {
    const txt = buildScriptsExportText(cfg, carConfig || {}, carApi?.getMeshOverrides?.() || {});
    downloadTextFile('nordic-script-blocks.txt', txt);
    exportStatus.textContent = 'Скачан nordic-script-blocks.txt';
  });
  wrap.querySelector('#copy-blocks').addEventListener('click', async (ev) => {
    const txt = buildScriptsExportText(cfg, carConfig || {}, carApi?.getMeshOverrides?.() || {});
    try {
      await navigator.clipboard.writeText(txt);
      ev.currentTarget.textContent = 'Ок!';
      exportStatus.textContent = 'Блоки скопированы в буфер';
    } catch {
      exportStatus.textContent = 'См. консоль';
      console.log(txt);
    }
  });

  const activeSlot = store.slots.find((s) => s.id === store.activeId);
  if (activeSlot && (activeSlot.graphics || activeSlot.car || activeSlot.meshOverrides)) {
    applyPresetToGame(activeSlot, { renderer, scene, graphicsCfg: cfg, applyGraphics: applyGraphicsToScene, carApi });
    bInp.value = cfg.brightnessPct; cInp.value = cfg.contrastPct; sInp.value = cfg.saturationPct; eInp.value = cfg.exposure; fInp.value = cfg.fogScale;
    syncGfx(); refreshCarInputs();
  }

  return { destroy() { wrap.remove(); } };
}