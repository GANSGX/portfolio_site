import * as THREE from "three";
import { add, blanket, group, paint, weld } from "./kit.js";
import { createLights, twinkle } from "./lights.js";
import { badge, VIOLET, YOLK } from "./spaffy.js";

// Места работы на планете: ракета стартапа, палатка фрилансера, ратуша с часами. Высотка лежит в tower.js
// У всех одно и то же: root, size и tick(t, code), где code: 0 покой, 1 гость навёлся
const snowy = (newYear) => paint(newYear ? "#dfe8f8" : "#59617a", { roughness: 0.9 });
const rest = { vertexColors: true, roughness: 0.6 };
const here = new THREE.Matrix4();
// Снег, намётанный под место: пол у него ровный, а планета круглая, без этого края висят в воздухе
function drift(parent, newYear, w, d) {
  const profile = [[1.34, -1.5], [1.28, -0.9], [1.22, -0.5], [1.15, -0.2], [1.08, -0.04], [0.98, 0.03], [0, 0.035]].map(([x, y]) => new THREE.Vector2(x, y));
  const geometry = new THREE.LatheGeometry(profile, 44), { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i), a = Math.atan2(z, x), k = 1 + 0.035 * Math.sin(a * 3 + 1) + 0.025 * Math.sin(a * 5);
    position.setXYZ(i, x * k * w, position.getY(i), z * k * d);
  }
  geometry.computeVertexNormals();
  add(parent, geometry, new THREE.MeshStandardMaterial({ color: newYear ? "#87a3d2" : "#77747e", roughness: 0.9, envMapIntensity: 0.9 })).castShadow = false;
}

