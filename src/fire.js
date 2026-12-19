import * as THREE from "three";
import { add, drawn, group, paint, weld } from "./kit.js";

// Костёр у палатки фрилансера: горит сам, под мышкой разгорается, от клика сыплет искрами
export function createFire(parent, newYear) {
  const root = group(parent), solid = group(root), wood = paint("#5b3a22"), cut = paint("#c99a62"), stone = paint("#6f7486", { roughness: 0.95 });
  for (let n = 0; n < 9; n++) {
    const a = (n / 9) * Math.PI * 2;
    add(solid, new THREE.IcosahedronGeometry(0.095 + (n % 3) * 0.018, 1).scale(1.15, 0.8, 1), stone, Math.sin(a) * 0.42, 0.03, Math.cos(a) * 0.42).rotation.y = n;
  }
  for (let n = 0; n < 4; n++) {
    const log = group(solid, 0, 0.12, 0);
    log.rotation.set(0, n * 1.57 + 0.4, 0);
    const bar = group(log, 0.17, 0.02, 0);
    bar.rotation.z = 0.95;
    add(bar, new THREE.CylinderGeometry(0.052, 0.06, 0.46, 10), wood);
    add(bar, new THREE.CylinderGeometry(0.044, 0.044, 0.01, 10), cut, 0, -0.232, 0);
  }
  // Зефирка на палочке
  const stick = group(solid, 0.62, 0, 0.05);
  stick.rotation.z = 0.62;
  add(stick, new THREE.CylinderGeometry(0.012, 0.016, 0.86, 6), wood, 0, 0.4, 0);
  add(stick, new THREE.CapsuleGeometry(0.055, 0.06, 6, 14), paint("#fff4e4"), 0, 0.82, 0);
  weld(solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  const tongue = new THREE.LatheGeometry([[0, 0], [0.16, 0.06], [0.2, 0.2], [0.15, 0.42], [0.06, 0.68], [0, 0.86]].map(([x, y]) => new THREE.Vector2(x, y)), 16);
  const flames = [["#ff5a14", 1, 0, 0], ["#ff9320", 0.74, 0.05, 0.05], ["#ffe07a", 0.46, 0.02, 0.1]].map(([color, size, x, z]) => {
    const flame = new THREE.Mesh(tongue, new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0.92, depthWrite: false }));
    flame.position.set(x, 0.08, z);
    flame.userData.size = size;
    flame.renderOrder = 3 - size; // светлая середина поверх рыжей
    root.add(flame);
    return flame;
  });
  // Тёплое пятно на снегу
  const spot = drawn(128, 128, (ctx) => {
    const glow = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    glow.addColorStop(0, "rgba(255,150,60,0.85)");
    glow.addColorStop(0.4, "rgba(255,120,40,0.32)");
    glow.addColorStop(1, "rgba(255,100,30,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 128, 128);
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  halo.position.y = newYear ? 0.1 : 0.06;
  root.add(halo);
  const count = 26, sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.022), new THREE.MeshBasicMaterial({ color: "#ffc45c", toneMapped: false }), count), dummy = new THREE.Object3D();
  sparks.frustumCulled = false;
  root.add(sparks);
  const bits = Array.from({ length: count }, (_, i) => ({ age: i * 0.13, life: 1.2 + (i % 5) * 0.2, x: 0, z: 0, up: 1, sway: i }));
  let power = 0, since = -9;
  return {
    root, size: [1.15, 1.05, 0.4],
    jump(t) { since = t; },
    tick(t, dt, over) {
      const k = t - since, burst = k < 1.4 ? 1 - k / 1.4 : 0;
      power = THREE.MathUtils.damp(power, (over ? 0.55 : 0) + burst, 8, dt);
      flames.forEach((flame, i) => {
        const size = flame.userData.size, lick = 0.12 * Math.sin(t * (9 + i * 3.1)) + 0.07 * Math.sin(t * (17 + i * 5));
        flame.scale.set(size * (1 + power * 0.22 - lick * 0.4), size * (0.82 + lick + power * 0.6), size * (1 + power * 0.22));
        flame.rotation.set(Math.sin(t * 3 + i) * 0.06, t * (0.6 + i * 0.3), Math.sin(t * 4.3 + i * 2) * 0.1);
      });
      halo.material.opacity = 0.62 + 0.07 * Math.sin(t * 9) * Math.sin(t * 4) + power * 0.3;
      halo.scale.setScalar(1 + power * 0.25);
      bits.forEach((bit, i) => {
        bit.age += dt;
        if (bit.age > bit.life) {
          const a = Math.random() * 7, r = Math.random() * 0.13;
          Object.assign(bit, { age: i < 7 + power * 19 ? 0 : bit.life, x: Math.sin(a) * r, z: Math.cos(a) * r, up: 0.75 + Math.random() * 0.5 + power * 1.1 });
        }
        const age = bit.age / bit.life;
        dummy.position.set(bit.x + Math.sin(t * 3 + bit.sway) * 0.14 * age, 0.3 + bit.age * bit.up, bit.z + Math.cos(t * 2.4 + bit.sway) * 0.1 * age);
        dummy.scale.setScalar(Math.max(0, Math.sin(Math.min(1, age) * Math.PI)));
        dummy.updateMatrix();
        sparks.setMatrixAt(i, dummy.matrix);
      });
      sparks.instanceMatrix.needsUpdate = true;
    },
  };
}
