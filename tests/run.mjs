// Test harness: runs the module's scripts against a mocked Foundry v13 + dnd5e in jsdom.
import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BUILD = path.join(ROOT, "tests", ".build");

const dom = new JSDOM(`<!DOCTYPE html><html><head></head><body>
  <canvas id="board"></canvas>
  <div id="interface"><aside id="sidebar"><nav id="sidebar-tabs"></nav><div id="sidebar-content"></div></aside></div>
</body></html>`, { pretendToBeVisual: true, url: "https://mesa.example/game" });
const w = dom.window;
for (const k of ["window", "document", "Element", "HTMLElement", "MouseEvent", "Event", "navigator", "localStorage", "requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]) {
  Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true });
}
class PointerEvent extends w.MouseEvent {
  constructor(type, init = {}) { super(type, init); this.pointerId = init.pointerId ?? 0; this.pointerType = init.pointerType ?? ""; this.isPrimary = init.isPrimary ?? false; this.pressure = init.pressure ?? 0; }
}
w.PointerEvent = globalThis.PointerEvent = PointerEvent;
w.matchMedia = globalThis.matchMedia = q => ({ matches: q.includes("coarse") });
w.DataTransfer = globalThis.DataTransfer = class { constructor() { this.d = {}; } setData(k, v) { this.d[k] = v; } getData(k) { return this.d[k] ?? ""; } };
Object.defineProperty(w.navigator, "maxTouchPoints", { value: 5 });
w.screen = { width: 390, height: 844 };
Object.defineProperty(globalThis, "screen", { value: w.screen, configurable: true, writable: true });
w.navigator.vibrate = () => true;
w.Element.prototype.scrollTo = function () {};

/* ---------------- Foundry mocks ---------------- */
const hooks = {};
globalThis.Hooks = {
  on: (n, fn) => (hooks[n] ??= []).push(fn),
  once: (n, fn) => (hooks[n] ??= []).push(fn),
  call: (n, ...a) => (hooks[n] ?? []).forEach(f => f(...a))
};
const lang = JSON.parse(fs.readFileSync(path.join(ROOT, "lang", "pt-BR.json"), "utf8"));
const lookup = k => k.split(".").reduce((o, p) => o?.[p], lang);
const settings = new Map();
const notes = [];
const calls = [];
const log = (...a) => calls.push(a.join(":"));

class PIXIPoint { constructor(x = 0, y = 0) { this.x = x; this.y = y; } }
globalThis.PIXI = { Point: PIXIPoint, Graphics: class { beginFill() { return this; } drawCircle() { return this; } endFill() { return this; } lineStyle() { return this; } moveTo() { return this; } lineTo() { return this; } destroy() {} } };

class TokenMock {
  constructor(id, x, y, owner, actor) { this.id = id; this.x = x; this.y = y; this.w = 100; this.h = 100; this.isOwner = owner; this.actor = actor; this.visible = true; this.isTargeted = false; this.parent = null;
    this.name = id;
    this.document = { sort: 0, parent: {}, texture: { src: `${id}.webp` }, getBarAttribute: bar => bar === "bar1" ? { type: "bar", attribute: "attributes.hp", value: 16, max: 31 } : null, move: async (wp, o) => { log("move", id, wp[0].x, wp[0].y, o.method); this.x = wp[0].x; this.y = wp[0].y; }, update: async d => log("update", id, d.x, d.y) }; }
  get center() { return { x: this.x + 50, y: this.y + 50 }; }
  get bounds() { return { contains: (px, py) => px >= this.x && px < this.x + 100 && py >= this.y && py < this.y + 100 }; }
  getSnappedPosition(p) { return { x: Math.round(p.x / 100) * 100, y: Math.round(p.y / 100) * 100 }; }
  checkCollision() { return false; }
  setTarget(v) { this.isTargeted = v; log("target", this.id, v); }
  control() { log("control", this.id); }
}

const view = { center: { x: 1000, y: 1000 }, scale: 1 };
const board = document.getElementById("board");
board.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 800 });
const stage = {
  get scale() { return { x: view.scale }; },
  worldTransform: { applyInverse: p => new PIXIPoint(view.center.x + (p.x - 200) / view.scale, view.center.y + (p.y - 400) / view.scale) }
};
const toScreen = wpt => ({ x: (wpt.x - view.center.x) * view.scale + 200, y: (wpt.y - view.center.y) * view.scale + 400 });

const actorItems = [];
const actor = {
  uuid: "Actor.hero", id: "hero", name: "Lia <Elfa>", img: "hero.webp", type: "character", isOwner: true, hasPlayerOwner: true,
  statuses: new Set(["prone"]),
  itemTypes: { class: [{ name: "Maga", system: { levels: 5 } }] },
  system: {
    attributes: { hp: { value: 20, max: 31, temp: 3, tempmax: 0, effectiveMax: 31 }, ac: { value: 15 }, init: { total: 3 }, movement: { walk: 9, units: "m" }, prof: 3, death: { success: 1, failure: 2 }, inspiration: false, exhaustion: 1, hd: { value: 4, max: 5 } },
    abilities: { str: { value: 8, mod: -1, save: { value: -1 }, proficient: 0 }, int: { value: 18, mod: 4, save: { value: 7 }, proficient: 1 } },
    skills: { arc: { total: 7, value: 1, ability: "int", passive: 17 }, ath: { total: -1, value: 0, ability: "str", passive: 9 } },
    spells: { spell1: { value: 2, max: 4 }, spell2: { value: 0, max: 3 }, pact: { value: 0, max: 0 } },
    currency: { pp: 0, gp: 120, ep: 0, sp: 4, cp: 9 }
  },
  items: { contents: actorItems, filter: f => actorItems.filter(f), get: id => actorItems.find(i => i.id === id) },
  sheet: { render: () => log("fullsheet") },
  update: async d => { log("actorUpdate", JSON.stringify(d)); foundry.utils.mergeObject?.(actor, d); },
  toggleStatusEffect: async id => log("status", id),
  modifyTokenAttribute: async (attr, v, delta, bar) => log("bar", attr, v, delta, bar),
  rollAbilityCheck: async (c, d) => log("check", c.ability, d.configure),
  rollSavingThrow: async (c, d) => log("save", c.ability, d.configure),
  rollSkill: async (c, d) => log("skill", c.skill, d.configure),
  rollDeathSave: async () => log("death"),
  rollInitiativeDialog: async () => log("initDialog"),
  shortRest: async () => log("short"), longRest: async () => log("long"),
  getActiveTokens: () => []
};
const mkItem = (id, type, extra = {}) => ({ id, type, name: id, img: `${id}.webp`, parent: actor, sheet: { render: () => log("itemsheet", id) }, use: async (c, d) => log("use", id, d.configure), system: { activities: { size: 1 }, ...extra } });
actorItems.push(
  mkItem("Espada", "weapon", { equipped: true, quantity: 1 }),
  mkItem("Míssil Mágico", "spell", { level: 1, prepared: true, properties: new Set() }),
  mkItem("Luz", "spell", { level: 0, properties: new Set() }),
  mkItem("Poção", "consumable", { quantity: 3, uses: { max: 1, value: 1 } }),
  { ...mkItem("Corda", "loot", { quantity: 1 }), system: { quantity: 1 } }
);

