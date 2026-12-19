import * as THREE from "three";
import { seeded } from "./kit.js";

const screen = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

// Кусок неба вокруг дыры, который вообще считается, в радиусах её тени
const REACH = "vec2(4.4, 2.8)";

// Лучи света честно изгибаются гравитацией, поэтому диск виден и над дырой, и под ней.
// Это дорого, но форма не меняется: считаем один раз, в каких двух точках диска луч его пересёк.
const bendShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vec2 q = (vUv * 2.0 - 1.0) * ${REACH};
    float tilt = 0.135;
    vec3 p = vec3(0.0, sin(tilt), cos(tilt)) * 18.0;
    vec3 forward = -normalize(p), right = vec3(1.0, 0.0, 0.0), above = cross(right, forward);
    vec3 v = normalize(forward + (right * q.x + above * q.y) * 2.75 / 18.0);
    vec3 momentum = cross(p, v);
    float h2 = dot(momentum, momentum);
    vec4 hits = vec4(0.0);
    int crossings = 0;
    for (int i = 0; i < 230; i++) {
      float r = length(p);
      if (r < 1.02) break;
      if (r > 19.0 && dot(p, v) > 0.0) {
        // Улетел мимо: ставим точку далеко снаружи, чтобы на границе с диском не было шва
        vec2 away = normalize(p.xz) * 40.0;
        if (crossings == 0) hits = vec4(away, away); else hits.zw = away;
        break;
      }
      float dt = clamp((r - 0.9) * 0.085, 0.018, 1.1);
      v += -1.5 * h2 * p / pow(r, 5.0) * dt;
      vec3 next = p + v * dt;
      if (p.y * next.y < 0.0) {
        vec3 hit = mix(p, next, p.y / (p.y - next.y));
        // Третья и дальше копии тоньше пикселя, они только мерцают
        if (++crossings == 1) hits.xy = hit.xz; else { hits.zw = hit.xz; break; }
      }
      p = next;
    }
    gl_FragColor = hits;
  }`;

// Узор газа: по горизонтали угол, по вертикали расстояние от центра
const gasShader = /* glsl */ `
  varying vec2 vUv;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
  }
  void main() {
    float r = 2.5 + vUv.y * 7.0, a = vUv.x * 6.2831853;
    vec2 dir = vec2(cos(a), sin(a));
    gl_FragColor = vec4(noise(vec2(r * 3.4, 7.0) + dir * 2.2) * 0.64 + noise(vec2(r * 8.0, 31.0) + dir * 4.0) * 0.36);
  }`;

// Каждый кадр остаётся только прокрутить газ и раскрасить
const holeShader = /* glsl */ `
  varying vec2 vUv; varying vec2 vQ;
  uniform sampler2D uHits; uniform sampler2D uGas; uniform float uSpin; uniform float uGlow;
  void disk(vec2 hit, inout vec3 col, inout float through) {
    float d = length(hit);
    if (d < 2.5 || d > 9.5) return;
    float turn = atan(hit.y, hit.x) * 0.15915494, row = (d - 2.5) / 7.0, flow = 34.377468 / (d * sqrt(d));
    float a = fract(uSpin / 24.0), b = fract(a + 0.5);
    float gas = mix(texture2D(uGas, vec2(turn + a * flow, row)).r, texture2D(uGas, vec2(turn + 0.3183099 + b * flow, row)).r, abs(a * 2.0 - 1.0));
    float fade = smoothstep(9.5, 3.2, d);
    float density = smoothstep(2.5, 3.1, d) * fade * sqrt(fade) * smoothstep(0.18, 0.8, gas);
    float near = 3.1 / d, heat = near * sqrt(near);
    vec3 tone = mix(vec3(0.9, 0.14, 0.02), vec3(1.0, 0.48, 0.14), smoothstep(0.12, 0.5, heat));
    tone = mix(tone, vec3(1.0, 0.74, 0.42), smoothstep(0.5, 1.0, heat));
    float beam = pow(1.0 + 0.42 * hit.x / d, 2.4); // сторона, летящая к нам, ярче
    col += tone * density * heat * beam * through * 1.75 * uGlow;
    through *= 1.0 - density * 0.75;
  }
  void main() {
    vec4 hits = texture2D(uHits, vUv);
    vec3 col = vec3(0.0);
    float through = 1.0;
    disk(hits.xy, col, through);
    disk(hits.zw, col, through);
    float edge = length(vQ), ring = (edge - 0.945) / 0.014;
    col += vec3(1.0, 0.66, 0.34) * exp(-ring * ring) * 0.45 * through;
    col += vec3(1.0, 0.45, 0.16) * exp(-max(edge - 1.0, 0.0) * 1.5) * 0.02 * smoothstep(0.9, 1.1, edge);
    vec2 rim = smoothstep(vec2(1.0), vec2(0.8), abs(vUv * 2.0 - 1.0));
    gl_FragColor = vec4(col * rim.x * rim.y, 1.0);
  }`;

function sprinkle({ count, place, size, vertex, star }, uniforms) {
  const random = seeded(count);
  const position = [], data = [];
  for (let i = 0; i < count; i++) {
    position.push(...place(random));
    data.push(size(random), random());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aData", new THREE.Float32BufferAttribute(data, 2));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec2 aData; uniform float uTime; uniform float uPixel; uniform vec3 uHole; uniform float uAspect; uniform float uStars; uniform float uFall; uniform float uSide; uniform float uRush; varying float vAlpha; varying float vThin;
      void main() { vec3 p = position; vAlpha = 1.0; ${vertex}
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        float size = aData.x * uPixel / -mv.z;
        vAlpha *= min(1.0, size / 2.5); vThin = 1.0 + uRush * ${star ? "1.0" : "0.45"}; gl_PointSize = max(2.5, size) * vThin;
        ${star ? "vAlpha *= smoothstep(1.7, 2.3, length((gl_Position.xy / gl_Position.w - uHole.xy) * vec2(uAspect * 0.55, 1.0) / max(uHole.z, 0.001))) * uStars;" : ""} }`,
    fragmentShader: `varying float vAlpha; varying float vThin; uniform vec2 uWay;
      void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; q = vec2(q.x * uWay.y - q.y * uWay.x, q.x * uWay.x + q.y * uWay.y); float r = length(q * vec2(vThin, 1.0)); if (r > 1.0) discard;
        float a = ${star ? "exp(-r * r * 14.0) + exp(-r * 4.5) * 0.2" : "smoothstep(1.0, 0.2, r)"};
        gl_FragColor = vec4(vec3(0.9, 0.94, 1.0), a * (1.0 - r) * vAlpha); }`,
  }));
  points.frustumCulled = false;
  points.renderOrder = star ? -9 : 5;
  return points;
}

