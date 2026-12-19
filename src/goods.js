import * as THREE from "three";
import { add, paint, weld } from "./kit.js";

// Продукты для игры: падают с неба, ловим пакетом. Порядок случайный, но нужное выпадает чаще
const KINDS = {
  orange(g) {
    add(g, new THREE.SphereGeometry(0.26, 24, 16), paint("#ff8a1c"));
    add(g, new THREE.SphereGeometry(0.09, 10, 6).scale(1, 0.35, 0.6), paint("#23a94a"), 0.05, 0.26).rotation.z = 0.4;
  },
  broccoli(g) {
    add(g, new THREE.CylinderGeometry(0.09, 0.07, 0.32, 10), paint("#9fd06a"), 0, -0.14);
    for (const [x, y, z, r] of [[0, 0.15, 0, 0.18], [-0.18, 0.07, 0.02, 0.14], [0.18, 0.07, 0, 0.14], [0.02, 0.06, 0.16, 0.14], [0, 0.06, -0.16, 0.14], [0.08, 0.22, 0.08, 0.12]]) add(g, new THREE.IcosahedronGeometry(r, 2), paint("#23a94a"), x, y, z);
  },
  bread(g) {
    add(g, new THREE.CapsuleGeometry(0.11, 0.62, 6, 14), paint("#d8974a"));
    for (const y of [-0.22, 0, 0.22]) add(g, new THREE.BoxGeometry(0.2, 0.035, 0.05), paint("#f6dca8"), 0, y, 0.095).rotation.z = 0.5;
  },
  milk(g) {
    add(g, new THREE.BoxGeometry(0.34, 0.46, 0.34), paint("#f7f9ff"), 0, -0.06);
    add(g, new THREE.BoxGeometry(0.35, 0.16, 0.35), paint("#12a4ff"), 0, -0.08);
    add(g, new THREE.CylinderGeometry(0.05, 0.24, 0.17, 4, 1).rotateY(Math.PI / 4), paint("#f7f9ff"), 0, 0.255);
    add(g, new THREE.BoxGeometry(0.34, 0.08, 0.04), paint("#12a4ff"), 0, 0.36);
  },
  cookie(g) {
    add(g, new THREE.CylinderGeometry(0.27, 0.29, 0.11, 26).rotateX(Math.PI / 2), paint("#c98a45"));
    for (const [x, y] of [[0.1, 0.12], [-0.12, 0.08], [0.02, -0.06], [0.15, -0.1], [-0.1, -0.15]]) for (const z of [-0.055, 0.055]) add(g, new THREE.SphereGeometry(0.04, 8, 6), paint("#4a2814"), x, y, z);
  },
  cheese(g) {
    add(g, new THREE.CylinderGeometry(0.48, 0.48, 0.26, 14, 1, false, -0.42, 0.84).translate(0, 0, -0.28), paint("#ffcb3d"));
    for (const [x, y, z] of [[-0.06, 0.135, 0.02], [0.07, 0.135, 0.1], [0, 0.135, -0.1]]) add(g, new THREE.SphereGeometry(0.045, 10, 6).scale(1, 0.3, 1), paint("#d99a1c"), x, y, z);
    g.rotation.x = 0.9;
  },
};
const names = Object.keys(KINDS);
export const REACH = 2.45; // как далеко от середины уезжает пакет и падают продукты
const TOP = 7.4, DEEP = 1.6;

export function createGoods(parent, radius) {
  const shapes = {}, look = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  for (const name of names) {
    const inner = new THREE.Group(), outer = new THREE.Group();
    KINDS[name](inner);
    outer.add(inner);
    shapes[name] = weld(outer, look).geometry;
  }
  const pool = Array.from({ length: 12 }, () => {
    const mesh = new THREE.Mesh(shapes.orange, look);
    mesh.castShadow = true;
    mesh.visible = false;
    parent.add(mesh);
    return { mesh, live: false, kind: "", v: new THREE.Vector3(), spin: new THREE.Vector3(), state: "", age: 0 };
  });
  const ground = (x) => Math.sqrt(radius * radius - x * x - DEEP * DEEP) - radius;
  let game = null, wait = 0, lane = 0;
  const hide = (item) => { item.live = item.mesh.visible = false; };
  return {
    // game: { want(): какие продукты ещё нужны, caught(kind): вернёт true, если нужный, tick(dt), pace: 0..1 }
    start(rules) { game = rules; wait = 0.5; pool.forEach(hide); },
    stop() { game = null; },
    get falling() { return pool.filter((item) => item.live && item.state === "fall"); },
    get low() { // самый низкий из летящих, за ним Шуша и следит
      return pool.reduce((best, item) => (item.live && item.state === "fall" && (!best || item.mesh.position.y < best.mesh.position.y) ? item : best), null);
    },
    tick(dt, bag) {
      if (game) {
        game.tick(dt);
        if (game && (wait -= dt) <= 0) {
          const item = pool.find((one) => !one.live), want = game.want();
          wait = 0.78 - game.pace * 0.3;
          if (item) {
            item.kind = want.length && Math.random() < 0.62 ? want[Math.floor(Math.random() * want.length)] : names[Math.floor(Math.random() * names.length)];
            // Следующий падает не там же и не дальше, чем успеешь доехать
            lane = Math.max(-1, Math.min(1, lane + (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.75)));
            if (Math.abs(lane) === 1) lane *= 0.4 + Math.random() * 0.6;
            item.live = item.mesh.visible = true;
            item.state = "fall";
            item.age = 0;
            item.mesh.geometry = shapes[item.kind];
            item.mesh.position.set(lane * REACH, TOP, DEEP);
            item.mesh.rotation.set(0, 0, Math.random() * 6);
            item.mesh.scale.setScalar(1.15);
            item.v.set(0, -(3 + game.pace * 1.7), 0);
            item.spin.set(0.15, 0.3, (Math.random() - 0.5) * 4);
          }
        }
      }
      for (const item of pool) {
        if (!item.live) continue;
        const { mesh, v } = item, p = mesh.position;
        item.age += dt;
        if (item.state === "in") { // нырнул в пакет
          p.x = THREE.MathUtils.damp(p.x, bag.x, 18, dt);
          p.y -= 4 * dt;
          mesh.scale.multiplyScalar(Math.exp(-9 * dt));
          if (item.age > 0.3) hide(item);
          continue;
        }
        if (item.state !== "fall") v.y -= 13 * dt;
        p.addScaledVector(v, dt);
        mesh.rotation.x += item.spin.x * dt;
        mesh.rotation.y += item.spin.y * dt;
        mesh.rotation.z += item.spin.z * dt;
        if (item.state === "fall") {
          const mouth = bag.y + 1.1;
          if (game && p.y < mouth + 0.2 && p.y > mouth - 0.5 && Math.abs(p.x - bag.x) < 0.66) {
            item.age = 0;
            if (game.caught(item.kind)) item.state = "in";
            else { item.state = "out"; v.set((p.x < bag.x ? -1 : 1) * 2.6, 4.2, 0.8); item.spin.z *= 3; }
          } else if (p.y < ground(p.x) + 0.22) {
            item.state = "out";
            item.age = 0;
            v.set((Math.random() - 0.5) * 2, 2.4, 0.5);
          }
        } else {
          mesh.scale.setScalar(1.15 * Math.max(0.001, 1 - Math.max(0, item.age - 0.35) * 2.2));
          if (item.age > 0.8) hide(item);
        }
      }
    },
    clear() { game = null; pool.forEach(hide); },
  };
}
