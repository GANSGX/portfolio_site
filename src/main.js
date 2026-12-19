import "@fontsource-variable/onest";
import "@fontsource/unbounded/cyrillic-500.css"; // шрифт меню
import { flags } from "./flags.js";
import { flyAway } from "./flight.js";
import { createCity } from "./city.js";
import { createFreelance } from "./freelance.js";
import { createLife } from "./life.js";
import { createSpeech } from "./speech.js";
import { createStack } from "./stack.js";
import { createStartup } from "./startup.js";
import { createYandex } from "./yandex.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const $ = (id) => document.getElementById(id);
const go = $("go"), title = $("title");

// ---------- Текст ----------
function split(element, parts, glue) {
  const spans = parts.map((part, i) => {
    const span = document.createElement("span");
    span.textContent = part;
    span.style.setProperty("--i", i);
    return span;
  });
  element.replaceChildren(...spans.flatMap((span) => (glue ? [span, glue] : [span])));
  return spans;
}
const words = split($("greeting"), $("greeting").textContent.trim().split(/\s+/), " ");
title.setAttribute("aria-label", title.textContent);
const letters = split(title, [...title.textContent], "");
letters.forEach((l) => l.setAttribute("aria-hidden", "true"));

// ---------- Имя во всю ширину ----------
let metrics; // верх строчных букв и линия строки внутри блока, в пикселях
function fitTitle() {
  title.style.fontSize = "100px";
  const wide = letters.at(-1).offsetLeft + letters.at(-1).offsetWidth - letters[0].offsetLeft;
  const size = Math.min((title.clientWidth / wide) * 100, innerHeight * 0.42);
  title.style.fontSize = size + "px";
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.font = `700 ${size}px "Onest Variable"`;
  const m = ctx.measureText("x");
  const line = (letters[6].offsetHeight - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
  metrics = { size, line, top: line - m.actualBoundingBoxAscent };
}
// Объёмные буквы встают ровно туда, где в вёрстке стоят обычные
function titleLayout() {
  const y = letters[0].offsetTop;
  return {
    size: metrics.size,
    spots: letters.map((l) => l.offsetLeft),
    x: (letters[6].offsetLeft + letters[7].offsetLeft + letters[7].offsetWidth) / 2, // Шуша стоит на «nv»
    top: y + metrics.top,
    line: y + metrics.line,
  };
}

// ---------- Переходы ----------
let phase = "intro", stage = null;

function launch() {
  if (phase !== "intro") return;
  if (!stage || reduced.matches) return openHome();
  phase = "pull";
  speech.hush();
  $("intro").inert = true;
  const hole = stage.hole();
  stage.pull();
  flyAway(words, go, hole, stage.quality.level === 0);
}
go.addEventListener("click", launch);

function openHome() {
  phase = "home";
  speech.hush();
  $("intro").hidden = true;
  $("home").hidden = false;
  if (wanted() === "home") history.replaceState(null, "", "#home");
  fitTitle();
  stage?.home();
  if (wanted() !== "home") go2(wanted(), true);
}

// ---------- Разделы: Шуша прыгает с букв на планету и обратно ----------
// room: где мы сейчас, want: куда хочет гость. Если передумал в полёте, долетим и повернём
let cameFrom = "home";
let aimed = null; // на какую стрелку навёлся гость
let room = "home", want = "home", flying = false, flown = false;
const STOPS = ["yandex", "startup", "freelance", "city"]; // порядок как у указателей на столбе
const rooms = { home: $("hero"), about: $("about"), experience: $("experience"), stack: $("stack"), ...Object.fromEntries(STOPS.map((id) => [id, $(id)])) };
const isStop = (id) => STOPS.includes(id);
const wanted = () => (location.hash.slice(1) in rooms ? location.hash.slice(1) : "home");
function reveal(next) {
  for (const id in rooms) if (id !== "home") rooms[id].hidden = id !== next;
  rooms.home.inert = next !== "home";
  document.body.classList.toggle("away", next !== "home");
  items.forEach((item) => { if (item.hash === "#" + (isStop(next) ? "experience" : next)) item.setAttribute("aria-current", "page"); else item.removeAttribute("aria-current"); });
}
function go2(next, now) {
  want = next;
  if (phase !== "home" || flying) return;
  if (want === room) return;
  if (!stage) { room = want; reveal(room); rooms[room].focus(); return; }
  if (!now && !stage.free) return; // доделает свои дела и полетит, см. ниже
  flying = true;
  const from = room;
  room = want;
  clearTimeout(darkTimer);
  hideSign();
  told = null;
  clearTimeout(toldTimer);
  for (const id in stations) stations[id].leave();
  life.leave();
  shoo.hidden = true;
  now ||= reduced.matches;
  for (const id in rooms) if (id !== "home") rooms[id].hidden = true;
  rooms.home.inert = true;
  document.body.classList.add("away");
  speech.hush();
  const line = isStop(room) ? (isStop(from) ? (STOPS.indexOf(room) < STOPS.indexOf(from) ? "Задний ход!" : "Едем дальше!") : "Держись!") : room === "stack" ? "На башню!" : room === "experience" ? (isStop(from) ? "К началу трассы!" : "Погнали!") : room === "about" ? (from === "home" ? "За мной!" : "Назад к домику!") : "";
  if (!now && line) speech.say(line, stage.mouth(true), 0.75);
  aimed = null;
  stage.travel(isStop(room) ? "job" : room, { brief: flown, now, stop: isStop(room) ? STOPS.indexOf(room) : undefined });
}
// Прилетели. Первый раз Шуша представляет дом хозяина
function landed() {
  const from = cameFrom, where = room;
  cameFrom = where;
  flying = false;
  reveal(where);
  const about = where === "about";
  // Если гость ничего не трогает, Шуша сам покажет на домик
  life.arrive(rooms[where].dataset.hello, about && !reduced.matches && from === "home" ? 1.7 : isStop(where) || where === "experience" || where === "stack" ? 0.4 : 0.9, about ? [[3.8, facts.at(-1).dataset.say.split("|")[0], () => stage.code(4)]] : []);
  if (about) requestAnimationFrame(() => requestAnimationFrame(coverFacts));
  if (where === "about") flown = true;
  else if (where === "stack") stations.stack.cover();
  else if (where !== "home") requestAnimationFrame(() => requestAnimationFrame(isStop(where) ? coverThing : coverStops));
  else if (stage.placard && offered) { coverBoard(); shoo.hidden = false; }
}
setInterval(() => { if (phase === "home" && want !== room && !flying) go2(want); }, 200);
addEventListener("popstate", () => { if (phase === "home") go2(wanted()); });
function open(next) {
  if (next === want) return;
  history.pushState(null, "", "#" + next);
  go2(next);
}

addEventListener("resize", () => {
  hideSign();
  clearTimeout(darkTimer);
  shine(null);
  if (phase === "home") fitTitle();
  stage?.resize();
  if (!shoo.hidden) coverBoard();
  if (stage) requestAnimationFrame(() => { speech.move(mouth()); coverFacts(); coverStops(); coverThing(); });
});

// ---------- Подсказки Шуши ----------
const speech = createSpeech($("speech"));
const IDLE = 5;
let timers = [], near = false;

function later(seconds, act) { timers.push(setTimeout(act, seconds * 1000)); }
// Гость ничего не делает: Шуша зовёт и показывает лапкой на кнопку
function waitForGuest(delay = IDLE) {
  timers.forEach(clearTimeout);
  timers = [];
  if (phase !== "intro" || !stage) return;
  later(delay, () => {
    speech.say("Эй, псс… нажми на кнопку!", stage.mouth());
    later(2.8, () => { stage.point(true); speech.say("Да-да, ты! Жми на кнопку снизу!", stage.mouth()); });
    later(7.5, () => { stage.point(false); speech.hush(); waitForGuest(9); });
  });
}
function approach(close) {
  if (close === near || phase !== "intro" || !stage) return;
  near = close;
  stage.nod(close);
  if (close) {
    timers.forEach(clearTimeout);
    stage.point(false);
    speech.say("Да-да, верно, жми на неё!!!", stage.mouth());
  } else {
    speech.hush();
    waitForGuest();
  }
}
addEventListener("pointermove", (event) => {
  if (phase !== "intro" || event.pointerType !== "mouse") return;
  const box = go.getBoundingClientRect();
  const dx = Math.max(box.left - event.clientX, 0, event.clientX - box.right);
  const dy = Math.max(box.top - event.clientY, 0, event.clientY - box.bottom);
  // Отпускаем чуть дальше, чем ловим, чтобы на границе реплика не мигала
  approach(Math.hypot(dx, dy) < (near ? 130 : 90));
  if (!near && !speech.current) waitForGuest();
}, { passive: true });
document.documentElement.addEventListener("pointerleave", () => approach(false));
go.addEventListener("focus", () => { if (go.matches(":focus-visible")) approach(true); });
go.addEventListener("blur", () => approach(false));

// ---------- Таблички к пунктам меню ----------
const items = [...document.querySelectorAll("nav a")];
let hinted = null, hintTimer;
const life = createLife({ stage: () => stage, speech, signed: () => Boolean(hinted) });
items.forEach((item, i) => {
  item.setAttribute("aria-description", item.dataset.sign);
  item.style.setProperty("--n", i);
});
const keys = items.map((item) => {
  const word = item.textContent, spans = split(item, [...word], "");
  item.setAttribute("aria-label", word);
  spans.forEach((span) => span.setAttribute("aria-hidden", "true"));
  return spans;
});
document.body.classList.toggle("new-year", flags.newYear);

// По слову один раз пробегает волна: буквы по очереди подпрыгивают и садятся на место
const HOP = [
  { translate: "0 0", easing: "cubic-bezier(0.3, 0, 0.3, 1)" },
  { translate: "0 -0.42em", offset: 0.37, easing: "cubic-bezier(0.5, 0, 0.6, 1)" },
  { translate: "0 0.07em", offset: 0.74, easing: "ease-out" },
  { translate: "0 0" },
];
const waves = new Map(); // пункт: прыжок его последней буквы
function wave(item) {
  if (reduced.matches || waves.get(item)?.playState === "running") return; // ещё бежит, не сбиваем
  waves.set(item, keys[items.indexOf(item)].map((span, i) => span.animate(HOP, { duration: 690, delay: i * 65 })).at(-1));
}
// Освещён всегда один пункт, null гасит свет. Свет один на всех и переезжает от слова к слову
let lit = null, darkTimer;
const beam = $("beam");
// Рисуем свет заранее и один раз: CSS-градиент браузер собирал бы в миг наведения, и сцена дёргалась
{
  const { width: w, height: h } = beam, ctx = beam.getContext("2d", { willReadFrequently: true }), image = ctx.createImageData(w, h);
  const fall = (r, k) => Math.max(0, Math.exp(-k * r ** 1.7) - Math.exp(-k)); // плавно до нуля, без границы
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const dx = (x + 0.5) / w * 2 - 1, dy = (y + 0.5) / h;
    const light = 1 - (1 - 0.6 * fall(Math.hypot(dx, dy / 0.62), 5)) * (1 - 0.26 * fall(Math.hypot(dx, dy), 4.2));
    image.data.set([244, 248, 255, light * 255 + Math.random()], i); // крупинка шума прячет ступеньки
  }
  ctx.putImageData(image, 0, 0);
}
function shine(item) {
  if (item === lit) return;
  lit?.classList.remove("lit");
  if (item) {
    const box = item.getBoundingClientRect();
    beam.classList.toggle("still", !lit); // погасший не едет, а загорается на месте
    beam.style.setProperty("--x", `${box.left + box.width / 2}px`);
    beam.style.setProperty("--w", (box.width * 0.7 + 110) / 300);
  }
  lit = item;
  if (item) { item.classList.add("lit"); wave(item); }
  beam.classList.toggle("on", Boolean(item));
}
function touch(item) {
  clearTimeout(darkTimer);
  shine(item);
}

