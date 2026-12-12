import { MODULE_ID } from "./util.js";
import { isLowResolutionWarning } from "./quiet.js";

function route(path) {
  return foundry.utils?.getRoute ? foundry.utils.getRoute(path) : `/${path}`;
}

function setMeta(name, content) {
  let meta = document.head.querySelector(`meta[name="${name}"]`);
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = name;
    document.head.append(meta);
  }
  meta.content = content;
}

function addLink(rel, href) {
  if (document.head.querySelector(`link[rel="${rel}"]`)) return;
  const link = document.createElement("link");
  link.rel = rel;
  link.href = href;
  document.head.append(link);
}

/**
 * Stop the browser from zooming the page (pinch is used for the map),
 * draw under the notch, and make the game installable as an app ("Add to Home Screen").
 */
export function setupViewport() {
  setMeta("viewport", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover");
  setMeta("mobile-web-app-capable", "yes");
  setMeta("apple-mobile-web-app-capable", "yes");
  setMeta("apple-mobile-web-app-status-bar-style", "black-translucent");
  setMeta("apple-mobile-web-app-title", "RPGzada");
  setMeta("theme-color", "#16161c");
  addLink("manifest", route(`modules/${MODULE_ID}/manifest.webmanifest`));
  addLink("apple-touch-icon", route(`modules/${MODULE_ID}/assets/icon-192.png`));

  // Fallback for browsers without dvh units: the real visible height
  const setVh = () => document.documentElement.style.setProperty("--rm-vh", `${window.innerHeight / 100}px`);
  setVh();
  window.addEventListener("resize", setVh);
}

/**
 * Foundry shows a permanent "resolution too low" error on phones.
 * The mobile interface is made for that size, so that one message is dropped.
 */
export function suppressLowResolutionWarning() {
  const cls = foundry.applications?.ui?.Notifications ?? globalThis.Notifications;
  const proto = cls?.prototype;
  if (!proto?.notify) return;
  const original = proto.notify;
  proto.notify = function (message, type, options) {
    try {
      if (isLowResolutionWarning(message)) return null;
      if ((type === "error" || type === "warning") && game.i18n?.has?.("ERROR.LowResolution")) {
        const prefix = game.i18n.localize("ERROR.LowResolution").split("{")[0].trim();
        if (prefix.length > 8 && String(message).startsWith(prefix)) return null;
      }
    } catch { /* never block other notifications */ }
    return original.call(this, message, type, options);
  };
}
