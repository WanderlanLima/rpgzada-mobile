import { MODULE_ID } from "./util.js";
import { autoScale, adjustment } from "./screen-fit.js";
import { isInstalledApp } from "./fullscreen.js";

/**
 * Collects what's needed to fix a problem reported from a phone: versions, device, screen,
 * settings and the latest errors. The server's address and the world's name are left out on purpose,
 * since the report may end up in a public GitHub issue.
 */

const errors = [];
const MAX_ERRORS = 25;

function remember(kind, detail) {
  const text = String(detail?.stack ?? detail?.message ?? detail ?? "")
    .replace(/https?:\/\/[^/\s)]+/g, "") // no host names
    .slice(0, 600);
  if (!text) return;
  errors.push(`[${new Date().toLocaleTimeString()}] ${kind}: ${text}`);
  if (errors.length > MAX_ERRORS) errors.shift();
}

/** Start recording errors (call as early as possible). */
export function captureErrors() {
  window.addEventListener("error", ev => remember("error", ev.error ?? ev.message));
  window.addEventListener("unhandledrejection", ev => remember("promise", ev.reason));
  const original = console.error.bind(console);
  console.error = (...args) => {
    remember("console", args.map(a => (a instanceof Error ? a.stack ?? a.message : typeof a === "string" ? a : "")).join(" "));
    original(...args);
  };
}

const get = (scope, key) => {
  try { return game.settings.get(scope, key); } catch { return "?"; }
};

/** The report, as plain text. */
export function buildReport() {
  const mod = game.modules.get(MODULE_ID);
  const mm = q => window.matchMedia(q).matches;
  const active = game.modules.filter(m => m.active).map(m => `${m.id} ${m.version ?? ""}`.trim()).sort();
  const lines = [
    "## RPGzada Mobile — diagnóstico",
    "",
    `- Módulo: ${mod?.version ?? "?"}`,
    `- Foundry: ${game.version ?? game.release?.version ?? "?"}${(game.release?.generation ?? 13) >= 14 ? " (suporte em beta)" : ""}`,
    `- Sistema: ${game.system.id} ${game.system.version ?? ""}`,
    `- Papel: ${game.user.isGM ? "mestre" : "jogador"}`,
    "",
    "### Aparelho",
    `- Navegador: ${navigator.userAgent}`,
    `- Tela: ${window.screen.width}×${window.screen.height} · janela ${window.innerWidth}×${window.innerHeight} · densidade ${window.devicePixelRatio}`,
    `- Orientação: ${mm("(orientation: portrait)") ? "em pé" : "deitado"} · toque: ${navigator.maxTouchPoints ?? 0} pontos · ponteiro ${mm("(pointer: coarse)") ? "grosso" : "fino"}`,
    `- App instalado: ${isInstalledApp() ? "sim" : "não"} · tela cheia: ${document.fullscreenElement ? "sim" : "não"}`,
    `- Interface de celular: ${document.body.classList.contains("rm-mobile") ? "ligada" : "desligada"} · escala ${Math.round(autoScale() * 100)}% auto × ${Math.round(adjustment() * 100)}%`,
    "",
    "### Configurações",
    `- Módulo: modo ${get(MODULE_ID, "mode")}, gestos ${get(MODULE_ID, "gestures")}, paisagem ${get(MODULE_ID, "forceLandscape")}, rolagem rápida ${get(MODULE_ID, "quickRoll")}, confirmar movimento ${get(MODULE_ID, "moveConfirm")}, tela ligada ${get(MODULE_ID, "keepAwake")}`,
    `- Gráficos: desempenho ${get("core", "performanceMode")}, FPS ${get("core", "maxFPS")}, resolução total ${get("core", "pixelRatioResolutionScaling")}`,
    "",
    `### Módulos ativos (${active.length})`,
    active.join(", "),
    "",
    `### Erros recentes (${errors.length})`,
    errors.length ? errors.map(e => "```\n" + e + "\n```").join("\n") : "nenhum"
  ];
  return lines.join("\n");
}

export async function copyReport(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

export function issueUrl(text) {
  const body = text.length > 6000 ? `${text.slice(0, 6000)}\n…` : text;
  const params = new URLSearchParams({ title: "Problema no celular: ", body });
  return `https://github.com/WanderlanLima/rpgzada-mobile/issues/new?${params}`;
}
