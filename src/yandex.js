// Станция Яндекса: три телефона с Лавкой, пакет и снег, под которым спрятано NDA
// say(lines): фраза Шуши, null: замолчал. stage(): сцена или undefined, если её нет
import { createOrder } from "./order.js";
import { hover, lay } from "./touch.js";

export function createYandex(room, { say, stage, calm, talk, quiet }) {
  const order = createOrder(room, { stage, calm, talk, quiet, settled: () => station.cover() });
  const shots = [...room.querySelectorAll(".shots button")], zoom = room.querySelector("dialog"), big = zoom.querySelector("img"), bag = room.querySelector(".bag"), nda = room.querySelector(".nda");
  let timer, front = 0;
  const line = (el, name = "say") => el.dataset[name].split("|");
  function brief(lines) { // после касания палец не уходит, поэтому замолкает сам
    clearTimeout(timer);
    say(lines);
    timer = setTimeout(() => say(null), 4200);
  }
  const coins = () => { if (!calm.matches) stage()?.coins(); };

  // Телефоны веером: боковой выезжает вперёд, передний открывается крупно
  function deal() {
    shots.forEach((shot, i) => { shot.dataset.at = (i - front + shots.length) % shots.length; });
  }
  shots.forEach((shot, i) => shot.addEventListener("click", () => {
    if (i === front) {
      const img = shot.querySelector("img");
      big.src = img.src;
      big.alt = img.alt;
      zoom.showModal();
      return;
    }
    front = i;
    deal();
    brief(line(shot));
    if (shot.dataset.coins !== undefined) coins();
  }));
  zoom.addEventListener("click", () => zoom.close());
  deal();

  hover(bag, (on) => { clearTimeout(timer); stage()?.peek(on); say(on ? line(bag) : null); });
  bag.addEventListener("click", () => { clearTimeout(timer); order.open(); });

  // Снег: раскопал, а там NDA, и через пару секунд снова намело
  let cover;
  hover(nda, (on) => { if (nda.classList.contains("open")) return; clearTimeout(timer); say(on ? line(nda) : null); });
  nda.addEventListener("click", () => {
    clearTimeout(cover);
    nda.classList.add("open");
    nda.setAttribute("aria-label", nda.dataset.truth);
    brief(line(nda, "done"));
    cover = setTimeout(() => { nda.classList.remove("open"); nda.setAttribute("aria-label", "Раскопать"); }, 4200);
  });

  const station = {
    cover() { lay(bag, stage().goods()); },
    leave() { order.close(); clearTimeout(timer); if (zoom.open) zoom.close(); },
  };
  return station;
}
