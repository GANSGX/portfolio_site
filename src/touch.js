// Навёл мышку или дошёл с клавиатуры: on(true), ушёл: on(false). Касание пальцем сюда не попадает
export function hover(el, on) {
  el.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") on(true); });
  el.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") on(false); });
  el.addEventListener("focus", () => { if (el.matches(":focus-visible")) on(true); });
  el.addEventListener("blur", () => on(false));
}
export const lay = (el, box) => { el.style.cssText = box ? `left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px;visibility:visible` : ""; };
