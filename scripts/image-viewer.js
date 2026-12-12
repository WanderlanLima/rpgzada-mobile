import { vibrate } from "./util.js";

/**
 * Full-screen image viewer with pinch-zoom, pan and double-tap zoom.
 * Used for images the GM shows to players (ImagePopout), journal images and images in chat.
 */

const MAX_ZOOM = 6;

let viewer = null;

function build() {
  const el = document.createElement("div");
  el.id = "rm-viewer";
  el.hidden = true;
  el.innerHTML = `
    <div class="rm-viewer-stage"><img alt=""></div>
    <header class="rm-viewer-bar">
      <span class="rm-viewer-title"></span>
      <button type="button" class="rm-viewer-btn" data-action="reset" aria-label="1:1"><i class="fa-solid fa-expand"></i></button>
      <button type="button" class="rm-viewer-btn" data-action="close" aria-label="Fechar"><i class="fa-solid fa-xmark"></i></button>
    </header>`;
  document.body.append(el);

  const stage = el.querySelector(".rm-viewer-stage");
  const img = el.querySelector("img");
  const state = { scale: 1, x: 0, y: 0 };
  const pointers = new Map();
  let gesture = null;
  let lastTap = 0;

  const apply = () => {
    img.style.transform = `translate(${state.x}px, ${state.y}px) scale(${state.scale})`;
  };
  const reset = () => {
    Object.assign(state, { scale: 1, x: 0, y: 0 });
    apply();
  };
  const clampPan = () => {
    // keep at least part of the picture on screen
    const r = stage.getBoundingClientRect();
    const w = (img.offsetWidth * state.scale) / 2 + r.width / 2 - 40;
    const h = (img.offsetHeight * state.scale) / 2 + r.height / 2 - 40;
    state.x = Math.max(-w, Math.min(w, state.x));
    state.y = Math.max(-h, Math.min(h, state.y));
  };
  /** Zoom to `scale` keeping the point (cx, cy) of the screen fixed. */
  const zoomAt = (scale, cx, cy) => {
    const r = stage.getBoundingClientRect();
    const ox = cx - (r.left + r.width / 2);
    const oy = cy - (r.top + r.height / 2);
    const s = Math.max(1, Math.min(MAX_ZOOM, scale));
    state.x = ox - ((ox - state.x) * s) / state.scale;
    state.y = oy - ((oy - state.y) * s) / state.scale;
    state.scale = s;
    if (s === 1) { state.x = 0; state.y = 0; }
    clampPan();
    apply();
  };

  stage.addEventListener("pointerdown", ev => {
    stage.setPointerCapture?.(ev.pointerId);
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const pts = [...pointers.values()];
    if (pts.length === 1) {
      gesture = { type: "pan", sx: ev.clientX, sy: ev.clientY, x: state.x, y: state.y, moved: false };
    } else if (pts.length === 2) {
      const [a, b] = pts;
      gesture = {
        type: "pinch",
        d0: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        s0: state.scale,
        cx: (a.x + b.x) / 2,
        cy: (a.y + b.y) / 2
      };
    }
  });
  stage.addEventListener("pointermove", ev => {
    if (!pointers.has(ev.pointerId)) return;
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const pts = [...pointers.values()];
    if (gesture?.type === "pinch" && pts.length >= 2) {
      const [a, b] = pts;
      zoomAt(gesture.s0 * (Math.hypot(a.x - b.x, a.y - b.y) / gesture.d0), gesture.cx, gesture.cy);
    } else if (gesture?.type === "pan") {
      const dx = ev.clientX - gesture.sx;
      const dy = ev.clientY - gesture.sy;
      if (Math.hypot(dx, dy) > 6) gesture.moved = true;
      if (state.scale > 1) {
        state.x = gesture.x + dx;
        state.y = gesture.y + dy;
        clampPan();
        apply();
      }
    }
  });
  const end = ev => {
    if (!pointers.has(ev.pointerId)) return;
    pointers.delete(ev.pointerId);
    if (gesture?.type === "pan" && !gesture.moved && ev.type === "pointerup") {
      const now = Date.now();
      if (now - lastTap < 300) { // double tap: zoom in / out
        zoomAt(state.scale > 1 ? 1 : 2.5, ev.clientX, ev.clientY);
        lastTap = 0;
      } else {
        lastTap = now;
      }
    }
    if (pointers.size === 0) gesture = null;
    else if (pointers.size === 1) { // back to one finger: continue as a pan from here
      const [p] = pointers.values();
      gesture = { type: "pan", sx: p.x, sy: p.y, x: state.x, y: state.y, moved: true };
    }
  };
  stage.addEventListener("pointerup", end);
  stage.addEventListener("pointercancel", end);
  stage.addEventListener("wheel", ev => {
    ev.preventDefault();
    zoomAt(state.scale * (ev.deltaY < 0 ? 1.15 : 1 / 1.15), ev.clientX, ev.clientY);
  }, { passive: false });

  el.querySelector("[data-action=close]").addEventListener("click", () => close());
  el.querySelector("[data-action=reset]").addEventListener("click", reset);
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !el.hidden) close(); });

  return { el, img, reset };
}

export function openImage(src, title = "") {
  if (!src) return;
  viewer ??= build();
  viewer.reset();
  viewer.img.src = src;
  viewer.el.querySelector(".rm-viewer-title").textContent = title;
  viewer.el.hidden = false;
  vibrate(10);
}

export function close() {
  if (viewer) viewer.el.hidden = true;
}

/** Route Foundry's image popouts and taps on journal/chat images to the viewer. */
export function initImageViewer() {
  // Images shown by the GM (and "Show image" anywhere)
  Hooks.on("renderImagePopout", app => {
    const src = app.options?.src ?? app.object ?? app.element?.querySelector?.("img")?.getAttribute("src");
    if (!src) return;
    const title = app.options?.window?.title ?? app.title ?? "";
    openImage(src, game.i18n.localize(title));
    setTimeout(() => app.close?.({ animate: false }), 0);
  });

  // Taps on pictures inside journals and chat messages
  document.addEventListener("click", ev => {
    const img = ev.target.closest?.("img");
    if (!img || img.closest("#rm-viewer, a, button, [data-action], .ProseMirror, [contenteditable=true]")) return;
    if (!img.closest(".journal-entry-page, .journal-page-content, .journal-entry-content, .message-content, .editor-content")) return;
    if (img.naturalWidth && img.naturalWidth < 96) return; // icons
    ev.preventDefault();
    ev.stopPropagation();
    openImage(img.currentSrc || img.src, img.alt || img.title || "");
  }, true);
}
