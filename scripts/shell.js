import { MODULE_ID, t, esc, vibrate, setting, safely, attempt } from "./util.js";
import { MobileSheet } from "./sheet.js";
import { ADJUST, applyScale, guardChatKeyboard, autoScale, adjustment, stepAdjustment } from "./screen-fit.js";
import { TokenPanel } from "./token-panel.js";
import { initKeepAwake, initReconnect, isScreenKeptAwake } from "./session.js";
import { initImageViewer } from "./image-viewer.js";
import { buildReport, copyReport, issueUrl } from "./diagnostics.js";
import { showWhatsNew } from "./whats-new.js";

/** Foundry sidebar tabs reachable from the "More" menu: [tab, icon]. */
const SIDEBAR_TABS = [
  ["chat", "fa-solid fa-comments"],
  ["combat", "fa-solid fa-shield-halved"],
  ["scenes", "fa-solid fa-map"],
  ["actors", "fa-solid fa-users"],
  ["items", "fa-solid fa-suitcase"],
  ["journal", "fa-solid fa-book-open"],
  ["tables", "fa-solid fa-table-list"],
  ["cards", "fa-solid fa-id-badge"],
  ["macros", "fa-solid fa-code"],
  ["playlists", "fa-solid fa-music"],
  ["compendium", "fa-solid fa-book-atlas"],
  ["settings", "fa-solid fa-gears"]
];

/** Canvas quality presets for the "Graphics quality" page. mode = CONST.CANVAS_PERFORMANCE_MODES key. */
const GRAPHICS = [
  { id: "max", mode: "MAX", fps: 60, sharp: true, icon: "fa-solid fa-gem" },
  { id: "high", mode: "HIGH", fps: 60, sharp: true, icon: "fa-solid fa-image" },
  { id: "medium", mode: "MED", fps: 45, sharp: false, icon: "fa-solid fa-scale-balanced" },
  { id: "low", mode: "LOW", fps: 30, sharp: false, icon: "fa-solid fa-battery-full" }
];
const FPS_CHOICES = [30, 45, 60];

const NAV = [
  ["map", "fa-solid fa-map-location-dot"],
  ["sheet", "fa-solid fa-id-card"],
  ["chat", "fa-solid fa-comments"],
  ["combat", "fa-solid fa-shield-halved"],
  ["more", "fa-solid fa-bars"]
];

/**
 * The mobile layout: a bottom tab bar (Map, Sheet, Chat, Combat, More) over Foundry's own interface.
 * Chat, Combat and every other sidebar tab are Foundry's real ones shown full screen, so nothing is lost;
 * the Sheet is our touch sheet; the Map has floating buttons for touch tools.
 */
class MobileShell {
  ready = false;
  view = "map";
  tab = null;
  badges = { chat: 0, combat: 0 };
  touch = null;
  sheet = null;

