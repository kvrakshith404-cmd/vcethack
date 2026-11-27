import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Pre-allocated scratch objects for zero-GC animation ticks
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

const TYPE_STYLES = {
  core: { primary: 0x6366f1, metal: 0xc7d2fe, accent: 0x818cf8, badgeHex: '#6366f1' },
  method: { primary: 0x0ea5e9, metal: 0xbae6fd, accent: 0x38bdf8, badgeHex: '#0ea5e9' },
  evidence: { primary: 0x10b981, metal: 0xa7f3d0, accent: 0x34d399, badgeHex: '#10b981' },
  gap: { primary: 0xf59e0b, metal: 0xfde68a, accent: 0xfbbf24, badgeHex: '#f59e0b' },
  application: { primary: 0x8b5cf6, metal: 0xddd6fe, accent: 0xa78bfa, badgeHex: '#8b5cf6' },
};

function toVec3Coords(pos) {
  if (Array.isArray(pos)) {
    return {
      x: Number(pos[0]) || 0,
      y: Number(pos[1]) || 0,
      z: Number(pos[2]) || 0,
    };
  }
  return {
    x: Number(pos?.x) || 0,
    y: Number(pos?.y) || 0,
    z: Number(pos?.z) || 0,
  };
}

function createNodeLabelSprite(node, totalNodes, isDark) {
  const step = Number(node.stepOrder) || 0;
  const isFirst = step === 1;
  const isLast = step > 1 && step === totalNodes;
  const prefix = step > 0 ? `#${step}` : '';
  const suffix = isFirst ? 'START' : isLast ? 'FINAL' : '';
  const rawLabel = String(node.label || 'Topic');
  const displayLabel = rawLabel.length > 26 ? `${rawLabel.slice(0, 24)}…` : rawLabel;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const palette = TYPE_STYLES[node.type] || TYPE_STYLES.core;
  const borderColor = isFirst
    ? '#10b981'
    : isLast
      ? '#a855f7'
      : palette.badgeHex;

  // Pill background
  ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.95)';
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(14, 16, 484, 78, 22);
  ctx.fill();
  ctx.stroke();

  // Step / Role badge on left
  let textStartX = 34;
  if (prefix) {
    const badgeText = suffix ? `${prefix} · ${suffix}` : prefix;
    ctx.font = 'bold 22px Inter, system-ui, sans-serif';
    const badgeW = ctx.measureText(badgeText).width + 24;
    ctx.fillStyle = borderColor;
    ctx.beginPath();
    ctx.roundRect(26, 30, badgeW, 50, 14);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, 38, 55);
    textStartX = 26 + badgeW + 14;
  }

  // Main topic text
  ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
  ctx.font = '600 24px Inter, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(displayLabel, textStartX, 55, 480 - textStartX);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.55, 0.56, 1);
  sprite.position.set(0, 1.05, 0);
  sprite.renderOrder = 10;
  return { sprite, texture, mat };
}

function detectSoftwareWebGL() {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createStageGridTexture(isDark) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;

  // Radial disc gradient
  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 248);
  if (isDark) {
    grad.addColorStop(0, 'rgba(30, 41, 66, 0.72)');
    grad.addColorStop(0.7, 'rgba(15, 23, 42, 0.35)');
    grad.addColorStop(1, 'rgba(9, 14, 26, 0)');
  } else {
    grad.addColorStop(0, 'rgba(226, 232, 240, 0.85)');
    grad.addColorStop(0.7, 'rgba(241, 245, 249, 0.4)');
    grad.addColorStop(1, 'rgba(248, 250, 252, 0)');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fill();

  // Concentric coordinate rings
  ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(100, 116, 139, 0.18)';
  ctx.lineWidth = 1.25;
  [64, 128, 192, 240].forEach((r) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Crosshair ticks
  ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(100, 116, 139, 0.14)';
  ctx.beginPath();
  ctx.moveTo(16, cy);
  ctx.lineTo(496, cy);
  ctx.moveTo(cx, 16);
  ctx.lineTo(cx, 496);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createContactShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.55)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.2)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHexBevelGeometry(radius, depth) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.04,
    bevelThickness: 0.04,
  });
  geo.center();
  geo.rotateX(Math.PI / 2);
  return geo;
}

