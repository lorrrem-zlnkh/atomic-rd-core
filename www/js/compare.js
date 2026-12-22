/* ======================= Сравнение «До / После» и карточки выбора ======================= */
// Спека HomeBuild (docs/spec-ard.md п. 12, 22.12.2026): ремонт по фото комнаты и выбор модели ИИ.
//
// .ard-compare — две картинки одна над другой и шторка. Ползунок — настоящий <input type="range"> поверх
// (мышь, палец, клавиатура: стрелки, Home/End, PageUp/PageDown), его значение пишется в --ard-compare-pos.
//   <div class="ard-compare">
//     <img class="ard-compare__before" src="…" alt="До ремонта"><img class="ard-compare__after" src="…" alt="После ремонта">
//     <span class="ard-compare__tag">До</span><span class="ard-compare__tag ard-compare__tag--after">После</span>
//     <span class="ard-compare__line" aria-hidden="true"></span>
//     <input class="ard-compare__range" type="range" min="0" max="100" value="50" aria-label="Сравнить до и после">
//   </div>
//
// .ard-choice-cards[role=radiogroup] > button.ard-choice-card[role=radio] — одиночный выбор карточкой: щелчок,
// стрелки и Home/End по кругу (выключенные пропускаются), фокус на выбранной. Событие change на группе (detail.value).
let ardCompare;
export function startCompare(root = document) {
  if (ardCompare) return ardCompare;
  const set = (input) => { const box = input.closest(".ard-compare"); if (box) box.style.setProperty("--ard-compare-pos", `${input.value}%`); };
  const onInput = (e) => { const i = e.target.closest?.(".ard-compare__range"); if (i) set(i); };
  const cards = (group) => [...group.querySelectorAll(".ard-choice-card[role='radio']")];
  const pick = (card, focus) => {
    const group = card.closest(".ard-choice-cards"); if (!group || card.disabled || card.getAttribute("aria-disabled") === "true") return;
    for (const c of cards(group)) { const on = c === card; c.setAttribute("aria-checked", String(on)); c.tabIndex = on ? 0 : -1; }
    if (focus) card.focus();
    group.dispatchEvent(new CustomEvent("change", { bubbles: true, detail: { value: card.dataset.value ?? card.value ?? "" } }));
  };
  const onClick = (e) => { const c = e.target.closest?.(".ard-choice-cards .ard-choice-card[role='radio']"); if (c) pick(c, false); };
  const onKey = (e) => {
    const c = e.target.closest?.(".ard-choice-cards .ard-choice-card[role='radio']"); if (!c) return;
    const all = cards(c.closest(".ard-choice-cards")).filter((x) => !x.disabled && x.getAttribute("aria-disabled") !== "true");
    const i = all.indexOf(c), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    let next = null;
    if (step) next = all[(i + step + all.length) % all.length];
    else if (e.key === "Home") next = all[0];
    else if (e.key === "End") next = all[all.length - 1];
    else if (e.key === " " || e.key === "Enter") { e.preventDefault(); pick(c, false); return; }
    if (next) { e.preventDefault(); pick(next, true); }
  };
  // Начальное состояние: позиция шторки из value, в группе фокусируема только выбранная (или первая доступная)
  const prime = (r = root) => {
    r.querySelectorAll?.(".ard-compare__range").forEach(set);
    r.querySelectorAll?.(".ard-choice-cards").forEach((g) => {
      const all = cards(g), on = all.find((c) => c.getAttribute("aria-checked") === "true") || all.find((c) => !c.disabled);
      all.forEach((c) => { c.tabIndex = c === on ? 0 : -1; });
    });
  };
  prime();
  // Разметка, пришедшая позже (продукт дорисовал экран), донастраивается при первом фокусе или касании
  const onFocus = (e) => { const g = e.target.closest?.(".ard-choice-cards, .ard-compare"); if (g && !g.hasAttribute("data-ard-primed")) { g.setAttribute("data-ard-primed", ""); prime(g.parentElement || g); } };
  root.addEventListener("input", onInput); root.addEventListener("click", onClick); root.addEventListener("keydown", onKey);
  root.addEventListener("focusin", onFocus); root.addEventListener("pointerdown", onFocus, true);
  return ardCompare = { refresh: prime, destroy() { root.removeEventListener("input", onInput); root.removeEventListener("click", onClick); root.removeEventListener("keydown", onKey); root.removeEventListener("focusin", onFocus); root.removeEventListener("pointerdown", onFocus, true); ardCompare = undefined; } };
}
