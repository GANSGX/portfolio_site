import * as THREE from "three";
import { drawn, seeded } from "./kit.js";

// Деревянные доски для табличек: форма, дерево с волокнами и вырезанная надпись
export function board(W, H, r = 0.09) {
  const x = W / 2, shape = new THREE.Shape();
  shape.moveTo(r - x, 0).lineTo(x - r, 0).quadraticCurveTo(x, 0, x, r).lineTo(x, H - r).quadraticCurveTo(x, H, x - r, H)
    .lineTo(r - x, H).quadraticCurveTo(-x, H, -x, H - r).lineTo(-x, r).quadraticCurveTo(-x, 0, r - x, 0);
  return shape;
}

// Красит деталь в один цвет и готовит к склейке
export function dyed(geometry, hex) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, c = new THREE.Color(hex);
  g.deleteAttribute("uv");
  g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => c.toArray()).flat(), 3));
  return g;
}

// write получает ctx и print(строка, высота, кегль)
export function plank(width, ratio, write) {
  return drawn(width, Math.round(width * ratio), (ctx, w, h) => {
    const random = seeded(17);
    ctx.fillStyle = "#4d2b16";
    ctx.fillRect(0, 0, w, h);
    for (let n = 0; n < 70; n++) {
      const y = random() * h, bend = (random() - 0.5) * h * 0.09;
      ctx.strokeStyle = random() < 0.6 ? `rgba(40,20,8,${0.1 + random() * 0.25})` : `rgba(214,150,92,${0.05 + random() * 0.12})`;
      ctx.lineWidth = w * (0.001 + random() * 0.004);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.3, y + bend, w * 0.65, y - bend, w, y + bend * 0.5);
      ctx.stroke();
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const font = (size) => { ctx.font = `700 ${size}px "Onest Variable", sans-serif`; };
    const wide = (line) => { font(100); return ctx.measureText(line).width / 100; }; // ширина строки в долях кегля
    const print = (line, y, size) => {
      font(size);
      ctx.fillStyle = "rgba(25,10,2,.65)"; // буквы будто вырезаны в доске
      ctx.fillText(line, w / 2, y + size * 0.05);
      ctx.fillStyle = "#fff4e0";
      ctx.fillText(line, w / 2, y);
    };
    write({ w, h, wide, print });
  });
}

// Делит фразу на строки (не больше most) так, чтобы самая длинная была покороче
export function wrap(text, most, wide) {
  const words = text.split(" ");
  let best = [text];
  const longest = (lines) => Math.max(...lines.map(wide));
  const cut = (from, lines) => {
    const last = [...lines, words.slice(from).join(" ")];
    if (longest(last) < longest(best)) best = last;
    if (lines.length < most - 1) for (let n = from + 1; n < words.length; n++) cut(n, [...lines, words.slice(from, n).join(" ")]);
  };
  cut(0, []);
  return best;
}

// Лицевая сторона с надписью. Чуть светится сама, чтобы читалась при любом наклоне
export function face(shape, W, H, map, z) {
  const paper = new THREE.ShapeGeometry(shape, 8), { position, uv } = paper.attributes;
  for (let n = 0; n < position.count; n++) uv.setXY(n, position.getX(n) / W + 0.5, position.getY(n) / H);
  const mesh = new THREE.Mesh(paper, new THREE.MeshStandardMaterial({
    map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.6, roughness: 0.8,
  }));
  mesh.position.z = z;
  return mesh;
}

export const slab = (shape, depth) =>
  dyed(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -depth / 2), "#3f2413");
