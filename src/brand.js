import * as THREE from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import { add, group, paint, weld } from "./kit.js";

// Знаки Яндекса и Лавки, пакет с продуктами и монетки
const YA = "M13.32 7.666h-.924c-1.694 0-2.585.858-2.585 2.123 0 1.43.616 2.1 1.881 2.959l1.045.704-3.003 4.487H7.49l2.695-4.014c-1.55-1.111-2.42-2.19-2.42-4.015 0-2.288 1.595-3.85 4.62-3.85h3.003v11.868H13.32V7.666z";
const HEART = "M-.03-.02C-.11-.22-.23-.42-.39-.42C-.51-.42-.56-.31-.53-.16C-.48.18-.27.52 0 .52C.28.52.45.18.46-.17C.47-.33.4-.42.28-.42C.12-.42.04-.23-.03-.02Z";
// Картинка svg в объём радиуса 1, ось Y вверх
export function relief(path, size, depth, shift = 0) {
  const shapes = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${path}"/></svg>`).paths.flatMap((p) => p.toShapes());
  return new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments: 10 }).translate(-shift, -shift, 0).rotateX(Math.PI).translate(0, 0, depth).scale(size, size, 1);
}
const disc = (r, depth) => new THREE.CylinderGeometry(r, r, depth, 40).rotateX(Math.PI / 2);

// Круглый знак «Я» на крышу
export function createYa(parent, r, white) {
  const root = group(parent), solid = group(root);
  add(solid, disc(r, 0.12), paint("#f5230a"));
  for (const s of [0, 1]) add(group(solid), relief(YA, r / 10, 0.04, 12), paint("#ffffff"), 0, 0, 0.055).parent.rotation.y = s * Math.PI;
  if (white) add(solid, new THREE.TorusGeometry(r - 0.005, 0.07, 10, 26, 1.7).rotateZ(Math.PI / 2 - 0.85), white);
  const mesh = weld(solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: "#ffffff", emissiveIntensity: 0 }));
  // Вывеска светится своим же цветом
  mesh.material.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * 0.16;"); };
  return root;
}

// Пакет Лавки: брокколи, апельсин и багет торчат сверху
export function createBag(parent, newYear) {
  const root = group(parent), food = group(root), W = 0.9, H = 1, D = 0.5;
  const blue = paint("#12a4ff"), dark = paint("#0a5fae"), white = paint("#ffffff"), green = paint("#23a94a"), stalk = paint("#9fd06a"), orange = paint("#ff8a1c"), bread = paint("#d79a4e");
  const solid = group(root), body = new THREE.BoxGeometry(W, H, D, 6, 8, 3), { position } = body.attributes;
  // Бумага чуть помята, книзу пакет шире
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i), k = 1.04 - (y / H) * 0.08;
    position.setXYZ(i, x * k + Math.sin(y * 9 + z * 5) * 0.008, y, z * k + Math.sin(x * 8 + y * 7) * 0.01);
  }
  body.computeVertexNormals();
  add(solid, body, blue, 0, H / 2);
  add(solid, new THREE.BoxGeometry(W * 0.9, 0.02, D * 0.84), dark, 0, H);
  add(solid, disc(0.28, 0.03), white, 0, H * 0.5, D / 2 + 0.015);
  add(solid, relief(HEART, 0.34, 0.03), blue, -0.005, H * 0.5, D / 2 + 0.02);
  for (const s of [-1, 1]) add(solid, new THREE.TorusGeometry(0.17, 0.018, 8, 20, Math.PI), white, 0, H - 0.02, s * (D / 2 - 0.01));
  if (newYear) add(solid, new THREE.SphereGeometry(0.5, 20, 10).scale(1.25, 0.24, 0.8), paint("#87a3d2", { roughness: 0.9 }), 0, 0);
  weld(solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }));
  const head = group(food, -0.23, H + 0.1, 0);
  add(head, new THREE.CylinderGeometry(0.07, 0.06, 0.3, 10), stalk, 0, -0.05);
  for (const [x, y, z, r] of [[0, 0.2, 0, 0.16], [-0.15, 0.12, 0.03, 0.12], [0.14, 0.12, 0.02, 0.12], [0.02, 0.1, 0.13, 0.12], [-0.07, 0.25, 0.06, 0.1], [0.09, 0.24, 0.05, 0.1]]) add(head, new THREE.IcosahedronGeometry(r, 2), green, x, y, z);
  add(food, new THREE.SphereGeometry(0.2, 24, 16), orange, 0.2, H + 0.1, 0.06);
  add(food, new THREE.SphereGeometry(0.035, 8, 6), green, 0.2, H + 0.3, 0.06);
  add(food, new THREE.CapsuleGeometry(0.085, 0.75, 6, 12), bread, 0.06, H + 0.22, -0.12).rotation.z = -0.28;
  weld(food, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
  let peek = 0, since = -9, room = 1;
  return {
    root, size: [W, H + 0.35, D / 2],
    jump(t) { since = t; },
    tick(t, dt, over, empty) { // в игре пакет пустой, собирать будет гость
      peek = THREE.MathUtils.damp(peek, over ? 1 : 0, 9, dt);
      const k = t - since, hop = k < 0.55 ? Math.sin((k / 0.55) * Math.PI) : 0;
      room = THREE.MathUtils.damp(room, empty ? 0 : 1, 9, dt);
      food.scale.setScalar(Math.max(0.001, room));
      food.visible = room > 0.02;
      food.position.y = (1 - room) * 0.7 + peek * (0.07 + 0.03 * Math.sin(t * 8)) + hop * 0.2;
      solid.scale.set(1 + hop * 0.07, 1 - hop * 0.1, 1 + hop * 0.07);
      root.rotation.z = peek * Math.sin(t * 7) * 0.03;
    },
  };
}

