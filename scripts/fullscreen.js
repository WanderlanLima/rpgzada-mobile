/**
 * Full screen + landscape, shared by the game and the login page (no Foundry APIs here).
 *
 * Browsers only allow full screen after a tap, so a full-screen card asks for one. That tap also locks
 * the screen in landscape (Android). If the player leaves full screen (back gesture), the card comes back.
 * iPhones have no full screen for web pages and can't lock the rotation: there the card only asks to
 * turn the phone, and installing the game as an app is the way to get rid of the browser bars.
 * The installed app (manifest: fullscreen + landscape) never sees the card.
 */

const ICON_FULL = `<svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>`;
const ICON_ROTATE = `<svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2" width="10" height="20" rx="2" transform="rotate(-90 12 12)"/><path d="M3 7a9 9 0 0 1 9-5l-2-1.5M21 17a9 9 0 0 1-9 5l2 1.5"/></svg>`;

export function isInstalledApp() {
  return window.matchMedia("(display-mode: fullscreen)").matches
    || window.matchMedia("(display-mode: standalone)").matches
    || navigator.standalone === true;
}

/**
 * @param {object} text   the strings to show (see the keys used below)
 * @param {object} [opts]
 * @param {boolean} [opts.landscape=true]  also lock / ask for landscape
 */
export function initFullscreenGate(text, { landscape = true } = {}) {
  const root = document.documentElement;
  const requestFs = root.requestFullscreen ?? root.webkitRequestFullscreen;
  const canFullscreen = typeof requestFs === "function";
  const portrait = window.matchMedia("(orientation: portrait)");
  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  let skippedFull = false;
  let skippedRotate = false;

  const gate = document.createElement("div");
  gate.id = "rm-gate";
  gate.hidden = true;
  gate.innerHTML = `
    <div class="rm-gate-box">
      <div class="rm-gate-icon"></div>
      <p class="rm-gate-title"></p>
      <p class="rm-gate-text"></p>
      <button type="button" class="rm-gate-go"></button>
      <button type="button" class="rm-gate-skip"></button>
    </div>`;
  document.body.append(gate);
  const $ = sel => gate.querySelector(sel);

  async function enter() {
    try {
      if (!isFull() && canFullscreen) await requestFs.call(root, { navigationUI: "hide" });
    } catch { /* refused: the card stays */ }
    if (landscape) {
      try { await screen.orientation?.lock?.("landscape"); } catch { /* iOS / not allowed */ }
    }
    update();
  }

  function show(kind) {
    const full = kind === "full";
    $(".rm-gate-icon").innerHTML = full ? ICON_FULL : ICON_ROTATE;
    $(".rm-gate-title").textContent = full ? text.fullTitle : text.rotateTitle;
    $(".rm-gate-text").textContent = full ? text.fullText : text.rotateText;
    $(".rm-gate-go").textContent = text.fullButton;
    $(".rm-gate-go").hidden = !full;
    $(".rm-gate-skip").textContent = full ? text.skip : text.rotateSkip;
    gate.dataset.kind = kind;
    gate.hidden = false;
  }

  function update() {
    const needFull = canFullscreen && !isInstalledApp() && !isFull() && !skippedFull;
    const needRotate = landscape && portrait.matches && !skippedRotate;
    if (needFull) show("full");
    else if (needRotate) show("rotate");
    else gate.hidden = true;
  }

  $(".rm-gate-go").addEventListener("click", enter);
  $(".rm-gate-skip").addEventListener("click", () => {
    if (gate.dataset.kind === "full") skippedFull = true;
    else skippedRotate = true;
    update();
  });
  document.addEventListener("fullscreenchange", update);
  document.addEventListener("webkitfullscreenchange", update);
  portrait.addEventListener?.("change", update);
  update();
  return { enter, update };
}
