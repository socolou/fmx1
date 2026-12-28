import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const CAR_CONFIG = {
  bodyModelPath: './models/cars/m3_touring.glb',
  autoFitModel: true,
  targetLengthMeters: 5.35,
  forceDoubleSide: true,
  forceOpaque: true,

  modelScale: 1.0,
  modelOffsetX: 0.0,
  modelOffsetY: 0.0,
  modelOffsetZ: 0.0,
  modelRotationY: 0.0,

  wheelRadius: 0.36,
  wheelWidth: 0.28,
  wheelTrackX: 0.94,
  wheelHeightY: 0.43,
  wheelFrontZ: 1.68,
  wheelRearZ: -1.48,
  wheelColor: 0x0b0d10,

  throttleSmoothing: 0.05,
  accelForce: 0.0085,
  reverseForce: 0.016,
  launchBoost: 1.0,
  maxSpeedNormal: 1.15,
  maxSpeedHandbrake: 1.15,
  speedometerScale: 115,

  steerSmoothing: 0.34,
  wheelMaxSteerAngle: 0.35,
  wheelSpinMultiplier: 0.52,
  turnRateNormal: 0.024,
  turnRateHandbrake: 0.04,
  turnSpeedThreshold: 0.55,
  gripNormal: 0.1,
  gripHandbrake: 0.042,
  dragNormal: 0.99,
  dragHandbrake: 0.976,

  headlightIntensity: 36,
  headlightDistance: 65,
  driftMinSideVel: 0.12,
  driftMinSpeed: 0.28,
  driftScoreMultiplier: 12,
  smokeOpacity: 0.34,
};

export const DEFAULT_MESH_OVERRIDES = {
  "Window_Geo_lodA_RED_GLASS_0__undefined": {
    "opacity": 0.68,
    "transparent": false,
    "doubleSide": true,
    "emissiveHex": "#ff2b2b",
    "emissiveIntensity": 0.1
  },
  "Light_Geo_lodA_BMW_M3TouringRewardRecycled_2022LightA_Material_0__undefined": {
    "opacity": 1,
    "transparent": false,
    "doubleSide": true,
    "emissiveHex": "#ff2b2b",
    "emissiveIntensity": 2.6
  },
  "Base_Geo_lodA_BMW_M3TouringRewardRecycled_2022Base_Material_0__undefined": {
    "opacity": 0.96,
    "transparent": false,
    "doubleSide": true,
    "emissiveHex": "#ff2b2b",
    "emissiveIntensity": 0
  },
  "bodyPaint_Geo_lodABody_lodA_BMW_M3TouringRewardRecycled_2022Paint_Material_0__undefined": {
    "opacity": 1,
    "transparent": false,
    "doubleSide": true,
    "emissiveHex": "#ff2b2b",
    "emissiveIntensity": 0
  },
  "Carbon1_Geo_lodA_BMW_M3TouringRewardRecycled_2022Carbon1_Material_0__undefined": {
    "opacity": 1,
    "transparent": false,
    "doubleSide": true,
    "emissiveHex": "#ff2b2b",
    "emissiveIntensity": 0
  },
  "polySurface10_BMW_M3TouringReward_2022_Wheel1A_3D_3DWheel1A_Material_0__undefined": {
    "opacity": 1,
    "transparent": false,
    "doubleSide": true,
    "emissiveHex": "#ff2b2b",
    "emissiveIntensity": 0
  },
  "polySurface1127_BMW_M3TouringReward_2022_CallipersCalliperB_Zone_Material_0__undefined": {
    "opacity": 1,
    "transparent": false,
    "doubleSide": true,
    "emissiveHex": "#ff2b2b",
    "emissiveIntensity": 0
  },
  "polySurface1128_BMW_M3TouringReward_2022_CallipersCalliperB_Zone_Material_0__undefined": {
    "opacity": 1,
    "transparent": false,
    "doubleSide": true,
    "emissiveHex": "#ff2b2b",
    "emissiveIntensity": 0
  },
  "Window_Geo_lodA_BMW_M3TouringRewardRecycled_2022Window_Material_0__undefined": {
    "opacity": 0.42,
    "transparent": true,
    "doubleSide": true,
    "emissiveHex": "#000000",
    "emissiveIntensity": 0
  },
  "WindowInside_Geo_lodA_BMW_M3TouringRewardRecycled_2022Window_Material_0__undefined": {
    "opacity": 0,
    "transparent": false,
    "doubleSide": true,
    "emissiveHex": "#ff2b2b",
    "emissiveIntensity": 0
  }
};

