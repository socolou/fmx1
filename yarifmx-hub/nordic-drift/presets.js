const STORAGE_KEY = 'yarifmx_nordic_presets_v2';

const DEFAULT_STORE = {
  activeId: 'slot-1',
  slots: [
    {
      id: 'slot-1',
      name: 'CarX Base',
      starred: true,
      graphics: null,
      car: null,
      meshOverrides: {},
    },
  ],
};

function clonePlain(obj) {
  return obj ? JSON.parse(JSON.stringify(obj)) : null;
}

export function loadPresetsStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return clonePlain(DEFAULT_STORE);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.slots) || parsed.slots.length === 0) {
      return clonePlain(DEFAULT_STORE);
    }
    return parsed;
  } catch {
    return clonePlain(DEFAULT_STORE);
  }
}

export function savePresetsStore(store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {}
}

export function captureSnapshot(graphicsCfg, carCfg, meshOverrides = {}) {
  return {
    graphics: {
      brightnessPct: graphicsCfg.brightnessPct,
      contrastPct: graphicsCfg.contrastPct,
      saturationPct: graphicsCfg.saturationPct,
      exposure: graphicsCfg.exposure,
      fogScale: graphicsCfg.fogScale,
    },
    car: carCfg
      ? {
          accelForce: carCfg.accelForce,
          maxSpeedNormal: carCfg.maxSpeedNormal,
          maxSpeedHandbrake: carCfg.maxSpeedHandbrake,
          throttleSmoothing: carCfg.throttleSmoothing,
          steerSmoothing: carCfg.steerSmoothing,
          turnRateNormal: carCfg.turnRateNormal,
          turnRateHandbrake: carCfg.turnRateHandbrake,
          gripNormal: carCfg.gripNormal,
          gripHandbrake: carCfg.gripHandbrake,
          dragNormal: carCfg.dragNormal,
          wheelHeightY: carCfg.wheelHeightY,
          wheelTrackX: carCfg.wheelTrackX,
          wheelFrontZ: carCfg.wheelFrontZ,
          wheelRearZ: carCfg.wheelRearZ,
          modelScale: carCfg.modelScale,
          modelOffsetX: carCfg.modelOffsetX,
          modelOffsetY: carCfg.modelOffsetY,
          modelOffsetZ: carCfg.modelOffsetZ,
          modelRotationY: carCfg.modelRotationY,
          forceDoubleSide: carCfg.forceDoubleSide,
          forceOpaque: carCfg.forceOpaque,
        }
      : null,
    meshOverrides: clonePlain(meshOverrides || {}),
  };
}

export function applyPresetToGame(preset, { renderer, scene, graphicsCfg, applyGraphics, carApi }) {
  if (!preset) return;
  if (preset.graphics && graphicsCfg) {
    Object.assign(graphicsCfg, clonePlain(preset.graphics));
    if (applyGraphics) applyGraphics(renderer, scene, graphicsCfg);
  }
  if (preset.car && carApi) {
    carApi.applyConfig(clonePlain(preset.car));
  }
  if (preset.meshOverrides && carApi?.applyMeshOverrides) {
    carApi.applyMeshOverrides(preset.meshOverrides);
  }
}

export function buildScriptsExportText(graphicsCfg, carCfg, meshOverrides = {}) {
  const carPatch = JSON.stringify(
    {
      accelForce: carCfg.accelForce,
      maxSpeedNormal: carCfg.maxSpeedNormal,
      maxSpeedHandbrake: carCfg.maxSpeedHandbrake,
      throttleSmoothing: carCfg.throttleSmoothing,
      steerSmoothing: carCfg.steerSmoothing,
      turnRateNormal: carCfg.turnRateNormal,
      turnRateHandbrake: carCfg.turnRateHandbrake,
      gripNormal: carCfg.gripNormal,
      gripHandbrake: carCfg.gripHandbrake,
      dragNormal: carCfg.dragNormal,
      wheelHeightY: carCfg.wheelHeightY,
      wheelTrackX: carCfg.wheelTrackX,
      wheelFrontZ: carCfg.wheelFrontZ,
      wheelRearZ: carCfg.wheelRearZ,
    },
    null,
    2
  );

  const gfxPatch = JSON.stringify(graphicsCfg, null, 2);
  const meshPatch = JSON.stringify(meshOverrides, null, 2);

  return [
    '/* =========================================================================',
    '   NORDIC DRIFT — ГОТОВЫЕ БЛОКИ ДЛЯ ВСТАВКИ В СКРИПТЫ',
    '   ========================================================================= */',
    '',
    '// 1) ВСТАВЬ В cars.js (внутри CAR_CONFIG через Object.assign или вручную):',
    `Object.assign(CAR_CONFIG, ${carPatch});`,
    '',
    '// 2) ВСТАВЬ В graphics.js (базовый GRAPHICS_CONFIG):',
    `export const GRAPHICS_CONFIG = ${gfxPatch};`,
    '',
    '// 3) ВСТАВЬ В presets.js (дефолтные meshOverrides для слота / автоприменения):',
    `export const EXPORTED_MESH_OVERRIDES = ${meshPatch};`,
    '',
    '// 4) world.js — в этой сессии менять не обязательно (держит шоссе и деревья).',
    '',
  ].join('\n');
}