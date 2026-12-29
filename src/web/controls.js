// Physical KeyboardEvent.code → Win32 virtual key and set-1 scan. Order and
// command pairs match Classic bindings.rs and the Russian CTRL_R.SET.
// [label, vk, scan, modern, original]. Mouse actions use WM_*BUTTONDOWN.
const commands = [
  ["Поднять нос", 38, 72, "ArrowUp", "ArrowUp"],
  ["Опустить нос", 40, 80, "ArrowDown", "ArrowDown"],
  ["Влево", 37, 75, "KeyA", "ArrowLeft"],
  ["Вправо", 39, 77, "KeyD", "ArrowRight"],
  ["Крен влево", 103, 71, "KeyQ", "Numpad7"],
  ["Крен вправо", 105, 73, "KeyE", "Numpad9"],
  ["Ускорение", 107, 78, "KeyW", "NumpadAdd"],
  ["Торможение", 109, 74, "KeyS", "NumpadSubtract"],
  ["Форсаж", 106, 55, "ShiftLeft", "NumpadMultiply"],
  ["Тип ракет", 87, 17, "KeyR", "KeyW"],
  ["Огонь", 32, 57, "Space", "Space"],
  ["Следующая цель", 90, 44, "KeyZ", "KeyZ"],
  ["Захват цели", 17, 29, "KeyT", "ControlLeft"],
  ["Запуск ракеты", 13, 28, "Enter", "Enter"],
  ["Сброс мины", 16, 54, "KeyM", "ShiftRight"],
  ["Запуск дрона", 96, 82, "KeyX", "Numpad0"],
  ["Отзыв дрона", 110, 83, "KeyC", "NumpadDecimal"],
  ["Автопилот", 65, 30, "KeyF", "KeyA"],
  ["Задний вид", 8, 14, "KeyV", "Backspace"],
  ["Смена дисплея", 9, 15, "Tab", "Tab"],
  ["Связь", 112, 59, "F1", "F1"],
  ["Инвентарь", 113, 60, "F2", "F2"],
  ["Навигация", 114, 61, "F3", "F3"],
  ["Планеты", 115, 62, "F4", "F4"],
  ["Повреждения", 116, 63, "F5", "F5"],
  ["Цель", 117, 64, "F6", "F6"],
  ["Меню дисплея", 118, 65, "F7", "F7"],
  ["Стыковка", 111, 309, "Slash", "NumpadDivide"],
  ["Двигатель", 69, 18, "Digit1", "KeyE"],
  ["Двигатель и радар", 80, 25, "Digit2", "KeyP"],
  ["Радар", 82, 19, "Digit3", "KeyR"],
  ["Радар и пушка", 72, 35, "Digit4", "KeyH"],
  ["Пушка", 71, 34, "Digit5", "KeyG"],
  ["Пушка и защита", 66, 48, "Digit6", "KeyB"],
  ["Защита", 83, 31, "Digit7", "KeyS"],
  ["Защита и двигатель", 70, 33, "Digit8", "KeyF"],
  ["Баланс энергии", 68, 32, "Digit9", "KeyD"],
  ["Вперёд", 38, 328, "KeyW", "ArrowUp"],
  ["Назад", 40, 336, "KeyS", "ArrowDown"],
  ["Шаг вправо", 39, 333, "KeyD", "ArrowRight"],
  ["Шаг влево", 37, 331, "KeyA", "ArrowLeft"],
  ["Лечь / встать", 17, 285, "KeyC", "ControlRight"],
  ["Карабкаться", 96, 82, "Space", "Insert"],
  ["Поворот вправо", 102, 77, "KeyE", "Numpad6"],
  ["Поворот влево", 100, 75, "KeyQ", "Numpad4"],
  ["Взгляд вверх", 103, 71, "ArrowUp", "Numpad7"],
  ["Взгляд вниз", 97, 79, "ArrowDown", "Numpad1"],
  ["Пулемёт", 49, 2, "Digit1", "Digit1"],
  ["Пушка", 50, 3, "Digit2", "Digit2"],
  ["Ракетная установка", 51, 4, "Digit3", "Digit3"],
  ["Лазер • ЛКМ", 1, 513, "KeyZ", null],
  ["Оружие • ПКМ", 2, 516, "KeyX", null],
  ["Прицел", 52, 5, "Digit4", "Digit4"],
  ["Разрешение ниже", 109, 74, "Minus", "NumpadSubtract"],
  ["Разрешение выше", 107, 78, "Equal", "NumpadAdd"],
  ["Фокус камеры", 16, 54, "ShiftLeft", "ShiftRight"],
];