function loadGLBWithProgress(path, label, log) {
  const loader = new GLTFLoader();
  let lastPct = -1;
  return new Promise((resolve, reject) => {
    loader.load(
      path,
      (gltf) => resolve(gltf.scene),
      (xhr) => {
        if (!log || !xhr.total) return;
        const pct = Math.floor((xhr.loaded / xhr.total) * 100);
        if (pct >= lastPct + 25) {
          lastPct = pct;
          log(`Загрузка ${label}: ${pct}%`, 'info');
        }
      },
      (err) => reject(err)
    );
  });
}

function normalizeMeshKey(name, idx) {
  const cleanName = name || `Mesh_${idx}`;
  return `${cleanName}__${idx}`;
}

export function createDriftCar(scene, THREE, trackCurve, log = null) {
  const car = new THREE.Group();

  const bodyHolder = new THREE.Group();
  bodyHolder.position.set(CAR_CONFIG.modelOffsetX, CAR_CONFIG.modelOffsetY, CAR_CONFIG.modelOffsetZ);
  bodyHolder.rotation.y = CAR_CONFIG.modelRotationY;
  bodyHolder.scale.setScalar(CAR_CONFIG.modelScale);
  car.add(bodyHolder);

  const fallbackMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, metalness: 0.6, roughness: 0.25 });
  const fallback = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.05, 4.5), fallbackMat);
  fallback.position.y = 0.85;
  bodyHolder.add(fallback);

  const meshRegistry = new Map();
  const meshNameIndex = new Map();
  let pendingMeshOverrides = { ...DEFAULT_MESH_OVERRIDES };

  function findOverrideForEntry(key, name, overrides) {
    if (overrides[key]) return overrides[key];
    const legacyKey = `${name}__undefined`;
    if (overrides[legacyKey]) return overrides[legacyKey];
    const byName = meshNameIndex.get(name);
    if (byName && overrides[byName]) return overrides[byName];
    return null;
  }

  function applySingleMeshOverride(key, ov, THREEref = THREE) {
    const entry = meshRegistry.get(key);
    if (!entry) return;
    const { mesh, stock } = entry;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

    mats.forEach((m, idx) => {
      if (!m) return;
      const base = stock[idx];
      if (!ov) {
        if (base) {
          m.transparent = base.transparent;
          m.opacity = base.opacity;
          m.side = base.side;
          if (m.emissive && base.emissiveHex !== undefined) m.emissive.setHex(base.emissiveHex);
          if ('emissiveIntensity' in m && base.emissiveIntensity !== undefined) {
            m.emissiveIntensity = base.emissiveIntensity;
          }
          m.needsUpdate = true;
        }
        return;
      }

      if (typeof ov.opacity === 'number') {
        m.opacity = ov.opacity;
        m.transparent = ov.transparent ?? ov.opacity < 0.999;
      }
      if (typeof ov.transparent === 'boolean') m.transparent = ov.transparent;
      if (typeof ov.doubleSide === 'boolean') {
        m.side = ov.doubleSide ? THREEref.DoubleSide : THREEref.FrontSide;
      }
      if (ov.emissiveHex && m.emissive) {
        m.emissive.setHex(Number(String(ov.emissiveHex).replace('#', '0x')));
      }
      if (typeof ov.emissiveIntensity === 'number' && 'emissiveIntensity' in m) {
        m.emissiveIntensity = ov.emissiveIntensity;
      }
      m.needsUpdate = true;
    });
  }

  function applyMeshOverrides(overrides = {}) {
    pendingMeshOverrides = { ...(overrides || {}) };
    for (const [key, entry] of meshRegistry.entries()) {
      const ov = findOverrideForEntry(key, entry.name, pendingMeshOverrides);
      applySingleMeshOverride(key, ov);
    }
  }

  function resetMeshToStock(key) {
    const entry = meshRegistry.get(key);
    delete pendingMeshOverrides[key];
    if (entry) delete pendingMeshOverrides[`${entry.name}__undefined`];
    applySingleMeshOverride(key, null);
  }

  function getMeshList() {
    return [...meshRegistry.entries()]
      .map(([key, item]) => ({
        key,
        name: item.name,
        materialName: item.materialName,
        override: findOverrideForEntry(key, item.name, pendingMeshOverrides),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
  }

  if (log) log(`Запрашиваем кузов: ${CAR_CONFIG.bodyModelPath}`, 'info');
  const ready = loadGLBWithProgress(CAR_CONFIG.bodyModelPath, 'm3_touring.glb', log)
    .then((glbBody) => {
      bodyHolder.remove(fallback);
      let tris = 0, meshCount = 0;

      glbBody.traverse((obj, idx) => {
        if (obj.isMesh) {
          meshCount++;
          obj.castShadow = false;
          obj.receiveShadow = true;
          const g = obj.geometry;
          if (g?.attributes?.position) tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3;

          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          const stock = mats.map((m) =>
            m
              ? {
                  transparent: !!m.transparent,
                  opacity: typeof m.opacity === 'number' ? m.opacity : 1,
                  side: m.side,
                  emissiveHex: m.emissive ? m.emissive.getHex() : 0x000000,
                  emissiveIntensity: 'emissiveIntensity' in m ? m.emissiveIntensity : 0,
                }
              : null
          );

          mats.forEach((m) => {
            if (!m) return;
            if (CAR_CONFIG.forceDoubleSide) m.side = THREE.DoubleSide;
            if (CAR_CONFIG.forceOpaque) { m.transparent = false; m.opacity = 1; }
            m.needsUpdate = true;
          });

          const cleanName = obj.name || `Mesh_${idx}`;
          const matName = mats[0]?.name || 'default';
          const key = normalizeMeshKey(cleanName, idx);
          meshRegistry.set(key, { mesh: obj, name: cleanName, materialName: matName, stock });
          if (!meshNameIndex.has(cleanName)) meshNameIndex.set(cleanName, key);
        }
      });

      const box = new THREE.Box3().setFromObject(glbBody);
      const size = new THREE.Vector3(), center = new THREE.Vector3();
      box.getSize(size); box.getCenter(center);

      if (CAR_CONFIG.autoFitModel && size.lengthSq() > 0.0001) {
        const fitScale = CAR_CONFIG.targetLengthMeters / Math.max(size.x, size.y, size.z);
        glbBody.scale.multiplyScalar(fitScale);
        glbBody.position.set(-center.x * fitScale, -box.min.y * fitScale + 0.08, -center.z * fitScale);
        if (log) log(`AutoFit: ${size.x.toFixed(1)}×${size.y.toFixed(1)}×${size.z.toFixed(1)}, scale=${fitScale.toFixed(3)}`, 'info');
      }

      bodyHolder.add(glbBody);
      applyMeshOverrides(pendingMeshOverrides);
      if (log) log(`Кузов загружен: meshes=${meshCount}, ~${Math.round(tris).toLocaleString('ru-RU')} tris`, 'ok');
      return true;
    })
    .catch((err) => {
      if (log) log(`Не удалось загрузить кузов: ${err?.message || 'ошибка пути/CORS'}`, 'warn');
      return false;
    });

  const frontPivots = [], spinWheels = [], wheelNodes = [];
  const wGeo = new THREE.CylinderGeometry(CAR_CONFIG.wheelRadius, CAR_CONFIG.wheelRadius, CAR_CONFIG.wheelWidth, 16);
  wGeo.rotateZ(Math.PI / 2);
  const wMat = new THREE.MeshStandardMaterial({ color: CAR_CONFIG.wheelColor, roughness: 0.92, metalness: 0.05 });

  const wheelDefs = [
    { side: -1, y: CAR_CONFIG.wheelHeightY, z: CAR_CONFIG.wheelFrontZ, isFront: true },
    { side: 1,  y: CAR_CONFIG.wheelHeightY, z: CAR_CONFIG.wheelFrontZ, isFront: true },
    { side: -1, y: CAR_CONFIG.wheelHeightY, z: CAR_CONFIG.wheelRearZ,  isFront: false },
    { side: 1,  y: CAR_CONFIG.wheelHeightY, z: CAR_CONFIG.wheelRearZ,  isFront: false },
  ];

  wheelDefs.forEach((def) => {
    const pivot = new THREE.Group();
    pivot.position.set(def.side * CAR_CONFIG.wheelTrackX, def.y, def.z);
    const mesh = new THREE.Mesh(wGeo, wMat);
    pivot.add(mesh); car.add(pivot);
    spinWheels.push(mesh); wheelNodes.push({ pivot, def });
    if (def.isFront) frontPivots.push(pivot);
  });

  function syncWheelLayout() {
    wheelNodes.forEach(({ pivot, def }) => {
      pivot.position.set(
        def.side * CAR_CONFIG.wheelTrackX,
        CAR_CONFIG.wheelHeightY,
        def.isFront ? CAR_CONFIG.wheelFrontZ : CAR_CONFIG.wheelRearZ
      );
    });
  }

  const headLights = [];
  [-0.68, 0.68].forEach((x) => {
    const spot = new THREE.SpotLight(0xeef6ff, CAR_CONFIG.headlightIntensity, CAR_CONFIG.headlightDistance, Math.PI / 6, 0.45, 1.3);
    spot.position.set(x, 0.8, 2.3); spot.target.position.set(x, 0.2, 20);
    car.add(spot, spot.target); headLights.push(spot);
  });

  const tailMat = new THREE.MeshBasicMaterial({ color: 0xcc1111 });
  [-0.72, 0.72].forEach((x) => {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), tailMat);
    tail.position.set(x, 0.78, -2.22); car.add(tail);
  });

  const startPt = trackCurve.getPointAt(0);
  const startTan = trackCurve.getTangentAt(0);
  const startYaw = Math.atan2(startTan.x, startTan.z);

  const state = {
    velX: 0, velZ: 0, yaw: startYaw, steerAngle: 0, throttle: 0,
    lightsOn: true, driftScore: 0, currentCombo: 0, smokePool: [],
  };

  function reset() {
    car.position.set(startPt.x, 0, startPt.z);
    state.yaw = startYaw; state.velX = 0; state.velZ = 0;
    state.steerAngle = 0; state.throttle = 0; state.currentCombo = 0;
    car.rotation.y = startYaw;
  }
  reset();
  scene.add(car);

  const smokeGeo = new THREE.SphereGeometry(0.28, 6, 6);
  function spawnSmoke(x, z, intensity) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xdbe7f2, transparent: true, opacity: CAR_CONFIG.smokeOpacity * intensity });
    const m = new THREE.Mesh(smokeGeo, mat);
    m.position.set(x, 0.24, z); scene.add(m);
    state.smokePool.push({ m, life: 1, grow: 0.03 + Math.random() * 0.02 });
  }

  function toggleLights() {
    state.lightsOn = !state.lightsOn;
    headLights.forEach((l) => (l.intensity = state.lightsOn ? CAR_CONFIG.headlightIntensity : 0));
  }

  function applyConfig(patch = {}) {
    Object.assign(CAR_CONFIG, patch);
    syncWheelLayout();
    headLights.forEach((l) => {
      l.intensity = state.lightsOn ? CAR_CONFIG.headlightIntensity : 0;
      l.distance = CAR_CONFIG.headlightDistance;
    });
  }

  function update(input) {
    const targetThrottle = (input.forward ? 1 : 0) - (input.backward ? 0.85 : 0);
    state.throttle += (targetThrottle - state.throttle) * CAR_CONFIG.throttleSmoothing;

    const curSpeed = Math.hypot(state.velX, state.velZ);
    const accel = state.throttle > 0
      ? state.throttle * CAR_CONFIG.accelForce * (curSpeed < 0.25 ? CAR_CONFIG.launchBoost : 1)
      : state.throttle * CAR_CONFIG.reverseForce;

    const targetSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const handbrake = input.brake;
    const steerRate = targetSteer === 0 ? Math.min(1, CAR_CONFIG.steerSmoothing * 1.45) : CAR_CONFIG.steerSmoothing;
    state.steerAngle += (targetSteer - state.steerAngle) * steerRate;

    const fwdX = Math.sin(state.yaw), fwdZ = Math.cos(state.yaw);
    state.velX += fwdX * accel; state.velZ += fwdZ * accel;

    const nextSpeed = Math.hypot(state.velX, state.velZ);
    const maxSpeed = handbrake ? CAR_CONFIG.maxSpeedHandbrake : CAR_CONFIG.maxSpeedNormal;
    if (nextSpeed > maxSpeed) { const k = maxSpeed / nextSpeed; state.velX *= k; state.velZ *= k; }

    const dirSign = state.velX * fwdX + state.velZ * fwdZ >= 0 ? 1 : -1;
    if (nextSpeed > 0.03) {
      const speedFactor = Math.min(nextSpeed / CAR_CONFIG.turnSpeedThreshold, 1);
      const baseTurn = handbrake ? CAR_CONFIG.turnRateHandbrake : CAR_CONFIG.turnRateNormal;
      state.yaw += state.steerAngle * baseTurn * speedFactor * dirSign;
    }

    const grip = handbrake ? CAR_CONFIG.gripHandbrake : CAR_CONFIG.gripNormal;
    const newFwdX = Math.sin(state.yaw), newFwdZ = Math.cos(state.yaw);
    const dotFwd = state.velX * newFwdX + state.velZ * newFwdZ;
    state.velX += (newFwdX * dotFwd - state.velX) * grip;
    state.velZ += (newFwdZ * dotFwd - state.velZ) * grip;

    const drag = handbrake ? CAR_CONFIG.dragHandbrake : CAR_CONFIG.dragNormal;
    state.velX *= drag;
    state.velZ *= drag;

    car.position.x += state.velX;
    car.position.z += state.velZ;
    car.rotation.y = state.yaw;

    frontPivots.forEach((p) => {
      p.rotation.y = state.steerAngle * CAR_CONFIG.wheelMaxSteerAngle;
    });

    const spinDelta = nextSpeed * dirSign * CAR_CONFIG.wheelSpinMultiplier;
    spinWheels.forEach((w) => {
      w.rotation.x += spinDelta;
    });

    const rightX = Math.cos(state.yaw), rightZ = -Math.sin(state.yaw);
    const sideVel = Math.abs(state.velX * rightX + state.velZ * rightZ);
    const isDrifting = nextSpeed > CAR_CONFIG.driftMinSpeed && sideVel > CAR_CONFIG.driftMinSideVel;

    if (isDrifting) {
      state.currentCombo += sideVel * CAR_CONFIG.driftScoreMultiplier;
      state.driftScore += sideVel * CAR_CONFIG.driftScoreMultiplier * 0.25;
      if (Math.random() < 0.65) {
        const rearX = car.position.x - newFwdX * 1.48;
        const rearZ = car.position.z - newFwdZ * 1.48;
        spawnSmoke(rearX + rightX * 0.85, rearZ + rightZ * 0.85, Math.min(1.2, sideVel * 2));
        spawnSmoke(rearX - rightX * 0.85, rearZ - rightZ * 0.85, Math.min(1.2, sideVel * 2));
      }
    } else {
      state.currentCombo = 0;
    }

    for (let i = state.smokePool.length - 1; i >= 0; i--) {
      const s = state.smokePool[i];
      s.life -= 0.025;
      s.m.scale.addScalar(s.grow);
      s.m.position.y += 0.015;
      if (s.material?.opacity !== undefined) s.material.opacity = Math.max(0, s.life * CAR_CONFIG.smokeOpacity);
      if (s.m.material) s.m.material.opacity = Math.max(0, s.life * CAR_CONFIG.smokeOpacity);
      if (s.life <= 0) {
        scene.remove(s.m);
        s.m.material?.dispose();
        state.smokePool.splice(i, 1);
      }
    }

    return {
      speedKmh: Math.round(nextSpeed * CAR_CONFIG.speedometerScale),
      driftScore: Math.round(state.driftScore),
      currentCombo: Math.round(state.currentCombo),
      isDrifting,
    };
  }

  return {
    car,
    ready,
    state,
    reset,
    update,
    toggleLights,
    applyConfig,
    applyMeshOverrides,
    resetMeshToStock,
    getMeshList,
  };
}
