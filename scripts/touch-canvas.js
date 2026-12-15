import { MODULE_ID, t, vibrate, dist, safely, setting } from "./util.js";
import { centerForAnchor, pinchScale, midpoint } from "./view-math.js";
import { addToCombat, startCombat } from "./combat.js";

const TAP_SLOP = 10;        // px a finger may wander and still count as a tap
const LONG_PRESS_MS = 550;
const DOUBLE_TAP_MS = 350;

/**
 * Touch handling for the map (the <canvas id="board">).
 *
 * Every real touch on the board is stopped at window level, in the capture phase, before PIXI
 * sees it. This listener is registered during "init", before Foundry creates PIXI, so it always
 * runs first. Then one of two things happens:
 *  - "forward": the finger landed on something interactive (token, door, note) or a non-token layer
 *    is active (GM drawing walls, templates...). The touch is re-sent as a mouse, so everything
 *    Foundry does with a mouse (select, drag with ruler, open doors, draw) works as is.
 *  - "own": the finger landed on empty map. We handle pan, tap (move token / deselect) and long-press (ping).
 * Two fingers always pinch-zoom and pan, cancelling a forwarded drag if needed.
 *
 * Pens (Apple Pencil, S Pen) are left alone and behave like a mouse.
 */
export class CanvasTouch {
  constructor() {
    this.pointers = new Map();     // pointerId -> {id, x, y, sx, sy, t}
    this.mode = "idle";            // idle | forward | pan-pending | pan | pinch | tool | consumed | blocked
    this.down = null;              // {p, hit} for the first finger
    this.pinch = null;
    this.tool = null;              // null | "target" | "measure"
    this._tapMove = null;          // cached "tap empty map to move my token" preference
    this.longTimer = null;
    this.lastTap = { time: 0, token: null };
    this.frame = null;
    this.frameFn = null;
    this.measureStart = null;
    this.drawing = null;
    this.onToolChange = null;      // set by the shell to refresh its buttons
    this.onOpenSheet = null;       // set by the shell: open the mobile sheet for an actor
    this.onTokenMenu = null;       // set by the shell: quick panel for a token (long press)
    this.pendingMove = null;       // tap-to-move preview waiting for confirmation
    this.placing = null;           // actor waiting for a tap on the map to become a token

    const handler = e => this.#handle(e);
    for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel"]) {
      window.addEventListener(type, handler, { capture: true, passive: false });
    }
  }

  /** Tap-to-move: on for players, off for the GM, unless changed on the map buttons. */
  get tapMove() {
    if (this._tapMove === null) {
      const pref = setting("tapToMove");
      this._tapMove = pref ? pref === "on" : !game.user?.isGM;
    }
    return this._tapMove;
  }

  set tapMove(value) {
    this._tapMove = !!value;
    game.settings.set(MODULE_ID, "tapToMove", value ? "on" : "off");
  }

  get board() {
    return canvas?.ready ? canvas.app?.view : null;
  }

  setTool(tool) {
    this.cancelMove();
    this.tool = this.tool === tool ? null : tool;
    this.#clearMeasure();
    this.updateSelectBar();
    this.onToolChange?.();
  }

  /* -------------------------------------------- */
  /*  Select several tokens                       */
  /* -------------------------------------------- */

  /** Bar shown in "select" mode: how many are selected, add them to combat, start the combat. */
  updateSelectBar() {
    if (this.tool !== "select") {
      if (this.selectBar) this.selectBar.hidden = true;
      return;
    }
    if (!this.selectBar) {
      const el = document.createElement("div");
      el.id = "rm-select-bar";
      el.hidden = true;
      el.addEventListener("click", ev => {
        const action = ev.target.closest("[data-action]")?.dataset.action;
        const selected = canvas.tokens?.controlled ?? [];
        if (action === "combat") safely(() => addToCombat(selected)).then(() => this.updateSelectBar());
        else if (action === "start") safely(() => startCombat()).then(() => this.updateSelectBar());
        else if (action === "all") {
          for (const tk of canvas.tokens.placeables) if (tk.visible && tk.isOwner) tk.control({ releaseOthers: false });
        }
        else if (action === "done") this.setTool("select");
      });
      document.body.append(el);
      this.selectBar = el;
    }
    const count = canvas.tokens?.controlled?.length ?? 0;
    const combat = game.combat;
    const canStart = game.user.isGM && combat && !combat.started && (combat.combatants?.size ?? 0) > 0;
    this.selectBar.innerHTML = `
      <i class="fa-solid fa-object-group"></i>
      <span class="rm-move-text">${t("Map.Selected", { count })}</span>
      <button type="button" class="rm-btn" data-action="all" aria-label="${t("Map.SelectAll")}"><i class="fa-solid fa-check-double"></i></button>
      <button type="button" class="rm-btn ${count ? "primary" : ""}" data-action="combat" ${count ? "" : "disabled"}>
        <i class="fa-solid fa-shield-halved"></i> ${t("Map.AddToCombat")}</button>
      ${canStart ? `<button type="button" class="rm-btn primary" data-action="start"><i class="fa-solid fa-play"></i> ${t("Map.StartCombat")}</button>` : ""}
      <button type="button" class="rm-btn" data-action="done" aria-label="${t("Map.Done")}"><i class="fa-solid fa-check"></i></button>`;
    this.selectBar.hidden = false;
  }

  /* -------------------------------------------- */
  /*  Event routing                               */
  /* -------------------------------------------- */

  #handle(e) {
    const board = this.board;
    if (!board || !e.isTrusted || e.pointerType !== "touch" || e.target !== board) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    try {
      if (e.type === "pointerdown") this.#onDown(e);
      else if (e.type === "pointermove") this.#onMove(e);
      else this.#onUp(e, e.type === "pointercancel");
    } catch (err) {
      console.error("rpgzada-mobile | touch error", err);
      this.#reset();
    }
  }

  /** Send a mouse-type copy of a touch to the board, for Foundry/PIXI to handle. */
  #emit(type, pt, { button = 0, buttons = 1 } = {}) {
    const board = this.board;
    if (!board) return;
    board.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, composed: true, view: window,
      clientX: pt.x, clientY: pt.y, screenX: pt.x, screenY: pt.y,
      pointerId: 1, pointerType: "mouse", isPrimary: true,
      button, buttons, pressure: buttons ? 0.5 : 0
    }));
  }

  #onDown(e) {
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() };
    this.pointers.set(p.id, p);
    if (this.pointers.size === 1) this.#firstDown(p);
    else if (this.pointers.size === 2) this.#startPinch();
    // a third finger or more is ignored
  }

  #firstDown(p) {
    this.#clearLong();
    const hit = this.#pick(p);
    this.down = { p, hit };
    const tokenLayer = !!canvas.tokens?.active;

    if ((this.tool && tokenLayer) || this.placing) {
      this.mode = "tool";
      return;
    }

    if (!tokenLayer || hit.placeable) {
      this.mode = "forward";
      this.#emit("pointermove", p, { button: -1, buttons: 0 }); // hover first, Foundry expects it
      this.#emit("pointerdown", p);
      if (hit.token) this.longTimer = setTimeout(() => this.#longPressToken(hit.token), LONG_PRESS_MS);
      return;
    }

    this.mode = "pan-pending";
    this.longTimer = setTimeout(() => this.#longPressEmpty(), LONG_PRESS_MS);
  }

  #onMove(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    const isFirst = this.down?.p === p;
    const moved = dist(p, { x: p.sx, y: p.sy }) > TAP_SLOP;
    if (moved && isFirst) this.#clearLong();

    switch (this.mode) {
      case "forward":
        if (isFirst) this.#emit("pointermove", p, { buttons: 1 });
        break;
      case "pan-pending":
        if (!moved) break;
        this.mode = "pan";
        this.panAnchor = this.#toWorld({ x: p.sx, y: p.sy });
      // falls through
      case "pan":
        if (isFirst) this.#schedule(() => this.#panTo(this.panAnchor, p, canvas.stage.scale.x));
        break;
      case "pinch":
        this.#schedule(() => this.#updatePinch());
        break;
    }
  }

  #onUp(e, cancelled) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    this.pointers.delete(p.id);
    const isFirst = this.down?.p === p;
    const tap = !cancelled && dist(p, { x: p.sx, y: p.sy }) <= TAP_SLOP && performance.now() - p.t < LONG_PRESS_MS;

    switch (this.mode) {
      case "forward":
        if (!isFirst) break;
        if (cancelled) this.#releaseAtStart();
        else this.#emit("pointerup", p, { button: 0, buttons: 0 });
        if (tap) this.#tapToken(this.down.hit.token);
        break;
      case "pan-pending":
        if (isFirst && tap) safely(() => this.#tapEmpty(p));
        break;
      case "tool":
        if (isFirst && tap) safely(() => this.#toolTap(p));
        break;
      case "pinch":
        if (this.pointers.size === 1) this.mode = "blocked"; // wait for the last finger, no jump
        break;
    }

    if (this.pointers.size === 0) this.#reset();
  }

  #reset() {
    this.#clearLong();
    this.pointers.clear();
    this.mode = "idle";
    this.down = null;
    this.pinch = null;
  }

  #clearLong() {
    clearTimeout(this.longTimer);
    this.longTimer = null;
  }

  #schedule(fn) {
    this.frameFn = fn;
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = null;
      const f = this.frameFn;
      this.frameFn = null;
      f?.();
    });
  }

  /* -------------------------------------------- */
  /*  Pan and pinch                               */
  /* -------------------------------------------- */

  #boardRect() {
    return this.board.getBoundingClientRect();
  }

  #toWorld(clientPt) {
    const r = this.#boardRect();
    return canvas.stage.worldTransform.applyInverse(new PIXI.Point(clientPt.x - r.left, clientPt.y - r.top));
  }

  /** Pan (and zoom) so that `anchor` (world) sits under the finger at `clientPt`. */
  #panTo(anchor, clientPt, scale) {
    const r = this.#boardRect();
    const viewCenter = { x: r.width / 2, y: r.height / 2 };
    const screenPt = { x: clientPt.x - r.left, y: clientPt.y - r.top };
    let c = centerForAnchor(anchor, screenPt, viewCenter, scale);
    canvas.pan({ x: c.x, y: c.y, scale });
    const actual = canvas.stage.scale.x; // Foundry clamps the zoom: recompute with the real value
    if (Math.abs(actual - scale) > 1e-4) {
      c = centerForAnchor(anchor, screenPt, viewCenter, actual);
      canvas.pan({ x: c.x, y: c.y, scale: actual });
    }
  }

  #startPinch() {
    if (this.mode === "forward") this.#cancelForward();
    this.#clearLong();
    const [a, b] = [...this.pointers.values()];
    const mid = midpoint(a, b);
    this.pinch = { d0: Math.max(dist(a, b), 1), s0: canvas.stage.scale.x, anchor: this.#toWorld(mid) };
    this.mode = "pinch";
  }

  #updatePinch() {
    if (this.mode !== "pinch" || this.pointers.size < 2) return;
    const [a, b] = [...this.pointers.values()];
    const maxZoom = CONFIG.Canvas?.maxZoom ?? 3;
    const scale = pinchScale(this.pinch.s0, this.pinch.d0, dist(a, b), 0.05, maxZoom);
    this.#panTo(this.pinch.anchor, midpoint(a, b), scale);
  }

  /** A second finger arrived while a touch was being forwarded: abort what Foundry started. */
  #cancelForward() {
    const p = this.down.p;
    const moved = dist(p, { x: p.sx, y: p.sy }) > TAP_SLOP;
    if (moved) {
      // Right-click cancels a token drag in Foundry
      this.board.dispatchEvent(new MouseEvent("contextmenu", {
        bubbles: true, cancelable: true, view: window, clientX: p.x, clientY: p.y, button: 2, buttons: 2
      }));
    }
    this.#releaseAtStart();
  }

  /** Release the forwarded "mouse" where it went down: if a drag survived, the token goes back. */
  #releaseAtStart() {
    const p = this.down.p;
    const start = { x: p.sx, y: p.sy };
    this.#emit("pointermove", start, { buttons: 1 });
    this.#emit("pointerup", start, { button: 0, buttons: 0 });
  }

  /* -------------------------------------------- */
  /*  Taps and long presses                       */
  /* -------------------------------------------- */

  /** What is under the finger: a token, or any other interactive canvas object (door, note...). */
  #pick(pt) {
    const res = { token: null, placeable: null };
    const TokenCls = CONFIG.Token.objectClass;
    const Placeable = foundry.canvas?.placeables?.PlaceableObject ?? globalThis.PlaceableObject;
    const Door = foundry.canvas?.containers?.DoorControl ?? globalThis.DoorControl;
    let obj = null;
    try {
      const events = canvas.app.renderer.events;
      const local = new PIXI.Point();
      events.mapPositionToPoint(local, pt.x, pt.y);
      obj = events.rootBoundary.hitTest(local.x, local.y);
    } catch { obj = null; }

    for (let o = obj; o && o !== canvas.stage; o = o.parent) {
      if (Door && o instanceof Door) { res.placeable = o; break; }
      if (o instanceof TokenCls) { res.token = o; res.placeable = o; break; }
      if (Placeable && o instanceof Placeable) { res.placeable = o; break; }
    }

    if (!obj) { // fallback when the PIXI hit test is unavailable
      const w = this.#toWorld(pt);
      const token = canvas.tokens.placeables
        .filter(tk => tk.visible && tk.bounds.contains(w.x, w.y))
        .sort((a, b) => (b.document.sort ?? 0) - (a.document.sort ?? 0))[0];
      if (token) res.token = res.placeable = token;
    }
    return res;
  }

  #longPressToken(token) {
    if (this.mode !== "forward") return;
    vibrate(25);
    this.#emit("pointerup", this.down.p, { button: 0, buttons: 0 }); // finish as a click (selects it)
    this.mode = "consumed";
    setTimeout(() => {
      if (!token.isOwner) token.setTarget(!token.isTargeted, { releaseOthers: false });
      else if (this.onTokenMenu) this.onTokenMenu(token);
      else canvas.tokens.hud?.bind?.(token);
    }, 60);
  }

  #longPressEmpty() {
    if (this.mode !== "pan-pending") return;
    vibrate(25);
    this.mode = "consumed";
    canvas.ping?.(this.#toWorld(this.down.p));
  }

  #tapToken(token) {
    if (!token) return;
    const now = performance.now();
    if (this.lastTap.token === token && now - this.lastTap.time < DOUBLE_TAP_MS) {
      this.lastTap = { time: 0, token: null };
      if (token.actor?.isOwner) this.onOpenSheet?.(token.actor);
      return;
    }
    this.lastTap = { time: now, token };
  }

  async #tapEmpty(pt) {
    const world = this.#toWorld(pt);
    const mine = canvas.tokens.controlled.filter(tk => tk.isOwner);
    if (this.tapMove && mine.length === 1) {
      if (setting("moveConfirm") === false) return moveTokenTo(mine[0], world);
      return this.#previewMove(mine[0], world);
    }
    this.cancelMove();
    canvas.tokens.releaseAll();
  }

  /* -------------------------------------------- */
  /*  Put an actor on the map with a tap          */
  /* -------------------------------------------- */

  startPlacing(actor) {
    this.cancelMove();
    if (this.tool) this.setTool(this.tool);
    this.placing = actor;
    this.#placeBar().show(actor.name);
  }

  stopPlacing() {
    this.placing = null;
    this.placeBarApi?.hide();
  }

  #placeBar() {
    if (!this.placeBarApi) {
      const el = document.createElement("div");
      el.id = "rm-place-bar";
      el.className = "rm-map-bar";
      el.hidden = true;
      el.innerHTML = `
        <i class="fa-solid fa-person-circle-plus"></i>
        <span class="rm-move-text"></span>
        <button type="button" class="rm-btn" data-action="cancel"><i class="fa-solid fa-xmark"></i> ${t("Map.MoveCancel")}</button>`;
      el.addEventListener("click", ev => {
        if (ev.target.closest("[data-action=cancel]")) this.stopPlacing();
      });
      document.body.append(el);
      this.placeBarApi = {
        show: name => {
          el.querySelector(".rm-move-text").textContent = t("Map.PlaceHint", { name });
          el.hidden = false;
        },
        hide: () => { el.hidden = true; }
      };
    }
    return this.placeBarApi;
  }

  /* -------------------------------------------- */
  /*  Tap to move, with a preview to confirm      */
  /* -------------------------------------------- */

  /** First tap: show the path and the distance. Tapping the same spot again (or "Move") confirms. */
  #previewMove(token, world) {
    const plan = planMove(token, world);
    const same = this.pendingMove?.token === token
      && Math.hypot(this.pendingMove.dest.x - plan.dest.x, this.pendingMove.dest.y - plan.dest.y) < 1;
    if (same) return this.confirmMove();
    if (plan.blocked) {
      this.cancelMove();
      vibrate([30, 40, 30]);
      ui.notifications.warn(t("Map.Blocked"));
      return;
    }
    vibrate(8);
    this.pendingMove = { token, ...plan };
    this.#drawMeasure(token.center, plan.center);
    clearTimeout(this.drawingTimer); // keep the preview until confirmed or cancelled
    this.#moveBar().show(formatDistance(plan.distance));
  }

  async confirmMove() {
    const pending = this.pendingMove;
    this.cancelMove();
    if (!pending) return;
    if (!pending.token.document?.parent) return; // token was deleted meanwhile
    await executeMove(pending.token, pending.dest);
  }

  cancelMove() {
    if (!this.pendingMove) return;
    this.pendingMove = null;
    this.#clearDrawing();
    this.#moveBar().hide();
  }

  #moveBar() {
    if (!this.moveBarApi) {
      const el = document.createElement("div");
      el.id = "rm-move-confirm";
      el.hidden = true;
      el.innerHTML = `
        <i class="fa-solid fa-shoe-prints"></i>
        <span class="rm-move-text"></span>
        <button type="button" class="rm-btn" data-action="cancel" aria-label="${t("Map.MoveCancel")}"><i class="fa-solid fa-xmark"></i></button>
        <button type="button" class="rm-btn primary" data-action="confirm"><i class="fa-solid fa-check"></i> ${t("Map.MoveConfirm")}</button>`;
      el.addEventListener("click", ev => {
        const action = ev.target.closest("[data-action]")?.dataset.action;
        if (action === "confirm") safely(() => this.confirmMove());
        else if (action === "cancel") this.cancelMove();
      });
      document.body.append(el);
      this.moveBarApi = {
        show: text => {
          el.querySelector(".rm-move-text").textContent = text ? t("Map.MoveTo", { distance: text }) : t("Map.MoveHere");
          el.hidden = false;
        },
        hide: () => { el.hidden = true; }
      };
    }
    return this.moveBarApi;
  }

  async #toolTap(pt) {
    const { token } = this.#pick(pt);
    const world = this.#toWorld(pt);

    if (this.placing) {
      const actor = this.placing;
      this.stopPlacing();
      return placeActorAt(actor, world);
    }

    if (this.tool === "select") {
      if (token?.isOwner) {
        vibrate(8);
        if (token.controlled) token.release();
        else token.control({ releaseOthers: false });
      } else if (!token) {
        canvas.tokens.releaseAll();
      }
      return this.updateSelectBar();
    }

    if (this.tool === "target") {
      if (token) {
        vibrate();
        token.setTarget(!token.isTargeted, { releaseOthers: false });
      } else {
        for (const tk of [...game.user.targets]) tk.setTarget(false, { releaseOthers: false });
      }
      return;
    }

    if (this.tool === "measure") {
      const point = token ? token.center : world;
      if (!this.measureStart) {
        this.measureStart = { x: point.x, y: point.y };
        this.#drawMeasure(this.measureStart, null);
        ui.notifications.info(t("Map.MeasurePickEnd"));
        return;
      }
      const a = this.measureStart;
      const b = { x: point.x, y: point.y };
      this.measureStart = null;
      let distance;
      try { distance = canvas.grid.measurePath([a, b]).distance; }
      catch { distance = canvas.grid.measureDistance?.(a, b); }
      const units = canvas.grid.units || canvas.scene?.grid?.units || "";
      const shown = Math.round((Number(distance) || 0) * 10) / 10;
      this.#drawMeasure(a, b);
      ui.notifications.info(t("Map.MeasureResult", { distance: shown, units }));
    }
  }

  #drawMeasure(a, b) {
    this.#clearDrawing();
    const g = new PIXI.Graphics();
    const size = canvas.dimensions.size;
    const width = Math.max(3, size / 16);
    const radius = Math.max(6, size / 8);
    g.beginFill(0xe0a33c, 0.9).drawCircle(a.x, a.y, radius).endFill();
    if (b) {
      g.lineStyle(width, 0xe0a33c, 0.9).moveTo(a.x, a.y).lineTo(b.x, b.y);
      g.lineStyle(0).beginFill(0xe0a33c, 0.9).drawCircle(b.x, b.y, radius).endFill();
    }
    canvas.controls.addChild(g);
    this.drawing = g;
    if (b) this.drawingTimer = setTimeout(() => this.#clearDrawing(), 6000);
  }

  #clearDrawing() {
    clearTimeout(this.drawingTimer);
    if (this.drawing) {
      this.drawing.destroy();
      this.drawing = null;
    }
  }

  #clearMeasure() {
    this.measureStart = null;
    this.#clearDrawing();
  }
}

