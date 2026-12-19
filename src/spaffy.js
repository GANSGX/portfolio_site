import * as THREE from "three";
import { relief } from "./brand.js";
import { add, group, paint, weld } from "./kit.js";

// Спаффи: дракончик стартапа. Фиолетовый, с жёлтым ирокезом, в очках и косухе
export const LOGO = "M365 175C400 175 432 142 432 104C432 80 422 62 405 50C365 18 315 0 263 0C135 0 31 104 31 232C31 360 135 464 263 464C315 464 365 446 405 414C422 400 432 382 432 359C432 320 400 288 360 288C345 288 332 295 320 302C280 324 235 339 190 339C135 339 112 318 109 279C97 272 94 245 102 232C108 219 120 214 128 217C142 196 160 180 184 170C192 115 220 65 263 28C255 60 245 110 257 126C280 95 310 75 347 64C332 95 315 130 317 154C340 142 375 132 404 138C390 148 375 160 365 175Z";
export const badge = (r) => relief(LOGO, r / 232, 0.05, 232);
export const VIOLET = "#7d4bc6", YOLK = "#ffd257";

const shades = () => new THREE.Shape().moveTo(0, 0.035).quadraticCurveTo(0.05, 0.05, 0.08, 0.045).quadraticCurveTo(0.2, 0.085, 0.33, 0.13)
  .quadraticCurveTo(0.31, -0.06, 0.18, -0.085).quadraticCurveTo(0.08, -0.09, 0.045, 0).lineTo(-0.045, 0).quadraticCurveTo(-0.08, -0.09, -0.18, -0.085)
  .quadraticCurveTo(-0.31, -0.06, -0.33, 0.13).quadraticCurveTo(-0.2, 0.085, -0.08, 0.045).quadraticCurveTo(-0.05, 0.05, 0, 0.035);

