import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// =========================================================================
// КРУТИЛКИ МИРА, ДЛИННОГО ШОССЕ, АСФАЛЬТА И ДЕРЕВЬЕВ (WORLD_CONFIG)
// =========================================================================
export const WORLD_CONFIG = {
  // Цвет неба и экспоненциального тумана.
  skyColor: 0x162232,
  fogColor: 0x1a283a,
  fogDensity: 0.0085,

  // Ширина полотна дороги в метрах (реалистичное 2-полосное шоссе с обочинами).
  roadWidth: 12.6,
  // Повтор текстуры асфальта вдоль трассы.
  roadTextureRepeatY: 165,
  // Шероховатость и металличность асфальта.
  roadRoughness: 0.78,
  roadMetalness: 0.06,

  // Геометрия длинной дороги с плавными естественными поворотами (без шпилек).
  highwayLength: 1450,         // общая длина трассы по Z
  gentleArcAmplitude: 135,     // мягкий боковой размах по X
  secondarySweep: 38,          // лёгкие долгие дуги для подруливания
  highwayWaves: 3.2,           // число плавных волн на всю длину
  maxTurnAngleDeg: 42,         // ограничение резкости изломов (держим ниже 45 градусов)
  curveControlPoints: 140,     // плотность опорных точек кривой
  trackSamples: 960,           // сегментов сетки дороги
  reflectorEveryN: 14,         // шаг столбиков-отражателей вдоль обочины

  // GLB-модели деревьев и защита от попадания на дорогу.
  useGLBTrees: true,
  treeModels: ['./models/trees/tree_1.glb'],
  corridorTreeCount: 560,
  corridorOffsetMin: 12.5,
  corridorOffsetMax: 48.0,
  minTreeClearance: 11.5,
  pineScaleMin: 0.72,
  pineScaleRange: 0.85,

  // Фейковый лесной горизонт вокруг игрока.
  backdropEnabled: true,
  backdropRadius: 230,
  backdropHeight: 56,
  backdropOpacity: 0.88,

  // Снегопад.
  snowCount: 700,
  snowSize: 0.16,
  snowOpacity: 0.65,
};

function loadGLB(path) {
  const loader = new GLTFLoader();
  return new Promise((resolve, reject) => loader.load(path, (gltf) => resolve(gltf.scene), undefined, reject));
}

function makeRoadTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Светлая снежно-грязная обочина по краям полотна.
  ctx.fillStyle = '#aebfd0';
  ctx.fillRect(0, 0, 512, 512);

  const roadX = 68;
  const roadW = 376;

  // Базовый тёмно-серый асфальт.
  ctx.fillStyle = '#262c34';
  ctx.fillRect(roadX, 0, roadW, 512);

  // Лёгкая продольная колейность (места, где чаще проходят колёса).
  const laneGrad = ctx.createLinearGradient(roadX, 0, roadX + roadW, 0);
  laneGrad.addColorStop(0.0, 'rgba(15, 19, 24, 0.35)');
  laneGrad.addColorStop(0.24, 'rgba(10, 12, 16, 0.45)');
  laneGrad.addColorStop(0.5, 'rgba(38, 44, 52, 0.15)');
  laneGrad.addColorStop(0.76, 'rgba(10, 12, 16, 0.45)');
  laneGrad.addColorStop(1.0, 'rgba(15, 19, 24, 0.35)');
  ctx.fillStyle = laneGrad;
  ctx.fillRect(roadX, 0, roadW, 512);

  // Зернистость покрытия.
  for (let i = 0; i < 8500; i++) {
    const x = roadX + Math.random() * roadW;
    const y = Math.random() * 512;
    const v = 30 + Math.floor(Math.random() * 32);
    ctx.fillStyle = `rgba(${v},${v + 3},${v + 7},0.55)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Тонкие продольные потёртости битума/резины.
  for (let i = 0; i < 90; i++) {
    const x = roadX + 18 + Math.random() * (roadW - 36);
    const y = Math.random() * 512;
    const h = 24 + Math.random() * 90;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(18, 22, 28, 0.16)' : 'rgba(140, 152, 166, 0.08)';
    ctx.fillRect(x, y, 2, h);
  }

  // Краевая разметка (приглушённая, не «неоновая»).
  ctx.fillStyle = 'rgba(218, 228, 238, 0.42)';
  ctx.fillRect(roadX + 8, 0, 8, 512);
  ctx.fillRect(roadX + roadW - 16, 0, 8, 512);

  // Осевая прерывистая разметка.
  ctx.fillStyle = 'rgba(226, 234, 242, 0.52)';
  for (let y = 18; y < 512; y += 128) {
    ctx.fillRect(253, y, 6, 56);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, WORLD_CONFIG.roadTextureRepeatY);
  tex.anisotropy = 8;
  return tex;
}

function makeForestBackdropTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#162232');
  grad.addColorStop(0.65, '#1d2d40');
  grad.addColorStop(1, '#26384d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = layer === 0 ? 'rgba(20, 34, 48, 0.65)' : 'rgba(15, 27, 39, 0.85)';
    const baseY = layer === 0 ? 195 : 225;
    for (let x = -20; x < 1044; x += layer === 0 ? 18 : 13) {
      const h = (layer === 0 ? 55 : 42) + Math.random() * 48;
      const w = (layer === 0 ? 22 : 16) + Math.random() * 12;
      ctx.beginPath();
      ctx.moveTo(x - w, baseY);
      ctx.lineTo(x, baseY - h);
      ctx.lineTo(x + w, baseY);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

function buildHighwayCurve(THREE) {
  const pts = [];
  const count = WORLD_CONFIG.curveControlPoints;
  const length = WORLD_CONFIG.highwayLength;
  const waves = WORLD_CONFIG.highwayWaves;
  const amp = WORLD_CONFIG.gentleArcAmplitude;
  const sweep = WORLD_CONFIG.secondarySweep;

  for (let i = 0; i < count; i++) {
    const u = i / (count - 1);
    const z = (u - 0.5) * length;
    // Плавные затяжные дуги: есть куда подруливать, но без резких перекладок.
    const x =
      Math.sin(u * Math.PI * waves) * amp +
      Math.sin(u * Math.PI * waves * 0.45 + 0.8) * sweep;
    pts.push(new THREE.Vector3(x, 0.06, z));
  }

  // Небольшой проход сглаживания, чтобы углы гарантированно оставались пологими.
  const maxTurnRad = (WORLD_CONFIG.maxTurnAngleDeg * Math.PI) / 180;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < pts.length - 1; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const next = pts[i + 1];

      const v1x = curr.x - prev.x;
      const v1z = curr.z - prev.z;
      const v2x = next.x - curr.x;
      const v2z = next.z - curr.z;
      const a1 = Math.atan2(v1x, v1z);
      const a2 = Math.atan2(v2x, v2z);
      let diff = a2 - a1;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      if (Math.abs(diff) > maxTurnRad) {
        curr.x = (prev.x + curr.x * 2 + next.x) * 0.25;
        curr.z = (prev.z + curr.z * 2 + next.z) * 0.25;
      }
    }
  }

  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
}

export function createNordicWorld(scene, THREE, log = null) {
  scene.background = new THREE.Color(WORLD_CONFIG.skyColor);
  scene.fog = new THREE.FogExp2(WORLD_CONFIG.fogColor, WORLD_CONFIG.fogDensity);

  scene.add(new THREE.HemisphereLight(0x9bc2eb, 0x223042, 1.05));
  const moon = new THREE.DirectionalLight(0xdceaff, 1.25);
  moon.position.set(45, 85, 35);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  scene.add(moon);

  // Ровная земля без сугробов и волн.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2600, 2600, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0xcbd9e8, roughness: 0.95, metalness: 0.03 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const trackCurve = buildHighwayCurve(THREE);
  const roadWidth = WORLD_CONFIG.roadWidth;
  const samples = WORLD_CONFIG.trackSamples;
  const positions = [];
  const uvs = [];
  const indices = [];
  const roadSamples = [];

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const p = trackCurve.getPointAt(t);
    const tan = trackCurve.getTangentAt(t).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    roadSamples.push(p);

    const leftPt = p.clone().addScaledVector(right, -roadWidth * 0.5);
    const rightPt = p.clone().addScaledVector(right, roadWidth * 0.5);
    positions.push(leftPt.x, 0.06, leftPt.z, rightPt.x, 0.06, rightPt.z);
    uvs.push(0, i / samples, 1, i / samples);
    if (i < samples) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }

    if (i % WORLD_CONFIG.reflectorEveryN === 0) {
      [-1, 1].forEach((side) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07, 0.07, 1.05, 5),
          new THREE.MeshStandardMaterial({ color: 0x262b33 })
        );
        const glow = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.2, 0.16),
          new THREE.MeshBasicMaterial({ color: 0xff8533 })
        );
        post.position.set(
          p.x + right.x * (roadWidth * 0.58 * side),
          0.53,
          p.z + right.z * (roadWidth * 0.58 * side)
        );
        glow.position.y = 0.36;
        post.add(glow);
        scene.add(post);
      });
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roadGeo.setIndex(indices);
  roadGeo.computeVertexNormals();

  const roadMesh = new THREE.Mesh(
    roadGeo,
    new THREE.MeshStandardMaterial({
      map: makeRoadTexture(THREE),
      roughness: WORLD_CONFIG.roadRoughness,
      metalness: WORLD_CONFIG.roadMetalness,
    })
  );
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  const safeRadiusSq = (roadWidth * 0.5 + WORLD_CONFIG.minTreeClearance) ** 2;
  const isClearOfRoad = (x, z) => {
    for (let i = 0; i < roadSamples.length; i += 3) {
      const dx = x - roadSamples[i].x;
      const dz = z - roadSamples[i].z;
      if (dx * dx + dz * dz < safeRadiusSq) return false;
    }
    return true;
  };

  const treePlacements = [];
  for (let i = 0; i < WORLD_CONFIG.corridorTreeCount; i++) {
    const t = Math.random();
    const p = trackCurve.getPointAt(t);
    const tan = trackCurve.getTangentAt(t).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const side = Math.random() < 0.5 ? -1 : 1;

    for (let attempt = 0; attempt < 7; attempt++) {
      const offset =
        WORLD_CONFIG.corridorOffsetMin +
        attempt * 5.0 +
        Math.random() * (WORLD_CONFIG.corridorOffsetMax - WORLD_CONFIG.corridorOffsetMin);
      const x = p.x + right.x * offset * side + (Math.random() - 0.5) * 5;
      const z = p.z + right.z * offset * side + (Math.random() - 0.5) * 5;
      if (isClearOfRoad(x, z)) {
        treePlacements.push({
          x,
          z,
          rotY: Math.random() * Math.PI * 2,
          s: WORLD_CONFIG.pineScaleMin + Math.random() * WORLD_CONFIG.pineScaleRange,
        });
        break;
      }
    }
  }

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.36, 4.2, 6);
  trunkGeo.translate(0, 2.1, 0);
  const crownGeo = new THREE.ConeGeometry(2.3, 7.8, 6);
  crownGeo.translate(0, 5.8, 0);
  const fallbackTrees = new THREE.Group();
  const trunksInst = new THREE.InstancedMesh(
    trunkGeo,
    new THREE.MeshStandardMaterial({ color: 0x3b291d, roughness: 1 }),
    treePlacements.length
  );
  const crownsInst = new THREE.InstancedMesh(
    crownGeo,
    new THREE.MeshStandardMaterial({ color: 0x1a3829, roughness: 0.92 }),
    treePlacements.length
  );
  const dummy = new THREE.Object3D();
  treePlacements.forEach((pl, i) => {
    dummy.position.set(pl.x, 0, pl.z);
    dummy.rotation.set(0, pl.rotY, 0);
    dummy.scale.set(pl.s, pl.s * (0.9 + Math.random() * 0.25), pl.s);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(i, dummy.matrix);
    crownsInst.setMatrixAt(i, dummy.matrix);
  });
  fallbackTrees.add(trunksInst, crownsInst);
  scene.add(fallbackTrees);
  if (log) log(`Запасной лес создан (${treePlacements.length} деревьев вне дороги)`, 'ok');

  const ready = (async () => {
    if (!WORLD_CONFIG.useGLBTrees) return { glbLoaded: 0 };
    const loadedTrees = [];
    for (const path of WORLD_CONFIG.treeModels) {
      try {
        loadedTrees.push(await loadGLB(path));
        if (log) log(`Дерево загружено: ${path}`, 'ok');
      } catch (err) {
        if (log) log(`Не удалось загрузить ${path}: ${err?.message || 'ошибка'}`, 'warn');
      }
    }
    if (!loadedTrees.length) return { glbLoaded: 0 };
    scene.remove(fallbackTrees);
    for (const pl of treePlacements) {
      const inst = loadedTrees[Math.floor(Math.random() * loadedTrees.length)].clone(true);
      inst.position.set(pl.x, 0, pl.z);
      inst.rotation.y = pl.rotY;
      inst.scale.setScalar(pl.s);
      scene.add(inst);
    }
    return { glbLoaded: loadedTrees.length };
  })();

  let backdrop = null;
  if (WORLD_CONFIG.backdropEnabled) {
    backdrop = new THREE.Mesh(
      new THREE.CylinderGeometry(
        WORLD_CONFIG.backdropRadius,
        WORLD_CONFIG.backdropRadius,
        WORLD_CONFIG.backdropHeight,
        36,
        1,
        true
      ),
      new THREE.MeshBasicMaterial({
        map: makeForestBackdropTexture(THREE),
        side: THREE.BackSide,
        fog: true,
        transparent: true,
        opacity: WORLD_CONFIG.backdropOpacity,
      })
    );
    backdrop.position.y = WORLD_CONFIG.backdropHeight * 0.42;
    scene.add(backdrop);
  }

  const snowCount = WORLD_CONFIG.snowCount;
  const snowArr = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    const r = 14 + Math.random() * 95;
    const a = Math.random() * Math.PI * 2;
    snowArr[i * 3] = Math.cos(a) * r;
    snowArr[i * 3 + 1] = 2 + Math.random() * 44;
    snowArr[i * 3 + 2] = Math.sin(a) * r;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowArr, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      color: 0xf4f9ff,
      size: WORLD_CONFIG.snowSize,
      transparent: true,
      opacity: WORLD_CONFIG.snowOpacity,
    })
  );
  scene.add(snowPoints);

  return { trackCurve, snowPoints, snowGeo, snowCount, backdrop, ready };
}