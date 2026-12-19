// Станция фриланса: костёр у палатки и веер окон с настоящими сайтами, переднее само листается
import { hover, lay } from "./touch.js";

export function createFreelance(room, { say, stage }) {
  const tabs = [...room.querySelectorAll(".roles input")], cards = [...room.querySelectorAll(".deck button")], fire = room.querySelector(".pal");
  const zoom = room.querySelector("dialog"), big = zoom.querySelector("img");
  let timer;
  function brief(line) {
    clearTimeout(timer);
    say([line]);
    timer = setTimeout(() => say(null), 3800);
  }
  function show(front) {
    cards.forEach((card, i) => {
      const at = (i - front + cards.length) % cards.length; // 0 спереди, 1 справа, 2 сзади, 3 слева
      card.dataset.at = at;
      card.setAttribute("aria-label", `${at ? "Показать" : "Открыть крупно"}: ${card.dataset.name}`);
    });
  }
  tabs.forEach((tab, i) => tab.addEventListener("change", () => { show(i); brief(tab.dataset.say); }));
  cards.forEach((card, i) => card.addEventListener("click", () => {
    if (card.dataset.at !== "0") {
      tabs[i].checked = true;
      show(i);
      return brief(tabs[i].dataset.say);
    }
    const [wide, narrow] = card.querySelectorAll("img"), page = innerWidth < 700 ? narrow : wide;
    big.src = page.src;
    big.alt = wide.alt;
    zoom.showModal();
    zoom.scrollTop = 0;
  }));
  zoom.addEventListener("click", () => zoom.close());
  hover(fire, (on) => { clearTimeout(timer); stage()?.greet(on); say(on ? fire.dataset.say.split("|") : null); });
  fire.addEventListener("click", () => { stage()?.cheer("good"); brief(fire.dataset.done); });
  show(0);
  return { cover() { lay(fire, stage().pal()); }, leave() { clearTimeout(timer); if (zoom.open) zoom.close(); } };
}
