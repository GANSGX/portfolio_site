import * as THREE from "three";

// Ворс: один и тот же меш рисуется слоями, каждый слой чуть дальше по нормали.
export const furUniforms = { uSway: { value: new THREE.Vector3() } };

const vertexShader = /* glsl */ `
  attribute vec3 aUnit;
  attribute float aLayer;
  uniform float uLength;
  uniform vec3 uSway;
  varying vec3 vUnit;
  varying vec3 vN;
  varying vec3 vView;
  varying float vLayer;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec3 n = normalize(mat3(modelMatrix) * normal);
    vec3 droop = vec3(0.0, -0.45, 0.0) + uSway;
    droop -= n * dot(droop, n);
    // Шерсть уменьшается вместе с хозяином, иначе закроет ему глаза
    float size = length(modelMatrix[1].xyz);
    world.xyz += (n * aLayer + droop * aLayer * aLayer * 0.7) * uLength * size;
    vec4 mv = viewMatrix * world;
    vUnit = aUnit;
    vN = n;
    vView = normalize(cameraPosition - world.xyz);
    vLayer = aLayer;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uDensity;
  varying vec3 vUnit;
  varying vec3 vN;
  varying vec3 vView;
  varying float vLayer;

  float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    // Проекция на грани куба: волоски распределены ровно, без полюсов.
    vec3 p = normalize(vUnit);
    vec3 a = abs(p);
    vec2 uv;
    float face;
    if (a.z >= a.x && a.z >= a.y) { uv = p.xy / a.z; face = p.z > 0.0 ? 1.0 : 2.0; }
    else if (a.x >= a.y) { uv = p.zy / a.x; face = p.x > 0.0 ? 3.0 : 4.0; }
    else { uv = p.xz / a.y; face = p.y > 0.0 ? 5.0 : 6.0; }
    uv = atan(uv) * 1.2732 * uDensity;

    float vPixel = fwidth(vUnit.x) + fwidth(vUnit.y) + fwidth(vUnit.z);
    vPixel *= uDensity * 0.75;
    vec2 cell = floor(uv);
    float h = hash(vec3(cell, face * 17.0));
    vec2 jitter = vec2(hash(vec3(cell, face + 40.0)), hash(vec3(cell, face + 80.0))) - 0.5;
    float d = length(fract(uv) - 0.5 - jitter * 0.4);
    float len = mix(0.5, 1.0, h);
    // Мягкий край волоска. Когда волосок мельче пикселя, берём среднюю плотность: иначе шерсть рябит
    float alpha = 1.0;
    if (vLayer > 0.001) {
      float r = 0.66 * (1.0 - vLayer / len * 0.7);
      float soft = max(0.16, vPixel);
      float strand = 1.0 - smoothstep(r - soft, r + soft, d);
      float tip = 1.0 - smoothstep(len - 0.22, len, vLayer);
      float average = clamp(2.2 * r * r, 0.0, 1.0);
      alpha = mix(strand, average, smoothstep(0.22, 0.6, vPixel)) * tip * 0.8;
      if (alpha < 0.02) discard;
    }

    vec3 n = normalize(vN);
    float key = pow(dot(n, normalize(vec3(-0.45, 0.85, 0.65))) * 0.5 + 0.5, 1.7);
    float rim = pow(1.0 - max(dot(n, vView), 0.0), 2.6);
    vec3 col = uColor * mix(0.62, 1.0, vLayer) * mix(0.97, 1.02, h);
    col *= vec3(0.07, 0.07, 0.085) + key * 1.45;
    col += uColor * vec3(1.0, 0.62, 0.36) * rim * vLayer * 0.3;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const coats = [];
// Меньше слоёв, быстрее кадр: оставшиеся раздвигаются на ту же длину
export function setFurDetail(share) {
  for (const { geometry, layers } of coats) {
    const count = Math.max(4, Math.round(layers * share)), layer = geometry.attributes.aLayer;
    for (let i = 0; i < count; i++) layer.array[i] = (i + 1) / count;
    layer.needsUpdate = true;
    geometry.instanceCount = count;
  }
}

export function fur(deform, { length = 0.16, density = 46, layers = 24, color = "#efece6", detail = 44 }) {
  const base = new THREE.SphereGeometry(1, detail, Math.round(detail * 0.7));
  base.rotateY(-Math.PI / 2); // шов сферы уходит на спину
  const unit = base.attributes.position.clone();
  const v = new THREE.Vector3();
  for (let i = 0; i < unit.count; i++) {
    deform(v.fromBufferAttribute(unit, i));
    base.attributes.position.setXYZ(i, v.x, v.y, v.z);
  }
  base.computeVertexNormals();

  const shells = (steps) => {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = base.index;
    geometry.setAttribute("position", base.attributes.position);
    geometry.setAttribute("normal", base.attributes.normal);
    geometry.setAttribute("aUnit", unit);
    geometry.setAttribute("aLayer", new THREE.InstancedBufferAttribute(new Float32Array(steps), 1));
    geometry.instanceCount = steps.length;
    return geometry;
  };
  const settings = {
    vertexShader,
    fragmentShader,
    uniforms: {
      uLength: { value: length },
      uDensity: { value: density },
      uColor: { value: new THREE.Color(color) },
      uSway: furUniforms.uSway,
    },
  };
  // Плотная основа пишет глубину, а мягкие слои ложатся поверх изнутри наружу и друг друга не вырезают
  const core = new THREE.Mesh(shells([0]), new THREE.ShaderMaterial(settings));
  const coat = new THREE.Mesh(
    shells(Array.from({ length: layers }, (_, i) => (i + 1) / layers)),
    new THREE.ShaderMaterial({ ...settings, transparent: true, depthWrite: false }));
  coats.push({ geometry: coat.geometry, layers });
  core.frustumCulled = coat.frustumCulled = false;
  core.add(coat);
  return core;
}
