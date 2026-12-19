import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createBlocks } from "./blocks.js";
import { createFloor } from "./floor.js";
import { setFurDetail } from "./fur.js";
import { createLetters } from "./letters.js";
import { createPlacard } from "./placard.js";
import { createPlanet, RADIUS } from "./planet.js";
import { createPost } from "./post.js";
import { createQuality, openCanvas } from "./quality.js";
import { createShusha } from "./shusha.js";
import { createSign, SIGN } from "./sign.js";
import { createSpace } from "./space.js";
import { createTrack, createTrail } from "./trail.js";
import { createWarp } from "./warp.js";
import { board, slab, dyed } from "./wood.js";

const { clamp, damp, lerp, smoothstep, smootherstep } = THREE.MathUtils;

// Места: home: буквы имени, about: планета с домиком, experience: начало трассы по местам работы, job: остановка на ней, last: прошлая остановка, пока он едет к следующей, stack: башня из кубиков.
// Планета висит глубоко под главной, камера правда падает к ней. Глубины трассы и остановок выбираются перед каждым полётом
const DROP = 46, GAP = 30, DEPTH = { home: 0, about: DROP, experience: GAP, job: GAP * 2, last: GAP, stack: GAP };
const HILL = 1.7, BASE = -0.1; // под башней планета крупнее, а сама башня чуть утоплена в снег
const STOPS = 4, ALL = 4; // столько первых указателей ведут к местам работы, следом лежит доска «Весь опыт»
const HIT = 2.25, OUT = 3.15, LIFT = 1.4; // секунды: воткнулся в сугроб, выпрыгнул, а обратно долетел до букв

// title: где на странице стоят буквы имени, signs: надписи на табличках, about: что написано на табличке Шуши, facts: на указателях у домика.
// onStep: номер этапа загрузки, onPoke: ткнули в Шушу, onStroke: мышка легла на него или ушла, onFlip: крутанули букву,
// onBlock: что с башней: навелись, ткнули, рухнула,
// onFly: табличка пролетает мимо, onArrived: долетели, куда именно
export async function createStage({ canvas: element, flags, reduced, name, title, signs, about, facts: words, onStep, onSwallowed, onPlaced, onSign, onPoke, onStroke, onFlip, onFly, onArrived, onBlock }) {
// Даём странице нарисоваться между тяжёлыми этапами
const stepTo = (n) => {
  onStep(n);
  return new Promise((done) => { setTimeout(done, 60); requestAnimationFrame(() => setTimeout(done)); });
};
await stepTo(0);
const { canvas, gl, weak } = openCanvas(element);
const quality = createQuality(weak, applyQuality);
const renderer = new THREE.WebGLRenderer({ canvas, context: gl });
renderer.debug.checkShaderErrors = import.meta.env.DEV && location.search.includes("debug"); // проверка заставляет ждать видеокарту
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.autoClear = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;

const scene = new THREE.Scene();
const rig = new THREE.Group(); // едет вниз вместе с камерой
scene.add(rig);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.32;
const sun = new THREE.DirectionalLight("#fff1dd", 2.7);
sun.position.set(-4.5, 8.5, 6.5);
sun.castShadow = true;
sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -5, near: 1, far: 26 });
const rim = new THREE.DirectionalLight("#ff9a52", 3);
rim.position.set(-2, 1.2, -8); // свет от диска чёрной дыры
rig.add(sun, sun.target);
scene.add(rim);

const space = createSpace(renderer, scene, { snow: flags.newYear, weak: quality.weak });
const shusha = createShusha({ hat: flags.newYear });
await stepTo(1);
const floor = createFloor({ ...flags, weak });
scene.add(floor.root, floor.lamp, shusha.root);
const letters = createLetters(name, { weak, newYear: flags.newYear });
scene.add(letters.root);
const sign = createSign(renderer, signs, { weak, newYear: flags.newYear });
rig.add(sign.root);
const placard = createPlacard(renderer, about, { weak, newYear: flags.newYear });
scene.add(placard.root);
const planet = createPlanet({ newYear: flags.newYear, weak });
planet.root.position.y = -DROP;
scene.add(planet.root);
const blocks = createBlocks({ newYear: flags.newYear, weak });
blocks.radius = RADIUS * HILL;
scene.add(blocks.root);
const post = createPost(renderer, words, { weak, newYear: flags.newYear }, planet.uPixel);
planet.root.add(post.root);
const stick = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
// Стрелки с гирляндой: на них Шуша и катается
const boards = [...Array.from({ length: STOPS }, (_, i) => post.copy(i)), createPost(renderer, ["Весь опыт"], { weak, newYear: flags.newYear }, planet.uPixel).copy(0)];
// На столбике «дальше» всегда смотрит вправо, «назад» влево. Средним остановкам для этого нужна вторая доска, носом в другую сторону
const turned = createPost(renderer, words.slice(1, 3), { weak, newYear: flags.newYear }, planet.uPixel);
boards.push(turned.copy(0), turned.copy(1));
const AHEAD = [1, ALL + 2, 3], BEHIND = [-1, 0, ALL + 1, 2]; // номер доски по номеру остановки
for (const board of boards) { board.glow = 0; board.root.visible = false; rig.add(board.root); }
const trail = createTrail(rig, planet.uPixel);
const map = new THREE.Group(), minis = Array.from({ length: STOPS }, (_, i) => planet.mini(i)), track = createTrack(map, trail.snow);
map.visible = false;
map.add(...minis);
rig.add(map);
// Столбик для стрелок на остановке
const pole = new THREE.Mesh(dyed(new THREE.CylinderGeometry(0.06, 0.075, 3.22, 14).translate(0, 1.01, 0), "#6b4021"), stick);
pole.castShadow = true;
if (flags.newYear) pole.add(new THREE.Mesh(dyed(new THREE.SphereGeometry(0.13, 18, 12).scale(1, 0.62, 1).translate(0, 2.64, 0), "#dfe8f8"), stick));
pole.visible = false;
rig.add(pole);
let stop = 0, site = 0, rider = boards[0], over = -1; // куда едем, что сейчас стоит на планете, на какой доске, на какую стрелку навёлся гость
let plaque = boards[0], uphill = false; // какая доска воткнута у остановки, едем ли назад, вверх по склону
let dressed = null; // каким местом сейчас одета планета
// Прямоугольник на экране по углам из сцены
function box(points) {
  const xs = [], ys = [];
  for (const p of points) { p.project(camera); xs.push(((p.x + 1) / 2) * innerWidth); ys.push(((1 - p.y) / 2) * innerHeight); }
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
let slant = 0; // на сколько полёт уходит вбок за каждую единицу вниз
const gone = { x: 0, y: 0 }; // сколько всего пролетели, для звёзд
let planetAt = DROP, route = { from: "home", to: "home" }; // planetAt: на какой глубине планета, route: откуда и куда летим
let codeUntil = 0, noticed = -1; // до какого времени в домике мерцает экран, на какой указатель смотрит Шуша
// Сброшенная табличка встречается в полёте. Видно только изнанку, поэтому надпись не нужна
const stray = new THREE.Mesh(slab(board(1.7, 0.76, 0.07), 0.12), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));
stray.add(new THREE.Mesh(dyed(new THREE.BoxGeometry(0.085, 1.4, 0.05).translate(0, -0.15, 0.085), "#6b4021"), stray.material));
stray.visible = false;
rig.add(stray);
const warp = createWarp(renderer, space.hole, quality);

// ---------- Состояния: intro → pull (засасывает) → home ⇄ about, между ними перелёты dive и rise ----------
let phase = "intro";
let time = 0, pulled = 0, homeAt = 0, landed = -9, swallowed = false;
let pointing = false, nodding = false;
let mood = null; // sleep: спит, purr: млеет, sulk: отвернулся, stars: смотрит на звёзды
let trip = 0, rate = 1, fall = 0, speedy = 0, popped = -9, passed = false; // trip: секунды перелёта, rate: его темп, fall: насколько опустилась камера
const inFlight = () => phase === "dive" || phase === "rise" || phase === "ride" || phase === "leap";
const onPlanet = () => phase === "about" || phase === "experience" || phase === "job" || phase === "stack";
const atHome = () => phase === "home" || onPlanet() || inFlight(); // вступление уже позади
let fallen = -9; // когда табличка Шуши скрылась за экраном
let hanging = null, startled = -9; // hanging: где висит табличка, в пикселях
let stale = true; // тени устарели
const s = { look: { x: 0, y: 0 }, wave: 0, hop: 0, swing: 0, press: 0, open: 1, panic: 0, point: 0, nod: 0, show: 0, sleep: 0, purr: 0, turn: 0, wind: 0, kick: 0, shake: 0, back: 0, hold: 0, grip: { angle: 0.4, reach: 1 } };
const v = { hop: 0, swing: 0, press: 0 };
let blinkAt = 2, waveFrom = 0.7, waveUntil = 3.4, dropped = false, settled = 0;

