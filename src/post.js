import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { puff } from "./floor.js";
import { frost } from "./frost.js";
import { seeded } from "./kit.js";
import { createLights, twinkle } from "./lights.js";
import { dyed, face, plank, slab, wrap } from "./wood.js";

// Дорожный столб с указателями: от удара Шуши о сугроб вылетает из снега, стрелки крутятся и по одной встают на место
const H = 0.5, STEP = 0.58, LOW = 0.46, DEPTH = 0.11, TIP = 0.24, TAIL = 0.2; // TAIL: сколько доски заходит за столб
const { clamp, damp } = THREE.MathUtils;
const ROPE = "#0f3020";

// Доска со стрелкой, середина в нуле. way: 1 вправо, -1 влево
function arrow(W, way) {
  const r = 0.05, x = W / 2, raw = [[-x + r, 0], [x - TIP, 0], [x, H / 2], [x - TIP, H], [-x + r, H], [-x, H - r], [-x, r]];
  const points = raw.map(([a, b]) => new THREE.Vector2(a * way, b));
  return new THREE.Shape(way > 0 ? points : points.reverse());
}

const pen = document.createElement("canvas").getContext("2d");
function measure(line) {
  pen.font = '700 100px "Onest Variable", sans-serif';
  return pen.measureText(line).width / 100;
}