const SUIT = 37;
const PAGES = [0, 20, SUIT, commands.length];
const STORE = "parkan.controls.v1";
const keyNames = {
  ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
  NumpadAdd: "Num +", NumpadSubtract: "Num −", NumpadDivide: "Num /",
  NumpadMultiply: "Num *", NumpadDecimal: "Num .", NumpadEnter: "Num Enter",
  ControlLeft: "Лев. Ctrl", ControlRight: "Прав. Ctrl", ShiftLeft: "Лев. Shift",
  ShiftRight: "Прав. Shift",
  Space: "Пробел", Backspace: "Backspace", Tab: "Tab", Enter: "Enter",
  PageUp: "Page Up", PageDown: "Page Down", Home: "Home", End: "End",
  Insert: "Insert", Delete: "Delete", Comma: ",", Period: ".", Slash: "/",
  Backslash: "\\", BracketLeft: "[", BracketRight: "]", Minus: "−",
  Equal: "=", Semicolon: ";", Quote: "'",
};
for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") keyNames["Key" + letter] = letter;
for (let i = 0; i <= 9; i++) {
  keyNames["Digit" + i] = String(i);
  keyNames["Numpad" + i] = "Num " + i;
  if (i >= 1 && i <= 7) keyNames["F" + i] = "F" + i;
}
const allowed = new Set(Object.keys(keyNames));
const common = {
  Equal: 78, NumpadAdd: 78, Minus: 74, NumpadSubtract: 74,
  Numpad0: 82, Insert: 82, Backslash: 82, Comma: 71, Home: 71, Numpad7: 71,
};
const flightAliases = {
  ...common, ControlLeft: 29, ControlRight: 29, NumpadDivide: 309, Slash: 309,
  NumpadEnter: 28, NumpadDecimal: 83, Delete: 83, BracketRight: 54,
  BracketLeft: 55, NumpadMultiply: 55, PageUp: 73, Period: 73, Numpad9: 73,
  ArrowLeft: 75, Numpad4: 75, ArrowRight: 77, Numpad6: 77, Numpad8: 72, Numpad2: 80,
};
const suitAliases = {
  ...common, ControlLeft: 285, ControlRight: 285, Numpad1: 79, End: 79, Period: 79,
  KeyQ: 75, Numpad4: 75, KeyE: 77, Numpad6: 77, ArrowLeft: 331, ArrowRight: 333,
  ShiftLeft: 54, ShiftRight: 54,
};
const defaults = profile => commands.map(command => command[3 + profile]);
const range = walker => walker ? [SUIT, commands.length] : [0, SUIT];

function validMap(map) {
  if (!Array.isArray(map) || map.length !== commands.length) return false;
  // Flight and power systems share one keyboard. The suit has its own.
  const used = new Set();
  for (let i = 0; i < commands.length; i++) {
    if (i === SUIT) used.clear();
    if (map[i] === null && commands[i][4] === null) continue;
    if (!allowed.has(map[i]) || used.has(map[i])) return false;
    used.add(map[i]);
  }
  return true;
}

// Alt could be assigned in earlier versions, but the page ignores its events.
// Give such a command a free key and keep the rest of the profile.
function withoutAlt(map, profile) {
  map.forEach((code, i) => {
    if (!/^Alt/.test(code)) return;
    const used = map.slice(...range(i >= SUIT));
    map[i] = [commands[i][3 + profile], ...allowed].find(key => !used.includes(key));
  });
}

function load() {
  try {
    const cfg = JSON.parse(localStorage.getItem(STORE));
    cfg?.maps?.forEach?.(withoutAlt);
    if ((cfg?.profile === 0 || cfg?.profile === 1) && Array.isArray(cfg.maps)
        && cfg.maps.length === 2 && cfg.maps.every(validMap)) return cfg;
  } catch { /* Storage can be unavailable in a private tab. */ }
  return {profile: 0, maps: [defaults(0), defaults(1)]};
}

