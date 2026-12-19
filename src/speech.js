// Реплика в мультяшном облачке
const svg = "http://www.w3.org/2000/svg";

// Облако из дуг по овалу нужного размера
function cloud(w, h) {
  const rx = w / 2 - 14, ry = h / 2 - 14, points = [];
  const around = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
  const bumps = Math.max(9, Math.round(around / 58));
  // Шаг по длине дуги, иначе на вытянутом овале бугры будут разными
  const steps = 720, total = [];
  let length = 0, px = rx, py = 0;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    length += Math.hypot(x - px, y - py);
    total.push([length, x, y]);
    [px, py] = [x, y];
  }
  for (let n = 0, i = 0; n < bumps; n++) {
    const goal = ((n + 0.5 + (n % 2 ? 0.12 : -0.12)) / bumps) * length;
    while (total[i][0] < goal) i++;
    points.push([total[i][1] + w / 2, total[i][2] + h / 2]);
  }
  return points.map(([x, y], i) => {
    const [a, b] = points.at(i - 1), r = (Math.hypot(x - a, y - b) * 0.56).toFixed(1);
    return `${i ? "" : `M${a.toFixed(1)} ${b.toFixed(1)}`}A${r} ${r} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join("") + "Z";
}

export function createSpeech(box) {
  const text = box.querySelector("p"), art = box.querySelector("svg");
  let timer, current = "";
  // Сколько лишнего места нужно тексту, чтобы бугры его не задели
  const place = ({ x, y, right, over }) => {
    const below = over || innerWidth < innerHeight; // облачко над головой
    const w = box.offsetWidth, h = box.offsetHeight;
    const left = below ? Math.min(innerWidth - w - 10, Math.max(10, x - w * (right ? 0.38 : 0.62))) : right ? Math.min(innerWidth - w - 10, x + 34) : Math.max(10, x - w - 34);
    const top = Math.max(10, below ? y - h - 30 : y - h * 0.82);
    box.style.left = left + "px";
    box.style.top = top + "px";
    const tx = x - left, ty = y - top;
    // Хвостик от центра облака ко рту
    const cx = w * (right ? (below ? 0.4 : 0.2) : below ? 0.6 : 0.8), cy = below ? h * 0.75 : h * 0.6;
    const nx = -(ty - cy), ny = tx - cx, n = Math.hypot(nx, ny) || 1, s = 15 / n;
    const tail = `M${cx + nx * s} ${cy + ny * s}Q${(cx + tx) / 2 + nx * s * 1.1} ${(cy + ty) / 2 + ny * s * 1.1} ${tx} ${ty}Q${(cx + tx) / 2 - nx * s * 0.1} ${(cy + ty) / 2 - ny * s * 0.1} ${cx - nx * s} ${cy - ny * s}Z`;
    const body = cloud(w, h);
    // Сначала контуры, потом заливка: хвостик срастается с облаком
    art.replaceChildren(...[["line", tail], ["line", body], ["fill", tail], ["fill", body]].map(([kind, d]) => {
      const path = document.createElementNS(svg, "path");
      path.setAttribute("class", kind);
      path.setAttribute("d", d);
      return path;
    }));
    art.setAttribute("viewBox", `0 0 ${w} ${h}`);
    box.style.transformOrigin = `${tx}px ${ty}px`;
  };
  return {
    get current() { return current; },
    say(line, mouth, seconds) {
      clearTimeout(timer);
      current = line;
      text.textContent = line.replace(/-(?=\S)/g, "-\u2060"); // слова с дефисом не рвём между строк
      box.hidden = false;
      place(mouth);
      box.classList.remove("out", "in");
      void box.offsetWidth; // перезапуск анимации появления
      box.classList.add("in");
      if (seconds) timer = setTimeout(() => this.hush(), seconds * 1000);
    },
    move(mouth) { if (current) place(mouth); },
    hush() {
      clearTimeout(timer);
      if (!current) return;
      current = "";
      box.classList.replace("in", "out");
      timer = setTimeout(() => { box.hidden = true; text.textContent = ""; }, 180);
    },
  };
}