  init(state) {
    this.touch = state.canvasTouch;
    document.body.insertAdjacentHTML("beforeend", `
      <section id="rm-sheet" class="rm-panel"></section>
      <section id="rm-more" class="rm-panel"></section>
      <div id="rm-fabs"></div>
      <nav id="rm-nav">${NAV.map(([id, icon]) => `
        <button data-view="${id}" aria-label="${t(`Nav.${id}`)}">
          <i class="${icon}"></i><span>${t(`Nav.${id}`)}</span><em class="rm-badge" hidden></em>
        </button>`).join("")}
      </nav>`);

    this.sheet = new MobileSheet(document.getElementById("rm-sheet"), this);
    document.getElementById("rm-nav").addEventListener("click", ev => {
      const btn = ev.target.closest("button[data-view]");
      if (btn) this.#onNav(btn.dataset.view);
    });
    document.getElementById("rm-more").addEventListener("click", ev => this.#onMore(ev));
    document.getElementById("rm-fabs").addEventListener("click", ev => this.#onFab(ev));

    this.tokenPanel = attempt("token panel", () => new TokenPanel({ openSheet: actor => this.openSheet(actor) }));
    if (this.touch) {
      this.touch.onToolChange = () => this.#renderFabs();
      this.touch.onOpenSheet = actor => this.openSheet(actor);
      if (this.tokenPanel) this.touch.onTokenMenu = token => this.tokenPanel.open(token);
    }
    attempt("keep awake", initKeepAwake);
    attempt("reconnect", initReconnect);
    attempt("image viewer", initImageViewer);

    attempt("sidebar", () => this.#markSidebarAncestors());
    attempt("scale", () => {
      applyScale();
      window.addEventListener("orientationchange", () => setTimeout(applyScale, 300));
      window.addEventListener("resize", () => applyScale());
    });
    attempt("chat keyboard", guardChatKeyboard);
    attempt("hooks", () => this.#registerHooks());
    attempt("map buttons", () => this.#renderFabs());
    this.setView("map");
    attempt("turn panel", () => this.#updateTurnPanel());
    this.ready = true;
    this.#firstRunTip();
  }

  /* -------------------------------------------- */
  /*  Views                                       */
  /* -------------------------------------------- */

  setView(view, tab = null) {
    this.view = view;
    this.tab = tab;
    const body = document.body;
    for (const v of ["map", "sheet", "sidebar", "more"]) body.classList.toggle(`rm-view-${v}`, v === view);

    const navKey = view === "sidebar" ? (["chat", "combat"].includes(tab) ? tab : "more") : view;
    for (const b of document.querySelectorAll("#rm-nav button")) b.classList.toggle("active", b.dataset.view === navKey);

    if (view !== "map") {
      canvas?.tokens?.hud?.close?.();
      this.tokenPanel?.close();
      this.touch?.cancelMove();
      this.touch?.stopPlacing();
    }
    if (view === "sheet") this.sheet.render();
    if (view === "more") {
      this.morePage = "main";
      this.#renderMore();
    }
    if (view === "sidebar") {
      this.#activateSidebarTab(tab);
      if (tab in this.badges) this.#setBadge(tab, 0);
    }
  }

  openSidebar(tab) {
    this.setView("sidebar", tab);
  }

  /** dnd5e: the touch sheet. Other systems: the system's own sheet, full screen. */
  openSheet(actor) {
    if (!this.hasMobileSheet) {
      const target = actor ?? this.sheet.actor;
      if (target) return target.sheet.render(true);
      return this.openSidebar("actors");
    }
    if (actor) this.sheet.setActor(actor, { render: false });
    this.setView("sheet");
  }

  get hasMobileSheet() {
    return game.system.id === "dnd5e";
  }

  #onNav(view) {
    vibrate(8);
    if (view === "map" && this.view === "map") return this.centerOnMine();
    if (view === "chat" || view === "combat") return this.openSidebar(view);
    if (view === "sheet" && !this.hasMobileSheet) return this.openSheet();
    if (view === "sheet" && this.view === "sheet") {
      return document.querySelector("#rm-sheet .rm-sheet-body")?.scrollTo({ top: 0, behavior: "smooth" });
    }
    this.setView(view);
  }

  #activateSidebarTab(tab) {
    const sb = ui.sidebar;
    if (!sb || !tab) return;
    try {
      if (sb.tabGroups?.primary !== tab) {
        if (typeof sb.activateTab === "function") sb.activateTab(tab);
        else sb.changeTab?.(tab, "primary");
      }
      if (sb.expanded === false) {
        if (typeof sb.expand === "function") sb.expand();
        else sb.toggleExpanded?.(true);
      }
    } catch (err) {
      console.warn(`${MODULE_ID} | could not open sidebar tab ${tab}`, err);
    }
    if (tab === "chat") setTimeout(() => ui.chat?.scrollBottom?.({ waitImages: true }), 50);
  }

  #setBadge(key, value) {
    this.badges[key] = value;
    const el = document.querySelector(`#rm-nav button[data-view="${key}"] .rm-badge`);
    if (!el) return;
    el.hidden = !value;
    el.textContent = value > 9 ? "9+" : (value === true ? "" : String(value));
  }

  /* -------------------------------------------- */
  /*  Map buttons                                 */
  /* -------------------------------------------- */

  #renderFabs() {
    const el = document.getElementById("rm-fabs");
    if (!el) return;
    const tc = this.touch;
    const tools = document.body.classList.contains("rm-tools");
    const fab = (action, icon, label, on = false) => `
      <button class="rm-fab ${on ? "on" : ""}" data-action="${action}" aria-label="${label}" data-tooltip="${label}">
        <i class="${icon}"></i></button>`;
    el.innerHTML = [
      tc ? fab("measure", "fa-solid fa-ruler", t("Map.Measure"), tc.tool === "measure") : "",
      tc ? fab("target", "fa-solid fa-bullseye", t("Map.Target"), tc.tool === "target") : "",
      tc ? fab("select", "fa-solid fa-object-group", t("Map.Select"), tc.tool === "select") : "",
      tc ? fab("tapmove", "fa-solid fa-shoe-prints", t("Map.TapMove"), tc.tapMove) : "",
      fab("tools", "fa-solid fa-screwdriver-wrench", t("Map.Tools"), tools),
      fab("center", "fa-solid fa-crosshairs", t("Map.Center"))
    ].join("");
  }

  #onFab(ev) {
    const btn = ev.target.closest("[data-action]");
    if (!btn) return;
    vibrate(8);
    const tc = this.touch;
    switch (btn.dataset.action) {
      case "center": return this.centerOnMine();
      case "measure":
      case "target":
      case "select": {
        tc.setTool(btn.dataset.action);
        const hint = { measure: "Map.MeasureHint", target: "Map.TargetHint", select: "Map.SelectHint" }[btn.dataset.action];
        if (tc.tool) ui.notifications.info(t(hint));
        return;
      }
      case "tapmove":
        tc.tapMove = !tc.tapMove;
        ui.notifications.info(t(tc.tapMove ? "Map.TapMoveOn" : "Map.TapMoveOff"));
        break;
      case "tools":
        document.body.classList.toggle("rm-tools");
        break;
    }
    this.#renderFabs();
  }

  centerOnMine() {
    if (!canvas?.ready) return;
    const tok = canvas.tokens.controlled.find(tk => tk.isOwner)
      ?? game.user.character?.getActiveTokens?.(true)?.[0]
      ?? canvas.tokens.placeables.find(tk => tk.isOwner && tk.actor?.type === "character");
    if (!tok) return ui.notifications.info(t("Map.NoToken"));
    tok.control({ releaseOthers: true });
    canvas.animatePan({ x: tok.center.x, y: tok.center.y, scale: Math.max(canvas.stage.scale.x, 0.8), duration: 250 });
  }

  /* -------------------------------------------- */
  /*  "More" menu                                 */
  /* -------------------------------------------- */

  #renderMore() {
    if (this.morePage === "graphics") return this.#renderGraphics();
    if (this.morePage === "diag") return this.#renderDiagnostics();
    const el = document.getElementById("rm-more");
    const tabs = SIDEBAR_TABS.filter(([id]) => ui[id] && (id !== "scenes" || game.user.isGM));
    const tile = (action, icon, label, extra = "", on = false) => `
      <button class="rm-tile ${on ? "on" : ""}" data-action="${action}" ${extra}><i class="${icon}"></i><span>${label}</span></button>`;
    const body = document.body.classList;
    el.innerHTML = `
      <h3>${t("More.Foundry")}</h3>
      <div class="rm-tiles">${tabs.map(([id, icon]) => tile("tab", icon, t(`Tab.${id}`), `data-tab="${id}"`)).join("")}</div>
      <h3>${t("More.Map")}</h3>
      <div class="rm-tiles">
        ${tile("tools", "fa-solid fa-screwdriver-wrench", t("Map.Tools"), "", body.contains("rm-tools"))}
        ${tile("hotbar", "fa-solid fa-bolt", t("More.Hotbar"), "", body.contains("rm-hotbar"))}
        ${game.user.isGM ? tile("pause", "fa-solid fa-pause", game.paused ? t("More.Resume") : t("More.Pause"), "", game.paused) : ""}
      </div>
      <h3>${t("Scale.Title")}</h3>
      <div class="rm-scale">
        <button class="rm-icon-btn" data-action="scale-down" aria-label="${t("Scale.Smaller")}" ${adjustment() <= ADJUST.min ? "disabled" : ""}>
          <i class="fa-solid fa-magnifying-glass-minus"></i></button>
        <div class="rm-scale-value">
          <b>${Math.round(adjustment() * 100)}%</b>
          <small>${t("Scale.Auto", { auto: Math.round(autoScale() * 100) })}</small>
        </div>
        <button class="rm-icon-btn" data-action="scale-up" aria-label="${t("Scale.Bigger")}" ${adjustment() >= ADJUST.max ? "disabled" : ""}>
          <i class="fa-solid fa-magnifying-glass-plus"></i></button>
        <button class="rm-btn" data-action="scale-reset" ${adjustment() === 1 ? "disabled" : ""}>${t("Scale.Reset")}</button>
      </div>
      <h3>${t("More.Phone")}</h3>
      <div class="rm-tiles">
        ${tile("graphics", "fa-solid fa-sliders", `${t("Gfx.Title")}: ${t(`Gfx.${this.#graphicsState().preset ?? "custom"}`)}`)}
        ${tile("fullscreen", "fa-solid fa-expand", t("More.Fullscreen"))}
        ${tile("install", "fa-solid fa-mobile-screen-button", t("More.Install"))}
        ${tile("quickroll", "fa-solid fa-forward-fast", t("More.QuickRoll"), "", !!setting("quickRoll"))}
        ${tile("haptics", "fa-solid fa-hand-pointer", t("More.Haptics"), "", setting("haptics") !== false)}
        ${tile("keepawake", "fa-solid fa-sun", t("More.KeepAwake"), "", setting("keepAwake") !== false)}
        ${tile("moveconfirm", "fa-solid fa-route", t("More.MoveConfirm"), "", setting("moveConfirm") !== false)}
        ${tile("alerts", "fa-solid fa-bell", t("More.Alerts"), "", setting("alerts") !== false)}
        ${tile("news", "fa-solid fa-gift", t("More.News"))}
        ${tile("diag", "fa-solid fa-stethoscope", t("Diag.Title"))}
        ${tile("desktop", "fa-solid fa-desktop", t("More.Desktop"))}
      </div>
      <div class="rm-tiles">
        ${tile("logout", "fa-solid fa-right-from-bracket", t("More.Logout"))}
      </div>
      <p class="rm-muted rm-center">${esc(game.world.title)} · ${esc(game.user.name)}</p>`;
  }