export function createRocket(parent, { newYear, weak }) {
  const root = group(parent), pad = group(root), ship = group(root), solid = group(ship), H = 2.7;
  const shell = paint("#e9e4da"), red = paint(VIOLET), gold = paint(YOLK), steel = paint("#4a5068"), white = snowy(newYear);
  drift(root, newYear, 1.02, 1.02);
  add(pad, new THREE.CylinderGeometry(0.85, 0.95, 0.14, 28), steel, 0, 0.02, 0);
  if (newYear) add(pad, new THREE.TorusGeometry(0.86, 0.07, 8, 32), white, 0, 0.09, 0).rotation.x = Math.PI / 2;
  weld(pad, new THREE.MeshStandardMaterial(rest));
  const line = (points) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 32);
  add(solid, line([[0, 0.42], [0.3, 0.42], [0.42, 0.75], [0.46, 1.2], [0.42, 1.7], [0.33, 2.05]]), shell);
  add(solid, line([[0.335, 2.05], [0.24, 2.32], [0.12, 2.55], [0, H]]), red);
  add(solid, new THREE.CylinderGeometry(0.345, 0.345, 0.06, 32), gold, 0, 2.05, 0);
  add(solid, new THREE.CylinderGeometry(0.2, 0.28, 0.2, 24), steel, 0, 0.34, 0);
  const fin = new THREE.ExtrudeGeometry(
    new THREE.Shape().moveTo(0.3, 1.05).quadraticCurveTo(0.8, 0.85, 0.78, 0.1).lineTo(0.64, 0.1).quadraticCurveTo(0.6, 0.45, 0.34, 0.5).closePath(),
    { depth: 0.08, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }).translate(0, 0, -0.04);
  for (const turn of [-0.25, 1.6, 3.4]) add(solid, fin.clone(), red).rotation.y = turn;
  add(solid, new THREE.TorusGeometry(0.19, 0.045, 12, 28), gold, 0, 1.5, 0.425);
  add(solid, badge(0.2), paint("#111015"), -0.06, 1.02, 0.415).rotation.y = -0.13;
  if (newYear) add(solid, new THREE.SphereGeometry(0.17, 20, 12), white, 0, H - 0.1, 0).scale.set(1, 0.7, 1);
  weld(solid, new THREE.MeshStandardMaterial({ ...rest, roughness: 0.4, side: THREE.DoubleSide }));
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.18, 28), new THREE.MeshBasicMaterial({ color: "#ffc163", toneMapped: false }));
  hole.position.set(0, 1.5, 0.465);
  ship.add(hole);
  const flame = group(ship, 0, 0.26, 0), heat = [["#ff7a1c", 0.2, 0.75], ["#ffe08a", 0.11, 0.48]].map(([color, r, h]) => {
    const tongue = new THREE.Mesh(new THREE.ConeGeometry(r, h, 18).rotateX(Math.PI).translate(0, -h / 2, 0), new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0.9 }));
    flame.add(tongue);
    return tongue;
  });
  // Клубы снега из-под двигателя
  const count = 18, smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ color: "#dfe8f8", roughness: 1 }), count), blank = new THREE.Object3D();
  smoke.frustumCulled = smoke.visible = false;
  root.add(smoke);
  let flight = 99, kick = 0, height = 0, cloud = 99;
  const bulbs = [];
  if (newYear) for (let n = 0; n < 16; n++) { const a = n * 0.72; bulbs.push(new THREE.Vector3(Math.sin(a) * 0.49, 0.82 + n * 0.066, Math.cos(a) * 0.49)); }
  const lights = createLights(ship, bulbs.length, weak);
  lights.size(0.5);
  return {
    root, size: [1.5, H, 0.4],
    get flying() { return flight < 6.4; },
    boost() { kick = 1; },
    // Старт, круг где-то за краем экрана и мягкая посадка
    launch() { flight = cloud = 0; },
    reset() { flight = cloud = 99; kick = height = 0; smoke.visible = false; },
    step(dt) {
      const was = flight;
      flight += dt;
      kick = Math.max(0, kick - dt * 1.3);
      const up = Math.max(0, flight - 0.9), down = THREE.MathUtils.clamp((flight - 4) / 2.4, 0, 1);
      height = flight < 4 ? Math.min(14, up * up * 3.4) : 14 * (1 - down) ** 3;
      if (was < 6 && flight >= 6) cloud = 0;
      cloud += dt;
      smoke.visible = cloud < 2.4;
      if (!smoke.visible) return;
      for (let n = 0; n < count; n++) {
        const age = cloud - (n % 6) * 0.11, a = n * 2.4, far = 0.55 + 1.15 * (1 - Math.exp(-Math.max(0, age) * 1.9)) * (0.7 + (n % 4) * 0.13);
        blank.position.set(Math.sin(a) * far, 0.16 + age * 0.2 - far * far * 0.1, Math.cos(a) * far);
        blank.scale.setScalar(age < 0 ? 0 : Math.min(1, age * 4) * Math.max(0, 1 - age / 1.75) * (0.36 + (n % 3) * 0.13));
        blank.updateMatrix();
        smoke.setMatrixAt(n, blank.matrix);
      }
      smoke.instanceMatrix.needsUpdate = true;
    },
    // Навёлся: двигатель рычит, ракета приподнимается и дрожит
    tick(t, over) {
      const code = Math.max(over, Math.sin(Math.min(1, kick) * Math.PI) * 1.3, flight < 6.4 ? Math.min(1.5, flight * 2, (6.4 - flight) * 2) : 0);
      ship.position.set(Math.sin(t * 51) * 0.014 * code, height + Math.min(1, code) * (0.42 + Math.sin(t * 3) * 0.05), 0);
      ship.rotation.z = Math.sin(t * 37) * 0.008 * code;
      flame.visible = code > 0.02;
      heat.forEach((tongue, i) => tongue.scale.set(code, code * (0.85 + 0.2 * Math.sin(t * (41 + i * 13))), code));
      bulbs.forEach((p, n) => lights.set(n, p, here, n, twinkle(t, n, code * 0.3)));
      lights.flush();
    },
  };
}

