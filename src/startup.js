// Станция стартапа: Спаффи у ракеты, ноутбук с тремя ролями и игра про крайние случаи
import { createQuiz } from "./quiz.js";
import { hover, lay } from "./touch.js";

export function createStartup(room, { say, stage, calm, talk, quiet }) {
  const quiz = createQuiz(room, { stage, calm, talk, quiet, settled: () => station.cover() });
  const roles = [...room.querySelectorAll(".roles input")], laptop = room.querySelector(".laptop"), screens = [...laptop.querySelectorAll("img")];
  const zoom = room.querySelector("dialog"), big = zoom.querySelector("img"), pal = room.querySelector(".pal");
  let timer;
  const current = () => roles.findIndex((role) => role.checked);
  roles.forEach((role, i) => role.addEventListener("change", () => {
    screens.forEach((img, n) => { img.classList.toggle("on", n === i); img.setAttribute("aria-hidden", n !== i); });
    laptop.parentNode.dataset.role = i;
    clearTimeout(timer);
    say(role.dataset.say.split("|"));
    timer = setTimeout(() => say(null), 4200);
  }));
  laptop.addEventListener("click", () => {
    const img = screens[current()];
    big.src = img.src;
    big.alt = img.alt;
    zoom.showModal();
  });
  zoom.addEventListener("click", () => zoom.close());
  hover(pal, (on) => { clearTimeout(timer); stage()?.greet(on); say(on ? pal.dataset.say.split("|") : null); });
  pal.addEventListener("click", () => { clearTimeout(timer); quiz.open(); });

  const station = {
    cover() { lay(pal, stage().pal()); },
    leave() { quiz.close(); clearTimeout(timer); if (zoom.open) zoom.close(); },
  };
  return station;
}
