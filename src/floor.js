import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { fur } from "./fur.js";
import { add, group, paint, palette, seeded, shadowOf, weld } from "./kit.js";
import { createLights, twinkle } from "./lights.js";

const box = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

const CENTRE = [0.5, -0.35];
const SIZE = 3.9;

// Движение снега после приземления: под Шушей он проминается, а вокруг расходится горб.
// Одна формула в двух видах: для снега в шейдере и для вещей, которые на нём стоят.
const swellGLSL = /* glsl */ `
  float swell(float d, float age, float power) {
    float x = d - age * 3.6;
    float hump = cos(x * 2.4) * exp(-x * x * 1.5) * exp(-d * 0.2) * min(1.0, age * 7.0);
    float dent = exp(-d * d * 0.8) * exp(-age * 4.0) * cos(age * 8.0) * min(1.0, age * 25.0);
    return power * (hump - dent * 0.9);
  }`;
function swell(d, age, power) {
  if (age < 0 || age > 4) return 0;
  const x = d - age * 3.6;
  const hump = Math.cos(x * 2.4) * Math.exp(-x * x * 1.5) * Math.exp(-d * 0.2) * Math.min(1, age * 7);
  const dent = Math.exp(-d * d * 0.8) * Math.exp(-age * 4) * Math.cos(age * 8) * Math.min(1, age * 25);
  return power * (hump - dent * 0.9);
}

// Неровности сугроба в его собственных координатах
const drift = (x, z) =>
  0.05 * Math.sin(x * 1.3 + 0.6) * Math.cos(z * 1.5) + 0.025 * Math.sin(x * 2.9 + z * 2.1) + 0.2 * Math.exp(-((x + 2.1) ** 2 + (z + 2.4) ** 2) / 0.9);
const outline = (angle) => SIZE * (1 + 0.03 * Math.sin(angle * 3 + 1) + 0.022 * Math.sin(angle * 5) + 0.014 * Math.sin(angle * 9 + 2));

