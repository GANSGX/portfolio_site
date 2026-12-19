import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { puff } from "./floor.js";
import { fur } from "./fur.js";
import { add, blanket, group, paint, palette, seeded, shadowOf, weld } from "./kit.js";
import { createLights, twinkle } from "./lights.js";
import { createBag, createCoins } from "./brand.js";
import { createBooks } from "./books.js";
import { createFire } from "./fire.js";
import { createSpaffy } from "./spaffy.js";
import { createGoods, REACH } from "./goods.js";
import { createHall, createRocket, createTent } from "./places.js";
import { createTower } from "./tower.js";

// Маленькая планета с домиком. Ноль группы: самая макушка, на ней стоит Шуша
export const RADIUS = 4.3;
const { clamp, smoothstep, lerp } = THREE.MathUtils;

// Неровности: ближе к макушке ровно, чтобы лапы не висели
const bumps = (x, y, z) => (0.12 * Math.sin(x * 1.9 + 1) * Math.cos(z * 1.6 + y) + 0.07 * Math.sin(y * 3.1 + x * 2.3) + 0.035 * Math.sin(z * 4.7 - x * 3.3) * Math.sin(y * 4 + 1))
  * smoothstep(Math.hypot(x, z), 1.5, 2.8);

function ball(snow, weak) {
  const geometry = new THREE.SphereGeometry(RADIUS, weak ? 72 : 144, weak ? 48 : 96), { position } = geometry.attributes;
  const top = new THREE.Color(snow ? "#87a3d2" : "#77747e"), low = new THREE.Color(snow ? "#27478a" : "#26242c"), c = new THREE.Color(), p = new THREE.Vector3(), color = [];
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const lift = bumps(p.x, p.y, p.z);
    c.copy(top).lerp(low, smoothstep(-p.y, -RADIUS * 0.96, RADIUS * 0.1));
    color.push(c.r, c.g, c.b);
    p.multiplyScalar(1 + lift / RADIUS);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.9 }));
  mesh.position.y = -RADIUS;
  mesh.receiveShadow = true;
  return mesh;
}

// Сугроб на макушке: пухнет, когда в него воткнулись. Единица высоты: полный сугроб
function heap(snow) {
  const profile = [];
  for (let i = 0; i <= 26; i++) { const r = (i / 26) * 2.1; profile.push(new THREE.Vector2(r, Math.exp(-r * r * 1.15) - 0.012)); }
  const geometry = new THREE.LatheGeometry(profile.reverse(), 48), { position } = geometry.attributes;
  // Края ложатся по шару
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i), k = 1 + 0.1 * Math.sin(Math.atan2(z, x) * 3 + 1);
    position.setXYZ(i, x * k, position.getY(i), z * k);
  }
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ color: snow ? "#87a3d2" : "#77747e", roughness: 0.9, envMapIntensity: 0.9, side: THREE.DoubleSide });
  // Загиб по шару делаем в шейдере, чтобы высота менялась, а кривизна нет
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
      objectNormal = normalize(objectNormal / max(objectNormal.y, 0.05) + vec3(position.x, 0.0, position.z) / (${RADIUS.toFixed(2)} * max(0.05, length(modelMatrix[1].xyz))));`).replace("#include <project_vertex>", `
      float far = dot(position.xz, position.xz);
      transformed.y -= (${RADIUS.toFixed(2)} - sqrt(max(0.0, ${(RADIUS * RADIUS).toFixed(2)} - far)) + 0.07 * smoothstep(1.2, 3.8, far)) / max(0.05, length(modelMatrix[1].xyz));
      #include <project_vertex>`);
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