// Монетки фонтаном из пакета: падают на снег, разок подпрыгивают и тают. centre и radius: шар, на который они падают
export function createCoins(parent, centre, radius) {
  const count = 22, solid = new THREE.Group();
  add(solid, disc(0.15, 0.045), paint("#ffd21c"));
  for (const s of [0, 1]) add(group(solid), relief(HEART, 0.15, 0.012), paint("#ff9d00"), 0, 0, 0.018).parent.rotation.y = s * Math.PI;
  const { geometry } = weld(solid, new THREE.MeshStandardMaterial());
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.15 }), count);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  mesh.visible = false;
  parent.add(mesh);
  const coins = Array.from({ length: count }, () => ({ at: new THREE.Vector3(), v: new THREE.Vector3(), spin: 0, turn: 0, bounced: 0, age: 99 }));
  const dummy = new THREE.Object3D(), out = new THREE.Vector3();
  return {
    mesh,
    burst(from) {
      mesh.visible = true;
      coins.forEach((coin, i) => {
        coin.at.copy(from);
        coin.v.set((Math.random() - 0.35) * 3.4, 4.4 + Math.random() * 2.6, 0.5 + Math.random() * 1.5);
        coin.spin = 6 + Math.random() * 9;
        coin.turn = Math.random() * 6;
        coin.bounced = 0;
        coin.age = -i * 0.035;
      });
    },
    tick(dt) {
      if (!mesh.visible) return;
      let alive = false;
      coins.forEach((coin, i) => {
        coin.age += dt;
        const life = coin.age;
        if (life > 0 && life < 4.2) {
          alive = true;
          if (coin.bounced < 3) {
            coin.v.y -= 11 * dt;
            coin.at.addScaledVector(coin.v, dt);
            coin.turn += coin.spin * dt;
            out.copy(coin.at).sub(centre);
            const deep = radius + 0.05 - out.length(), speed = coin.v.dot(out.normalize());
            if (deep > 0 && speed < 0) {
              coin.at.addScaledVector(out, deep);
              coin.v.addScaledVector(out, -speed * 1.35).multiplyScalar(0.55);
              coin.bounced++;
            }
          }
        } else if (life <= 0) alive = true;
        dummy.position.copy(coin.at);
        dummy.rotation.set(coin.bounced < 3 ? coin.turn * 0.6 : -1.1, coin.turn, 0);
        dummy.scale.setScalar(life <= 0 ? 0 : Math.min(1, life * 8) * THREE.MathUtils.clamp((4.2 - life) * 2, 0, 1));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = alive;
    },
  };
}
