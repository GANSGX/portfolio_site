import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { seeded } from "./kit.js";

// Новогодний наряд буквы: снежная шапка сверху, сосульки снизу и провод гирлянды.
// Всё строится по контуру буквы и становится с ней одним телом, поэтому при прыжке не отваливается.

const { smoothstep, lerp } = THREE.MathUtils;

// Где прямая пересекает контуры: вдоль высоты или вдоль ширины
function cross(rings, along, value) {
  const other = along === "x" ? "y" : "x", found = [];
  for (const ring of rings) {
    ring.forEach((b, k) => {
      const a = ring.at(k - 1);
      if (a[along] > value !== b[along] > value) found.push(lerp(a[other], b[other], (value - a[along]) / (b[along] - a[along])));
    });
  }
  return found.length ? [Math.min(...found), Math.max(...found)] : null;
}

// Пологие участки верха (или низа) буквы: там, где снег может лежать, а сосулька расти
function ledges(rings, left, right, side, steep) {
  const count = 90, dx = (right - left) / count, runs = [];
  let run = [];
  for (let n = 0; n <= count; n++) {
    const x = left + 1e-4 + (right - left - 2e-4) * (n / count), y = cross(rings, "x", x)?.[side];
    const last = run.at(-1);
    if (y !== undefined && last && Math.abs(y - last.y) / dx > steep) {
      // Обрыв или крутой скат: участок закончился
      if (run.length > 3) runs.push(run);
      run = [];
    }
    if (y !== undefined) run.push({ x, y });
  }
  if (run.length > 3) runs.push(run);
  return runs;
}

const at = (run, u) => {
  const f = u * (run.length - 1), n = Math.min(run.length - 2, Math.floor(f));
  return { x: lerp(run[n].x, run[n + 1].x, f - n), y: lerp(run[n].y, run[n + 1].y, f - n) };
};