function showSign(item, delay) {
  clearTimeout(hintTimer);
  if (item === hinted || !stage || innerWidth <= 600 || flying || item.hash === "#" + room) return;
  // Чуть ждём: вдруг мышка просто пролетает мимо
  hintTimer = setTimeout(() => {
    hinted = item;
    life.stop();
    speech.hush();
    stage.sign(items.indexOf(item), item.getBoundingClientRect().bottom, who.getBoundingClientRect());
  }, delay);
}
function hideSign(delay = 0) {
  clearTimeout(hintTimer);
  if (!hinted) return;
  const hide = () => {
    hinted = null;
    life.stop();
    stage.sign(null);
    speech.hush();
  };
  if (delay) hintTimer = setTimeout(hide, delay);
  else hide(); // сразу, иначе сотрёт реплику, сказанную следом
}
// Гасим с запасом, чтобы между соседними пунктами свет переезжал, а не мигал
function darken() {
  clearTimeout(darkTimer);
  darkTimer = setTimeout(() => shine(null), 160);
}
for (const item of items) {
  item.addEventListener("click", (event) => {
    event.preventDefault();
    open(item.hash.slice(1));
  });
  item.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") { touch(item); showSign(item, 70); } });
  // Запас времени, чтобы между соседними пунктами табличка не дёргалась
  item.addEventListener("pointerleave", () => { hideSign(160); darken(); });
  item.addEventListener("focus", () => { if (item.matches(":focus-visible")) { touch(item); showSign(item, 0); } });
  item.addEventListener("blur", () => { hideSign(); darken(); });
}
for (const back of document.querySelectorAll(".back")) {
  back.addEventListener("click", () => open("home"));
  back.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") life.back(true); });
  back.addEventListener("pointerleave", () => life.back(false));
  back.addEventListener("focus", () => { if (back.matches(":focus-visible")) life.back(true); });
  back.addEventListener("blur", () => life.back(false));
}
document.querySelector(".name").addEventListener("click", (event) => {
  if (room === "home" && want === "home") return;
  event.preventDefault();
  open("home");
});

