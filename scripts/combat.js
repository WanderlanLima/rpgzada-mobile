import { t, vibrate } from "./util.js";

/**
 * Add tokens to the combat encounter of the scene (creating one if the GM has none),
 * like "Toggle Combat State" in the token HUD, for many tokens at once.
 */
export async function addToCombat(tokens) {
  const docs = tokens.map(tk => tk.document ?? tk).filter(d => d && !d.inCombat);
  if (!docs.length) {
    ui.notifications.info(t("Combat.AlreadyIn"));
    return;
  }
  const TokenDoc = CONFIG.Token?.documentClass ?? globalThis.TokenDocument;
  if (typeof TokenDoc?.createCombatants === "function") {
    await TokenDoc.createCombatants(docs);
  } else {
    for (const d of docs) await d.toggleCombatant?.();
  }
  vibrate(20);
  ui.notifications.info(t("Combat.Added", { count: docs.length }));
}

/** Take one token out of the encounter, or put it in. */
export async function toggleCombat(token) {
  const doc = token.document ?? token;
  if (typeof doc.toggleCombatant === "function") return doc.toggleCombatant();
  if (doc.inCombat) {
    const combatant = game.combat?.combatants.find(c => c.tokenId === doc.id);
    return combatant?.delete();
  }
  return addToCombat([token]);
}

/** GM: start the encounter that is being viewed. */
export async function startCombat() {
  const combat = game.combat;
  if (!combat || combat.started) return;
  await combat.startCombat();
}
