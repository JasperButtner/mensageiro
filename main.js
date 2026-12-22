import * as THREE from 'three';

/* =========================================================
   Mensageiro — pequeno jogo 3D de entregas em um planetinha
   Inspirado no jogo Messenger (abeto, 2025)
   ========================================================= */

const UP = new THREE.Vector3(0, 1, 0);
const ORIGIN = new THREE.Vector3(0, 0, 0);
const R = 9;
const GRAVITY = 26;
const SPEED = 5.2;
const JUMP = 8.2;
const TAU = Math.PI * 2;

/* ---------------- helpers ---------------- */

function toon(color, extra = {}) {
  return new THREE.MeshToonMaterial(Object.assign({ color }, extra));
}

function meshOf(geo, color, extra) {
  const m = new THREE.Mesh(geo, toon(color, extra));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(25092025);

function randDir() {
  const u = rng() * 2 - 1;
  const t = rng() * TAU;
  const r = Math.sqrt(1 - u * u);
  return new THREE.Vector3(r * Math.cos(t), u, r * Math.sin(t));
}

function dirFrom(lat, lon) {
  return new THREE.Vector3(
    Math.cos(lat) * Math.cos(lon),
    Math.sin(lat),
    Math.cos(lat) * Math.sin(lon)
  ).normalize();
}

function surfaceQuat(n) {
  return new THREE.Quaternion().setFromUnitVectors(UP, n);
}

/* ---------------- renderer, scene, camera ---------------- */

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 400);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