function solid(position, color, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const white = new THREE.Color("#eef3ff").multiplyScalar(1.45), shade = new THREE.Color("#7ea3df"), tip = new THREE.Color("#b5cdf2");

// Пухлый валик снега: сверху горкой, а по бокам сползает каплями разной длины
function snowCap(run, depth, random, weak) {
  const a = run[0], b = run.at(-1), width = b.x - a.x;
  const along = Math.max(10, Math.round(width * (weak ? 50 : 130))), around = weak ? 12 : 22;
  const seed = random() * 9, position = [], color = [], index = [], c = new THREE.Color();
  for (let n = 0; n <= along; n++) {
    const u = n / along, p = at(run, u);
    const end = Math.sqrt(Math.max(0, 1 - Math.abs(u * 2 - 1) ** 5)); // скругление на концах
    const x = lerp(a.x - 0.016, b.x + 0.016, u);
    const thick = (0.04 + 0.01 * Math.sin(x * 21 + seed)) * end;
    for (let k = 0; k < around; k++) {
      const t = (k / around) * Math.PI * 2, s = Math.sin(t), q = Math.cos(t);
      // Спереди и сзади капли свои
      const wave = x * 33 + seed + (q > 0 ? 0 : 2.4);
      const drip = (0.026 + 0.075 * Math.max(0, Math.sin(wave)) ** 3 * (0.45 + 0.55 * Math.sin(x * 13 + seed * 2) ** 2)) * end;
      const y = s > 0 ? s ** 0.75 * thick : -((-s) ** 0.8) * drip;
      const z = Math.sign(q) * Math.abs(q) ** 0.32 * (depth / 2 + 0.02) * (0.6 + 0.4 * end);
      position.push(x, p.y + y - 0.002, z);
      c.copy(white).lerp(shade, smoothstep(-y, 0.012, 0.1) * 0.8);
      color.push(c.r, c.g, c.b);
      if (n) {
        const i = (n - 1) * around + k, j = (n - 1) * around + ((k + 1) % around);
        index.push(i, i + around, j, j, i + around, j + around);
      }
    }
  }
  return solid(position, color, index);
}

function icicle(x, y, z, length, fat, weak) {
  const levels = weak ? 4 : 9, around = weak ? 6 : 10, position = [], color = [], index = [], c = new THREE.Color();
  for (let l = 0; l <= levels; l++) {
    const t = l / levels, r = fat * (0.016 * (1 - t) ** 3 + 0.0125 * (1 - t) ** 0.75) + 0.0006;
    c.copy(shade).lerp(tip, smoothstep(t, 0, 0.7));
    for (let k = 0; k < around; k++) {
      const a = (k / around) * Math.PI * 2;
      position.push(x + Math.cos(a) * r, y - t * length, z + Math.sin(a) * r);
      color.push(c.r, c.g, c.b);
      if (l) {
        const i = (l - 1) * around + k, j = (l - 1) * around + ((k + 1) % around);
        index.push(i, j, i + around, j, j + around, i + around);
      }
    }
  }
  return solid(position, color, index);
}

// Провод виток за витком поднимается вокруг буквы: спереди слева направо, сзади обратно
function winding(rings, top, depth, phase) {
  const rows = 60, raw = [];
  for (let n = 0; n <= rows; n++) raw.push(cross(rings, "y", (n / rows) * top * 0.998 + 0.0005) ?? raw.at(-1));
  // Берём самое узкое место рядом, тогда провод не повисает в воздухе, и чуть сглаживаем
  const tight = raw.map((_, n) => raw.slice(Math.max(0, n - 4), n + 5).reduce((p, q) => (q[1] - q[0] < p[1] - p[0] ? q : p)));
  const edge = (y, side) => {
    const centre = Math.round((y / top) * rows);
    let sum = 0;
    for (let k = -3; k <= 3; k++) sum += tight[Math.min(rows, Math.max(0, centre + k))][side] / 7;
    return sum;
  };
  const boxy = (v) => Math.sign(v) * Math.abs(v) ** 0.35;
  const turns = top > 0.6 ? 2 : 1.5, points = [];
  for (let n = 0; n <= turns * 28; n++) {
    const a = (n / 28 + phase) * Math.PI * 2, y = 0.07 + (top - 0.24) * (n / 28 / turns);
    const left = edge(y, 0), right = edge(y, 1);
    points.push(new THREE.Vector3(
      (left + right) / 2 - boxy(Math.cos(a)) * ((right - left) / 2 + 0.012),
      y - Math.max(0, Math.sin(a)) * 0.03, boxy(Math.sin(a)) * (depth / 2 + 0.012)));
  }
  return new THREE.CatmullRomCurve3(points);
}

// Снег сверху и сосульки снизу для любой плоской фигуры, стоящей на нуле. gap: расстояние между сосульками, 0 без них
export function frost(rings, depth, random, weak, gap = 0.062) {
  const all = rings.flat();
  const left = Math.min(...all.map((p) => p.x)), right = Math.max(...all.map((p) => p.x));
  const parts = ledges(rings, left, right, 1, 1.5)
    .filter((run) => run.at(-1).x - run[0].x > 0.09) // на крошечных уступах снег смотрится комком
    .map((run) => snowCap(run, depth, random, weak));

  if (!gap) return parts;
  // Низ: у ровной ножки сосульки с краёв, у круглой буквы вокруг нижней точки
  for (const run of ledges(rings, left, right, 0, 0.7)) {
    const low = run.filter((p) => p.y < 0.03);
    if (low.length < 3) continue;
    const wide = low.at(-1).x - low[0].x, count = Math.max(2, Math.round(wide / gap));
    for (let n = 0; n < count; n++) {
      const p = at(low, Math.min(0.93, Math.max(0.07, (n + 0.2 + random() * 0.6) / count)));
      const length = 0.045 + random() ** 1.7 * 0.135;
      parts.push(icicle(p.x, p.y + 0.008, lerp(-0.2, 0.4, random()) * depth, length, 0.75 + length * 4, weak));
    }
  }

  return parts;
}

// Возвращает украшения буквы одной геометрией и места под лампочки. middle: середина буквы
export function dress(shapes, middle, depth, number, weak) {
  const rings = shapes.map((s) => s.getPoints(weak ? 6 : 14)), top = Math.max(...rings.flat().map((p) => p.y));
  const parts = frost(rings, depth, seeded(40 + number * 7), weak);
  const path = winding(rings, top, depth, [0, 0.1, -0.06, 0.05][number % 4]), length = path.getLength();
  const wire = new THREE.TubeGeometry(path, Math.round(length * (weak ? 26 : 60)), 0.008, 5);
  wire.deleteAttribute("uv");
  const green = new THREE.Color("#0f3020");
  wire.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: wire.attributes.position.count }, () => [green.r, green.g, green.b]).flat(), 3));
  parts.push(wire);

  const geometry = mergeGeometries(parts.map((g) => g.toNonIndexed()));
  geometry.translate(-middle, 0, 0);
  const bulbs = path.getSpacedPoints(Math.round(length / 0.125)).filter((p) => p.z > 0.02);
  bulbs.forEach((p) => { p.x -= middle; });
  return { geometry, bulbs };
}