/* -------------------------------------------- */
/*  Moving a token to a point                   */
/* -------------------------------------------- */

function isBlocked(token, dest) {
  if (game.user.isGM) return false;
  const origin = token.center;
  const target = { x: dest.x + token.w / 2, y: dest.y + token.h / 2 };
  try {
    if (typeof token.checkCollision === "function") {
      return !!token.checkCollision(target, { origin, type: "move", mode: "any" });
    }
    const backend = CONFIG.Canvas.polygonBackends?.move;
    if (backend?.testCollision) return !!backend.testCollision(origin, target, { type: "move", mode: "any" });
  } catch (err) {
    console.warn("rpgzada-mobile | collision test failed", err);
  }
  return false;
}

/** Create a token of `actor` centred on `world` (snapped to the grid), like dropping it on the map. */
export async function placeActorAt(actor, world) {
  if (!canvas.scene) return;
  if (!game.user.can("TOKEN_CREATE")) {
    ui.notifications.warn(t("Map.NoTokenPermission"));
    return;
  }
  const doc = await actor.getTokenDocument({}, { parent: canvas.scene });
  const size = canvas.dimensions.size;
  const w = (doc.width ?? 1) * size;
  const h = (doc.height ?? 1) * size;
  let pos = { x: world.x - w / 2, y: world.y - h / 2 };
  try {
    const mode = CONST.GRID_SNAPPING_MODES?.TOP_LEFT_VERTEX;
    if (canvas.grid.type && mode !== undefined) pos = canvas.grid.getSnappedPoint(pos, { mode });
  } catch { /* gridless or older API: keep the point */ }
  doc.updateSource({ x: pos.x, y: pos.y });
  vibrate(15);
  return canvas.scene.createEmbeddedDocuments("Token", [doc.toObject()]);
}

