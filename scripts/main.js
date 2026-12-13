import { MODULE_ID, setting, attempt } from "./util.js";
import { registerSettings, isTouchDevice, shouldUseMobileShell } from "./config.js";
import { setupViewport, suppressLowResolutionWarning } from "./viewport.js";
import { CanvasTouch, moveTokenTo } from "./touch-canvas.js";
import { initTouchUI } from "./touch-ui.js";
import { Shell } from "./shell.js";
import { initFullscreenGate } from "./fullscreen.js";
import { hideLowResolutionWarning } from "./quiet.js";
import { captureErrors } from "./diagnostics.js";
import { showWhatsNew } from "./whats-new.js";

captureErrors(); // as early as possible, for the diagnostics page

const state = {
  touch: false,       // the device has a touch screen
  shell: false,       // the mobile layout is on
  canvasTouch: null,  // map gestures
  gate: null          // full screen / landscape card
};

Hooks.once("init", () => {
  registerSettings();
  state.touch = isTouchDevice();
  state.shell = shouldUseMobileShell();
  document.body.classList.toggle("rm-touch", state.touch);

  if (state.shell) {
    document.body.classList.add("rm-mobile");
    attempt("viewport", setupViewport);
    attempt("low resolution warning", suppressLowResolutionWarning);
  }

  // Must be set up now, before Foundry creates the canvas, so our listeners run before PIXI's
  if (state.touch && setting("gestures")) {
    state.canvasTouch = attempt("map gestures", () => new CanvasTouch()) ?? null;
    attempt("touch interface", initTouchUI);
  }

  if (state.shell) attempt("actor menu", () => Shell.registerEarlyHooks(state.canvasTouch));

  const mod = game.modules.get(MODULE_ID);
  if (mod) mod.api = { state, shell: Shell, moveTokenTo };
});

// Full screen + landscape card, as soon as the translations are loaded
Hooks.once("i18nInit", () => {
  if (!state.shell || !setting("forceLandscape")) return;
  const tr = key => game.i18n.localize(`RM.Gate.${key}`);
  state.gate = initFullscreenGate({
    fullTitle: tr("FullTitle"), fullText: tr("FullText"), fullButton: tr("FullButton"), skip: tr("Skip"),
    rotateTitle: tr("RotateTitle"), rotateText: tr("RotateText"), rotateSkip: tr("RotateSkip")
  });
});

Hooks.once("setup", () => {
  if (!state.shell) return;
  // Double-tapping a token you own opens the mobile sheet instead of the desktop one
  const proto = CONFIG.Token?.objectClass?.prototype;
  const original = proto?._onClickLeft2;
  if (typeof original !== "function") return;
  proto._onClickLeft2 = function (event) {
    if (Shell.ready && this.actor?.isOwner) return Shell.openSheet(this.actor);
    return original.call(this, event);
  };
});

Hooks.once("ready", () => {
  if (state.shell) {
    attempt("mobile interface", () => Shell.init(state));
    hideLowResolutionWarning(); // removes it now and every time Foundry shows it again
  }
  console.log(`${MODULE_ID} | ready (touch: ${state.touch}, mobile layout: ${state.shell})`);
  // News of a new version, once per device (on every device, phone or computer)
  setTimeout(() => attempt("what's new", () => showWhatsNew()), 1500);
});