export function createSpace(renderer, scene, { snow, weak }) {
  const uniforms = {
    uTime: { value: 0 }, uPixel: { value: 1 }, uAspect: { value: 1 }, uHole: { value: new THREE.Vector3(0, 0.4, 0.4) },
    uSpin: { value: 0 }, uGlow: { value: 1 }, uStars: { value: 1 }, uFlash: { value: 0 },
    uSide: { value: 0 }, uWay: { value: new THREE.Vector2(0, 1) }, // снос вбок и куда вытянуты полоски
    uFall: { value: 0 }, uRush: { value: 0 }, // сколько уже пролетели вниз и насколько звёзды вытянуты в полоски
  };
  // Дыра считается в уменьшенный буфер: она мягкая, а лучей на пиксель много
  const target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
  const quad = new THREE.PlaneGeometry(2, 2);
  const room = new THREE.Scene();
  const lens = new THREE.Camera();
  // Одноразовые расчёты: посчитали в текстуру и выбросили шейдер
  const bakes = [];
  const once = (fragmentShader, width, height, options) => {
    const texture = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false, ...options });
    const mesh = new THREE.Mesh(quad, new THREE.ShaderMaterial({ vertexShader: screen, fragmentShader }));
    mesh.frustumCulled = false;
    bakes.push({ texture, mesh });
    return { value: texture.texture };
  };
  const painter = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    uniforms: {
      ...uniforms,
      uHits: once(bendShader, weak ? 440 : 1100, weak ? 280 : 700, { type: THREE.HalfFloatType }),
      uGas: once(gasShader, 1024, 256, { wrapS: THREE.RepeatWrapping }),
    },
    depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv; varying vec2 vQ; uniform vec3 uHole; uniform float uAspect;
      void main() { vUv = uv; vQ = position.xy * ${REACH};
        gl_Position = vec4(mat2(0.978, 0.208, -0.208, 0.978) * vQ * uHole.z / vec2(uAspect, 1.0) + uHole.xy, 0.0, 1.0); }`,
    fragmentShader: holeShader,
  }));
  painter.frustumCulled = false;
  room.add(painter);

  const sky = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uMap: { value: target.texture } }, vertexShader: screen, depthTest: false, depthWrite: false,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec3 uHole; uniform float uAspect; uniform float uFlash; varying vec2 vUv;
      void main() {
        vec3 col = uHole.z > 0.002 ? texture2D(uMap, vUv).rgb : vec3(0.0);
        // Вспышка в точке, куда схлопнулась дыра
        vec2 q = (vUv * 2.0 - 1.0 - uHole.xy) * vec2(uAspect, 1.0);
        col += vec3(1.0, 0.78, 0.5) * uFlash * (exp(-dot(q, q) * 60.0) * 3.0 + exp(-length(q) * 5.0) * 0.5
          + exp(-abs(q.y) * 70.0) * exp(-abs(q.x) * 2.2) * 1.2);
        col = col / (1.0 + col * 0.75) + vec3(0.0012, 0.0016, 0.0026);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
      }`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  const backdrop = new THREE.Scene();
  backdrop.add(sky);

  const stars = sprinkle({
    count: 700, star: true,
    place: (r) => [(r() - 0.5) * 50, (r() - 0.5) * 34, -14 - r() * 18],
    size: (r) => 0.09 + r() ** 14 * 0.6 + r() * 0.08,
    vertex: "p.y = mod(p.y + uFall + 17.0, 34.0) - 17.0; p.x = mod(p.x + uSide + 25.0, 50.0) - 25.0; vAlpha = 0.75 + 0.25 * sin(uTime * (0.4 + aData.y) + aData.y * 40.0);",
  }, uniforms);
  scene.add(stars);

  let flakes = null;
  if (snow) {
    flakes = sprinkle({
      count: 130,
      place: (r) => [(r() - 0.5) * 13, r() * 7, -5 + r() * 8],
      size: (r) => 0.025 + r() * 0.03,
      vertex: `p.y = mod(p.y - uTime * (0.2 + aData.y * 0.25) + uFall * 0.6, 7.0) - 0.4; p.x = mod(p.x + uSide * 0.6 + 6.5, 13.0) - 6.5 + sin(uTime * 0.6 + aData.y * 30.0) * 0.35;
        vAlpha = 0.6 * smoothstep(-0.3, 0.6, p.y) * smoothstep(6.4, 5.0, p.y);`,
    }, uniforms);
    scene.add(flakes);
  }

  const home = new THREE.Vector3();
  let skip = 1, frame = 0;
  return {
    backdrop,
    // Собрать шейдеры параллельно, потом один раз посчитать искривление и узор газа
    async prepare() {
      await Promise.all([...bakes.map((b) => [b.mesh, b.texture]), [room, target]].map(([what, where]) => {
        renderer.setRenderTarget(where);
        const done = renderer.compileAsync(what, lens);
        renderer.setRenderTarget(null);
        return done;
      }));
      for (const { texture, mesh } of bakes.splice(0)) {
        renderer.setRenderTarget(texture);
        renderer.render(mesh, lens);
        mesh.material.dispose();
      }
      renderer.setRenderTarget(null);
    },
    hole: uniforms.uHole,
    resize(width, height, ratio, quality) {
      skip = quality.skip;
      frame = 0;
      const aspect = width / height;
      uniforms.uAspect.value = aspect;
      uniforms.uPixel.value = (height * ratio) / (2 * Math.tan(THREE.MathUtils.degToRad(14)));
      target.setSize(Math.round(width * quality.hole), Math.round(height * quality.hole));
      // x, y: центр в координатах экрана, z: радиус тени в долях половины высоты
      if (aspect < 1) home.set(0, 0.44, 0.2); else home.set(-0.07, 0.3, 0.46);
    },
    // size: размер дыры от 0 до 1, boost: насколько она разогналась, stars: яркость звёзд
    update(t, dt, pointer, still, { size = 1, boost = 0, flash = 0, stars: light = 1, fall = 0, rush = 0, gone = fall, side = 0, slant = 0 } = {}) {
      uniforms.uFall.value = gone; // сколько пролетели всего, а fall: где камера сейчас
      uniforms.uSide.value = side;
      uniforms.uWay.value.set(slant, 1).normalize();
      uniforms.uRush.value = rush;
      stars.position.y = -fall;
      if (flakes) flakes.position.y = -fall;
      uniforms.uTime.value = t;
      uniforms.uSpin.value += still ? 0 : dt * (1 + boost * 7);
      uniforms.uGlow.value = 1 + boost * 0.7;
      uniforms.uFlash.value = flash;
      uniforms.uStars.value = light;
      uniforms.uHole.value.copy(home);
      uniforms.uHole.value.z *= size;
      if (!still) {
        uniforms.uHole.value.x -= pointer.x * 0.015;
        uniforms.uHole.value.y -= pointer.y * 0.01;
      }
      if (uniforms.uHole.value.z <= 0.002 || frame++ % skip) return;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      renderer.render(room, lens);
      renderer.setRenderTarget(null);
    },
  };
}
