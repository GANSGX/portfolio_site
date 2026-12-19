// Станция муниципальных проектов: ролик на большом экране, лента страниц библиотечного сайта и книги на снегу
import { hover, lay } from "./touch.js";

export function createCity(room, { say, stage, calm }) {
  const screen = room.querySelector(".cinema"), loop = screen.querySelector("video"), books = room.querySelector(".pal");
  const film = room.querySelector(".film"), movie = film.querySelector("video"), zoom = room.querySelector(".tall"), big = zoom.querySelector("img");
  let timer, seen = false;
  function brief(line) {
    clearTimeout(timer);
    say([line]);
    timer = setTimeout(() => say(null), 3800);
  }
  // Немой отрывок грузится и крутится, только когда экран на виду
  function roll() {
    // За загрузчиком комнаты на миг показываются для прогрева, ролик тогда не трогаем: позовёт cover()
    if (!seen || film.open || calm.matches || document.body.classList.contains("warm")) return loop.pause();
    if (!loop.src) loop.src = loop.dataset.src;
    loop.play().catch(() => {}); // браузер запретил автозапуск, останется кадр
  }
  new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    roll();
  }).observe(screen);
  screen.addEventListener("click", () => {
    if (!movie.src) movie.src = movie.dataset.src;
    movie.currentTime = 0;
    film.showModal();
    roll();
    movie.play().catch(() => {});
  });
  film.addEventListener("click", (event) => { if (event.target !== movie) film.close(); });
  film.addEventListener("close", () => { movie.pause(); roll(); });
  for (const page of room.querySelectorAll(".reel button")) page.addEventListener("click", () => {
    const { page: name, size, small } = page.dataset, narrow = innerWidth < 700, [width, height] = (narrow ? small : size).split("x");
    big.width = width;
    big.height = height;
    big.src = `/city/${name}${narrow ? "-m" : ""}.webp`;
    big.alt = page.dataset.about;
    zoom.showModal();
    zoom.scrollTop = 0;
  });
  zoom.addEventListener("click", () => zoom.close());
  hover(screen, (on) => { clearTimeout(timer); say(on ? screen.dataset.say.split("|") : null); });
  hover(books, (on) => { clearTimeout(timer); stage()?.greet(on); say(on ? books.dataset.say.split("|") : null); });
  books.addEventListener("click", () => { stage()?.cheer("good"); brief(books.dataset.done); });
  return {
    cover() { lay(books, stage().pal()); roll(); },
    leave() { clearTimeout(timer); for (const box of [film, zoom]) if (box.open) box.close(); },
  };
}