/** Where a token would go if moved to `world`: snapped position, center, distance and whether a wall blocks it. */
export function planMove(token, world) {
  let dest = { x: world.x - token.w / 2, y: world.y - token.h / 2 };
  try {
    if (typeof token.getSnappedPosition === "function") dest = token.getSnappedPosition(dest);
  } catch { /* keep the raw position */ }
  const center = { x: dest.x + token.w / 2, y: dest.y + token.h / 2 };
  let distance = null;
  try { distance = canvas.grid.measurePath([token.center, center]).distance; }
  catch { distance = canvas.grid.measureDistance?.(token.center, center) ?? null; }
  return { dest, center, distance, blocked: isBlocked(token, dest) };
}

export function formatDistance(distance) {
  if (distance === null || distance === undefined) return "";
  const units = canvas.grid.units || canvas.scene?.grid?.units || "";
  return `${Math.round(Number(distance) * 10) / 10} ${units}`.trim();
}

/** Move a token to a planned position. */
export async function executeMove(token, dest) {
  if (game.paused && !game.user.isGM) {
    ui.notifications.warn(game.i18n.localize("GAME.PausedWarning"));
    return;
  }
  vibrate();
  const doc = token.document;
  if (typeof doc.move === "function") { // v13 movement API (animates, records the path)
    try {
      return await doc.move([{ x: dest.x, y: dest.y }], { method: "api" });
    } catch (err) {
      console.warn("rpgzada-mobile | TokenDocument#move failed, using update", err);
    }
  }
  return doc.update({ x: dest.x, y: dest.y });
}

/** Move a token so that its center lands on `world`, snapped to the grid, respecting walls. */
export async function moveTokenTo(token, world) {
  const plan = planMove(token, world);
  if (plan.blocked) {
    vibrate([30, 40, 30]);
    ui.notifications.warn(t("Map.Blocked"));
    return;
  }
  return executeMove(token, plan.dest);
}
