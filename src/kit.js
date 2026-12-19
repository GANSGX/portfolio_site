import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const palette = {
  red: "#b81414", cream: "#f1e7d6", gold: "#e0a640", green: "#1f6b48", navy: "#274a78", ink: "#0b0b0d",
};

export const ink = new THREE.MeshPhysicalMaterial({ color: palette.ink, roughness: 0.18, clearcoat: 1 });

export const paint = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...options });

export function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent?.add(g);
  return g;
}

export function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Склеивает обычные детали группы в один меш: вместо шести отрисовок одна
export function weld(root, options) {
  const parts = [], used = [], white = new THREE.Color();
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert();
  root.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh || !m.material.isMeshStandardMaterial) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(back.clone().multiply(m.matrixWorld));
    white.copy(m.material.color);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) white.toArray(colors, i);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    for (const key of Object.keys(g.attributes)) if (!["position", "normal", "color"].includes(key)) g.deleteAttribute(key);
    parts.push(g);
    used.push(m);
  });
  used.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); });
  return add(root, mergeGeometries(parts), options);
}

// Ворс в карту теней не попадает, поэтому тень отбрасывает невидимый двойник
const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
export function shadowOf(parent, geometry, x = 0, y = 0, z = 0) {
  const m = add(parent, geometry, ghost, x, y, z);
  m.receiveShadow = false;
  return m;
}

export function drawn(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Пухлая снежная шапка на крыше
export function blanket(w, d, h) {
  const shape = new THREE.Shape(), r = h * 0.48, x = w / 2;
  shape.moveTo(-x, 0).lineTo(x, 0).quadraticCurveTo(x + r, h * 0.5, x - r * 0.4, h).lineTo(-x + r * 0.4, h).quadraticCurveTo(-x - r, h * 0.5, -x, 0);
  return new THREE.ExtrudeGeometry(shape, { depth: d - 0.08, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4, curveSegments: 8 }).translate(0, 0, -(d - 0.08) / 2);
}
