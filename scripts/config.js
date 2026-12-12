import { MODULE_ID } from "./util.js";
import { applyScale } from "./screen-fit.js";

export function registerSettings() {
  game.settings.register(MODULE_ID, "mode", {
    name: "RM.Settings.Mode.Name",
    hint: "RM.Settings.Mode.Hint",
    scope: "client",
    config: true,
    type: String,
    choices: {
      auto: "RM.Settings.Mode.Auto",
      on: "RM.Settings.Mode.On",
      off: "RM.Settings.Mode.Off"
    },
    default: "auto",
    requiresReload: true
  });

  game.settings.register(MODULE_ID, "gestures", {
    name: "RM.Settings.Gestures.Name",
    hint: "RM.Settings.Gestures.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
    requiresReload: true
  });

  game.settings.register(MODULE_ID, "forceLandscape", {
    name: "RM.Settings.ForceLandscape.Name",
    hint: "RM.Settings.ForceLandscape.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
    requiresReload: true
  });

  game.settings.register(MODULE_ID, "uiScaleAdjust", {
    name: "RM.Settings.UiScale.Name",
    hint: "RM.Settings.UiScale.Hint",
    scope: "client",
    config: true,
    type: Number,
    range: { min: 0.6, max: 1.5, step: 0.05 },
    default: 1,
    onChange: () => applyScale()
  });

  game.settings.register(MODULE_ID, "quickRoll", {
    name: "RM.Settings.QuickRoll.Name",
    hint: "RM.Settings.QuickRoll.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: false
  });

  game.settings.register(MODULE_ID, "keepAwake", {
    name: "RM.Settings.KeepAwake.Name",
    hint: "RM.Settings.KeepAwake.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "moveConfirm", {
    name: "RM.Settings.MoveConfirm.Name",
    hint: "RM.Settings.MoveConfirm.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "alerts", {
    name: "RM.Settings.Alerts.Name",
    hint: "RM.Settings.Alerts.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "haptics", {
    name: "RM.Settings.Haptics.Name",
    scope: "client",
    config: true,
    type: Boolean,
    default: true
  });

  // "" = depends on role (on for players, off for the GM)
  game.settings.register(MODULE_ID, "tapToMove", {
    scope: "client",
    config: false,
    type: String,
    default: ""
  });

  game.settings.register(MODULE_ID, "lastActor", {
    scope: "client",
    config: false,
    type: String,
    default: ""
  });
}

/** Any touch screen at all: enables gestures on the map and long-press in the interface. */
export function isTouchDevice() {
  return (navigator.maxTouchPoints ?? 0) > 0 || window.matchMedia("(pointer: coarse)").matches;
}

/**
 * Phones and small tablets get the mobile layout.
 * Phones are recognised by the browser's own "mobile" flag (some Android phones, like Galaxy models
 * with S Pen support, also report a precise pointer, so that can't be used to rule them out).
 */
export function shouldUseMobileShell() {
  const mode = game.settings.get(MODULE_ID, "mode");
  if (mode === "on") return true;
  if (mode === "off") return false;
  const ua = navigator.userAgent ?? "";
  const mobileFlag = navigator.userAgentData?.mobile === true || /Android.+Mobile|iPhone|iPod|Mobile Safari/i.test(ua);
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const shortSide = Math.min(window.screen.width, window.screen.height);
  return mobileFlag || (coarse && shortSide <= 900);
}