export function createTent(parent, { newYear, weak }) {
  const root = group(parent), solid = group(root), W = 1.9, H = 1.5, D = 1.7, z = D / 2;
  const cloth = paint("#e0752d"), lining = paint("#7a3514"), pole = paint("#6b4021"), steel = paint("#b9bfcc"), white = snowy(newYear);
  drift(root, newYear, 1.2, 1.22);
  const slope = Math.atan2(H, W / 2), length = Math.hypot(H, W / 2) + 0.12;
  const flat = { depth: 0.04, bevelEnabled: false };
  for (const s of [-1, 1]) {
    const half = group(solid, 0, H + 0.02);
    half.rotation.z = -s * slope;
    add(half, new THREE.BoxGeometry(length, 0.05, D), cloth, (s * length) / 2, 0);
    if (newYear) add(half, blanket(length * 0.55, D - 0.04, 0.12), white, s * length * 0.29, 0.02);
    // Полы палатки откинуты в стороны
    add(solid, new THREE.ExtrudeGeometry(new THREE.Shape().moveTo(0, H - 0.05).lineTo(s * (W / 2 - 0.02), 0).lineTo(s * 0.52, 0).quadraticCurveTo(s * 0.46, 0.5, 0, H - 0.05), flat), cloth, 0, 0, z - 0.05);
  }
  add(solid, new THREE.ExtrudeGeometry(new THREE.Shape().moveTo(-W / 2, 0).lineTo(W / 2, 0).lineTo(0, H).closePath(), flat), lining, 0, 0, -z + 0.05);
  add(solid, new THREE.CylinderGeometry(0.035, 0.035, D + 0.3, 10), pole, 0, H + 0.05, 0).rotation.x = Math.PI / 2;
  // Пенёк, на нём ноутбук, рядом кружка
  add(solid, new THREE.CylinderGeometry(0.27, 0.31, 0.3, 18), pole, 0, 0.13, z + 0.12);
  add(solid, new THREE.BoxGeometry(0.52, 0.03, 0.34), steel, 0, 0.3, z + 0.14);
  add(solid, new THREE.BoxGeometry(0.52, 0.36, 0.025), steel, 0, 0.48, z - 0.06).rotation.x = -0.2;
  add(solid, new THREE.CylinderGeometry(0.07, 0.06, 0.13, 14), paint("#d8372b"), 0.52, 0.06, z + 0.3);
  weld(solid, new THREE.MeshStandardMaterial({ ...rest, side: THREE.DoubleSide }));
  const glow = new THREE.MeshBasicMaterial({ color: "#ffb65c", toneMapped: false });
  const back = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape().moveTo(-W / 2 + 0.1, 0.04).lineTo(W / 2 - 0.1, 0.04).lineTo(0, H - 0.12).closePath()), glow);
  back.position.z = -z + 0.12;
  root.add(back);
  // На экране бегут строчки кода
  const screen = group(root, 0, 0.48, z - 0.044);
  screen.rotation.x = -0.2;
  screen.add(new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.31), new THREE.MeshBasicMaterial({ color: "#10203c", toneMapped: false })));
  const rows = ["#8fd0ff", "#ffc163", "#7ee0a0", "#8fd0ff", "#ff9ac0"].map((color, i) => {
    const row = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.026).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    row.position.set(-0.2 + (i % 3) * 0.03, 0.105 - i * 0.052, 0.004);
    screen.add(row);
    return row;
  });
  const bulbs = [];
  if (newYear) for (let n = 0; n < 15; n++) { const u = (n / 14) * 2 - 1; bulbs.push(new THREE.Vector3(u * (W / 2 + 0.02), H * (1 - Math.abs(u)) + 0.02, z + 0.04)); }
  const lights = createLights(root, bulbs.length, weak), amber = new THREE.Color("#c9742c"), blue = new THREE.Color("#8fc4ff");
  lights.size(0.5);
  return {
    root, size: [W, H, z],
    tick(t, code) {
      glow.color.copy(amber).lerp(blue, code * 0.45).multiplyScalar(0.8 + 0.06 * Math.sin(t * 7) * Math.sin(t * 2.3));
      rows.forEach((row, i) => { const run = (t * (0.5 + code * 1.6) + i * 0.37) % 1.6; row.scale.x = 0.05 + Math.min(1, run) * (0.2 + ((i * 7) % 5) * 0.03); });
      bulbs.forEach((p, n) => lights.set(n, p, here, n, twinkle(t, n, code * 0.3)));
      lights.flush();
    },
  };
}

