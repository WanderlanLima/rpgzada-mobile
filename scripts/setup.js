/**
 * Server setup in "mobile mode" (setup.html).
 *
 * Foundry loads no module code on /setup, so this page opens /setup inside a frame on the same site.
 * Being on the same site, it can reach into the page and:
 *  - remove the "window too small" warning,
 *  - add press-and-hold = right-click (the world and package menus),
 *  - use full screen and landscape like the game.
 * When the admin launches a world, the frame lands on /join or /game: the whole app follows.
 */
import { initFullscreenGate } from "./fullscreen.js";
import { hideLowResolutionWarning } from "./quiet.js";

const PREFIX = window.location.pathname.split("/modules/")[0];
const route = path => `${PREFIX}/${path}`;
const frame = document.getElementById("rm-frame");
const blocked = document.getElementById("rm-blocked");
document.getElementById("rm-direct").href = route("setup");

const TOUCH_CSS = `
  input, select, textarea { font-size: 16px !important; }
  button, .button, a.control, [data-action] { min-height: 36px; }
  #notifications .notification { font-size: 15px; }
`;

function enhance(doc) {
  hideLowResolutionWarning(doc);

  const style = doc.createElement("style");
  style.textContent = TOUCH_CSS;
  doc.head.append(style);

  if ((navigator.maxTouchPoints ?? 0) > 0) {
    const script = doc.createElement("script");
    script.type = "module";
    script.textContent = `import { initTouchUI } from ${JSON.stringify(new URL("touch-ui.js", import.meta.url).href)}; initTouchUI();`;
    doc.head.append(script);
  }
}

frame.addEventListener("load", () => {
  let doc = null;
  let path = "";
  try {
    doc = frame.contentDocument;
    path = frame.contentWindow.location.pathname;
  } catch { doc = null; }
  if (!doc?.body) {
    blocked.hidden = false;
    return;
  }
  blocked.hidden = true;

  // A world was launched or the admin logged out: leave the frame
  if (path.endsWith("/join")) return window.location.replace("login.html");
  if (path.endsWith("/game")) return window.location.replace(route("game"));

  document.title = doc.title || document.title;
  enhance(doc);
});

frame.src = route("setup");

initFullscreenGate({
  fullTitle: "Tela cheia",
  fullText: "A configuração fica melhor em tela cheia, com o celular deitado.",
  fullButton: "Abrir em tela cheia",
  skip: "Continuar assim",
  rotateTitle: "Gire o celular",
  rotateText: "Deite o celular para ver a configuração inteira.",
  rotateSkip: "Continuar em pé"
});
