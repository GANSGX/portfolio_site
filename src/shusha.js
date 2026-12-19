import * as THREE from "three";
import { fur, furUniforms } from "./fur.js";
import { add, group, ink, palette, shadowOf } from "./kit.js";

// Новогодний колпак: конус, который сгибается набок, с меховой опушкой и помпоном
function santaHat() {
  const hat = new THREE.Group();
  const rings = 44, sides = 48, length = 1.3;
  const positions = [], index = [];
  const centre = new THREE.Vector2();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const bend = 2.1 * t * t;
    if (i) centre.add(new THREE.Vector2(Math.sin(bend), Math.cos(bend)).multiplyScalar(length / rings));
    const folds = 1 + 0.05 * Math.sin(t * 22) * t * (1 - t) * 4;
    const r = (0.6 * (1 - t) ** 0.85 + 0.05) * folds;
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const out = Math.cos(a) * r;
      positions.push(centre.x + out * Math.cos(bend), centre.y - out * Math.sin(bend), Math.sin(a) * r);
      if (i < rings) {
        const k = i * sides + j, next = i * sides + ((j + 1) % sides);
        index.push(k, k + sides, next, next, k + sides, next + sides);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const cap = add(hat, geometry, new THREE.MeshPhysicalMaterial({
    color: palette.red, roughness: 0.85, sheen: 0.35, sheenRoughness: 0.5, sheenColor: "#ff5a4a", side: THREE.DoubleSide,
  }));
  cap.receiveShadow = false; // тонкая ткань сама на себя бросала рваную тень

  const trim = { length: 0.13, density: 22, layers: 16, detail: 32, color: "#ffffff" };
  hat.add(fur((v) => v.set(v.x * 0.74, v.y * 0.17, v.z * 0.72), trim));
  const pom = fur((v) => v.multiplyScalar(0.15), { ...trim, density: 10, detail: 20 });
  pom.position.set(centre.x, centre.y, 0);
  hat.add(pom);
  return hat;
}

export function createShusha({ hat }) {
  const root = new THREE.Group();
  const body = group(root, 0, 1.12);
  body.add(fur((v) => {
    const wide = 1 + 0.16 * THREE.MathUtils.smoothstep(-v.y, -0.4, 0.9);
    v.set(v.x * 0.88 * wide, v.y * 0.94, v.z * 0.82 * wide);
  }, { length: 0.2, density: 30 }));
  shadowOf(body, new THREE.SphereGeometry(0.95, 24, 18));

  const limb = { length: 0.12, density: 15, layers: 16, detail: 24 };
  const arms = [-1, 1].map((side) => {
    const pivot = group(body, side * 0.86, -0.02, 0.12);
    const arm = fur((v) => v.set(v.x * 0.17, v.y * 0.36, v.z * 0.18), limb);
    arm.position.y = -0.27;
    pivot.add(arm);
    return pivot;
  });
  const feet = [];
  for (const side of [-1, 1]) {
    const foot = fur((v) => v.set(v.x * 0.26, v.y * 0.16, v.z * 0.36), limb);
    foot.position.set(side * 0.4, 0.17, 0.26);
    feet.push(foot);
    root.add(foot);
    shadowOf(foot, new THREE.SphereGeometry(0.28, 12, 10));
  }

  // На макушке либо колпак, либо хохолок: оба качаются на одной пружине
  const crown = group(body, 0, hat ? 0.74 : 0.95);
  if (hat) {
    crown.add(santaHat());
  } else {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, -0.1, 0), new THREE.Vector3(0, 0.34, 0), new THREE.Vector3(0.16, 0.6, 0.04));
    add(crown, new THREE.TubeGeometry(curve, 20, 0.035, 10), ink);
    const pom = fur((v) => v.multiplyScalar(0.13), { ...limb, length: 0.17, density: 10 });
    pom.position.copy(curve.v2);
    crown.add(pom);
  }

  const face = group(body);
  const eyeShape = new THREE.CapsuleGeometry(0.085, 0.16, 8, 20);
  const eyes = [-0.25, 0.25].map((x) => {
    const eye = add(face, eyeShape, ink, x, 0.14, 1);
    eye.castShadow = false;
    return eye;
  });

  // Довольный прищур дугами
  const smiles = [-0.25, 0.25].map((x) => {
    const smile = add(face, new THREE.TorusGeometry(0.105, 0.046, 10, 24, Math.PI), ink, x, 0.1, 1.04);
    smile.castShadow = smile.visible = false;
    return smile;
  });

  return {
    root,
    // s: look, wave, hop, swing, press, open, panic, point, nod, show, sleep, purr, turn, wind, kick, shake, back, hold, grip (угол и вытяжка лапы)
    update(t, s) {
      const squash = s.press * 0.22 + Math.sin(t * 1.9) * 0.008 + s.sleep * (0.03 + Math.sin(t * 1.6) * 0.045) + s.purr * Math.sin(t * 9) * 0.006;
      root.position.y = s.hop;
      root.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
      root.rotation.y = s.turn * 2.8;

      const nod = s.nod * Math.sin(t * 11);
      body.rotation.set(s.look.y * -0.12 + nod * 0.1 + s.point * 0.08 + s.sleep * 0.1, s.look.x * 0.3,
        Math.sin(t * 1.3) * 0.02 + s.wave * 0.06 + s.sleep * 0.05 + s.purr * Math.sin(t * 2.6) * 0.06);
      face.rotation.set(s.look.y * -0.16 + nod * 0.1, s.look.x * 0.22, 0);
      // С испугу глаза круглеют и чуть выступают из шерсти
      const wide = 1 + s.panic * 0.18;
      const lid = 1 - 0.88 * Math.max(s.sleep, Math.min(1, s.purr * 1.6));
      for (const eye of eyes) {
        eye.scale.set(wide, s.open * wide * lid, 0.55 * wide);
        eye.visible = s.purr < 0.6;
        eye.position.z = 1 + s.panic * 0.03;
      }

      for (const smile of smiles) {
        smile.visible = s.purr >= 0.6;
        smile.scale.y = THREE.MathUtils.clamp((s.purr - 0.6) / 0.3, 0.15, 1);
      }

      arms.forEach((arm, i) => {
        const side = i ? 1 : -1;
        arm.rotation.z = side * (0.42 + Math.min(1, s.hop + s.panic) * 1.6) + (i ? s.wave * (2 + Math.sin(t * 11) * 0.36) : 0);
      });
      // Правая лапка выходит вперёд и тычет вниз, на кнопку
      const hand = arms[1], k = s.point;
      hand.position.set(0.86 - k * 0.04, -0.02 - k * (0.22 + 0.2 * Math.max(0, Math.sin(t * 8))), 0.12 + k * 0.62);
      hand.rotation.z = hand.rotation.z * (1 - k) - k * 0.22;
      hand.scale.set(1 + k * 0.1, 1 + k * 0.3, 1 + k * 0.1);
      // Правая лапа лезет за спину, потом держит табличку
      hand.rotation.z += (0.1 - hand.rotation.z) * s.back;
      hand.rotation.x = s.back * 1.35;
      hand.position.z -= s.back * 0.3;
      hand.rotation.z += (s.grip.angle - hand.rotation.z) * s.hold;
      hand.scale.y += (s.grip.reach - 1) * s.hold;
      body.rotation.y += s.back * 0.22;
      // Показывает лапкой вбок и вверх, на табличку
      arms[0].rotation.z += (-1.95 - Math.sin(t * 5) * 0.07 - arms[0].rotation.z) * s.show;
      arms[0].scale.y = 1 + s.show * 0.22;
      // Летит: лапы вверх и трепещут
      arms.forEach((arm, i) => { arm.rotation.z += ((i ? 1 : -1) * (2.35 + Math.sin(t * 21 + i * 2) * 0.3) - arm.rotation.z) * s.wind; });
      // Торчит из сугроба и дрыгает ногами
      feet.forEach((foot, i) => {
        const swing = Math.sin(t * 15 + i * Math.PI) * s.kick;
        foot.position.y = 0.17 - s.kick * 0.52 - Math.max(0, swing) * 0.16;
        foot.rotation.x = swing * 0.55;
      });
      body.rotation.y += Math.sin(t * 40) * 0.3 * s.shake;
      crown.rotation.x = nod * 0.12 + s.sleep * 0.1;
      crown.rotation.z = (hat ? -0.1 + s.swing * 0.3 : s.swing * 0.9) + Math.sin(t * 1.9) * (hat ? 0.02 : 0.07) + s.wind * Math.sin(t * 19) * 0.13 + Math.sin(t * 40 + 1) * 0.16 * s.shake;
      furUniforms.uSway.value.set(-s.swing * 0.9 + Math.sin(t * 1.1) * 0.03 + Math.sin(t * 34) * s.shake * 0.5, s.wind * (0.95 + Math.sin(t * 27) * 0.2), 0);
    },
  };
}