function node(parent, tag, className, text = "") {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  parent.append(el);
  return el;
}

function button(parent, action, label, n) {
  const el = node(parent, "button", action, label);
  el.type = "button";
  el.dataset.action = action;
  if (n !== undefined) el.dataset.index = String(n);
  return el;
}

export class Controls {
  constructor(panelElement, onClose = () => {}) {
    const p = this.panel = panelElement;
    this.onClose = onClose;
    this.saved = load();
    p.hidden = true;
    p.tabIndex = -1;
    p.setAttribute("role", "dialog");
    p.setAttribute("aria-modal", "true");
    p.setAttribute("aria-label", "Управление");
    p.replaceChildren();
    for (const top of [6, 54, 102, 368, 414, 467]) {
      node(p, "i", "control-rail").style.top = top + "px";
    }
    node(p, "strong", "heading", "УПРАВЛЕНИЕ");
    node(p, "span", "profile-hint", "P   Профиль");
    const profiles = node(p, "div", "profiles");
    this.profiles = ["WASD", "Оригинал"].map((s, i) => button(profiles, "profile", s, i));
    const tabs = node(p, "div", "tabs");
    this.tabs = ["ПОЛЁТ", "СИСТЕМЫ", "СКАФАНДР"].map((s, i) => button(tabs, "tab", s, i));
    const table = node(p, "div", "assignments");
    this.rows = Array.from({length: 20}, (_, i) => {
      const el = button(table, "binding", "", i);
      const label = node(el, "span", "label");
      const key = node(el, "kbd", "key");
      return {el, label, key};
    });
    this.note = node(p, "div", "note");
    this.hint = node(p, "div", "hint");
    this.hint.setAttribute("role", "status");
    const bar = node(p, "div", "actions");
    this.cancel = button(bar, "cancel", "Esc    Отмена");
    this.reset = button(bar, "reset", "R    Сброс профиля");
    this.apply = button(bar, "apply", "");
    this.apply.setAttribute("aria-pressed", "true");

    // Focus and event boundaries stay on the panel. The game regains
    // ownership immediately on close. No document/window listeners.
    for (const type of ["keydown", "keyup", "keypress", "click", "contextmenu",
      "pointerdown", "pointerup", "mousedown", "mouseup"]) {
      p.addEventListener(type, event => {
        if (p.hidden) return;
        event.stopPropagation();
        if (type === "keydown") {
          event.preventDefault();
          if (!event.repeat) this.key(event.code);
        } else if (type === "click") {
          const target = event.target.closest("button");
          if (target && p.contains(target)) this.click(target.dataset);
          if (!p.hidden) p.focus({preventScroll: true});
        } else if (type === "contextmenu") {
          event.preventDefault();
        }
      });
    }
  }

  lookup(code, walker = false) {
    if (code === "Escape") return [27, 1];
    if (!allowed.has(code)) return null;
    const {maps, profile} = this.saved;
    const map = maps[profile];
    const [begin, end] = range(walker);
    const match = map.indexOf(code, begin);
    if (match >= begin && match < end) return commands[match].slice(1, 3);
    let scan = (walker ? suitAliases : flightAliases)[code];
    if (!walker && !profile && code === "ShiftRight") scan = 55;
    if (scan === undefined) return null;
    for (let i = begin; i < end; i++) {
      if (commands[i][2] === scan && map[i] === commands[i][3 + profile]) {
        return commands[i].slice(1, 3);
      }
    }
    return null;
  }

  show(walker = false) {
    if (this.panel.hidden) this.previousFocus = document.activeElement;
    this.draft = {profile: this.saved.profile, maps: this.saved.maps.map(map => map.slice())};
    this.panel.hidden = false;
    this.tab(walker ? 2 : 0);
    this.panel.focus({preventScroll: true});
  }

  hide() {
    this.draft = null;
    this.waiting = false;
    this.panel.hidden = true;
    this.previousFocus?.focus?.({preventScroll: true});
    this.previousFocus = null;
    this.onClose();
  }

