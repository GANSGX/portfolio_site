import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { frost } from "./frost.js";
import { seeded } from "./kit.js";
import { createLights, twinkle } from "./lights.js";
import { board, dyed, face as plate, plank, slab, wrap } from "./wood.js";

// Заснеженная табличка на проводе с лампочками: падает сверху, раскачивается, улетает обратно
const W = 1.9, H = 0.82, DEPTH = 0.15, KNOT = 0.3, CABLE = 14;
export const SIGN = { ratio: H / W, hang: (KNOT + 0.05) / W }; // высота доски и подвеса в долях ширины

// Надпись в одну или две строки
const lettering = (text) => ({ w, h, wide, print }) => {
  const lines = wrap(text, 2, wide), size = Math.min(h * 0.235, (w * 0.8) / Math.max(...lines.map(wide)));
  lines.forEach((line, n) => print(line, h * 0.53 + (n - (lines.length - 1) / 2) * size * 1.16, size));
};

export function createSign(renderer, texts, { weak, newYear }) {
  const root = new THREE.Group(), body = new THREE.Group();
  root.visible = false;
  root.add(body);

  const shape = board(W, H), parts = [slab(shape, DEPTH)];
  const rope = newYear ? "#0f3020" : "#3a3a42", knot = new THREE.Vector3(0, H + KNOT, 0);
  const cord = (from, to, r) => dyed(new THREE.TubeGeometry(new THREE.LineCurve3(from, to), 1, r, 6), rope);
  parts.push(cord(knot, new THREE.Vector3(0, H + KNOT + CABLE, 0), 0.014));
  for (const side of [-1, 1]) parts.push(cord(knot, new THREE.Vector3(side * W * 0.36, H - 0.02, 0), 0.012));
  parts.push(dyed(new THREE.SphereGeometry(0.035, 10, 8).translate(knot.x, knot.y, 0), rope));

  const bulbs = [];
  if (newYear) {
    parts.push(...frost([shape.getPoints(weak ? 4 : 10)], DEPTH, seeded(5), weak, 0.13).map((g) => g.toNonIndexed()));
    // Провод по краю доски, сверху чуть ниже, чтобы капли снега его не закрыли
    const x = W / 2 - 0.07, low = 0.07, high = H - 0.12, r = 0.06, z = DEPTH / 2 + 0.012;
    const frame = new THREE.CatmullRomCurve3([
      [-x + r, low], [0, low], [x - r, low], [x, low + r], [x, H / 2], [x, high - r], [x - r, high], [0, high], [-x + r, high], [-x, high - r], [-x, H / 2], [-x, low + r],
    ].map(([a, b]) => new THREE.Vector3(a, b, z)), true, "catmullrom", 0.2);
    parts.push(dyed(new THREE.TubeGeometry(frame, weak ? 40 : 110, 0.008, 5, true), rope));
    bulbs.push(...frame.getSpacedPoints(26).slice(1));
    for (let y = 0.24; y < 9; y += 0.34) bulbs.push(new THREE.Vector3(0, H + KNOT + y, 0.012));
  }
  const solid = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));
  const maps = texts.map((text) => plank(weak ? 512 : 1024, SIGN.ratio, lettering(text)));
  maps.forEach((map) => renderer.initTexture(map));
  const face = plate(shape, W, H, maps[0], DEPTH / 2 + 0.002);
  solid.frustumCulled = false;
  body.add(solid, face);
  const lights = createLights(body, bulbs.length, weak), here = new THREE.Matrix4();
  lights.size(0.36);

  // at: 0 спряталась за верхним краем, 1 висит на месте
  let want = null, shown = null, at = 0, speed = 0, angle = 0, spin = 0, yaw = 0, twist = 0, hung = false, flash = 0, drop = 1, way = 1;

  return {
    root,
    get shown() { return hung ? shown : null; },
    get at() { return at; },
    // spot: { index, x, top, y, width } в единицах сцены: x и top точка подвеса, y центр доски
    show(spot) { want = spot; },
    // Возвращает true в тот миг, когда табличка повисла
    step(dt, still) {
      if (want !== shown && at <= 0.001) {
        // За кадром спокойно меняем надпись и место
        shown = want;
        root.visible = Boolean(shown);
        if (!shown) return false;
        face.material.map = face.material.emissiveMap = maps[shown.index];
        const scale = shown.width / W;
        body.scale.setScalar(scale);
        root.position.set(shown.x, shown.top, root.position.z);
        drop = shown.top - shown.y + (H / 2) * scale; // от подвеса до нижнего края доски
        way = -way;
        at = speed = 0;
        angle = 0.07 * way;
        spin = 0;
        yaw = 0.7 * way;
        twist = 0;
        hung = false;
      }
      if (!shown) return false;
      const stay = want === shown;
      if (still) {
        at = stay ? 1 : 0;
        speed = angle = yaw = 0;
      } else if (stay) {
        speed += ((1 - at) * 13 - speed * 4) * dt;
        at += speed * dt;
      } else {
        hung = false;
        speed = Math.min(speed, 0) - 7 * dt;
        at = Math.max(0, at + speed * dt);
      }
      spin += (-angle * 7 - spin * 0.9) * dt;
      angle += spin * dt;
      twist += (-yaw * 11 - twist * 2.4) * dt;
      yaw += twist * dt;
      flash *= Math.exp(-dt * 2.6);
      if (stay && !hung && at >= 0.97) {
        hung = true;
        flash = 1;
        if (!still) spin += 0.16 * way;
        return true;
      }
      return false;
    },
    pose(t) {
      if (!root.visible) return;
      const scale = body.scale.x, hidden = (1.2 * H * scale) / drop; // запас, чтобы сосульки тоже ушли за край
      root.rotation.z = angle + Math.sin(t * 1.15) * 0.008;
      body.position.y = -drop * (at * (1 + hidden) - hidden);
      body.rotation.y = yaw + Math.sin(t * 0.8) * 0.05;
      bulbs.forEach((p, n) => lights.set(n, p, here, n, twinkle(t, n, flash), 1.15));
      lights.flush();
    },
  };
}