const hero = new TokenMock("heroTok", 1000, 1000, true, actor);
const goblin = new TokenMock("gob", 1300, 1000, false, { isOwner: false });
const tokens = [hero, goblin];
const sidebarCalls = [];

globalThis.CONST = { CANVAS_PERFORMANCE_MODES: { LOW: 0 } };
globalThis.CONFIG = {
  Token: { objectClass: TokenMock }, Canvas: { maxZoom: 3, polygonBackends: {} }, Item: { typeLabels: { weapon: "Arma", loot: "Tesouro", consumable: "Consumível" } },
  statusEffects: [{ id: "prone", name: "Caído", img: "prone.svg" }, { id: "dead", name: "Morto", img: "dead.svg" }, { id: "hidden", name: "x", img: "y", hud: false }],
  DND5E: { abilities: { str: { label: "Força", abbreviation: "for" }, int: { label: "Inteligência", abbreviation: "int" } }, skills: { arc: { label: "Arcanismo" }, ath: { label: "Atletismo" } } }
};
globalThis.foundry = {
  utils: { isNewerVersion: (a, b) => a.localeCompare(b, undefined, { numeric: true }) > 0, getRoute: p => `/${p}`, mergeObject: () => {} },
  canvas: { placeables: { PlaceableObject: TokenMock } },
  applications: { api: { DialogV2: { prompt: o => log("prompt", o.window.title), confirm: async () => true } }, ui: { Notifications: class { notify(m, ty) { notes.push([ty, m]); return {}; } } } }
};
const notifier = new foundry.applications.ui.Notifications();
const i18n = {
  localize: k => (k.startsWith("RM.") ? lookup(k) ?? `MISSING:${k}` : (k === "ERROR.LowResolution" ? "Sua resolução {width}x{height} é baixa demais" : k)),
  format: (k, d) => i18n.localize(k).replace(/\{(\w+)\}/g, (_, x) => d[x]),
  has: k => k === "ERROR.LowResolution"
};
globalThis.game = {
  i18n, paused: false, world: { title: "Mesa" }, release: { generation: 13 },
  system: { id: "dnd5e", version: "5.1.2" },
  user: { id: "u1", isGM: false, name: "Ana", character: actor, targets: new Set() },
  actors: [actor],
  modules: Object.assign(new Map([["rpgzada-mobile", { id: "rpgzada-mobile", version: "0.5.0", active: true }]]), {
    filter(fn) { return [...this.values()].filter(fn); }
  }),
  version: "13.351",
  socket: { connected: true, handlers: {}, on(ev, fn) { (this.handlers[ev] ??= []).push(fn); }, fire(ev) { (this.handlers[ev] ?? []).forEach(f => f()); } },
  settings: {
    register: (m, k, o) => settings.set(`${m}.${k}`, o.default),
    get: (m, k) => settings.get(`${m}.${k}`),
    set: async (m, k, v) => { settings.set(`${m}.${k}`, v); return v; }
  },
  togglePause: () => {}, logOut: () => log("logout")
};
globalThis.fromUuidSync = u => (u === actor.uuid ? actor : null);
globalThis.ui = {
  notifications: { info: m => notes.push(["info", m]), warn: m => notes.push(["warn", m]), error: m => notes.push(["error", m]) },
  sidebar: { expanded: false, changeTab: (t, g) => sidebarCalls.push(["tab", t, g]), expand() { this.expanded = true; sidebarCalls.push(["expand"]); } },
  chat: { scrollBottom: () => {} }, combat: {}, actors: {}, items: {}, journal: {}, settings: {}, scenes: {}
};
globalThis.canvas = {
  ready: true, stage, dimensions: { size: 100 },
  grid: { units: "m", measurePath: ([a, b]) => ({ distance: Math.hypot(b.x - a.x, b.y - a.y) / 100 * 1.5 }) },
  app: { view: board, renderer: { events: {
    mapPositionToPoint: (p, x, y) => { p.x = x; p.y = y; },
    rootBoundary: { hitTest: (x, y) => { const wp = stage.worldTransform.applyInverse({ x, y }); return tokens.find(tk => tk.bounds.contains(wp.x, wp.y)) ?? stage; } }
  } } },
  tokens: { active: true, placeables: tokens, get controlled() { return tokens.filter(t => t._controlled); }, releaseAll: () => { tokens.forEach(t => (t._controlled = false)); log("releaseAll"); }, hud: { bind: t => log("hud", t.id), close: () => {} } },
  controls: { addChild: () => {} },
  pan({ x, y, scale }) { if (scale !== undefined) view.scale = Math.min(3, Math.max(0.25, scale)); if (x !== undefined) view.center = { x, y }; },
  animatePan: o => log("animatePan", o.x, o.y),
  ping: p => log("ping", Math.round(p.x), Math.round(p.y))
};

