import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { dress } from "./frost.js";
import { glyphs } from "./glyphs.js";
import { createLights, twinkle } from "./lights.js";

const DEPTH = 0.24; // толщина буквы в долях кегля
const tops = { a: [-0.25, 0.25], o: [-0.25, 0.25], n: [-0.4, 0.4], d: [-0.55, 0], m: [-0.7, -0.2] }; // где у букв сверху ровно, в долях полуширины
const BEVEL = 0.016;
const { clamp, lerp, smootherstep } = THREE.MathUtils;

function outline(d) {
  const path = new THREE.ShapePath();
  for (const [, kind, rest] of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const n = rest.split(" ").map((v) => v / 1000);
    if (kind === "M") path.moveTo(...n);
    else if (kind === "L") path.lineTo(...n);
    else if (kind === "Q") path.quadraticCurveTo(...n);
    else if (kind === "C") path.bezierCurveTo(...n);
  }
  return path.toShapes();
}

// Цельная толстая буква с мягкой кромкой. Ноль: середина буквы на линии строки
const bare = new Map();
function sculpt(char, detail) {
  if (!bare.has(char)) {
    const { w, d } = glyphs[char];
    const raw = new THREE.ExtrudeGeometry(outline(d), {
      depth: DEPTH - BEVEL * 2, curveSegments: detail, bevelEnabled: true,
      bevelSize: BEVEL, bevelOffset: -BEVEL, bevelThickness: BEVEL, bevelSegments: 4,
    });
    raw.translate(-w / 2000, 0, BEVEL - DEPTH / 2);
    bare.set(char, toCreasedNormals(raw, 0.45));
  }
  return bare.get(char);
}

// aPlain: 1 у самой буквы, 0 у снега, льда и провода
function mark(geometry, plain, side) {
  const count = geometry.attributes.position.count;
  geometry.deleteAttribute("uv");
  geometry.setAttribute("aPlain", new THREE.BufferAttribute(new Float32Array(count).fill(plain), 1));
  if (side) {
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) side.toArray(colors, i * 3);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  }
  return geometry;
}

