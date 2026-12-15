import { t, esc, vibrate, safely, statusEffectList } from "./util.js";
import { toggleCombat } from "./combat.js";

/**
 * Quick panel for a token (long press on a token you control):
 * the token's two bars (HP, MP… whatever the system puts on bar 1 and bar 2) with -/+ buttons,
 * conditions, and shortcuts to the sheet, the full HUD and targeting.
 * Works with any game system because it goes through the token bars.
 */
export class TokenPanel {
  constructor({ openSheet }) {
    this.openSheet = openSheet;
    this.token = null;
    this.el = document.createElement("section");
    this.el.id = "rm-token-panel";
    this.el.hidden = true;
    document.body.append(this.el);
    this.el.addEventListener("click", ev => this.#onClick(ev));
    this.el.addEventListener("change", ev => this.#onChange(ev));

    const refresh = doc => {
      if (!this.token || this.el.hidden) return;
      const actor = this.token.actor;
      for (let d = doc; d; d = d.parent) {
        if (d === this.token.document || (actor && d === actor)) return this.render();
      }
    };
    for (const hook of ["updateToken", "updateActor", "createActiveEffect", "deleteActiveEffect", "updateActiveEffect"]) {
      Hooks.on(hook, refresh);
    }
    Hooks.on("deleteToken", doc => { if (doc === this.token?.document) this.close(); });
    for (const hook of ["createCombatant", "deleteCombatant"]) Hooks.on(hook, () => { if (this.token && !this.el.hidden) this.render(); });
    Hooks.on("canvasReady", () => this.close());
  }

  open(token) {
    this.token = token;
    this.render();
    this.el.hidden = false;
    document.body.classList.add("rm-token-panel-open");
  }

  close() {
    this.token = null;
    this.el.hidden = true;
    document.body.classList.remove("rm-token-panel-open");
  }

  #bars() {
    const doc = this.token.document;
    const bars = [];
    for (const name of ["bar1", "bar2"]) {
      let data = null;
      try { data = doc.getBarAttribute?.(name); } catch { data = null; }
      if (!data?.attribute || data.value === undefined || data.value === null) continue;
      const label = data.attribute.split(".").filter(p => !["attributes", "resources", "value", "system"].includes(p)).pop() ?? data.attribute;
      bars.push({ name, ...data, label: label.toUpperCase() });
    }
    return bars;
  }

  render() {
    const token = this.token;
    if (!token) return;
    const actor = token.actor;
    const bars = this.#bars();
    const statuses = statusEffectList();
    const active = actor?.statuses ?? new Set();
    this.el.innerHTML = `
      <header>
        <img src="${esc(token.document.texture?.src ?? actor?.img)}" alt="">
        <h3>${esc(token.name)}</h3>
        <button type="button" class="rm-icon-btn" data-action="close" aria-label="${t("Token.Close")}"><i class="fa-solid fa-xmark"></i></button>
      </header>
      <div class="rm-token-body">
        ${bars.map(b => {
          const pct = b.max ? Math.max(0, Math.min(100, (b.value / b.max) * 100)) : 0;
          return `
          <div class="rm-bar-row" data-bar="${esc(b.attribute)}">
            <span class="rm-bar-label">${esc(b.label)}</span>
            <button type="button" class="rm-step" data-action="delta" data-delta="-5">−5</button>
            <button type="button" class="rm-step" data-action="delta" data-delta="-1">−1</button>
            <span class="rm-bar-value">
              <input type="number" inputmode="numeric" value="${Number(b.value) || 0}" aria-label="${esc(b.label)}">
              ${b.max ? `<small>/ ${b.max}</small>` : ""}
              ${b.max ? `<span class="rm-bar-fill ${b.name}"><span style="width:${pct}%"></span></span>` : ""}
            </span>
            <button type="button" class="rm-step" data-action="delta" data-delta="1">+1</button>
            <button type="button" class="rm-step" data-action="delta" data-delta="5">+5</button>
          </div>`;
        }).join("") || `<p class="rm-muted">${t("Token.NoBars")}</p>`}
        ${actor ? `<div class="rm-chips">${statuses.map(s => `
          <button type="button" class="rm-chip ${active.has(s.id) ? "on" : ""}" data-action="status" data-status="${esc(s.id)}">
            <img src="${esc(s.img ?? s.icon)}" alt="">${esc(game.i18n.localize(s.name ?? s.label ?? s.id))}</button>`).join("")}
        </div>` : ""}
      </div>
      <footer>
        ${actor ? `<button type="button" class="rm-btn" data-action="sheet"><i class="fa-solid fa-id-card"></i> ${t("Token.Sheet")}</button>` : ""}
        <button type="button" class="rm-btn" data-action="hud"><i class="fa-solid fa-circle-nodes"></i> ${t("Token.Hud")}</button>
        <button type="button" class="rm-btn ${token.isTargeted ? "primary" : ""}" data-action="target"><i class="fa-solid fa-bullseye"></i> ${t("Token.Target")}</button>
        <button type="button" class="rm-btn ${token.inCombat ? "primary" : ""}" data-action="combat"><i class="fa-solid fa-shield-halved"></i> ${t(token.inCombat ? "Token.InCombat" : "Token.Combat")}</button>
      </footer>`;
  }

  async #setBar(attribute, value, isDelta) {
    const actor = this.token?.actor;
    if (!actor) return;
    if (typeof actor.modifyTokenAttribute === "function") {
      await actor.modifyTokenAttribute(attribute, value, isDelta, true);
    } else {
      const current = foundry.utils.getProperty(actor.system, `${attribute}.value`) ?? 0;
      await actor.update({ [`system.${attribute}.value`]: isDelta ? current + value : value });
    }
  }

  #onClick(ev) {
    const btn = ev.target.closest("[data-action]");
    if (!btn || !this.token) return;
    vibrate(8);
    const token = this.token;
    switch (btn.dataset.action) {
      case "close": return this.close();
      case "delta": {
        const attr = btn.closest("[data-bar]").dataset.bar;
        return safely(() => this.#setBar(attr, Number(btn.dataset.delta), true));
      }
      case "status": return safely(() => token.actor?.toggleStatusEffect(btn.dataset.status));
      case "sheet":
        this.close();
        return this.openSheet?.(token.actor);
      case "hud":
        this.close();
        return canvas.tokens.hud?.bind?.(token);
      case "target":
        token.setTarget(!token.isTargeted, { releaseOthers: false });
        return this.render();
      case "combat":
        return safely(() => toggleCombat(token)).then(() => setTimeout(() => this.render(), 50));
    }
  }

  #onChange(ev) {
    const input = ev.target.closest("[data-bar] input");
    if (!input || !this.token) return;
    const attr = input.closest("[data-bar]").dataset.bar;
    const value = Number(input.value);
    if (Number.isFinite(value)) safely(() => this.#setBar(attr, value, false));
  }
}