/* ---------------- load the module (test copy: jsdom events are never "trusted") ---------------- */
fs.mkdirSync(BUILD, { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, "scripts"))) {
  let src = fs.readFileSync(path.join(ROOT, "scripts", f), "utf8");
  src = src.replaceAll("e.isTrusted", "(e.isTrusted || e.__trusted)");
  fs.writeFileSync(path.join(BUILD, f), src);
}
await import(path.join(BUILD, "main.js"));
Hooks.call("init");
const earlyMenu = [];
Hooks.call("getActorContextOptions", { documentName: "Actor" }, earlyMenu); // Foundry builds the sidebar menus before "ready"
assert.equal(earlyMenu.length, 1, "option added even to menus built before ready");
const itemMenu = [];
Hooks.call("getDocumentDirectoryContextOptions", { documentName: "Item" }, itemMenu);
assert.equal(itemMenu.length, 0, "not added to other directories");
Hooks.call("setup");
Hooks.call("ready");
const api = game.modules.get("rpgzada-mobile").api;
assert.ok(api.state.touch && api.state.shell, "touch + mobile shell detected on a phone");
assert.ok(document.body.classList.contains("rm-mobile"));
assert.match(document.querySelector('meta[name="viewport"]').content, /user-scalable=no/);

/* ---- low-res warning suppressed, others kept ---- */
notifier.notify("Sua resolução 390x844 é baixa demais", "error");
notifier.notify("Outro erro", "error");
notifier.notify("O Foundry Virtual Tabletop requer uma janela utilizável com dimensões de 1024px por 768px ou maiores.", "error");
{
  const box = document.createElement("ol"); box.id = "notifications"; document.body.append(box);
  const q = await import(path.join(BUILD, "quiet.js"));
  q.hideLowResolutionWarning(document);
  const li = document.createElement("li"); li.className = "notification error";
  li.textContent = "Your window is 980px by 380px, at least 1024px by 768px is required"; box.append(li);
  const ok = document.createElement("li"); ok.className = "notification"; ok.textContent = "Bem-vindo"; box.append(ok);
  await new Promise(r => setTimeout(r, 10));
  assert.deepEqual([...box.children].map(e => e.textContent), ["Bem-vindo"], "warning removed from the page");
  const own = document.createElement("div"); own.id = "rm-test-card"; own.textContent = "Sem o aviso de 1024px por 768px";
  document.body.append(own); await new Promise(r => setTimeout(r, 10));
  assert.ok(own.isConnected, "the module's own windows are never removed");
  own.remove();
  box.remove();
}
assert.deepEqual(notes.filter(n => n[0] === "error").map(n => n[1]), ["Outro erro"]);

/* ---- math ---- */
const vm = await import(path.join(BUILD, "view-math.js"));
for (const s of [0.3, 1, 2.7]) {
  const anchor = { x: 523, y: -88 }, sp = { x: 77, y: 610 }, vc = { x: 200, y: 400 };
  const c = vm.centerForAnchor(anchor, sp, vc, s);
  const back = vm.worldToScreen(anchor, c, vc, s);
  assert.ok(Math.abs(back.x - sp.x) < 1e-9 && Math.abs(back.y - sp.y) < 1e-9, "anchor stays under finger");
}

/* ---- shell views ---- */
const nav = id => document.querySelector(`#rm-nav button[data-view="${id}"]`).click();
assert.equal(document.querySelectorAll("#rm-nav button").length, 5);
nav("chat");
assert.ok(document.body.classList.contains("rm-view-sidebar"));
assert.deepEqual(sidebarCalls.slice(0, 2), [["tab", "chat", "primary"], ["expand"]]);
nav("more");
const tiles = [...document.querySelectorAll("#rm-more .rm-tile span")].map(s => s.textContent);
assert.ok(tiles.includes("Atores") && !tiles.includes("Cenas"), "players don't see Scenes");
assert.ok(!document.body.innerHTML.includes("MISSING:"), "all strings translated");
document.querySelector('#rm-more [data-tab="journal"]').click();
assert.equal(sidebarCalls.at(-1)[0], "tab");
assert.equal(sidebarCalls.filter(c => c[1] === "journal").length, 1);

/* ---- chat badge ---- */
nav("map");
Hooks.call("createChatMessage", { visible: true });
Hooks.call("createChatMessage", { visible: true });
assert.equal(document.querySelector('#rm-nav [data-view="chat"] .rm-badge').textContent, "2");
nav("chat");
assert.ok(document.querySelector('#rm-nav [data-view="chat"] .rm-badge').hidden);

/* ---- sheet ---- */
nav("sheet");
const sheetEl = document.getElementById("rm-sheet");
await new Promise(r => setTimeout(r, 100));
assert.match(sheetEl.innerHTML, /Lia &lt;Elfa&gt;/, "names are escaped");
assert.match(sheetEl.querySelector(".rm-hp-value").textContent, /20\/31\+3/);
const click = sel => sheetEl.querySelector(sel).click();
const flush = () => new Promise(r => setTimeout(r, 20));
const tabNames = ["main", "tests", "actions", "spells", "items"];
for (const tab of tabNames) {
  click(`[data-action="tab"][data-tab="${tab}"]`);
  assert.ok(!sheetEl.innerHTML.includes(lookup("RM.Sheet.Error")), `tab ${tab} renders`);
  assert.ok(!sheetEl.innerHTML.includes("MISSING:"), `tab ${tab} strings`);
  assert.ok(!/undefined|NaN|\[object/.test(sheetEl.querySelector(".rm-sheet-body").textContent), `tab ${tab} has no undefined/NaN: ${sheetEl.querySelector(".rm-sheet-body").textContent.replace(/\s+/g, " ").slice(0, 300)}`);
}
click('[data-tab="tests"]'); click('[data-action="save"][data-ability="int"]'); click('[data-action="skill"][data-skill="arc"]'); click('[data-action="check"][data-ability="str"]');
click('[data-tab="actions"]'); click('[data-action="use"][data-item-id="Espada"]');
click('[data-tab="spells"]'); click('[data-action="slot"][data-key="spell1"][data-index="1"]'); click('[data-action="slot"][data-key="spell1"][data-index="3"]');
click('[data-tab="main"]'); click('[data-action="status"]'); click('[data-action="exhaustion"][data-delta="1"]'); click('[data-action="init"]');
await flush();
for (const expected of ["save:int:true", "skill:arc:true", "check:str:true", "use:Espada:true", "status:prone", "initDialog",
  `actorUpdate:{"system.spells.spell1.value":1}`, `actorUpdate:{"system.spells.spell1.value":4}`, `actorUpdate:{"system.attributes.exhaustion":2}`]) {
  assert.ok(calls.includes(expected), `expected call ${expected}\n got ${calls.join(" | ")}`);
}
// HP: 7 damage with 3 temp -> temp 0, hp 16
click('[data-action="hp-toggle"]');
sheetEl.querySelector(".rm-hp-input").value = "7";
click('[data-action="hp-apply"][data-kind="damage"]');
await flush();
assert.ok(calls.includes(`actorUpdate:{"system.attributes.hp.temp":0,"system.attributes.hp.value":16}`), calls.at(-1));
// quick roll setting skips the dialog
await game.settings.set("rpgzada-mobile", "quickRoll", true);
click('[data-tab="tests"]'); click('[data-action="skill"][data-skill="ath"]');
await flush();
assert.ok(calls.includes("skill:ath:false"));
// death saves only at 0 HP
click('[data-tab="main"]');
assert.ok(!sheetEl.querySelector(".rm-death"));
actor.system.attributes.hp.value = 0; click('[data-tab="main"]');
assert.ok(sheetEl.querySelector(".rm-death .rm-pip.bad"));
actor.system.attributes.hp.value = 16;

/* ---- map gestures ---- */
nav("map");
calls.length = 0;
let pid = 10;
const touch = (type, x, y, id) => { const e = new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: id, pointerType: "touch" }); e.__trusted = true; board.dispatchEvent(e); return e; };
const forwarded = [];
board.addEventListener("pointerdown", e => { if (e.pointerType === "mouse") forwarded.push(`down@${e.clientX},${e.clientY}`); });
board.addEventListener("pointerup", e => { if (e.pointerType === "mouse") forwarded.push(`up@${e.clientX},${e.clientY}`); });
let touchLeak = 0;
board.addEventListener("pointerdown", e => { if (e.pointerType === "touch") touchLeak++; });
const frame = () => new Promise(r => setTimeout(r, 30));