  tab(page) {
    this.page = page;
    this.index = PAGES[page];
    this.waiting = false;
    this.draw();
  }

  click({action, index}) {
    if (action === "cancel") return this.key("Escape");
    if (this.waiting) return;
    if (action === "profile") {
      this.draft.profile = Number(index);
      this.draw();
    }
    if (action === "tab") this.tab(Number(index));
    if (action === "binding") {
      this.index = PAGES[this.page] + Number(index);
      this.waiting = true;
      this.draw();
    }
    if (action === "reset") this.key("KeyR");
    if (action === "apply") this.key("KeyS");
  }

  key(code) {
    if (this.waiting) {
      if (code === "Escape") {
        this.waiting = false;
        return this.draw();
      }
      if (!allowed.has(code)) return this.draw("Клавиша зарезервирована. Выберите другую.");
      const map = this.draft.maps[this.draft.profile];
      const [begin, end] = range(this.index >= SUIT);
      const other = map.indexOf(code, begin);
      let message = "";
      if (other >= begin && other < end && other !== this.index) {
        if (map[this.index] === null) {
          return this.draw(keyNames[code] + " занята. Выберите другую клавишу.");
        }
        map[other] = map[this.index];
        message = "Обмен с командой «" + commands[other][0] + "»";
      }
      map[this.index] = code;
      this.waiting = false;
      return this.draw(message);
    }
    const begin = PAGES[this.page];
    const count = PAGES[this.page + 1] - begin;
    const offset = this.index - begin;
    switch (code) {
      case "Escape": return this.hide();
      case "KeyS": {
        this.saved = this.draft;
        try { localStorage.setItem(STORE, JSON.stringify(this.saved)); }
        catch { /* Keep the session usable when browser storage is blocked. */ }
        return this.hide();
      }
      case "KeyP": this.draft.profile ^= 1; break;
      case "KeyR":
        this.draft.maps[this.draft.profile] = defaults(this.draft.profile);
        return this.draw("Назначения профиля сброшены. Сохраните изменения.");
      case "Tab": return this.tab((this.page + 1) % 3);
      case "ArrowUp": this.index = begin + (offset + count - 1) % count; break;
      case "ArrowDown": this.index = begin + (offset + 1) % count; break;
      case "ArrowLeft":
      case "ArrowRight": this.index = begin + Math.min((offset + 10) % 20, count - 1); break;
      case "Enter":
      case "NumpadEnter": this.waiting = true; break;
      default: return;
    }
    this.draw();
  }

  draw(message = "") {
    const {profile, maps} = this.draft;
    const begin = PAGES[this.page];
    this.profiles.forEach((el, i) => el.setAttribute("aria-pressed", i === profile));
    this.tabs.forEach((el, i) => el.setAttribute("aria-pressed", i === this.page));
    this.rows.forEach(({el, label, key}, i) => {
      const id = begin + i;
      el.hidden = id >= PAGES[this.page + 1];
      if (el.hidden) return;
      const selected = id === this.index;
      const recording = selected && this.waiting;
      el.classList.toggle("chosen", selected);
      el.classList.toggle("recording", recording);
      label.textContent = commands[id][0];
      key.textContent = recording ? "…" : (keyNames[maps[profile][id]] ?? "—");
      el.setAttribute("aria-label", label.textContent + " — " + key.textContent);
    });
    this.note.className = "note page-" + this.page;
    this.note.textContent = ["", "Для верхнего ряда может\nпонадобиться клавиша Fn.\nF8    Переход внутрь корабля",
      "ЛКМ и ПКМ действуют всегда."][this.page];
    this.hint.classList.toggle("attention", !!message || this.waiting);
    this.hint.textContent = message || (this.waiting
      ? "Нажмите клавишу. Занятые клавиши поменяются местами."
      : "Tab    Раздел       Стрелки    Выбор       Enter или щелчок    Изменить");
    this.apply.hidden = this.reset.hidden = this.waiting;
    this.apply.textContent = JSON.stringify(this.saved) === JSON.stringify(this.draft)
      ? "S    Применить" : "S    Сохранить";
  }
}
