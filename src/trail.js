import * as THREE from "three";

// Снежный след за доской: мягкая лента по её пути и пыль из-под канта. Всё сносит назад, будто мимо летит склон
const LIFE = 1.15, MOST = 90, DUST = 150;

export function createTrail(parent, uPixel) {
  const uniforms = { uColor: { value: new THREE.Color("#d5e5ff") }, uPixel };
  const firm = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "attribute vec3 aLook; varying vec3 vLook; void main() { vLook = aLook; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 uColor; varying vec3 vLook;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main() {
        // Плотный снег с пухлыми краями, по нему две голубые колеи
        float side = abs(vLook.x), edge = 1.0 - 0.1 * sin(vLook.y * 5.0 + vLook.x) - 0.06 * sin(vLook.y * 11.0), body = smoothstep(edge, edge - 0.14, side);
        float rut = exp(-pow((side - 0.36) * 9.0, 2.0)), shade = 0.93 - 0.2 * smoothstep(-0.2, 1.0, vLook.x) - rut * 0.3 + 0.05 * hash(floor(vec2(vLook.x * 14.0, vLook.y * 30.0)));
        gl_FragColor = vec4(mix(vec3(0.16, 0.3, 0.62), vec3(0.78, 0.87, 1.0), shade), body * vLook.z);
        #include <colorspace_fragment>
      }`,
  });
  const place = new Float32Array(MOST * 6), look = new Float32Array(MOST * 6), index = [];
  for (let i = 0; i < MOST - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const strip = new THREE.BufferGeometry();
  strip.setAttribute("position", new THREE.BufferAttribute(place, 3));
  strip.setAttribute("aLook", new THREE.BufferAttribute(look, 3)); // край ленты, пройденный путь, яркость
  strip.setIndex(index);
  const ribbon = new THREE.Mesh(strip, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "attribute vec3 aLook; varying vec3 vLook; void main() { vLook = aLook; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 uColor; varying vec3 vLook;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main() {
        // Посередине рыхлый снег, по бокам две колеи
        float side = abs(vLook.x), soft = smoothstep(1.0, 0.35, side), edge = exp(-pow((side - 0.62) * 7.0, 2.0));
        float grain = 0.75 + 0.5 * hash(floor(vec2(vLook.x * 9.0, vLook.y * 14.0)));
        gl_FragColor = vec4(uColor, min(0.9, (soft * 0.55 + edge * 0.45) * grain * vLook.z));
        #include <colorspace_fragment>
      }`,
  }));
  const spots = new Float32Array(DUST * 3), data = new Float32Array(DUST * 2), cloud = new THREE.BufferGeometry();
  cloud.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  cloud.setAttribute("aData", new THREE.BufferAttribute(data, 2)); // размер и яркость
  const dust = new THREE.Points(cloud, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 aData; uniform float uPixel; varying float vA;
      void main() { vA = aData.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = vA > 0.0 ? aData.x * uPixel / -mv.z : 0.0; }`,
    fragmentShader: `uniform vec3 uColor; varying float vA;
      void main() { float r = length(gl_PointCoord * 2.0 - 1.0); if (vA <= 0.0 || r > 1.0) discard;
        gl_FragColor = vec4(uColor, smoothstep(1.0, 0.1, r) * vA);
        #include <colorspace_fragment>
      }`,
  }));
  ribbon.frustumCulled = dust.frustumCulled = false;
  ribbon.renderOrder = 3;
  dust.renderOrder = 4;
  ribbon.visible = dust.visible = false;
  parent.add(ribbon, dust);

  const marks = [], flakes = Array.from({ length: DUST }, () => ({ age: 9, life: 1, size: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }));
  let next = 0, path = 0;
  return {
    snow: firm,
    clear() { marks.length = 0; flakes.forEach((f) => { f.age = 9; }); },
    // tail: где хвост доски, power: сила от 0 до 1, flow: куда и как быстро сносит след, edge: насколько доска на канте
    step(dt, tail, power, flow, edge) {
      const fade = power > 0.01 ? dt : dt * 1.8; // доска встала: след тает быстрее
      for (const m of marks) { m.age += fade; m.p.addScaledVector(flow, dt); }
      while (marks.length && marks.at(-1).age > LIFE) marks.pop();
      path += flow.length() * dt;
      if (power > 0.01 && dt > 0) {
        if (marks.length >= MOST) marks.pop();
        marks.unshift({ p: tail.clone(), age: 0, power, path });
        for (let k = 0; k < 2; k++) {
          const f = flakes[next++ % DUST];
          f.age = 0;
          f.life = 0.45 + Math.random() * 0.6;
          f.size = (0.05 + Math.random() ** 2 * 0.15) * (0.6 + power * 0.4);
          f.p.copy(tail);
          f.v.copy(flow).multiplyScalar(0.35 + Math.random() * 0.4);
          f.v.x += (Math.random() - 0.5) * 2;
          f.v.y += 0.8 + Math.random() * 2.2 + Math.abs(edge) * 1.6;
          f.v.z += (Math.random() - 0.3) * 2.4;
        }
      }
      for (const f of flakes) if (f.age < f.life) { f.age += dt; f.v.y -= 5 * dt; f.p.addScaledVector(f.v, dt); }
    },
    draw() {
      ribbon.visible = marks.length > 2;
      dust.visible = flakes.some((f) => f.age < f.life);
      if (ribbon.visible) {
        marks.forEach((m, i) => {
          // Поперёк ленты: перпендикуляр к отрезку между соседними отметками
          const a = marks[Math.max(0, i - 1)].p, b = marks[Math.min(marks.length - 1, i + 1)].p, dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy) || 1;
          const wide = 0.2 + m.age * 0.34, light = (1 - m.age / LIFE) ** 1.4 * m.power * Math.min(1, i / 3);
          for (const s of [0, 1]) {
            const at = (i * 2 + s) * 3, way = s * 2 - 1;
            place[at] = m.p.x - (dy / n) * wide * way;
            place[at + 1] = m.p.y + (dx / n) * wide * way;
            place[at + 2] = m.p.z;
            look[at] = way;
            look[at + 1] = m.path;
            look[at + 2] = light;
          }
        });
        strip.setDrawRange(0, (marks.length - 1) * 6);
        strip.attributes.position.needsUpdate = strip.attributes.aLook.needsUpdate = true;
      }
      if (dust.visible) {
        flakes.forEach((f, i) => {
          f.p.toArray(spots, i * 3);
          data[i * 2] = f.size * (1 + f.age);
          data[i * 2 + 1] = f.age < f.life ? (1 - f.age / f.life) * 0.8 : 0;
        });
        cloud.attributes.position.needsUpdate = cloud.attributes.aData.needsUpdate = true;
      }
    },
  };
}

// Накатанная лыжня, которая лежит на месте
export function createTrack(parent, snow) {
  const count = 160, place = new THREE.BufferAttribute(new Float32Array(count * 6), 3), look = new THREE.BufferAttribute(new Float32Array(count * 6), 3), index = [];
  for (let i = 0; i < count - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", place);
  geometry.setAttribute("aLook", look);
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, snow);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  parent.add(mesh);
  return {
    count,
    lay(points, wide) {
      let path = 0;
      points.forEach((p, i) => {
        const a = points[Math.max(0, i - 1)], b = points[Math.min(count - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy) || 1;
        if (i) path += p.distanceTo(a);
        for (const s of [0, 1]) {
          const way = s * 2 - 1;
          place.setXYZ(i * 2 + s, p.x - (dy / n) * wide * way, p.y + (dx / n) * wide * way, p.z);
          look.setXYZ(i * 2 + s, way, path, Math.min(1, (count - 1 - i) / 14)); // дальний конец тает
        }
      });
      place.needsUpdate = look.needsUpdate = true;
    },
  };
}