function createTurnedCollarGeometry() {
  const pts = [
    new THREE.Vector2(0.28, -0.09),
    new THREE.Vector2(0.46, -0.06),
    new THREE.Vector2(0.5, 0.0),
    new THREE.Vector2(0.44, 0.06),
    new THREE.Vector2(0.28, 0.09),
  ];
  return new THREE.LatheGeometry(pts, 24);
}

/**
 * Builds a composite 5-part procedural 3D concept assembly (never a single primitive).
 */
function buildConceptAssembly(node, totalNodes, sharedGeos, shadowTex, isSoftwareGl, isDark) {
  const palette = TYPE_STYLES[node.type] || TYPE_STYLES.core;
  const coords = toVec3Coords(node.position3d);
  const group = new THREE.Group();
  group.userData = { nodeId: node.id, type: node.type };

  // Part 1: Primary beveled hexagonal chassis (matte/satin dielectric)
  const chassisMat = new THREE.MeshStandardMaterial({
    color: palette.primary,
    roughness: 0.62,
    metalness: 0.14,
  });
  const chassis = new THREE.Mesh(sharedGeos.hexChassis, chassisMat);
  chassis.castShadow = !isSoftwareGl;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Part 2: Turned metallic equatorial collar (high metalness, low roughness -> >=0.25 delta)
  const collarMat = new THREE.MeshStandardMaterial({
    color: palette.metal,
    roughness: 0.22,
    metalness: 0.86,
  });
  const collar = new THREE.Mesh(sharedGeos.collar, collarMat);
  collar.castShadow = !isSoftwareGl;
  group.add(collar);

  // Part 3: Inner faceted crystal / prism core
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: palette.accent,
    roughness: 0.12,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    emissive: palette.primary,
    emissiveIntensity: 0.22,
  });
  const crystal = new THREE.Mesh(
    node.type === 'gap' ? sharedGeos.octaCore : sharedGeos.icosaCore,
    crystalMat
  );
  crystal.position.y = 0.28;
  crystal.castShadow = !isSoftwareGl;
  group.add(crystal);

  // Part 4: Tilted orbital ring
  const ringMat = new THREE.MeshStandardMaterial({
    color: palette.metal,
    roughness: 0.28,
    metalness: 0.8,
  });
  const ring = new THREE.Mesh(sharedGeos.orbitRing, ringMat);
  ring.position.y = 0.28;
  ring.rotation.x = Math.PI / 3;
  ring.rotation.y = (coords.x + coords.z) * 0.2;
  group.add(ring);

  // Part 5: Dual precision anchor pins + ground contact shadow disc
  const pinMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.3,
    metalness: 0.9,
  });
  const pinTop = new THREE.Mesh(sharedGeos.pin, pinMat);
  pinTop.position.y = 0.62;
  group.add(pinTop);

  const pinBot = new THREE.Mesh(sharedGeos.pin, pinMat);
  pinBot.position.y = -0.18;
  group.add(pinBot);

  // Floating readable 3D label badge (#1 · Topic -> Final Topic)
  const { sprite: labelSprite, texture: labelTex, mat: labelMat } = createNodeLabelSprite(
    node,
    totalNodes,
    isDark
  );
  group.add(labelSprite);

  // Invisible hit proxy on raycaster layer 1 for fast, forgiving clicking
  const hitProxy = new THREE.Mesh(sharedGeos.hitSphere, sharedGeos.hitMaterial);
  hitProxy.position.y = 0.2;
  hitProxy.layers.set(1);
  hitProxy.userData = { nodeId: node.id };
  group.add(hitProxy);

  // Soft contact shadow directly underneath
  const shadowPlane = new THREE.Mesh(
    sharedGeos.shadowQuad,
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.35;
  group.add(shadowPlane);

  group.userData.materials = { chassisMat, collarMat, crystalMat, ringMat, labelMat };
  group.userData.textures = { labelTex };
  group.userData.ring = ring;
  group.userData.crystal = crystal;
  group.userData.basePos = new THREE.Vector3(coords.x, coords.y, coords.z);

  return group;
}