/* ---------------- céu ---------------- */

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(180, 32, 20),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color('#1d2b52') },
      mid: { value: new THREE.Color('#7f9dc4') },
      bottom: { value: new THREE.Color('#f7c9a2') }
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      uniform vec3 top;
      uniform vec3 mid;
      uniform vec3 bottom;
      void main() {
        float h = clamp(vPos.y / 180.0 * 0.5 + 0.5, 0.0, 1.0);
        vec3 c = mix(bottom, mid, smoothstep(0.42, 0.62, h));
        c = mix(c, top, smoothstep(0.62, 0.92, h));
        gl_FragColor = vec4(c, 1.0);
      }
    `
  })
);
scene.add(sky);

// estrelas
{
  const count = 320;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const d = randDir().multiplyScalar(150);
    positions[i * 3] = d.x;
    positions[i * 3 + 1] = d.y;
    positions[i * 3 + 2] = d.z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const stars = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: 0xfff3d6, size: 1.3, sizeAttenuation: true, transparent: true, opacity: 0.8 })
  );
  scene.add(stars);
}

/* ---------------- luzes ---------------- */

const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x40623a, 1.15);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff3d9, 2.4);
sun.position.set(16, 22, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -13;
sun.shadow.camera.right = 13;
sun.shadow.camera.top = 13;
sun.shadow.camera.bottom = -13;
sun.shadow.camera.near = 2;
sun.shadow.camera.far = 70;
sun.shadow.bias = -0.0012;
scene.add(sun);
scene.add(sun.target);

/* ---------------- planeta ---------------- */

{
  const geo = new THREE.IcosahedronGeometry(R, 6);
  const pos = geo.attributes.position;
  const cA = new THREE.Color('#93c46f');
  const cB = new THREE.Color('#4f7d48');
  const cSand = new THREE.Color('#c7b183');
  const colors = [];
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = v.clone().normalize();
    const h =
      Math.sin(n.x * 3.1 + 0.4) * 0.18 +
      Math.sin(n.y * 2.7 + 1.9) * 0.14 +
      Math.sin(n.z * 3.6 + 3.3) * 0.15;
    const rr = R + h;
    pos.setXYZ(i, n.x * rr, n.y * rr, n.z * rr);

    const mix = THREE.MathUtils.clamp(h * 1.7 + 0.45, 0, 1);
    const c = cA.clone().lerp(cB, mix);
    if (h < -0.26) c.lerp(cSand, 0.55);
    colors.push(c.r, c.g, c.b);
  }

  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const planet = new THREE.Mesh(geo, toon('#ffffff', { vertexColors: true }));
  planet.receiveShadow = true;
  planet.castShadow = false;
  scene.add(planet);
}

/* ---------------- construções ---------------- */

function makeHouse(wallColor, roofColor) {
  const g = new THREE.Group();
  const base = meshOf(new THREE.BoxGeometry(2.5, 2.1, 2.5), wallColor);
  base.position.y = 1.05;
  const roof = meshOf(new THREE.ConeGeometry(2.1, 1.5, 4), roofColor);
  roof.position.y = 2.75;
  roof.rotation.y = Math.PI / 4;
  const door = meshOf(new THREE.BoxGeometry(0.68, 1.02, 0.12), '#5a4130');
  door.position.set(0, 0.51, 1.27);
  const knob = meshOf(new THREE.SphereGeometry(0.055, 8, 8), '#f0c95d');
  knob.position.set(0.2, 0.5, 1.34);
  const winA = meshOf(new THREE.BoxGeometry(0.56, 0.56, 0.1), '#ffe9a8', { emissive: '#3a2f11' });
  winA.position.set(-0.68, 1.5, 1.27);
  const winB = winA.clone();
  winB.position.x = 0.68;
  winB.castShadow = false;
  const step = meshOf(new THREE.BoxGeometry(1.05, 0.16, 0.55), '#cbb894');
  step.position.set(0, 0.08, 1.5);
  g.add(base, roof, door, knob, winA, winB, step);
  return g;
}

function makeTree(scale = 1) {
  const g = new THREE.Group();
  const trunk = meshOf(new THREE.CylinderGeometry(0.09, 0.13, 0.85, 6), '#7a5638');
  trunk.position.y = 0.42;
  const c1 = meshOf(new THREE.ConeGeometry(0.72, 1.25, 7), '#4f7d48');
  c1.position.y = 1.28;
  const c2 = meshOf(new THREE.ConeGeometry(0.52, 0.95, 7), '#639454');
  c2.position.y = 1.95;
  g.add(trunk, c1, c2);
  g.scale.setScalar(scale);
  return g;
}

function makeRock(scale = 1) {
  const m = meshOf(new THREE.DodecahedronGeometry(0.42, 0), '#9a9a8e');
  m.scale.set(scale, scale * 0.7, scale);
  return m;
}

function makePerson(jacket, cap) {
  const g = new THREE.Group();
  const body = meshOf(new THREE.CapsuleGeometry(0.3, 0.6, 6, 12), jacket);
  body.position.y = 0.95;
  const head = meshOf(new THREE.SphereGeometry(0.29, 18, 14), '#f6d9b8');
  head.position.y = 1.55;
  const nose = meshOf(new THREE.SphereGeometry(0.06, 8, 8), '#f0cbb0');
  nose.position.set(0, 1.53, 0.28);
  const eyeL = meshOf(new THREE.SphereGeometry(0.035, 8, 8), '#2c2118');
  eyeL.position.set(-0.1, 1.6, 0.26);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;
  eyeR.castShadow = false;
  const hat = meshOf(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 16), cap || '#2f3d63');
  hat.position.y = 1.82;
  const brim = meshOf(new THREE.BoxGeometry(0.44, 0.06, 0.26), cap || '#2f3d63');
  brim.position.set(0, 1.79, 0.24);
  const armL = meshOf(new THREE.CapsuleGeometry(0.085, 0.34, 4, 8), jacket);
  armL.position.set(-0.38, 1.02, 0);
  armL.rotation.z = 0.14;
  const armR = armL.clone();
  armR.position.x = 0.38;
  armR.rotation.z = -0.14;
  armR.castShadow = false;
  const pack = meshOf(new THREE.BoxGeometry(0.42, 0.46, 0.26), '#8b5a3a');
  pack.position.set(0, 1.0, -0.32);
  g.add(body, head, nose, eyeL, eyeR, hat, brim, armL, armR, pack);
  return g;
}

/* ---------------- locais ---------------- */

const postDir = dirFrom(0.3, 0.3);
const spawnDir = dirFrom(0.14, 0.72);

const deliveries = [
  {
    key: 'yuki',
    name: 'Yuki',
    place: 'casa azul',
    color: '#6fa8dc',
    roof: '#3f6d9e',
    dir: dirFrom(0.82, 1.8),
    done: false,
    lines: [
      { who: 'Yuki', text: 'Ah! A carta do meu irmão. Ele nunca escreve.' },
      { who: 'Yuki', text: 'Obrigada, mensageiro. Leve um pão para a volta.' }
    ]
  },
  {
    key: 'haru',
    name: 'Haru',
    place: 'casa amarela',
    color: '#e8c66a',
    roof: '#c08a3c',
    dir: dirFrom(-0.42, 2.95),
    done: false,
    lines: [
      { who: 'Haru', text: 'Minha encomenda chegou! Ainda bem.' },
      { who: 'Haru', text: 'Era um disco antigo. Vou ouvir hoje à noite.' }
    ]
  },
  {
    key: 'sora',
    name: 'Sora',
    place: 'casa verde',
    color: '#8fbf6b',
    roof: '#4f7d48',
    dir: dirFrom(0.02, -1.3),
    done: false,
    lines: [
      { who: 'Sora', text: 'Uma carta? Ninguém me escreve há meses.' },
      { who: 'Sora', text: 'É do meu professor. Ele lembra de mim.' }
    ]
  }
];

// casas-alvo
const doorspots = [];
for (const d of deliveries) {
  const house = makeHouse(d.color, d.roof);
  house.position.copy(d.dir).multiplyScalar(R - 0.12);
  house.quaternion.copy(surfaceQuat(d.dir));
  scene.add(house);

  const front = new THREE.Vector3(0, 0, 1).applyQuaternion(surfaceQuat(d.dir));
  const doorPos = d.dir.clone().multiplyScalar(R - 0.12).addScaledVector(front, 1.65);

  const marker = makeMarker();
  marker.position.copy(d.dir).multiplyScalar(R + 2.9);
  marker.quaternion.copy(surfaceQuat(d.dir));
  marker.visible = false;
  scene.add(marker);
  d.marker = marker;

  d.doorPos = doorPos;
  d.wobble = rng() * TAU;
  doorspots.push(doorPos);
}

// agência de correios
{
  const office = makeHouse('#efe3c9', '#c25842');
  office.scale.setScalar(1.35);
  office.position.copy(postDir).multiplyScalar(R - 0.1);
  office.quaternion.copy(surfaceQuat(postDir));
  scene.add(office);

  const sign = meshOf(new THREE.BoxGeometry(1.7, 0.46, 0.1), '#2f3d63');
  sign.position.set(0, 2.02, 1.74);
  office.add(sign);
  const stripe = meshOf(new THREE.BoxGeometry(1.2, 0.16, 0.12), '#ffd45e');
  stripe.position.set(0, 2.02, 1.79);
  office.add(stripe);

  // poste de luz
  const pole = meshOf(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 8), '#3b3b44');
  pole.position.copy(postDir).multiplyScalar(R + 0.7)
    .addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(surfaceQuat(postDir)), 2.4);
  pole.quaternion.copy(surfaceQuat(postDir));
  scene.add(pole);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffe2a1 }));
  lamp.position.copy(pole.position).add(new THREE.Vector3(0, 0.9, 0).applyQuaternion(surfaceQuat(postDir)));
  scene.add(lamp);
}

/* Kaito, o chefe */
const kaito = makePerson('#2f4a7a', '#c25842');
{
  const q = surfaceQuat(postDir);
  const front = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  kaito.position.copy(postDir).multiplyScalar(R).addScaledVector(front, 2.6);
  kaito.quaternion.copy(q);
  scene.add(kaito);
}
const kaitoPos = kaito.position.clone();

const kaitoMarker = makeMarker();
kaitoMarker.position.copy(kaitoPos).addScaledVector(kaitoPos.clone().normalize(), 2.6);
kaitoMarker.quaternion.copy(surfaceQuat(kaitoPos.clone().normalize()));
kaitoMarker.visible = false;
scene.add(kaitoMarker);

function makeMarker() {
  const g = new THREE.Group();
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd45e })
  );
  const halo = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.52, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd45e, transparent: true, opacity: 0.2, depthWrite: false })
  );
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.34, 4.5, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffd45e,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  beam.position.y = 1.7;
  g.add(gem, halo, beam);
  g.userData.gem = gem;
  g.userData.halo = halo;
  return g;
}

/* ---------------- vegetação ---------------- */

const avoidDirs = [postDir, spawnDir, ...deliveries.map((d) => d.dir)];

function tooClose(dir, list, minDot) {
  return list.some((a) => dir.dot(a) > minDot);
}

{
  let placed = 0;
  let guard = 0;
  while (placed < 70 && guard < 900) {
    guard++;
    const d = randDir();
    if (tooClose(d, avoidDirs, 0.93)) continue;
    const tree = makeTree(0.75 + rng() * 0.6);
    tree.position.copy(d).multiplyScalar(R - 0.12);
    tree.quaternion.copy(surfaceQuat(d));
    tree.rotateY(rng() * TAU);
    scene.add(tree);
    placed++;
  }

  for (let i = 0; i < 22; i++) {
    const d = randDir();
    if (tooClose(d, avoidDirs, 0.96)) continue;
    const rock = makeRock(0.7 + rng() * 0.9);
    rock.position.copy(d).multiplyScalar(R - 0.1);
    rock.quaternion.copy(surfaceQuat(d));
    rock.rotateY(rng() * TAU);
    scene.add(rock);
  }
}

/* nuvens */
const clouds = new THREE.Group();
{
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 });
  for (let i = 0; i < 9; i++) {
    const d = randDir();
    const g = new THREE.Group();
    const puffs = 3 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.6 + rng() * 0.5, 10, 8), cloudMat);
      puff.position.set((p - puffs / 2) * 0.75, rng() * 0.25, rng() * 0.4);
      puff.scale.y = 0.65;
      g.add(puff);
    }
    g.position.copy(d).multiplyScalar(15 + rng() * 4);
    g.lookAt(ORIGIN);
    g.rotateY(rng() * TAU);
    clouds.add(g);
  }
}
scene.add(clouds);

/* ---------------- jogador ---------------- */

const playerPivot = new THREE.Group();
const playerModel = makePerson('#e2764f', '#2f3d63');
playerPivot.add(playerModel);
scene.add(playerPivot);

const playerPos = spawnDir.clone().multiplyScalar(R);
let velN = 0;
let grounded = true;
let moving = false;
let bobPhase = 0;

let facingDir = new THREE.Vector3(1, 0, 0);
facingDir.addScaledVector(spawnDir, -facingDir.dot(spawnDir)).normalize();

const playerQuat = new THREE.Quaternion().setFromUnitVectors(UP, spawnDir);
const camQ = new THREE.Quaternion();
const prevN = new THREE.Vector3();
let camInit = false;
let snapCam = true;

/* ---------------- estado e UI ---------------- */

const state = {
  started: false,
  hasLetters: false,
  delivered: 0,
  finished: false,
  startedAt: 0
};

const ui = {
  hud: document.getElementById('hud'),
  tasks: document.getElementById('tasks'),
  timer: document.getElementById('timer'),
  prompt: document.getElementById('prompt'),
  promptText: document.getElementById('prompt-text'),
  dialog: document.getElementById('dialog'),
  who: document.getElementById('dialog-who'),
  text: document.getElementById('dialog-text'),
  start: document.getElementById('start'),
  win: document.getElementById('win'),
  winSub: document.getElementById('win-sub'),
  emojiBar: document.getElementById('emoji-bar'),
  toast: document.getElementById('toast')
};

for (const d of deliveries) {
  const li = document.createElement('li');
  li.dataset.key = d.key;
  li.innerHTML = `<span class="dot" style="--c:${d.color}"></span><span>${d.name} — ${d.place}</span>`;
  ui.tasks.appendChild(li);
}

/* ---------------- diálogo ---------------- */

let dialogOpen = false;
let dialogLines = [];
let dialogIndex = 0;
let dialogEnd = null;

function openDialog(lines, onEnd) {
  dialogLines = lines;
  dialogIndex = 0;
  dialogEnd = onEnd || null;
  dialogOpen = true;
  ui.dialog.classList.remove('hidden');
  ui.prompt.classList.add('hidden');
  showLine();
  chime([392, 523], 0.14);
}

function showLine() {
  const line = dialogLines[dialogIndex];
  ui.who.textContent = line.who;
  ui.text.textContent = line.text;
}

function advanceDialog() {
  if (!dialogOpen) return;
  dialogIndex++;
  if (dialogIndex >= dialogLines.length) {
    dialogOpen = false;
    ui.dialog.classList.add('hidden');
    const cb = dialogEnd;
    dialogEnd = null;
    if (cb) cb();
  } else {
    showLine();
  }
}

/* ---------------- som ---------------- */

let actx = null;

function ensureAudio() {
  if (!actx) {
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      actx = null;
    }
  }
  if (actx && actx.state === 'suspended') actx.resume();
}

function chime(freqs, dur = 0.16) {
  if (!actx) return;
  const t0 = actx.currentTime;
  freqs.forEach((f, i) => {
    const osc = actx.createOscillator();
    const gain = actx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = f;
    osc.connect(gain);
    gain.connect(actx.destination);
    const t = t0 + i * dur;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.06, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur * 2.2);
    osc.start(t);
    osc.stop(t + dur * 2.4);
  });
}

/* ---------------- emojis ---------------- */

const emojiTextures = new Map();
function emojiTexture(char) {
  if (emojiTextures.has(char)) return emojiTextures.get(char);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.font = '96px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(char, 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  emojiTextures.set(char, tex);
  return tex;
}

const emojiSprites = [];

function showEmoji(char) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: emojiTexture(char),
      transparent: true,
      depthWrite: false
    })
  );
  sprite.scale.setScalar(0.9);
  const n = playerPos.clone().normalize();
  sprite.position.copy(playerPos).addScaledVector(n, 2.6);
  sprite.userData.life = 0;
  sprite.userData.base = sprite.position.clone();
  scene.add(sprite);
  emojiSprites.push(sprite);
  if (emojiSprites.length > 8) {
    const old = emojiSprites.shift();
    scene.remove(old);
    old.material.dispose();
  }
}

/* ---------------- interação ---------------- */

const interactables = [];

function addInteractable(pos, radius, label, active, action) {
  interactables.push({ pos, radius, label, active, action });
}

const deliverRadius = 2.4;

addInteractable(
  kaitoPos,
  2.8,
  'Falar com Kaito',
  () => true,
  () => {
    if (!state.hasLetters) {
      openDialog(
        [
          { who: 'Kaito', text: 'Você acordou tarde, mensageiro. O planeta inteiro espera.' },
          { who: 'Kaito', text: 'Tenho três cartas. Leve para Yuki, Haru e Sora.' },
          { who: 'Kaito', text: 'Siga os marcadores dourados. Sem pressa, mas sem dormir.' }
        ],
        () => {
          state.hasLetters = true;
          refreshHUD();
          toast('Três cartas na mochila');
          chime([523, 659, 784], 0.13);
        }
      );
    } else if (state.delivered < deliveries.length) {
      openDialog([{ who: 'Kaito', text: `Ainda faltam ${deliveries.length - state.delivered} cartas. Olhe os marcadores.` }]);
    } else if (!state.finished) {
      openDialog(
        [
          { who: 'Kaito', text: 'Todas as entregas feitas. O planetinha está em paz.' },
          { who: 'Kaito', text: 'Obrigado, mensageiro. Vá descansar.' }
        ],
        winGame
      );
    } else {
      openDialog([{ who: 'Kaito', text: 'Bom descanso, mensageiro.' }]);
    }
  }
);

for (const d of deliveries) {
  addInteractable(
    d.doorPos,
    deliverRadius,
    `Entregar carta de ${d.name}`,
    () => state.hasLetters && !d.done,
    () => {
      d.done = true;
      state.delivered++;
      refreshHUD();
      openDialog(d.lines);
      chime([659, 784, 1046], 0.14);
      showEmoji('🎉');
    }
  );
}

let currentInteractable = null;

function nearestInteractable() {
  let best = null;
  let bestDist = Infinity;
  for (const it of interactables) {
    if (!it.active()) continue;
    const dist = it.pos.distanceTo(playerPos);
    if (dist < it.radius && dist < bestDist) {
      best = it;
      bestDist = dist;
    }
  }
  return best;
}

/* ---------------- HUD ---------------- */

function refreshHUD() {
  for (const d of deliveries) {
    const li = ui.tasks.querySelector(`[data-key="${d.key}"]`);
    if (!li) continue;
    li.classList.toggle('done', d.done);
    li.classList.toggle('locked', !state.hasLetters && !d.done);
  }
  kaitoMarker.visible = state.hasLetters && state.delivered === deliveries.length && !state.finished;
  for (const d of deliveries) {
    d.marker.visible = state.hasLetters && !d.done;
  }
}

let toastTimer = null;
function toast(text) {
  ui.toast.textContent = text;
  ui.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.add('hidden'), 2400);
}

/* ---------------- início / fim ---------------- */

function startGame() {
  ensureAudio();
  state.started = true;
  state.startedAt = performance.now();
  ui.start.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  ui.emojiBar.classList.remove('hidden');
  snapCam = true;
  camInit = false;
  chime([392, 523, 659], 0.12);
  refreshHUD();
  toast('Fale com Kaito, na agência');
}

function winGame() {
  state.finished = true;
  const secs = Math.floor((performance.now() - state.startedAt) / 1000);
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  ui.winSub.textContent = `Todas as cartas chegaram em ${mm}:${ss}.`;
  ui.win.classList.remove('hidden');
  refreshHUD();
  chime([523, 659, 784, 1046], 0.16);
}

document.getElementById('btn-start').addEventListener('click', startGame);
document.getElementById('btn-again').addEventListener('click', () => window.location.reload());

/* ---------------- entrada ---------------- */

const keys = new Set();
const joy = { x: 0, z: 0, active: false };

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') e.preventDefault();
  keys.add(e.code);

  if (!state.started || state.finished) return;

  if (e.code === 'KeyE' || e.code === 'Enter') {
    if (dialogOpen) advanceDialog();
    else if (currentInteractable) currentInteractable.action();
  }

  if (e.code === 'Space' && !dialogOpen && grounded) {
    velN = JUMP;
    grounded = false;
  }

  const emojiKeys = { Digit1: '👋', Digit2: '📦', Digit3: '❤️', Digit4: '😴' };
  if (emojiKeys[e.code] && !dialogOpen) showEmoji(emojiKeys[e.code]);
});

window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

ui.dialog.addEventListener('pointerdown', advanceDialog);

document.querySelectorAll('#emoji-bar button').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!state.started) return;
    showEmoji(btn.dataset.emoji);
  });
});

function getInput() {
  let x = 0;
  let z = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) z += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) z -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  x += joy.x;
  z += joy.z;
  const len = Math.hypot(x, z);
  if (len > 1) {
    x /= len;
    z /= len;
  }
  return { x, z };
}

/* controles de toque */

const joystick = document.getElementById('joystick');
const knob = document.getElementById('knob');
let joyPointer = null;

joystick.addEventListener('pointerdown', (e) => {
  joyPointer = e.pointerId;
  joystick.setPointerCapture(e.pointerId);
  joy.active = true;
  moveKnob(e);
});

joystick.addEventListener('pointermove', (e) => {
  if (joyPointer !== e.pointerId) return;
  moveKnob(e);
});

function endJoy(e) {
  if (joyPointer !== e.pointerId) return;
  joyPointer = null;
  joy.active = false;
  joy.x = 0;
  joy.z = 0;
  knob.style.transform = 'translate(0px, 0px)';
}

joystick.addEventListener('pointerup', endJoy);
joystick.addEventListener('pointercancel', endJoy);

function moveKnob(e) {
  const rect = joystick.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = e.clientX - cx;
  let dy = e.clientY - cy;
  const max = rect.width / 2 - 24;
  const len = Math.hypot(dx, dy);
  if (len > max) {
    dx = (dx / len) * max;
    dy = (dy / len) * max;
  }
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
  joy.x = dx / max;
  joy.z = -dy / max;
}

document.getElementById('btn-jump').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (!state.started || state.finished || dialogOpen) return;
  if (grounded) {
    velN = JUMP;
    grounded = false;
  }
});

document.getElementById('btn-action').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (!state.started || state.finished) return;
  if (dialogOpen) advanceDialog();
  else if (currentInteractable) currentInteractable.action();
});

/* ---------------- atualizações ---------------- */

function updatePlayer(dt) {
  const n = playerPos.clone().normalize();
  const input = getInput();
  moving = false;

  if (!dialogOpen) {
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camQ);
    const back = new THREE.Vector3(0, 0, 1).applyQuaternion(camQ);
    const move = new THREE.Vector3().addScaledVector(right, input.x).addScaledVector(back, -input.z);

    if (move.lengthSq() > 0.0025) {
      move.addScaledVector(n, -move.dot(n));
      if (move.lengthSq() > 0.00001) {
        move.normalize();
        playerPos.addScaledVector(move, SPEED * dt);
        facingDir.copy(move);
        moving = true;
      }
    }
  }

  velN -= GRAVITY * dt;
  const nn = playerPos.clone().normalize();
  playerPos.addScaledVector(nn, velN * dt);

  const dist = playerPos.length();
  if (dist <= R) {
    playerPos.setLength(R);
    if (velN < 0) velN = 0;
    grounded = true;
  } else {
    grounded = dist < R + 0.14;
  }

  const up = playerPos.clone().normalize();
  const tangent = facingDir.clone().addScaledVector(up, -facingDir.dot(up));
  if (tangent.lengthSq() > 0.0001) tangent.normalize();
  else tangent.copy(new THREE.Vector3(0, 0, 1).applyQuaternion(camQ));

  const lookM = new THREE.Matrix4().lookAt(ORIGIN, tangent.clone().negate(), up);
  const target = new THREE.Quaternion().setFromRotationMatrix(lookM);
  playerQuat.slerp(target, 1 - Math.exp(-18 * dt));

  bobPhase += dt * (moving && grounded ? 11 : 0);
  playerModel.position.y = moving && grounded ? Math.abs(Math.sin(bobPhase)) * 0.08 : 0;

  playerPivot.position.copy(playerPos);
  playerPivot.quaternion.copy(playerQuat);
}

function updateCamera(dt) {
  const n = playerPos.clone().normalize();

  if (!state.started) {
    const a = performance.now() * 0.00006;
    camera.position.set(Math.cos(a) * 21, 6.5, Math.sin(a) * 21);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    return;
  }

  if (!camInit) {
    camQ.setFromUnitVectors(UP, n);
    prevN.copy(n);
    camInit = true;
  } else {
    const dq = new THREE.Quaternion().setFromUnitVectors(prevN, n);
    camQ.premultiply(dq);
    prevN.copy(n);
  }

  const offset = new THREE.Vector3(0, 3.3, 7.4).applyQuaternion(camQ);
  const desired = playerPos.clone().add(offset);

  if (snapCam) {
    camera.position.copy(desired);
    snapCam = false;
  } else {
    camera.position.lerp(desired, 1 - Math.exp(-9 * dt));
  }

  if (camera.position.length() < R + 1.1) camera.position.setLength(R + 1.1);

  camera.up.lerp(n, 1 - Math.exp(-12 * dt)).normalize();
  const lookTarget = playerPos.clone().addScaledVector(n, 1.15);
  camera.lookAt(lookTarget);
}

function updateWorld(dt, t) {
  clouds.rotation.y += dt * 0.01;

  for (const d of deliveries) {
    if (!d.marker.visible) continue;
    d.marker.userData.gem.rotation.y += dt * 1.6;
    d.marker.userData.gem.position.y = Math.sin(t * 2 + d.wobble) * 0.16;
    d.marker.userData.halo.rotation.y -= dt * 0.8;
    d.marker.userData.halo.position.y = d.marker.userData.gem.position.y;
  }

  if (kaitoMarker.visible) {
    kaitoMarker.userData.gem.rotation.y += dt * 1.6;
    kaitoMarker.userData.gem.position.y = Math.sin(t * 2) * 0.16;
    kaitoMarker.userData.halo.rotation.y -= dt * 0.8;
    kaitoMarker.userData.halo.position.y = kaitoMarker.userData.gem.position.y;
  }

  kaito.rotation.y = Math.sin(t * 0.7) * 0.18;

  // emojis
  for (let i = emojiSprites.length - 1; i >= 0; i--) {
    const sp = emojiSprites[i];
    sp.userData.life += dt;
    const life = sp.userData.life;
    sp.position.copy(sp.userData.base);
    sp.position.y += life * 0.9;
    sp.material.opacity = Math.max(0, 1 - life / 1.6);
    const grow = 1 + life * 0.25;
    sp.scale.setScalar(0.9 * grow);
    if (life > 1.6) {
      scene.remove(sp);
      sp.material.dispose();
      emojiSprites.splice(i, 1);
    }
  }

  if (state.started && !state.finished) {
    const secs = Math.floor((performance.now() - state.startedAt) / 1000);
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    ui.timer.textContent = `${mm}:${ss}`;
  }
}

function updatePrompt() {
  if (!state.started || dialogOpen) {
    ui.prompt.classList.add('hidden');
    currentInteractable = null;
    return;
  }
  const it = nearestInteractable();
  currentInteractable = it;
  if (it) {
    ui.promptText.textContent = it.label;
    ui.prompt.classList.remove('hidden');
  } else {
    ui.prompt.classList.add('hidden');
  }
}

/* ---------------- laço principal ---------------- */

const clock = new THREE.Clock();
let elapsed = 0;

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  if (state.started && !state.finished) updatePlayer(dt);
  else if (state.started && state.finished) playerPivot.position.copy(playerPos);

  updateCamera(dt);
  updateWorld(dt, elapsed);
  updatePrompt();

  renderer.render(scene, camera);
}

refreshHUD();
tick();
