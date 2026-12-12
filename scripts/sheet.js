import { MODULE_ID, t, esc, signed, setting, vibrate, safely, debounce } from "./util.js";

/* -------------------------------------------- */
/*  dnd5e compatibility (3.x, 4.x, 5.x)         */
/* -------------------------------------------- */

const isDnd5e = () => game.system.id === "dnd5e";
const isV4 = () => foundry.utils.isNewerVersion(game.system.version, "3.99.99");
const quick = () => !!setting("quickRoll");
const dialog = () => ({ configure: !quick() });

const Rolls = {
  check(actor, ability) {
    if (typeof actor.rollAbilityCheck === "function") return actor.rollAbilityCheck({ ability }, dialog());
    return actor.rollAbilityTest(ability, { fastForward: quick() });
  },
  save(actor, ability) {
    if (typeof actor.rollSavingThrow === "function") return actor.rollSavingThrow({ ability }, dialog());
    return actor.rollAbilitySave(ability, { fastForward: quick() });
  },
  skill(actor, skill) {
    if (isV4()) return actor.rollSkill({ skill }, dialog());
    return actor.rollSkill(skill, { fastForward: quick() });
  },
  death(actor) {
    if (isV4()) return actor.rollDeathSave({}, dialog());
    return actor.rollDeathSave({ fastForward: quick() });
  },
  initiative(actor) {
    if (!quick() && typeof actor.rollInitiativeDialog === "function") return actor.rollInitiativeDialog();
    return actor.rollInitiative({ createCombatants: true });
  },
  use(item) {
    if (isV4()) return item.use({}, { configure: !quick() });
    return item.use({}, { configureDialog: !quick() });
  }
};

function hasActivation(item) {
  if (isV4()) return (item.system.activities?.size ?? 0) > 0;
  return !!item.system.activation?.type;
}

function usesLabel(item) {
  const uses = item.system.uses;
  const max = Number(uses?.max);
  if (!max) return "";
  const value = Number(uses.value ?? (max - (uses.spent ?? 0)));
  return `${value}/${max}`;
}

function abilityConfig(key) {
  const c = CONFIG.DND5E.abilities[key] ?? {};
  return { label: game.i18n.localize(c.label ?? key), abbr: game.i18n.localize(c.abbreviation ?? key).toUpperCase() };
}

function saveBonus(ability) {
  const save = ability?.save;
  return typeof save === "number" ? save : (save?.value ?? ability?.mod ?? 0);
}

/* -------------------------------------------- */
/*  The sheet                                   */
/* -------------------------------------------- */

const TABS = ["main", "tests", "actions", "spells", "items"];
const INVENTORY = ["weapon", "equipment", "consumable", "tool", "container", "backpack", "loot"];

/**
 * A touch-first character sheet for D&D 5e, drawn into the shell's sheet panel.
 * Anything it doesn't cover is one tap away in the system's full sheet.
 */