// 1) one-finger pan on empty ground keeps the grabbed point under the finger
view.center = { x: 1000, y: 1000 }; view.scale = 1;
const grabbed = stage.worldTransform.applyInverse({ x: 100, y: 100 }); // empty area
let id = pid++;
touch("pointerdown", 100, 100, id); touch("pointermove", 130, 160, id); await frame(); touch("pointermove", 180, 250, id); await frame();
let s = toScreen(grabbed);
assert.ok(Math.abs(s.x - 180) < 1e-6 && Math.abs(s.y - 250) < 1e-6, `pan anchor ${JSON.stringify(s)}`);
touch("pointerup", 180, 250, id);
assert.equal(touchLeak, 0, "raw touches never reach PIXI");
assert.equal(forwarded.length, 0, "empty-ground pan is not forwarded");

// 2) pinch zoom keeps the point between the fingers in place
view.center = { x: 1000, y: 1000 }; view.scale = 1;
const a = pid++, b = pid++;
const midWorld = stage.worldTransform.applyInverse({ x: 200, y: 300 });
touch("pointerdown", 150, 300, a); touch("pointerdown", 250, 300, b);
touch("pointermove", 100, 300, a); touch("pointermove", 300, 300, b); await frame();
assert.ok(Math.abs(view.scale - 2) < 1e-9, `scale ${view.scale}`);
s = toScreen(midWorld);
assert.ok(Math.abs(s.x - 200) < 1e-6 && Math.abs(s.y - 300) < 1e-6, "pinch anchor");
// clamped zoom still anchored
touch("pointermove", -400, 300, a); touch("pointermove", 800, 300, b); await frame();
assert.equal(view.scale, 3);
s = toScreen(midWorld);
assert.ok(Math.abs(s.x - 200) < 1e-6, "anchored at max zoom");
touch("pointerup", -400, 300, a); touch("pointermove", 820, 300, b); touch("pointerup", 820, 300, b);
assert.equal(view.scale, 3, "lifting one finger doesn't pan");

// 3) tap on my token is forwarded to Foundry as a mouse click
view.center = { x: 1000, y: 1000 }; view.scale = 1;
const heroScreen = toScreen(hero.center);
id = pid++;
touch("pointerdown", heroScreen.x, heroScreen.y, id); touch("pointerup", heroScreen.x, heroScreen.y, id);
assert.deepEqual(forwarded.slice(-2), [`down@${heroScreen.x},${heroScreen.y}`, `up@${heroScreen.x},${heroScreen.y}`]);
// double tap opens the mobile sheet
id = pid++;
touch("pointerdown", heroScreen.x, heroScreen.y, id); touch("pointerup", heroScreen.x, heroScreen.y, id);
assert.ok(document.body.classList.contains("rm-view-sheet"), "double tap opens the sheet");
nav("map");

// 4) tap on empty ground moves the selected token (snapped to the grid)
hero._controlled = true;
id = pid++;
const dest = toScreen({ x: 1420, y: 1230 });
touch("pointerdown", dest.x, dest.y, id); touch("pointerup", dest.x, dest.y, id);
await flush();
assert.ok(!calls.some(c => c.startsWith("move:")), "first tap only previews");
const moveBar = document.getElementById("rm-move-confirm");
assert.ok(!moveBar.hidden);
assert.equal(moveBar.querySelector(".rm-move-text").textContent, "Mover 6.7 m");
id = pid++;
touch("pointerdown", dest.x + 5, dest.y + 5, id); touch("pointerup", dest.x + 5, dest.y + 5, id); // same cell again
await flush();
assert.ok(calls.includes("move:heroTok:1400:1200:api"), calls.join(" | "));
assert.ok(moveBar.hidden, "bar gone after moving");
// preview then the Move button
const dest2 = toScreen({ x: 1620, y: 1230 });
id = pid++; touch("pointerdown", dest2.x, dest2.y, id); touch("pointerup", dest2.x, dest2.y, id);
await flush();
moveBar.querySelector('[data-action="confirm"]').click(); await flush();
assert.ok(calls.includes("move:heroTok:1600:1200:api"));
// preview then cancel
id = pid++; touch("pointerdown", dest2.x + 200, dest2.y, id); touch("pointerup", dest2.x + 200, dest2.y, id);
await flush();
moveBar.querySelector('[data-action="cancel"]').click();
assert.ok(moveBar.hidden);
// ... and not when tap-to-move is off
document.querySelector('#rm-fabs [data-action="tapmove"]').click();
id = pid++;
touch("pointerdown", dest.x - 300, dest.y + 100, id); touch("pointerup", dest.x - 300, dest.y + 100, id); // empty ground
await flush();
assert.ok(calls.includes("releaseAll"));
assert.equal(settings.get("rpgzada-mobile.tapToMove"), "off");

