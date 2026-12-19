import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { add, blanket, drawn, group, paint } from "./kit.js";
import { createLights, twinkle } from "./lights.js";
import { LOGOS } from "./logos.js";
import { FLOORS } from "./skills.js";
import { board } from "./wood.js";

// Башня из деревянных кубиков с логотипами. Ноль группы: снег под нижним этажом
const { damp, clamp, smootherstep } = THREE.MathUtils;
const CELL = 0.7, SIDE = 0.67, HIGH = 0.68, DEEP = 0.24; // шаг, сам кубик, высота этажа, насколько башня стоит впереди Шуши
const SHIFT = [0, 0.08, -0.1, 0.06, -0.05], SLIDE = 0.5, PULL = 0.35;
const FALL = 13, REBUILD = 2.5, BEAT = 0.48; // тяжесть, через сколько секунд собирается обратно, сколько на этаж

const dark = (hex) => { const c = new THREE.Color(hex); return c.r * 0.21 + c.g * 0.72 + c.b * 0.07 < 0.42; };

// Все логотипы на одной картинке, по клетке на кубик
function sheet(keys, grid, px) {
  return drawn(grid * px, grid * px, (ctx) => keys.forEach((key, i) => {
    const [, color, path] = LOGOS[key], ink = dark(color) ? "#ffffff" : "#16140f";
    ctx.save();
    ctx.translate((i % grid) * px, Math.floor(i / grid) * px);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, px, px);
    ctx.fillStyle = ink;
    if (path) {
      const full = key === "javascript" || key === "typescript", size = px * (full ? 1 : 0.64);
      ctx.translate((px - size) / 2, (px - size) / 2);
      ctx.scale(size / 24, size / 24);
      if (full) { ctx.fillRect(0, 0, 24, 24); ctx.fillStyle = color; } // у них логотип и есть весь квадрат
      ctx.fill(new Path2D(path));
    } else {
      // У SQL своей марки нет: бочонок базы и подпись
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `800 ${px * 0.3}px "Onest Variable", sans-serif`;
      ctx.fillText("SQL", px / 2, px * 0.73);
      for (const n of [2, 1, 0]) {
        const y = px * (0.2 + n * 0.12);
        for (const [tint, dy, rx, ry] of [[color, 0.03, 0.22, 0.085], [ink, 0, 0.2, 0.068]]) {
          ctx.fillStyle = tint;
          ctx.beginPath();
          ctx.ellipse(px / 2, y + px * dy, px * rx, px * ry, 0, 0, 7);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }));
}

export function createBlocks({ newYear, weak }) {
  const root = group(null);
  root.visible = false;
  const cubes = FLOORS.flatMap((floor, f) => floor.cubes.map(([key], i) => ({
    key, floor: f, yaw: Math.sin(f * 7 + i * 4) * 0.035,
    home: new THREE.Vector3((i - (floor.cubes.length - 1) / 2) * CELL + SHIFT[f], (f + 0.5) * HIGH, DEEP + Math.sin(f * 3 + i * 5) * 0.015),
    pos: new THREE.Vector3(), turn: new THREE.Quaternion(), from: new THREE.Vector3(), fromTurn: new THREE.Quaternion(),
    vel: new THREE.Vector3(), spin: new THREE.Vector3(), free: false, out: 0, pulled: false, glow: 0,
  })));
  const count = cubes.length, grid = Math.ceil(Math.sqrt(count)), tall = FLOORS.length * HIGH;

  // ---------- Что рисуем: дерево, наклейки с логотипами, снег и гирлянда ----------
  const wood = new THREE.InstancedMesh(new RoundedBoxGeometry(SIDE, SIDE, SIDE, weak ? 2 : 4, 0.065), paint("#ffffff", { roughness: 0.7 }), count);
  const F = 0.53, shape = new THREE.ShapeGeometry(board(F, F, 0.075), 6).translate(0, -F / 2, SIDE / 2 + 0.003), { position, uv } = shape.attributes;
  for (let n = 0; n < position.count; n++) uv.setXY(n, position.getX(n) / F + 0.5, position.getY(n) / F + 0.5);
  const sides = mergeGeometries([0, 1, 2, 3].map((n) => shape.clone().rotateY((n * Math.PI) / 2)).concat([-1, 1].map((n) => shape.clone().rotateX((n * Math.PI) / 2))));
  sides.setAttribute("aCell", new THREE.InstancedBufferAttribute(new Float32Array(cubes.flatMap((_, i) => [(i % grid) / grid, 1 - (Math.floor(i / grid) + 1) / grid])), 2));
  const map = sheet(cubes.map((cube) => cube.key), grid, weak ? 160 : 256);
  const sticker = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.14, roughness: 0.5 });
  sticker.onBeforeCompile = (shader) => {
    const cell = (name) => `${name} = aCell + (${name} * 0.97 + 0.015) / ${grid.toFixed(1)};`;
    shader.vertexShader = "attribute vec2 aCell;\n" + shader.vertexShader.replace("#include <uv_vertex>", `#include <uv_vertex>\n${cell("vMapUv")}\n${cell("vEmissiveMapUv")}`);
  };
  const logos = new THREE.InstancedMesh(sides, sticker, count);
  wood.castShadow = wood.receiveShadow = logos.receiveShadow = true;
  wood.frustumCulled = logos.frustumCulled = false;
  root.add(wood, logos);
  const grain = cubes.map((_, i) => new THREE.Color("#c48a54").multiplyScalar(0.86 + ((i * 7) % 5) * 0.06)), tone = new THREE.Color();

  const edge = (f, side) => SHIFT[f] + (side * FLOORS[f].cubes.length * CELL) / 2;
  const snow = [], strings = [];
  if (newYear) {
    // Снег лежит на уступах, где этаж шире верхнего соседа
    FLOORS.forEach((_, f) => {
      if (FLOORS[f + 1]) for (const side of [-1, 1]) {
        const w = side * (edge(f, side) - edge(f + 1, side)) - 0.05;
        if (w < 0.14) continue;
        const cap = add(root, blanket(w - 0.06, SIDE - 0.1, 0.13), paint("#e6eefb", { roughness: 0.9 }));
        snow.push({ cap, f, x: edge(f, side) - side * (w / 2 + 0.02) });
      }
    });
    // Провода висят на этажах и выезжают вместе с ними
    for (const f of [0, 2, 4]) {
      const a = edge(f, -1) + 0.05, b = edge(f, 1) - 0.05, waves = FLOORS[f].cubes.length, points = [];
      for (let n = 0; n <= waves * 8; n++) points.push(new THREE.Vector3(a + ((b - a) * n) / (waves * 8), HIGH * (f + 1) - 0.01 - Math.abs(Math.sin((n / 8) * Math.PI)) * 0.075, 0));
      const path = new THREE.CatmullRomCurve3(points), wire = add(root, new THREE.TubeGeometry(path, waves * 16, 0.008, 5), paint("#0f3020"));
      wire.castShadow = false;
      strings.push({ f, wire, spots: path.getSpacedPoints(waves * 3) });
    }
  }
  const lamps = createLights(root, strings.reduce((sum, s) => sum + s.spots.length, 0), weak), at = new THREE.Matrix4();
  lamps.size(0.42);

  // ---------- Состояние: stand, shake, fall, build ----------
  let mode = "stand", clock = 0, built = FLOORS.length, beat = -1, selected = -1, hovered = -1, lean = 0, leaning = 0, radius = 8, told = false, still = 0;
  const slide = FLOORS.map(() => 0);
  const matrix = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), axis = new THREE.Vector3(), quat = new THREE.Quaternion(), part = new THREE.Quaternion(), euler = new THREE.Euler();
  const goalPos = new THREE.Vector3(), goalTurn = new THREE.Quaternion(), apart = new THREE.Vector3(), box = new THREE.Box3(), meet = new THREE.Vector3();
  const spread = (a, b) => a + Math.random() * (b - a);

  // Где кубик стоит в целой башне: с учётом выехавшего этажа и наклона
  function stand(cube, pos, turn) {
    pos.copy(cube.home);
    pos.z += slide[cube.floor] + cube.out;
    pos.x -= pos.y * lean;
    turn.setFromEuler(euler.set(0, cube.yaw, lean));
  }
  function release(cube, x, y, z) {
    cube.free = true;
    cube.vel.set(x, y, z);
    cube.spin.set(spread(-6, 6), spread(-4, 4), spread(-6, 6));
  }
  // Простая физика: падают на шар планеты, ложатся на грань и расталкивают друг друга
  function tumble(dt) {
    for (const cube of cubes) {
      if (!cube.free) continue;
      const { pos, vel, spin, turn } = cube, speed = spin.length();
      vel.y -= FALL * dt;
      pos.addScaledVector(vel, dt);
      if (speed > 0.01) turn.premultiply(quat.setFromAxisAngle(axis.copy(spin).divideScalar(speed), speed * dt));
      const e = matrix.makeRotationFromQuaternion(turn).elements, rows = [e[1], e[5], e[9]];
      const low = (SIDE / 2) * rows.reduce((sum, n) => sum + Math.abs(n), 0), ground = Math.sqrt(Math.max(1, radius * radius - pos.x * pos.x - pos.z * pos.z)) - radius + 0.03;
      if (pos.y < ground + low) {
        pos.y = ground + low;
        vel.y = vel.y < -1.2 ? -vel.y * 0.3 : 0;
        const drag = Math.exp(-5 * dt);
        vel.x *= drag;
        vel.z *= drag;
        spin.multiplyScalar(Math.exp(-9 * dt));
        const n = rows.reduce((best, v, i) => (Math.abs(v) > Math.abs(rows[best]) ? i : best), 0);
        axis.set(e[n * 4], e[n * 4 + 1], e[n * 4 + 2]).multiplyScalar(Math.sign(rows[n]));
        turn.premultiply(part.identity().slerp(quat.setFromUnitVectors(axis, up), 1 - Math.exp(-9 * dt)));
      }
      const far = Math.hypot(pos.x, pos.z);
      if (mode === "fall" && clock > 0.2 && far < 1.4 && pos.y < 2.4) { // середину оставляем Шуше
        const push = ((1.4 - far) * 9 * dt) / Math.max(0.1, far);
        pos.x += pos.x * push;
        pos.z += pos.z * push;
      }
      if (Math.abs(pos.x) > 3.1) { pos.x = Math.sign(pos.x) * 3.1; vel.x *= -0.3; }
      pos.z = clamp(pos.z, -1.8, 2.2);
    }
    for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) {
      const a = cubes[i], b = cubes[j];
      if (!a.free || !b.free) continue;
      const gap = apart.subVectors(a.pos, b.pos).length();
      if (gap > 0.01 && gap < 0.74) { apart.multiplyScalar(((0.74 - gap) * 0.35) / gap); a.pos.add(apart); b.pos.sub(apart); }
    }
  }
  function yank(index) {
    if (mode !== "stand") return false;
    mode = "shake";
    clock = 0;
    release(cubes[index], spread(-0.6, 0.6), 1.6, 5);
    return true;
  }
  function reset() {
    mode = "stand";
    built = FLOORS.length;
    clock = lean = leaning = still = 0;
    hovered = beat = -1;
    for (const cube of cubes) { cube.free = cube.pulled = false; cube.out = 0; stand(cube, cube.pos, cube.turn); }
  }
  // Цвета нужны до первой сборки шейдеров, иначе кадр замрёт, когда башня впервые покажется
  for (let i = 0; i < count; i++) { wood.setColorAt(i, grain[i]); logos.setColorAt(i, tone.setScalar(0.62)); }
  reset();

  return {
    root, cubes, yank, reset,
    get height() { return built * HIGH; },
    get sway() { return mode === "stand" || mode === "shake" ? -lean * tall : 0; },
    tall,
    get whole() { return mode === "stand"; },
    get falling() { return mode === "shake" || (mode === "fall" && clock < 0.8); },
    get busy() { return mode !== "stand" || still < 0.6; }, // двигается, тени пора обновить
    set radius(value) { radius = value; },
    select(floor) { selected = floor; still = 0; for (const cube of cubes) cube.pulled = false; },
    get selected() { return selected; },
    hover(index) { hovered = index; },
    pull(index) { cubes[index].pulled = true; leaning += 0.5; still = 0; },
    thud(power) { leaning += (Math.random() < 0.5 ? -1 : 1) * power; still = 0; },
    // Кубик под лучом, -1: мимо
    pick(ray) {
      let best = -1, near = Infinity;
      if (mode === "stand") cubes.forEach((cube, i) => {
        box.setFromCenterAndSize(goalPos.copy(cube.pos).add(root.position), apart.setScalar(CELL));
        const far = ray.intersectBox(box, meet) ? meet.distanceTo(ray.origin) : Infinity;
        if (far < near) { near = far; best = i; }
      });
      return best;
    },
    // Возвращает, что случилось за кадр: "fall", "fell", "build", "hop", "built"
    step(dt) {
      let news = "";
      clock += dt;
      still += dt;
      slide.forEach((value, f) => { slide[f] = damp(value, mode === "stand" && f === selected ? SLIDE : 0, 9, dt); });
      if (mode === "shake") lean = Math.sin(clock * 19) * 0.07 * Math.min(1, clock / 0.35);
      else if (mode === "stand") {
        leaning += (-lean * 210 - leaning * 7) * dt;
        lean += leaning * dt;
        if (Math.abs(lean) > 0.0008) still = 0;
      }
      for (const cube of cubes) {
        cube.out = damp(cube.out, cube.pulled && mode === "stand" ? PULL : 0, 10, dt);
        if (!cube.free && mode !== "build") stand(cube, cube.pos, cube.turn);
      }
      if (mode === "shake" && clock > 0.55) {
        mode = "fall";
        clock = built = 0;
        told = false;
        news = "fall";
        for (const cube of cubes) if (!cube.free) release(cube, (Math.sign(cube.home.x) || 1) * spread(0.5, 2.4) + cube.home.x * 0.7, spread(-0.5, 2), spread(-0.6, 2.6));
      }
      if (mode === "shake" || mode === "fall") tumble(dt);
      if (mode === "fall") {
        if (!told && clock > 1.25) { told = true; news = "fell"; }
        if (clock > REBUILD) {
          mode = "build";
          clock = lean = leaning = 0;
          beat = -1;
          slide.fill(0);
          news = "build";
          for (const cube of cubes) { cube.free = cube.pulled = false; cube.out = 0; cube.from.copy(cube.pos); cube.fromTurn.copy(cube.turn); }
        }
      } else if (mode === "build") {
        const now = Math.floor(clock / BEAT), inside = clock - now * BEAT;
        if (now !== beat && now < FLOORS.length) { beat = now; news = "hop"; } // Шуша подпрыгивает, под него въезжает этаж
        if (inside > 0.22) built = Math.max(built, Math.min(now + 1, FLOORS.length));
        for (const cube of cubes) {
          const k = smootherstep(clock - cube.floor * BEAT, -0.2, 0.26);
          stand(cube, goalPos, goalTurn);
          cube.pos.copy(cube.from).lerp(goalPos, k);
          cube.pos.y += Math.sin(k * Math.PI) * 0.4;
          cube.turn.copy(cube.fromTurn).slerp(goalTurn, k);
        }
        if (now >= FLOORS.length) {
          mode = "stand";
          built = FLOORS.length;
          leaning = 0.4;
          clock = still = 0;
          news = "built";
        }
      }
      return news;
    },
    pose(t, dt) {
      cubes.forEach((cube, i) => {
        cube.glow = damp(cube.glow, i === hovered ? 1 : cube.floor === selected && mode === "stand" ? 0.6 : 0, 12, dt);
        matrix.compose(cube.pos, cube.turn, one.setScalar(1 + cube.glow * 0.05));
        wood.setMatrixAt(i, matrix);
        logos.setMatrixAt(i, matrix);
        wood.setColorAt(i, tone.copy(grain[i]).multiplyScalar(0.8 + cube.glow * 0.8));
        logos.setColorAt(i, tone.setScalar(0.62 + cube.glow * 0.75));
      });
      for (const mesh of [wood, logos]) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      const whole = mode === "stand" ? Math.min(1, clock * 3 + 0.001) : 0;
      for (const { cap, f, x } of snow) {
        cap.visible = whole > 0;
        cap.position.set(x - HIGH * (f + 1) * lean, HIGH * (f + 1) - 0.01, DEEP + slide[f]);
        cap.scale.y = whole || 0.001;
      }
      let n = 0;
      for (const { f, wire, spots } of strings) {
        wire.visible = whole > 0;
        wire.position.set(-HIGH * (f + 1) * lean, 0, DEEP + SIDE / 2 + 0.03 + slide[f]);
        at.setPosition(wire.position);
        for (const spot of spots) { lamps.set(n, spot, at, n, whole ? twinkle(t, n) : 0, whole ? 0.75 : 0.001); n++; }
      }
      lamps.flush();
    },
  };
}
