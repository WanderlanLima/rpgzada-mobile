import { vibrate } from "./util.js";

const LONG_PRESS_MS = 500;
const SLOP = 10;

/**
 * Touch support for the HTML interface (sidebar, sheets, windows), which Foundry builds for a mouse:
 *  - long-press = right-click (context menus: directory entries, chat messages, combatants...).
 *    iOS has no right-click at all; on Android the browser's own long-press menu is replaced by this.
 *  - long-press then move = drag and drop (items onto sheets, actors onto the map, macros onto the hotbar).
 *    A quick swipe still scrolls, so lists stay scrollable.
 */
export function initTouchUI() {
  let st = null;
  let lastTouch = 0;
  let suppressClickUntil = 0;

  const isBoard = el => el === globalThis.canvas?.app?.view; // also runs outside the game (setup page)

  const reset = () => {
    if (st) clearTimeout(st.timer);
    st = null;
  };

  const fireContextMenu = (target, x, y) => {
    target.dispatchEvent(new MouseEvent("contextmenu", {
      bubbles: true, cancelable: true, composed: true, view: window,
      clientX: x, clientY: y, screenX: x, screenY: y, button: 2, buttons: 2
    }));
  };

  const fireDrag = (el, type) => {
    const ev = new MouseEvent(type, {
      bubbles: true, cancelable: true, composed: true, view: window,
      clientX: st.x, clientY: st.y, screenX: st.x, screenY: st.y,
      button: 0, buttons: (type === "drop" || type === "dragend") ? 0 : 1
    });
    Object.defineProperty(ev, "dataTransfer", { value: st.dt });
    el.dispatchEvent(ev);
    return ev;
  };

  const startDrag = () => {
    st.dragging = true;
    st.dt = new DataTransfer();
    fireDrag(st.src, "dragstart");
    // Dragging out of the full-screen sidebar: hide it so the map is reachable
    if (st.src.closest("#sidebar")) document.body.classList.add("rm-dragging-out");
    const ghost = document.createElement("div");
    ghost.id = "rm-drag-ghost";
    const img = st.src.querySelector("img")?.getAttribute("src");
    const label = (st.src.dataset.tooltip || st.src.textContent || "").trim().slice(0, 40);
    if (img) {
      const el = document.createElement("img");
      el.src = img;
      ghost.append(el);
    }
    ghost.append(document.createTextNode(label));
    document.body.append(ghost);
    st.ghost = ghost;
  };

  const moveDrag = () => {
    st.ghost.style.transform = `translate(${st.x}px, ${st.y}px)`;
    const over = document.elementFromPoint(st.x, st.y);
    if (over !== st.over) {
      if (st.over) fireDrag(st.over, "dragleave");
      if (over) fireDrag(over, "dragenter");
      st.over = over;
    }
    if (over) fireDrag(over, "dragover");
  };

  const endDrag = drop => {
    const over = document.elementFromPoint(st.x, st.y);
    if (drop && over) fireDrag(over, "drop");
    fireDrag(st.src, "dragend");
    st.ghost?.remove();
    document.body.classList.remove("rm-dragging-out");
  };

  document.addEventListener("touchstart", e => {
    lastTouch = Date.now();
    if (st?.dragging) endDrag(false); // a second finger aborts a drag
    reset();
    if (e.touches.length !== 1) return;
    const target = e.target;
    if (!(target instanceof Element) || isBoard(target)) return;
    if (target.closest("input, textarea, select, [contenteditable], .ProseMirror, #rm-nav, #rm-fabs, .rm-no-press")) return;
    const touch = e.touches[0];
    st = {
      target,
      src: target.closest('[draggable="true"]'),
      sx: touch.clientX, sy: touch.clientY, x: touch.clientX, y: touch.clientY,
      armed: false, done: false, dragging: false
    };
    st.timer = setTimeout(() => {
      if (!st) return;
      st.armed = true;
      vibrate(20);
      if (!st.src) { // nothing to drag: it's a right-click right away
        fireContextMenu(st.target, st.x, st.y);
        st.done = true;
        suppressClickUntil = Date.now() + 700;
      }
    }, LONG_PRESS_MS);
  }, { capture: true, passive: true });

  document.addEventListener("touchmove", e => {
    lastTouch = Date.now();
    if (!st) return;
    const touch = e.touches[0];
    st.x = touch.clientX;
    st.y = touch.clientY;
    const moved = Math.hypot(st.x - st.sx, st.y - st.sy) > SLOP;
    if (!st.armed) {
      if (moved) reset(); // a swipe: let the page scroll
      return;
    }
    if (e.cancelable) e.preventDefault(); // armed: no scrolling
    if (st.src && !st.done && (st.dragging || moved)) {
      if (!st.dragging) startDrag();
      moveDrag();
    }
  }, { capture: true, passive: false });

  document.addEventListener("touchend", e => {
    lastTouch = Date.now();
    if (!st) return;
    if (st.armed) {
      if (e.cancelable) e.preventDefault();
      suppressClickUntil = Date.now() + 500;
      if (st.dragging) endDrag(true);
      else if (!st.done) fireContextMenu(st.target, st.x, st.y); // held a draggable without moving
    }
    reset();
  }, { capture: true, passive: false });

  // Some browsers (Chrome on Android) start their own drag on a long press. Reveal the map for it too.
  let nativeDragTimer = null;
  const endNativeDrag = () => {
    clearTimeout(nativeDragTimer);
    document.body.classList.remove("rm-dragging-out");
  };
  document.addEventListener("dragstart", e => {
    if (!e.isTrusted || !(e.target instanceof Element) || !e.target.closest("#sidebar")) return;
    document.body.classList.add("rm-dragging-out");
    clearTimeout(nativeDragTimer);
    nativeDragTimer = setTimeout(endNativeDrag, 30000); // never leave the sidebar hidden
  }, true);
  document.addEventListener("dragend", e => { if (e.isTrusted) endNativeDrag(); }, true);
  document.addEventListener("drop", e => { if (e.isTrusted) setTimeout(endNativeDrag, 0); }, true);

  document.addEventListener("touchcancel", () => {
    if (st?.dragging) endDrag(false);
    reset();
  }, true);

  // The browser's own long-press menu (Android) and the click that may follow a long press
  window.addEventListener("contextmenu", e => {
    if (e.isTrusted && Date.now() - lastTouch < 1500) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  window.addEventListener("click", e => {
    if (Date.now() < suppressClickUntil) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
}