// 5) long press: empty ground pings, enemy token gets targeted
id = pid++;
touch("pointerdown", 50, 700, id); await new Promise(r => setTimeout(r, 650)); touch("pointerup", 50, 700, id);
assert.ok(calls.some(c => c.startsWith("ping")));
const gobScreen = toScreen(goblin.center);
id = pid++;
touch("pointerdown", gobScreen.x, gobScreen.y, id); await new Promise(r => setTimeout(r, 700)); touch("pointerup", gobScreen.x, gobScreen.y, id);
assert.ok(calls.includes("target:gob:true"), calls.join(" | "));
// my token: quick panel (bars, conditions, HUD)
const hs = toScreen(hero.center);
id = pid++;
touch("pointerdown", hs.x, hs.y, id); await new Promise(r => setTimeout(r, 700)); touch("pointerup", hs.x, hs.y, id);
const panel = document.getElementById("rm-token-panel");
assert.ok(!panel.hidden, "quick panel open");
assert.equal(panel.querySelector(".rm-bar-label").textContent, "HP");
assert.equal(panel.querySelector(".rm-bar-value input").value, "16");
panel.querySelector('[data-delta="-5"]').click(); await flush();
assert.ok(calls.includes("bar:attributes.hp:-5:true:true"), calls.join(" | "));
const hpInput = panel.querySelector(".rm-bar-value input"); hpInput.value = "20";
hpInput.dispatchEvent(new w.Event("change", { bubbles: true })); await flush();
assert.ok(calls.includes("bar:attributes.hp:20:false:true"));
panel.querySelector('[data-action="hud"]').click();
assert.ok(calls.includes("hud:heroTok"));
assert.ok(panel.hidden);

// 6) a second finger during a token drag cancels it (right-click) and releases at the start
let ctx = 0; board.addEventListener("contextmenu", () => ctx++);
forwarded.length = 0;
const f1 = pid++, f2 = pid++;
touch("pointerdown", hs.x, hs.y, f1); touch("pointermove", hs.x + 60, hs.y, f1); touch("pointerdown", hs.x + 200, hs.y + 200, f2);
assert.equal(ctx, 1);
assert.deepEqual(forwarded, [`down@${hs.x},${hs.y}`, `up@${hs.x},${hs.y}`]);
touch("pointerup", hs.x + 60, hs.y, f1); touch("pointerup", hs.x + 200, hs.y + 200, f2);

// 7) measure tool
document.querySelector('#rm-fabs [data-action="measure"]').click();
const m1 = toScreen({ x: 1000, y: 2000 }), m2 = toScreen({ x: 1400, y: 2000 });
id = pid++; touch("pointerdown", m1.x, m1.y, id); touch("pointerup", m1.x, m1.y, id);
id = pid++; touch("pointerdown", m2.x, m2.y, id); touch("pointerup", m2.x, m2.y, id);
await flush();
assert.ok(notes.some(n => n[1] === "Distância: 6 m"), JSON.stringify(notes.slice(-3)));

/* ---- roll card ---- */
nav("map");
Hooks.call("createChatMessage", { visible: true, isContentVisible: true, alias: "Lia", flavor: "<b>Ataque</b> com espada", rolls: [{ total: 17, formula: "1d20+3" }] });
const toast = document.getElementById("rm-roll-toast");
assert.ok(toast.classList.contains("show"));
assert.equal(toast.querySelector(".rm-roll-total").textContent, "17");
assert.equal(toast.querySelector("small").textContent, "Ataque com espada");
toast.click();
assert.ok(document.body.classList.contains("rm-view-sidebar"), "card opens the chat");
assert.ok(!toast.classList.contains("show"));
nav("map");

/* ---- other systems: Ficha opens the system sheet ---- */
calls.length = 0;
game.system.id = "projectfu";
nav("sheet");
assert.ok(calls.includes("fullsheet"), "system sheet opened");
assert.ok(document.body.classList.contains("rm-view-map"), "stays on the map");
game.system.id = "dnd5e";

/* ---- chat box: no keyboard unless tapped ---- */
{
  const form = document.createElement("form"); form.className = "chat-form";
  const ta = document.createElement("textarea"); ta.id = "chat-message"; form.append(ta);
  const dice = document.createElement("button"); dice.type = "button"; dice.textContent = "d20"; form.append(dice);
  document.getElementById("sidebar").append(form);
  dice.addEventListener("click", () => { ta.value += "1d20"; ta.focus(); }); // like a dice tray
  dice.click();
  assert.equal(document.activeElement, ta);
  assert.equal(ta.getAttribute("inputmode"), "none", "dice buttons don't open the keyboard");
  ta.blur(); await new Promise(r => setTimeout(r, 5));
  ta.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
  ta.focus();
  assert.equal(ta.getAttribute("inputmode"), "text", "tapping the box opens the keyboard");
  ta.blur(); await new Promise(r => setTimeout(r, 5));
  assert.equal(ta.getAttribute("inputmode"), "none", "back to quiet after leaving");
  form.remove();
}
{ // v14: the chat box is a ProseMirror editor (contenteditable), not a textarea
  const form = document.createElement("form"); form.className = "chat-form";
  const pm = document.createElement("div"); pm.id = "chat-message";
  const ed = document.createElement("div"); ed.className = "ProseMirror"; ed.setAttribute("contenteditable", "true"); ed.tabIndex = 0;
  const para = document.createElement("p"); ed.append(para); pm.append(ed); form.append(pm);
  const dice = document.createElement("button"); dice.type = "button"; form.append(dice);
  document.getElementById("sidebar").append(form);
  dice.addEventListener("click", () => ed.focus());
  dice.click();
  assert.equal(ed.getAttribute("inputmode"), "none", "v14: dice don't open the keyboard");
  ed.blur(); await new Promise(r => setTimeout(r, 5));
  para.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
  ed.focus();
  assert.equal(ed.getAttribute("inputmode"), "text", "v14: tapping the editor opens the keyboard");
  form.remove();
}
{ // v14: CONFIG.statusEffects keyed by id
  const util = await import(path.join(BUILD, "util.js"));
  const saved = CONFIG.statusEffects;
  CONFIG.statusEffects = { prone: { name: "Caído", img: "p.svg" }, dead: { name: "Morto", img: "d.svg" }, secret: { name: "x", img: "y", hud: false } };
  assert.deepEqual(util.statusEffectList().map(s => s.id), ["prone", "dead"]);
  const proxied = new Proxy([...saved], { get: (t, k) => (k in t ? t[k] : t.find(e => e.id === k)) });
  CONFIG.statusEffects = proxied;
  assert.deepEqual(util.statusEffectList().map(s => s.id), ["prone", "dead"]);
  CONFIG.statusEffects = saved;
}
{ // one broken feature doesn't stop the others
  const util = await import(path.join(BUILD, "util.js"));
  assert.equal(util.attempt("boom", () => { throw new Error("x"); }), undefined);
  assert.equal(util.attempt("ok", () => 7), 7);
}
assert.equal(document.documentElement.style.getPropertyValue("--rm-zoom"), "0.85", "auto scale for a 390px-wide phone");