export function createHall(parent, { newYear, weak }) {
  const root = group(parent), solid = group(root), W = 2.1, H = 1.05, D = 1.1, z = D / 2, TOP = 2.75, BACK = -0.08;
  const wall = paint("#c99a58"), trim = paint("#efe6d4"), roof = paint("#3d5a58"), stone = paint("#6a6670"), dark = paint("#4a2a16"), white = snowy(newYear);
  add(solid, new THREE.BoxGeometry(W, H + 0.3, D), wall, 0, (H - 0.3) / 2, 0);
  add(solid, new THREE.BoxGeometry(W + 0.14, 0.1, D + 0.14), trim, 0, H, 0);
  for (let n = 0; n < 2; n++) add(solid, new THREE.BoxGeometry(1.16 - n * 0.16, 0.08, 0.5 - n * 0.12), stone, 0, n * 0.08, z + 0.16);
  // Колонны и фронтон
  for (const x of [-0.42, -0.2, 0.2, 0.42]) add(solid, new THREE.CylinderGeometry(0.05, 0.06, H - 0.2, 14), trim, x, H / 2, z + 0.18);
  add(solid, new THREE.BoxGeometry(1.1, 0.09, 0.34), trim, 0, H - 0.06, z + 0.13);
  add(solid, new THREE.ExtrudeGeometry(new THREE.Shape().moveTo(-0.58, 0).lineTo(0.58, 0).lineTo(0, 0.32).closePath(), { depth: 0.32, bevelEnabled: false }), trim, 0, H, z - 0.02);
  add(solid, new THREE.BoxGeometry(0.26, 0.56, 0.06), dark, 0, 0.38, z + 0.01);
  // Башня с часами
  add(solid, new THREE.BoxGeometry(0.66, 1.15, 0.66), wall, 0, H + 0.55, BACK);
  add(solid, new THREE.BoxGeometry(0.78, 0.09, 0.78), trim, 0, H + 1.14, BACK);
  add(solid, new THREE.ConeGeometry(0.54, 0.5, 4), roof, 0, H + 1.42, BACK).rotation.y = Math.PI / 4;
  add(solid, new THREE.SphereGeometry(0.05, 12, 8), paint("#e0a640"), 0, TOP, BACK);
  const front = BACK + 0.35;
  add(solid, new THREE.CylinderGeometry(0.27, 0.27, 0.05, 32), trim, 0, H + 0.74, front).rotation.x = Math.PI / 2;
  if (newYear) {
    for (const s of [-1, 1]) add(solid, blanket(0.68, D + 0.12, 0.14), white, s * 0.72, H + 0.05, 0);
    add(solid, blanket(0.8, 0.8, 0.09), white, 0, H + 1.18, BACK);
  }
  weld(solid, new THREE.MeshStandardMaterial(rest));
  const spots = [-0.84, -0.63, 0.63, 0.84].flatMap((x) => [0.36, 0.74].map((y) => [x, y]));
  const panes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.25), new THREE.MeshBasicMaterial({ toneMapped: false }), spots.length);
  const warm = new THREE.Color("#ffbe5c"), dim = new THREE.Color("#8a5a24"), c = new THREE.Color(), m = new THREE.Matrix4();
  spots.forEach(([x, y], i) => { panes.setMatrixAt(i, m.makeTranslation(x, y, z + 0.006)); panes.setColorAt(i, warm); });
  root.add(panes);
  // Часы идут и показывают настоящее время
  const clock = group(root, 0, H + 0.74, front + 0.03), ink = new THREE.MeshBasicMaterial({ color: "#1c1a22" });
  clock.add(new THREE.Mesh(new THREE.CircleGeometry(0.235, 32), new THREE.MeshBasicMaterial({ color: "#fff2d2", toneMapped: false })));
  for (let n = 0; n < 12; n++) {
    const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.014, n % 3 ? 0.025 : 0.05).translate(0, 0.2, 0.003), ink);
    tick.rotation.z = (n * Math.PI) / 6;
    clock.add(tick);
  }
  const hands = [[0.034, 0.125], [0.022, 0.185]].map(([w, h], i) => {
    const hand = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2 - 0.02, 0.006 + i * 0.002), ink);
    clock.add(hand);
    return hand;
  });
  const bulbs = [];
  if (newYear) for (let n = 0; n < 15; n++) bulbs.push(new THREE.Vector3((n / 14 - 0.5) * (W + 0.1), H - 0.05 - Math.abs(Math.sin(n * 0.9)) * 0.05, Math.abs(n - 7) < 4.2 ? z + 0.32 : z + 0.1));
  const lights = createLights(root, bulbs.length, weak);
  lights.size(0.5);
  let spin = 0, was = 0;
  return {
    root, size: [W, TOP, z],
    // Навёлся: стрелки бегут, ушёл: возвращаются к настоящему времени
    tick(t, code) {
      spin = code < 0.02 ? 0 : spin + THREE.MathUtils.clamp(t - was, 0, 0.1) * code * 5;
      was = t;
      const now = new Date(), minutes = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
      hands[0].rotation.z = -(minutes / 720) * Math.PI * 2 - (spin / 12) * code;
      hands[1].rotation.z = -(minutes / 60) * Math.PI * 2 - spin * code;
      spots.forEach((_, i) => panes.setColorAt(i, c.copy(i % 3 === 1 ? dim : warm).lerp(warm, code).multiplyScalar(0.95 + code * 0.35)));
      panes.instanceColor.needsUpdate = true;
      bulbs.forEach((p, n) => lights.set(n, p, here, n, twinkle(t, n, code * 0.3)));
      lights.flush();
    },
  };
}