export function mountKnowledgeGraph3D({
  hostEl,
  nodes,
  edges,
  selectedNodeId,
  activeFilter,
  theme,
  reducedMotion,
  onSelectNode,
  onFallbackTo2D,
}) {
  if (!hostEl) return null;

  let disposed = false;
  const isSoftwareGl = detectSoftwareWebGL();
  const isDark = theme === 'dark';

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    console.warn('WebGL initialization failed; falling back to 2D SVG map:', err);
    if (typeof onFallbackTo2D === 'function') onFallbackTo2D();
    return null;
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const width = hostEl.clientWidth || 720;
  const height = hostEl.clientHeight || 500;
  renderer.setSize(width, height);
  hostEl.innerHTML = '';
  hostEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const bgHex = isDark ? 0x090e1a : 0xeef2f7;
  scene.background = new THREE.Color(bgHex);
  scene.fog = new THREE.FogExp2(bgHex, 0.028);

  const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 120);
  camera.position.set(0.2, 4.8, 12.8);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmremGenerator.dispose();

  // Studio 3-point + warm/cool rig
  const hemiLight = new THREE.HemisphereLight(0x93c5fd, isDark ? 0x0f172a : 0x94a3b8, 0.72);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff1db, 1.85);
  keyLight.position.set(7, 11, 8);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 32;
  keyLight.shadow.camera.left = -10;
  keyLight.shadow.camera.right = 10;
  keyLight.shadow.camera.top = 10;
  keyLight.shadow.camera.bottom = -10;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x818cf8, 0.85);
  rimLight.position.set(-8, 4, -7);
  scene.add(rimLight);

  // Ground stage plane with procedural CanvasTexture
  const stageTex = createStageGridTexture(isDark);
  stageTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const stageGeo = new THREE.PlaneGeometry(24, 24);
  const stageMat = new THREE.MeshStandardMaterial({
    map: stageTex,
    transparent: true,
    roughness: 0.85,
    metalness: 0.05,
    depthWrite: false,
  });
  const stageMesh = new THREE.Mesh(stageGeo, stageMat);
  stageMesh.rotation.x = -Math.PI / 2;
  stageMesh.position.y = -3.1;
  stageMesh.receiveShadow = true;
  scene.add(stageMesh);

  // Shared geometries for procedural node assemblies
  const sharedGeos = {
    hexChassis: createHexBevelGeometry(0.38, 0.14),
    collar: createTurnedCollarGeometry(),
    icosaCore: new THREE.IcosahedronGeometry(0.24, 0),
    octaCore: new THREE.OctahedronGeometry(0.26, 0),
    orbitRing: new THREE.TorusGeometry(0.46, 0.024, 12, 36),
    pin: new THREE.CylinderGeometry(0.032, 0.032, 0.16, 10),
    hitSphere: new THREE.SphereGeometry(0.75, 12, 12),
    hitMaterial: new THREE.MeshBasicMaterial({ visible: false }),
    shadowQuad: new THREE.PlaneGeometry(1.3, 1.3),
    arrowCone: new THREE.ConeGeometry(0.11, 0.28, 12),
  };
  const shadowTex = createContactShadowTexture();

  const nodeMap = new Map();
  const hitProxies = [];

  const filteredNodes = nodes.filter(
    (n) => activeFilter === 'all' || n.type === activeFilter
  );
  const visibleIds = new Set(filteredNodes.map((n) => n.id));

  const hitLayer = new THREE.Layers();
  hitLayer.set(1);

  filteredNodes.forEach((node) => {
    const assembly = buildConceptAssembly(
      node,
      nodes.length,
      sharedGeos,
      shadowTex,
      isSoftwareGl,
      isDark
    );
    assembly.position.copy(assembly.userData.basePos);
    scene.add(assembly);
    nodeMap.set(node.id, assembly);
    assembly.traverse((child) => {
      if (child !== assembly && child.layers.test(hitLayer)) {
        hitProxies.push(child);
      }
    });
  });

  // Curved 3D edge tubes + directional arrowheads + InstancedMesh pulse particles
  const edgeGroup = new THREE.Group();
  scene.add(edgeGroup);
  const edgeCurves = [];
  const edgeGeos = [];
  const edgeMats = [];

  edges.forEach((edge) => {
    if (!visibleIds.has(edge.source) || !visibleIds.has(edge.target)) return;
    const srcNode = nodeMap.get(edge.source);
    const dstNode = nodeMap.get(edge.target);
    if (!srcNode || !dstNode) return;

    const p0 = srcNode.userData.basePos;
    const p2 = dstNode.userData.basePos;
    const mid = new THREE.Vector3().addVectors(p0, p2).multiplyScalar(0.5);
    mid.y += edge.isRoadmap ? 0.42 : 0.72;

    const curve = new THREE.QuadraticBezierCurve3(p0.clone(), mid, p2.clone());
    const tubeRadius = edge.isRoadmap ? 0.036 : 0.018;
    const tubeGeo = new THREE.TubeGeometry(curve, 24, tubeRadius, 8, false);
    const isHighlighted =
      edge.source === selectedNodeId || edge.target === selectedNodeId;
    const baseColor = edge.isRoadmap
      ? 0x38bdf8
      : isDark
        ? 0x475569
        : 0x94a3b8;
    const tubeMat = new THREE.MeshStandardMaterial({
      color: isHighlighted ? 0x818cf8 : baseColor,
      emissive: isHighlighted ? 0x4f46e5 : edge.isRoadmap ? 0x0284c7 : 0x000000,
      emissiveIntensity: isHighlighted ? 0.65 : edge.isRoadmap ? 0.28 : 0,
      roughness: 0.4,
      metalness: 0.45,
      transparent: true,
      opacity: isHighlighted ? 0.98 : edge.isRoadmap ? 0.88 : 0.48,
    });
    const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
    edgeGroup.add(tubeMesh);
    edgeGeos.push(tubeGeo);
    edgeMats.push(tubeMat);

    // Directional cone arrowhead at t=0.68 pointing source -> target
    const arrowPos = curve.getPoint(0.68);
    const arrowTangent = curve.getTangent(0.68).normalize();
    const arrowMat = new THREE.MeshStandardMaterial({
      color: edge.isRoadmap ? 0x38bdf8 : 0x818cf8,
      emissive: edge.isRoadmap ? 0x0284c7 : 0x312e81,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.5,
    });
    const arrowMesh = new THREE.Mesh(sharedGeos.arrowCone, arrowMat);
    arrowMesh.position.copy(arrowPos);
    arrowMesh.quaternion.setFromUnitVectors(_vec3B.set(0, 1, 0), arrowTangent);
    edgeGroup.add(arrowMesh);
    edgeMats.push(arrowMat);

    edgeCurves.push({
      curve,
      source: edge.source,
      target: edge.target,
      isRoadmap: Boolean(edge.isRoadmap),
      mat: tubeMat,
    });
  });

  // Instanced pulse markers along edges (>0, uses InstancedMesh)
  let pulseMesh = null;
  const pulseGeo = new THREE.SphereGeometry(0.068, 10, 10);
  const pulseMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  if (edgeCurves.length > 0) {
    pulseMesh = new THREE.InstancedMesh(pulseGeo, pulseMat, edgeCurves.length);
    pulseMesh.frustumCulled = false;
    scene.add(pulseMesh);
  }

  // OrbitControls with exponential damping
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl && !reducedMotion;
  controls.dampingFactor = 0.06;
  controls.minDistance = 4.2;
  controls.maxDistance = 24;
  controls.maxPolarAngle = Math.PI * 0.6;
  controls.autoRotate = !isSoftwareGl && !reducedMotion;
  controls.autoRotateSpeed = 0.35;

  // Interactive state controlled by bottom dock
  let explodeTarget = 0;
  let explodeCurrent = 0;
  let activeSelection = selectedNodeId;
  let cameraTransitionActive = false;

  controls.addEventListener('start', () => {
    cameraTransitionActive = false;
  });

  const applySelectionVisuals = () => {
    nodeMap.forEach((group, id) => {
      const isSelected = id === activeSelection;
      const mats = group.userData.materials;
      mats.crystalMat.emissiveIntensity = isSelected ? 0.88 : 0.24;
      mats.collarMat.emissive = new THREE.Color(isSelected ? 0x6366f1 : 0x000000);
      mats.collarMat.emissiveIntensity = isSelected ? 0.38 : 0;
      const targetS = isSelected ? 1.24 : 1.0;
      group.scale.setScalar(targetS);
    });

    edgeCurves.forEach((e) => {
      const linked = e.source === activeSelection || e.target === activeSelection;
      const baseHex = e.isRoadmap ? 0x38bdf8 : isDark ? 0x475569 : 0x94a3b8;
      e.mat.color.setHex(linked ? 0x818cf8 : baseHex);
      e.mat.emissive.setHex(linked ? 0x4f46e5 : e.isRoadmap ? 0x0284c7 : 0x000000);
      e.mat.emissiveIntensity = linked ? 0.65 : e.isRoadmap ? 0.25 : 0;
      e.mat.opacity = linked ? 0.98 : e.isRoadmap ? 0.86 : 0.45;
    });
  };
  applySelectionVisuals();

  // Raycasting for node selection & hover
  const raycaster = new THREE.Raycaster();
  raycaster.layers.set(1);
  const pointer = new THREE.Vector2();
  let pointerDownPos = { x: 0, y: 0 };
  let lastHoverCheck = 0;

  const updatePointer = (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  };

  const onPointerDown = (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e) => {
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (dist > 6) return; // Dragged camera, not a click
    updatePointer(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(hitProxies, false);
    if (hits.length > 0) {
      const nodeId = hits[0].object.userData.nodeId;
      if (nodeId) {
        activeSelection = nodeId;
        applySelectionVisuals();
        focusOnNode(nodeId);
        onSelectNode(nodeId);
      }
    }
  };

  const onPointerMove = (e) => {
    const now = performance.now();
    if (now - lastHoverCheck < 50) return;
    lastHoverCheck = now;
    updatePointer(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(hitProxies, false);
    renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointermove', onPointerMove);

  const onContextLost = (e) => {
    e.preventDefault();
    cancelLoop();
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  // Camera presets
  function setCameraPreset(preset) {
    if (preset === 'reset') {
      _targetCamPos.set(0.5, 5.2, 11.8);
      _targetLookAt.set(0, 0, 0);
      cameraTransitionActive = true;
    } else if (preset === 'top') {
      _targetCamPos.set(0, 14.5, 0.8);
      _targetLookAt.set(0, 0, 0);
      cameraTransitionActive = true;
    } else if (preset === 'focus' && activeSelection) {
      focusOnNode(activeSelection);
    }
  }

  function focusOnNode(nodeId) {
    const group = nodeMap.get(nodeId);
    if (!group) return;
    _targetLookAt.copy(group.position);
    _targetCamPos.set(
      group.position.x + 2.8,
      group.position.y + 2.1,
      group.position.z + 4.8
    );
    cameraTransitionActive = true;
  }

  function setExplode(val) {
    explodeTarget = Math.max(0, Math.min(1, Number(val) || 0));
  }

  function setAutoRotate(enabled) {
    if (isSoftwareGl || reducedMotion) return;
    controls.autoRotate = Boolean(enabled);
  }

  function selectNodeFromExternal(nodeId) {
    activeSelection = nodeId;
    applySelectionVisuals();
    focusOnNode(nodeId);
  }

  // ResizeObserver
  const resizeObserver = new ResizeObserver(() => {
    if (disposed) return;
    const w = hostEl.clientWidth;
    const h = hostEl.clientHeight;
    if (w > 0 && h > 0) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
  });
  resizeObserver.observe(hostEl);

  // Pre-warm shaders on GPU
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Paced render loop (rAF on GPU, afterDraw GPU sync on software WebGL)
  const clock = new THREE.Clock();
  let frameId = 0;
  let elapsedAccum = 0;

  function cancelLoop() {
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
  }

  function afterDraw(cb) {
    const gl = renderer.getContext();
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (!sync) {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function tick() {
    if (disposed) return;
    const dt = Math.min(clock.getDelta(), 0.1);
    elapsedAccum += dt;

    // Exponentially damped layer separation
    explodeCurrent = THREE.MathUtils.damp(explodeCurrent, explodeTarget, 6, dt);

    let idx = 0;
    nodeMap.forEach((group) => {
      const base = group.userData.basePos;
      const tierOffset = base.y * explodeCurrent * 0.75;
      const radialSpread = 1 + explodeCurrent * 0.25;
      const hoverFloat = reducedMotion ? 0 : Math.sin(elapsedAccum * 1.4 + idx) * 0.06;

      group.position.set(
        base.x * radialSpread,
        base.y + tierOffset + hoverFloat,
        base.z * radialSpread
      );

      if (!reducedMotion) {
        group.userData.ring.rotation.z += dt * 0.45;
        group.userData.crystal.rotation.y += dt * 0.35;
      }
      idx += 1;
    });

    // Update instanced pulses along curves
    if (pulseMesh && edgeCurves.length > 0) {
      for (let i = 0; i < edgeCurves.length; i++) {
        const t = ((elapsedAccum * 0.26 + i * 0.19) % 1 + 1) % 1;
        edgeCurves[i].curve.getPoint(t, _vec3A);
        _scale.setScalar(1);
        _quat.identity();
        _mat4.compose(_vec3A, _quat, _scale);
        pulseMesh.setMatrixAt(i, _mat4);
      }
      pulseMesh.instanceMatrix.needsUpdate = true;
    }

    // Damped camera focus transition
    if (cameraTransitionActive) {
      const alpha = 1 - Math.exp(-5.5 * dt);
      camera.position.lerp(_targetCamPos, alpha);
      controls.target.lerp(_targetLookAt, alpha);
      if (
        camera.position.distanceTo(_targetCamPos) < 0.05 &&
        controls.target.distanceTo(_targetLookAt) < 0.05
      ) {
        cameraTransitionActive = false;
      }
    }

    controls.update();
    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  tick();

  return {
    isSoftwareGl,
    setCameraPreset,
    setExplode,
    setAutoRotate,
    selectNode: selectNodeFromExternal,
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelLoop();
      resizeObserver.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      Object.values(sharedGeos).forEach((item) => {
        if (item && typeof item.dispose === 'function') item.dispose();
      });
      edgeGeos.forEach((g) => g.dispose());
      edgeMats.forEach((m) => m.dispose());
      nodeMap.forEach((group) => {
        if (group.userData.textures?.labelTex) {
          group.userData.textures.labelTex.dispose();
        }
        group.traverse((obj) => {
          if (obj.material && typeof obj.material.dispose === 'function') {
            obj.material.dispose();
          }
        });
      });
      pulseGeo.dispose();
      pulseMat.dispose();
      stageGeo.dispose();
      stageMat.dispose();
      stageTex.dispose();
      shadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
    },
  };
}
