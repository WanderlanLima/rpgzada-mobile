import { t, setting } from "./util.js";

/**
 * Keeps a phone session alive:
 *  - the screen stays on while the game is open (Screen Wake Lock),
 *  - a dropped connection shows "Reconnecting…" and, if it stays down or the phone slept for long,
 *    the page reloads by itself. The login is kept by the browser, so the player lands back in the game.
 */

const RELOAD_AFTER_MS = 45_000;       // down this long: reload instead of waiting
const LONG_SLEEP_MS = 5 * 60_000;     // hidden this long and disconnected: reload on return

let wakeLock = null;

async function requestWakeLock() {
  if (!setting("keepAwake") || !("wakeLock" in navigator) || document.visibilityState !== "visible") return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener?.("release", () => { wakeLock = null; });
  } catch { /* battery saver or not allowed: nothing to do */ }
}

export function initKeepAwake() {
  requestWakeLock();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !wakeLock) requestWakeLock();
  });
  // Some browsers only grant it after a tap
  window.addEventListener("pointerdown", () => { if (!wakeLock) requestWakeLock(); }, { passive: true });
}

export function isScreenKeptAwake() {
  return !!wakeLock;
}

export function initReconnect() {
  const socket = game.socket;
  if (!socket?.on) return;

  let downSince = null;
  let reloadTimer = null;
  let hiddenSince = null;

  const overlay = document.createElement("div");
  overlay.id = "rm-reconnect";
  overlay.hidden = true;
  overlay.innerHTML = `
    <div class="rm-reconnect-box">
      <div class="rm-spinner"></div>
      <b>${t("Session.Reconnecting")}</b>
      <small>${t("Session.ReconnectingHint")}</small>
      <button type="button" class="rm-btn primary">${t("Session.ReloadNow")}</button>
    </div>`;
  overlay.querySelector("button").addEventListener("click", () => window.location.reload());
  document.body.append(overlay);

  const onDown = () => {
    if (downSince) return;
    downSince = Date.now();
    // Short blips are common on mobile data: only show the overlay if it lasts
    setTimeout(() => { if (downSince) overlay.hidden = false; }, 1500);
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => {
      if (downSince && navigator.onLine !== false) window.location.reload();
    }, RELOAD_AFTER_MS);
  };
  const onUp = () => {
    downSince = null;
    clearTimeout(reloadTimer);
    overlay.hidden = true;
  };

  socket.on("disconnect", onDown);
  socket.on("connect", onUp);
  window.addEventListener("offline", onDown);
  window.addEventListener("online", () => { if (socket.connected) onUp(); });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      hiddenSince = Date.now();
      return;
    }
    const slept = hiddenSince ? Date.now() - hiddenSince : 0;
    hiddenSince = null;
    if (socket.connected) return;
    if (slept > LONG_SLEEP_MS) window.location.reload();
    else onDown();
  });
}
