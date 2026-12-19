// Характер Шуши: что он говорит и делает в ответ на гостя. Все фразы и секунды лежат здесь,
// только фразы к пунктам меню в index.html (data-say и data-more)
const BOARD = {
  first: "Ну же… смелее!",
  flit: "Туда-сюда, туда-сюда… решайся!", // навёлся и ушёл три раза подряд
  then: [[3, "Она не кусается. Я проверял"], [7, "Я её, между прочим, сам тащил…"]],
  turn: [12, "Всё, я отвернулся. Давай!"],
};
const IDLE = { hello: [15, "Ты тут? Я если что тут"], stars: [35, "Красиво у нас, да?"], sleep: [60, "Я пока посплю… разбуди, если что"] };
const SNORE = "Хр-р-р…", AWAKE = "А! Что? Я не спал!";
const POKE = { 1: "Ой, щекотно!", 2: "Эй, шерсть помнёшь!" }, HURT = "Всё, я обиделся", PEACE = "Ладно, мир";
const PET = "Гладь-гладь, не останавливайся…";
const STAND = "Я вообще-то на них стою!", BACK = "О, вернулся! Я скучал", FLOWN = "Интересно, долетела уже?..";
const NOTE = "О, а это про меня! Наконец-то рассказали";
const RETURN = "Погнали обратно!";
const MENU = [4, 9]; // когда звучат вторая и третья фразы к пункту меню

