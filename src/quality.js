// Уровни качества: от «микроволновки» до полной красоты.
// ratio: плотность пикселей сцены, hole: дыры, fur: доля слоёв шерсти
const levels = [
  { ratio: 0.5, hole: 0.3, fur: 0.3, shadow: 512, skip: 2 },
  { ratio: 0.75, hole: 0.45, fur: 0.45, shadow: 1024, skip: 1 },
  { ratio: 1, hole: 0.6, fur: 0.65, shadow: 1024, skip: 1 },
  { ratio: 1.5, hole: 0.8, fur: 0.85, shadow: 2048, skip: 1 },
  { ratio: 2, hole: 1, fur: 1, shadow: 2048, skip: 1 },
];

// Видеокарты нет совсем, картинку рисует процессор
function software(gl) {
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name);
}

// Сглаживание можно выбрать только при создании холста, а железо видно лишь после.
// Обычно хватает одного раза, а без видеокарты холст меняем на лёгкий
export function openCanvas(canvas) {
  const open = (antialias) => canvas.getContext("webgl2", { alpha: true, antialias, powerPreference: "high-performance" });
  let gl = open(devicePixelRatio < 2);
  if (!gl) throw new Error("WebGL недоступен");
  const weak = software(gl) || navigator.hardwareConcurrency <= 2;
  if (weak) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    const fresh = canvas.cloneNode();
    canvas.replaceWith(fresh);
    canvas = fresh;
    gl = open(false);
  }
  return { canvas, gl, weak };
}

export function createQuality(weak, apply) {
  const forced = new URLSearchParams(location.search).get("quality");
  let level = forced !== null ? Math.min(4, Math.max(0, +forced || 0)) : weak ? 0 : 2;
  let times = [];
  const set = (next) => {
    level = next;
    times = [];
    apply(levels[level], level);
  };
  return {
    weak,
    get level() { return level; },
    get now() { return levels[level]; },
    // Пробный кадр на среднем уровне показывает, сколько железо потянет
    calibrate(draw) {
      if (forced === null && !weak) {
        draw();
        const cost = Math.min(...[0, 1, 2].map(() => { const t = performance.now(); draw(); return performance.now() - t; }));
        set(cost < 5 ? 4 : cost < 9 ? 3 : cost < 14 ? 2 : cost < 28 ? 1 : 0);
      }
    },
    // Если кадры всё же не успевают, спускаемся на уровень ниже
    watch(gap) {
      if (forced !== null || level === 0 || gap > 400) return;
      times.push(gap);
      if (times.length < 40) return;
      const middle = times.sort((a, b) => a - b)[20];
      times = [];
      if (middle > 21) set(level - 1);
    },
  };
}