// words: надписи сверху вниз. Стрелки смотрят по очереди влево и вправо
export function createPost(renderer, words, { weak, newYear }, uPixel) {
  const root = new THREE.Group(), stem = new THREE.Group(), count = words.length, tall = LOW + count * STEP + 0.16;
  root.add(stem);
  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  const poles = [dyed(new THREE.CylinderGeometry(0.075, 0.09, tall + 0.6, 14).translate(0, (tall - 0.6) / 2, 0), "#6b4021")];
  if (newYear) poles.push(dyed(new THREE.SphereGeometry(0.15, 18, 12).scale(1, 0.62, 1).translate(0, tall + 0.02, 0), "#dfe8f8"));
  const pole = new THREE.Mesh(mergeGeometries(poles), wood);
  pole.castShadow = true;
  stem.add(pole);

  const arrows = words.map((word, i) => {
    const way = i % 2 ? 1 : -1, lines = wrap(word, word.length > 15 ? 2 : 1, measure), size = H * (lines.length > 1 ? 0.34 : 0.5), big = lines.length > 1 ? 1.2 : 1;
    const W = Math.max(...lines.map(measure)) * size + 0.2 + TIP + 0.1, middle = way * ((W * big) / 2 - TAIL);
    const shape = arrow(W, way), parts = [slab(shape, DEPTH)], bulbs = [];
    if (newYear) {
      parts.push(...frost([shape.getPoints()], DEPTH, seeded(31 + i), weak, 0).map((g) => g.toNonIndexed()));
      const x = W / 2 - 0.045, low = 0.045, high = H - 0.085, z = DEPTH / 2 + 0.012;
      const wire = new THREE.CatmullRomCurve3([[-x, low], [0, low], [x - TIP, low], [x - 0.03, H / 2 - 0.02], [x - TIP, high], [0, high], [-x, high], [-x, H / 2]]
        .map(([a, b]) => new THREE.Vector3(a * way, b, z)), true, "catmullrom", 0.12);
      parts.push(dyed(new THREE.TubeGeometry(wire, weak ? 40 : 90, 0.006, 5, true), ROPE));
      bulbs.push(...wire.getSpacedPoints(Math.round(W * 7.5)).slice(1));
    }
    const map = plank(Math.round((weak ? 190 : 270) * W), H / W, ({ h, print }) => {
      lines.forEach((line, n) => print(line, h * ((lines.length > 1 ? 0.585 : 0.535) + ((n - (lines.length - 1) / 2) * size * 1.1) / H), (h * size) / H));
    });
    map.offset.x = (way * (TIP - 0.1)) / 2 / W; // надпись чуть дальше от острия
    renderer.initTexture(map);
    const front = face(shape, W, H, map, DEPTH / 2 + 0.002), solid = new THREE.Mesh(mergeGeometries(parts), wood);
    solid.castShadow = true;
    const hinge = new THREE.Group(), body = new THREE.Group();
    body.position.set(middle, (-H * big) / 2, 0.1);
    body.scale.setScalar(big);
    body.add(solid, front);
    hinge.add(body);
    hinge.position.y = LOW + (count - 1 - i) * STEP + H / 2;
    stem.add(hinge);
    const lights = createLights(body, bulbs.length, weak);
    lights.size(0.36);
    return { way, W, hinge, body, solid, front, lights, bulbs, turn: 0, vt: 0, lean: 0, vl: 0, glow: 0, on: false };
  });

  const age = { uAge: { value: 99 }, uPower: { value: 0.8 }, uPixel }, dust = puff(age, newYear ? "#eef5ff" : "#b9b6bd");
  dust.scale.setScalar(0.75);
  root.add(dust);

  const DOWN = -(tall + 0.4), here = new THREE.Matrix4();
  let up = false, y = DOWN, vy = 0, t = 99, tilt = 0;
  const yaw = (a, i) => a.way * (0.1 + (i % 3) * 0.05), roll = (i) => [0.03, 0.04, -0.035, -0.02, 0.05][i % 5]; // как доска прибита
  const until = (i) => 0.75 + i * 0.14; // когда стрелка перестаёт крутиться
  return {
    root,
    // Куда палка входит в снег, размер и наклон
    layout({ x, y, z, scale, tilt: lean }) {
      root.position.set(x, y, z);
      root.scale.setScalar(scale);
      tilt = lean;
    },
    bury() {
      up = false;
      y = DOWN;
      vy = 0;
      t = 99;
      arrows.forEach((a) => Object.assign(a, { turn: 0, vt: 0, lean: 0, vl: 0, glow: 0, on: false }));
    },
    pop(still) {
      up = true;
      t = still ? 99 : 0;
      if (still) y = 0;
    },
    light(index) {
      arrows.forEach((a, i) => {
        if (i === index && !a.on) { a.vt += 2.6; a.vl += 0.9; }
        a.on = i === index;
      });
    },
    // Толкнули: стрелка делает оборот
    spin(index) { arrows[index].vt += 15; arrows[index].vl += 1.5; },
    // Копия стрелки со своей гирляндой, ноль в середине доски: на таких Шуша летает. light: время и сила огней
    copy(index) {
      const { solid, front, bulbs, way, W } = arrows[index], root = new THREE.Group(), body = new THREE.Group();
      body.position.y = -H / 2;
      body.add(solid.clone(), front.clone());
      root.add(body);
      const lights = createLights(body, bulbs.length, weak);
      lights.size(0.36);
      return {
        root, way, W, H,
        light(time, power) {
          bulbs.forEach((p, n) => lights.set(n, p, here, n, power * twinkle(time * 1.6, n, 0.25), 0.9));
          lights.flush();
        },
      };
    },
    take(index) { arrows.forEach((a, i) => { a.body.visible = i !== index; }); },
    // Где сейчас доска: место, поворот и размер в мировых координатах
    whereIs(index, position, turn, size) {
      const { body } = arrows[index];
      body.updateWorldMatrix(true, false);
      body.matrixWorld.decompose(position, turn, size);
      position.copy(body.localToWorld(size.set(0, H / 2, 0)));
      body.getWorldScale(size);
    },
    get busy() { return up && (t < 2 || arrows.some((a) => Math.abs(a.vt) > 0.02 || Math.abs(a.vl) > 0.02)); },
    step(dt) {
      if (!up) return;
      const was = t;
      t += dt;
      age.uAge.value = t;
      vy += (-y * 190 - vy * 15) * dt;
      y += vy * dt;
      arrows.forEach((a, i) => {
        const end = until(i);
        if (was < end && t >= end) { a.vt += 3.4; a.vl += 1.3; } // встала со щелчком и качнулась
        a.vt += (-Math.sin(a.turn) * 120 - a.vt * 7) * dt;
        a.turn += a.vt * dt;
        a.vl += (-a.lean * 150 - a.vl * 8) * dt;
        a.lean += a.vl * dt;
        a.glow = damp(a.glow, a.on ? 1 : 0, 9, dt);
      });
    },
    pose(time) {
      stem.visible = up && y > DOWN + 0.01;
      dust.visible = t < 1.4;
      if (!stem.visible) return;
      stem.position.y = y;
      stem.rotation.z = -tilt;
      arrows.forEach((a, i) => {
        const rest = clamp(1 - t / until(i), 0, 1);
        a.hinge.rotation.y = yaw(a, i) + a.turn + rest * rest * Math.PI * 2 * (3 + (i % 2)) * a.way;
        a.hinge.rotation.z = a.lean + roll(i);
        a.front.material.emissiveIntensity = 0.6 + a.glow * (newYear ? 0.25 : 0.6);
        a.bulbs.forEach((p, n) => a.lights.set(n, p, here, n, a.glow * twinkle(time * 1.6, n, 0.25), 0.9));
        a.lights.flush();
      });
    },
    // Углы доски в мировых координатах: по ним страница кладёт кнопку. Считаем для стоящей доски, даже если она ещё крутится
    corners(index) {
      const { body, W, hinge } = arrows[index];
      stem.position.y = 0;
      stem.rotation.z = -tilt;
      hinge.rotation.set(0, yaw(arrows[index], index), roll(index)); // следующий кадр вернёт как было
      body.updateWorldMatrix(true, false);
      return [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([a, b]) => new THREE.Vector3((a * W) / 2, b * H, 0).applyMatrix4(body.matrixWorld));
    },
  };
}
