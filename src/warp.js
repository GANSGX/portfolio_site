import * as THREE from "three";

// Засасывание: сцена рисуется в текстуру, и картинка стекает в дыру, вытягиваясь и закручиваясь
export function createWarp(renderer, hole, { weak }) {
  const target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: weak ? 0 : 4 });
  const uniforms = { uMap: { value: target.texture }, uHole: hole, uAspect: { value: 1 }, uFlow: { value: 0 }, uTwist: { value: 0 } };
  const room = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec3 uHole; uniform float uAspect; uniform float uFlow; uniform float uTwist; varying vec2 vUv;
      void main() {
        vec2 ratio = vec2(uAspect, 1.0);
        vec2 q = (vUv * 2.0 - 1.0 - uHole.xy) * ratio;
        float r = max(length(q), 1e-4);
        // Площадь сохраняется, поэтому у самой дыры всё вытягивается в нити
        vec2 from = q / r * sqrt(r * r + uFlow);
        float a = uTwist / (r + 0.3);
        from = mat2(cos(a), -sin(a), sin(a), cos(a)) * from;
        vec2 uv = (from / ratio + uHole.xy) * 0.5 + 0.5;
        vec2 inside = smoothstep(vec2(0.0), vec2(0.04), uv) * smoothstep(vec2(0.0), vec2(0.04), 1.0 - uv);
        vec4 c = texture2D(uMap, uv) * mix(1.0, inside.x * inside.y, min(1.0, uFlow * 12.0));
        // За горизонтом событий ничего не видно
        c *= mix(1.0, smoothstep(0.72, 1.02, r / max(uHole.z, 0.001)), smoothstep(0.1, 0.8, uFlow));
        gl_FragColor = vec4(c.rgb / max(c.a, 1e-3), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * c.a, c.a);
      }`,
  }));
  quad.frustumCulled = false;
  room.add(quad);
  const lens = new THREE.Camera();
  return {
    target,
    room,
    lens,
    resize(width, height, ratio) {
      target.setSize(Math.round(width * ratio), Math.round(height * ratio));
      uniforms.uAspect.value = width / height;
    },
    render(scene, camera, flow, twist) {
      uniforms.uFlow.value = flow;
      uniforms.uTwist.value = twist;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(room, lens);
    },
  };
}
