(function (global) {
  "use strict";

  const Data = global.LedgerData;
  const Wheel = global.LedgerWheel;
  const Wallpaper = global.LedgerWallpaper;

  let state = Data.loadState();
  let ui = {
    tab: "season", // "season" | "wheel" | "year" | "phone"
    welcomeMode: "home", // "home" | "draft" | "qa"
    qaStep: 0,
    qaDraft: null,
    wheelMode: "seasons", // "seasons" | "years"
    wheelYear: "2027",
    wheelSeasonId: state.activeSeasonId || "s1",
    wheelCompare: "2026", // "none" | "2026" | "2027" | "2028" | "s1".."s6"
    toastTimer: null
  };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getSeason(id) {
    return Data.SEASONS.find(function (s) { return s.id === id; }) || Data.SEASONS[0];
  }

  function getNextSeasonId(id) {
    const idx = Data.SEASONS.findIndex(function (s) { return s.id === id; });
    if (idx === -1 || idx === Data.SEASONS.length - 1) return Data.SEASONS[0].id;
    return Data.SEASONS[idx + 1].id;
  }

  function commit(label, withUndo) {
    Data.saveState(state);
    if (label) showToast(label, !!withUndo);
  }

  function mutate(label, fn, rerender) {
    Data.pushUndo(state, label);
    fn();
    commit(label, true);
    if (rerender !== false) render();
  }

  function showToast(message, showUndoBtn) {
    const root = document.getElementById("toast-root");
    if (!root) return;
    if (ui.toastTimer) clearTimeout(ui.toastTimer);
    root.innerHTML =
      '<div class="toast">' +
        '<span>' + esc(message) + '</span>' +
        (showUndoBtn ? '<button type="button" class="toast-undo" data-action="undo">Undo</button>' : '') +
      '</div>';
    ui.toastTimer = setTimeout(function () {
      root.innerHTML = "";
    }, 5000);
  }

  function closeModal() {
    const root = document.getElementById("modal-root");
    if (root) root.innerHTML = "";
  }

  function openSheet(title, bodyHtml) {
    const root = document.getElementById("modal-root");
    if (!root) return;
    root.innerHTML =
      '<div class="modal-backdrop" data-action="close-modal-backdrop">' +
        '<div class="sheet" role="dialog" aria-modal="true">' +
          '<div class="sheet-handle"></div>' +
          '<div class="sheet-header">' +
            '<h2 class="sheet-title">' + esc(title) + '</h2>' +
            '<button type="button" class="pill-btn" data-action="close-modal">Done</button>' +
          '</div>' +
          bodyHtml +
        '</div>' +
      '</div>';
  }

  function initQaDraft() {
    ui.qaDraft = {
      proud1: state.reflection2026.proud[0] || "",
      proud2: state.reflection2026.proud[1] || "",
      proud3: state.reflection2026.proud[2] || "",
      mistake: state.reflection2026.mistake || "",
      remember: state.reflection2026.remember || "",
      puttingOff: state.reflection2026.puttingOff || "",
      grateful: state.reflection2026.grateful || "",
      oneBigGoal: state.oneBigGoal || "",
      experiences: (state.experiences || []).join("\n"),
      habitTitle: "",
      habitHardDay: "",
      habitAreaId: (state.areas[0] && state.areas[0].id) || "body",
      letGo1: (state.letGo && state.letGo[0]) || "",
      letGo2: (state.letGo && state.letGo[1]) || "",
      letGo3: (state.letGo && state.letGo[2]) || ""
    };
  }

  /* ======================== RENDERERS ======================== */

  function renderWelcome() {
    if (ui.welcomeMode === "draft") return renderDraftReview();
    if (ui.welcomeMode === "qa") return renderQaFlow(true);

    return (
      '<main class="screen screen--welcome">' +
        '<div class="welcome-hero">' +
          '<div class="eyebrow">Private · On this phone only</div>' +
          '<h1 class="welcome-title">Season Folio</h1>' +
          '<p class="welcome-copy">A calm ledger for what you want to live this season, a real wheel to see your year clearly, and a place to look back without noise or scores.</p>' +
          '<div class="card card--paper">' +
            '<div class="eyebrow mb-sm">How it stays yours</div>' +
            '<p class="small muted" style="margin:0;">Everything lives locally on your phone. Nothing enters your ledger unless you write it or approve it. Zero accounts, zero trackers, zero notifications.</p>' +
          '</div>' +
        '</div>' +
        '<div class="welcome-actions">' +
          '<button type="button" class="btn btn--primary btn--full" data-action="welcome-draft">Review my 2027 draft</button>' +
          '<button type="button" class="btn btn--secondary btn--full" data-action="welcome-qa">Talk it through</button>' +
          '<button type="button" class="btn btn--ghost btn--full" data-action="welcome-blank">Start blank</button>' +
        '</div>' +
      '</main>'
    );
  }

  function renderDraftReview() {
    const areasHtml = state.areas.map(function (area, idx) {
      const areaGoals = state.goals.filter(function (g) { return g.areaId === area.id && g.status === "active"; });
      return (
        '<div class="area-card">' +
          '<div class="area-header">' +
            '<div class="area-title-wrap">' +
              '<span class="area-dot" style="background:' + esc(area.colour) + '"></span>' +
              '<input type="text" class="inline-input area-name" value="' + esc(area.name) + '" data-edit="area-name" data-area-id="' + esc(area.id) + '" aria-label="Area name">' +
            '</div>' +
            '<div class="row-gap">' +
              (idx > 0 ? '<button type="button" class="mini-btn" data-action="move-area-up" data-area-id="' + esc(area.id) + '" title="Move up">Up</button>' : '') +
              (state.areas.length > 1 ? '<button type="button" class="mini-btn" data-action="delete-area" data-area-id="' + esc(area.id) + '">Remove</button>' : '') +
            '</div>' +
          '</div>' +
          '<div class="goal-list">' +
            areaGoals.map(function (g) {
              return (
                '<div class="goal-row">' +
                  '<div class="goal-row__main">' +
                    '<div class="goal-body">' +
                      '<input type="text" class="inline-input goal-title-input" value="' + esc(g.title) + '" data-edit="goal-title" data-goal-id="' + esc(g.id) + '" aria-label="Goal title">' +
                      '<div class="goal-meta">' +
                        '<span class="meta-tag">' + esc(g.layer === "season" ? getSeason(g.seasonId).label : (g.layer === "year" ? "Year" : "Life")) + '</span>' +
                        (g.condition ? '<span class="meta-tag meta-tag--warm">' + esc(g.condition) + '</span>' : '') +
                      '</div>' +
                    '</div>' +
                    '<button type="button" class="mini-btn" data-action="delete-goal-inline" data-goal-id="' + esc(g.id) + '">Remove</button>' +
                  '</div>' +
                '</div>'
              );
            }).join("") +
          '</div>' +
        '</div>'
      );
    }).join("");

    return (
      '<main class="screen" style="padding-bottom:40px;">' +
        '<div class="top-header">' +
          '<div>' +
            '<div class="eyebrow">From your 2027 notes</div>' +
            '<h1 class="page-title">Review your draft</h1>' +
          '</div>' +
          '<button type="button" class="pill-btn" data-action="welcome-back">Back</button>' +
        '</div>' +
        '<p class="small muted mb-md">Rename, reorder, or remove anything before saving. Nothing is fixed in stone.</p>' +
        areasHtml +
        (state.areas.length < 6 ? '<button type="button" class="btn btn--secondary btn--full mb-md" data-action="add-area">+ Add an area</button>' : '') +
        '<button type="button" class="btn btn--primary btn--full" data-action="confirm-draft">Put it in my ledger</button>' +
      '</main>'
    );
  }

  function renderQaFlow(isOnboarding) {
    if (!ui.qaDraft) initQaDraft();
    const d = ui.qaDraft;
    const totalSteps = 5;
    const step = ui.qaStep;
    let stepHtml = "";

    if (step === 0) {
      stepHtml =
        '<div class="eyebrow">Step 1 of 5 · Optional reflection</div>' +
        '<h2 class="qa-prompt">What did 2026 teach me?</h2>' +
        '<p class="qa-sub">Be honest with yourself. This is not about making the year sound perfect.</p>' +
        '<div class="field-group">' +
          '<label class="field-label">Three things I am genuinely proud of</label>' +
          '<input class="field-input mb-sm" placeholder="1." value="' + esc(d.proud1) + '" data-qa="proud1">' +
          '<input class="field-input mb-sm" placeholder="2." value="' + esc(d.proud2) + '" data-qa="proud2">' +
          '<input class="field-input" placeholder="3." value="' + esc(d.proud3) + '" data-qa="proud3">' +
        '</div>' +
        '<div class="field-group">' +
          '<label class="field-label">One mistake I learned something from</label>' +
          '<input class="field-input" placeholder="What it showed me" value="' + esc(d.mistake) + '" data-qa="mistake">' +
        '</div>' +
        '<div class="field-group">' +
          '<label class="field-label">One experience I will always remember</label>' +
          '<input class="field-input" placeholder="A moment worth keeping" value="' + esc(d.remember) + '" data-qa="remember">' +
        '</div>' +
        '<div class="field-group">' +
          '<label class="field-label">One thing I kept putting off</label>' +
          '<input class="field-input" placeholder="No judgement, just naming it" value="' + esc(d.puttingOff) + '" data-qa="puttingOff">' +
        '</div>' +
        '<div class="field-group">' +
          '<label class="field-label">One thing I am truly grateful for</label>' +
          '<input class="field-input" placeholder="Person, place, or quiet turning point" value="' + esc(d.grateful) + '" data-qa="grateful">' +
        '</div>';
    } else if (step === 1) {
      stepHtml =
        '<div class="eyebrow">Step 2 of 5 · The year ahead</div>' +
        '<h2 class="qa-prompt">One goal for 2027</h2>' +
        '<p class="qa-sub">What is the one goal that would make you look back on 2027 and feel like it was a year well spent?</p>' +
        '<div class="field-group">' +
          '<textarea class="field-textarea" placeholder="Write it plainly, in your own words..." data-qa="oneBigGoal">' + esc(d.oneBigGoal) + '</textarea>' +
        '</div>';
    } else if (step === 2) {
      stepHtml =
        '<div class="eyebrow">Step 3 of 5 · Seasons worth living</div>' +
        '<h2 class="qa-prompt">2027 experiences</h2>' +
        '<p class="qa-sub">Places, skills, or people to reconnect with while this season of life is here. One per line.</p>' +
        '<div class="field-group">' +
          '<textarea class="field-textarea" style="min-height:110px;" placeholder="Innsbruck and Hintertux&#10;Van weekends in Spain&#10;Unrushed weekend with family" data-qa="experiences">' + esc(d.experiences) + '</textarea>' +
        '</div>';
    } else if (step === 3) {
      stepHtml =
        '<div class="eyebrow">Step 4 of 5 · One steady habit</div>' +
        '<h2 class="qa-prompt">An anchor habit, and its hard-day version</h2>' +
        '<p class="qa-sub">Pick one habit you want to hold gently, plus the easiest version you could still manage on a difficult day.</p>' +
        '<div class="field-group">' +
          '<label class="field-label">Habit</label>' +
          '<input class="field-input" placeholder="e.g. Move daily: run, ski, salsa" value="' + esc(d.habitTitle) + '" data-qa="habitTitle">' +
        '</div>' +
        '<div class="field-group">' +
          '<label class="field-label">Easiest version on a hard day</label>' +
          '<input class="field-input" placeholder="e.g. A 15-minute walk outside counts" value="' + esc(d.habitHardDay) + '" data-qa="habitHardDay">' +
        '</div>' +
        '<div class="field-group">' +
          '<label class="field-label">Area</label>' +
          '<select class="field-select" data-qa="habitAreaId">' +
            state.areas.map(function (a) {
              return '<option value="' + esc(a.id) + '"' + (d.habitAreaId === a.id ? ' selected' : '') + '>' + esc(a.name) + '</option>';
            }).join("") +
          '</select>' +
        '</div>';
    } else {
      stepHtml =
        '<div class="eyebrow">Step 5 of 5 · Make room</div>' +
        '<h2 class="qa-prompt">What to leave behind</h2>' +
        '<p class="qa-sub">In 2027, I am ready to let go of up to three things.</p>' +
        '<div class="field-group">' +
          '<input class="field-input mb-sm" placeholder="1." value="' + esc(d.letGo1) + '" data-qa="letGo1">' +
          '<input class="field-input mb-sm" placeholder="2." value="' + esc(d.letGo2) + '" data-qa="letGo2">' +
          '<input class="field-input" placeholder="3." value="' + esc(d.letGo3) + '" data-qa="letGo3">' +
        '</div>';
    }

    const navHtml =
      '<div class="qa-nav">' +
        (step > 0
          ? '<button type="button" class="pill-btn" data-action="qa-prev">Back</button>'
          : '<button type="button" class="pill-btn" data-action="' + (isOnboarding ? 'welcome-back' : 'close-modal') + '">Close</button>') +
        '<div class="row-gap">' +
          (step < totalSteps - 1
            ? '<button type="button" class="pill-btn" data-action="qa-next">Skip</button><button type="button" class="pill-btn pill-btn--accent" data-action="qa-next">Next</button>'
            : '<button type="button" class="pill-btn pill-btn--accent" data-action="qa-finish">Save to ledger</button>') +
        '</div>' +
      '</div>';

    if (isOnboarding) {
      return (
        '<main class="screen" style="padding-bottom:40px;">' +
          '<div class="eyebrow mb-sm">Talk it through</div>' +
          '<div class="qa-step-card">' + stepHtml + navHtml + '</div>' +
        '</main>'
      );
    }
    return '<div class="qa-step-card" style="margin-bottom:0;">' + stepHtml + navHtml + '</div>';
  }

  function renderSeasonTab() {
    const season = getSeason(state.activeSeasonId);
    const layer = state.activeLayer || "season";
    const stances = (state.stances && state.stances[season.id]) || {};

    const seasonStrip = layer === "season"
      ? '<div class="season-strip" role="tablist" aria-label="Seasons">' +
          Data.SEASONS.map(function (s) {
            return '<button type="button" class="season-chip' + (s.id === season.id ? ' is-active' : '') + '" data-action="select-season" data-season-id="' + s.id + '">' + esc(s.label) + '</button>';
          }).join("") +
        '</div>' +
        '<div class="season-banner">' +
          '<div class="season-banner__top">' +
            '<span class="season-banner__name">' + esc(season.label) + '</span>' +
            '<span class="small soft">Until ' + esc(season.endDate) + '</span>' +
          '</div>' +
          '<textarea rows="2" class="inline-input season-banner__note" style="resize:none;line-height:1.4;" placeholder="One calm line for what this season holds..." data-edit="season-summary" data-season-id="' + season.id + '" aria-label="Season summary">' + esc((state.seasonSummaries && state.seasonSummaries[season.id]) || "") + '</textarea>' +
        '</div>'
      : '';

    const areasHtml = state.areas.map(function (area) {
      const stance = stances[area.id] || "steady";
      const stanceLabel = stance === "lead" ? "Lead" : (stance === "quiet" ? "Quiet by choice" : "Steady");
      const areaGoals = state.goals.filter(function (g) {
        if (g.areaId !== area.id) return false;
        if (g.status === "later" || g.status === "letgo") return false;
        if (layer === "season") return g.layer === "season" && g.seasonId === season.id;
        return g.layer === layer;
      });

      const goalsHtml = areaGoals.length
        ? '<div class="goal-list">' + areaGoals.map(renderGoalRow).join("") + '</div>'
        : '<p class="small soft" style="margin:4px 0 6px;">' +
            (layer === "season" && stance === "quiet"
              ? "Quiet by choice this season."
              : "Nothing written here yet.") +
          '</p>';

      return (
        '<section class="area-card' + (layer === "season" && stance === "quiet" ? ' area-card--quiet' : '') + '">' +
          '<div class="area-header">' +
            '<div class="area-title-wrap">' +
              '<span class="area-dot" style="background:' + esc(area.colour) + '"></span>' +
              '<input type="text" class="inline-input area-name" value="' + esc(area.name) + '" data-edit="area-name" data-area-id="' + esc(area.id) + '" aria-label="Area name">' +
            '</div>' +
            (layer === "season"
              ? '<button type="button" class="stance-badge stance-badge--' + stance + '" data-action="cycle-stance" data-season-id="' + season.id + '" data-area-id="' + esc(area.id) + '" title="Tap to switch stance">' + stanceLabel + '</button>'
              : '') +
          '</div>' +
          goalsHtml +
          '<div class="area-footer">' +
            '<button type="button" class="text-link" data-action="add-goal-inline" data-area-id="' + esc(area.id) + '">+ Add</button>' +
            '<button type="button" class="text-link text-link--muted" data-action="open-area-sheet" data-area-id="' + esc(area.id) + '">Area options</button>' +
          '</div>' +
        '</section>'
      );
    }).join("");

    return (
      '<main class="screen">' +
        '<header class="top-header">' +
          '<div>' +
            '<div class="eyebrow">' + esc(state.activeYear) + ' · Season Folio</div>' +
            '<h1 class="page-title">' + esc(layer === "season" ? season.label : (layer === "year" ? state.activeYear + " Year" : "Life")) + '</h1>' +
          '</div>' +
          '<div class="header-actions">' +
            '<button type="button" class="pill-btn pill-btn--tint" data-action="open-sunday">Sunday</button>' +
            '<button type="button" class="pill-btn" data-action="open-qa">Talk</button>' +
          '</div>' +
        '</header>' +
        '<div class="segmented" role="tablist" aria-label="Horizon layer">' +
          '<button type="button" class="segmented__btn' + (layer === "season" ? ' is-active' : '') + '" data-action="select-layer" data-layer="season">Season</button>' +
          '<button type="button" class="segmented__btn' + (layer === "year" ? ' is-active' : '') + '" data-action="select-layer" data-layer="year">Year</button>' +
          '<button type="button" class="segmented__btn' + (layer === "life" ? ' is-active' : '') + '" data-action="select-layer" data-layer="life">Life</button>' +
        '</div>' +
        seasonStrip +
        areasHtml +
        (state.areas.length < 6 ? '<button type="button" class="btn btn--secondary btn--full" data-action="add-area">+ Add area</button>' : '') +
      '</main>'
    );
  }

  function renderGoalRow(g) {
    const isDone = g.status === "done";
    const isDirection = g.type === "direction";
    const checkBtn = isDirection
      ? '<span class="check-btn check-btn--direction" title="Direction, not a score">·</span>'
      : '<button type="button" class="check-btn' + (isDone ? ' is-done' : '') + '" data-action="toggle-goal-done" data-goal-id="' + esc(g.id) + '" aria-label="Mark done">' + (isDone ? '✓' : '') + '</button>';

    const tags = [];
    if (g.type === "decision") tags.push('<span class="meta-tag meta-tag--accent">' + (isDone ? 'Decided' : 'Decision') + '</span>');
    if (g.condition) tags.push('<span class="meta-tag meta-tag--warm">' + esc(g.condition) + '</span>');
    if (g.hiddenOnWallpaper) tags.push('<span class="meta-tag">Private on Lock Screen</span>');

    const ongoingHtml = g.type === "ongoing"
      ? '<div class="hard-day-box">' +
          '<strong>Hard-day version: </strong>' +
          '<input type="text" class="inline-input" style="display:block;width:100%;margin-top:2px;font-size:12.5px;" value="' + esc(g.hardDayVersion || "") + '" placeholder="Easiest version on a tough day" data-edit="goal-hardday" data-goal-id="' + esc(g.id) + '" aria-label="Hard-day version">' +
        '</div>' +
        '<div class="ongoing-bar">' +
          '<span class="ongoing-count">This season: <strong>' + (Number(g.count) || 0) + (g.target ? ' of ' + esc(g.target) : '') + '</strong></span>' +
          '<div class="ongoing-controls">' +
            '<button type="button" class="mini-btn" data-action="dec-count" data-goal-id="' + esc(g.id) + '" aria-label="Decrease count">-1</button>' +
            '<button type="button" class="mini-btn mini-btn--accent" data-action="inc-count" data-goal-id="' + esc(g.id) + '" aria-label="Add one">+1</button>' +
          '</div>' +
        '</div>'
      : '';

    return (
      '<div class="goal-row' + (isDone ? ' is-done' : '') + '">' +
        '<div class="goal-row__main">' +
          checkBtn +
          '<div class="goal-body">' +
            '<input type="text" class="inline-input goal-title-input" value="' + esc(g.title) + '" data-edit="goal-title" data-goal-id="' + esc(g.id) + '" aria-label="Goal title">' +
            (tags.length ? '<div class="goal-meta">' + tags.join("") + '</div>' : '') +
            (g.note ? '<div class="goal-note">' + esc(g.note) + '</div>' : '') +
            ongoingHtml +
          '</div>' +
          '<button type="button" class="goal-more-btn" data-action="open-goal-sheet" data-goal-id="' + esc(g.id) + '" aria-label="Edit goal">···</button>' +
        '</div>' +
      '</div>'
    );
  }

  function getWheelMap(key) {
    if (key === "2026" || key === "2027" || key === "2028") {
      if (!state.wheels.yearly[key]) state.wheels.yearly[key] = {};
      return state.wheels.yearly[key];
    }
    if (!state.wheels.seasonal[key]) state.wheels.seasonal[key] = {};
    return state.wheels.seasonal[key];
  }

  function getWheelLabel(key) {
    if (key === "2026" || key === "2027" || key === "2028") return key + " whole year";
    return getSeason(key).label;
  }

  function renderWheelTab() {
    const mode = ui.wheelMode;
    const primaryKey = mode === "years" ? ui.wheelYear : ui.wheelSeasonId;
    const primaryMap = getWheelMap(primaryKey);
    const compareKey = ui.wheelCompare && ui.wheelCompare !== "none" && ui.wheelCompare !== primaryKey ? ui.wheelCompare : null;
    const compareMap = compareKey ? getWheelMap(compareKey) : null;

    const selectorStrip = mode === "years"
      ? '<div class="season-strip">' +
          ["2026", "2027", "2028"].map(function (yr) {
            return '<button type="button" class="season-chip' + (ui.wheelYear === yr ? ' is-active' : '') + '" data-action="select-wheel-year" data-year="' + yr + '">' + yr + '</button>';
          }).join("") +
        '</div>'
      : '<div class="season-strip">' +
          Data.SEASONS.map(function (s) {
            return '<button type="button" class="season-chip' + (ui.wheelSeasonId === s.id ? ' is-active' : '') + '" data-action="select-wheel-season" data-season-id="' + s.id + '">' + esc(s.label) + '</button>';
          }).join("") +
        '</div>';

    const compareOptions = [
      { value: "none", label: "No overlay" },
      { value: "2026", label: "Compare: 2026 year" },
      { value: "2027", label: "Compare: 2027 year" },
      { value: "2028", label: "Compare: 2028 year" }
    ].concat(Data.SEASONS.map(function (s) {
      return { value: s.id, label: "Compare: " + s.label };
    }));

    const sundayList = mode === "seasons"
      ? (state.sundayCheckIns || []).filter(function (c) { return c.seasonId === ui.wheelSeasonId; })
      : [];

    const sundayRecallHtml = sundayList.length
      ? '<div class="sunday-recall">' +
          '<div class="eyebrow mb-sm">From your Sundays in ' + esc(getSeason(ui.wheelSeasonId).label) + '</div>' +
          sundayList.slice(0, 3).map(function (c) {
            return '<div class="sunday-entry"><strong>' + esc(c.dateLabel) + '</strong>' +
              (c.litUp ? '<div class="small muted">Lit up: ' + esc(c.litUp) + '</div>' : '') +
              (c.drained ? '<div class="small muted">Drained: ' + esc(c.drained) + '</div>' : '') +
              (c.sawTwice ? '<div class="small muted">Saw twice: ' + esc(c.sawTwice) + '</div>' : '') +
            '</div>';
          }).join("") +
        '</div>'
      : '';

    const stances = mode === "seasons" ? ((state.stances && state.stances[ui.wheelSeasonId]) || {}) : {};

    const slidersHtml = state.areas.map(function (area) {
      const entry = primaryMap[area.id] || { score: 5, why: "", quietChoice: "" };
      const score = Number(entry.score) || 5;
      const stance = stances[area.id] || "steady";
      const stanceLabel = stance === "lead" ? "Lead" : (stance === "quiet" ? "Quiet by choice" : "Steady");
      const showQuietLoop = score <= 5 || stance === "quiet";

      return (
        '<div class="wheel-slider-card">' +
          '<div class="wheel-slider-top">' +
            '<div class="area-title-wrap">' +
              '<span class="area-dot" style="background:' + esc(area.colour) + '"></span>' +
              '<span class="area-name" style="font-size:18px;">' + esc(area.name) + '</span>' +
            '</div>' +
            '<div class="row-gap">' +
              (mode === "seasons"
                ? '<button type="button" class="stance-badge stance-badge--' + stance + '" data-action="cycle-stance" data-season-id="' + ui.wheelSeasonId + '" data-area-id="' + esc(area.id) + '">' + stanceLabel + '</button>'
                : '') +
              '<span class="wheel-score-num" data-score-display="' + esc(area.id) + '">' + score + '</span>' +
            '</div>' +
          '</div>' +
          '<input type="range" class="range-input" min="1" max="10" step="1" value="' + score + '" data-wheel-slider="' + esc(area.id) + '" data-wheel-key="' + esc(primaryKey) + '" aria-label="' + esc(area.name) + ' rating 1 to 10">' +
          '<input type="text" class="field-input" style="padding:8px 11px;font-size:13.5px;" value="' + esc(entry.why || "") + '" placeholder="Optional one-line why..." data-edit="wheel-why" data-wheel-key="' + esc(primaryKey) + '" data-area-id="' + esc(area.id) + '" aria-label="Optional why">' +
          (showQuietLoop && mode === "seasons"
            ? '<div class="quiet-loop-box">' +
                '<span class="small muted">Lower rating here. Is this area resting on purpose, or ready to lead next season?</span>' +
                '<div class="quiet-loop-actions">' +
                  '<button type="button" class="pill-btn' + (entry.quietChoice === "quiet_by_choice" ? ' pill-btn--tint' : '') + '" data-action="wheel-quiet-choice" data-wheel-key="' + esc(primaryKey) + '" data-area-id="' + esc(area.id) + '" data-choice="quiet_by_choice">Quiet by choice</button>' +
                  '<button type="button" class="pill-btn' + (entry.quietChoice === "lead_next" ? ' pill-btn--warm' : '') + '" data-action="wheel-quiet-choice" data-wheel-key="' + esc(primaryKey) + '" data-area-id="' + esc(area.id) + '" data-choice="lead_next">Lead next season</button>' +
                '</div>' +
              '</div>'
            : '') +
        '</div>'
      );
    }).join("");

    return (
      '<main class="screen">' +
        '<header class="top-header">' +
          '<div>' +
            '<div class="eyebrow">Proportional 1 to 10</div>' +
            '<h1 class="page-title">Wheel of Life</h1>' +
          '</div>' +
          '<button type="button" class="pill-btn pill-btn--tint" data-action="open-sunday">Sunday</button>' +
        '</header>' +
        '<div class="segmented">' +
          '<button type="button" class="segmented__btn' + (mode === "seasons" ? ' is-active' : '') + '" data-action="select-wheel-mode" data-mode="seasons">6 Seasons</button>' +
          '<button type="button" class="segmented__btn' + (mode === "years" ? ' is-active' : '') + '" data-action="select-wheel-mode" data-mode="years">Years (2026 to 2028)</button>' +
        '</div>' +
        selectorStrip +
        '<div class="wheel-stage">' +
          '<div class="row-between mb-sm" style="padding:0 4px;">' +
            '<span class="small muted">' + esc(getWheelLabel(primaryKey)) + '</span>' +
            '<select class="field-select" style="width:auto;padding:5px 10px;font-size:12.5px;" data-action="change-wheel-compare" aria-label="Compare overlay">' +
              compareOptions.map(function (o) {
                return '<option value="' + o.value + '"' + (ui.wheelCompare === o.value ? ' selected' : '') + '>' + esc(o.label) + '</option>';
              }).join("") +
            '</select>' +
          '</div>' +
          '<div id="wheel-svg-container" class="wheel-svg-wrap">' +
            Wheel.renderWheelSvg({ areas: state.areas, primaryMap: primaryMap, compareMap: compareMap, size: 320 }) +
          '</div>' +
          '<div class="wheel-legend">' +
            '<span class="legend-item"><span class="legend-swatch" style="background:#3F5E4D;"></span>' + esc(getWheelLabel(primaryKey)) + '</span>' +
            (compareKey ? '<span class="legend-item"><span class="legend-swatch legend-swatch--dashed"></span>' + esc(getWheelLabel(compareKey)) + '</span>' : '') +
          '</div>' +
        '</div>' +
        sundayRecallHtml +
        slidersHtml +
        '<section class="card card--paper mt-md">' +
          '<div class="eyebrow mb-sm">Two quiet questions</div>' +
          '<div class="field-group">' +
            '<label class="field-label">Which two areas could use the most attention this year?</label>' +
            '<input type="text" class="field-input" value="' + esc((state.wheels.reflection && state.wheels.reflection.attentionTwo) || "") + '" placeholder="Name two areas honestly..." data-edit="wheel-reflect-two">' +
          '</div>' +
          '<div class="field-group" style="margin-bottom:0;">' +
            '<label class="field-label">Which one, if it got better, would lift the rest of my life?</label>' +
            '<input type="text" class="field-input" value="' + esc((state.wheels.reflection && state.wheels.reflection.biggestLift) || "") + '" placeholder="The single biggest lever..." data-edit="wheel-reflect-lift">' +
          '</div>' +
        '</section>' +
      '</main>'
    );
  }

  function renderYearTab() {
    const memoriesHtml = Data.SEASONS.map(function (s) {
      const mem = (state.memories && state.memories[s.id]) || { line: "", photoDataUrl: "" };
      return (
        '<article class="memory-card">' +
          '<div class="memory-photo-wrap">' +
            (mem.photoDataUrl
              ? '<img src="' + mem.photoDataUrl + '" alt="' + esc(s.label) + ' memory photo">'
              : '<span class="small soft">One local photo for ' + esc(s.label) + '</span>') +
          '</div>' +
          '<div class="memory-body">' +
            '<div class="memory-top">' +
              '<span class="serif" style="font-size:18px;font-weight:500;">' + esc(s.label) + '</span>' +
              '<div class="row-gap">' +
                '<label class="photo-upload-label">' +
                  (mem.photoDataUrl ? 'Change photo' : 'Add photo') +
                  '<input type="file" accept="image/*" data-photo-season="' + s.id + '">' +
                '</label>' +
                (mem.photoDataUrl ? '<button type="button" class="text-link text-link--warm" data-action="remove-memory-photo" data-season-id="' + s.id + '">Remove</button>' : '') +
              '</div>' +
            '</div>' +
            '<input type="text" class="field-input" style="padding:9px 11px;font-size:14px;" value="' + esc(mem.line || "") + '" placeholder="One line to remember this season by..." data-edit="memory-line" data-season-id="' + s.id + '" aria-label="' + esc(s.label) + ' memory line">' +
          '</div>' +
        '</article>'
      );
    }).join("");

    const r26 = state.reflection2026 || { proud: ["", "", ""], mistake: "", remember: "", puttingOff: "", grateful: "" };

    return (
      '<main class="screen">' +
        '<header class="top-header">' +
          '<div>' +
            '<div class="eyebrow">Year &amp; Chapters</div>' +
            '<h1 class="page-title">' + esc(state.activeYear) + ' Look-back</h1>' +
          '</div>' +
          '<button type="button" class="pill-btn pill-btn--accent" data-action="open-start-2028">Start 2028</button>' +
        '</header>' +

        (state.oneBigGoal
          ? '<section class="card card--paper"><div class="eyebrow mb-sm">One goal for 2027</div><p class="serif" style="font-size:19px;margin:0;">' + esc(state.oneBigGoal) + '</p></section>'
          : '') +

        '<section class="mb-md">' +
          '<h2 class="section-title">Six season memories</h2>' +
          '<p class="small muted mb-sm">One line and one photo per season. Saved only on this phone and inside your backup file.</p>' +
          '<div class="memory-grid">' + memoriesHtml + '</div>' +
        '</section>' +

        '<section class="card">' +
          '<div class="eyebrow mb-sm">Make room</div>' +
          '<h2 class="section-title">In 2027, I am ready to let go of</h2>' +
          '<div class="stack-sm mt-sm">' +
            [0, 1, 2].map(function (i) {
              return '<input type="text" class="field-input" value="' + esc((state.letGo && state.letGo[i]) || "") + '" placeholder="' + (i + 1) + '." data-edit="let-go" data-index="' + i + '" aria-label="Ready to let go of item ' + (i + 1) + '">';
            }).join("") +
          '</div>' +
        '</section>' +

        '<section class="card card--paper">' +
          '<div class="eyebrow mb-sm">Past year · 2026</div>' +
          '<h2 class="section-title">What did 2026 teach me?</h2>' +
          '<p class="small muted mb-md">Be honest with yourself. This is not about making the year sound perfect.</p>' +
          '<div class="field-group">' +
            '<label class="field-label">Three things I am genuinely proud of</label>' +
            [0, 1, 2].map(function (i) {
              return '<input type="text" class="field-input mb-sm" value="' + esc((r26.proud && r26.proud[i]) || "") + '" placeholder="' + (i + 1) + '." data-edit="r26-proud" data-index="' + i + '">';
            }).join("") +
          '</div>' +
          '<div class="field-group">' +
            '<label class="field-label">One mistake I learned something from</label>' +
            '<input type="text" class="field-input" value="' + esc(r26.mistake || "") + '" data-edit="r26-field" data-field="mistake">' +
          '</div>' +
          '<div class="field-group">' +
            '<label class="field-label">One experience I will always remember</label>' +
            '<input type="text" class="field-input" value="' + esc(r26.remember || "") + '" data-edit="r26-field" data-field="remember">' +
          '</div>' +
          '<div class="field-group">' +
            '<label class="field-label">One thing I kept putting off</label>' +
            '<input type="text" class="field-input" value="' + esc(r26.puttingOff || "") + '" data-edit="r26-field" data-field="puttingOff">' +
          '</div>' +
          '<div class="field-group" style="margin-bottom:0;">' +
            '<label class="field-label">One thing I am truly grateful for</label>' +
            '<input type="text" class="field-input" value="' + esc(r26.grateful || "") + '" data-edit="r26-field" data-field="grateful">' +
          '</div>' +
        '</section>' +
      '</main>'
    );
  }

  function renderPhoneTab() {
    const prefs = state.wallpaperPrefs || { tone: "paper", areasOnly: false, showWheel: true };
    const season = getSeason(state.activeSeasonId);
    const isStandalone = (global.matchMedia && global.matchMedia("(display-mode: standalone)").matches) || global.navigator.standalone === true;

    const visibleGoals = state.goals.filter(function (g) {
      if (g.status !== "active") return false;
      return (g.layer === "season" && g.seasonId === season.id) || g.layer === "year";
    });

    return (
      '<main class="screen">' +
        '<header class="top-header">' +
          '<div>' +
            '<div class="eyebrow">iPhone · Local only</div>' +
            '<h1 class="page-title">Phone &amp; Backup</h1>' +
          '</div>' +
        '</header>' +

        '<section class="card">' +
          '<div class="eyebrow mb-sm">Lock Screen Wallpaper · 1179 x 2556</div>' +
          '<h2 class="section-title">Carry ' + esc(season.label) + ' calmly</h2>' +
          '<p class="small muted mb-md">Sized for iPhone with the top 30% kept clear for your Lock Screen clock. Shows the fixed end date, never a countdown.</p>' +

          '<div class="wallpaper-preview-wrap">' +
            '<div class="wallpaper-preview-frame">' +
              '<canvas id="wallpaper-canvas" width="1179" height="2556"></canvas>' +
            '</div>' +
          '</div>' +

          '<div class="segmented mb-sm">' +
            '<button type="button" class="segmented__btn' + (prefs.tone === "paper" ? ' is-active' : '') + '" data-action="wp-tone" data-tone="paper">Paper</button>' +
            '<button type="button" class="segmented__btn' + (prefs.tone === "linen" ? ' is-active' : '') + '" data-action="wp-tone" data-tone="linen">Linen</button>' +
          '</div>' +

          '<div class="toggle-row">' +
            '<div><div style="font-size:14.5px;font-weight:500;">Show areas only</div><div class="small muted">Hide all individual goals on the Lock Screen</div></div>' +
            '<button type="button" class="switch' + (prefs.areasOnly ? ' is-on' : '') + '" data-action="wp-toggle-areas" aria-label="Show areas only"></button>' +
          '</div>' +
          '<div class="toggle-row">' +
            '<div><div style="font-size:14.5px;font-weight:500;">Include season wheel</div><div class="small muted">Proportional wheel in the lower quiet space</div></div>' +
            '<button type="button" class="switch' + (prefs.showWheel ? ' is-on' : '') + '" data-action="wp-toggle-wheel" aria-label="Include season wheel"></button>' +
          '</div>' +

          '<div class="mt-md mb-md">' +
            '<div class="eyebrow mb-sm">Tap any goal to hide on Lock Screen</div>' +
            '<div class="stack-sm">' +
              visibleGoals.map(function (g) {
                return (
                  '<button type="button" class="row-between" style="padding:9px 11px;border-radius:10px;background:' + (g.hiddenOnWallpaper ? 'var(--card)' : 'var(--bg)') + ';border:1px solid var(--border);text-align:left;" data-action="wp-toggle-goal-privacy" data-goal-id="' + esc(g.id) + '">' +
                    '<span class="small" style="' + (g.hiddenOnWallpaper ? 'color:var(--soft);text-decoration:line-through;' : 'color:var(--ink);') + '">' + esc(g.title) + '</span>' +
                    '<span class="meta-tag">' + (g.hiddenOnWallpaper ? 'Hidden' : 'Shown') + '</span>' +
                  '</button>'
                );
              }).join("") +
            '</div>' +
          '</div>' +

          '<button type="button" class="btn btn--primary btn--full" data-action="download-wallpaper">Save Lock Screen PNG</button>' +
        '</section>' +

        (!isStandalone
          ? '<section class="card card--paper">' +
              '<div class="eyebrow mb-sm">iPhone Safari</div>' +
              '<h2 class="section-title">Add to Home Screen</h2>' +
              '<p class="small muted" style="margin:0;">Tap the Safari Share button, choose <strong>Add to Home Screen</strong>, then open Ledger from its icon. Running as an installed web app helps iOS protect your local notes and photos.</p>' +
            '</section>'
          : '') +

        '<section class="card">' +
          '<div class="eyebrow mb-sm">You own your file</div>' +
          '<h2 class="section-title">Backup &amp; Restore</h2>' +
          '<p class="small muted mb-md">Saves every area, goal, wheel, Sunday note, and all six local season photos into one JSON file.</p>' +
          '<div class="stack-sm">' +
            '<button type="button" class="btn btn--secondary btn--full" data-action="export-backup">Export JSON backup</button>' +
            '<label class="btn btn--secondary btn--full" style="cursor:pointer;">Restore from backup<input type="file" accept="application/json,.json" data-action="import-backup" style="display:none;"></label>' +
            '<button type="button" class="btn btn--ghost btn--full" data-action="open-qa">Re-open Talk it through</button>' +
            '<button type="button" class="btn btn--warm btn--full" data-action="reset-ledger">Reset to welcome</button>' +
          '</div>' +
        '</section>' +
      '</main>'
    );
  }

  function renderBottomNav() {
    const tabs = [
      { id: "season", label: "Season" },
      { id: "wheel", label: "Wheel" },
      { id: "year", label: "Year" },
      { id: "phone", label: "Phone" }
    ];
    return (
      '<nav class="bottom-nav" aria-label="Main navigation">' +
        tabs.map(function (t) {
          return '<button type="button" class="nav-pill' + (ui.tab === t.id ? ' is-active' : '') + '" data-action="switch-tab" data-tab="' + t.id + '">' + t.label + '</button>';
        }).join("") +
      '</nav>'
    );
  }

  function render() {
    const app = document.getElementById("app");
    if (!app) return;

    if (!state.onboarded) {
      app.innerHTML = renderWelcome();
      return;
    }

    let body = "";
    if (ui.tab === "season") body = renderSeasonTab();
    else if (ui.tab === "wheel") body = renderWheelTab();
    else if (ui.tab === "year") body = renderYearTab();
    else if (ui.tab === "phone") body = renderPhoneTab();

    app.innerHTML = body + renderBottomNav();

    if (ui.tab === "phone") {
      const canvas = document.getElementById("wallpaper-canvas");
      if (canvas) Wallpaper.renderWallpaper(canvas, state);
    }
  }

  /* ======================== SHEETS ======================== */

  function openSundaySheet() {
    const season = getSeason(state.activeSeasonId);
    const entries = (state.sundayCheckIns || []).filter(function (c) { return c.seasonId === season.id; });
    const historyHtml = entries.length
      ? '<div class="mt-md"><div class="eyebrow mb-sm">Saved in ' + esc(season.label) + '</div>' +
          entries.map(function (c) {
            return '<div class="card card--paper" style="padding:12px;margin-bottom:8px;">' +
              '<div class="small" style="font-weight:600;margin-bottom:4px;">' + esc(c.dateLabel) + '</div>' +
              (c.litUp ? '<div class="small muted">Lit up: ' + esc(c.litUp) + '</div>' : '') +
              (c.drained ? '<div class="small muted">Drained: ' + esc(c.drained) + '</div>' : '') +
              (c.sawTwice ? '<div class="small muted">Saw twice: ' + esc(c.sawTwice) + '</div>' : '') +
            '</div>';
          }).join("") +
        '</div>'
      : '';

    openSheet("Sunday check-in",
      '<p class="small muted mb-md">One quiet minute. Zero streaks, zero backlog. These surface beside your wheel at the end of ' + esc(season.label) + '.</p>' +
      '<form id="sunday-form">' +
        '<div class="field-group"><label class="field-label">What lit me up this week?</label><textarea class="field-textarea" name="litUp" placeholder="A run, a conversation, a small win..."></textarea></div>' +
        '<div class="field-group"><label class="field-label">What drained me?</label><textarea class="field-textarea" name="drained" placeholder="Anything that felt heavy..."></textarea></div>' +
        '<div class="field-group"><label class="field-label">Who did I see twice?</label><input type="text" class="field-input" name="sawTwice" placeholder="Friends or family you spent real time with"></div>' +
        '<button type="submit" class="btn btn--primary btn--full">Save Sunday note</button>' +
      '</form>' +
      historyHtml
    );
  }

  function openGoalSheet(goalId) {
    const g = state.goals.find(function (x) { return x.id === goalId; });
    if (!g) return;

    openSheet("Edit goal",
      '<form id="goal-edit-form" data-goal-id="' + esc(g.id) + '">' +
        '<div class="field-group"><label class="field-label">Title</label><input class="field-input" name="title" value="' + esc(g.title) + '"></div>' +
        '<div class="field-group"><label class="field-label">Note</label><input class="field-input" name="note" value="' + esc(g.note || "") + '" placeholder="Optional calm context"></div>' +
        '<div class="field-group"><label class="field-label">Kind</label>' +
          '<select class="field-select" name="type">' +
            '<option value="marker"' + (g.type === "marker" ? ' selected' : '') + '>Marker (finish line)</option>' +
            '<option value="ongoing"' + (g.type === "ongoing" ? ' selected' : '') + '>Ongoing habit (with hard-day version)</option>' +
            '<option value="decision"' + (g.type === "decision" ? ' selected' : '') + '>Decision (done either way)</option>' +
            '<option value="conditional"' + (g.type === "conditional" ? ' selected' : '') + '>Conditional (if cleared)</option>' +
            '<option value="direction"' + (g.type === "direction" ? ' selected' : '') + '>Direction (never scored)</option>' +
          '</select>' +
        '</div>' +
        '<div class="field-group"><label class="field-label">Layer</label>' +
          '<select class="field-select" name="layer">' +
            '<option value="season"' + (g.layer === "season" ? ' selected' : '') + '>Season</option>' +
            '<option value="year"' + (g.layer === "year" ? ' selected' : '') + '>Year</option>' +
            '<option value="life"' + (g.layer === "life" ? ' selected' : '') + '>Life</option>' +
          '</select>' +
        '</div>' +
        '<div class="field-group"><label class="field-label">Season</label>' +
          '<select class="field-select" name="seasonId">' +
            Data.SEASONS.map(function (s) {
              return '<option value="' + s.id + '"' + (g.seasonId === s.id ? ' selected' : '') + '>' + esc(s.label) + '</option>';
            }).join("") +
          '</select>' +
        '</div>' +
        '<div class="field-group"><label class="field-label">Condition (optional)</label><input class="field-input" name="condition" value="' + esc(g.condition || "") + '" placeholder="e.g. If cleared (or a half later)"></div>' +
        '<div class="field-group"><label class="field-label">Hard-day version (for ongoing habits)</label><input class="field-input" name="hardDayVersion" value="' + esc(g.hardDayVersion || "") + '" placeholder="Easiest version on a difficult day"></div>' +
        '<div class="field-group"><label class="field-label">Optional target count (leave blank for open count)</label><input type="number" class="field-input" name="target" value="' + esc(g.target || "") + '" placeholder="e.g. 12"></div>' +
        '<button type="submit" class="btn btn--primary btn--full mb-sm">Save changes</button>' +
        '<div class="row-gap" style="justify-content:space-between;margin-top:10px;">' +
          '<button type="button" class="pill-btn" data-action="goal-set-status" data-goal-id="' + esc(g.id) + '" data-status="later">Park for later</button>' +
          '<button type="button" class="pill-btn" data-action="goal-set-status" data-goal-id="' + esc(g.id) + '" data-status="letgo">Let go</button>' +
          '<button type="button" class="pill-btn pill-btn--warm" data-action="delete-goal" data-goal-id="' + esc(g.id) + '">Delete</button>' +
        '</div>' +
      '</form>'
    );
  }

  function openAreaSheet(areaId) {
    const idx = state.areas.findIndex(function (a) { return a.id === areaId; });
    const area = state.areas[idx];
    if (!area) return;

    openSheet(area.name,
      '<div class="stack-sm">' +
        (idx > 0 ? '<button type="button" class="btn btn--secondary btn--full" data-action="move-area-up" data-area-id="' + esc(area.id) + '">Move area up</button>' : '') +
        (idx < state.areas.length - 1 ? '<button type="button" class="btn btn--secondary btn--full" data-action="move-area-down" data-area-id="' + esc(area.id) + '">Move area down</button>' : '') +
        (state.areas.length > 1 ? '<button type="button" class="btn btn--warm btn--full" data-action="delete-area" data-area-id="' + esc(area.id) + '">Delete area</button>' : '') +
      '</div>'
    );
  }

  function openStart2028Sheet() {
    const unfinished = state.goals.filter(function (g) {
      return g.status === "active" && g.layer !== "life";
    });
    const r27 = state.reflection2027 || { gaveMe: "", moreOf: "", letGo: "" };

    openSheet("Start 2028",
      '<p class="small muted mb-md">Nothing carries over without you. Reflect on 2027 first, then choose what earns a place in 2028.</p>' +
      '<form id="start-2028-form">' +
        '<div class="field-group"><label class="field-label">What did 2027 give me?</label><input class="field-input" name="gaveMe" value="' + esc(r27.gaveMe || "") + '"></div>' +
        '<div class="field-group"><label class="field-label">What do I want more of next year?</label><input class="field-input" name="moreOf" value="' + esc(r27.moreOf || "") + '"></div>' +
        '<div class="field-group"><label class="field-label">What can I let go?</label><input class="field-input" name="letGo" value="' + esc(r27.letGo || "") + '"></div>' +
        '<div class="eyebrow mb-sm">Is this the year for it?</div>' +
        '<div class="stack-sm mb-md">' +
          unfinished.slice(0, 8).map(function (g) {
            return '<label class="row-between" style="padding:9px 11px;border-radius:10px;background:var(--elevated);border:1px solid var(--border);gap:10px;">' +
              '<span class="small">' + esc(g.title) + '</span>' +
              '<input type="checkbox" name="carry" value="' + esc(g.id) + '" checked>' +
            '</label>';
          }).join("") +
        '</div>' +
        '<button type="submit" class="btn btn--primary btn--full">Open 2028 ledger</button>' +
      '</form>'
    );
  }

  /* ======================== EVENT DELEGATION ======================== */

  document.addEventListener("click", function (ev) {
    const btn = ev.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.getAttribute("data-action");

    if (action === "close-modal") {
      closeModal();
      return;
    }
    if (action === "close-modal-backdrop" && ev.target === btn) {
      closeModal();
      return;
    }
    if (action === "undo") {
      const prev = Data.popUndo();
      if (prev) {
        state = prev.snapshot;
        commit("Undone", false);
        render();
      }
      return;
    }

    // Welcome flows
    if (action === "welcome-draft") {
      ui.welcomeMode = "draft";
      render();
      return;
    }
    if (action === "welcome-qa") {
      initQaDraft();
      ui.qaStep = 0;
      ui.welcomeMode = "qa";
      render();
      return;
    }
    if (action === "welcome-back") {
      ui.welcomeMode = "home";
      render();
      return;
    }
    if (action === "welcome-blank") {
      state = Data.createBlankState();
      commit("Started a fresh ledger", false);
      render();
      return;
    }
    if (action === "confirm-draft") {
      state.onboarded = true;
      commit("2027 draft saved to your ledger", false);
      render();
      return;
    }

    // Q&A navigation
    if (action === "open-qa") {
      initQaDraft();
      ui.qaStep = 0;
      openSheet("Talk it through", renderQaFlow(false));
      return;
    }
    if (action === "qa-next") {
      ui.qaStep = Math.min(4, ui.qaStep + 1);
      if (!state.onboarded) render();
      else openSheet("Talk it through", renderQaFlow(false));
      return;
    }
    if (action === "qa-prev") {
      ui.qaStep = Math.max(0, ui.qaStep - 1);
      if (!state.onboarded) render();
      else openSheet("Talk it through", renderQaFlow(false));
      return;
    }
    if (action === "qa-finish") {
      const d = ui.qaDraft || {};
      mutate("Saved Talk it through notes", function () {
        state.onboarded = true;
        state.reflection2026 = {
          proud: [d.proud1 || "", d.proud2 || "", d.proud3 || ""],
          mistake: d.mistake || "",
          remember: d.remember || "",
          puttingOff: d.puttingOff || "",
          grateful: d.grateful || ""
        };
        if (d.oneBigGoal && d.oneBigGoal.trim()) state.oneBigGoal = d.oneBigGoal.trim();
        if (d.experiences && d.experiences.trim()) {
          state.experiences = d.experiences.split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
        }
        state.letGo = [d.letGo1 || "", d.letGo2 || "", d.letGo3 || ""];
        if (d.habitTitle && d.habitTitle.trim()) {
          state.goals.unshift({
            id: Data.uid("g"),
            areaId: d.habitAreaId || (state.areas[0] && state.areas[0].id) || "body",
            layer: "season",
            seasonId: state.activeSeasonId || "s1",
            type: "ongoing",
            title: d.habitTitle.trim(),
            note: "",
            condition: "",
            hardDayVersion: (d.habitHardDay || "").trim(),
            count: 0,
            target: "",
            status: "active",
            hiddenOnWallpaper: false
          });
        }
      });
      closeModal();
      return;
    }

    // Main navigation
    if (action === "switch-tab") {
      ui.tab = btn.getAttribute("data-tab");
      render();
      return;
    }
    if (action === "select-layer") {
      state.activeLayer = btn.getAttribute("data-layer");
      commit(null, false);
      render();
      return;
    }
    if (action === "select-season") {
      state.activeSeasonId = btn.getAttribute("data-season-id");
      ui.wheelSeasonId = state.activeSeasonId;
      commit(null, false);
      render();
      return;
    }

    // Season actions
    if (action === "open-sunday") {
      openSundaySheet();
      return;
    }
    if (action === "cycle-stance") {
      const sId = btn.getAttribute("data-season-id");
      const aId = btn.getAttribute("data-area-id");
      const order = ["lead", "steady", "quiet"];
      mutate("Updated season stance", function () {
        if (!state.stances[sId]) state.stances[sId] = {};
        const cur = state.stances[sId][aId] || "steady";
        state.stances[sId][aId] = order[(order.indexOf(cur) + 1) % order.length];
      });
      return;
    }
    if (action === "toggle-goal-done") {
      const gId = btn.getAttribute("data-goal-id");
      const g = state.goals.find(function (x) { return x.id === gId; });
      if (!g) return;
      mutate(g.status === "done" ? "Marked active" : "Marked done", function () {
        g.status = g.status === "done" ? "active" : "done";
      });
      return;
    }
    if (action === "inc-count" || action === "dec-count") {
      const gId = btn.getAttribute("data-goal-id");
      const g = state.goals.find(function (x) { return x.id === gId; });
      if (!g) return;
      const delta = action === "inc-count" ? 1 : -1;
      mutate("Updated count", function () {
        g.count = Math.max(0, (Number(g.count) || 0) + delta);
      });
      return;
    }
    if (action === "add-goal-inline") {
      const aId = btn.getAttribute("data-area-id");
      const newId = Data.uid("g");
      mutate("Added goal", function () {
        state.goals.push({
          id: newId,
          areaId: aId,
          layer: state.activeLayer || "season",
          seasonId: state.activeSeasonId || "s1",
          type: state.activeLayer === "life" ? "direction" : "marker",
          title: "New goal",
          note: "",
          condition: "",
          hardDayVersion: "",
          count: 0,
          target: "",
          status: "active",
          hiddenOnWallpaper: false
        });
      });
      const input = document.querySelector('[data-edit="goal-title"][data-goal-id="' + newId + '"]');
      if (input) { input.focus(); input.select(); }
      return;
    }
    if (action === "open-goal-sheet") {
      openGoalSheet(btn.getAttribute("data-goal-id"));
      return;
    }
    if (action === "goal-set-status") {
      const gId = btn.getAttribute("data-goal-id");
      const st = btn.getAttribute("data-status");
      mutate(st === "later" ? "Parked for later" : "Let go cleanly", function () {
        const g = state.goals.find(function (x) { return x.id === gId; });
        if (g) g.status = st;
      });
      closeModal();
      return;
    }
    if (action === "delete-goal" || action === "delete-goal-inline") {
      const gId = btn.getAttribute("data-goal-id");
      mutate("Removed goal", function () {
        state.goals = state.goals.filter(function (x) { return x.id !== gId; });
      });
      closeModal();
      return;
    }
    if (action === "add-area") {
      if (state.areas.length >= 6) return;
      const newAreaId = Data.uid("area");
      const colour = Data.AREA_COLOURS[state.areas.length % Data.AREA_COLOURS.length];
      mutate("Added area", function () {
        state.areas.push({ id: newAreaId, name: "New area", colour: colour });
        Data.ensureAreaInMaps(state, newAreaId);
      });
      return;
    }
    if (action === "open-area-sheet") {
      openAreaSheet(btn.getAttribute("data-area-id"));
      return;
    }
    if (action === "move-area-up" || action === "move-area-down") {
      const aId = btn.getAttribute("data-area-id");
      const idx = state.areas.findIndex(function (a) { return a.id === aId; });
      const swap = action === "move-area-up" ? idx - 1 : idx + 1;
      if (idx < 0 || swap < 0 || swap >= state.areas.length) return;
      mutate("Reordered areas", function () {
        const tmp = state.areas[idx];
        state.areas[idx] = state.areas[swap];
        state.areas[swap] = tmp;
      });
      closeModal();
      return;
    }
    if (action === "delete-area") {
      const aId = btn.getAttribute("data-area-id");
      if (state.areas.length <= 1) return;
      mutate("Removed area", function () {
        state.areas = state.areas.filter(function (a) { return a.id !== aId; });
        state.goals = state.goals.filter(function (g) { return g.areaId !== aId; });
      });
      closeModal();
      return;
    }

    // Wheel actions
    if (action === "select-wheel-mode") {
      ui.wheelMode = btn.getAttribute("data-mode");
      render();
      return;
    }
    if (action === "select-wheel-year") {
      ui.wheelYear = btn.getAttribute("data-year");
      render();
      return;
    }
    if (action === "select-wheel-season") {
      ui.wheelSeasonId = btn.getAttribute("data-season-id");
      render();
      return;
    }
    if (action === "wheel-quiet-choice") {
      const key = btn.getAttribute("data-wheel-key");
      const aId = btn.getAttribute("data-area-id");
      const choice = btn.getAttribute("data-choice");
      mutate(choice === "lead_next" ? "Set to lead next season" : "Marked quiet by choice", function () {
        const map = getWheelMap(key);
        if (!map[aId]) map[aId] = { score: 5, why: "", quietChoice: "" };
        map[aId].quietChoice = choice;
        if (choice === "lead_next" && key.startsWith("s")) {
          const nextId = getNextSeasonId(key);
          if (!state.stances[nextId]) state.stances[nextId] = {};
          state.stances[nextId][aId] = "lead";
        }
      });
      return;
    }

    // Year actions
    if (action === "remove-memory-photo") {
      const sId = btn.getAttribute("data-season-id");
      mutate("Removed season photo", function () {
        if (state.memories[sId]) {
          state.memories[sId].photoDataUrl = "";
          state.memories[sId].photoName = "";
        }
      });
      return;
    }
    if (action === "open-start-2028") {
      openStart2028Sheet();
      return;
    }

    // Phone & Wallpaper actions
    if (action === "wp-tone") {
      state.wallpaperPrefs.tone = btn.getAttribute("data-tone");
      commit(null, false);
      render();
      return;
    }
    if (action === "wp-toggle-areas") {
      state.wallpaperPrefs.areasOnly = !state.wallpaperPrefs.areasOnly;
      commit(null, false);
      render();
      return;
    }
    if (action === "wp-toggle-wheel") {
      state.wallpaperPrefs.showWheel = !state.wallpaperPrefs.showWheel;
      commit(null, false);
      render();
      return;
    }
    if (action === "wp-toggle-goal-privacy") {
      const gId = btn.getAttribute("data-goal-id");
      const g = state.goals.find(function (x) { return x.id === gId; });
      if (!g) return;
      g.hiddenOnWallpaper = !g.hiddenOnWallpaper;
      commit(g.hiddenOnWallpaper ? "Hidden on Lock Screen" : "Shown on Lock Screen", false);
      render();
      return;
    }
    if (action === "download-wallpaper") {
      const canvas = document.getElementById("wallpaper-canvas");
      if (canvas) {
        Wallpaper.downloadWallpaper(canvas, state);
        showToast("Lock Screen PNG saved", false);
      }
      return;
    }
    if (action === "export-backup") {
      const json = Data.exportBackupJson(state);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "ledger-season-folio-backup.json";
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      showToast("Backup JSON exported", false);
      return;
    }
    if (action === "reset-ledger") {
      openSheet("Reset ledger?",
        '<p class="small muted mb-md">This returns to the welcome screen with a fresh 2027 draft. Export a backup first if you want to keep your notes and photos.</p>' +
        '<button type="button" class="btn btn--warm btn--full mb-sm" data-action="confirm-reset">Yes, reset ledger</button>' +
        '<button type="button" class="btn btn--secondary btn--full" data-action="close-modal">Cancel</button>'
      );
      return;
    }
    if (action === "confirm-reset") {
      state = Data.createDefaultDraftState();
      ui.welcomeMode = "home";
      ui.tab = "season";
      commit("Ledger reset", false);
      closeModal();
      render();
      return;
    }
  });

  // Live input handlers (Wheel sliders, inline edits, Q&A draft)
  document.addEventListener("input", function (ev) {
    const el = ev.target;

    // Live SVG Wheel morphing on slider input
    if (el.hasAttribute("data-wheel-slider")) {
      const areaId = el.getAttribute("data-wheel-slider");
      const key = el.getAttribute("data-wheel-key");
      const val = Math.max(1, Math.min(10, Number(el.value) || 5));
      const map = getWheelMap(key);
      if (!map[areaId]) map[areaId] = { score: val, why: "", quietChoice: "" };
      map[areaId].score = val;
      Data.saveState(state);

      const disp = document.querySelector('[data-score-display="' + areaId + '"]');
      if (disp) disp.textContent = String(val);

      const svgContainer = document.getElementById("wheel-svg-container");
      if (svgContainer) {
        const compareKey = ui.wheelCompare && ui.wheelCompare !== "none" && ui.wheelCompare !== key ? ui.wheelCompare : null;
        const compareMap = compareKey ? getWheelMap(compareKey) : null;
        svgContainer.innerHTML = Wheel.renderWheelSvg({ areas: state.areas, primaryMap: map, compareMap: compareMap, size: 320 });
      }
      return;
    }

    // Q&A draft fields
    if (el.hasAttribute("data-qa")) {
      if (!ui.qaDraft) initQaDraft();
      ui.qaDraft[el.getAttribute("data-qa")] = el.value;
      return;
    }

    // Inline edits (persist cleanly without full rerender so typing never jumps)
    const editType = el.getAttribute("data-edit");
    if (!editType) return;

    if (editType === "area-name") {
      const area = state.areas.find(function (a) { return a.id === el.getAttribute("data-area-id"); });
      if (area) { area.name = el.value; Data.saveState(state); }
    } else if (editType === "season-summary") {
      const sId = el.getAttribute("data-season-id");
      state.seasonSummaries[sId] = el.value;
      Data.saveState(state);
    } else if (editType === "goal-title") {
      const g = state.goals.find(function (x) { return x.id === el.getAttribute("data-goal-id"); });
      if (g) { g.title = el.value; Data.saveState(state); }
    } else if (editType === "goal-hardday") {
      const g = state.goals.find(function (x) { return x.id === el.getAttribute("data-goal-id"); });
      if (g) { g.hardDayVersion = el.value; Data.saveState(state); }
    } else if (editType === "wheel-why") {
      const map = getWheelMap(el.getAttribute("data-wheel-key"));
      const aId = el.getAttribute("data-area-id");
      if (!map[aId]) map[aId] = { score: 5, why: "", quietChoice: "" };
      map[aId].why = el.value;
      Data.saveState(state);
    } else if (editType === "wheel-reflect-two") {
      state.wheels.reflection.attentionTwo = el.value;
      Data.saveState(state);
    } else if (editType === "wheel-reflect-lift") {
      state.wheels.reflection.biggestLift = el.value;
      Data.saveState(state);
    } else if (editType === "memory-line") {
      const sId = el.getAttribute("data-season-id");
      if (!state.memories[sId]) state.memories[sId] = { line: "", photoDataUrl: "", photoName: "" };
      state.memories[sId].line = el.value;
      Data.saveState(state);
    } else if (editType === "let-go") {
      const i = Number(el.getAttribute("data-index"));
      state.letGo[i] = el.value;
      Data.saveState(state);
    } else if (editType === "r26-proud") {
      const i = Number(el.getAttribute("data-index"));
      state.reflection2026.proud[i] = el.value;
      Data.saveState(state);
    } else if (editType === "r26-field") {
      state.reflection2026[el.getAttribute("data-field")] = el.value;
      Data.saveState(state);
    }
  });

  // Change handlers (selects, file uploads)
  document.addEventListener("change", function (ev) {
    const el = ev.target;

    if (el.getAttribute("data-action") === "change-wheel-compare") {
      ui.wheelCompare = el.value;
      render();
      return;
    }

    if (el.hasAttribute("data-qa")) {
      if (!ui.qaDraft) initQaDraft();
      ui.qaDraft[el.getAttribute("data-qa")] = el.value;
      return;
    }

    if (el.hasAttribute("data-photo-season")) {
      const sId = el.getAttribute("data-photo-season");
      const file = el.files && el.files[0];
      if (!file) return;
      Data.compressPhotoFile(file).then(function (dataUrl) {
        mutate("Saved season photo", function () {
          if (!state.memories[sId]) state.memories[sId] = { line: "", photoDataUrl: "", photoName: "" };
          state.memories[sId].photoDataUrl = dataUrl;
          state.memories[sId].photoName = file.name;
        });
      }).catch(function () {
        showToast("Could not read that photo", false);
      });
      return;
    }

    if (el.getAttribute("data-action") === "import-backup") {
      const file = el.files && el.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function (rEv) {
        try {
          const parsed = Data.parseBackupJson(rEv.target.result);
          const s = parsed.summary;
          openSheet("Restore backup?",
            '<div class="card card--paper mb-md">' +
              '<div class="small">Year: <strong>' + s.year + '</strong></div>' +
              '<div class="small">Areas: <strong>' + s.areas + '</strong> · Goals: <strong>' + s.goals + '</strong></div>' +
              '<div class="small">Sunday notes: <strong>' + s.sundays + '</strong> · Season photos: <strong>' + s.photos + '</strong></div>' +
            '</div>' +
            '<p class="small muted mb-md">Restoring replaces what is currently on this phone.</p>' +
            '<button type="button" class="btn btn--primary btn--full mb-sm" id="confirm-restore-btn">Restore this backup</button>' +
            '<button type="button" class="btn btn--secondary btn--full" data-action="close-modal">Cancel</button>'
          );
          const btn = document.getElementById("confirm-restore-btn");
          if (btn) {
            btn.addEventListener("click", function () {
              state = parsed.data;
              state.onboarded = true;
              commit("Backup restored", false);
              closeModal();
              render();
            });
          }
        } catch (err) {
          showToast(err.message || "Invalid backup file", false);
        }
      };
      reader.readAsText(file);
    }
  });

  // Form submissions (Sunday, Goal edit, Start 2028)
  document.addEventListener("submit", function (ev) {
    const form = ev.target;
    if (form.id === "sunday-form") {
      ev.preventDefault();
      const fd = new FormData(form);
      const litUp = String(fd.get("litUp") || "").trim();
      const drained = String(fd.get("drained") || "").trim();
      const sawTwice = String(fd.get("sawTwice") || "").trim();
      if (!litUp && !drained && !sawTwice) {
        showToast("Write at least one line to save", false);
        return;
      }
      const dateLabel = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short" });
      mutate("Saved Sunday check-in", function () {
        state.sundayCheckIns.unshift({
          id: Data.uid("sun"),
          seasonId: state.activeSeasonId || "s1",
          dateLabel: dateLabel,
          litUp: litUp,
          drained: drained,
          sawTwice: sawTwice
        });
      });
      closeModal();
      return;
    }

    if (form.id === "goal-edit-form") {
      ev.preventDefault();
      const gId = form.getAttribute("data-goal-id");
      const fd = new FormData(form);
      mutate("Updated goal", function () {
        const g = state.goals.find(function (x) { return x.id === gId; });
        if (!g) return;
        g.title = String(fd.get("title") || "").trim() || g.title;
        g.note = String(fd.get("note") || "").trim();
        g.type = String(fd.get("type") || g.type);
        g.layer = String(fd.get("layer") || g.layer);
        g.seasonId = String(fd.get("seasonId") || g.seasonId);
        g.condition = String(fd.get("condition") || "").trim();
        g.hardDayVersion = String(fd.get("hardDayVersion") || "").trim();
        const rawTarget = String(fd.get("target") || "").trim();
        g.target = rawTarget ? Number(rawTarget) : "";
      });
      closeModal();
      return;
    }

    if (form.id === "start-2028-form") {
      ev.preventDefault();
      const fd = new FormData(form);
      const keepIds = fd.getAll("carry");
      mutate("Opened 2028 ledger", function () {
        state.reflection2027 = {
          gaveMe: String(fd.get("gaveMe") || "").trim(),
          moreOf: String(fd.get("moreOf") || "").trim(),
          letGo: String(fd.get("letGo") || "").trim()
        };
        state.activeYear = 2028;
        state.activeSeasonId = "s1";
        state.goals.forEach(function (g) {
          if (g.layer !== "life" && g.status === "active" && keepIds.indexOf(g.id) === -1) {
            g.status = "later";
          }
        });
      });
      closeModal();
      ui.tab = "season";
      render();
      return;
    }
  });

  render();
})(window);