function cottage(parent, { newYear, weak }) {
  const W = 1.75, D = 1.35, H = 0.98, PEAK = 0.82;
  const log = paint("#6d4023"), dark = paint("#4a2a16"), stone = paint("#6a6670", { roughness: 0.9 }), white = paint(newYear ? "#dfe8f8" : "#54323c", { roughness: 0.9 });
  const house = group(parent), solid = group(house);
  // Сруб из брёвен
  const beam = new THREE.CylinderGeometry(0.094, 0.094, 1, weak ? 8 : 14);
  for (let n = 0; n < 6; n++) {
    const y = 0.07 + n * 0.165;
    for (const s of [-1, 1]) {
      const long = add(solid, beam, log, 0, y, (s * D) / 2);
      long.rotation.z = Math.PI / 2;
      long.scale.y = W + 0.24;
      const side = add(solid, beam, log, (s * W) / 2, y + 0.08, 0);
      side.rotation.x = Math.PI / 2;
      side.scale.y = D + 0.24;
    }
  }
  // Фронтон и крыша: конёк идёт к зрителю
  const gable = new THREE.Shape().moveTo(-W / 2 - 0.04, 0).lineTo(W / 2 + 0.04, 0).lineTo(0, PEAK).closePath();
  add(solid, new THREE.ExtrudeGeometry(gable, { depth: D, bevelEnabled: false }), dark, 0, H, -D / 2);
  const slope = Math.atan2(PEAK, W / 2 + 0.04), length = Math.hypot(PEAK, W / 2) + 0.3, deep = D + 0.5;
  for (const s of [-1, 1]) {
    const half = group(solid, 0, H + PEAK + 0.03);
    half.rotation.z = -s * slope;
    add(half, new THREE.BoxGeometry(length, 0.07, deep), dark, (s * length) / 2 - s * 0.02, 0);
    add(half, blanket(length - 0.02, deep - 0.06, newYear ? 0.17 : 0.06), white, (s * length) / 2, 0.035);
  }
  if (newYear) add(solid, new THREE.CapsuleGeometry(0.13, deep - 0.28, 6, 14), white, 0, H + PEAK + 0.12).rotation.x = Math.PI / 2;
  add(solid, new THREE.BoxGeometry(0.27, 0.72, 0.27), stone, 0.5, H + PEAK + 0.05, -0.25);
  add(solid, new THREE.BoxGeometry(0.36, 0.1, 0.36), stone, 0.5, H + PEAK + 0.42, -0.25);
  if (newYear) add(solid, new THREE.SphereGeometry(0.2, 18, 12), white, 0.5, H + PEAK + 0.47, -0.25).scale.set(1, 0.45, 1);
  // Дверь с крыльцом
  const z = D / 2 + 0.1;
  add(solid, new THREE.BoxGeometry(0.5, 0.82, 0.05), dark, 0.36, 0.43, z - 0.02);
  add(solid, new THREE.BoxGeometry(0.4, 0.74, 0.06), paint(palette.red), 0.36, 0.4, z);
  add(solid, new THREE.SphereGeometry(0.028, 10, 8), paint(palette.gold), 0.23, 0.4, z + 0.045);
  add(solid, new THREE.BoxGeometry(0.72, 0.1, 0.34), stone, 0.36, 0.02, z + 0.14);
  // Рамы
  const glowing = [[-0.4, 0.52, 0.5, 0.46], [0, H + 0.3, 0.3, 0.3]];
  for (const [x, y, w, h] of glowing) {
    const front = y > H ? D / 2 + 0.02 : z - 0.03;
    add(solid, new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.06), dark, x, y, front);
    for (const [bw, bh] of [[w, 0.035], [0.035, h]]) add(solid, new THREE.BoxGeometry(bw, bh, 0.05), dark, x, y, front + 0.05);
    if (newYear) add(solid, new THREE.CapsuleGeometry(0.05, w, 4, 10), white, x, y - h / 2 - 0.02, front + 0.07).rotation.z = Math.PI / 2;
  }
  weld(solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));
  // Тёплый свет в окнах
  const panes = mergeGeometries(glowing.map(([x, y, w, h]) => new THREE.PlaneGeometry(w, h).translate(x, y, (y > H ? D / 2 + 0.02 : z - 0.03) + 0.035)));
  const pane = new THREE.MeshBasicMaterial({ color: "#ffbe5c", toneMapped: false });
  const screen = new THREE.Color("#8fd0ff");
  house.add(new THREE.Mesh(panes, pane));

  // Гирлянда по краю крыши
  const spots = [];
  if (newYear) {
    const points = [];
    for (let n = 0; n <= 24; n++) {
      const u = (n / 24) * 2 - 1, wave = Math.abs(Math.sin(n * 0.785)) * 0.05;
      points.push(new THREE.Vector3(u * (W / 2 + 0.2), H + PEAK - Math.abs(u) * (PEAK + 0.19) - 0.05 - wave, deep / 2 + 0.03));
    }
    const path = new THREE.CatmullRomCurve3(points);
    add(house, new THREE.TubeGeometry(path, 70, 0.009, 5), paint("#0f3020"));
    spots.push(...path.getSpacedPoints(15));
  }
  const lights = createLights(house, spots.length, weak), here = new THREE.Matrix4();
  lights.size(0.5);
  return {
    house,
    chimney: new THREE.Vector3(0.5, H + PEAK + 0.55, -0.25),
    size: [W, H + PEAK, D / 2],
    // code: хозяин сел за компьютер, в окнах мерцает экран
    tick(t, code) {
      pane.color.set("#ffbe5c").lerp(screen, code * 0.85).multiplyScalar((0.95 + 0.05 * Math.sin(t * 7) * Math.sin(t * 2.3)) * (1 + code * (0.35 + 0.2 * Math.sin(t * 13) * Math.sin(t * 5.1)))); // в камине живой огонь
      spots.forEach((p, n) => lights.set(n, p, here, n, twinkle(t, n)));
      lights.flush();
    },
  };
}

