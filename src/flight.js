// Полёт букв в дыру: одна гладкая спираль без изломов, все закручиваются в одну сторону

function letters(words) {
  return words.flatMap((word) => [...word.textContent].map((char, i) => {
    if (!i) word.replaceChildren();
    const span = document.createElement("span");
    span.textContent = char;
    word.append(span);
    return span;
  }));
}

function path(dx, dy, turn) {
  const radius = Math.hypot(dx, dy), start = Math.atan2(-dy, -dx);
  const frames = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const fall = t ** 2.6; // сначала еле трогается, у самой дыры срывается
    const r = radius * (1 - fall), swing = -turn * fall, size = (1 - fall) ** 0.7;
    const x = dx + Math.cos(start + swing) * r, y = dy + Math.sin(start + swing) * r;
    frames.push({ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(swing * 0.8).toFixed(3)}rad) scale(${size.toFixed(3)})` });
  }
  return frames;
}

export function flyAway(words, button, [hx, hy], byWord) {
  // Анимации появления больше не нужны, а для замеров текст должен стоять на месте
  words.forEach((word) => { word.style.animation = "none"; });
  button.style.animation = "none";
  const parts = byWord ? words : letters(words);
  const all = [...parts, button].map((element) => {
    const box = element.getBoundingClientRect();
    return { element, dx: hx - box.x - box.width / 2, dy: hy - box.y - box.height / 2 };
  });
  // Спираль идёт вправо и вверх, поэтому первым срывается правый верхний край,
  // а остальные тянутся за ним, как нитка: соседи не налезают друг на друга
  const order = all.map((p) => p.dx - p.dy * 0.9);
  const first = Math.min(...order), span = Math.max(1, Math.max(...order) - first);
  const turn = innerWidth < innerHeight ? 0.6 : 1.5; // на телефоне иначе вылетят за край
  all.forEach(({ element, dx, dy }, i) => {
    element.animate(path(dx, dy, turn), { duration: 1150, delay: 60 + ((order[i] - first) / span) * 700, easing: "linear", fill: "both" });
  });
}
