import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { frost } from "./frost.js";
import { seeded } from "./kit.js";
import { board, dyed, face, plank, slab, wrap } from "./wood.js";

// Табличка на палке: Шуша достаёт её из-за спины и втыкает в снег рядом с собой
const DEPTH = 0.12, STICK = 0.86, SINK = 0.1;
const REACH = 0.45, SWING = 0.75, PLANT = 0.14; // секунды: тянется за спину, выносит, втыкает
const TIP = 0.55, PUSH = 4; // прогнали: сколько секунд валится назад, пока палка ещё в снегу, и как быстро разгоняется
const { clamp, lerp, smoothstep, smootherstep } = THREE.MathUtils;

// title: крупная строка, text: помельче. tall: доска повыше и поуже, для телефона
function make(renderer, { title, text }, { weak, newYear }, tall) {
  const W = tall ? 1.35 : 1.7, H = tall ? 1.14 : 0.76;
  const shape = board(W, H, 0.07), parts = [slab(shape, DEPTH)];
  if (newYear) parts.push(...frost([shape.getPoints(weak ? 4 : 10)], DEPTH, seeded(11), weak, 0).map((g) => g.toNonIndexed()));
  parts.forEach((g) => g.translate(0, STICK, 0));
  parts.push(dyed(new THREE.BoxGeometry(0.085, STICK + H * 0.7, 0.05).translate(0, (STICK + H * 0.7) / 2, -DEPTH / 2 - 0.02), "#6b4021"));
  const map = plank(weak ? 512 : 1024, H / W, ({ w, h, wide, print }) => {
    const top = wrap(title, tall ? 2 : 1, wide), rest = wrap(text, tall ? 3 : 2, wide);
    const fit = (lines) => (w * 0.84) / Math.max(...lines.map(wide));
    // Кегль по ширине, но чтобы все строки влезли и по высоте, под снежной шапкой
    const big = Math.min(fit(top), (h * 0.74) / (1.12 * top.length + 0.8 * (0.35 + 1.2 * rest.length))), small = Math.min(big * 0.8, fit(rest));
    const gap = small * 0.35, high = big * 1.12 * top.length + gap + small * 1.2 * rest.length;
    let y = h * 0.535 - high / 2;
    for (const line of top) { print(line, y + big * 0.56, big); y += big * 1.12; }
    y += gap;
    for (const line of rest) { print(line, y + small * 0.6, small); y += small * 1.2; }
  });
  renderer.initTexture(map);
  const front = face(shape, W, H, map, DEPTH / 2 + 0.002);
  front.position.y = STICK;
  const group = new THREE.Group();
  group.add(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 })), front);

  return { group, W, H };
}

export function createPlacard(renderer, words, options) {
  const root = new THREE.Group(), kinds = [false, true].map((tall) => make(renderer, words, options, tall));
  root.visible = false;
  root.add(...kinds.map((k) => k.group));
  let { W, H } = kinds[0];

  // Путь: из-за спины, в обход бока и вперёд, на своё место
  const path = new THREE.CubicBezierCurve3(new THREE.Vector3(0.15, 0.35, -1.15), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3());
  const grip = new THREE.Vector3();
  const middle = new THREE.Vector3(), arm = new THREE.Vector3();
  let t = -1, size = 1, tilt = 0, speed = 0, calm = false;
  let fly = -1, gone = false; // fly: сколько секунд назад её прогнали

  return {
    root, grip,
    get x() { return path.v3.x; },
    // Чем занята лапа: "reach" тянется за спину, "hold" держит, "" свободна
    get hand() { return t < 0 || t > REACH + SWING + PLANT + 0.12 ? "" : t < REACH ? "reach" : "hold"; },
    // from: где стоит Шуша
    layout(x, z, width, tall, from) {
      kinds.forEach((k, i) => { k.group.visible = i === +tall; });
      ({ W, H } = kinds[+tall]);
      size = width / W;
      const out = Math.max(x * 1.2, from + 1.9);
      path.v0.x = from + 0.15;
      path.v1.set(out, 0.5, -1.3);
      path.v2.set(Math.max(x + 0.2, from + 1.5), 0.95, z);
      path.v3.set(x, 0.42, z);
    },
    start(still) {
      if (t >= 0) return;
      calm = still;
      t = still ? REACH + SWING + PLANT - 1e-4 : 0;
    },
    get flying() { return fly >= 0 && !gone; },
    get gone() { return gone; },
    get reach() { return (STICK + H) * size; },
    // Доска без палки, в единицах сцены: середина по x, низ, ширина и высота
    get board() { return { x: path.v3.x, y: (STICK - SINK) * size, w: W * size, h: H * size }; },
    knock() { if (t > REACH + SWING + PLANT && fly < 0) fly = 0; },
    // Улетела за экран: убираем модель из памяти
    remove() {
      gone = true;
      root.removeFromParent();
      root.traverse(({ geometry, material }) => { geometry?.dispose(); material?.map?.dispose(); material?.dispose(); });
    },
    // Возвращает true в тот миг, когда палка вошла в снег
    step(dt) {
      if (t < 0 || gone) return false;
      if (fly >= 0) fly += dt;
      const was = t, end = REACH + SWING + PLANT;
      t += dt;
      speed += (-tilt * 190 - speed * 7) * dt;
      tilt += speed * dt;
      if (was >= end || t < end) return false;
      speed = calm ? 0 : 2.6;
      return true;
    },
    // ground: высота снега под палкой
    pose(ground) {
      root.visible = t > REACH && !gone;
      if (!root.visible) return;
      const u = clamp((t - REACH) / SWING, 0, 1), e = smootherstep(u, 0, 1), down = clamp((t - REACH - SWING) / PLANT, 0, 1) ** 2;
      path.getPoint(e, root.position);
      root.position.y = lerp(root.position.y, -SINK * size, down) + ground * e;
      root.scale.setScalar(size * lerp(0.6, 1, smoothstep(u, 0, 0.6)));
      root.rotation.set(0, lerp(1.3, 0, e), lerp(-0.9, 0, smoothstep(u, 0.1, 1)) + tilt);
      // Держит за ближний край доски
      grip.set(-W * 0.46, STICK + H * 0.4, 0).multiply(root.scale).applyEuler(root.rotation).add(root.position);
      if (fly < 0) return;
      // Валится назад вокруг палки, потом отрывается от снега, зависает в невесомости и уходит вниз, кувыркаясь
      const tip = Math.min(fly, TIP), free = fly - tip, turn = -0.5 * PUSH * tip * tip, spin = PUSH * TIP;
      const heart = (STICK + H * 0.3) * size; // вокруг этой точки крутится в полёте
      root.rotation.set(turn, 0, tilt);
      middle.set(0, heart, 0).applyEuler(root.rotation).add(root.position);
      const push = heart * spin;
      middle.x += free * 0.22;
      middle.z -= (push * Math.cos(turn) * (1 - Math.exp(-0.9 * free))) / 0.9;
      middle.y += push * Math.sin(turn) * free * Math.exp(-6 * free) + 0.75 * size * (1 - Math.exp(-2.6 * free)) - 2.6 * Math.max(0, free - 0.7) ** 2;
      root.rotation.set(turn - spin * 0.75 * free - spin * 0.25 * (1 - Math.exp(-free)), free * 0.3, tilt + free * 0.35);
      root.position.copy(middle).sub(arm.set(0, heart, 0).applyEuler(root.rotation));
    },
  };
}