function smoke() {
  const random = seeded(8), data = [];
  for (let i = 0; i < 16; i++) data.push(i / 16, random(), random());
  const geometry = new THREE.BufferGeometry(), uniforms = { uTime: { value: 0 }, uPixel: { value: 1 } };
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(data, 3));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime, uPixel; varying float vA;
      void main() {
        float k = fract(position.x + uTime * 0.13);
        vec3 p = vec3(sin(k * 5.0 + position.y * 6.0) * 0.12 * k + k * k * 0.5, k * 1.9, (position.z - 0.5) * 0.2 * k);
        vA = smoothstep(0.0, 0.12, k) * (1.0 - k) * 0.34;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv; gl_PointSize = (0.2 + k * 0.62) * uPixel / -mv.z;
      }`,
    fragmentShader: `varying float vA; void main() { float r = length(gl_PointCoord * 2.0 - 1.0); if (r > 1.0) discard;
      gl_FragColor = vec4(vec3(0.72, 0.78, 0.9), smoothstep(1.0, 0.0, r) * vA); }`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 4;
  return { points, uniforms };
}

function fir(parent, size, snow) {
  add(parent, new THREE.CylinderGeometry(0.09, 0.12, 0.5, 10), paint("#4a2d1c"), 0, 0.15);
  [[0.66, 0.78, 0.28], [0.5, 0.7, 0.72], [0.33, 0.62, 1.14]].forEach(([radius, height, y]) => {
    for (const cap of snow ? [0, 1] : [0]) {
      // Поверх хвои лежит такой же ярус поменьше, только белый
      const r = radius * (cap ? 0.62 : 1), h = height * (cap ? 0.66 : 1);
      const layer = fur((v) => {
        const flat = Math.hypot(v.x, v.z) || 1, out = v.y > 0 ? r * (1 - v.y) ** 0.85 : r * flat;
        v.set((v.x / flat) * out, v.y > 0 ? v.y * h : v.y * 0.1, (v.z / flat) * out);
      }, { color: cap ? "#e9f0fc" : "#164d37", length: cap ? 0.12 : 0.15, density: 18, layers: cap ? 7 : 11, detail: 24 });
      layer.position.y = y + (cap ? height - h + 0.16 : 0);
      parent.add(layer);
    }
    shadowOf(parent, new THREE.ConeGeometry(radius, height, 14), 0, y + height / 2);
  });
  parent.scale.setScalar(size);
}

export function createPlanet({ newYear, weak }) {
  const root = new THREE.Group();
  root.visible = false;
  root.add(ball(newYear, weak));
  const mound = heap(newYear);
  root.add(mound);

  // Ставит вещь на шар: side и back задают наклон от макушки вбок и вглубь, в радианах
  const up = new THREE.Vector3(0, 1, 0), normal = new THREE.Vector3();
  const plant = (side, back, sink = 0.06) => {
    const spot = group(root);
    normal.set(Math.sin(side), Math.cos(side) * Math.cos(back), -Math.sin(back)).normalize();
    spot.quaternion.setFromUnitVectors(up, normal);
    spot.position.copy(normal).multiplyScalar(RADIUS - sink);
    spot.position.y -= RADIUS;
    return group(spot);
  };
  const yard = plant(-0.53, 0.14, 0.12);
  yard.rotation.y = 0.42;
  const home = cottage(yard, { newYear, weak });
  // Планета одна на все остановки: пока её не видно, домик меняется на место работы. Порядок как у указателей
  const sites = [
    [createTower, -0.5, 0.42, 0.28, 0.3, -0.2], [createRocket, -0.47, 0.3, 0.2, 0.2, -0.3],
    [createTent, -0.5, 0.16, 0.2, 0.4, -0.24], [createHall, -0.53, 0.3, 0.34, 0.36, -0.28],
  ].map(([create, side, back, sink, turn, lean]) => {
    const spot = plant(side, back, sink);
    spot.rotation.set(0, turn, lean); // почти ровно, а то совсем завалится
    spot.visible = false;
    return [spot, create(spot, { newYear, weak })];
  });
  let spot = yard, thing = home;
  // У Яндекса в снегу стоит пакет из Лавки, из него сыплются монетки
  const HOME = -1.87, shelf = group(root), bag = createBag(shelf, newYear), coins = createCoins(root, new THREE.Vector3(0, -RADIUS, 0), RADIUS);
  const goods = createGoods(root, RADIUS);
  let bagX = HOME, goal = HOME, playing = false;
  function slide(dt) {
    const was = bagX, z = 1.6;
    bagX = THREE.MathUtils.damp(bagX, playing ? goal : HOME, playing ? 16 : 5, dt);
    const speed = dt ? (bagX - was) / dt : 0;
    shelf.position.set(bagX, Math.sqrt(RADIUS * RADIUS - bagX * bagX - z * z) - RADIUS - 0.1, z);
    shelf.rotation.set(0.08, playing ? 0 : 0.3, clamp(-bagX * 0.07 - speed * 0.035, -0.45, 0.45));
  }
  slide(0);
  shelf.visible = false;
  let over = false, past = 0;
  // У стартапа рядом с ракетой стоит Спаффи
  const stand = group(root), spaffy = createSpaffy(stand, newYear), rocket = sites[1][1], PAL = new THREE.Vector3();
  const seat = (spot, x, z) => { // ставит на снег в точку (x, z)
    PAL.set(x, Math.sqrt(RADIUS ** 2 - x * x - z * z), z);
    spot.position.copy(PAL).multiplyScalar(1 + (bumps(PAL.x, PAL.y, PAL.z) - 0.07) / RADIUS).y -= RADIUS;
  };
  seat(stand, -2.32, 1.5);
  stand.rotation.set(0.06, 0.25, 0.08);
  stand.visible = false;
  // У палатки фрилансера горит костёр
  const hearth = group(root), fire = createFire(hearth, newYear);
  seat(hearth, -1.95, 1.95);
  hearth.rotation.set(0.3, 0, 0.3);
  hearth.visible = false;
  // У ратуши стопка библиотечных книг
  const pile = group(root), books = createBooks(pile, newYear);
  seat(pile, -1.95, 1.95);
  pile.rotation.set(0.3, 0.25, 0.3);
  pile.scale.setScalar(0.8);
  pile.visible = false;
  let pal = false, quiz = false;
  // Углы вещи в мировых координатах
  const around = (what, [w, h, z]) => {
    what.updateWorldMatrix(true, false);
    return [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([x, y]) => new THREE.Vector3((x * w) / 2, y * h, z).applyMatrix4(what.matrixWorld));
  };
  const tiny = ball(newYear, true);
  const firs = [[0.5, 0.3, 1.02], [0.74, 0.08, 0.74], [0.3, 0.55, 0.8], [-0.98, 0.02, 0.6]].map(([side, back, size]) => {
    const tree = plant(side, back);
    fir(tree, size, newYear);
    return tree;
  });

  const air = smoke();
  air.points.position.copy(home.chimney);
  yard.add(air.points);
  const dust = { uAge: { value: 99 }, uPower: { value: 0 }, uPixel: air.uniforms.uPixel };
  root.add(puff(dust, newYear ? "#eef5ff" : "#b9b6bd"));

  const REST = 0.16; // сугроб в покое
  let hit = -99, height = REST, speed = 0, rest = REST, full = REST;
  const lampAt = new THREE.Vector3(), warm = new THREE.Color(), cold = new THREE.Color("#8fc8ff");
  let code = 0, codes = false;
  return {
    root,
    uPixel: air.uniforms.uPixel,
    code(on) { codes = on; },
    // index: номер места работы, -1: домик, -2: ничего, просто снежный холмик
    // flat: сугроба почти нет, на ровном стоит башня
    dress(index, flat) {
      rest = full = flat ? 0.02 : REST;
      if (flat) height = rest;
      mound.visible = !flat;
      firs.forEach((tree, i) => { tree.visible = !flat || i > 1; });
      spot.visible = false;
      [spot, thing] = index < 0 ? [yard, home] : sites[index];
      spot.visible = index > -2;
      shelf.visible = index === 0;
      stand.visible = index === 1;
      hearth.visible = index === 2;
      pile.visible = index === 3;
      pal = quiz = false;
      rocket.reset();
      if (index !== 0) { coins.mesh.visible = playing = false; goods.clear(); }
    },
    // Маленькая планетка с местом работы наверху, для трассы. Огоньков на ней нет: гирлянда висит на стрелке
    mini(index) {
      const root = new THREE.Group(), [, site] = sites[index], scale = [1.62, 2.15, 2.9, 2.05][index];
      site.tick(0, 0);
      const copy = site.root.clone(true), extra = [];
      copy.traverse((o) => { if (o.isPoints || (o.isInstancedMesh && o.material.isShaderMaterial)) extra.push(o); });
      extra.forEach((o) => o.removeFromParent());
      copy.scale.setScalar(scale);
      copy.position.y = -0.5;
      copy.rotation.y = 0.35;
      root.add(tiny.clone(), copy);
      return root;
    },
    // Углы домика или места работы в мировых координатах
    corners() {
      return around(spot, thing.size);
    },
    // Пакет Лавки: углы, заглянуть внутрь, фонтан монеток
    goods() {
      return shelf.visible ? around(shelf, bag.size) : null;
    },
    // Спаффи, костёр или книги: углы, гость навёлся, идёт тест, и что вышло: "good", "bad" или "launch"
    pal() { return stand.visible ? around(stand, spaffy.size) : hearth.visible ? around(hearth, fire.size) : pile.visible ? around(pile, books.size) : null; },
    greet(on) { pal = on; },
    quiz(on) { quiz = on; },
    cheer(how) {
      if (hearth.visible) return fire.jump(past);
      if (pile.visible) return books.jump(past);
      if (how === "bad") return spaffy.droop(past);
      spaffy.jump(past);
      if (how === "launch") rocket.launch(); else rocket.boost();
    },
    peek(on) { over = on; },
    // Игра: rules из order.js, null: время вышло. steer: куда ехать пакету, x на планете
    play(rules) {
      if (!rules) { goods.stop(); return; }
      playing = true;
      over = false;
      goal = bagX;
      goods.start(rules);
    },
    unplay() { playing = false; goods.clear(); },
    steer(x) { goal = clamp(x, -REACH, REACH); },
    nudge(x) { goal = clamp(goal + x, -REACH, REACH); },
    get busy() { return stand.visible && (rocket.flying || spaffy.busy(past)); }, // двигается, тени пора обновить
    get playing() { return playing || quiz; },
    get falling() { return goods.falling; },
    get target() { return goods.low; },
    coins() {
      if (!shelf.visible) return;
      shelf.updateMatrix();
      coins.burst(new THREE.Vector3(0, 1, 0).applyMatrix4(shelf.matrix));
      bag.jump(past);
    },
    resize(pixel) { air.uniforms.uPixel.value = pixel; },
    // В снег прилетели. deep: воткнулись с головой, сугроб вспухает
    hit(t, power, deep) {
      hit = t;
      dust.uPower.value = power;
      full = deep ? 0.78 : rest;
      speed += deep ? 9 : -2.5;
    },
    settle() { full = rest; },
    get ground() { return height - 0.05; },
    step(dt) {
      code = THREE.MathUtils.damp(code, codes ? 1 : 0, 7, dt);
      speed += ((full - height) * 150 - speed * 13) * dt;
      height = clamp(height + speed * dt, 0.05, 1.3);
      // Свои часы: игра идёт, даже если гость отключил анимации и остальная сцена замерла
      past += dt;
      if (shelf.visible) { slide(dt); bag.tick(past, dt, over, playing); goods.tick(dt, shelf.position); coins.tick(dt); }
      if (stand.visible) { spaffy.tick(past, dt, pal || rocket.flying); rocket.step(dt); }
      if (hearth.visible) fire.tick(past, dt, pal);
      if (pile.visible) books.tick(past, dt, pal);
    },
    // lamp: общая лампа сцены, её свет падает из окна на снег
    update(t, lamp) {
      mound.scale.y = height;
      dust.uAge.value = t - hit;
      air.uniforms.uTime.value = t;
      thing.tick(t, code);
      lampAt.set(-0.25, 0.75, 1.35).applyMatrix4(spot.matrixWorld);
      lamp.position.copy(lampAt);
      lamp.intensity = lerp(6.2, 6.8, Math.sin(t * 7) * 0.5 + 0.5) * (1 + code * 0.9);
      lamp.color.copy(warm.set("#ffb765")).lerp(cold, code * 0.8);
    },
  };
}
