/**
 * Mobile login page (login.html), served from the module folder: /modules/rpgzada-mobile/login.html
 *
 * Foundry runs no module code on its own /join and /setup pages, so this page replaces /join on phones.
 * It talks to Foundry exactly like the official page does:
 *  1. GET /join            -> the session cookie, and tells us whether a world is running
 *  2. socket "getJoinData" -> the world and its users
 *  3. POST /join (JSON)    -> log in, then go to /game
 * It is also the start page of the installed app (full screen, landscape).
 */
import { initFullscreenGate } from "./fullscreen.js";

const PT = !/^en\b/i.test(navigator.language || "pt");
const T = PT ? {
  loading: "Conectando à mesa…",
  who: "Quem vai jogar?",
  password: "Senha",
  passwordPh: "Senha do jogador",
  enter: "Entrar na mesa",
  entering: "Entrando…",
  online: "online",
  gm: "Mestre",
  pickUser: "Escolha quem vai jogar.",
  noWorldTitle: "Nenhuma mesa aberta",
  noWorldText: "O mestre ainda não iniciou um mundo. Quando ele abrir, toque em Tentar de novo.",
  retry: "Tentar de novo",
  offline: "Não foi possível falar com o servidor. Confira sua internet e tente de novo.",
  noUsers: "Não foi possível carregar a lista de jogadores.",
  classic: "Usar a tela de login normal",
  admin: "Administração do servidor",
  setup: "Abrir configuração do servidor",
  adminPassword: "Senha de administrador",
  shutdown: "Fechar o mundo e voltar à configuração",
  shutdownConfirm: "Isso desconecta todos os jogadores. Continuar?",
  failed: "Não foi possível entrar.",
  install: "Instalar como app",
  errors: {
    "JOIN.ErrorInvalidPassword": "Senha incorreta.",
    "JOIN.ErrorUserDoesNotExist": "Esse jogador não existe mais. Recarregue a página.",
    "JOIN.ErrorAlreadyActive": "Esse jogador já está conectado em outro aparelho.",
    "JOIN.ErrorInvalidAdminKey": "Senha de administrador incorreta.",
    "JOIN.ErrorAdminPassword": "Senha de administrador incorreta."
  }
} : {
  loading: "Connecting to the table…",
  who: "Who is playing?",
  password: "Password",
  passwordPh: "Player password",
  enter: "Join the table",
  entering: "Joining…",
  online: "online",
  gm: "Game Master",
  pickUser: "Pick who is playing.",
  noWorldTitle: "No table is open",
  noWorldText: "The GM hasn't launched a world yet. Once they do, tap Try again.",
  retry: "Try again",
  offline: "Couldn't reach the server. Check your connection and try again.",
  noUsers: "Couldn't load the list of players.",
  classic: "Use the standard login page",
  admin: "Server administration",
  setup: "Open server setup",
  adminPassword: "Administrator password",
  shutdown: "Close the world and return to setup",
  shutdownConfirm: "This disconnects every player. Continue?",
  failed: "Couldn't join.",
  install: "Install as app",
  errors: {
    "JOIN.ErrorInvalidPassword": "Wrong password.",
    "JOIN.ErrorUserDoesNotExist": "That player no longer exists. Reload the page.",
    "JOIN.ErrorAlreadyActive": "That player is already connected on another device.",
    "JOIN.ErrorInvalidAdminKey": "Wrong administrator password.",
    "JOIN.ErrorAdminPassword": "Wrong administrator password."
  }
};

const GATE = PT ? {
  fullTitle: "Tela cheia", fullText: "O jogo fica melhor em tela cheia, com o celular deitado.",
  fullButton: "Jogar em tela cheia", skip: "Continuar assim",
  rotateTitle: "Gire o celular", rotateText: "Deite o celular para jogar com o mapa inteiro na tela.", rotateSkip: "Continuar em pé"
} : {
  fullTitle: "Full screen", fullText: "The game works best full screen, with the phone sideways.",
  fullButton: "Play full screen", skip: "Continue like this",
  rotateTitle: "Turn your phone", rotateText: "Turn the phone sideways to see the whole map.", rotateSkip: "Stay upright"
};