// ---------- Размеры ----------
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 90);
const FIRST = name.indexOf("vadim"); // с какой буквы начинается заголовок раздела
const PLANE = 0.95; // глубина, на которой стоит имя: впереди лап, чтобы они не закрывали буквы
let view, far, job, hub, perch, guide, page, aside = 0, unit = 1; // page: разметка имени, far: то же для планеты, unit: пикселей в единице сцены, aside: насколько Шуша отошёл от середины
function applyQuality(level) {
  setFurDetail(level.fur);
  if (sun.shadow.mapSize.x !== level.shadow) {
    sun.shadow.mapSize.setScalar(level.shadow);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  resize();
}
function resize() {
  const w = innerWidth, h = innerHeight, ratio = Math.min(devicePixelRatio, quality.now.ratio);
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  space.resize(w, h, ratio, quality.now);
  warp.resize(w, h, ratio);
  const pixel = (h * ratio) / (2 * Math.tan(THREE.MathUtils.degToRad(14)));
  floor.resize(camera.aspect < 1, pixel);
  planet.resize(pixel);
  place();
}
// Расставляет камеру, имя и таблички под размер окна
function place() {
  const w = innerWidth, h = innerHeight, narrow = camera.aspect < 1;
  stale = true;
  if (!atHome()) {
    const d = narrow ? Math.max(13, 5.1 / (camera.aspect * 0.4987)) : 14.8 * Math.max(1, 1.45 / camera.aspect);
    view = { x: narrow ? 0.12 : 0.5, y: narrow ? 0.2 : -0.08, d, high: 2.5 };
  } else {
    page = title();
    // Рядом с Шушей всегда должна поместиться табличка: на узком экране он мельче и стоит левее
    const tall = w <= 600, least = tall ? 150 : 200, wide = tall ? 1.35 : 1.65;
    const most = Math.min((w - 18 - least) / 2.45, (w - 18) / (2.45 + wide)) * 3.15;
    const high = Math.max(120, Math.min(page.top - 84, h * 0.6, most));
    const body = high / 3.15, width = Math.max(least, body * wide);
    view = { x: 0, y: 1.1, d: (3.15 * h) / (0.4987 * high), high: 0.25 };
    unit = h / (0.49866 * (view.d - PLANE));
    // Планета: Шуша посередине, над ним заголовок, по бокам помещаются домик и ёлки
    const tallness = Math.max(9.2, 6.8 / camera.aspect), d = tallness / 0.49866;
    far = { d, x: w / 2, top: h * (narrow ? (h < 700 ? 0.66 : 0.7) : 0.765), unit: h / (0.49866 * (d - PLANE)) };
    const name = page.spots.slice(FIRST), from = name[0], span = (page.spots.at(-1) + page.size * 0.85 - from) / page.size;
    const size = Math.min(h * 0.16, (w * (narrow ? 0.66 : 0.8)) / span), line = (narrow ? 92 : 102) + size * 0.8;
    far.under = line + size * (flags.newYear ? 0.17 : 0.06) + 8; // отсюда начинается подпись под именем
    far.left = w / 2 - (span * size) / 2;
    letters.layout(page.spots.map((x) => (x - page.x) / unit), (page.top - page.line) / unit, page.size / unit, PLANE, {
      first: FIRST, em: size / far.unit, line: (far.top - line) / far.unit, wide: Math.min(2.7, (w / far.unit) * 0.36),
      spots: name.map((x) => (((x - from) / page.size - span / 2) * size) / far.unit),
    });
    post.layout(plantPost(w, h));
    // Остановка: справа (а на телефоне снизу) остаётся место для рассказа
    const floor = h * (narrow ? 0.44 : 0.765), back = far.d * clamp((3 * far.unit) / (floor - 160), 1, 1.2); // над головой должна влезть реплика
    job = { x: narrow ? w / 2 : w * 0.3, top: floor, d: back, unit: h / (0.49866 * (back - PLANE)) };
    plantDeck(w, h);
    // Башня с Шушей наверху: над головой остаётся место для реплики
    const base = h * (narrow ? 0.515 : 0.87), tiny = (base - (narrow ? (h < 700 ? 126 : 146) : h < 480 ? 92 : 148)) / (blocks.tall + 3.2);
    perch = { d: h / (0.49866 * tiny) + PLANE, x: narrow ? w / 2 : w * 0.3, top: base, unit: tiny };
    layHub(w, h, narrow);
    layGuide(w, h, narrow);
    if (dressed) planet.root.scale.setScalar(sized(dressed));
    sign.root.position.z = PLANE;
    const want = Math.min(page.x + 1.25 * body, w - 12 - width) + width / 2;
    const x = Math.min(page.x + letters.stand((want - page.x) / unit) * unit, w - 8 - width / 2);
    aside = -clamp(page.x + 1.25 * body - (x - width / 2), 0, Math.max(0, page.x - 1.2 * body - 6)) / body;
    placard.layout((x - page.x) / unit, PLANE, width / unit, tall, aside);
  }
}

// Точка склона планеты, которая на экране лежит в (px, py) пикселях от лап Шуши
function onSnow(px, py, at, h) {
  const K = h / 0.49866, eye = view.y + view.high;
  let z = 2.5, x = 0, y = 0;
  for (let i = 0; i < 12; i++) {
    x = (px * (at.d - z)) / K;
    y = eye - (at.d - z) * (eye / (at.d - PLANE) + py / K);
    z = lerp(z, Math.sqrt(Math.max(0.2, RADIUS * RADIUS - x * x - (y + RADIUS) ** 2)), 0.7);
  }
  return new THREE.Vector3(x, y, z);
}
// Столб с указателями: справа от Шуши, а на узком экране прямо перед ним. Считаем от экрана, чтобы везде влез
function plantPost(w, h) {
  const K = h / 0.49866, low = h - far.top, ball = (RADIUS * K) / far.d;
  const side = camera.aspect >= 1, u = side ? Math.min(h * 0.112, 125, (w / 2 - 14) / 4.95) : Math.min((w / 2 - 8) / 2.35, (low - 26) / 3.15, 90); // пикселей в единице столба
  const px = side ? 2.75 * u : 0, py = side ? ball - Math.sqrt(Math.max(0, ball * ball - px * px)) + 0.6 * u : low - 26 + 0.1 * u;
  const { x, y, z } = onSnow(px, py, far, h);
  return { x, y, z, scale: (u * (far.d - z)) / K, tilt: side ? 0.05 : 0 };
}

// Текущая привязка сцены к странице: в полёте плавно переходит от одного места к другому
const frame = { x: 0, top: 0, d: 0, unit: 1 };
function settleFrame() {
  const spots = { home: { x: page.x, top: page.top, d: view.d }, about: far, experience: hub, job, last: job, stack: perch }, a = spots[route.from], b = spots[route.to];
  const k = route.from === route.to ? 1 : clamp((fall - DEPTH[route.from]) / (DEPTH[route.to] - DEPTH[route.from]), 0, 1);
  frame.x = lerp(a.x, b.x, k);
  frame.top = lerp(a.top, b.top, k);
  frame.d = lerp(a.d, b.d, k);
  frame.unit = innerHeight / (0.49866 * (frame.d - PLANE));
}
// Куда повесить табличку: слева от Шуши, посередине свободного места. under: низ шапки сайта, caption: где подпись под именем
function hangAt(under, caption) {
  const room = frame.x + ((phase === "home" ? aside - 1.3 : -1.3) * innerHeight) / (0.49866 * frame.d) - 16, free = phase === "about" ? Math.min(far.left, caption.left) - 34 : Infinity; // на планете не залезает на заголовок и подпись
  const width = Math.min(clamp(room * 0.74, 220, 620), Math.max(170, free)), high = width * SIGN.ratio;
  return {
    width, high, x: Math.min(16 + Math.max(room, width) / 2, Math.max(16, free - width + 16) + width / 2),
    // Сбоку от подписи не влезла: висит под ней
    y: Math.max(under + width * SIGN.hang + high / 2, under + (frame.top - under) * 0.4, free < 170 ? caption.bottom + 24 + high / 2 : 0),
  };
}

// ---------- Указатель ----------
const pointer = { x: 0, y: 0 };
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const body = new THREE.Box3(new THREE.Vector3(-1.1, 0, -0.9), new THREE.Vector3(1.1, 2.8, 1));
const stands = () => phase === "home" || onPlanet(); // стоит на месте, можно трогать
const onName = (event) => [(event.clientX - frame.x) / frame.unit, (frame.top - event.clientY) / frame.unit];
function hits(event) {
  if (phase !== "intro" && !stands()) return false;
  ndc.set((event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / innerHeight) * 2);
  ray.setFromCamera(ndc, camera);
  ray.ray.origin.x -= phase === "home" ? aside : 0;
  ray.ray.origin.y += fall - (phase === "stack" ? ground() : 0);
  return ray.ray.intersectsBox(body);
}
// Кубик под мышкой, -1: мимо
let touched = -1;
function cubeAt(event) {
  if (phase !== "stack" || event.target !== canvas) return -1;
  ndc.set((event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / innerHeight) * 2);
  ray.setFromCamera(ndc, camera);
  return blocks.pick(ray.ray);
}
function feel(index) {
  if (index === touched) return;
  touched = index;
  blocks.hover(index);
  onBlock("over", blocks.cubes[index]?.key);
}
// Первый тычок выбирает этаж, второй выдвигает кубик, третий роняет башню
function prod(index) {
  const { key, floor, pulled } = blocks.cubes[index];
  if (blocks.selected !== floor) return onBlock("floor", key, floor);
  if (reduced.matches) return;
  if (!pulled) { blocks.pull(index); v.swing += 4; return onBlock("warn"); }
  feel(-1);
  if (blocks.yank(index)) onBlock("yank");
}
addEventListener("pointermove", (event) => {
  pointer.x = (event.clientX / innerWidth) * 2 - 1;
  pointer.y = 1 - (event.clientY / innerHeight) * 2;
  const shushaHit = hits(event);
  if (phase === "stack") {
    const cube = shushaHit ? -1 : cubeAt(event);
    canvas.style.cursor = shushaHit || cube >= 0 ? "pointer" : "";
    if (event.pointerType === "mouse") { feel(cube); onStroke(shushaHit && event.target === canvas); }
    return;
  }
  if (stands()) letters.hover(...(shushaHit ? [0, 99] : onName(event)));
  if (stands() && event.pointerType === "mouse") onStroke(shushaHit && event.target === canvas);
  canvas.style.cursor = shushaHit || (stands() && letters.pick(...onName(event))) ? "pointer" : "";
});
document.documentElement.addEventListener("pointerleave", () => { pointer.x = pointer.y = 0; letters.hover(0, 99); onStroke(false); feel(-1); });
canvas.addEventListener("click", (event) => {
  const hit = hits(event);
  if (hit && stands()) onPoke();
  if (phase === "stack" && !hit) { const cube = cubeAt(event); if (cube >= 0) prod(cube); return; }
  if (reduced.matches) return;
  if (!hit) {
    const letter = stands() && letters.pick(...onName(event));
    if (letter) { letters.flip(letter); if (phase === "home") onFlip(); }
    return;
  }
  if (s.hop > 0.5) return;
  if (mood === "sulk") { v.swing += 4; return; } // обиженный только плечом дёргает
  v.hop = 4.2;
  v.press = 7;
  v.swing += (Math.random() < 0.5 ? -1 : 1) * 5;
  waveFrom = time;
  waveUntil = time + 1.8;
});

// Приземлился: на снегу идёт волна, на главной буквы подпрыгивают кто как
function land(speed) {
  landed = time;
  if (onPlanet()) thump(Math.min(0.2, speed * 0.03));
  else if (phase === "intro") floor.ripple(time, Math.min(0.36, speed * 0.085));
  else if (phase === "home") letters.land(Math.min(1, speed / 9), aside);
}

// Ударил лапами: на планете взлетает снег, а башня качается
function thump(power) {
  if (dressed === "stack" && blocks.height) blocks.thud(power * 0.9);
  else planet.hit(time, power, false);
}
const sized = (where) => (where === "experience" ? hub.hill : where === "stack" ? HILL : 1);

// ---------- Перелёт ----------
const away = new THREE.Vector3(); // где Шуша в полёте относительно камеры
const bury = -0.24; // на такой высоте он торчит из сугроба вверх ногами
function dive(dt) {
  const was = trip, at = (moment) => was < moment && trip >= moment;
  trip += dt * rate;
  if (at(0.001)) { v.press += 8; v.swing += 4; }
  if (at(0.34)) letters.land(0.9, aside);
  if (at(0.62)) onFly("off");
  const jump = trip - 0.34, float = smootherstep(trip, 0.85, 1.35), end = clamp((trip - 1.86) / (HIT - 1.86), 0, 1);
  // Сигает с букв на зрителя, уходит вниз из кадра, и камера ныряет следом
  away.set(aside, 0, 0);
  if (jump > 0) away.set(aside * Math.max(0, 1 - jump), 5.4 * jump - 8.2 * jump * jump, Math.min(2.4, jump * 4.2));
  const deep = planet.ground + bury;
  away.lerp(spare.set(Math.sin(trip * 4) * 0.22, 0.95 + Math.sin(trip * 6) * 0.1 + smoothstep(trip, 1.55, 1.9) * 1.3, 1.7), float);
  away.lerp(spare.set(0, deep, 0), end * end);
  s.wind = damp(s.wind, jump > 0.1 && trip < HIT ? 1 : 0, 10, dt);
  fall = DROP * smootherstep(trip, 0.62, 2.2);
  if (!stray.visible && placard.gone && trip > 0.9 && trip < 1.8) stray.visible = true;
  if (stray.visible) {
    const u = (trip - 0.95) / 0.95;
    stray.position.set(lerp(2.6, 3.4, u) * Math.min(1, camera.aspect * 0.8), lerp(-4, 7, u), 0.4);
    stray.rotation.set(0.35, 2.8 + u * 0.5, u * 3.4 - 1);
    stray.scale.setScalar(1.15);
    if (u >= 1) stray.visible = false;
    if (u > 0.22 && !passed) { passed = true; onFly("board"); }
  }
  if (at(HIT)) {
    v.swing += 8;
    letters.land(0.8, 0);
    s.wind = 0;
    planet.hit(time, 1, true);
    post.pop(false);
    rate = 1; // долетел быстро, но в сугробе торчит как следует
  }
  s.kick = damp(s.kick, trip > HIT + 0.12 ? 1 : 0, 14, dt);
  if (at(OUT)) {
    popped = time;
    s.kick = 0;
    v.hop = 6;
    s.hop = 0.01;
    planet.hit(time, 0.8, false);
    arrive("about");
  }
}
// Доска идёт змейкой наискосок, носом туда, куда смотрит стрелка. lead: насколько он уже катит, climb: 1 вниз, -1 вверх
const SLOPE = 0.42, SPEED = 15;
const deck = {
  from: new THREE.Vector3(), turn: new THREE.Quaternion(), size: 1, planted: new THREE.Vector3(), scale: 1,
  flat: new THREE.Quaternion(), upright: new THREE.Quaternion(), kick: 0, sway: 0, pitch: 0, lead: 0, wave: 0,
};
const spare = new THREE.Vector3(), tilt = new THREE.Euler(), surface = new THREE.Euler(0, 0, 0, "ZYX"), whirl = new THREE.Quaternion(), axis = new THREE.Vector3(0, 0, 1);
const flow = new THREE.Vector3(), tail = new THREE.Vector3(); // куда сносит снежный след и где хвост доски
const dock = new THREE.Vector3(), dockTurn = new THREE.Quaternion();
function surf(lead, climb) {
  const { way } = rider, at = (trip - 0.5) * 5, wave = Math.sin(at) * lead, carve = Math.cos(at) * lead;
  away.x += way * (wave * 0.3 - lead * 0.2);
  away.y += wave * 0.42;
  deck.lead = lead;
  deck.wave = wave;
  deck.pitch = -way * (climb * SLOPE * lead - carve * 0.24);
  deck.flat.setFromEuler(surface.set(-0.8 + wave * 0.32, way * carve * 0.16, deck.pitch));
  flow.set(-way * Math.cos(SLOPE), climb * Math.sin(SLOPE), 0).multiplyScalar(SPEED * Math.max(lead, 0.6)); // след сносит и после остановки, чтобы не висел в воздухе
}
function spray(dt, power = deck.lead) {
  const { root } = rider;
  tail.set(-rider.way * rider.W * 0.42, -0.2, -0.04).applyQuaternion(root.quaternion).multiplyScalar(root.scale.x).add(root.position);
  trail.step(dt, tail, power, flow, deck.wave);
}
// Где сейчас относительно камеры то, что стоит на глубине depth
const shiftX = (depth) => slant * (depth - fall), shiftY = (depth) => fall - depth;
// Высота под лапами: верх башни или снег, холмик трассы меньше планеты
const ground = () => (dressed === "stack" && blocks.height ? BASE + blocks.height : planet.ground * planet.root.scale.x);
const round = () => (route.from === "stack" || route.to === "stack" ? 7 : 4.4); // насколько отойти вперёд, чтобы облететь планету
// Прежнее место уже скрылось, нового ещё не видно: переодеваем планету. share: какая доля пути пройдена
function swap(share) {
  const { from, to } = route;
  if (to !== "home" && planetAt !== DEPTH[to] && (fall - DEPTH[from]) / (DEPTH[to] - DEPTH[from]) > share) dressPlanet(to);
}

// Вернётся ли стрелка на столб у домика: только та, что там и висела
const docks = () => route.from === "job" && route.to === "about" && rider === boards[stop];
// Вверх: на главную, к домику или к началу трассы
function rise(dt) {
  const was = trip, at = (moment) => was < moment && trip >= moment;
  trip += dt * rate;
  const { from, to } = route, home = to === "home", riding = from === "job", low = ground(), { root } = rider;
  if (at(0.001)) v.press += 8;
  if (at(0.3)) thump(0.6);
  const up = trip - 0.3;
  away.set(0, low, 0);
  if (up > 0) {
    away.y = lerp(low, 0.35, smootherstep(up, 0, 0.4)) + (riding ? 0 : Math.sin(up * 9) * 0.06) + smoothstep(up, 0.75, 1.1);
    away.z = 1.4 * Math.sin(Math.min(1, up / 1.1) * Math.PI);
  }
  if (home) away.x = aside * smootherstep(up, 0.3, 1.1);
  else away.z += round() * smootherstep(trip, 0.55, 0.9) * (1 - smootherstep(trip, 1.16, 1.4)); // планета пролетает за спиной
  s.wind = damp(s.wind, up > 0 && trip < 1.2 ? (riding ? 0.8 : -0.35) : 0, 10, dt);
  fall = lerp(DEPTH[from], DEPTH[to], smootherstep(trip, 0.36, 1.36));
  swap(0.35);
  if (riding) {
    // Улетает на стрелке. К домику она встаёт обратно на столб, а в других местах под конец отваливается
    surf(smootherstep(trip, 0.25, 0.55) * (1 - smootherstep(trip, 1.05, 1.32)), -1);
    const on = smootherstep(trip, 0.02, 0.38), off = docks() ? smootherstep(trip, 1.08, LIFT) : 0, drop = docks() ? 0 : Math.max(0, trip - 1.08);
    root.visible = true;
    root.position.copy(deck.from).lerp(spare.copy(away).setY(away.y - 0.12).setZ(away.z + 0.45), on);
    root.position.y += Math.sin(on * Math.PI) * 0.25 - drop * drop * 70;
    root.quaternion.copy(deck.turn).slerp(deck.flat, on);
    root.scale.setScalar(lerp(deck.size, deck.scale * 1.3, on));
    if (drop) root.rotateZ(drop * 6);
    if (off > 0) {
      post.whereIs(stop, dock, dockTurn, spare);
      const size = spare.x;
      dock.y += fall;
      root.position.lerp(dock, off);
      root.position.y += Math.sin(off * Math.PI) * 0.5;
      root.quaternion.slerp(dockTurn, off).multiply(whirl.setFromAxisAngle(axis, off * Math.PI * 2));
      root.scale.setScalar(lerp(root.scale.x, size, off));
    }
    spray(dt, off > 0 || drop ? 0 : deck.lead);
  }
  if (trip < LIFT) return;
  // Дальше он просто падает на буквы, как в первый раз, или на макушку планеты
  arrive(to);
  s.hop = Math.max(0.01, away.y - (home ? 0 : ground()));
  if (riding && docks()) post.spin(stop); // стрелка вернулась на столб
  v.hop = -1;
}

// Верхом на стрелке к остановке. Стрелка срывается со столба у домика, с планетки на трассе или со столбика «дальше»
const RIDE = 2.75;
function ride(dt) {
  const was = trip, at = (moment) => was < moment && trip >= moment, { from } = route, { root } = rider;
  trip += dt;
  if (at(0.001)) { v.press += 8; if (from === "about") post.spin(stop); }
  if (at(0.3)) {
    if (from === "about") {
      post.whereIs(stop, deck.from, deck.turn, spare);
      deck.size = spare.x;
      deck.from.y += fall;
      post.take(stop);
    }
    if (from === "home") letters.land(0.9, aside);
    else thump(0.5);
  }
  const up = smootherstep(trip, 0.3, 0.9), end = clamp((trip - 2.36) / (RIDE - 2.36), 0, 1);
  away.set(from === "home" ? aside : 0, from === "home" ? 0 : ground(), 0);
  away.lerp(spare.set(0, 0.95, 1.5), up);
  away.y += Math.sin(clamp((trip - 0.3) / 0.6, 0, 1) * Math.PI) * 0.9;
  // Облетает планету спереди, а не насквозь: вниз ту, с которой уехал, вверх ту, к которой приехал
  if (uphill) away.z += 4.4 * smootherstep(trip, 1.2, 1.6) * (1 - smootherstep(trip, 2.1, 2.5));
  else if (from !== "home") away.z += round() * smootherstep(trip, 0.4, 0.75) * (1 - smootherstep(trip, 1.1, 1.6));
  surf(smootherstep(trip, 0.6, 1) * (1 - smootherstep(trip, 2.15, 2.5)), uphill ? -1 : 1);
  fall = lerp(DEPTH[from], DEPTH.job, smootherstep(trip, 0.5, 2.5));
  swap(0.5);
  away.lerp(spare.set(0, ground(), 0), end * end);
  away.y += Math.sin(end * Math.PI) * 0.7;
  s.wind = damp(s.wind, trip > 0.5 && trip < 2.4 ? 0.8 : 0, 9, dt);
  // Доска: к лапам, под лапами, а на посадке соскакивает и втыкается в снег
  if (trip >= 0.3) {
    const on = smootherstep(trip, 0.3, 0.82), off = smootherstep(trip, 2.34, RIDE + 0.02);
    root.visible = true;
    root.position.copy(deck.from).lerp(spare.copy(away).setY(away.y - 0.12).setZ(away.z + 0.45), on);
    root.position.y += Math.sin(on * Math.PI) * -0.7;
    root.position.lerp(spare.copy(deck.planted).setY(deck.planted.y + shiftY(DEPTH.job)), off);
    root.position.y += Math.sin(off * Math.PI) * 0.9;
    root.position.z += Math.sin(off * Math.PI) * 0.8;
    root.quaternion.copy(deck.turn).slerp(deck.flat, on).slerp(deck.upright, off).multiply(whirl.setFromAxisAngle(axis, (1 - on) * Math.PI * 2 + off * Math.PI * 2));
    root.scale.setScalar(lerp(deck.size, deck.scale, on) * (1 + 0.3 * on * (1 - off)));
  }
  spray(dt);
  if (at(RIDE)) {
    touchdown(0.8);
    deck.kick = 3.2;
    arrive("job");
  }
}
function touchdown(power) {
  v.press += 9;
  v.swing += 5;
  landed = time;
  thump(power);
}

// Прыжок вниз: к началу трассы или на башню
const LEAP = 1.9;
function leap(dt) {
  const was = trip, at = (moment) => was < moment && trip >= moment, home = route.from === "home";
  trip += dt;
  if (at(0.001)) { v.press += 8; v.swing += 4; }
  if (at(0.3)) { if (home) letters.land(0.9, aside); else thump(0.6); }
  const jump = clamp((trip - 0.3) / 0.6, 0, 1), far = smootherstep(jump, 0, 1), end = clamp((trip - 1.5) / (LEAP - 1.5), 0, 1);
  away.set(home ? aside * (1 - jump) : 0, lerp(home ? 0 : ground(), 1.2, far) + Math.sin(jump * Math.PI) * 1.2, 1.4 * far);
  if (!home) away.z += round() * smootherstep(trip, 0.4, 0.75) * (1 - smootherstep(trip, 1, 1.45));
  fall = lerp(DEPTH[route.from], DEPTH[route.to], smootherstep(trip, 0.5, 1.75));
  swap(0.55);
  away.lerp(spare.set(0, ground(), 0), end * end);
  s.wind = damp(s.wind, trip > 0.4 && trip < 1.7 ? 0.9 : 0, 10, dt);
  if (trip < LEAP) return;
  touchdown(0.7);
  arrive(route.to);
}

// ---------- Трасса: холмик Шуши, лыжня и четыре планетки со стрелками ----------
const deckScale = (board) => 1.45 * Math.min(1, 1.6 / board.W); // длинная надпись помельче
// Точка на глубине z, которая на экране видна в пикселе (px, py), когда камера стоит у места at
function under(at, px, py, z, h) {
  const K = h / 0.49866, eye = view.y + view.high;
  return new THREE.Vector3(((px - at.x) * (at.d - z)) / K, eye - (at.d - z) * (eye / (at.d - PLANE) + (py - at.top) / K), z);
}
function layHub(w, h, narrow) {
  const K = h / 0.49866, u = narrow ? Math.min(w * 0.225, h * 0.105) : Math.min(h * 0.165, w * 0.105), r = u * 0.47; // u: пикселей в единице доски, r: радиус планетки
  const base = narrow ? job : far;
  hub = { d: base.d, unit: base.unit, x: w * (narrow ? 0.5 : 0.23), top: h * (narrow ? 0.4 : 0.62), hill: narrow ? 0.26 : 0.42 };
  const cells = narrow ? [[0.27, 0.6], [0.72, 0.665], [0.27, 0.775], [0.72, 0.84]] : h < 480 ? [[0.56, 0.52], [0.84, 0.58], [0.57, 0.82], [0.84, 0.88]] : [[0.56, 0.46], [0.84, 0.54], [0.57, 0.78], [0.84, 0.86]];
  const depth = PLANE + 0.14, near = (hub.d - depth) / K;
  hub.slots = boards.slice(0, STOPS).map((board, i) => {
    const px = cells[i][0] * w, py = cells[i][1] * h, wide = board.W * u, high = board.H * u, small = (r * (hub.d - PLANE)) / K;
    minis[i].position.copy(under(hub, px, py - r, PLANE - small, h));
    minis[i].size = small / RADIUS;
    return { at: under(hub, px, py + r * 0.15, depth, h), scale: u * near, lean: [0.04, -0.03, -0.05, 0.03][i], x: px - wide / 2, y: py - r - u * 0.62, w: wide, h: r + u * 0.62 + high / 2 + 8 };
  });
  // Лыжня: из-под холмика через все планетки и дальше за край
  const back = PLANE - 1.6, ball = RADIUS * hub.hill * hub.unit;
  const points = [[hub.x + (narrow ? 0 : ball * 0.5), hub.top + ball], ...cells.map(([x, y]) => [x * w, y * h + r * 0.2]), [w * (narrow ? 0.3 : 1.12), h * (narrow ? 1.06 : 1.02)]];
  track.lay(new THREE.CatmullRomCurve3(points.map(([x, y]) => under(hub, x, y, back, h)), false, "centripetal").getSpacedPoints(track.count - 1), (u * 0.12 * (hub.d - back)) / K);
}
// Столбик на остановке: куда дальше и обратно ко всей трассе. На узком экране вместо него кнопки
function layGuide(w, h, narrow) {
  guide = null;
  if (narrow) return;
  const K = h / 0.49866, u = Math.min(h * 0.112, 125, w * 0.075), ball = (RADIUS * K) / job.d, px = 2.0 * u;
  const at = onSnow(px, ball - Math.sqrt(Math.max(0, ball * ball - px * px)) + 0.5 * u, job, h);
  guide = { at, scale: (u * (job.d - at.z)) / K };
}
function guideSlot(i) {
  const high = 1.06 + (i === ALL ? 0 : i === AHEAD[site] && site ? 1.16 : 0.58), { at, scale } = guide, { way } = boards[i];
  return { x: at.x + way * 0.36 * scale, y: at.y + high * scale, z: at.z + 0.14 * scale, scale: scale * (i === ALL ? 0.92 : 1), lean: i === ALL ? -0.04 : 0.04 };
}
let buried = 0;
function poseBoards(dt, t) {
  const close = Math.abs(fall - planetAt) < GAP * 0.95, x = shiftX(planetAt), y = shiftY(planetAt);
  map.visible = close && dressed === "experience";
  const job = close && dressed === "job";
  buried = damp(buried, planet.playing ? 1 : 0, 9, dt); // на время игры стрелки уезжают под снег
  const sunk = 1 - buried;
  map.position.set(x, y, 0);
  pole.visible = job && Boolean(guide) && sunk > 0.02;
  if (pole.visible) { pole.position.set(guide.at.x + x, guide.at.y + y - (site && site < STOPS - 1 ? 0 : 0.56) * guide.scale * sunk, guide.at.z); pole.scale.setScalar(guide.scale * sunk); }
  boards.forEach((board, i) => {
    const { root } = board;
    board.glow = damp(board.glow, over === i && stands() ? 1 : 0, 10, dt);
    if (map.visible && i < STOPS) minis[i].scale.setScalar(minis[i].size * (1 + board.glow * 0.1));
    const flies = board === rider && ((phase === "rise" && route.from === "job") || (phase === "ride" && trip >= 0.3));
    if (!flies) {
      const planted = job && board === plaque, slot = map.visible && i < STOPS ? hub.slots[i] : job && guide && (i === ALL || i === AHEAD[site] || i === BEHIND[site]) ? guideSlot(i) : null;
      root.visible = (planted || Boolean(slot)) && (!job || sunk > 0.02);
      if (!root.visible) return;
      if (planted) {
        root.position.copy(deck.planted);
        root.quaternion.copy(deck.upright);
        root.rotateZ(deck.sway);
        root.scale.setScalar(deckScale(board));
      } else {
        root.position.copy(slot.at ?? slot);
        root.position.z += board.glow * 0.15;
        root.rotation.set(0, board.way * 0.06, slot.lean + board.glow * Math.sin(t * 9) * 0.02);
        root.scale.setScalar(slot.scale * (1 + board.glow * 0.07));
      }
      if (job && sunk < 1) { root.scale.multiplyScalar(sunk); root.position.y -= buried * 0.8; }
      root.position.x += x;
      root.position.y += y;
    }
    board.light(t, flies || (job && board === plaque) ? 1 : 0.7 + board.glow * 0.5);
  });
}

// Где воткнётся доска: в снег перед Шушей
function plantDeck(w, h) {
  const u = job.unit, spot = onSnow(camera.aspect < 1 ? 0.3 * u : -0.12 * u, 1.2 * u, job, h);
  deck.planted.copy(spot).setY(spot.y + 0.36);
  deck.upright.setFromEuler(tilt.set(-0.12, 0.08, 0.05));
}
function dressPlanet(where) {
  planetAt = DEPTH[where];
  dressed = where;
  if (where === "job") { site = stop; plaque = rider; }
  planet.dress(where === "job" ? site : where === "about" ? -1 : -2, where === "stack");
  planet.root.scale.setScalar(sized(where));
  if (where === "stack") blocks.reset();
  post.root.visible = where === "about";
}
function arrive(where) {
  phase = where;
  route = { from: where, to: where };
  fall = DEPTH[where];
  slant = deck.lead = 0;
  if (where === "home") dressed = null; else dressPlanet(where);
  if (where === "about") post.take(-1);
  speedy = s.wind = 0;
  stray.visible = false;
  if (where === "home") { floor.lamp.intensity = 0; floor.lamp.position.set(0, 0, 0); }
  stale = true;
  onArrived(where);
}
// Глубины перед полётом. Всё, что стоит рядом, переезжает вместе с камерой, поэтому на экране ничего не сдвигается
// Возвращает место, откуда летим: с остановки на остановку это "last"
// Назад по трассе едем вверх, поэтому прежнее место отодвигаем вниз
function chart(from, to) {
  let here = from;
  if (from === "job" && to === "job") {
    here = "last";
    if (uphill) DEPTH.last = DEPTH.job + GAP;
    else { DEPTH.last = DEPTH.job; DEPTH.job += GAP; }
  } else if (to === "home" || to === "about") { if (from === "experience" || from === "job" || from === "stack") DEPTH[from] = DEPTH[to] + GAP; }
  else if (from === "job") DEPTH.job = DEPTH[to] + GAP;
  else DEPTH[to] = DEPTH[from] + GAP;
  fall = DEPTH[here];
  if (here !== "home") planetAt = fall;
  return here;
}
// Стрелка, на которой полетит, и откуда её взять. Если её не видно, прилетит из-за края
function saddle(board) {
  const { root } = (rider = board);
  deck.scale = deckScale(board);
  if (root.visible) { deck.from.copy(root.position); deck.turn.copy(root.quaternion); deck.size = root.scale.x; }
  else { deck.from.set(-board.way * 5, -5, 0.5); deck.turn.identity(); deck.size = deck.scale; }
}

// ---------- Кадр ----------
function step(dt, still) {
  time += dt;
  if (phase === "pull") pulled += dt;
  const before = fall;
  if (phase === "dive") dive(dt);
  else if (phase === "rise") rise(dt);
  else if (phase === "ride") ride(dt);
  else if (phase === "leap") leap(dt);
  else trail.step(dt, tail, 0, flow, 0);
  if (inFlight()) { gone.y += fall - before; gone.x -= slant * (fall - before); }
  // Башня рухнула: Шуша летит вниз. Собирается: он подпрыгивает, и под него въезжает этаж
  if (dressed === "stack") {
    const before = ground(), news = phase === "stack" ? blocks.step(dt) : "";
    s.hop = Math.max(0, s.hop - (ground() - before));
    if (news === "fall") { v.hop = 1.6; planet.hit(time, 0.9, false); }
    if (news === "hop") { v.hop = 5.4; s.hop = Math.max(s.hop, 0.01); v.press += 2; }
    if (phase === "stack") s.wind = damp(s.wind, blocks.falling && s.hop > 0.3 ? 1 : 0, 10, dt);
    if (news) onBlock(news);
  }
  // Воткнутая доска дрожит и затихает
  deck.kick += (-deck.sway * 190 - deck.kick * 8) * dt;
  deck.sway += deck.kick * dt;
  if (dt > 0) speedy = damp(speedy, Math.abs(fall - before) / dt, 18, dt);
  if (onPlanet() || fall) { planet.code(time < codeUntil); planet.step(dt); post.step(dt); }
  s.shake = phase === "about" && time - popped > 0.85 && time - popped < 1.6 ? Math.sin(((time - popped - 0.85) / 0.75) * Math.PI) : 0;
  if (phase === "about" && time - popped > 0.8) planet.settle();
  // За табличкой Шуша следит глазами всю дорогу сверху вниз, иначе смотрит на мышку
  const eye = { x: pointer.x, y: clamp(pointer.y - 0.2, -1, 1) }, quick = hanging ? 11 : 6;
  if (hanging) {
    const y = -hanging.high + (hanging.y + hanging.high) * sign.at;
    eye.x = (hanging.x / innerWidth) * 2 - 1;
    eye.y = clamp((hanging.y - y) / hanging.y, -0.3, 1) * 1.9 + 0.1;
  }
  s.wave = damp(s.wave, !still && !pointing && mood !== "sulk" && time > waveFrom && time < waveUntil ? 1 : 0, 7, dt);
  s.point = damp(s.point, pointing ? 1 : 0, 8, dt);
  s.nod = damp(s.nod, nodding ? 1 : 0, 10, dt);
  // Встал на буквы, отдышался и достаёт свою табличку
  if (phase === "home" && dropped && s.hop === 0 && (settled += dt) > (still ? 0 : 0.35)) placard.start(still);
  if ((phase === "home" || placard.flying) && placard.step(dt)) {
    onPlaced();
    if (!still) { letters.poke(placard.x); v.press += 4; }
    waveFrom = time + 0.35;
    waveUntil = time + 2.4;
  }
  const hand = phase === "home" ? placard.hand : "";
  s.back = damp(s.back, hand === "reach" ? 1 : 0, 12, dt);
  s.hold = damp(s.hold, hand === "hold" ? 1 : 0, 14, dt);
  if (hand && !hanging) {
    eye.x = placard.hand === "reach" ? 1.1 : clamp((placard.grip.x - aside) * 0.6, 0.3, 1.1);
    eye.y = placard.hand === "reach" ? -0.5 : clamp(placard.grip.y - 1.1, -0.8, 0.6);
  }
  // Провожает улетающую табличку взглядом и ещё немного смотрит ей вслед
  if (phase === "home" && (placard.flying || time - fallen < 1) && !hanging) {
    eye.x = placard.flying ? clamp((placard.root.position.x - aside) * 0.6, 0.5, 1.1) : 0.9;
    eye.y = placard.flying ? clamp((placard.root.position.y - 1.1) * 0.7, -1.4, 0.6) : -1.4;
  }
  if (over >= 0 && onPlanet() && !hanging) [eye.x, eye.y] = phase === "job" ? [1, -0.25] : camera.aspect < 1 ? [boards[over].way * 0.5, -1] : [[0.75, 0.1], [1.1, 0], [0.75, -0.6], [1.1, -0.6]][over];
  if (planet.playing) { const target = planet.target?.mesh.position; [eye.x, eye.y] = target ? [clamp(target.x * 0.55, -1.1, 1.1), clamp((target.y - 1.6) * 0.4, -0.6, 1)] : [0, 0.6]; }
  if (onPlanet() && noticed >= 0 && !hanging) [eye.x, eye.y] = noticed >= words.length - 1 ? [-1.1, -0.35] : camera.aspect < 1 ? [noticed % 2 ? 0.4 : -0.4, -1] : [1.05, 0.15 - noticed * 0.2]; // последний указатель ведёт к домику
  let calm = quick;
  if (phase === "dive") { eye.x = stray.visible && passed ? 0.9 : 0; eye.y = trip < 0.4 ? -0.6 : trip < 1.5 ? 0.35 : 0; } // поглядывает на зрителя и на табличку
  if (phase === "rise") [eye.x, eye.y] = route.from === "job" ? [rider.way * 0.9, 0.5] : [0, 1];
  if (phase === "leap") { eye.x = trip < 1 || camera.aspect < 1 ? 0 : 0.9; eye.y = trip < 0.4 ? -0.6 : 0.2; }
  if (phase === "ride") {
    // Сначала на стрелку, потом вперёд
    eye.x = trip < 0.4 ? (camera.aspect < 1 ? 0 : 1) : rider.way;
    eye.y = trip < 0.4 ? (route.from === "about" ? 0.1 : -0.3) : -0.3;
  }
  if (mood && !hanging) {
    [eye.x, eye.y] = { sleep: [0.25, -0.7], purr: [0, 0.1], sulk: [0, 0], stars: [-0.7, 1.15] }[mood];
    calm = mood === "sulk" ? 6 : 2.5;
  }
  const lean = (key, name, rate) => { const to = mood === name ? 1 : 0; s[key] = still ? to : damp(s[key], to, rate, dt); };
  lean("sleep", "sleep", mood === "sleep" ? 2 : 16);
  lean("purr", "purr", 7);
  lean("turn", "sulk", 7);
  s.look.x = damp(s.look.x, phase === "pull" ? 0 : eye.x, calm, dt);
  s.look.y = damp(s.look.y, phase === "pull" ? 0.35 : s.point > 0.05 ? -0.5 : eye.y, calm, dt);
  s.show = damp(s.show, hanging && sign.shown && time - startled > 0.4 ? 1 : 0, 6, dt); // сначала вздрогнул, потом показывает
  if (phase !== "dive") s.kick = damp(s.kick, phase === "leap" && trip > 0.5 && trip < 1.6 ? 0.22 : 0, 8, dt); // в прыжке лапки болтаются
  s.panic = damp(s.panic, (phase === "pull" && pulled > 0.35) || (phase === "dive" && trip > 1.7) || time - startled < 0.35 || (phase === "stack" && blocks.falling) ? 1 : 0, 9, dt);

  // Табличка ждёт, пока Шуша встанет на буквы. Повисла: он вздрагивает и что-то говорит
  if (atHome() && (still || time - homeAt > 1.7) && sign.step(dt, still)) {
    if (!still) {
      startled = time;
      v.swing -= 6;
      v.press -= 3;
      if (s.hop === 0 && !inFlight()) v.hop = 2.7;
    }
    onSign(sign.shown.index);
  }

  // На главной Шуша ждёт за кадром, пока встанут буквы, и падает на них
  if (phase === "home" && !dropped) {
    s.hop = still ? 0 : 7;
    v.hop = 0;
    if (still || time - homeAt > 0.95) {
      dropped = true;
    }
  } else if (inFlight()) {
    s.hop = v.hop = 0;
  } else {
    v.hop -= 15 * dt;
    s.hop += v.hop * dt;
  }
  if (s.hop < 0) {
    if (v.hop < -1.5) {
      land(-v.hop);
      if (v.hop < -6) { v.press = 9; v.swing += 6; }
    }
    s.hop = 0;
    v.hop = v.hop < -1.5 ? Math.min(2.6, -v.hop * 0.32) : 0;
  }
  letters.step(dt * (inFlight() ? rate : 1));
  v.swing += (-s.swing * 70 - v.swing * 4.5) * dt;
  s.swing += v.swing * dt;
  v.press += (-s.press * 160 - v.press * 12) * dt;
  s.press += v.press * dt;

  if (time > blinkAt + 0.17) blinkAt = time + 2.4 + Math.random() * 3.4;
  s.open = still ? 1 : 1 - 0.92 * Math.sin(clamp((time - blinkAt) / 0.17, 0, 1) * Math.PI);
  if (phase === "pull" || inFlight()) s.open = 1;
}

// Всё, кроме снега: оно летит само, без искажения
const others = scene.children.filter((o) => o.isPoints || o === shusha.root).concat(floor.root.children.filter((o) => o !== floor.bank));
const shown = [];
function show(on) {
  others.forEach((o, i) => {
    if (on) o.visible = shown[i];
    else { shown[i] = o.visible; o.visible = false; }
  });
}

const target = new THREE.Vector3(), foot = new THREE.Vector3();
function draw(dt, still) {
  const t = still ? 0 : time;
  const p = phase === "pull" ? pulled : -1;
  const shake = p > 0 ? smoothstep(p, 0.2, 1.4) * (1 - smoothstep(p, 2.5, 3)) * 0.05 : 0;
  if (atHome()) settleFrame();
  rig.position.y = -fall;
  const deep = atHome() ? frame.d : view.d, thud = phase === "dive" && trip > HIT ? Math.max(0, 1 - (trip - HIT) / 0.35) * 0.09 : 0;
  camera.position.set(
    view.x + pointer.x * 0.3 + Math.sin(p * 47) * shake, view.y - fall + view.high + pointer.y * 0.12 + Math.sin(p * 61) * shake + Math.sin(time * 70) * thud, deep);
  camera.lookAt(view.x, view.y - fall, 0);
  camera.updateMatrixWorld();

  shusha.update(t, s);
  if (atHome()) {
    space.update(t, dt, pointer, still, { size: 0, stars: still ? 1 : smoothstep(time - homeAt, 0.1, 1.6), fall, rush: Math.min(11, speedy * Math.hypot(1, slant) * (slant ? 0.14 : 0.17)), gone: gone.y, side: gone.x, slant });
    poseBoards(dt, t);
    trail.draw();
    // Ставим Шушу ровно на буквы, где бы они ни были на странице
    // Пока не упал, ждёт за кадром: буквы под ним ещё только вылетают снизу
    shusha.root.visible = dropped;
    const root = shusha.root;
    root.position.x = aside;
    root.position.z = root.rotation.x = root.rotation.z = 0;
    if (phase === "home") { if (dropped) root.position.y += letters.under(aside); }
    else if (onPlanet()) {
      // Выпрыгнул из сугроба: доворачивается с головы на лапы и отряхивается
      const u = still ? 1 : clamp((time - popped) / 0.62, 0, 1);
      root.position.x = phase === "stack" ? blocks.sway : 0;
      root.position.y += ground() + bury * (1 - u) ** 2 - fall;
      root.rotation.x = u < 1 ? Math.PI * (1 + smoothstep(u, 0, 1)) : 0;
    } else {
      root.position.copy(away);
      root.position.y -= fall;
      if (phase === "dive") {
        // Кувыркается и входит в сугроб головой
        const over = smootherstep(trip, 1.7, 2.14);
        root.rotation.x = over * Math.PI;
        root.rotation.z = Math.sin((trip - 0.5) * 4.2) * 0.4 * s.wind * (1 - over);
        root.rotation.y += Math.sin((trip - 0.5) * 2.6) * 0.5 * s.wind * (1 - over);
      } else if (phase === "ride" || (phase === "rise" && route.from === "job")) {
        // Стоит на доске боком, как на сноуборде, и кренится в повороты
        root.rotation.y += rider.way * 0.6 * deck.lead;
        root.rotation.z = deck.pitch * 0.6 - rider.way * deck.wave * 0.16;
      } else if (phase === "leap") root.rotation.z = Math.sin(trip * 5) * 0.16 * s.wind;
      else root.rotation.z = Math.sin(trip * 8) * 0.06 * -s.wind;
    }
    planet.root.position.set(shiftX(planetAt), -planetAt, 0);
    planet.root.visible = Boolean(dressed) && Math.abs(fall - planetAt) < DROP * 0.66;
    blocks.root.visible = planet.root.visible && dressed === "stack";
    if (blocks.root.visible) { blocks.root.position.set(shiftX(planetAt), BASE - planetAt, 0); blocks.pose(t, dt); }
    if (planet.root.visible) { planet.update(t, floor.lamp); post.pose(t); if (dressed === "experience" || dressed === "stack") floor.lamp.intensity = 0; }
    placard.pose(letters.under(placard.x));
    s.grip.angle = Math.atan2(placard.grip.x - aside - 0.86, 1.1 - placard.grip.y);
    s.grip.reach = clamp(Math.hypot(placard.grip.x - aside - 0.86, 1.1 - placard.grip.y) / 0.62, 1, 1.6);
    // Между главной и планетой буквы летят следом, а на развилке и у работы их нет: остались там, откуда улетели
    const named = [route.from, route.to].filter((place) => place === "home" || place === "about"), anchor = named.length === 1 ? DEPTH[named[0]] : fall;
    letters.root.visible = named.length > 0 && Math.abs(fall - anchor) < 14;
    letters.root.position.x = shiftX(anchor);
    if (letters.root.visible) letters.pose(t, anchor);
    sign.pose(t);
    camera.clearViewOffset();
    foot.set(0, -fall, PLANE).project(camera);
    camera.setViewOffset(innerWidth, innerHeight,
      ((foot.x + 1) / 2) * innerWidth - frame.x,
      ((1 - foot.y) / 2) * innerHeight - frame.top, innerWidth, innerHeight);
    if (placard.flying) {
      foot.copy(placard.root.position);
      foot.y += placard.reach;
      if (still || foot.project(camera).y < -1) { placard.remove(); stale = true; if (!still) fallen = time; }
    }
  } else {
    const swelling = p < 0 ? 0 : smoothstep(p, 0, 1.6);
    const collapse = p < 0 ? 0 : clamp((p - 2.55) / 0.5, 0, 1) ** 3;
    space.update(t, dt, pointer, still, {
      size: (1 + swelling * 0.16) * (1 - collapse), boost: swelling,
      flash: p < 0 ? 0 : smoothstep(p, 2.82, 3.05) * (1 - smoothstep(p, 3.05, 3.65)) * 1.3,
    });
    target.set(space.hole.value.x, space.hole.value.y, 0.5).unproject(camera).sub(camera.position);
    target.multiplyScalar((-11 - camera.position.z) / target.z).add(camera.position);
    floor.update(t, p, target);
    const root = shusha.root;
    root.position.x = root.position.z = root.rotation.z = root.rotation.x = 0;
    root.position.y += floor.under(t);
    if (p > 0) {
      // Упирается, потом отрывается от снега и летит последним
      root.rotation.x = -0.22 * smoothstep(p, 0.3, 1.1);
      root.rotation.z = Math.sin(p * 23) * 0.03 * smoothstep(p, 0.3, 0.9);
      const u = clamp((p - 1.25) / 1.35, 0, 1), e = u ** 3;
      root.position.lerp(target, e);
      root.position.y += Math.sin(Math.min(1, u * 1.5) * Math.PI) * 0.5;
      root.rotation.z += u * u * 4.2;
      root.scale.multiplyScalar(Math.max(0.001, 1 - e));
      root.visible = u < 1;
    }
  }

  renderer.setRenderTarget(null);
  renderer.setClearColor(0x000000, 1);
  renderer.clear();
  renderer.render(space.backdrop, camera);
  if (p > 0) {
    // Снег стекает в дыру картинкой, а Шуша и вещи летят поверх сами
    const u = clamp((p - 0.6) / 2, 0, 1);
    if (u < 1) {
      show(false);
      warp.render(scene, camera, 2.6 * u ** 2.4, 1.5 * u * u);
      show(true);
    }
    floor.bank.visible = false;
    renderer.shadowMap.needsUpdate = u < 1; // тени для снега на следующий кадр
    renderer.clearDepth();
    renderer.render(scene, camera);
    floor.bank.visible = true;
  } else {
    // Тени пересчитываем, только когда кто-то шевелится
    renderer.shadowMap.needsUpdate = stale || (dressed === "stack" && blocks.busy) || (dressed === "job" && (planet.busy || Math.abs(buried - (planet.playing ? 1 : 0)) > 0.002)) || (phase === "about" && post.busy) || (phase === "home" && letters.busy) || (phase === "intro" || s.hop < 4) && ( s.hop > 0 || Math.abs(s.press) > 0.01 || s.wave > 0.01 || s.point > 0.01 || (s.show > 0.01 && s.show < 0.99) || time - landed < 4 || inFlight() || time - popped < 2 || (s.turn > 0.01 && s.turn < 0.99) || Boolean(placard.hand) || placard.flying);
    stale = false;
    renderer.render(scene, camera);
  }
}

// ---------- Запуск ----------
await stepTo(2);
applyQuality(quality.now);
// Все шейдеры собираем заранее, чтобы по нажатию кнопки ничего не замирало
renderer.setRenderTarget(warp.target);
const bend = renderer.compileAsync(floor.bank, camera, scene);
renderer.setRenderTarget(null);
await Promise.all([bend, space.prepare(), renderer.compileAsync(warp.room, warp.lens), renderer.compileAsync(space.backdrop, camera), renderer.compileAsync(scene, camera)]);
draw(0, true);
show(false);
warp.render(scene, camera, 0, 0);
show(true);
// Один раз рисуем вообще всё, даже спрятанное: буквы и таблички потом появятся без задержки
const hidden = [];
scene.traverse((o) => { hidden.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
renderer.shadowMap.needsUpdate = true;
renderer.render(scene, camera);
for (const [o, visible, culled] of hidden) { o.visible = visible; o.frustumCulled = culled; }
stale = true;
// Ждём, пока всё правда нарисуется, и только тогда показываем сцену
const pixel = new Uint8Array(4);
gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
quality.calibrate(() => { stale = true; draw(0, true); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); });

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const still = reduced.matches, gap = now - last;
  const dt = clamp(gap / 1000, 0, 0.25);
  last = now;
  if (time > 0.5) quality.watch(gap);
  for (let rest = dt; rest > 0.0005; ) { const part = Math.min(rest, 1 / 60); step(part, still); rest -= part; }
  draw(dt, still);
  if (phase === "pull" && pulled > 3.7 && !swallowed) { swallowed = true; onSwallowed(); }
});