export class MobileSheet {
  constructor(element, shell) {
    this.el = element;
    this.shell = shell;
    this.tab = "main";
    this.uuid = null;
    this.hpMode = false;
    this.render = debounce(() => this.#render(), 60);
    element.addEventListener("click", ev => this.#onClick(ev));
    element.addEventListener("change", ev => this.#onChange(ev));

    const rerender = doc => { if (this.visible && this.#concerns(doc)) this.render(); };
    for (const hook of ["updateActor", "createItem", "updateItem", "deleteItem",
      "createActiveEffect", "updateActiveEffect", "deleteActiveEffect", "updateToken"]) {
      Hooks.on(hook, rerender);
    }
  }

  get visible() {
    return document.body.classList.contains("rm-view-sheet");
  }

  #concerns(doc) {
    const uuid = this.uuid;
    if (!uuid) return true;
    for (let d = doc; d; d = d.parent) {
      if (d.uuid === uuid) return true;
      if (d.documentName === "Token" && d.actor?.uuid === uuid) return true;
    }
    return false;
  }

  /** Characters this user can play, plus whatever they have selected on the map. */
  listActors() {
    const found = new Map();
    for (const tk of canvas?.tokens?.controlled ?? []) {
      if (tk.actor?.isOwner) found.set(tk.actor.uuid, tk.actor);
    }
    if (game.user.character) found.set(game.user.character.uuid, game.user.character);
    for (const a of game.actors) {
      if (!a.isOwner || a.type !== "character") continue;
      if (game.user.isGM && !a.hasPlayerOwner) continue;
      found.set(a.uuid, a);
    }
    return [...found.values()];
  }

  get actor() {
    const resolve = uuid => {
      try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; }
    };
    let actor = resolve(this.uuid);
    if (actor?.isOwner) return actor;
    actor = resolve(setting("lastActor"));
    if (!actor?.isOwner) actor = this.listActors()[0] ?? null;
    this.uuid = actor?.uuid ?? null;
    return actor;
  }

  setActor(actor, { render = true } = {}) {
    if (!actor || actor.uuid === this.uuid) return;
    this.uuid = actor.uuid;
    this.hpMode = false;
    game.settings.set(MODULE_ID, "lastActor", actor.uuid);
    if (render) this.render();
  }

  /* -------------------------------------------- */

  #render() {
    // Don't redraw under the user's thumb while they type a number
    if (this.el.contains(document.activeElement) && document.activeElement.matches("input")) return;
    const scroll = this.el.querySelector(".rm-sheet-body")?.scrollTop ?? 0;
    const actor = this.actor;
    if (!actor) {
      this.el.innerHTML = `<div class="rm-empty">
        <i class="fa-solid fa-user-slash"></i><p>${t("Sheet.NoActor")}</p>
        <button class="rm-btn primary" data-action="open-actors">${t("Sheet.OpenActors")}</button></div>`;
      return;
    }
    if (!isDnd5e()) {
      this.el.innerHTML = `${this.#header(actor)}<div class="rm-sheet-body"><p class="rm-muted">${t("Sheet.OtherSystem")}</p></div>`;
      return;
    }
    let body;
    try {
      body = this[`tab_${this.tab}`](actor);
    } catch (err) {
      console.error(`${MODULE_ID} | sheet tab "${this.tab}"`, err);
      body = `<p class="rm-muted">${t("Sheet.Error")}</p>`;
    }
    this.el.innerHTML = `
      <div class="rm-sheet-side">
        ${this.#header(actor)}
        ${this.#stats(actor)}
        ${this.hpMode ? this.#hpEditor() : ""}
        <nav class="rm-tabs">${TABS.map(tab => `
          <button data-action="tab" data-tab="${tab}" class="${tab === this.tab ? "active" : ""}">${t(`Sheet.Tab.${tab}`)}</button>`).join("")}
        </nav>
      </div>
      <div class="rm-sheet-body">${body}</div>`;
    const bodyEl = this.el.querySelector(".rm-sheet-body");
    if (bodyEl) bodyEl.scrollTop = scroll;
  }

  #header(actor) {
    const actors = this.listActors();
    const classes = (actor.itemTypes?.class ?? []).map(c => `${esc(c.name)} ${c.system.levels ?? ""}`).join(" · ");
    const picker = actors.length > 1 ? `
      <select class="rm-actor-select" data-action="actor-select">
        ${actors.map(a => `<option value="${esc(a.uuid)}" ${a.uuid === actor.uuid ? "selected" : ""}>${esc(a.name)}</option>`).join("")}
      </select>` : "";
    return `
      <header class="rm-sheet-header">
        <img class="rm-portrait" src="${esc(actor.img)}" alt="">
        <div class="rm-title">
          <h2>${esc(actor.name)}</h2>
          <div class="rm-muted">${classes}</div>
          ${picker}
        </div>
        <button class="rm-icon-btn" data-action="full-sheet" data-tooltip="${t("Sheet.FullSheet")}" aria-label="${t("Sheet.FullSheet")}">
          <i class="fa-solid fa-up-right-from-square"></i></button>
      </header>`;
  }

  #stats(actor) {
    const attr = actor.system.attributes ?? {};
    const hp = attr.hp ?? {};
    const max = hp.effectiveMax ?? ((hp.max ?? 0) + (hp.tempmax ?? 0));
    const pct = max ? Math.max(0, Math.min(100, Math.round((hp.value / max) * 100))) : 0;
    const temp = hp.temp ? `<span class="rm-temp">+${hp.temp}</span>` : "";
    const init = attr.init?.total ?? attr.init?.mod ?? 0;
    const move = attr.movement ?? {};
    const speed = move.walk ? `${move.walk}${move.units ? ` ${esc(move.units)}` : ""}` : "—";
    return `
      <section class="rm-stats">
        <button class="rm-hp ${pct <= 25 ? "low" : ""}" data-action="hp-toggle">
          <span class="rm-label">${t("Sheet.HP")}</span>
          <span class="rm-hp-value">${hp.value ?? 0}<small>/${max}</small>${temp}</span>
          <span class="rm-hp-bar"><span style="width:${pct}%"></span></span>
        </button>
        <div class="rm-stat"><span class="rm-label">${t("Sheet.AC")}</span><b>${attr.ac?.value ?? "—"}</b></div>
        <button class="rm-stat" data-action="init"><span class="rm-label">${t("Sheet.Init")}</span><b>${signed(init)}</b></button>
        <div class="rm-stat"><span class="rm-label">${t("Sheet.Speed")}</span><b class="rm-small">${speed}</b></div>
      </section>`;
  }