function snowbank(uniforms, { snow }) {
  // Профиль от центра к краю и дальше под низ: доля радиуса, высота, насколько сильно качается
  const rows = [];
  for (let i = 0; i <= 64; i++) rows.push([(i / 64) * 0.9, 0, 1]);
  for (let i = 1; i <= 16; i++) { const a = (i / 16) * Math.PI * 0.5; rows.push([0.9 + 0.1 * Math.sin(a), -0.34 * (1 - Math.cos(a)), 1]); }
  for (let i = 1; i <= 8; i++) { const a = (i / 8) * Math.PI * 0.5; rows.push([1 - 0.12 * (1 - Math.cos(a)), -0.34 - 0.24 * Math.sin(a), 0.8]); }
  rows.push([0.6, -0.72, 0.5], [0, -0.8, 0.5]);

  const sides = 180, position = [], weight = [], color = [], index = [];
  const top = new THREE.Color(snow ? "#8eaad6" : "#77757c"), low = new THREE.Color(snow ? "#3d64a8" : "#36343c"), c = new THREE.Color();
  rows.forEach(([k, y, w], i) => {
    for (let j = 0; j < sides; j++) {
      const angle = (j / sides) * Math.PI * 2, r = outline(angle) * k;
      const x = Math.cos(angle) * r, z = Math.sin(angle) * r;
      position.push(x, y + drift(x, z) * (y < -0.4 ? 0.4 : 1), z);
      weight.push(w);
      c.copy(top).lerp(low, THREE.MathUtils.smoothstep(-y, 0.12, 0.6));
      color.push(c.r, c.g, c.b);
      if (i) {
        const p = (i - 1) * sides + j, q = (i - 1) * sides + ((j + 1) % sides);
        index.push(p, q, p + sides, q, q + sides, p + sides);
      }
    }
  });
  // Сосульки вытекают из края той же поверхностью: тот же материал и то же движение
  if (snow) {
    const random = seeded(12), levels = 12, around = 14, count = 40;
    const tip = new THREE.Color("#a3bde6");
    for (let n = 0; n < count; n++) {
      const angle = ((n + random() * 0.75) / count) * Math.PI * 2, r = outline(angle) * 0.955;
      const cx = Math.cos(angle) * r, cz = Math.sin(angle) * r;
      const length = 0.16 + random() ** 1.8 * 0.36, width = 0.7 + random() * 0.6;
      const start = position.length / 3, y0 = -0.43 + drift(cx, cz) * 0.4;
      for (let l = 0; l <= levels; l++) {
        const t = l / levels;
        // Широкое основание сходит на нет, как подтаявший снег
        const radius = width * (0.15 * (1 - t) ** 3.2 + 0.04 * (1 - t) ** 0.7) + 0.002;
        c.copy(low).lerp(tip, THREE.MathUtils.smoothstep(t, 0.15, 0.9));
        for (let j = 0; j < around; j++) {
          const a = (j / around) * Math.PI * 2;
          position.push(cx + Math.cos(a) * radius, y0 - t * (length + 0.1), cz + Math.sin(a) * radius);
          weight.push(0.8);
          color.push(c.r, c.g, c.b);
          if (l) {
            const p = start + (l - 1) * around + j, q = start + (l - 1) * around + ((j + 1) % around);
            index.push(p, q, p + around, q, q + around, p + around);
          }
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  geometry.setAttribute("aWeight", new THREE.Float32BufferAttribute(weight, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.9 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        attribute float aWeight; uniform float uAge; uniform float uPower; uniform vec3 uPlace;
        ${swellGLSL}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        vec2 spot = position.xz * uPlace.z + uPlace.xy;
        float away = length(spot);
        float rise = swell(away, uAge, uPower);
        float slope = (swell(away + 0.04, uAge, uPower) - rise) / 0.04;
        objectNormal = normalize(objectNormal - vec3(spot.x, 0.0, spot.y) / max(away, 0.05) * slope * aWeight * max(objectNormal.y, 0.0));`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.y += rise * aWeight;");
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

// Снежная пыль из-под лап при приземлении
export function puff(uniforms, color) {
  const random = seeded(3), direction = [], data = [];
  for (let i = 0; i < 150; i++) {
    const a = random() * Math.PI * 2, speed = 0.9 + random() * 2.1;
    direction.push(Math.cos(a) * speed, 0.8 + random() * 1.9, Math.sin(a) * speed);
    data.push(0.05 + random() ** 2 * 0.17, random());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(direction, 3));
  geometry.setAttribute("aData", new THREE.Float32BufferAttribute(data, 2));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uColor: { value: new THREE.Color(color) } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 aData; uniform float uAge; uniform float uPower; uniform float uPixel; varying float vA;
      void main() {
        float life = 0.65 + aData.y * 0.5, k = clamp(uAge / life, 0.0, 1.0);
        vec3 p = vec3(normalize(position.xz) * 0.55, 0.0).xzy;
        p.xz += position.xz * (1.0 - exp(-uAge * 2.6)) / 2.6 * 1.7;
        p.y = 0.06 + position.y * uAge - 3.1 * uAge * uAge;
        vA = uAge < 0.0 ? 0.0 : (1.0 - k) * min(1.0, uPower * 4.0) * smoothstep(-0.15, 0.05, p.y);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv; gl_PointSize = aData.x * (1.0 + k * 1.6) * uPixel / -mv.z;
      }`,
    fragmentShader: `uniform vec3 uColor; varying float vA;
      void main() { float r = length(gl_PointCoord * 2.0 - 1.0); if (vA <= 0.0 || r > 1.0) discard;
        gl_FragColor = vec4(uColor, smoothstep(1.0, 0.1, r) * vA * 0.75);
        #include <colorspace_fragment>
      }`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 4;
  return points;
}

function gift(parent, yaw, [w, h, d], wrap, ribbon, tilt = 0) {
  const g = group(parent);
  g.rotation.order = "YXZ";
  g.rotation.y = yaw;
  g.rotation.z = tilt;
  g.position.y = Math.abs(Math.sin(tilt)) * w * 0.5;
  const paper = paint(wrap, { roughness: 0.42 }), satin = paint(ribbon, { roughness: 0.3 });
  add(g, box(w, h, d), paper, 0, h / 2);
  add(g, box(w * 1.07, h * 0.24, d * 1.07, 0.03), paper, 0, h * 0.9);
  add(g, box(w * 0.17, h * 1.05, d * 1.09, 0.015), satin, 0, h * 0.52);
  add(g, box(w * 1.09, h * 1.05, d * 0.17, 0.015), satin, 0, h * 0.52);
  const loop = new THREE.TorusGeometry(w * 0.16, w * 0.045, 10, 28);
  for (const s of [-1, 1]) {
    const bow = add(g, loop, satin, s * w * 0.15, h * 1.04 + w * 0.12);
    bow.rotation.set(0.25, 0, s * -0.7);
    bow.scale.set(1.25, 0.8, 1.5);
  }
  add(g, new THREE.SphereGeometry(w * 0.075, 14, 10), satin, 0, h * 1.04 + w * 0.06);
}

// Спираль вокруг ёлки: t от 0 (низ) до 1 (макушка), провод чуть провисает между витками
function spiral(turns, phase, out) {
  const points = [];
  for (let i = 0; i <= 260; i++) {
    const t = i / 260, y = 0.62 + t * 2.5;
    const a = phase + t * turns * Math.PI * 2;
    const r = 1.2 * (1 - (y - 0.5) / 2.95) + out;
    points.push(new THREE.Vector3(Math.cos(a) * r, y - Math.abs(Math.sin(a * 2.5)) * 0.07, Math.sin(a) * r));
  }
  return new THREE.CatmullRomCurve3(points);
}

function hangGarland(tree, weak) {
  const wire = spiral(5, 0.4, 0.25);
  add(tree, new THREE.TubeGeometry(wire, 420, 0.013, 6), paint("#123524", { roughness: 0.6 }));

  // Золотые бусы между витками
  const beadPath = spiral(5, 0.4 + Math.PI, 0.22);
  const beadCount = Math.round(beadPath.getLength() / 0.1);
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.032, 12, 8), paint(palette.gold, { metalness: 0.75, roughness: 0.22 }), beadCount);
  const matrix = new THREE.Matrix4();
  beadPath.getSpacedPoints(beadCount - 1).forEach((p, i) => beads.setMatrixAt(i, matrix.makeTranslation(p)));
  tree.add(beads);

  // Точки чуть вынесены наружу, чтобы ореол не тонул в хвое
  const spots = wire.getSpacedPoints(Math.round(wire.getLength() / 0.34) - 1).map((p) => p.multiply(new THREE.Vector3(1.04, 1, 1.04)));
  const lights = createLights(tree, spots.length, weak), here = new THREE.Matrix4();
  lights.size(0.8, 0.45, 2);
  // Лампочки за ёлкой не должны светить сквозь неё
  const front = spots.map((p) => THREE.MathUtils.smoothstep(p.z / Math.hypot(p.x, p.z), -0.15, 0.6));
  return (t) => {
    spots.forEach((p, n) => lights.set(n, p, here, n, twinkle(t, n), 1.9, front[n]));
    lights.flush();
  };
}

function christmasTree(parent, weak) {
  const { red, cream, gold } = palette;
  const tree = group(parent);
  add(tree, new THREE.CylinderGeometry(0.16, 0.2, 0.7, 20), paint("#5b3a26"), 0, 0.3);
  const tiers = [[1.2, 1.15, 0.5], [0.97, 1.05, 1.12], [0.73, 0.95, 1.72], [0.48, 0.85, 2.28]];
  const balls = [red, gold, cream].map((c) => paint(c, { roughness: 0.18, metalness: 0.25 }));
  const ball = new THREE.SphereGeometry(0.095, 20, 14);
  const toys = group(tree);
  tiers.forEach(([radius, height, y], tier) => {
    const layer = fur((v) => {
      const flat = Math.hypot(v.x, v.z) || 1;
      const r = v.y > 0 ? radius * (1 - v.y) ** 0.85 : radius * flat;
      v.set((v.x / flat) * r, v.y > 0 ? v.y * height : v.y * 0.14, (v.z / flat) * r);
    }, { color: "#164d37", length: 0.2, density: 26, layers: 14, detail: 36 });
    layer.position.y = y;
    tree.add(layer);
    shadowOf(tree, new THREE.ConeGeometry(radius, height, 20), 0, y + height / 2);

    const n = 9 - tier * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + tier * 0.7;
      add(toys, ball, balls[(i + tier) % 3], Math.cos(a) * (radius + 0.1), y, Math.sin(a) * (radius + 0.1));
    }
  });

  weld(toys, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0.25 }));
  const garland = hangGarland(tree, weak);

  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.12 : 0.27;
    shape[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  const star = add(tree, new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelSize: 0.03, bevelThickness: 0.05, bevelSegments: 4 }),
    paint(gold, { emissive: "#ffab2e", emissiveIntensity: 0.9, roughness: 0.3 }), 0, 3.36, -0.02);

  return (t) => {
    garland(t);
    star.rotation.y = Math.sin(t * 0.8) * 0.35;
  };
}