/** Foundry may run under a route prefix (https://host/prefix/...): keep it. */
const PREFIX = window.location.pathname.split("/modules/")[0];
const route = path => `${PREFIX}/${path}`;
const LAST_USER = "rpgzada-mobile.lastUser";
const app = document.getElementById("rm-login");

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const state = { world: null, users: [], active: new Set(), selected: null, busy: false };

/* -------------------------------------------- */
/*  Talking to Foundry                          */
/* -------------------------------------------- */

function sessionCookie() {
  return document.cookie.match(/(?:^|;\s*)session=([^;]+)/)?.[1] ?? null;
}

function getJoinData() {
  return new Promise((resolve, reject) => {
    if (typeof window.io !== "function") return reject(new Error("socket.io missing"));
    const session = sessionCookie();
    const socket = window.io(window.location.origin, {
      path: route("socket.io/"),
      transports: ["websocket"],
      query: session ? { session } : {},
      reconnection: false
    });
    const done = () => { clearTimeout(timer); socket.close(); };
    const timer = setTimeout(() => { done(); reject(new Error("timeout")); }, 10000);
    socket.on("session", () => {
      socket.emit("getJoinData", data => { done(); resolve(data ?? {}); });
    });
    socket.on("connect_error", err => { done(); reject(err); });
  });
}

async function postJoin(body) {
  const res = await fetch(route("join"), {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body)
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* Foundry answers errors as plain text */ }
  const ok = res.ok && (data?.status === "success" || (!data && res.redirected));
  const message = (data?.message ?? data?.error ?? (data ? "" : text) ?? "").trim();
  return { ok, data, message, url: res.url };
}

const errorText = msg => T.errors[msg] ?? (msg && msg.length < 200 && !msg.startsWith("<") ? msg : T.failed);

/* -------------------------------------------- */
/*  Screens                                     */
/* -------------------------------------------- */