/* ---- graphics quality page ---- */
nav("more");
const more = document.getElementById("rm-more");
const tileText = [...more.querySelectorAll(".rm-tile span")].map(e => e.textContent);
assert.ok(tileText.includes("Qualidade gráfica: Alta"), tileText.join(" | "));
more.querySelector('[data-action="graphics"]').click();
assert.ok(more.querySelector(".rm-page-head h2").textContent === "Qualidade gráfica");
assert.ok(more.querySelector(".rm-apply").disabled, "nothing to apply yet");
more.querySelector('[data-preset="max"]').click();
more.querySelector('[data-fps="45"]').click();
assert.ok(!more.querySelector(".rm-apply").disabled);
assert.ok(more.querySelector('[data-preset="max"]').classList.contains("on"));
more.querySelector(".rm-apply").click();
await flush();
assert.equal(settings.get("core.performanceMode"), 3);
assert.equal(settings.get("core.maxFPS"), 45);
assert.equal(settings.get("core.pixelRatioResolutionScaling"), true);
more.querySelector('[data-action="back"]')?.click();

/* ---- manual scale on top of the automatic one ---- */
nav("more");
more.querySelector('[data-action="scale-up"]').click(); await flush();
more.querySelector('[data-action="scale-up"]').click(); await flush();
assert.equal(settings.get("rpgzada-mobile.uiScaleAdjust"), 1.1);
const css = document.documentElement.style;
assert.equal(css.getPropertyValue("--rm-ui"), "1.1");
assert.equal(css.getPropertyValue("--rm-zoom"), "0.935", "auto 85% x manual 110%");
assert.equal(more.querySelector(".rm-scale-value b").textContent, "110%");
more.querySelector('[data-action="scale-reset"]').click(); await flush();
assert.equal(css.getPropertyValue("--rm-zoom"), "0.85");

/* ---- what's new ---- */
{
  const changelog = JSON.parse(fs.readFileSync(path.join(ROOT, "changelog.json"), "utf8"));
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "module.json"), "utf8"));
  assert.equal(changelog[0].version, manifest.version, "changelog.json has the news of the version in module.json (first entry)");
  for (const e of changelog) assert.ok(e.pt?.length && e.en?.length, `news of ${e.version} in pt and en`);
  const wn = await import(path.join(BUILD, "whats-new.js"));
  const log2 = [{ version: "0.8.0" }, { version: "0.7.0" }, { version: "0.6.2" }, { version: "0.6.1" }, { version: "0.5.0" }];
  assert.deepEqual(wn.pickEntries(log2, "0.7.0", null).map(e => e.version), ["0.7.0"], "no record yet: this version only");
  assert.deepEqual(wn.pickEntries(log2, "0.7.0", "0.6.1").map(e => e.version), ["0.7.0", "0.6.2"], "everything since the last seen");
  assert.deepEqual(wn.pickEntries(log2, "0.7.0", "0.7.0"), []);
  assert.deepEqual(wn.pickEntries(log2, "0.7.0", "0.4.0").map(e => e.version), ["0.7.0", "0.6.2", "0.6.1"], "at most 3");

  game.modules.get("rpgzada-mobile").version = manifest.version;
  game.i18n.lang = "pt-BR";
  Object.defineProperty(globalThis, "fetch", { value: async () => ({ ok: true, json: async () => changelog }), configurable: true, writable: true });
  localStorage.removeItem("rpgzada-mobile.seenVersion");
  await wn.showWhatsNew();

  const news = document.getElementById("rm-news");
  assert.ok(news, "shown after an update");
  assert.equal(news.querySelector("h2").textContent, "Novidades!");
  assert.equal(news.querySelectorAll("li").length, changelog[0].pt.length);
  news.querySelector(".rm-news-ok").click();
  assert.ok(!document.getElementById("rm-news"), "closed");
  assert.equal(localStorage.getItem("rpgzada-mobile.seenVersion"), manifest.version);
  await wn.showWhatsNew();
  assert.ok(!document.getElementById("rm-news"), "only once");
  nav("more");
  document.querySelector('#rm-more [data-action="news"]').click();
  await flush();
  assert.ok(document.getElementById("rm-news"), "can be reopened from More");
  document.querySelector("#rm-news .rm-news-ok").click();
}

/* ---- put an actor on the map ---- */
{
  game.actors.get = id => game.actors.find(a => a.id === id);
  game.user.can = () => true;
  CONST.GRID_SNAPPING_MODES = { TOP_LEFT_VERTEX: 16 };
  canvas.grid.type = 1;
  canvas.grid.getSnappedPoint = p => ({ x: Math.round(p.x / 100) * 100, y: Math.round(p.y / 100) * 100 });
  canvas.scene = { createEmbeddedDocuments: async (type, docs) => log("create", type, docs[0].x, docs[0].y) };
  actor.getTokenDocument = async () => ({ width: 1, height: 1, updateSource(d) { Object.assign(this, d); }, toObject() { return { x: this.x, y: this.y }; } });
  const options = [];
  Hooks.call("getActorContextOptions", null, options);
  assert.equal(options[0].name, "Colocar no mapa");
  const li = document.createElement("li"); li.dataset.entryId = "hero";
  assert.ok(options[0].condition(li));
  nav("more");
  options[0].callback(li);
  assert.ok(document.body.classList.contains("rm-view-map"), "back to the map");
  const bar = document.getElementById("rm-place-bar");
  assert.ok(!bar.hidden);
  assert.equal(bar.querySelector(".rm-move-text").textContent, "Toque no mapa onde colocar Lia <Elfa>");
  const spot = toScreen({ x: 2040, y: 2260 });
  const pidp = 5000;
  touch("pointerdown", spot.x, spot.y, pidp); touch("pointerup", spot.x, spot.y, pidp);
  await flush();
  assert.ok(calls.includes("create:Token:2000:2200"), calls.slice(-3).join(" | "));
  assert.ok(bar.hidden, "bar closes after placing");
  // no permission: warning instead
  game.user.can = () => false;
  assert.equal(options[0].condition(li), false, "option hidden without permission");
  game.user.can = () => true;
}

