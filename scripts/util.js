export const MODULE_ID = "rpgzada-mobile";

/** Localize a key under the module namespace (RM.*). */
export function t(key, data) {
  const full = `RM.${key}`;
  return data ? game.i18n.format(full, data) : game.i18n.localize(full);
}

/** Escape text before putting it into HTML (names come from users). */
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
}

export function debounce(fn, ms) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

export function setting(key) {
  try { return game.settings.get(MODULE_ID, key); } catch { return undefined; }
}

export function vibrate(pattern = 15) {
  if (setting("haptics") === false) return;
  try { navigator.vibrate?.(pattern); } catch { /* not supported (iOS) */ }
}

export function signed(n) {
  const v = Number(n) || 0;
  return v >= 0 ? `+${v}` : `${v}`;
}

export function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Run an async action and show any error as a notification instead of failing silently. */
export async function safely(fn) {
  try {
    return await fn();
  } catch (err) {
    console.error(`${MODULE_ID} |`, err);
    ui.notifications?.error(err?.message ?? String(err));
  }
}

/**
 * Run one feature's setup; if it fails (e.g. something changed in a new Foundry version),
 * log it and let every other feature carry on.
 */
export function attempt(name, fn) {
  try {
    return fn();
  } catch (err) {
    console.error(`${MODULE_ID} | "${name}" could not start`, err);
    return undefined;
  }
}

/** CONFIG.statusEffects as a plain list: an array in v13, an array-like proxy keyed by id in v14. */
export function statusEffectList() {
  const raw = CONFIG.statusEffects;
  const list = Array.isArray(raw) ? [...raw]
    : Object.entries(raw ?? {}).filter(([k]) => Number.isNaN(Number(k))).map(([id, e]) => ({ id, ...e }));
  return list.filter(s => s?.id && s.hud !== false && (s.img || s.icon));
}
