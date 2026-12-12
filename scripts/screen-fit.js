import { setting } from "./util.js";

export const ADJUST = { min: 0.6, max: 1.5, step: 0.05 };

/**
 * Automatic part of the scale: how much to shrink Foundry's own interface (sidebar, chat, windows)
 * so more fits on screen. Based on the screen's short side, so it doesn't jump when the keyboard opens.
 */
export function autoScale() {
  const short = Math.min(window.screen.width, window.screen.height);
  if (short <= 380) return 0.78;
  if (short <= 440) return 0.85;
  if (short <= 600) return 0.92;
  return 1;
}

/** Manual part: the player's own adjustment, applied on top of the automatic one (1 = none). */
export function adjustment() {
  const v = Number(setting("uiScaleAdjust"));
  return Number.isFinite(v) && v > 0 ? v : 1;
}

/** Final scale of Foundry's interface. */
export function currentScale() {
  return autoScale() * adjustment();
}

/**
 * --rm-zoom: Foundry's sidebar, chat and windows (automatic × manual).
 * --rm-ui:   the module's own bar, buttons and panels (manual only: they are already made for phones).
 */
export function applyScale() {
  const root = document.documentElement.style;
  root.setProperty("--rm-zoom", String(Math.round(currentScale() * 1000) / 1000));
  root.setProperty("--rm-ui", String(adjustment()));
}

/** Change the manual adjustment by one step (+1 / -1), or reset it with 0. */
export async function stepAdjustment(direction, settings) {
  let next = 1;
  if (direction) {
    next = Math.round((adjustment() + direction * ADJUST.step) * 100) / 100;
    next = Math.min(ADJUST.max, Math.max(ADJUST.min, next));
  }
  await settings.set("rpgzada-mobile", "uiScaleAdjust", next);
  applyScale();
  return next;
}

/**
 * The chat box should only bring up the keyboard when the player taps it.
 * Dice buttons (and other tools) put text in it and focus it, which would open the keyboard on
 * every die. So the box is marked inputmode="none" (no keyboard) until a finger touches it.
 */
const CHAT_INPUT = [
  "textarea#chat-message", ".chat-form textarea", "#chat-form textarea", "textarea.chat-input",          // v13
  "#chat-message [contenteditable=true]", "#chat-message[contenteditable=true]",                           // v14: ProseMirror
  ".chat-form [contenteditable=true]", "#chat-form [contenteditable=true]", ".chat-input [contenteditable=true]"
].join(", ");

export function guardChatKeyboard() {
  const quiet = el => {
    if (el.dataset.rmTyping) return;
    el.setAttribute("inputmode", "none");
  };
  const quietAll = () => document.querySelectorAll(CHAT_INPUT).forEach(quiet);

  // A finger on the box: allow the keyboard (re-focus so it actually opens)
  document.addEventListener("pointerdown", ev => {
    const el = ev.target.closest?.(CHAT_INPUT);
    if (!el) return;
    el.dataset.rmTyping = "1";
    el.setAttribute("inputmode", "text");
    if (document.activeElement === el) {
      el.blur();
      setTimeout(() => el.focus(), 0);
    }
  }, true);

  // Focus that didn't come from a finger on the box: no keyboard
  document.addEventListener("focusin", ev => {
    if (ev.target.matches?.(CHAT_INPUT)) quiet(ev.target);
  }, true);

  // Leaving the box: back to "no keyboard" for the next programmatic focus
  document.addEventListener("focusout", ev => {
    const el = ev.target;
    if (!el.matches?.(CHAT_INPUT)) return;
    setTimeout(() => {
      if (document.activeElement === el) return;
      delete el.dataset.rmTyping;
      quiet(el);
    }, 0);
  }, true);

  for (const hook of ["renderChatLog", "renderSidebar", "renderChatInput", "renderSidebarTab"]) Hooks.on(hook, quietAll);
  quietAll();
}