/* ---- native drag out of the sidebar reveals the map ---- */
{
  const item = document.createElement("li"); item.setAttribute("draggable", "true");
  document.getElementById("sidebar").append(item);
  const ds = new w.Event("dragstart", { bubbles: true }); ds.__trusted = true; item.dispatchEvent(ds);
  assert.ok(document.body.classList.contains("rm-dragging-out"));
  const de = new w.Event("dragend", { bubbles: true }); de.__trusted = true; item.dispatchEvent(de);
  assert.ok(!document.body.classList.contains("rm-dragging-out"));
  item.remove();
}

/* ---- select several tokens and add them to combat ---- */
{
  nav("map");
  CONFIG.Token.documentClass = { createCombatants: async docs => log("combatants", docs.map(d => d.id).join(",")) };
  hero.document.id = "heroTok"; goblin.document.id = "gob";
  hero.controlled = false; goblin.controlled = false;
  for (const tk of [hero, goblin]) {
    tk.control = function () { this.controlled = true; this._controlled = true; Hooks.call("controlToken", this, true); };
    tk.release = function () { this.controlled = false; this._controlled = false; Hooks.call("controlToken", this, false); };
  }
  canvas.tokens.releaseAll();
  document.querySelector('#rm-fabs [data-action="select"]').click();
  const sel = document.getElementById("rm-select-bar");
  assert.ok(sel && !sel.hidden, "selection bar");
  assert.ok(sel.querySelector('[data-action="combat"]').disabled, "nothing selected yet");
  const tapAt = async wpt => { const p = toScreen(wpt); const id = 7000 + Math.floor(Math.random() * 1000); touch("pointerdown", p.x, p.y, id); touch("pointerup", p.x, p.y, id); await flush(); };
  await tapAt(hero.center);
  goblin.isOwner = true; // GM-like: owns the goblin too
  await tapAt(goblin.center);
  assert.equal(sel.querySelector(".rm-move-text").textContent, "2 selecionado(s)");
  sel.querySelector('[data-action="combat"]').click(); await flush();
  assert.ok(calls.includes("combatants:heroTok,gob"), calls.slice(-3).join(" | "));
  await tapAt(hero.center); // tap again: deselect
  assert.equal(sel.querySelector(".rm-move-text").textContent, "1 selecionado(s)");
  goblin.isOwner = false;
  sel.querySelector('[data-action="done"]').click();
  assert.ok(sel.hidden, "bar closes with the tool");
  canvas.tokens.releaseAll();
}

/* ---- "your turn" panel ---- */
game.combat = { started: true, round: 3, combatant: { name: "Lia", actor, isOwner: true }, nextTurn: async () => log("nextTurn") };
Hooks.call("updateCombat", game.combat, { turn: 2 });
const turn = document.getElementById("rm-turn");
assert.ok(turn && !turn.hidden);
assert.match(turn.textContent, /Sua vez!/);
assert.match(turn.textContent, /Rodada 3/);
turn.querySelector('[data-action="end"]').click(); await flush();
assert.ok(calls.includes("nextTurn"));
game.combat.combatant = { name: "Goblin", isOwner: false };
Hooks.call("updateCombat", game.combat, { turn: 3 });
assert.ok(turn.hidden, "hidden on someone else's turn");

/* ---- whisper alert ---- */
nav("map");
Hooks.call("createChatMessage", { visible: true, whisper: ["u1"], author: { id: "gm", name: "Mestre" }, content: "<p>Você ouve passos…</p>", rolls: [] });
const card = document.getElementById("rm-roll-toast");
assert.equal(card.querySelector("b").textContent, "Mensagem privada de Mestre");
assert.equal(card.querySelector("small").textContent, "Você ouve passos…");

/* ---- image viewer ---- */
Hooks.call("renderImagePopout", { options: { src: "worlds/x/mapa.webp", window: { title: "Mapa da cidade" } }, close: () => log("popout-closed") });
await flush();
const viewer = document.getElementById("rm-viewer");
assert.ok(viewer && !viewer.hidden);
assert.match(viewer.querySelector("img").src, /mapa\.webp$/);
assert.equal(viewer.querySelector(".rm-viewer-title").textContent, "Mapa da cidade");
assert.ok(calls.includes("popout-closed"), "Foundry's small popout is closed");
viewer.querySelector('[data-action="close"]').click();
assert.ok(viewer.hidden);

/* ---- reconnecting ---- */
game.socket.fire("disconnect");
await new Promise(r => setTimeout(r, 1700));
assert.ok(!document.getElementById("rm-reconnect").hidden, "overlay after a real drop");
game.socket.fire("connect");
assert.ok(document.getElementById("rm-reconnect").hidden);

/* ---- diagnostics ---- */
nav("more");
document.querySelector('#rm-more [data-action="diag"]').click();
const report = document.querySelector("#rm-more .rm-report").textContent;
assert.match(report, /Foundry: 13\.351/);
assert.match(report, /Sistema: dnd5e 5\.1\.2/);
assert.ok(!report.includes("mesa.example") && !report.includes("Mesa"), "no server address or world name");
console.error(new Error("falha de teste em https://mesa.example/x"));
document.querySelector('#rm-more [data-action="back"]').click();
document.querySelector('#rm-more [data-action="diag"]').click();
const report2 = document.querySelector("#rm-more .rm-report").textContent;
assert.match(report2, /falha de teste/);
assert.ok(!report2.includes("mesa.example"), "host stripped from errors");