const spot = new THREE.Vector3();
return {
  quality,
  resize,
  hole: () => [((space.hole.value.x + 1) / 2) * innerWidth, ((1 - space.hole.value.y) / 2) * innerHeight],
  // Откуда идёт хвостик реплики и с какой стороны облачко: сбоку от лица, а на телефоне от макушки
  // left: на главной говорит влево, чтобы не закрывать табличку справа
  mouth(left) {
    const here = phase === "home" ? aside : 0, above = phase === "job" || phase === "experience" || phase === "stack"; // там справа рассказ, слева высотка, поэтому облачко над головой
    if (camera.aspect < 1 || above) spot.set(flags.newYear ? -0.25 : 0, flags.newYear ? 2.75 : 2.6, 0.3);
    else spot.set(atHome() && !left ? 0.95 : -0.98, atHome() ? 1.78 : 1.55, 0.4); // на главной повыше, под облачком стоит табличка
    if (atHome()) { spot.x += here; spot.y -= fall; }
    if (phase === "stack") spot.y += ground();
    spot.project(camera);
    return { over: above, right: atHome() && !left, x: ((spot.x + 1) / 2) * innerWidth, y: ((1 - spot.y) / 2) * innerHeight };
  },
  // Где на экране доска Шуши, чтобы положить на неё кнопку
  board() {
    const { x, y, w, h } = placard.board, low = page.top - (y + letters.under(x)) * unit;
    return { x: page.x + (x - w / 2) * unit, y: low - h * unit, w: w * unit, h: h * unit };
  },
  get caption() { return far.under; },
  // Где на экране указатели и домик (последним)
  facts() { return [...words.map((_, i) => post.corners(i)), planet.corners()].map(box); },
  // Пакет Лавки у Яндекса
  goods() { const points = planet.goods(); return points && box(points); },
  peek(on) { planet.peek(on); },
  coins() { planet.coins(); },
  // Спаффи у стартапа
  pal() { const points = planet.pal(); return points && box(points); },
  greet(on) { planet.greet(on); },
  quiz(on) { planet.quiz(on); over = noticed = -1; codeUntil = 0; },
  cheer(how) { planet.cheer(how); v.press += how === "bad" ? -3 : 4; },
  // Игра «Собери заказ»
  play(rules) {
    if (!rules) return planet.play(null);
    over = -1;
    noticed = -1;
    codeUntil = 0;
    const { caught } = rules;
    planet.play({ get pace() { return rules.pace; }, want: rules.want, tick: rules.tick, caught(kind) { const good = caught(kind); v.press += good ? 3 : -3; return good; } });
  },
  unplay() { planet.unplay(); },
  get falling() { return planet.falling.map(({ kind, mesh }) => ({ kind, ...box([mesh.getWorldPosition(new THREE.Vector3())]) })); }, // для проверок
  steer(px) { planet.steer(((px - job.x) * (job.d - 1.6) * 0.49866) / innerHeight); },
  nudge(x) { planet.nudge(x); },
  // Столбик на остановке: где на экране стрелки «дальше», «назад» и «весь опыт». null: их там нет
  ways() {
    const where = (i) => {
      if (!guide || dressed !== "job" || !(i >= 0)) return null;
      const { W, H } = boards[i], slot = guideSlot(i), points = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => new THREE.Vector3(slot.x + (a * W * slot.scale) / 2, slot.y + (b * H * slot.scale) / 2 - fall, slot.z).project(camera));
      const xs = points.map((p) => ((p.x + 1) / 2) * innerWidth), ys = points.map((p) => ((1 - p.y) / 2) * innerHeight), x = Math.min(...xs), y = Math.min(...ys);
      return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
    };
    return { next: where(AHEAD[site]), prev: where(BEHIND[site]), all: where(ALL) };
  },
  // Трасса: где на экране планетки со стрелками. aim: на какую стрелку навёлся гость, -1: ни на какую
  get stops() { return hub.slots; },
  aim(index) { over = phase !== "job" || index < 0 || index === ALL ? index : index > site ? AHEAD[site] : BEHIND[site]; },
  // Башня: какой этаж выехал, какой кубик подсвечен, уронить всю. cubes и tower: для проверок
  floor(index) { blocks.select(index); },
  cube(key) { blocks.hover(blocks.cubes.findIndex((cube) => cube.key === key)); },
  topple() {
    const low = blocks.cubes.map((_, i) => i).filter((i) => blocks.cubes[i].floor < 2);
    return phase === "stack" && s.hop < 0.02 && blocks.yank(low[Math.floor(Math.random() * low.length)]);
  },
  get cubes() { return blocks.cubes.map(({ key, floor, pos }) => ({ key, floor, ...box([pos.clone().add(blocks.root.position)]) })); },
  get tower() { return { whole: blocks.whole, height: blocks.height, hop: s.hop }; },
  // Гость навёлся на место работы, и оно оживает
  glance(on) { noticed = on ? words.length : -1; codeUntil = on ? Infinity : 0; },
  // Гость навёлся на указатель или домик, null: ушёл. Указатель «Дом» и сам домик заодно
  notice(index) {
    noticed = index ?? -1;
    const home = index >= words.length - 1;
    post.light(index === null ? -1 : home ? words.length - 1 : index);
    codeUntil = index !== null && home ? Infinity : 0;
  },
  bump(index) { if (!reduced.matches) { if (index < words.length) post.spin(index); else v.press += 3; } },
  code(seconds) { codeUntil = time + seconds; },
  shoo() {
    placard.knock();
    if (reduced.matches) return;
    letters.poke(placard.x);
    v.press += 3;
  },
  point(on) { pointing = on; },
  nod(on) { nodding = on; },
  mood(name) { mood = name; },
  // Спросонья подпрыгивает
  startle() {
    if (reduced.matches) return;
    startled = time;
    v.swing -= 8;
    if (s.hop === 0) v.hop = 3.5;
  },
  // index: номер надписи или null, когда табличка больше не нужна
  sign(index, under, caption) {
    hanging = index === null ? null : hangAt(under, caption);
    sign.show(hanging && {
      index, x: (hanging.x - frame.x) / frame.unit, top: frame.top / frame.unit, y: (frame.top - hanging.y) / frame.unit, width: hanging.width / frame.unit,
    });
  },
  // Можно ли сейчас улететь: Шуша уже стоит и свободен
  get free() { return stands() && dropped && s.hop < 0.02 && !placard.hand && !(phase === "home" && placard.flying); },
  // where: "home", "about", "experience", "stack" или "job", тогда stop: номер места. brief: полёт быстрее, сугроб тот же, now: сразу оказаться там
  travel(where, { brief = false, now = false, stop: next = stop } = {}) {
    mood = null;
    pointing = nodding = false;
    waveUntil = 0;
    trip = 0;
    passed = false;
    codeUntil = 0;
    noticed = -1;
    post.light(-1);
    over = -1;
    const from = route.to, named = (place) => place === "home" || place === "about";
    uphill = from === "job" && where === "job" && next < site;
    if (where === "job") { stop = next; saddle(boards[from !== "job" ? stop : stop === site + 1 ? AHEAD[site] : stop === site - 1 ? BEHIND[site] : stop]); }
    else if (from === "job") saddle(where === "experience" ? boards[ALL] : plaque);
    const origin = from === where && now ? from : chart(from, where);
    route = { from: origin, to: where };
    trail.clear();
    rate = from === "job" && where !== "job" ? 0.74 : brief ? 1.45 : 1; // верхом на стрелке не торопится
    // Вниз туда, куда смотрит стрелка, обратно вверх, но тоже носом вперёд
    slant = now ? 0 : where === "job" ? rider.way * (uphill ? -1.5 : 1.5) : from === "job" ? -rider.way * 1.5 : 0;
    if (where === "about") {
      if (from === "home") post.bury();
      if (from !== "home" || now) post.pop(true);
      post.take(docks() ? stop : -1);
    }
    if (from === "home") dressPlanet(where); // остальные переодевают планету на полпути
    // Буквы летят только между главной и планетой, иначе они уже стоят там, куда он вернётся
    if (named(where)) letters.go(where === "about" ? "title" : "home", now || !named(from));
    if (!now) {
      phase = where === "job" ? "ride" : (where === "experience" || where === "stack") && from !== "job" ? "leap" : where === "about" && from === "home" ? "dive" : "rise";
      return;
    }
    dropped = true;
    s.hop = v.hop = 0;
    letters.root.visible = true;
    if (placard.flying) placard.remove();
    arrive(where);
  },
  get placard() { return !placard.gone && !placard.flying; },
  pull() {
    phase = "pull";
    pulled = 0;
    waveUntil = 0;
    pointing = nodding = false;
  },
  home() {
    phase = "home";
    homeAt = time;
    dropped = false;
    settled = 0;
    s.panic = s.point = s.nod = 0;
    pointing = nodding = false;
    floor.root.visible = false;
    floor.lamp.intensity = 0;
    shusha.root.position.set(0, 0, 0);
    shusha.root.rotation.set(0, 0, 0);
    place();
    letters.enter(reduced.matches);
  },
};
}
