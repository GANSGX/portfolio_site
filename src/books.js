import * as THREE from "three";
import { add, group, paint, weld } from "./kit.js";

// Стопка библиотечных книг у ратуши: верхняя сама листается, от клика страницы разлетаются
export function createBooks(parent, newYear) {
  const root = group(parent), solid = group(root), sheet = paint("#fff8ea");
  const book = (color, y, turn, w = 1.16, d = 0.82, h = 0.2) => {
    const one = group(solid, 0, y, 0), cover = paint(color);
    one.rotation.y = turn;
    add(one, new THREE.BoxGeometry(w - 0.06, h - 0.05, d - 0.07), sheet, 0.02, h / 2, 0);
    for (const at of [0.018, h - 0.018]) add(one, new THREE.BoxGeometry(w, 0.036, d), cover, 0, at, 0);
    add(one, new THREE.CylinderGeometry(h / 2, h / 2, w, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.5), cover, 0, h / 2, d / 2 - 0.02);
    for (const x of [-0.36, 0.36]) add(one, new THREE.BoxGeometry(0.05, h + 0.004, 0.03), paint("#f3b63a"), x * w, h / 2, d / 2 + 0.022);
    return y + h;
  };
  let top = 0;
  [["#1d3b8b", 0.12], ["#f0a52e", -0.14, 1.06], ["#3f7bea", 0.2, 1.1], ["#14296b", -0.05, 1.0]].forEach(([color, turn, w]) => { top = book(color, top, turn, w); });
  // Раскрытая книга сверху
  const open = group(root, 0, top + 0.04, 0.02);
  open.rotation.set(0.34, -0.12, 0);
  for (const side of [-1, 1]) {
    const half = group(open);
    half.rotation.z = side * 0.2;
    add(half, new THREE.BoxGeometry(0.56, 0.026, 0.74), paint("#c8352b"), side * 0.28, 0, 0);
    add(half, new THREE.BoxGeometry(0.52, 0.07, 0.68), sheet, side * 0.265, 0.045, 0);
    for (let n = 0; n < 6; n++) add(half, new THREE.BoxGeometry(n === 5 ? 0.2 : 0.36, 0.004, 0.026), paint("#9aa3bd"), side * 0.27 - (n === 5 ? 0.08 : 0), 0.083, -0.24 + n * 0.09).castShadow = false;
  }
  if (newYear) for (const x of [-0.42, 0.4]) add(solid, new THREE.SphereGeometry(0.2, 18, 10).scale(1, 0.3, 1.1), paint("#f2f6ff", { roughness: 0.9 }), x, top - 0.005, -0.12);
  const matte = { vertexColors: true, roughness: 0.75 };
  weld(solid, new THREE.MeshStandardMaterial(matte));
  weld(open, new THREE.MeshStandardMaterial(matte));
  const paper = new THREE.MeshStandardMaterial({ color: "#fffaf0", emissive: "#fff3dc", emissiveIntensity: 0.45, roughness: 0.8, side: THREE.DoubleSide });
  const leaves = [0, 1, 2].map(() => {
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.66, 8, 1).rotateX(-Math.PI / 2).translate(0.25, 0, 0), paper);
    leaf.position.y = 0.085;
    open.add(leaf);
    return leaf;
  });
  const flat = leaves[0].geometry.attributes.position.array.slice();
  // Вылетевшие страницы
  const count = 34, flying = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.23), paper, count), dummy = new THREE.Object3D();
  flying.frustumCulled = false;
  flying.visible = false;
  root.add(flying);
  const bits = Array.from({ length: count }, () => ({}));
  let since = -9, turn = 0, speed = 0.16;
  return {
    root, size: [0.7, 1.1, 0.4],
    jump(t) {
      since = t;
      flying.visible = true;
      for (const bit of bits) {
        const a = Math.random() * 6.3, v = 0.25 + Math.random() * 0.75;
        Object.assign(bit, { wait: Math.random() * 0.5, vx: Math.cos(a) * v, vz: Math.sin(a) * v * 0.7 + 0.15, up: 2.3 + Math.random() * 1.5, spin: 2 + Math.random() * 5, phase: a });
      }
    },
    tick(t, dt, over) {
      const k = t - since;
      speed = THREE.MathUtils.damp(speed, k < 1.3 ? 2.6 : over ? 0.8 : 0.16, 6, dt);
      turn += speed * dt;
      leaves.forEach((leaf, i) => {
        const at = (turn + i / leaves.length) % 1, e = at * at * (3 - 2 * at);
        leaf.rotation.z = 0.2 + e * (Math.PI - 0.4);
        const bend = Math.sin(at * Math.PI) * 0.14, p = leaf.geometry.attributes.position;
        for (let n = 0; n < p.count; n++) p.setY(n, -Math.sin((flat[n * 3] / 0.5) * Math.PI) * bend);
        p.needsUpdate = true;
      });
      if (!flying.visible) return;
      if (k > 4.2) { flying.visible = false; return; }
      bits.forEach((bit, i) => {
        const age = Math.max(0, k - bit.wait), rise = bit.up * (1 - Math.exp(-2.2 * age)) / 2.2 * 1.5 - 0.42 * age;
        dummy.position.set(bit.vx * age * 0.8 + Math.sin(age * 3 + bit.phase) * 0.13 * Math.min(1, age), top + 0.15 + rise, bit.vz * age * 0.8);
        dummy.rotation.set(age * bit.spin * 0.6 + bit.phase, age * bit.spin * 0.5, Math.sin(age * 4 + bit.phase));
        dummy.scale.setScalar(k < bit.wait ? 0 : Math.min(1, age * 5) * THREE.MathUtils.clamp((3.5 - age) * 1.6, 0, 1));
        dummy.updateMatrix();
        flying.setMatrixAt(i, dummy.matrix);
      });
      flying.instanceMatrix.needsUpdate = true;
    },
  };
}