/* ---- HTML long-press: context menu and drag & drop ---- */
const T = (type, el, x, y) => { const e = new w.Event(type, { bubbles: true, cancelable: true }); const pt = { clientX: x, clientY: y, target: el }; e.touches = type === "touchend" ? [] : [pt]; el.dispatchEvent(e); return e; };
const li = document.createElement("li"); li.className = "directory-item"; li.setAttribute("draggable", "true"); li.textContent = "Goblin";
document.getElementById("sidebar-content").append(li);
const dropZone = document.createElement("div"); document.body.append(dropZone);
document.elementFromPoint = () => dropZone;
const seen = [];
li.addEventListener("dragstart", e => { e.dataTransfer.setData("text/plain", '{"type":"Actor"}'); seen.push("dragstart"); });
dropZone.addEventListener("drop", e => seen.push("drop:" + e.dataTransfer.getData("text/plain")));
li.addEventListener("contextmenu", () => seen.push("ctx-li"));
// quick swipe = scroll, nothing fired
T("touchstart", li, 10, 10); T("touchmove", li, 10, 60); T("touchend", li, 10, 60);
await new Promise(r => setTimeout(r, 600));
assert.deepEqual(seen, []);
// hold then move = drag & drop
T("touchstart", li, 10, 10); await new Promise(r => setTimeout(r, 560));
const mv = T("touchmove", li, 40, 80); T("touchmove", li, 90, 200); T("touchend", li, 90, 200);
assert.ok(mv.defaultPrevented, "no scroll while dragging");
assert.deepEqual(seen, ["dragstart", 'drop:{"type":"Actor"}']);
assert.ok(!document.getElementById("rm-drag-ghost"), "ghost removed");
// hold without moving = right click
T("touchstart", li, 10, 10); await new Promise(r => setTimeout(r, 560)); T("touchend", li, 10, 10);
assert.equal(seen.at(-1), "ctx-li");
// a non-draggable element gets the right click while still held
const msg = document.createElement("div"); document.body.append(msg); let ctx2 = 0; msg.addEventListener("contextmenu", () => ctx2++);
T("touchstart", msg, 5, 5); await new Promise(r => setTimeout(r, 560));
assert.equal(ctx2, 1); T("touchend", msg, 5, 5);

/* ---- phone detection ---- */
const cfg = await import(path.join(BUILD, "config.js"));
const setUA = ua => Object.defineProperty(w.navigator, "userAgent", { value: ua, configurable: true });
const realMM = w.matchMedia;
w.matchMedia = globalThis.matchMedia = q => ({ matches: q.includes("fine") }); // Galaxy with S Pen: precise pointer reported
setUA("Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36");
assert.equal(cfg.shouldUseMobileShell(), true, "Android phone reporting a fine pointer still gets the mobile layout");
setUA("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36");
globalThis.screen.width = 1920; globalThis.screen.height = 1080;
assert.equal(cfg.shouldUseMobileShell(), false, "desktop keeps the normal interface");
await game.settings.set("rpgzada-mobile", "mode", "on");
assert.equal(cfg.shouldUseMobileShell(), true, "forced on");
globalThis.screen.width = 390; globalThis.screen.height = 844;
await game.settings.set("rpgzada-mobile", "mode", "auto");
w.matchMedia = globalThis.matchMedia = realMM;

/* ---- full screen + landscape card ---- */
let locked = null;
Object.defineProperty(w.screen, "orientation", { value: { lock: async o => { locked = o; } }, configurable: true });
document.documentElement.requestFullscreen = async () => {
  Object.defineProperty(document, "fullscreenElement", { value: document.documentElement, configurable: true });
  document.dispatchEvent(new w.Event("fullscreenchange"));
};
Hooks.call("i18nInit");
const gate = document.getElementById("rm-gate");
assert.ok(gate && !gate.hidden, "card shown");
assert.equal(gate.querySelector(".rm-gate-go").textContent, "Jogar em tela cheia");
await new Promise(r => setTimeout(r, 800)); // let the long-press click guard from the tests above expire
gate.querySelector(".rm-gate-go").click();
await flush();
assert.equal(locked, "landscape");
assert.ok(gate.hidden, "card hidden once full screen");
Object.defineProperty(document, "fullscreenElement", { value: null, configurable: true });
document.dispatchEvent(new w.Event("fullscreenchange"));
assert.ok(!gate.hidden, "card comes back after leaving full screen");
gate.querySelector(".rm-gate-skip").click();
assert.ok(gate.hidden, "can be dismissed");

/* ---- landscape sheet structure ---- */
nav("sheet"); await new Promise(r => setTimeout(r, 100));
assert.ok(document.querySelector("#rm-sheet > .rm-sheet-side > .rm-stats"), "summary column");
assert.ok(document.querySelector("#rm-sheet > .rm-sheet-body"), "content column");

// Optional snapshots of the rendered layout, for a look in a real browser (SNAP=1 npm test)
if (process.env.SNAP) {
  const css = ["mobile.css", "gate.css"].map(f => fs.readFileSync(path.join(ROOT, "styles", f), "utf8")).join("\n");
  document.getElementById("rm-gate")?.setAttribute("hidden", "");
  for (const view of ["sheet", "more", "map", "graphics", "panels", "diag"]) {
    nav(view === "graphics" || view === "diag" ? "more" : view === "panels" ? "map" : view);
    if (view === "graphics") document.querySelector('#rm-more [data-action="graphics"]').click();
    if (view === "diag") document.querySelector('#rm-more [data-action="diag"]').click();
    if (view === "panels") {
      game.combat.combatant = { name: "Lia", actor, isOwner: true };
      Hooks.call("updateCombat", game.combat, { turn: 1 });
      api.state.canvasTouch.tapMove = true;
      hero._controlled = true;
      const p1 = toScreen({ x: 900, y: 1300 });
      touch("pointerdown", p1.x, p1.y, 999); touch("pointerup", p1.x, p1.y, 999);
      api.shell.tokenPanel.open(hero);
    }
    await new Promise(r => setTimeout(r, 100));
    const page = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
      <link rel="stylesheet" href="/fa/package/css/all.min.css">
      <style>${css} body{margin:0;background:#2b3a2b;font-family:system-ui}</style></head>
      <body class="${document.body.className}">${document.body.innerHTML.replace(/<canvas[^>]*><\/canvas>/, "")}</body></html>`;
    fs.writeFileSync(path.join(BUILD, `snap-${view}.html`), page);
  }
}

console.log("ALL TESTS PASSED");
process.exit(0);
