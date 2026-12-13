import { MODULE_ID, t, esc } from "./util.js";

/**
 * "What's new" window: after the module is updated, shows the news of the new version(s) once.
 * The news live in changelog.json (newest first). What was already seen is remembered per device.
 */

const SEEN_KEY = `${MODULE_ID}.seenVersion`;
const RELEASES_URL = "https://github.com/WanderlanLima/rpgzada-mobile/releases";
const MAX_VERSIONS = 3;

const newer = (a, b) => foundry.utils.isNewerVersion(a, b);

function readSeen() {
  try { return localStorage.getItem(SEEN_KEY); } catch { return null; }
}

function markSeen(version) {
  try { localStorage.setItem(SEEN_KEY, version); } catch { /* private mode */ }
}

async function loadChangelog() {
  const url = foundry.utils.getRoute(`modules/${MODULE_ID}/changelog.json`);
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error(`changelog.json: ${res.status}`);
  return res.json();
}

/**
 * Which entries to show.
 * - Nothing seen yet on this device (first time, or updated from a version without this window):
 *   the current version's news.
 * - Otherwise: every version newer than the last one seen, up to the current one.
 */
export function pickEntries(changelog, current, seen, { all = false } = {}) {
  const list = (changelog ?? []).filter(e => e?.version && !newer(e.version, current));
  if (all) return list.slice(0, MAX_VERSIONS);
  if (!seen) return list.filter(e => e.version === current);
  return list.filter(e => newer(e.version, seen)).slice(0, MAX_VERSIONS);
}

function render(entries, current) {
  const lang = (game.i18n.lang ?? "en").toLowerCase().startsWith("pt") ? "pt" : "en";
  const el = document.createElement("div");
  el.id = "rm-news";
  el.innerHTML = `
    <section class="rm-news-card" role="dialog" aria-modal="true" aria-labelledby="rm-news-title">
      <header>
        <img src="${foundry.utils.getRoute(`modules/${MODULE_ID}/assets/icon-192.png`)}" alt="">
        <div>
          <h2 id="rm-news-title">${t("News.Title")}</h2>
          <small>RPGzada Mobile v${esc(current)}</small>
        </div>
      </header>
      <div class="rm-news-body">
        ${entries.map(e => `
          <h3>v${esc(e.version)}</h3>
          <ul>${(e[lang] ?? e.pt ?? e.en ?? []).map(item => `<li>${esc(item)}</li>`).join("")}</ul>`).join("")}
      </div>
      <footer>
        <a class="rm-news-link" href="${RELEASES_URL}" target="_blank" rel="noopener">${t("News.All")}</a>
        <button type="button" class="rm-news-ok">${t("News.Ok")}</button>
      </footer>
    </section>`;
  return el;
}

/**
 * Show the window if there is news this device hasn't seen.
 * @param {object} [options]
 * @param {boolean} [options.force]  show the latest news even if already seen (More → What's new)
 */
export async function showWhatsNew({ force = false } = {}) {
  const current = game.modules.get(MODULE_ID)?.version;
  if (!current || document.getElementById("rm-news")) return;
  const seen = readSeen();
  if (!force && seen === current) return;

  let changelog;
  try {
    changelog = await loadChangelog();
  } catch (err) {
    console.warn(`${MODULE_ID} | what's new`, err);
    return;
  }
  const entries = pickEntries(changelog, current, seen, { all: force });
  if (!entries.length) {
    markSeen(current);
    return;
  }

  const el = render(entries, current);
  const close = () => {
    markSeen(current);
    el.remove();
  };
  el.querySelector(".rm-news-ok").addEventListener("click", close);
  el.addEventListener("click", ev => { if (ev.target === el) close(); });
  document.body.append(el);
  el.querySelector(".rm-news-ok").focus();
}
