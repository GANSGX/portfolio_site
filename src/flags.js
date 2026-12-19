// Фьюче-флаги. Поменяй значение здесь или проверь без правки кода: ?newYear=off / ?newYear=on
export const flags = {
  newYear: true, // колпак на Шуше, ёлка, подарки и снег
};

const params = new URLSearchParams(location.search);
for (const name of Object.keys(flags)) {
  const value = params.get(name);
  if (value === "on" || value === "off") flags[name] = value === "on";
}