  #onMore(ev) {
    const btn = ev.target.closest("[data-action]");
    if (!btn) return;
    vibrate(8);
    const body = document.body.classList;
    switch (btn.dataset.action) {
      case "tab": return this.openSidebar(btn.dataset.tab);
      case "tools":
        body.toggle("rm-tools");
        this.#renderFabs();
        return this.setView("map");
      case "hotbar":
        body.toggle("rm-hotbar");
        return this.setView("map");
      case "pause":
        game.togglePause(!game.paused, { broadcast: true });
        return setTimeout(() => this.#renderMore(), 100);
      case "graphics":
        this.morePage = "graphics";
        this.gfxDraft = null;
        this.#renderMore();
        return document.getElementById("rm-more").scrollTo?.(0, 0);
      case "back":
        this.morePage = "main";
        return this.#renderMore();
      case "gfx-preset": {
        const p = GRAPHICS.find(g => g.id === btn.dataset.preset);
        this.gfxDraft = { mode: p.mode, fps: p.fps, sharp: p.sharp };
        return this.#renderMore();
      }
      case "gfx-fps":
        this.gfxDraft = { ...this.#graphicsState(), ...this.gfxDraft, fps: Number(btn.dataset.fps) };
        return this.#renderMore();
      case "gfx-sharp":
        this.gfxDraft = { ...this.#graphicsState(), ...this.gfxDraft };
        this.gfxDraft.sharp = !this.gfxDraft.sharp;
        return this.#renderMore();
      case "gfx-apply": return safely(() => this.#applyGraphics());
      case "keepawake":
      case "moveconfirm":
      case "alerts": {
        const key = { keepawake: "keepAwake", moveconfirm: "moveConfirm", alerts: "alerts" }[btn.dataset.action];
        return game.settings.set(MODULE_ID, key, setting(key) === false).then(() => {
          if (key === "keepAwake" && setting(key)) initKeepAwake();
          if (key === "moveConfirm") this.touch?.cancelMove();
          this.#renderMore();
        });
      }
      case "news": return showWhatsNew({ force: true });
      case "diag":
        this.morePage = "diag";
        return this.#renderMore();
      case "diag-copy":
        return copyReport(buildReport()).then(ok => ui.notifications[ok ? "info" : "warn"](t(ok ? "Diag.Copied" : "Diag.CopyFailed")));
      case "diag-issue":
        return window.open(issueUrl(buildReport()), "_blank", "noopener");
      case "scale-up":
      case "scale-down":
      case "scale-reset": {
        const dir = { "scale-up": 1, "scale-down": -1, "scale-reset": 0 }[btn.dataset.action];
        return stepAdjustment(dir, game.settings).then(() => this.#renderMore());
      }
      case "fullscreen": return this.#fullscreen();
      case "install": return this.#installHelp();
      case "quickroll":
        return game.settings.set(MODULE_ID, "quickRoll", !setting("quickRoll")).then(() => this.#renderMore());
      case "haptics":
        return game.settings.set(MODULE_ID, "haptics", setting("haptics") === false).then(() => this.#renderMore());
      case "desktop": return safely(() => this.#toDesktop());
      case "logout": {
        // Leave to the mobile entry page instead of Foundry's /join (which shows the "1024 x 768" warning).
        // Opening /join is what logs the user out of the world; the entry page does that itself.
        try { game.socket?.disconnect?.(); } catch { /* already gone */ }
        window.location.href = foundry.utils.getRoute(`modules/${MODULE_ID}/login.html`);
        return;
      }
    }
  }

  /* -------------------------------------------- */
  /*  Graphics quality                            */
  /* -------------------------------------------- */

  /** What the canvas uses now: mode key (LOW/MED/HIGH/MAX), fps, sharp (full device resolution), preset id. */
  #graphicsState() {
    const MODES = { LOW: 0, MED: 1, HIGH: 2, MAX: 3, ...CONST.CANVAS_PERFORMANCE_MODES };
    const read = (key, fallback) => {
      try { return game.settings.get("core", key) ?? fallback; } catch { return fallback; }
    };
    const value = read("performanceMode", canvas?.performance?.mode ?? MODES.HIGH);
    const mode = Object.keys(MODES).find(k => MODES[k] === value) ?? "HIGH";
    const fps = Number(read("maxFPS", 60)) || 60;
    const sharp = !!read("pixelRatioResolutionScaling", true);
    const preset = GRAPHICS.find(g => g.mode === mode && g.fps === fps && g.sharp === sharp)?.id ?? null;
    return { mode, fps, sharp, preset };
  }

  #renderGraphics() {
    const el = document.getElementById("rm-more");
    const now = this.#graphicsState();
    const draft = { ...now, ...this.gfxDraft };
    draft.preset = GRAPHICS.find(g => g.mode === draft.mode && g.fps === draft.fps && g.sharp === draft.sharp)?.id ?? null;
    const changed = draft.mode !== now.mode || draft.fps !== now.fps || draft.sharp !== now.sharp;
    el.innerHTML = `
      <div class="rm-page-head">
        <button class="rm-icon-btn" data-action="back" aria-label="${t("Gfx.Back")}"><i class="fa-solid fa-arrow-left"></i></button>
        <h2>${t("Gfx.Title")}</h2>
      </div>
      <p class="rm-muted">${t("Gfx.Intro")}</p>
      <h3>${t("Gfx.Quality")}</h3>
      <div class="rm-options">${GRAPHICS.map(g => `
        <button class="rm-option ${draft.mode === g.mode ? "on" : ""}" data-action="gfx-preset" data-preset="${g.id}">
          <i class="${g.icon}"></i>
          <span><b>${t(`Gfx.${g.id}`)}${now.preset === g.id ? ` <em>${t("Gfx.Current")}</em>` : ""}</b>
          <small>${t(`Gfx.${g.id}Hint`)}</small></span>
        </button>`).join("")}
      </div>
      <h3>${t("Gfx.Fps")}</h3>
      <div class="rm-chips">${FPS_CHOICES.map(f => `
        <button class="rm-chip ${draft.fps === f ? "on" : ""}" data-action="gfx-fps" data-fps="${f}">${f} FPS</button>`).join("")}
      </div>
      <p class="rm-muted rm-small-text">${t("Gfx.FpsHint")}</p>
      <h3>${t("Gfx.Sharp")}</h3>
      <button class="rm-option ${draft.sharp ? "on" : ""}" data-action="gfx-sharp">
        <i class="fa-solid ${draft.sharp ? "fa-toggle-on" : "fa-toggle-off"}"></i>
        <span><b>${t(draft.sharp ? "Gfx.SharpOn" : "Gfx.SharpOff")}</b><small>${t("Gfx.SharpHint")}</small></span>
      </button>
      <button class="rm-btn primary wide rm-apply" data-action="gfx-apply" ${changed ? "" : "disabled"}>
        <i class="fa-solid fa-rotate"></i> ${t("Gfx.Apply")}</button>`;
  }

  #renderDiagnostics() {
    const el = document.getElementById("rm-more");
    el.innerHTML = `
      <div class="rm-page-head">
        <button class="rm-icon-btn" data-action="back" aria-label="${t("Gfx.Back")}"><i class="fa-solid fa-arrow-left"></i></button>
        <h2>${t("Diag.Title")}</h2>
      </div>
      <p class="rm-muted">${t("Diag.Intro")}</p>
      <div class="rm-grid2">
        <button class="rm-btn primary" data-action="diag-copy"><i class="fa-solid fa-copy"></i> ${t("Diag.Copy")}</button>
        <button class="rm-btn" data-action="diag-issue"><i class="fa-brands fa-github"></i> ${t("Diag.Issue")}</button>
      </div>
      <p class="rm-muted rm-small-text">${t("Diag.Screen", { state: t(isScreenKeptAwake() ? "Diag.On" : "Diag.Off") })}</p>
      <pre class="rm-report">${esc(buildReport())}</pre>`;
  }

  async #applyGraphics() {
    const MODES = { LOW: 0, MED: 1, HIGH: 2, MAX: 3, ...CONST.CANVAS_PERFORMANCE_MODES };
    const draft = { ...this.#graphicsState(), ...this.gfxDraft };
    const set = async (key, value) => {
      try { await game.settings.set("core", key, value); } catch (err) { console.warn(`${MODULE_ID} | core.${key}`, err); }
    };
    await set("performanceMode", MODES[draft.mode]);
    await set("maxFPS", draft.fps);
    await set("pixelRatioResolutionScaling", draft.sharp);
    this.gfxDraft = null;
    ui.notifications.info(t("Gfx.Applied"));
    setTimeout(() => window.location.reload(), 1200);
  }

  async #fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    } catch {
      this.#installHelp(); // iPhone Safari has no fullscreen: the installed app is the way
    }
  }

  #installHelp() {
    const DialogV2 = foundry.applications.api.DialogV2;
    DialogV2.prompt({
      window: { title: t("Install.Title") },
      content: `<div class="rm-install">
        <h4><i class="fa-brands fa-apple"></i> iPhone / iPad (Safari)</h4><p>${t("Install.iOS")}</p>
        <h4><i class="fa-brands fa-android"></i> Android (Chrome)</h4><p>${t("Install.Android")}</p>
        <p class="rm-muted">${t("Install.Note")}</p>
        <p><a class="rm-btn primary" href="${foundry.utils.getRoute(`modules/${MODULE_ID}/login.html`)}">${t("Install.OpenLogin")}</a></p></div>`,
      ok: { label: "OK" }
    });
  }

  async #toDesktop() {
    const DialogV2 = foundry.applications.api.DialogV2;
    const yes = await DialogV2.confirm({
      window: { title: t("More.Desktop") },
      content: `<p>${t("More.DesktopConfirm")}</p>`
    });
    if (!yes) return;
    await game.settings.set(MODULE_ID, "mode", "off");
    window.location.reload();
  }