async function start() {
  app.innerHTML = `<div class="rm-loading"><div class="rm-spinner"></div><p>${T.loading}</p></div>`;
  let res;
  try {
    res = await fetch(route("join"), { credentials: "same-origin" });
  } catch {
    return renderMessage(T.noWorldTitle, T.offline);
  }
  const path = new URL(res.url || route("join"), window.location.href).pathname;
  if (!path.endsWith("/join")) return renderNoWorld(); // redirected to /setup, /license or /auth

  // Title and background from the official page, in case the socket can't give them
  try {
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    const bg = html.match(/url\((['"]?)([^'")]+\.(?:webp|png|jpe?g|avif))\1\)/i)?.[2];
    state.world = { title: doc.querySelector("#world-title, .world-title, h1")?.textContent?.trim() || doc.title, background: bg };
  } catch { state.world = { title: document.title }; }

  try {
    const data = await getJoinData();
    const w = data.world ?? {};
    state.world = {
      title: w.title || state.world.title,
      background: w.background || state.world.background,
      description: w.description,
      nextSession: w.nextSession
    };
    state.users = (data.users ?? []).filter(u => u?._id && u?.name);
    state.active = new Set((data.activeUsers ?? []).map(u => (typeof u === "string" ? u : u?._id)));
    for (const u of data.users ?? []) if (u?.active) state.active.add(u._id);
  } catch (err) {
    console.warn("rpgzada-mobile | getJoinData", err);
  }
  renderLogin();
}

function setBackground(src) {
  const bg = document.getElementById("rm-bg");
  if (src) bg.style.backgroundImage = `url("${encodeURI(src.startsWith("http") || src.startsWith("/") ? src : route(src))}")`;
}

function renderMessage(title, text, extra = "") {
  app.innerHTML = `
    <section class="rm-card rm-message">
      <img class="rm-logo" src="assets/icon-192.png" alt="">
      <h1>${esc(title)}</h1>
      <p>${esc(text)}</p>
      <button type="button" class="rm-primary" data-action="retry">${T.retry}</button>
      ${extra}
    </section>`;
}

function renderNoWorld() {
  renderMessage(T.noWorldTitle, T.noWorldText, `
    <a class="rm-link" href="setup.html">${T.setup}</a>`);
}

function renderLogin() {
  const { world } = state;
  setBackground(world?.background);
  const users = [...state.users].sort((a, b) => ((a.role ?? 0) >= 4) - ((b.role ?? 0) >= 4) || a.name.localeCompare(b.name));
  if (!state.selected) {
    const last = localStorage.getItem(LAST_USER);
    if (users.some(u => u._id === last)) state.selected = last;
  }

  const userButtons = users.map(u => {
    const initials = u.name.trim().split(/\s+/).map(p => p[0]).slice(0, 2).join("").toUpperCase();
    const avatar = u.avatar
      ? `<img src="${esc(u.avatar.startsWith("http") || u.avatar.startsWith("/") ? u.avatar : route(u.avatar))}" alt="">`
      : `<span>${esc(initials)}</span>`;
    const online = state.active.has(u._id);
    return `
      <button type="button" class="rm-user ${u._id === state.selected ? "selected" : ""}" data-user="${esc(u._id)}"
        style="--user-color:${esc(u.color?.css ?? u.color ?? "#e0a33c")}">
        <span class="rm-avatar">${avatar}${online ? `<i class="rm-dot" title="${T.online}"></i>` : ""}</span>
        <span class="rm-user-name">${esc(u.name)}</span>
        ${(u.role ?? 0) >= 4 ? `<small>${T.gm}</small>` : ""}
      </button>`;
  }).join("");

  app.innerHTML = `
    <section class="rm-card rm-world">
      <img class="rm-logo" src="assets/icon-192.png" alt="">
      <h1>${esc(world?.title ?? "Foundry VTT")}</h1>
      ${world?.nextSession ? `<p class="rm-next">${esc(new Date(world.nextSession).toLocaleString())}</p>` : ""}
      <details class="rm-admin">
        <summary>${T.admin}</summary>
        <form data-form="shutdown">
          <input type="password" name="adminPassword" placeholder="${T.adminPassword}" autocomplete="current-password">
          <button type="submit" class="rm-secondary">${T.shutdown}</button>
        </form>
        <a class="rm-link" href="setup.html">${T.setup}</a>
      </details>
    </section>
    <section class="rm-card rm-form">
      <h2>${T.who}</h2>
      ${users.length ? `<div class="rm-users">${userButtons}</div>` : `<p class="rm-error">${T.noUsers}</p>`}
      <form data-form="join">
        <label for="rm-pass">${T.password}</label>
        <input id="rm-pass" type="password" name="password" placeholder="${T.passwordPh}" autocomplete="current-password">
        <p class="rm-error" role="alert" hidden></p>
        <button type="submit" class="rm-primary">${T.enter}</button>
      </form>
      <a class="rm-link" href="${route("join")}">${T.classic}</a>
    </section>`;
}

function showError(form, message) {
  const el = form.querySelector(".rm-error") ?? app.querySelector(".rm-form .rm-error");
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
}

/* -------------------------------------------- */
/*  Events                                      */
/* -------------------------------------------- */

app.addEventListener("click", ev => {
  const user = ev.target.closest("[data-user]");
  if (user) {
    state.selected = user.dataset.user;
    for (const b of app.querySelectorAll("[data-user]")) b.classList.toggle("selected", b === user);
    app.querySelector("#rm-pass")?.focus();
    return;
  }
  if (ev.target.closest('[data-action="retry"]')) start();
});

app.addEventListener("submit", async ev => {
  ev.preventDefault();
  const form = ev.target;
  if (state.busy) return;
  const button = form.querySelector("button[type=submit]");

  if (form.dataset.form === "join") {
    if (!state.selected) return showError(form, T.pickUser);
    state.busy = true;
    button.disabled = true;
    button.textContent = T.entering;
    try {
      const password = form.elements.password.value;
      const { ok, data, message } = await postJoin({ action: "join", userid: state.selected, userId: state.selected, password });
      if (ok) {
        localStorage.setItem(LAST_USER, state.selected);
        window.location.href = data?.redirect || route("game");
        return;
      }
      showError(form, errorText(message));
    } catch {
      showError(form, T.offline);
    }
    state.busy = false;
    button.disabled = false;
    button.textContent = T.enter;
    return;
  }

  if (form.dataset.form === "shutdown") {
    if (!window.confirm(T.shutdownConfirm)) return;
    state.busy = true;
    try {
      const { ok, data, message } = await postJoin({ action: "shutdown", adminPassword: form.elements.adminPassword.value });
      if (ok) {
        window.location.href = "setup.html";
        return;
      }
      window.alert(errorText(message));
    } catch {
      window.alert(T.offline);
    }
    state.busy = false;
  }
});

initFullscreenGate(GATE);
start();