export function createSpaffy(parent, newYear) {
  const root = group(parent), solid = group(root), head = group(root, 0, 0.98, 0), arm = group(root, 0.25, 0.84, 0.02), tail = group(root, 0, 0.34, -0.14);
  const violet = paint(VIOLET), yolk = paint(YOLK), black = paint("#17151c"), white = paint("#ffffff"), blue = paint("#6c8cff"), grey = paint("#9a9ba3");
  const ball = (to, material, x, y, z, a, b = a, c = a) => add(to, new THREE.SphereGeometry(1, 24, 16).scale(a, b, c), material, x, y, z);
  // Ноги и свитер
  for (const s of [-1, 1]) {
    add(solid, new THREE.CylinderGeometry(0.115, 0.135, 0.34, 18), grey, s * 0.125, 0.23, 0);
    ball(solid, violet, s * 0.14, 0.05, 0.07, 0.125, 0.075, 0.17);
  }
  const turn = (points, from = 0, length = Math.PI * 2) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 36, from, length);
  add(solid, turn([[0, 0.34], [0.23, 0.35], [0.25, 0.4], [0.24, 0.42]]), white);
  add(solid, turn([[0.25, 0.41], [0.245, 0.6], [0.22, 0.8], [0.13, 0.9], [0, 0.92]]), blue);
  // Косуха нараспашку с белым кантом
  const gap = 0.62, cut = [[0.3, 0.36], [0.3, 0.6], [0.285, 0.78], [0.2, 0.9], [0.15, 0.93]];
  add(solid, turn(cut, gap, Math.PI * 2 - gap * 2), black);
  for (const s of [-1, 1]) {
    const edge = new THREE.CatmullRomCurve3(cut.map(([r, y]) => new THREE.Vector3(Math.sin(s * gap) * r, y, Math.cos(gap) * r)));
    add(solid, new THREE.TubeGeometry(edge, 16, 0.014, 6), white);
    const lapel = add(solid, new THREE.ExtrudeGeometry(new THREE.Shape().moveTo(0, 0.17).lineTo(s * 0.13, 0.12).lineTo(s * 0.1, 0.03).lineTo(s * 0.13, 0).lineTo(0, -0.13).closePath(), { depth: 0.03, bevelEnabled: false }), black, s * 0.14, 0.75, 0.215);
    lapel.rotation.set(-0.2, s * 0.5, 0);
  }
  // Череп на свитере
  add(solid, new THREE.SphereGeometry(1, 20, 12).scale(0.075, 0.065, 0.02), black, 0, 0.62, 0.243);
  add(solid, new THREE.BoxGeometry(0.07, 0.05, 0.03), black, 0, 0.555, 0.243);
  for (const s of [-1, 1]) ball(solid, blue, s * 0.028, 0.62, 0.262, 0.018, 0.018, 0.008);
  // Одна рука в боки
  add(solid, new THREE.CapsuleGeometry(0.078, 0.2, 6, 14), black, -0.33, 0.7, 0.02).rotation.z = -0.75;
  add(solid, new THREE.CapsuleGeometry(0.07, 0.13, 6, 14), black, -0.35, 0.53, 0.08).rotation.set(-0.5, 0, 0.85);
  ball(solid, violet, -0.27, 0.48, 0.14, 0.075);
  if (newYear) {
    const red = paint("#d8372b");
    add(solid, new THREE.TorusGeometry(0.145, 0.055, 10, 28), red, 0, 0.93, 0.01).rotation.x = Math.PI / 2;
    add(solid, new THREE.BoxGeometry(0.1, 0.24, 0.035), red, 0.09, 0.8, 0.27).rotation.set(-0.12, 0.2, 0.12);
    ball(solid, paint("#87a3d2", { roughness: 0.9 }), 0, 0, 0.02, 0.46, 0.09, 0.4);
  }
  const skin = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide });
  weld(solid, skin());
  // Голова: морда вперёд, ирокез веером
  add(head, new THREE.CylinderGeometry(0.11, 0.13, 0.2, 18), violet, 0, -0.02, 0);
  ball(head, violet, 0, 0.22, 0, 0.27, 0.235, 0.25);
  ball(head, violet, 0, 0.13, 0.2, 0.2, 0.125, 0.2);
  ball(head, yolk, 0, 0.06, 0.17, 0.185, 0.075, 0.195);
  for (const s of [-1, 1]) ball(head, black, s * 0.06, 0.19, 0.365, 0.017, 0.013, 0.012);
  const glasses = new THREE.ExtrudeGeometry(shades(), { depth: 0.035, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 10 }), { position } = glasses.attributes;
  for (let i = 0; i < position.count; i++) position.setZ(i, position.getZ(i) - position.getX(i) ** 2 * 1.3); // облегают голову
  glasses.computeVertexNormals();
  add(head, glasses, paint("#0b0a0f"), 0, 0.27, 0.25);
  for (const s of [-1, 1]) for (const n of [0, 1]) add(head, new THREE.BoxGeometry(0.014, 0.075, 0.01), white, s * 0.16 + n * 0.035, 0.275 + n * 0.004, 0.262).rotation.set(0, s * 0.4, -0.5);
  [[-1.0, 0.24], [-0.5, 0.36], [0, 0.46], [0.46, 0.4], [0.95, 0.28]].forEach(([a, h], i) => {
    const spike = add(head, new THREE.ConeGeometry(0.1, h, 4).scale(1, 1, 0.55).translate(0, h / 2, 0), yolk, Math.sin(a) * 0.17, 0.25 + Math.cos(a) * 0.15, -0.02 - i * 0.015);
    spike.rotation.z = -a * 0.85;
  });
  weld(head, skin());
  // Вторая рука машет «козой»
  add(arm, new THREE.CapsuleGeometry(0.078, 0.2, 6, 14), black, 0.1, 0.05, 0).rotation.z = -1.1;
  add(arm, new THREE.CapsuleGeometry(0.07, 0.16, 6, 14), black, 0.23, 0.2, 0.03).rotation.z = -0.15;
  ball(arm, violet, 0.25, 0.36, 0.04, 0.085, 0.08, 0.065);
  for (const s of [-1, 1]) add(arm, new THREE.CapsuleGeometry(0.023, 0.1, 4, 8), violet, 0.25 + s * 0.055, 0.47, 0.04).rotation.z = -s * 0.12;
  weld(arm, skin());
  // Хвост к концу тоньше, по хребту жёлтые зубцы
  const path = new THREE.CatmullRomCurve3([[0, 0, 0], [-0.22, -0.16, -0.1], [-0.5, -0.17, -0.04], [-0.7, 0.04, 0.04]].map((p) => new THREE.Vector3(...p)));
  const tube = new THREE.TubeGeometry(path, 28, 0.1, 14), spots = tube.attributes.position, p = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < spots.count; i++) {
    const k = Math.floor(i / 15) / 28;
    path.getPointAt(k, c);
    p.fromBufferAttribute(spots, i).sub(c).multiplyScalar(1 - k * 0.93).add(c);
    spots.setXYZ(i, p.x, p.y, p.z);
  }
  tube.computeVertexNormals();
  add(tail, tube, violet);
  for (const k of [0.35, 0.52, 0.68, 0.83]) { path.getPointAt(k, c); add(tail, new THREE.ConeGeometry(0.05, 0.13, 4), yolk, c.x, c.y + 0.1 * (1 - k * 0.7) + 0.04, c.z).rotation.z = 0.25 - k * 0.5; }
  weld(tail, skin());

  let lively = 0, since = -9, sad = 0, sadUntil = 0;
  return {
    root, size: [0.95, 1.75, 0.3],
    busy: (t) => t - since < 1.2 || t < sadUntil + 0.5,
    jump(t) { since = t; },
    droop(t) { sadUntil = t + 1.6; },
    tick(t, dt, over) {
      const damp = THREE.MathUtils.damp, k = t - since, hop = k < 1.1 ? Math.abs(Math.sin((k / 0.55) * Math.PI)) * (k < 0.55 ? 1 : 0.5) : 0;
      lively = damp(lively, over || hop ? 1 : 0, 7, dt);
      sad = damp(sad, t < sadUntil ? 1 : 0, 9, dt);
      root.position.y = hop * 0.42;
      head.rotation.set(-0.05 + sad * 0.42 + lively * Math.sin(t * 9) * 0.1, Math.sin(t * 0.7) * 0.14 * (1 - sad), Math.sin(t * 1.3) * 0.03);
      arm.rotation.z = (-1.15 + Math.sin(t * 1.6) * 0.06) * (1 - lively) - sad * 0.25 + lively * Math.sin(t * 9) * 0.22;
      tail.rotation.set(0, Math.sin(t * 1.8) * 0.16 + lively * Math.sin(t * 8) * 0.18, 0);
    },
  };
}
