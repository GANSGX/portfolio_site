// Раздел «Стек»: вкладки и списки справа, башня из кубиков слева. Вытащишь кубик, башня рухнет и соберётся обратно
import { LOGOS } from "./logos.js";
import { FLOORS, TABS } from "./skills.js";
import { hover } from "./touch.js";

const named = (key) => LOGOS[key]?.[0] ?? key;
const svg = "http://www.w3.org/2000/svg";
function badge(key) {
  const [, color, path] = LOGOS[key] ?? [];
  if (!path) return [];
  const icon = document.createElementNS(svg, "svg"), line = document.createElementNS(svg, "path"), [r, g, b] = [1, 3, 5].map((n) => parseInt(color.slice(n, n + 2), 16));
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  line.setAttribute("d", path);
  line.setAttribute("fill", r * 0.3 + g * 0.59 + b * 0.11 < 95 ? "#fff" : color); // тёмные марки на тёмном не видно
  icon.append(line);
  return [icon];
}

export function createStack(room, { say, stage, calm }) {
  const tabs = room.querySelector(".floors"), lists = room.querySelector(".lists"), topple = room.querySelector(".topple");
  const chips = new Map(), lines = new Map(FLOORS.flatMap((floor) => floor.cubes));
  let front = TABS[0], timer;
  function brief(line, seconds = 3.8) {
    clearTimeout(timer);
    say([line]);
    timer = setTimeout(() => say(null), seconds * 1000);
  }
  const panels = TABS.map((f) => {
    const { tab, text, cubes, more } = FLOORS[f], label = document.createElement("label"), input = document.createElement("input"), word = document.createElement("span");
    Object.assign(input, { type: "radio", name: "floor" });
    word.textContent = tab;
    label.append(input, word);
    tabs.append(label);
    input.addEventListener("change", () => show(f));
    const panel = document.createElement("div"), about = document.createElement("p"), list = document.createElement("ul");
    about.textContent = text;
    for (const key of [...cubes.map(([key]) => key), ...more]) {
      const chip = document.createElement("li");
      chip.append(...badge(key), named(key));
      if (lines.has(key)) {
        chips.set(key, chip);
        chip.className = "main";
        hover(chip, (on) => { clearTimeout(timer); stage()?.cube(on ? key : null); say(on ? [lines.get(key)] : null); });
      }
      list.append(chip);
    }
    panel.append(about, list);
    lists.append(panel);
    return { f, input, panel };
  });
  function show(floor) {
    front = floor;
    for (const { f, input, panel } of panels) { input.checked = f === floor; panel.classList.toggle("on", f === floor); panel.inert = f !== floor; }
    stage()?.floor(floor);
  }
  show(front);
  topple.addEventListener("click", () => { if (!calm.matches && stage()?.topple()) brief("А-а-а, держи-и-и!", 1); });
  return {
    cover() { stage().floor(front); },
    leave() { clearTimeout(timer); },
    // Что случилось с башней. key: какой кубик, floor: его этаж
    block(what, key, floor) {
      if (what === "over") {
        clearTimeout(timer);
        chips.forEach((chip, name) => chip.classList.toggle("hot", name === key));
        say(key ? [lines.get(key)] : null);
      } else if (what === "floor") { show(floor); brief(lines.get(key)); }
      else if (what === "warn") brief("Эй-эй, не вытаскивай!");
      else if (what === "yank") brief("А-а-а, держи-и-и!", 1);
      else if (what === "fell") brief("Ну я же просил…", 1.2);
      else if (what === "built") brief("Фух, собрал. Больше не трогай!");
    },
  };
}
