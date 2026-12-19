import * as THREE from "three";
import { add, blanket, group, paint, seeded, weld } from "./kit.js";
import { createYa } from "./brand.js";
import { createLights, twinkle } from "./lights.js";

// Высотка бигтеха: ряды окон, в каждом кто-то кодит. Под мышкой по окнам бежит волна света
const W = 1.3, D = 1.05, H = 3, ROWS = 10;
const { clamp, smoothstep } = THREE.MathUtils;

export function createTower(parent, { newYear, weak }) {
  const root = group(parent), solid = group(root), random = seeded(44);
  const wall = paint("#34415f"), edge = paint("#1d2438"), stone = paint("#6a6670"), white = paint(newYear ? "#dfe8f8" : "#59617a", { roughness: 0.9 });
  add(solid, new THREE.BoxGeometry(W, H + 0.3, D), wall, 0, (H - 0.3) / 2, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(solid, new THREE.BoxGeometry(0.1, H + 0.3, 0.1), edge, (x * W) / 2, (H - 0.3) / 2, (z * D) / 2);
  add(solid, new THREE.BoxGeometry(W + 0.16, 0.12, D + 0.16), edge, 0, H + 0.04, 0);
  add(solid, new THREE.BoxGeometry(W * 0.5, 0.3, D * 0.5), wall, -0.1, H + 0.22, 0);
  // Антенна с огоньком, шапки снега
  add(solid, new THREE.CylinderGeometry(0.018, 0.026, 0.75, 8), stone, 0.53, H + 0.45, 0);
  if (newYear) {
    add(solid, blanket(W + 0.14, D + 0.14, 0.14), white, 0, H + 0.08, 0);
    add(solid, blanket(W * 0.5, D * 0.5, 0.11), white, -0.1, H + 0.36, 0);
  }
  // Знак на крыше стоит на двух ножках
  for (const s of [-1, 1]) add(solid, new THREE.CylinderGeometry(0.025, 0.025, 0.4, 8), edge, -0.1 + s * 0.2, H + 0.22, 0.34);
  const sign = createYa(root, 0.5, newYear && white);
  sign.position.set(-0.1, H + 0.76, 0.34);
  // Вход: красные двери под козырьком
  const z = D / 2;
  add(solid, new THREE.BoxGeometry(0.52, 0.46, 0.08), edge, 0, 0.2, z);
  for (const s of [-1, 1]) add(solid, new THREE.BoxGeometry(0.2, 0.38, 0.06), paint("#d8372b"), s * 0.115, 0.19, z + 0.03);
  add(solid, new THREE.BoxGeometry(0.72, 0.07, 0.32), stone, 0, 0.47, z + 0.14);
  if (newYear) add(solid, new THREE.CapsuleGeometry(0.06, 0.6, 4, 10), white, 0, 0.53, z + 0.14).rotation.z = Math.PI / 2;
  weld(solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));

  // Окна на двух видимых стенах и сбоку слева
  const spots = [];
  for (let row = 0; row < ROWS; row++) {
    const y = 0.72 + row * 0.228;
    for (let n = 0; n < 5; n++) spots.push([(n - 2) * 0.224, y, z + 0.006, 0, row]);
    for (const s of [-1, 1]) for (let n = 0; n < 4; n++) spots.push([s * (W / 2 + 0.006), y, (n - 1.5) * 0.224, (s * Math.PI) / 2, row]);
  }
  const panes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.155, 0.145), new THREE.MeshBasicMaterial({ toneMapped: false }), spots.length);
  const spot = new THREE.Object3D(), warm = new THREE.Color("#ffc163"), cool = new THREE.Color("#8fd0ff"), dark = new THREE.Color("#141b2c"), c = new THREE.Color();
  const rooms = spots.map(([x, y, depth, turn, row], i) => {
    spot.position.set(x, y, depth);
    spot.rotation.y = turn;
    spot.updateMatrix();
    panes.setMatrixAt(i, spot.matrix);
    panes.setColorAt(i, warm);
    return { row, lit: random() < 0.62, cool: random() < 0.3, shift: random() * 9 };
  });
  root.add(panes);

  const bulbs = [];
  if (newYear) for (let n = 0; n < 11; n++) bulbs.push(new THREE.Vector3((n / 10 - 0.5) * (W + 0.1), H - 0.04 - Math.abs(Math.sin(n * 1.57)) * 0.03, z + 0.1));
  const beacon = bulbs.length, lights = createLights(root, beacon + 1, weak), here = new THREE.Matrix4(), tip = new THREE.Vector3(0.53, H + 0.9, 0);
  lights.size(0.5);
  let since = 0, was = 0, spin = 0, last = 0;
  return {
    root,
    size: [W, H, D / 2],
    // code: 0 обычный вечер, 1 волна света снизу вверх
    tick(t, code) {
      if (code > 0.02 && was <= 0.02) since = t;
      was = code;
      // Под мышкой знак крутится, потом докручивается лицом к гостю
      const dt = Math.min(0.05, Math.max(0, t - last));
      last = t;
      if (code > 0.5) spin += dt * 4.5; else { const full = Math.ceil(spin / (Math.PI * 2) - 0.001) * Math.PI * 2; spin = THREE.MathUtils.damp(spin, full, 4, dt); }
      sign.rotation.y = spin + Math.sin(t * 0.9) * 0.12;
      const front = (t - since) * 9; // до какого этажа дошла волна
      rooms.forEach((room, i) => {
        const calm = room.lit ? 0.85 + 0.15 * Math.sin(t * 0.7 + room.shift) : 0;
        const wave = code * smoothstep(front - room.row, 0, 1.2) * (0.75 + 0.35 * Math.sin(t * 5 - room.row * 0.8));
        c.copy(dark).lerp(room.cool ? cool : warm, clamp(Math.max(calm, wave), 0, 1)).multiplyScalar(1 + wave * 0.35);
        panes.setColorAt(i, c);
      });
      panes.instanceColor.needsUpdate = true;
      bulbs.forEach((p, n) => lights.set(n, p, here, n, twinkle(t, n)));
      lights.set(beacon, tip, here, 1, 0.25 + 0.9 * Math.max(0, Math.sin(t * 2.2)) ** 4, 1.3);
      lights.flush();
    },
  };
}
