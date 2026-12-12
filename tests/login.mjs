// Tests for the mobile login page (login.html + scripts/login.js) with a mocked Foundry server.
import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(ROOT, "login.html"), "utf8").replace(/<script[^>]*><\/script>/g, "");

async function boot({ worldRunning = true, joinReply }) {
  const dom = new JSDOM(html, { url: "https://mesa.example/modules/rpgzada-mobile/login.html", pretendToBeVisual: true });
  const w = dom.window;
  for (const k of ["window", "document", "localStorage", "DOMParser", "Element", "Event"]) {
    Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true });
  }
  Object.defineProperty(globalThis, "navigator", { value: { language: "pt-BR" }, configurable: true });
  w.matchMedia = globalThis.matchMedia = () => ({ matches: false });
  w.document.cookie = "session=abc123";
  const posts = [];
  const sockets = [];
  globalThis.fetch = w.fetch = async (url, opts = {}) => {
    if (!opts.method) {
      return worldRunning
        ? { url: "https://mesa.example/join", ok: true, text: async () => `<html><head><title>Foundry</title></head><body style="background-image:url('worlds/x/bg.webp')"><h1 id="world-title">Velha</h1></body></html>` }
        : { url: "https://mesa.example/setup", ok: true, text: async () => "<html></html>" };
    }
    posts.push({ url, body: JSON.parse(opts.body), headers: opts.headers });
    return joinReply(JSON.parse(opts.body));
  };
  w.io = (origin, opts) => {
    const handlers = {};
    const socket = {
      on: (ev, fn) => { handlers[ev] = fn; },
      emit: (ev, cb) => {
        assert.equal(ev, "getJoinData");
        cb({
          world: { title: "Crônicas de Arton", background: "worlds/arton/bg.webp" },
          users: [{ _id: "gm1", name: "Mestre Wander", role: 4 }, { _id: "p1", name: "Ana Clara", role: 1, color: "#3a8" }, { _id: "p2", name: "<b>Bruno</b>", role: 1 }],
          activeUsers: ["gm1"]
        });
      },
      close: () => {}
    };
    sockets.push({ origin, opts });
    setTimeout(() => handlers.session?.(), 0);
    return socket;
  };
  let navigatedTo = null;
  const loc = w.location;
  // capture navigation instead of letting jsdom try it
  Object.defineProperty(globalThis, "__nav", { value: u => { navigatedTo = u; }, configurable: true });
  const src = fs.readFileSync(path.join(ROOT, "scripts", "login.js"), "utf8")
    .replace('import { initFullscreenGate } from "./fullscreen.js";', "const initFullscreenGate = () => {};")
    .replaceAll("window.location.href = ", "globalThis.__nav(")
    .replace(/globalThis\.__nav\(([^;]+);/g, "globalThis.__nav($1);");
  const file = path.join(ROOT, "tests", ".build", `login-${Math.random().toString(36).slice(2)}.mjs`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, src);
  await import(file);
  await new Promise(r => setTimeout(r, 50));
  return { w, doc: w.document, posts, sockets, nav: () => navigatedTo, loc };
}

/* World running: users listed, login posts JSON and goes to /game */
{
  const { doc, posts, sockets, nav } = await boot({
    joinReply: body => body.password === "certa"
      ? { ok: true, redirected: false, url: "https://mesa.example/join", text: async () => JSON.stringify({ request: "join", status: "success", redirect: "/game" }) }
      : { ok: false, redirected: false, url: "https://mesa.example/join", text: async () => "JOIN.ErrorInvalidPassword" }
  });
  assert.equal(sockets[0].opts.path, "/socket.io/");
  assert.deepEqual(sockets[0].opts.query, { session: "abc123" });
  assert.equal(doc.querySelector("h1").textContent, "Crônicas de Arton");
  const names = [...doc.querySelectorAll(".rm-user-name")].map(e => e.textContent);
  assert.deepEqual(names, ["<b>Bruno</b>", "Ana Clara", "Mestre Wander"], "players first, GM last, names escaped");
  assert.ok(doc.querySelector('[data-user="gm1"] .rm-dot'), "online dot");
  assert.match(doc.getElementById("rm-bg").style.backgroundImage, /\/worlds\/arton\/bg\.webp/);

  const form = doc.querySelector('form[data-form="join"]');
  form.dispatchEvent(new doc.defaultView.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 20));
  assert.equal(form.querySelector(".rm-error").textContent, "Escolha quem vai jogar.");

  doc.querySelector('[data-user="p1"]').click();
  form.elements.password.value = "errada";
  form.dispatchEvent(new doc.defaultView.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(posts[0].body, { action: "join", userid: "p1", userId: "p1", password: "errada" });
  assert.equal(posts[0].headers["Content-Type"], "application/json");
  assert.equal(form.querySelector(".rm-error").textContent, "Senha incorreta.");

  form.elements.password.value = "certa";
  form.dispatchEvent(new doc.defaultView.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 20));
  assert.equal(nav(), "/game");
  assert.equal(globalThis.localStorage.getItem("rpgzada-mobile.lastUser"), "p1");
}

/* No world running: message with the setup link */
{
  const { doc } = await boot({ worldRunning: false, joinReply: () => ({}) });
  assert.equal(doc.querySelector("h1").textContent, "Nenhuma mesa aberta");
  assert.equal(doc.querySelector(".rm-link").getAttribute("href"), "setup.html");
}

console.log("LOGIN TESTS PASSED");
process.exit(0);