export function createFloor({ newYear, weak }) {
  const root = new THREE.Group();
  const { red, cream, gold, green, navy } = palette;
  // uPlace: сдвиг x, z и масштаб сугроба, чтобы волна всегда шла от Шуши
  const uniforms = { uAge: { value: 99 }, uPower: { value: 0 }, uPlace: { value: new THREE.Vector3() }, uPixel: { value: 1 } };
  const bank = group(root);
  bank.add(snowbank(uniforms, { snow: newYear }));
  root.add(puff(uniforms, newYear ? "#eef5ff" : "#b9b6bd"));

  const things = [];
  const put = (x, z, build) => {
    const spot = group(root);
    things.push({ spot, tick: build(spot), plan: [x, z], home: [x, z], ground: 0, size: 1 });
  };
  if (newYear) {
    put(2.1, -2.1, (parent) => christmasTree(parent, weak));
    const wrapping = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36 });
    const gifts = [
      // под ёлкой
      [1.15, -1.5, 0.3, [0.62, 0.5, 0.62], red, cream], [1.95, -0.85, -0.2, [0.5, 0.72, 0.5], cream, red],
      [2.75, -0.95, 0.5, [0.74, 0.4, 0.56], navy, gold], [3.4, -1.45, -0.4, [0.5, 0.5, 0.5], gold, red],
      [2.45, -0.25, 0.9, [0.34, 0.3, 0.34], green, gold],
      // раскиданы вокруг Шуши
      [-1.75, -1.0, 0.5, [0.66, 0.56, 0.66], navy, cream], [-2.35, -0.15, -0.5, [0.46, 0.42, 0.46], red, gold],
      [-1.45, 0.9, 0.7, [0.4, 0.34, 0.4], gold, navy], [1.6, 0.8, -0.5, [0.44, 0.34, 0.44], red, cream],
      [-2.5, -1.35, 0.2, [0.5, 0.64, 0.5], cream, green, 0.5], [2.95, 0.5, 0.4, [0.32, 0.3, 0.32], cream, navy],
    ];
    for (const [x, z, ...look] of gifts) put(x, z, (spot) => { gift(spot, ...look); weld(spot, wrapping); });
  }

  // Тёплый свет от ёлки живёт отдельно от неё: если лампа исчезнет из сцены,
  // three.js заново соберёт шейдеры всех предметов, и анимация дёрнется
  const lamp = new THREE.PointLight("#ffb765", newYear ? 9 : 0, 6, 1.7);

  let started = -99, power = 0, scale = 1;
  const up = new THREE.Vector3(0, 1, 0), normal = new THREE.Vector3(), offset = new THREE.Vector3(), axis = new THREE.Vector3(0, 0, 1);
  const ground = (x, z) => drift((x - bank.position.x) / scale, (z - bank.position.z) / scale);
  return {
    root,
    bank,
    lamp,
    ripple(t, strength) { started = t; power = strength; },
    // Высота снега под Шушей: он проминает его и пружинит вместе с ним
    under: (t) => ground(0, 0) - 0.03 + swell(0, t - started, power),
    resize(narrow, pixel) {
      // На телефоне сугроб меньше, чтобы был виден целиком, и всё на нём стоит теснее
      scale = narrow ? 0.62 : 1;
      uniforms.uPixel.value = pixel;
      bank.position.set(narrow ? 0.12 : CENTRE[0], 0, narrow ? -0.3 : CENTRE[1]);
      bank.scale.set(scale, 1, scale);
      uniforms.uPlace.value.set(bank.position.x, bank.position.z, scale);
      things.forEach((thing, i) => {
        const [x, z] = thing.plan;
        let px = bank.position.x + (x - CENTRE[0]) * scale, pz = bank.position.z + (z - CENTRE[1]) * scale;
        const gap = Math.hypot(px, pz), free = i === 0 ? 1.75 : 1.4;
        if (narrow && gap < free) { px *= free / gap; pz *= free / gap; }
        thing.ground = ground(px, pz) - 0.035;
        thing.home = [px, pz];
        thing.size = narrow ? 0.74 : i === 0 ? 0.95 : 1;
        thing.spot.scale.setScalar(thing.size);
      });
    },
    // pull: сколько секунд дыра уже тянет, target: где она в сцене
    update(t, pull = -1, target) {
      const age = t - started;
      uniforms.uAge.value = age;
      uniforms.uPower.value = power;
      things.forEach(({ spot, tick, ground: y, home, size }, i) => {
        const [x, z] = home, d = Math.hypot(x, z);
        const rise = swell(d, age, power), slope = (swell(d + 0.05, age, power) - rise) / 0.05;
        // Вещь едет на гребне вместе со снегом и наклоняется по его склону
        spot.position.set(x, y + rise, z);
        spot.quaternion.setFromUnitVectors(up, normal.set((-x / d) * slope * 0.7, 1, (-z / d) * slope * 0.7).normalize());
        tick?.(t);
        if (!i) lamp.position.set(-0.6 * size + x, 1.5 * size + y + rise, 1.9 * size + z);
        if (pull < 0) return;
        // Сначала подарки по одному, ёлка держится дольше всех: отрыв, спираль, дыра
        const u = THREE.MathUtils.clamp((pull - (i ? 0.25 + ((i * 5) % 11) * 0.075 : 0.95)) / (i ? 1.15 : 1.3), 0, 1);
        const e = u ** 3, angle = e * 3.4;
        offset.copy(spot.position).sub(target).multiplyScalar(1 - e).applyAxisAngle(axis, angle);
        spot.position.copy(target).add(offset);
        spot.position.y += Math.sin(Math.min(1, u * 1.6) * Math.PI) * 0.35;
        spot.rotateZ(u * u * (i % 2 ? 5 : -5) * (i ? 1 : 0.35));
        spot.rotateX(-u * u * (i ? 3.5 : 1.2));
        spot.scale.setScalar(size * Math.max(0.001, 1 - e));
        spot.visible = u < 1;
        if (!i) lamp.intensity = 9 * (1 - e);
      });
    },
  };
}