// ---------- Указатели на планете: кнопки лежат ровно поверх досок, последняя на домике ----------
const facts = [...document.querySelectorAll("#facts button")];
const who = $("who");
let told = null, toldTimer;
const answer = (over) => life.fact(over ? who.dataset.say.split("|") : null); // на подпись под именем Шуша тоже отвечает
who.addEventListener("pointerenter", () => answer(true));
who.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") answer(false); });
function coverFacts() {
  if (!stage || rooms.about.hidden) return;
  who.style.cssText = `top:${stage.caption}px;visibility:visible`;
  stage.facts().forEach(({ x, y, w, h }, i) => {
    if (i < facts.length - 1) { x -= 14; w += 28; y -= 5; h += 10; } // с запасом, чтобы не целиться
    facts[i].style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;visibility:visible`;
  });
}
// ---------- Трасса: ссылки лежат на планетках и на стрелках столбика, клик: поехали ----------
const stops = [...document.querySelectorAll("#stops a")], ways = [...document.querySelectorAll(".ways a")];
function coverStops() {
  if (!stage || rooms.experience.hidden) return;
  stage.stops.forEach(({ x, y, w, h }, i) => { stops[i].style.cssText = `left:${x - 10}px;top:${y - 6}px;width:${w + 20}px;height:${h + 12}px;visibility:visible`; });
}
function aim(link) {
  if (link === aimed || !stage || flying) return;
  aimed = link;
  const index = link ? STOPS.indexOf(link.hash.slice(1)) : -1;
  stage.aim(link && index < 0 ? STOPS.length : index); // последняя доска: «Весь опыт»
  life.fact(link ? link.dataset.say.split("|") : null);
}
for (const link of [...stops, ...ways]) {
  link.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") aim(link); });
  link.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") aim(null); });
  link.addEventListener("focus", () => { if (link.matches(":focus-visible")) aim(link); });
  link.addEventListener("blur", () => aim(null));
  link.addEventListener("click", (event) => { event.preventDefault(); open(link.hash.slice(1)); });
}

// ---------- Место работы: высотку, ракету, палатку и ратушу можно потрогать ----------
const things = [...document.querySelectorAll(".thing:not(.bag):not(.pal)")];
const guide = { say: (lines) => { if (stage && !flying) life.fact(lines); }, stage: () => stage, calm: reduced, talk: (line) => life.arrive(line, 0), quiet: () => { if (!flying) { life.leave(); life.start(); speech.hush(); } } };
const stations = { yandex: createYandex(rooms.yandex, guide), startup: createStartup(rooms.startup, guide), freelance: createFreelance(rooms.freelance, guide), city: createCity(rooms.city, guide), stack: createStack(rooms.stack, guide) };
function coverThing() {
  if (!stage || !isStop(room) || rooms[room].hidden) return;
  const slots = stage.ways();
  for (const link of rooms[room].querySelectorAll(".ways a")) {
    const box = slots[link.className];
    link.style.cssText = box ? `left:${box.x - 8}px;top:${box.y - 2}px;width:${box.w + 16}px;height:${box.h + 4}px;visibility:visible` : "";
  }
  const { x, y, w, h } = stage.facts().at(-1);
  things[STOPS.indexOf(room)].style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;visibility:visible`;
  stations[room]?.cover();
}
function glance(thing) {
  clearTimeout(toldTimer);
  if (!stage || flying) return;
  stage.glance(Boolean(thing));
  life.fact(thing ? thing.dataset.say.split("|") : null);
}
for (const thing of things) {
  thing.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") glance(thing); });
  thing.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") glance(null); });
  thing.addEventListener("focus", () => { if (thing.matches(":focus-visible")) glance(thing); });
  thing.addEventListener("blur", () => glance(null));
  thing.addEventListener("click", (event) => {
    if (event.pointerType !== "touch") return;
    glance(thing);
    toldTimer = setTimeout(() => glance(null), 7000); // палец не уходит, гасим сами
  });
}
function tell(index) {
  clearTimeout(toldTimer);
  if (index === told || !stage || flying) return;
  told = index;
  stage.notice(index);
  life.fact(index === null ? null : facts[index].dataset.say.split("|"));
}
facts.forEach((fact, i) => {
  fact.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") tell(i); });
  fact.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") tell(null); });
  fact.addEventListener("focus", () => { if (fact.matches(":focus-visible")) tell(i); });
  fact.addEventListener("blur", () => tell(null));
  fact.addEventListener("click", (event) => {
    if (!stage || flying) return;
    if (STOPS[i]) return open(STOPS[i]);
    tell(i);
    stage.bump(i);
    if (event.pointerType === "touch") toldTimer = setTimeout(() => tell(null), 7000); // палец не уходит, гасим сами
  });
});

// ---------- Табличка Шуши: ткнул, и она улетает в космос ----------
const shoo = $("shoo");
let offered = false; // табличка уже стоит
const ABOUT = "Если мешает табличка, просто тыкни в неё!", OOPS = "Упсс...))))";
const mouth = () => stage.mouth(!hinted); // говорит влево, а пока слева висит табличка меню, вправо
function coverBoard() {
  const { x, y, w, h } = stage.board();
  shoo.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
}
function offer() {
  offered = true;
  coverBoard();
  shoo.hidden = false;
  if (!hinted) setTimeout(() => { if (!hinted && !shoo.hidden && !speech.current) speech.say(ABOUT, stage.mouth(true), 5.5); }, 500);
  life.start();
}
shoo.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") life.board(true); });
shoo.addEventListener("pointerleave", () => life.board(false));
shoo.addEventListener("focus", () => { if (shoo.matches(":focus-visible")) life.board(true); });
shoo.addEventListener("blur", () => life.board(false));
shoo.addEventListener("click", () => {
  shoo.hidden = true;
  life.drop();
  if (!hinted) speech.hush();
  stage.shoo();
  setTimeout(() => { if (!hinted && !flying) speech.say(OOPS, stage.mouth(true), 2.6); }, 450); // как раз отрывается от снега
});

// Подпись про Шушу: навёлся или ткнул пальцем, и он радуется
$("note").addEventListener("pointerenter", (event) => life.note(true, event.pointerType === "mouse" ? 0.2 : 0));
$("note").addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") life.note(false); });

// ---------- Запуск: пока готовится сцена, крутится маленькая чёрная дыра ----------
const steps = ["Бужу Шушу…", flags.newYear ? "Наряжаю ёлку…" : "Собираю вещи…", "Раскручиваю чёрную дыру…"];
const load = $("load"), board = $("board");
await Promise.all([
  document.fonts.load('700 100px "Onest Variable"', "anokhinvadim Шуша"),
  document.fonts.load('500 20px "Unbounded"', "Кто я"),
]).catch(() => {});
try {
  const { createStage } = await import("./stage.js");
  stage = await createStage({
    canvas: $("stage"), flags, reduced,
    name: title.textContent,
    title: titleLayout,
    signs: items.map((item) => item.dataset.sign),
    about: { title: board.firstChild.textContent.trim(), text: board.querySelector("span").textContent },
    facts: facts.slice(0, -1).map((fact) => fact.textContent),
    onStep: (n) => { load.querySelector("p").textContent = steps[n]; },
    onSwallowed: openHome,
    onPlaced: offer,
    onSign: (index) => { if (hinted) life.sign([items[index].dataset.say, ...items[index].dataset.more.split("|")]); },
    onPoke: () => { if (!document.body.classList.contains("playing")) life.poke(); },
    onStroke: life.stroke,
    onFlip: life.flip,
    onFly: (what) => { if (what === "off") speech.hush(); else speech.say("О, вот она где!", stage.mouth(true), 0.8); },
    onArrived: landed,
    onBlock: stations.stack.block,
  });
  if (import.meta.env.DEV) window.__stage = stage; // для проверок, в сборку не попадает
} catch (error) {
  // Нет WebGL: сайт остаётся рабочим, просто без сцены
  console.warn(error);
}
if (stage) {
  // Пока висит заставка, один раз рисуем рассказы остановок, иначе браузер делает это на посадке и кадр замирает
  document.body.classList.add("ready", "warm");
  for (const id of [...STOPS, "stack"]) rooms[id].hidden = false;
  for (let n = 0; n < 4; n++) await new Promise(requestAnimationFrame);
  for (const id of [...STOPS, "stack"]) rooms[id].hidden = true;
  document.body.classList.remove("warm");
}
document.body.classList.remove("wait");
$("intro").inert = false;
if (location.hash.slice(1) in rooms) openHome();
load.classList.add("done");
setTimeout(() => load.remove(), 700);
waitForGuest(IDLE + 2);