  /* -------------------------------------------- */
  /*  Hooks                                       */
  /* -------------------------------------------- */

  /**
   * Foundry v13 wraps the sidebar in containers that trap "position: fixed" (transforms, CSS containment).
   * Mark them so the stylesheet can neutralise that while the sidebar is shown full screen.
   */
  #markSidebarAncestors() {
    for (let el = document.getElementById("sidebar")?.parentElement; el && el !== document.body; el = el.parentElement) {
      el.classList.add("rm-sidebar-chain");
    }
  }

  /**
   * Actors list: "Put on the map" (then tap where), easier than dragging on a phone.
   * Registered during "init": Foundry builds the sidebar's menus before "ready".
   */
  registerEarlyHooks(touch) {
    this.touch = touch;
    const actorOf = li => {
      const el = li instanceof HTMLElement ? li : li?.[0];
      const id = el?.dataset?.entryId ?? el?.dataset?.documentId;
      return id ? game.actors?.get(id) ?? null : null;
    };
    const usable = li => !!this.touch && !!canvas?.ready && !!canvas.scene && game.user.can("TOKEN_CREATE") && !!actorOf(li);
    const place = li => {
      const actor = actorOf(li);
      if (!actor || !this.touch) return;
      this.setView("map");
      this.touch.startPlacing(actor);
    };
    const addPlaceOption = (app, options) => {
      if (!Array.isArray(options) || options.some(o => o?.rmPlace)) return;
      const docName = app?.documentName ?? app?.collection?.documentName ?? app?.constructor?.documentName;
      if (docName && docName !== "Actor") return;
      options.unshift({
        rmPlace: true,
        name: t("Map.PlaceOnMap"),
        label: t("Map.PlaceOnMap"),
        icon: '<i class="fa-solid fa-person-circle-plus"></i>',
        condition: usable,
        visible: usable,
        callback: place,
        onClick: (_event, li) => place(li)
      });
    };
    for (const hook of ["getActorContextOptions", "getActorDirectoryContextOptions", "getActorDirectoryEntryContext", "getDocumentDirectoryContextOptions"]) {
      Hooks.on(hook, addPlaceOption);
    }
  }

  #registerHooks() {
    Hooks.on("renderSidebar", () => this.#markSidebarAncestors());


    // Rolls: badge on the Chat tab + a short result card over whatever is open
    const diceSoNice = game.modules.get("dice-so-nice")?.active;
    const onMessage = msg => {
      if (!msg?.visible) return;
      if (this.view === "sidebar" && this.tab === "chat") return;
      this.#setBadge("chat", this.badges.chat + 1);
      if (this.#isWhisperToMe(msg)) return this.#whisperToast(msg);
      if (!diceSoNice || !msg.rolls?.length) this.#rollToast(msg);
    };
    Hooks.on("createChatMessage", onMessage);
    if (diceSoNice) {
      Hooks.on("diceSoNiceRollComplete", id => {
        if (this.view === "sidebar" && this.tab === "chat") return;
        this.#rollToast(game.messages.get(id));
      });
    }

    Hooks.on("updateCombat", (combat, changed) => {
      this.#updateTurnPanel();
      if (!("turn" in changed || "round" in changed) || !combat.started) return;
      if (!this.#isMyTurn(combat)) return;
      vibrate([80, 60, 80]);
      if (!(this.view === "sidebar" && this.tab === "combat")) this.#setBadge("combat", true);
    });
    for (const hook of ["createCombat", "deleteCombat", "combatStart", "updateCombatant", "deleteCombatant"]) {
      Hooks.on(hook, () => this.#updateTurnPanel());
    }

    for (const hook of ["controlToken", "createCombatant", "deleteCombatant", "updateCombat", "createCombat", "deleteCombat"]) {
      Hooks.on(hook, () => { if (this.touch?.tool === "select") this.touch.updateSelectBar(); });
    }

    Hooks.on("controlToken", (token, controlled) => {
      if (controlled && token.actor?.isOwner) this.sheet.setActor(token.actor, { render: this.view === "sheet" });
    });

    // A new scene: forget a half-finished measurement or target mode
    Hooks.on("canvasReady", () => {
      if (this.touch?.tool) this.touch.setTool(this.touch.tool);
      this.touch?.cancelMove();
      this.#renderFabs();
      this.#watchPings();
    });
    this.#watchPings();
  }

  /** A small card with the result of a roll, so it can be seen without opening the chat. */
  #rollToast(msg) {
    if (!msg?.rolls?.length) return;
    const visible = msg.isContentVisible !== false;
    const totals = visible ? msg.rolls.map(r => r.total).filter(n => Number.isFinite(n)) : [];
    const strip = html => {
      const div = document.createElement("div");
      div.innerHTML = html ?? "";
      return div.textContent.replace(/\s+/g, " ").trim();
    };
    const flavor = strip(msg.flavor) || msg.rolls.map(r => r.formula).filter(Boolean).join(" + ");
    const who = msg.alias ?? msg.speaker?.alias ?? msg.author?.name ?? "";

    this.#toast({
      icon: "fa-solid fa-dice-d20",
      title: who,
      text: flavor,
      value: totals.length ? totals.join(" · ") : "?",
      onClick: () => this.openSidebar("chat")
    });
    vibrate(20);
  }

  /** The card at the top of the screen (rolls, whispers, pings). */
  #toast({ icon, title, text, value = "", onClick, duration = 6000 }) {
    let el = document.getElementById("rm-roll-toast");
    if (!el) {
      el = document.createElement("button");
      el.id = "rm-roll-toast";
      el.type = "button";
      el.addEventListener("click", () => {
        el.classList.remove("show");
        this.toastClick?.();
      });
      document.body.append(el);
    }
    this.toastClick = onClick;
    el.innerHTML = `
      <i class="${icon}"></i>
      <span class="rm-roll-text"><b>${esc(title)}</b><small>${esc(String(text ?? "").slice(0, 90))}</small></span>
      ${value !== "" ? `<span class="rm-roll-total">${esc(value)}</span>` : ""}`;
    el.classList.add("show");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove("show"), duration);
  }

  /* -------------------------------------------- */
  /*  Alerts: whispers and pings                  */
  /* -------------------------------------------- */

  #isWhisperToMe(msg) {
    const authorId = msg.author?.id ?? msg.user?.id ?? msg.author;
    return (msg.whisper?.length ?? 0) > 0 && msg.whisper.includes(game.user.id) && authorId !== game.user.id;
  }

  #whisperToast(msg) {
    if (setting("alerts") === false) return;
    const div = document.createElement("div");
    div.innerHTML = msg.content ?? "";
    const from = msg.author?.name ?? msg.alias ?? "";
    vibrate([40, 50, 40]);
    this.#toast({
      icon: "fa-solid fa-envelope",
      title: t("Alerts.Whisper", { name: from }),
      text: div.textContent.replace(/\s+/g, " ").trim(),
      onClick: () => this.openSidebar("chat"),
      duration: 8000
    });
  }

  /** Vibrate when someone pings the map; a GM ping also shows a card that takes you there. */
  #watchPings() {
    const controls = canvas?.controls;
    if (!controls || controls._rmPingWatched || typeof controls.handlePing !== "function") return;
    controls._rmPingWatched = true;
    const original = controls.handlePing;
    controls.handlePing = (user, position, options = {}) => {
      try {
        if (user && user.id !== game.user.id && setting("alerts") !== false) {
          vibrate(user.isGM ? [60, 40, 60] : 25);
          if (user.isGM && position) {
            this.#toast({
              icon: "fa-solid fa-location-crosshairs",
              title: t("Alerts.Ping", { name: user.name }),
              text: t("Alerts.PingHint"),
              onClick: () => {
                this.setView("map");
                canvas.animatePan({ x: position.x, y: position.y, duration: 300 });
              }
            });
          }
        }
      } catch (err) { console.warn("rpgzada-mobile | ping alert", err); }
      return original.call(controls, user, position, options);
    };
  }

  /* -------------------------------------------- */
  /*  "Your turn" panel                           */
  /* -------------------------------------------- */

  #isMyTurn(combat) {
    const c = combat?.started ? combat.combatant : null;
    return !!c && !game.user.isGM && !!(c.isOwner ?? c.actor?.isOwner);
  }

  #updateTurnPanel() {
    const combat = game.combat;
    let el = document.getElementById("rm-turn");
    if (!this.#isMyTurn(combat)) {
      if (el) el.hidden = true;
      document.body.classList.remove("rm-my-turn");
      return;
    }
    if (!el) {
      el = document.createElement("section");
      el.id = "rm-turn";
      el.addEventListener("click", ev => {
        const action = ev.target.closest("[data-action]")?.dataset.action;
        if (action === "end") {
          vibrate(15);
          safely(() => game.combat?.nextTurn());
        } else if (action === "tracker") {
          this.openSidebar("combat");
        }
      });
      document.body.append(el);
    }
    el.innerHTML = `
      <i class="fa-solid fa-hourglass-half"></i>
      <span class="rm-turn-text"><b>${t("Combat.YourTurnTitle")}</b><small>${esc(combat.combatant.name)} · ${t("Combat.Round", { round: combat.round })}</small></span>
      <button type="button" class="rm-btn" data-action="tracker" aria-label="${t("Nav.combat")}"><i class="fa-solid fa-list-ol"></i></button>
      <button type="button" class="rm-btn primary" data-action="end"><i class="fa-solid fa-forward-step"></i> ${t("Combat.EndTurn")}</button>`;
    el.hidden = false;
    document.body.classList.add("rm-my-turn");
  }

  #firstRunTip() {
    if ((game.release?.generation ?? 13) >= 14) {
      try {
        const betaKey = `${MODULE_ID}.v14BetaShown`;
        if (!localStorage.getItem(betaKey)) {
          localStorage.setItem(betaKey, "1");
          ui.notifications.info(t("Tip.V14Beta"));
        }
      } catch { /* storage unavailable */ }
    }
    const key = `${MODULE_ID}.tipShown`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch { return; }
    ui.notifications.info(t("Tip.Gestures"), { permanent: true });
  }
}

export const Shell = new MobileShell();