// Имя, где каждая буква живёт отдельно: свои пружины, свой прыжок, свой наклон
export function createLetters(text, { weak, newYear }) {
  const root = new THREE.Group();
  root.visible = false;
  root.position.z = 0.3;
  // Лицо ровно того же цвета, что и текст сайта, без бликов. Освещаются и темнеют только бока
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  const side = new THREE.Color("#8d857b"), bulbs = []; // bulbs: лампочки, i: номер буквы, p: место на ней
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aPlain; varying float vFront;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFront = normal.z * aPlain;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vFront;")
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>
        // Буква отвернулась: лицо чуть притухает, и наклон видно
        float facing = mix(0.6, 1.0, smoothstep(0.5, 0.97, normal.z));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.965, 0.953, 0.933) * facing, smoothstep(0.3, 0.95, vFront));`);
  };
  const list = [...text].map((char, i) => {
    let geometry = mark(sculpt(char, weak ? 4 : 10).clone(), 1, side);
    if (newYear) {
      const extra = dress(outline(glyphs[char].d), glyphs[char].w / 2000, DEPTH, i, weak);
      geometry = mergeGeometries([geometry, mark(extra.geometry, 0)]);
      extra.bulbs.forEach((p) => bulbs.push({ i, p }));
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    const pivot = new THREE.Group();
    pivot.add(mesh);
    root.add(pivot);
    return {
      i, pivot, x: 0, half: 0, wait: 0,
      // положение и скорость: высота, наклон вперёд, поворот вокруг оси, наклон вбок
      at: [0, 0, 0, 0], v: [0, 0, 0, 0], aim: [0, 0, 0, 0], queue: [],
    };
  });
  const lights = createLights(root, bulbs.length, weak);
  let flash = 0; // вспышка гирлянды от удара

  const spring = [[150, 10], [95, 7], [80, 7], [105, 7]];
  let size = 1, base = 0, time = 0, over = null, busy = false;

  // Где стоят буквы: всё имя на главной или только его хвост заголовком раздела
  const sets = { home: null, title: null };
  let set = "home", trip = -1; // trip: сколько секунд летят на новое место
  const place = (name, letter) => { const s = sets[name], x = s.xs[letter.i]; return x === undefined ? null : { x, y: s.line, em: s.em }; };
  function settle() {
    ({ em: size, line: base } = sets[set]);
    lights.size(size * (size < 1 ? 0.42 : 0.27));
    for (const letter of list) {
      const spot = place(set, letter);
      letter.off = !spot;
      if (!spot) continue;
      letter.half = (glyphs[text[letter.i]].w / 2000) * size;
      letter.x = spot.x;
    }
    busy = true;
  }
  // Положение буквы в полёте. fall: насколько камера уже опустилась
  const pose = { x: 0, y: 0, z: 0, em: 1, rx: 0, rz: 0, seen: true };
  function fly(letter, fall) {
    const here = place("home", letter), there = place("title", letter), n = letter.i - sets.title.first;
    const way = letter.i % 2 ? 1 : -1;
    Object.assign(pose, here, { z: 0, rx: 0, rz: 0, seen: true });
    if (!there) {
      // Осталась на главной: толчок подбрасывает её, а камера улетает вниз
      const t = set === "title" ? Math.max(0, trip - 0.36) : 0;
      pose.y += fall + t * 2.2;
      pose.x += Math.sign(here.x || way) * t * t * 3;
      pose.z = way * t;
      pose.rx = t * 3 * way;
      pose.rz = t * 2 * way;
      pose.seen = fall < 14;
    } else if (set === "title") {
      // Отстала, догнала сверху, покружила рядом с Шушей и встала заголовком
      const a = smootherstep(trip, 0.42, 0.95), b = smootherstep(trip, 1 + n * 0.05, 1.5 + n * 0.05), c = smootherstep(trip, 1.8 + n * 0.06, 2.4 + n * 0.06);
      const turn = (n / 5) * Math.PI * 2 + trip * 1.6, wide = sets.title.wide;
      const ring = [Math.cos(turn) * wide, 1.5 + Math.sin(turn) * 1.15, Math.sin(turn + 1) * 0.8];
      pose.em = lerp(here.em, Math.min(here.em, there.em), b);
      pose.em = lerp(pose.em, there.em, c);
      pose.x = lerp(lerp(here.x * (1 + a * 0.4), ring[0], b), there.x, c);
      pose.y = lerp(lerp(here.y + a * 8, ring[1], b), there.y, c);
      pose.z = lerp(ring[2] * b, 0, c);
      pose.rx = (a * 2 + b * 2 * (1 - c)) * way * Math.PI * (1 - c);
      pose.rz = Math.sin(trip * 3 + n * 2) * 0.5 * b * (1 - c) + a * way * (1 - b);
    } else {
      const u = smootherstep(trip, 0.2 + n * 0.05, 1.15 + n * 0.05);
      for (const key of ["x", "y", "em"]) pose[key] = lerp(there[key], here[key], u);
      pose.z = Math.sin(u * Math.PI) * -2.4; // облетают Шушу сзади
      pose.y += Math.sin(u * Math.PI) * way * 0.5;
      pose.rx = u * Math.PI * 2 * way;
    }
    return pose;
  }

  const kick = (letter, delay, push) => letter.queue.push([time + delay, push]);

  return {
    root,
    get busy() { return busy; },
    get bound() { return [base - size * 0.1, base + size * 0.8]; },
    // spots: где у букв начало в единицах сцены, line: высота строки, em: кегль
    // title: то же для букв, которые станут заголовком раздела, начиная с first. wide: каким кругом они летят
    layout(spots, line, em, plane, title) {
      root.position.z = plane;
      const middles = (from, at, k) => Object.fromEntries(at.map((x, n) => [from + n, x + (glyphs[text[from + n]].w / 2000) * k]));
      sets.home = { xs: middles(0, spots, em), line, em };
      sets.title = { ...title, xs: middles(title.first, title.spots, title.em) };
      settle();
    },
    // Летят на новое место: "home" или "title"
    go(where, still) {
      set = where;
      trip = still ? -1 : 0;
      over = null;
      for (const letter of list) { letter.aim = [0, 0, 0, 0]; letter.queue = []; letter.wait = 0; }
      settle();
    },
    // Буквы по одной выныривают снизу и кувырком встают на место
    enter(still) {
      root.visible = true;
      list.forEach((letter, i) => {
        letter.queue = [];
        letter.at = still ? [0, 0, 0, 0] : [-2.6, -2.4, 0.5 * (i % 2 ? 1 : -1), 0.35 * (i % 2 ? -1 : 1)];
        letter.v = [0, 0, 0, 0];
        letter.wait = still ? 0 : 0.05 + i * 0.05;
      });
      over = null;
      busy = true;
    },
    // Шуша приземлился на буквы: те, что под ним, проседают, остальных подбрасывает по очереди
    land(force, x) {
      flash = force;
      for (const letter of list) {
        if (letter.off) continue;
        const away = letter.x - x, far = Math.abs(away) / size, sign = Math.sign(away) || 1;
        if (far < 0.62) {
          kick(letter, 0, [-3.1 * force, 1.2 * force, 0, -sign * 2.4 * force]);
        } else {
          const power = force * Math.exp(-(far - 0.6) * 0.22), odd = letter.i % 2 ? 1 : -1;
          kick(letter, (far - 0.5) * 0.075, [2.7 * power, -2.6 * power * odd, 2.2 * power * odd, -sign * 3 * power]);
        }
      }
    },
    // На сколько просела опора под Шушей
    under(x) {
      let sum = 0, weight = 0;
      for (const letter of list) {
        const w = Math.max(0, 1 - Math.abs(letter.x - x) / (size * 0.7));
        sum += letter.at[0] * w;
        weight += w;
      }
      return weight ? (sum / weight) * size : 0;
    },
    // Ближайшее ровное место наверху букв, куда можно воткнуть палку
    stand(x) {
      const spots = list.filter((l) => text[l.i] in tops).map((l) => THREE.MathUtils.clamp(x, ...tops[text[l.i]].map((k) => l.x + l.half * k)));
      return spots.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a), x + 99);
    },
    // В букву воткнули палку
    poke(x) {
      const letter = list.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
      kick(letter, 0, [-2, 0.8, 0, 0.8]);
      busy = true;
    },
    // Какая буква под указателем, в координатах плоскости имени
    pick(x, y) {
      if (!root.visible || y < base - size * 0.12 || y > base + size * 0.78) return null;
      return list.find((l) => !l.off && !l.wait && Math.abs(x - l.x) < l.half) ?? null;
    },
    // Буква вздрагивает и приподнимается навстречу мышке, соседи чуть сторонятся
    hover(x, y) {
      const hit = this.pick(x, y);
      if (hit && hit !== over) kick(hit, 0, [1.5, 0, 0, (hit.i % 2 ? 1 : -1) * 1.6]);
      over = hit;
      for (const letter of list) {
        const away = (letter.x - x) / size, near = hit ? Math.max(0, 1 - Math.abs(away) / 1.5) : 0;
        letter.aim = letter === hit
          ? [0.07, THREE.MathUtils.clamp((base + size * 0.3 - y) / size, -0.5, 0.5) * 0.7, THREE.MathUtils.clamp(-away * 2, -1, 1) * 0.4, 0]
          : [0, 0, Math.sign(away) * near * 0.25, -Math.sign(away) * near * 0.06];
      }
      if (hit) busy = true;
    },
    // По нажатию буква делает полный оборот в прыжке
    flip(letter) {
      const way = letter.i % 2 ? 1 : -1;
      letter.at[2] -= Math.PI * 2 * way;
      kick(letter, 0, [4.6, 0, 0, way * 1.5]);
    },
    step(dt) {
      if (!root.visible) return;
      time += dt;
      flash *= Math.exp(-dt * 2.6);
      if (trip >= 0 && (trip += dt) > 3) trip = -1;
      let energy = 0;
      for (const letter of list) {
        if (letter.wait > 0) { letter.wait = Math.max(0, letter.wait - dt); energy = 1; continue; }
        while (letter.queue.length && letter.queue[0][0] <= time) letter.queue.shift()[1].forEach((p, k) => { letter.v[k] += p; });
        if (letter.queue.length) energy = 1;
        for (let k = 0; k < 4; k++) {
          const [stiff, damp] = spring[k];
          letter.v[k] += ((letter.aim[k] - letter.at[k]) * stiff - letter.v[k] * damp) * dt;
          letter.at[k] += letter.v[k] * dt;
          energy += Math.abs(letter.v[k]) + Math.abs(letter.aim[k] - letter.at[k]);
        }
      }
      busy = energy > 0.02 || trip >= 0;
    },
    // fall: насколько камера опустилась с главной. Группа едет вместе с ней
    pose(t, fall = 0) {
      root.position.y = -fall;
      for (const letter of list) {
        const { pivot, at } = letter;
        const spot = trip >= 0 ? fly(letter, fall) : Object.assign(pose, { x: letter.x, y: base, z: 0, em: size, rx: 0, rz: 0, seen: !letter.off });
        const { em } = spot;
        letter.em = spot.seen ? em : 0;
        pivot.visible = spot.seen;
        if (!spot.seen) continue;
        pivot.scale.set(em, em, em * (1 + 0.4 * clamp((1.1 - em) / 0.2, 0, 1))); // мелким буквам толщины добавляем
        // Наклоняется вокруг середины, чтобы не уезжать из строки
        pivot.rotation.set(at[1] + spot.rx, at[2], at[3] + spot.rz);
        pivot.position.set(0, 0.3 * em, 0).applyEuler(pivot.rotation).negate();
        pivot.position.x += spot.x;
        pivot.position.y += spot.y + (0.3 + at[0]) * em;
        pivot.position.z += spot.z;
        pivot.updateMatrix();
      }
      const small = size < 1; // на телефоне огоньков вдвое меньше, зато крупнее
      bulbs.forEach(({ i, p }, n) => {
        const fat = !list[i].em ? 0.001 : small ? (n % 2 ? 0.001 : 1.5) : 1;
        const power = fat < 0.1 ? 0 : twinkle(t, n, flash);
        lights.set(n, p, list[i].pivot.matrix, small ? n >> 1 : n, power, fat);
      });
      lights.flush();
    },
  };
}
