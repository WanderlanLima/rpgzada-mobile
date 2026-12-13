/**
 * Foundry's "window too small" warning (it asks for at least 1024 x 768) shows up on every phone,
 * and again whenever the window size changes (rotating, the keyboard opening...).
 * It is recognised by those two numbers, which appear in every language.
 */
export function isLowResolutionWarning(text) {
  const s = String(text ?? "");
  return /1024\s*px/i.test(s) && /768\s*px/i.test(s);
}

function removeIfWarning(el) {
  if (!(el instanceof el.ownerDocument.defaultView.Element)) return;
  if (el.closest('[id^="rm-"]')) return; // never touch the module's own windows (e.g. the news mentioning it)
  const candidates = el.matches(".notification") ? [el] : el.querySelectorAll(".notification");
  for (const c of candidates) {
    if (isLowResolutionWarning(c.textContent)) c.remove();
  }
  // Any other small element that is only this message
  if (el.isConnected && el.textContent.length < 800 && isLowResolutionWarning(el.textContent)
    && !el.querySelector("canvas, input, textarea, .window-content")) {
    (el.closest(".notification, li") ?? el).remove();
  }
}

/** Remove that warning from a page now and every time it is added again. */
export function hideLowResolutionWarning(doc = document) {
  for (const el of doc.querySelectorAll(".notification")) {
    if (isLowResolutionWarning(el.textContent)) el.remove();
  }
  const Observer = doc.defaultView?.MutationObserver ?? MutationObserver;
  new Observer(mutations => {
    for (const m of mutations) for (const node of m.addedNodes) removeIfWarning(node);
  }).observe(doc.body, { childList: true, subtree: true });
}
