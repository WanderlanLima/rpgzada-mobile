/**
 * Pure camera math (no Foundry objects) so it can be tested on its own.
 *
 * Foundry's stage maps a world point w to the screen as:
 *   screen = (w - center) * scale + viewCenter
 * where center is the world point shown in the middle of the board.
 */

/** The view center that keeps `anchor` (world) under `screenPt` at `scale`. */
export function centerForAnchor(anchor, screenPt, viewCenter, scale) {
  return {
    x: anchor.x - (screenPt.x - viewCenter.x) / scale,
    y: anchor.y - (screenPt.y - viewCenter.y) / scale
  };
}

/** Inverse of the stage transform. */
export function screenToWorld(screenPt, center, viewCenter, scale) {
  return {
    x: center.x + (screenPt.x - viewCenter.x) / scale,
    y: center.y + (screenPt.y - viewCenter.y) / scale
  };
}

export function worldToScreen(world, center, viewCenter, scale) {
  return {
    x: (world.x - center.x) * scale + viewCenter.x,
    y: (world.y - center.y) * scale + viewCenter.y
  };
}

/** Scale after a pinch, from the starting finger distance and the current one. */
export function pinchScale(startScale, startDistance, currentDistance, min = 0.1, max = 3) {
  const s = startScale * (currentDistance / Math.max(startDistance, 1));
  return Math.min(max, Math.max(min, s));
}

export function midpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