  #hpEditor() {
    return `
      <section class="rm-hp-edit">
        <input type="number" inputmode="numeric" min="0" class="rm-hp-input" placeholder="0" aria-label="${t("Sheet.HPAmount")}">
        <button class="rm-btn danger" data-action="hp-apply" data-kind="damage"><i class="fa-solid fa-heart-crack"></i> ${t("Sheet.Damage")}</button>
        <button class="rm-btn ok" data-action="hp-apply" data-kind="heal"><i class="fa-solid fa-heart"></i> ${t("Sheet.Heal")}</button>
        <button class="rm-btn" data-action="hp-apply" data-kind="temp"><i class="fa-solid fa-shield-heart"></i> ${t("Sheet.Temp")}</button>
      </section>`;
  }

  /* -------------------------------------------- */
  /*  Tabs                                        */
  /* -------------------------------------------- */

  tab_main(actor) {
    const attr = actor.system.attributes ?? {};
    const parts = [];

    if ((attr.hp?.value ?? 1) <= 0 && attr.death) {
      const pips = (n, cls) => Array.from({ length: 3 }, (_, i) => `<span class="rm-pip ${i < n ? cls : ""}"></span>`).join("");
      parts.push(`
        <section class="rm-card rm-death">
          <h3>${t("Sheet.DeathSaves")}</h3>
          <div class="rm-row"><span>${t("Sheet.Successes")}</span><span class="rm-pips">${pips(attr.death.success ?? 0, "ok")}</span></div>
          <div class="rm-row"><span>${t("Sheet.Failures")}</span><span class="rm-pips">${pips(attr.death.failure ?? 0, "bad")}</span></div>
          <button class="rm-btn primary wide" data-action="death"><i class="fa-solid fa-skull"></i> ${t("Sheet.RollDeath")}</button>
        </section>`);
    }

    const hd = attr.hd;
    const hitDice = (hd && typeof hd === "object" && Number.isFinite(hd.max))
      ? `<div class="rm-stat"><span class="rm-label">${t("Sheet.HitDice")}</span><b>${hd.value}/${hd.max}</b></div>` : "";
    parts.push(`
      <section class="rm-grid3">
        <button class="rm-stat ${attr.inspiration ? "on" : ""}" data-action="inspiration">
          <span class="rm-label">${t("Sheet.Inspiration")}</span><b><i class="fa-solid fa-dice-d20"></i></b></button>
        <div class="rm-stat"><span class="rm-label">${t("Sheet.Prof")}</span><b>${signed(attr.prof ?? 0)}</b></div>
        ${hitDice}
      </section>
      <section class="rm-card">
        <div class="rm-row">
          <span>${t("Sheet.Exhaustion")}</span>
          <span class="rm-stepper">
            <button class="rm-icon-btn" data-action="exhaustion" data-delta="-1" aria-label="-"><i class="fa-solid fa-minus"></i></button>
            <b>${attr.exhaustion ?? 0}</b>
            <button class="rm-icon-btn" data-action="exhaustion" data-delta="1" aria-label="+"><i class="fa-solid fa-plus"></i></button>
          </span>
        </div>
      </section>`);

    const statuses = CONFIG.statusEffects.filter(s => s.id && s.hud !== false && (s.img || s.icon));
    parts.push(`
      <section>
        <h3>${t("Sheet.Conditions")}</h3>
        <div class="rm-chips">${statuses.map(s => `
          <button class="rm-chip ${actor.statuses?.has(s.id) ? "on" : ""}" data-action="status" data-status="${esc(s.id)}">
            <img src="${esc(s.img ?? s.icon)}" alt="">${esc(game.i18n.localize(s.name ?? s.label ?? s.id))}</button>`).join("")}
        </div>
      </section>
      <section class="rm-grid2">
        <button class="rm-btn" data-action="rest-short"><i class="fa-solid fa-mug-hot"></i> ${t("Sheet.ShortRest")}</button>
        <button class="rm-btn" data-action="rest-long"><i class="fa-solid fa-campground"></i> ${t("Sheet.LongRest")}</button>
      </section>`);
    return parts.join("");
  }

  tab_tests(actor) {
    const abilities = Object.entries(actor.system.abilities ?? {});
    const skills = Object.entries(actor.system.skills ?? {})
      .map(([id, s]) => ({ id, s, label: game.i18n.localize(CONFIG.DND5E.skills[id]?.label ?? id) }))
      .sort((a, b) => a.label.localeCompare(b.label));
    const profIcon = v => v >= 2 ? "fa-solid fa-circle-check" : v >= 1 ? "fa-solid fa-circle" : v > 0 ? "fa-solid fa-circle-half-stroke" : "fa-regular fa-circle";

    return `
      <section class="rm-abilities">${abilities.map(([key, ab]) => {
        const c = abilityConfig(key);
        const saveProf = (ab.proficient ?? 0) > 0;
        return `
        <div class="rm-ability">
          <span class="rm-label">${esc(c.abbr)}</span>
          <b>${signed(ab.mod)}</b><small>${ab.value ?? ""}</small>
          <div class="rm-ability-btns">
            <button data-action="check" data-ability="${key}">${t("Sheet.Check")}</button>
            <button data-action="save" data-ability="${key}" class="${saveProf ? "prof" : ""}">${t("Sheet.Save")} ${signed(saveBonus(ab))}</button>
          </div>
        </div>`;
      }).join("")}</section>
      <h3>${t("Sheet.Skills")}</h3>
      <section class="rm-list">${skills.map(({ id, s, label }) => `
        <button class="rm-list-row" data-action="skill" data-skill="${id}">
          <i class="${profIcon(s.value ?? s.proficient ?? 0)} rm-prof"></i>
          <span class="rm-grow">${esc(label)} <small class="rm-muted">${esc(abilityConfig(s.ability).abbr)}</small></span>
          <small class="rm-muted">${t("Sheet.Passive")} ${s.passive ?? ""}</small>
          <b>${signed(s.total ?? s.mod ?? 0)}</b>
        </button>`).join("")}
      </section>`;
  }

  tab_actions(actor) {
    const items = actor.items.contents;
    const weapons = items.filter(i => i.type === "weapon" && (i.system.equipped ?? true));
    const features = items.filter(i => i.type === "feat" && hasActivation(i));
    const consumables = items.filter(i => i.type === "consumable" && hasActivation(i));
    const others = items.filter(i => ["equipment", "tool"].includes(i.type) && i.system.equipped && hasActivation(i));
    const group = (title, list) => list.length ? `<h3>${title}</h3><section class="rm-list">${list.map(i => this.#itemRow(i)).join("")}</section>` : "";
    const html = [
      group(t("Sheet.Weapons"), weapons),
      group(t("Sheet.Features"), features),
      group(t("Sheet.Consumables"), consumables),
      group(t("Sheet.Equipment"), others)
    ].join("");
    return html || `<p class="rm-muted">${t("Sheet.NoActions")}</p>`;
  }

  tab_spells(actor) {
    const spells = actor.items.filter(i => i.type === "spell");
    const slots = actor.system.spells ?? {};
    const byLevel = new Map();
    for (const s of spells) {
      const lvl = Number(s.system.level) || 0;
      if (!byLevel.has(lvl)) byLevel.set(lvl, []);
      byLevel.get(lvl).push(s);
    }
    const slotPips = key => {
      const s = slots[key];
      const max = Number(s?.max) || 0;
      if (!max) return "";
      return `<span class="rm-pips">${Array.from({ length: max }, (_, i) => `
        <button class="rm-pip slot ${i < (s.value ?? 0) ? "ok" : ""}" data-action="slot" data-key="${key}" data-index="${i}" aria-label="${i + 1}"></button>`).join("")}</span>`;
    };

    const parts = [];
    const pact = slots.pact;
    if (Number(pact?.max)) {
      parts.push(`<div class="rm-row rm-slot-row"><span>${t("Sheet.Pact")} (${t("Sheet.Level")} ${pact.level ?? "?"})</span>${slotPips("pact")}</div>`);
    }
    for (let lvl = 0; lvl <= 9; lvl++) {
      const list = (byLevel.get(lvl) ?? []).sort((a, b) => a.name.localeCompare(b.name));
      const hasSlots = lvl > 0 && Number(slots[`spell${lvl}`]?.max);
      if (!list.length && !hasSlots) continue;
      const title = lvl === 0 ? t("Sheet.Cantrips") : `${t("Sheet.Level")} ${lvl}`;
      parts.push(`
        <div class="rm-row rm-slot-row"><h3>${title}</h3>${lvl > 0 ? slotPips(`spell${lvl}`) : ""}</div>
        <section class="rm-list">${list.map(i => this.#itemRow(i)).join("")}</section>`);
    }
    return parts.join("") || `<p class="rm-muted">${t("Sheet.NoSpells")}</p>`;
  }

  tab_items(actor) {
    const items = actor.items.filter(i => INVENTORY.includes(i.type));
    const currency = actor.system.currency ?? {};
    const coins = ["pp", "gp", "ep", "sp", "cp"].filter(k => k in currency);
    const groups = INVENTORY.map(type => {
      const list = items.filter(i => i.type === type).sort((a, b) => a.name.localeCompare(b.name));
      if (!list.length) return "";
      const label = game.i18n.localize(CONFIG.Item.typeLabels?.[type] ?? type);
      return `<h3>${esc(label)}</h3><section class="rm-list">${list.map(i => this.#itemRow(i, { inventory: true })).join("")}</section>`;
    }).join("");
    return `
      <section class="rm-coins">${coins.map(k => `<div class="rm-coin ${k}"><b>${currency[k] ?? 0}</b><span>${k.toUpperCase()}</span></div>`).join("")}</section>
      ${groups || `<p class="rm-muted">${t("Sheet.NoItems")}</p>`}`;
  }

  #itemRow(item, { inventory = false } = {}) {
    const sys = item.system;
    const meta = [];
    const uses = usesLabel(item);
    if (uses) meta.push(`<i class="fa-solid fa-bolt"></i> ${uses}`);
    if (inventory && (sys.quantity ?? 1) !== 1) meta.push(`×${sys.quantity}`);
    if (item.type === "spell") {
      const prepared = sys.prepared ?? sys.preparation?.prepared;
      if (sys.level > 0 && prepared === false) meta.push(t("Sheet.NotPrepared"));
      if (sys.properties?.has?.("concentration")) meta.push(`<abbr title="${t("Sheet.Concentration")}">C</abbr>`);
      if (sys.properties?.has?.("ritual")) meta.push(`<abbr title="${t("Sheet.Ritual")}">R</abbr>`);
    }
    if (inventory && sys.equipped) meta.push(`<i class="fa-solid fa-shirt"></i>`);
    const usable = hasActivation(item);
    return `
      <div class="rm-item">
        <button class="rm-item-main" data-action="${usable ? "use" : "item-sheet"}" data-item-id="${item.id}">
          <img src="${esc(item.img)}" alt="">
          <span class="rm-grow"><span class="rm-item-name">${esc(item.name)}</span>
          <small class="rm-muted">${meta.join(" · ")}</small></span>
          ${usable ? `<i class="fa-solid fa-dice-d20 rm-accent"></i>` : ""}
        </button>
        <button class="rm-icon-btn" data-action="item-sheet" data-item-id="${item.id}" aria-label="${t("Sheet.Details")}">
          <i class="fa-solid fa-ellipsis-vertical"></i></button>
      </div>`;
  }

  /* -------------------------------------------- */
  /*  Actions                                     */
  /* -------------------------------------------- */

  #onChange(ev) {
    if (ev.target.matches(".rm-actor-select")) {
      const actor = fromUuidSync(ev.target.value);
      if (actor) this.setActor(actor);
    }
  }

  #onClick(ev) {
    const btn = ev.target.closest("[data-action]");
    if (!btn || btn.tagName === "SELECT") return;
    const action = btn.dataset.action;
    const actor = this.actor;
    vibrate(8);

    if (action === "open-actors") return this.shell?.openSidebar("actors");
    if (!actor) return;
    const item = btn.dataset.itemId ? actor.items.get(btn.dataset.itemId) : null;

    switch (action) {
      case "tab":
        this.tab = btn.dataset.tab;
        this.#render();
        this.el.querySelector(".rm-sheet-body")?.scrollTo?.(0, 0);
        return;
      case "full-sheet": return actor.sheet.render(true);
      case "hp-toggle":
        this.hpMode = !this.hpMode;
        this.#render();
        if (this.hpMode) this.el.querySelector(".rm-hp-input")?.focus();
        return;
      case "hp-apply": return safely(() => this.#applyHP(actor, btn.dataset.kind));
      case "init": return safely(() => Rolls.initiative(actor));
      case "check": return safely(() => Rolls.check(actor, btn.dataset.ability));
      case "save": return safely(() => Rolls.save(actor, btn.dataset.ability));
      case "skill": return safely(() => Rolls.skill(actor, btn.dataset.skill));
      case "death": return safely(() => Rolls.death(actor));
      case "use": return item && safely(() => Rolls.use(item));
      case "item-sheet": return item?.sheet.render(true);
      case "status": return safely(() => actor.toggleStatusEffect(btn.dataset.status));
      case "inspiration":
        return safely(() => actor.update({ "system.attributes.inspiration": !actor.system.attributes.inspiration }));
      case "exhaustion": {
        const value = Math.max(0, Math.min(6, (actor.system.attributes.exhaustion ?? 0) + Number(btn.dataset.delta)));
        return safely(() => actor.update({ "system.attributes.exhaustion": value }));
      }
      case "slot": {
        const key = btn.dataset.key;
        const index = Number(btn.dataset.index);
        const current = actor.system.spells?.[key]?.value ?? 0;
        // Tapping the last filled pip spends it; tapping an empty one fills up to there
        const value = index < current ? index : index + 1;
        return safely(() => actor.update({ [`system.spells.${key}.value`]: value }));
      }
      case "rest-short": return safely(() => actor.shortRest());
      case "rest-long": return safely(() => actor.longRest());
    }
  }

  async #applyHP(actor, kind) {
    const input = this.el.querySelector(".rm-hp-input");
    const amount = Math.abs(parseInt(input?.value, 10));
    if (!amount) return input?.focus();
    const hp = actor.system.attributes.hp;
    const max = hp.effectiveMax ?? ((hp.max ?? 0) + (hp.tempmax ?? 0));
    const update = {};
    if (kind === "damage") {
      const temp = hp.temp ?? 0;
      const fromTemp = Math.min(temp, amount);
      update["system.attributes.hp.temp"] = temp - fromTemp;
      update["system.attributes.hp.value"] = Math.max(0, hp.value - (amount - fromTemp));
    } else if (kind === "heal") {
      update["system.attributes.hp.value"] = Math.min(max, hp.value + amount);
    } else {
      update["system.attributes.hp.temp"] = Math.max(hp.temp ?? 0, amount);
    }
    input.value = "";
    input.blur();
    this.hpMode = false;
    await actor.update(update);
    this.#render();
  }
}
