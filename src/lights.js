import * as THREE from "three";

// Лампочки гирлянды: одни и те же на ёлке, на имени и на табличке.
// Стекло раскалено в середине, а вокруг ложится цветной свет: он и светит в темноту, и красит снег рядом.
const hues = ["#ffb02e", "#ff2d1f", "#2f8dff", "#ff3fa4", "#2bea62"].map((c) => new THREE.Color(c));

// Капелька висит носиком вниз, сверху тёмный патрон. Начало координат на проводе
const drop = new THREE.LatheGeometry([
  [0, -0.078], [0.008, -0.074], [0.017, -0.062], [0.0235, -0.046], [0.0245, -0.033], [0.02, -0.02], [0.0135, -0.012],
  [0.0135, -0.0115], [0.0135, 0.009], [0, 0.011],
].map(([x, y]) => new THREE.Vector2(x, y)), 12);

const glass = () => new THREE.ShaderMaterial({
  toneMapped: false,
  vertexShader: `
    varying vec3 vHue, vN; varying float vY;
    void main() {
      vHue = instanceColor; vY = position.y;
      vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    varying vec3 vHue, vN; varying float vY;
    void main() {
      float power = max(vHue.r, max(vHue.g, vHue.b)), face = clamp(normalize(vN).z, 0.0, 1.0);
      vec3 hue = vHue / max(power, 0.001);
      // Края стекла густого цвета, нить внутри почти белая
      vec3 color = hue * (0.4 + 0.6 * power) + vec3(1.0, 0.93, 0.8) * pow(face, 3.0) * (0.08 + 0.6 * power);
      if (vY > -0.012) color = vec3(0.012, 0.05, 0.03) + hue * 0.06 * power;
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }`,
});

const aura = () => new THREE.ShaderMaterial({
  uniforms: { uSize: { value: 1 }, uHeight: { value: 1 }, uNear: { value: 0 }, uGain: { value: 1 } },
  transparent: true, depthWrite: false, toneMapped: false,
  // Цвет ложится поверх, а не только прибавляется: иначе на белом снегу свечения не видно
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `
    attribute vec4 aTint; varying vec4 vTint; uniform float uSize, uHeight, uNear;
    void main() {
      vTint = aTint;
      float scale = length(modelMatrix[0].xyz);
      vec4 eye = modelViewMatrix * vec4(position, 1.0);
      eye.xyz *= 1.0 - uNear * scale / length(eye.xyz); // ближе к зрителю, но на том же месте экрана
      gl_Position = projectionMatrix * eye;
      gl_PointSize = aTint.a > 0.01 ? uSize * scale * projectionMatrix[1][1] * uHeight * 0.5 / gl_Position.w : 0.0;
    }`,
  fragmentShader: `
    varying vec4 vTint; uniform float uGain;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      if (d > 1.0) discard;
      float fade = (1.0 - d) * (1.0 - d);
      float near = exp(-d * d * 22.0), far = fade * 0.42;
      float light = min(1.0, (near * 0.6 + far) * vTint.a * uGain);
      gl_FragColor = vec4(mix(vTint.rgb, vec3(1.0, 0.95, 0.85), near * 0.3), 1.0);
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * light, light * 0.72);
    }`,
});

// weak: без видеокарты ореолы поменьше, они дорогие
export function createLights(parent, count, weak) {
  if (!count) return { size() {}, set() {}, flush() {} };
  const lamps = new THREE.InstancedMesh(drop, glass(), count);
  const halo = new THREE.BufferGeometry();
  const spots = new THREE.BufferAttribute(new Float32Array(count * 3), 3), tint = new THREE.BufferAttribute(new Float32Array(count * 4), 4);
  halo.setAttribute("position", spots);
  halo.setAttribute("aTint", tint);
  const glow = new THREE.Points(halo, aura()), buffer = new THREE.Vector2();
  glow.onBeforeRender = (renderer) => { glow.material.uniforms.uHeight.value = renderer.getDrawingBufferSize(buffer).y; };
  lamps.frustumCulled = glow.frustumCulled = false;
  glow.renderOrder = 1; // после ворса, иначе хвоя закрашивает свет
  for (let n = 0; n < count; n++) lamps.setColorAt(n, hues[0]);
  parent.add(lamps, glow);
  const matrix = new THREE.Matrix4(), spot = new THREE.Vector3(), color = new THREE.Color();
  return {
    // value: поперечник ореола, near: на сколько вынести его к зрителю, чтобы не тонул в хвое, gain: сила света
    size(value, near = 0, gain = 1) {
      glow.material.uniforms.uSize.value = value * (weak ? 0.5 : 1);
      glow.material.uniforms.uNear.value = near;
      glow.material.uniforms.uGain.value = gain;
    },
    // p: место лампочки на детали, where: матрица этой детали, power: яркость около единицы, fat: размер, spread: доля ореола
    set(n, p, where, hue, power, fat = 1, spread = 1) {
      lamps.setMatrixAt(n, matrix.makeScale(fat, fat, fat).setPosition(p.x, p.y, p.z + 0.012).premultiply(where));
      spot.set(p.x, p.y - 0.04 * fat, p.z + 0.05 * Math.max(1, fat)).applyMatrix4(where);
      spots.setXYZ(n, spot.x, spot.y, spot.z);
      const c = hues[hue % hues.length];
      tint.setXYZW(n, c.r, c.g, c.b, power * spread);
      lamps.setColorAt(n, color.copy(c).multiplyScalar(Math.max(0.02, power)));
    },
    flush() { lamps.instanceMatrix.needsUpdate = lamps.instanceColor.needsUpdate = spots.needsUpdate = tint.needsUpdate = true; },
  };
}

// Перелив бежит по проводу: каждая лампочка плавно разгорается и притухает. flash: вспышка от удара
export const twinkle = (t, n, flash = 0) => Math.min(1.5, 0.45 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.7 - n * 0.9)) ** 1.5 + flash);
