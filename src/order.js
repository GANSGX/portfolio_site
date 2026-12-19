// Игра «Собери заказ»: ИИ говорит, что нужно, гость ловит это пакетом, за собранный заказ дают монетки
const svg = (body) => `<svg viewBox="0 0 40 40" aria-hidden="true">${body}</svg>`;
const GOODS = {
  orange: ["Апельсин", svg('<circle cx="20" cy="22" r="14" fill="#ff8a1c"/><path d="M20 9c3-5 8-6 12-4-2 5-7 7-12 4Z" fill="#23a94a"/>')],
  broccoli: ["Брокколи", svg('<path d="M15 20h10l-2 16h-6Z" fill="#9fd06a"/><g fill="#23a94a"><circle cx="11" cy="17" r="8"/><circle cx="29" cy="17" r="8"/><circle cx="20" cy="11" r="9"/><circle cx="20" cy="20" r="7"/></g>')],
  bread: ["Багет", svg('<g transform="rotate(-38 20 20)"><rect x="2" y="13" width="36" height="14" rx="7" fill="#d8974a"/><path d="M11 16l4 7M19 16l4 7M27 16l4 7" stroke="#f6dca8" stroke-width="3" stroke-linecap="round"/></g>')],
  milk: ["Молоко", svg('<path d="M11 14l5-8h8l5 8v22H11Z" fill="#f7f9ff"/><path d="M11 20h18v9H11Z" fill="#12a4ff"/><path d="M15 3h10v4H15Z" fill="#12a4ff"/>')],
  cookie: ["Печенье", svg('<circle cx="20" cy="20" r="15" fill="#c98a45"/><g fill="#4a2814"><circle cx="14" cy="14" r="2.6"/><circle cx="25" cy="12" r="2.6"/><circle cx="20" cy="21" r="2.6"/><circle cx="28" cy="24" r="2.6"/><circle cx="14" cy="27" r="2.6"/></g>')],
  cheese: ["Сыр", svg('<path d="M3 24L32 8c4 3 5 8 5 12v12H3Z" fill="#ffcb3d"/><path d="M3 24h34" stroke="#e0a31f" stroke-width="2"/><g fill="#d99a1c"><circle cx="14" cy="29" r="2.6"/><circle cx="26" cy="28" r="3.2"/></g>')],
};
const ORDERS = [
  ["Чего взять к чаю?", { cookie: 2, milk: 1 }],
  ["Что съесть на завтрак?", { bread: 1, cheese: 2 }],
  ["Подборка для спорта", { broccoli: 1, orange: 1, milk: 1 }],
  ["Похрустеть под кино", { cookie: 2, bread: 2 }],
  ["Рецепт быстрого обеда", { bread: 1, cheese: 1, broccoli: 2 }],
  ["Хочу витаминов", { orange: 3, broccoli: 1 }],
  ["Придут гости, спасай", { cheese: 2, orange: 2, cookie: 1 }],
];
const LENGTH = 45, PRICE = 10, LATE = 1;

function load() { try { return +localStorage.getItem("lavka-best") || 0; } catch { return 0; } }
function save(best) { try { localStorage.setItem("lavka-best", best); } catch { /* приватный режим, рекорд живёт до перезагрузки */ } }
let record = load();

