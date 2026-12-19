// Игра «Крайний случай»: пять ситуаций, три сердечка и минимум времени. Решил верно, в ракете больше топлива
// Случаи выдуманные. Первый ответ всегда верный, на экране они перемешаны
const CASES = [
  ["Учитель в Калининграде, ученик в Алматы. Урок в 18:00. Что покажем?", ["Каждому его местное время", "18:00, дальше сами разберутся", "Время сервера, он главный"], "Иначе кто-то придёт на три часа раньше."],
  ["Осталось одно место. Двое нажали «Записаться» в одну и ту же секунду.", ["Одному место, другому честный ответ и время рядом", "Пустить обоих, подвинутся", "Отказать обоим, чтобы не обидно"], "Место одно, зато второй сразу видит, куда ещё можно."],
  ["Последний вопрос теста, и у ученика пропал интернет.", ["Сохранить ответы и продолжить потом", "Начать сначала, закрепит материал", "Засчитать двойку, надо было готовиться"], "Интернет моргнул, а человек-то старался."],
  ["Родитель нажал «Оплатить» два раза подряд. Кнопка подвисла.", ["Списать один раз", "Списать дважды, сам нажал", "Списать дважды и подарить второй урок"], "Сколько ни жми, покупка одна."],
  ["У мамы трое детей, и все занимаются в сервисе.", ["Один кабинет, дети переключаются", "Три аккаунта, три пароля", "Общий прогресс на всех троих"], "Три пароля мама забудет за выходные."],
  ["Учитель заболел за час до урока.", ["Предупредить и предложить перенос или возврат", "Записать ученику прогул", "Ничего, сам догадается"], "Ученик ждёт урок. Молчать точно нельзя."],
  ["Ученицу зовут Мария-Антуанетта Абдурахманбекова. Имя не влезло в карточку.", ["Перенести на вторую строку", "Обрезать до «Мария-Ант»", "Попросить сменить имя"], "Подстраивается вёрстка, а не Мария-Антуанетта."],
  ["Ученик промотал видео, но все задачи решил верно. Тема пройдена?", ["Да, задачи же решены", "Нет, пусть досмотрит до титров", "Да, но с выговором"], "Он пришёл понять тему. Он её понял."],
];
const ROUND = 5, LIVES = 3, LENGTH = 25;
const shuffle = (list) => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };
const HEART = '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21C5 15.500 1 11.500 1 7a5.800 5.800 0 0 1 11-2.600A5.800 5.800 0 0 1 23 7c0 4.500-4 8.500-11 14Z"/></svg>';

export function createQuiz(room, { stage, talk, quiet, calm, settled }) {
  const game = room.querySelector(".game"), $ = (name) => game.querySelector(name), begin = room.querySelector(".begin");
  const ask = $(".case"), answers = $(".answers"), why = $(".why"), next = $(".next-case"), bar = $(".bar i"), hearts = $(".hearts"), count = $(".count"), play = $(".play"), end = $(".end");
  let on = false, deck = [], turn = 0, lives = LIVES, right = 0, left = 0, waiting = false, raf = 0, was = 0, hush;

  function say(line) {
    talk(line);
    clearTimeout(hush);
    hush = setTimeout(quiet, 2600);
  }
  function drawHearts() {
    hearts.innerHTML = HEART.repeat(LIVES);
    hearts.setAttribute("aria-label", `Сердечек: ${lives}`);
    [...hearts.children].forEach((heart, i) => heart.classList.toggle("lost", i >= lives));
  }
  function show() {
    const [text, options] = deck[turn];
    count.textContent = `Случай ${turn + 1} из ${ROUND}`;
    ask.textContent = text;
    why.textContent = "";
    next.hidden = true;
    answers.replaceChildren(...shuffle(options).map((option) => {
      const item = document.createElement("li"), button = document.createElement("button");
      button.type = "button";
      button.textContent = option;
      button.addEventListener("click", () => settle(button));
      item.append(button);
      return item;
    }));
    left = LENGTH;
    waiting = true;
    was = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
    ask.focus({ preventScroll: true });
    play.scrollTop = 0;
  }
  function tick(now) {
    if (!on || !waiting) return;
    left -= Math.min(0.1, (now - was) / 1000); // ушёл на другую вкладку, время стоит
    was = now;
    bar.style.transform = `scaleX(${Math.max(0, left / LENGTH)})`;
    if (left <= 0) return settle(null);
    raf = requestAnimationFrame(tick);
  }
  // button: что выбрал гость, null: не успел
  function settle(button) {
    if (!waiting) return;
    waiting = false;
    const [, [truth], reason] = deck[turn], good = button?.textContent === truth;
    for (const option of answers.querySelectorAll("button")) {
      option.disabled = true;
      if (option.textContent === truth) option.classList.add("good");
      else if (option === button) option.classList.add("bad");
    }
    if (good) right++; else { lives--; drawHearts(); }
    why.textContent = (button ? "" : "Время вышло. ") + reason;
    stage()?.cheer(good ? "good" : "bad");
    say(good ? ["Ракета заурчала!", "Ещё топлива!", "Вот это голова!"][turn % 3] : lives ? (button ? "Спаффи загрустил…" : "Проспали!") : "Ой. Глохнем!");
    next.textContent = !lives || turn === ROUND - 1 ? "Что там с ракетой?" : "Дальше";
    next.hidden = false;
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: "nearest" });
  }
  function go() {
    if (!lives || ++turn >= ROUND) return finish();
    show();
  }
  function open() {
    if (!stage() || on) return;
    on = true;
    deck = shuffle(CASES).slice(0, ROUND);
    turn = right = 0;
    lives = LIVES;
    drawHearts();
    game.hidden = play.hidden = false;
    end.hidden = true;
    document.body.classList.add("playing");
    stage().quiz(true);
    show();
    say("Думай быстро, это стартап!");
  }
  function finish() {
    on = false;
    const up = lives > 0;
    $(".result").textContent = up ? "Взлетели!" : "Не взлетели";
    $(".score").textContent = up ? (right === ROUND ? `${right} из ${ROUND}. Ни один случай не проскочил` : `${right} из ${ROUND}. Остальное чиним на лету`) : "Сердечки кончились. Чиним и пробуем ещё раз";
    play.hidden = true;
    end.hidden = false;
    $(".again").focus({ preventScroll: true });
    if (up && !calm.matches) stage()?.cheer("launch");
    say(up ? "Полетела! Полетела-а-а!" : "Ничего, у всех бывает");
  }
  function close() {
    on = waiting = false;
    cancelAnimationFrame(raf);
    if (game.hidden) return;
    clearTimeout(hush);
    game.hidden = true;
    document.body.classList.remove("playing");
    stage()?.quiz(false);
    quiet();
    setTimeout(() => { if (!on && !room.hidden) settled(); }, 900);
    begin.focus({ preventScroll: true });
  }
  game.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
  begin.addEventListener("click", open);
  next.addEventListener("click", go);
  $(".again").addEventListener("click", open);
  for (const button of game.querySelectorAll(".stop-game, .enough")) button.addEventListener("click", close);
  return { open, close };
}