// stage: сцена, signed: висит ли сейчас табличка пункта меню (тогда Шуша занят ею)
export function createLife({ stage, speech, signed }) {
  const now = () => performance.now() / 1000;
  const said = new Set(); // что уже звучало и больше не повторится
  let on = false, last = 0, spoke = -99, woke = -99, hidden = 0;
  let mood = null, scene = null, timers = [], telling = [];
  let held = false, enters = [], pokes = 0, poked = -99, flips = [], flown = 0, petTimer, petSaid = -99, noteTimer, noteSaid = -99;

  function say(line, seconds) {
    if (signed()) return;
    speech.say(line, stage().mouth(true), seconds);
    spoke = now();
  }
  function feel(next) {
    if (mood === next) return;
    mood = next;
    stage()?.mood(next);
  }
  // Сценка одна: новая отменяет прежнюю
  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
    scene = null;
    feel(null);
  }
  function play(name, steps) {
    stop();
    scene = name;
    steps.forEach(([at, act], i) => timers.push(setTimeout(() => { if (i === steps.length - 1) scene = null; act(); }, at * 1000)));
  }

  // ---------- Гость ничего не делает ----------
  const fresh = (key, idle) => idle > IDLE[key][0] && !said.has(key) && said.add(key);
  setInterval(() => {
    if (!on || document.hidden || mood || scene || held || signed() || speech.current) return;
    const idle = now() - last;
    if (fresh("sleep", idle)) {
      play("idle", [
        [0, () => say(IDLE.sleep[1], 3.6)],
        [3.4, () => feel("sleep")],
        [4.6, () => say(SNORE)],
      ]);
    } else if (fresh("stars", idle)) {
      play("idle", [[0, () => { feel("stars"); say(IDLE.stars[1], 3.6); }], [4.6, () => feel(null)]]);
    } else if (fresh("hello", idle)) {
      say(IDLE.hello[1], 3.6);
    } else if (flown && now() - flown > 20 && idle > 3 && now() - spoke > 8) {
      flown = 0;
      say(FLOWN, 3.4);
    }
  }, 500);
  function active() {
    last = now();
    if (mood === "sleep") {
      stop();
      woke = now();
      stage().startle();
      say(AWAKE, 2.8);
    } else if (scene === "idle") stop();
  }
  let seen = [0, 0];
  addEventListener("pointermove", ({ clientX: x, clientY: y }) => {
    if (Math.hypot(x - seen[0], y - seen[1]) < 4) return; // дрожание мыши не считается
    seen = [x, y];
    active();
  }, { passive: true });
  for (const type of ["pointerdown", "keydown", "wheel"]) addEventListener(type, active, { passive: true, capture: true });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { hidden = now(); return; }
    last = now();
    if (!on || now() - hidden < 5 || said.has(BACK)) return;
    setTimeout(() => {
      if (mood || scene || held || signed() || document.hidden) return;
      said.add(BACK);
      say(BACK, 3);
    }, 600);
  });

  // ---------- Гость трогает самого Шушу ----------
  function pet() {
    clearTimeout(petTimer);
    petTimer = setTimeout(() => {
      if (signed() || mood || scene || speech.current) return pet(); // договорит, тогда и замурчит
      feel("purr");
      if (now() - petSaid > 20) { petSaid = now(); say(PET, 4); }
    }, 2500);
  }

  return {
    start() { on = true; last = now(); },
    stop,
    // Улетаем: молчит и не отвлекается, пока не долетит
    leave() { on = false; held = false; clearTimeout(petTimer); clearTimeout(noteTimer); stop(); },
    // after: что добавит, если его не перебили: [через сколько, что сделать]
    arrive(line, delay, after = []) {
      on = true;
      last = now();
      play("arrive", [[delay, () => say(line, 3)], ...after.map(([at, line, act]) => [delay + at, () => { act(); say(line, 3.6); }])]);
    },
    // Гость навёлся на табличку планеты. lines: фразы по нарастающей, null: ушёл
    fact(lines) {
      if (!lines) { if (telling.includes(speech.current)) { stop(); speech.hush(); } telling = []; return; }
      if (!on || signed()) return;
      telling = lines;
      play("fact", lines.map((line, i) => [i * 3.6, () => say(line)]));
    },
    // Мышка на кнопке «На главную»
    back(over) {
      if (!over) { if (speech.current === RETURN) speech.hush(); return; }
      if (!on || speech.current === RETURN) return;
      stop();
      say(RETURN);
    },
    // Табличка пункта меню повисла, lines: фразы по нарастающей
    sign(lines) {
      const speak = (line) => speech.say(line, stage().mouth());
      stop();
      speak(lines[0]);
      play("menu", lines.slice(1).map((line, i) => [MENU[i], () => speak(line)]));
    },
    // Мышка на табличке Шуши
    board(over) {
      if (held === over) return;
      held = over;
      if (!over) {
        if (scene === "board" || mood === "sulk") stop();
        if ([BOARD.first, BOARD.flit, BOARD.turn[1], ...BOARD.then.map((s) => s[1])].includes(speech.current)) speech.hush();
        return;
      }
      if (signed()) return;
      enters = [...enters.filter((at) => now() - at < 7), now()];
      const flit = enters.length > 2;
      if (flit) enters = [];
      play("board", [
        [0, () => say(flit ? BOARD.flit : BOARD.first)],
        ...BOARD.then.map(([at, line]) => [at, () => say(line)]),
        [BOARD.turn[0], () => { if (!signed()) feel("sulk"); say(BOARD.turn[1]); }],
      ]);
    },
    // Табличку сбросили
    drop() { this.board(false); stop(); flown = now(); },
    poke() {
      if (!on || signed() || mood === "sulk" || now() - woke < 0.6) return;
      pokes = now() - poked < 2.5 ? pokes + 1 : 1;
      poked = now();
      stop();
      if (held === "pet") pet();
      if (pokes >= 5) {
        pokes = 0;
        play("hurt", [
          [0, () => { feel("sulk"); say(HURT, 2.6); }],
          [3.4, () => { feel(null); say(PEACE, 2.2); }],
        ]);
      } else if (POKE[pokes]) say(POKE[pokes], 2.2);
    },
    stroke(over) {
      if (over === (held === "pet") || held === true) return;
      held = over ? "pet" : false;
      if (over) return pet();
      clearTimeout(petTimer);
      if (mood === "purr") feel(null);
      if (speech.current === PET) speech.hush();
    },
    // Гость читает подпись про Шушу
    note(over, delay = 0.2) {
      clearTimeout(noteTimer);
      if (!over) return;
      noteTimer = setTimeout(() => {
        if (!on || signed() || mood === "sulk" || now() - woke < 1 || now() - noteSaid < 6) return;
        noteSaid = now();
        stop();
        say(NOTE, 3.6);
      }, delay * 1000);
    },
    // Гость крутит буквы имени
    flip() {
      flips = [...flips.filter((at) => now() - at < 6), now()];
      if (!on || flips.length < 3 || mood || scene || signed() || now() - spoke < 4) return;
      flips = [];
      say(STAND, 2.8);
    },
  };
}