// hello и talk: что говорит Шуша в начале и в конце, quiet: замолчал
export function createOrder(room, { stage, talk, quiet, calm, settled }) {
  const game = room.querySelector(".game"), $ = (name) => game.querySelector(name);
  const ask = $(".ask"), list = $(".list"), time = $(".time"), bar = $(".bar i"), money = $(".money b"), end = $(".end"), play = $(".play"), result = $(".result");
  const begin = room.querySelector(".begin");
  let on = false, left = 0, coins = 0, turn = 0, need = {}, total = {}, shown = -1, hush, start = 0;

  function draw() {
    list.replaceChildren(...Object.keys(total).map((kind) => {
      const item = document.createElement("li");
      item.innerHTML = `${GOODS[kind][1]}<span>${GOODS[kind][0]}</span><b>${total[kind] - need[kind]}/${total[kind]}</b>`;
      item.classList.toggle("done", !need[kind]);
      return item;
    }));
  }
  function next() {
    const [text, goods] = ORDERS[(start + turn++) % ORDERS.length];
    ask.textContent = text;
    total = goods;
    need = { ...goods };
    draw();
    ask.animate?.([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "ease-out" });
  }
  const flash = (el, name) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); };
  const rules = {
    get pace() { return 1 - left / LENGTH; },
    want: () => Object.keys(need).filter((kind) => need[kind]),
    caught(kind) {
      if (!need[kind]) {
        left -= LATE;
        flash(time, "oops");
        return false;
      }
      need[kind]--;
      draw();
      if (!rules.want().length) {
        coins += PRICE;
        money.textContent = coins;
        flash(money.parentNode, "plus");
        if (!calm.matches) stage().coins();
        next();
      }
      return true;
    },
    tick(dt) {
      left -= dt;
      const now = Math.max(0, Math.ceil(left));
      if (now !== shown) { shown = now; time.textContent = now; }
      bar.style.transform = `scaleX(${Math.max(0, left / LENGTH)})`;
      if (left <= 0) finish();
    },
  };
  // Пакет едет за мышкой, за пальцем или по стрелкам
  let keys = 0, at = 0, raf = 0;
  const steer = (event) => stage()?.steer(event.clientX);
  function press(event) {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (event.key === "Escape" && event.type === "keydown") return close();
    if (!way) return;
    event.preventDefault();
    if (event.type === "keyup") { if (keys === way) keys = 0; } else if (keys !== way) { keys = way; at = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(slide); }
  }
  function slide(now) {
    if (!keys || !on) return;
    stage()?.nudge(keys * Math.min(0.05, (now - at) / 1000) * 5.5);
    at = now;
    raf = requestAnimationFrame(slide);
  }
  function listen(add) {
    const set = add ? addEventListener : removeEventListener;
    set("pointermove", steer, { passive: true });
    set("pointerdown", steer, { passive: true });
    set("keydown", press);
    set("keyup", press);
  }
  function open() {
    if (!stage() || on) return;
    on = true;
    left = LENGTH;
    coins = turn = keys = 0;
    start = Math.floor(Math.random() * ORDERS.length);
    money.textContent = 0;
    shown = -1;
    next();
    game.hidden = play.hidden = false;
    end.hidden = true;
    document.body.classList.add("playing");
    stage().play(rules);
    listen(true);
    $(".stop-game").focus({ preventScroll: true });
    talk("Лови, что просят!");
    clearTimeout(hush);
    hush = setTimeout(quiet, 1500); // дальше молчит, чтобы облачко не закрывало продукты
  }
  function halt() {
    on = false;
    clearTimeout(hush);
    listen(false);
    stage()?.play(null);
  }
  function finish() {
    if (!on) return;
    halt();
    const best = coins > record;
    if (best) save((record = coins));
    result.textContent = coins;
    $(".best").textContent = best ? "Новый рекорд!" : record ? `Рекорд ${record}` : "";
    play.hidden = true;
    end.hidden = false;
    $(".again").focus({ preventScroll: true });
    talk(!coins ? "Пакет дырявый, точно говорю" : best && coins >= 60 ? "Ты что, в Лавке работал?!" : coins >= 40 ? "Вот это доставка!" : "Чай попить хватит!");
    if (coins && !calm.matches) stage().coins();
  }
  function close() {
    if (on) halt();
    if (game.hidden) return;
    game.hidden = true;
    document.body.classList.remove("playing");
    stage()?.unplay();
    quiet();
    setTimeout(() => { if (!on && !room.hidden) settled(); }, 900); // пакет вернулся на место
    begin.focus({ preventScroll: true });
  }
  begin.addEventListener("click", open);
  $(".again").addEventListener("click", open);
  for (const button of game.querySelectorAll(".stop-game, .enough")) button.addEventListener("click", close);
  return { open, close, get on() { return on; } };
}
