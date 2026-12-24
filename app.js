(function (global) {
  "use strict";

  const Data = global.LedgerData;
  const Wheel = global.LedgerWheel;
  const Wallpaper = global.LedgerWallpaper;

  let state = Data.loadState();
  let activeSheet = null; // null | "phone" | "sunday" | "yearturn" | "fillYears" | "editIntention" | "editCommitment" | "pillarsModal"
  let sheetPayload = null;
  let yearTurnStep = 0;
  let undoTimer = null;
  let undoSnapshot = null;
  let suppressNextClick = false;

  const $topbar = document.getElementById("topbar");
  const $main = document.getElementById("main-content");
  const $nav = document.getElementById("bottom-nav");
  const $sheetRoot = document.getElementById("sheet-root");
  const $toastRoot = document.getElementById("toast-root");

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function save() {
    const ok = Data.saveState(state);
    if (!ok) showToast("Not saved, storage is full.");
  }

  function renderSwitchRow(opts) {
    const on = !!opts.checked;
    const action = opts.action || "form-switch";
    const extra = opts.extra || "";
    const hidden = opts.name
      ? '<input type="hidden" name="' + esc(opts.name) + '" value="' + (on ? "1" : "0") + '" />'
      : "";
    return (
      '<div class="switch-wrap">' +
        hidden +
        '<button type="button" class="switch-row" role="switch" aria-checked="' + (on ? "true" : "false") + '" data-action="' + esc(action) + '" ' + extra + '>' +
          '<span class="switch-label">' + esc(opts.label) + '</span>' +
          '<span class="switch-track" aria-hidden="true"><span class="switch-thumb"></span></span>' +
        '</button>' +
      '</div>'
    );
  }

  function renderYearOptions(selectedYear, minYear, maxYear, withDistance) {
    const sel = parseInt(selectedYear, 10);
    let out = "";
    for (let y = minYear; y <= maxYear; y++) {
      let label = String(y);
      if (withDistance) {
        const diff = y - Data.CURRENT_YEAR;
        if (diff === 0) label += " (now)";
        else if (diff === 1) label += " (1 yr)";
        else if (diff > 1) label += " (" + diff + " yrs)";
        else if (diff === -1) label += " (-1 yr)";
        else label += " (" + diff + " yrs)";
      }
      out += '<option value="' + y + '"' + (y === sel ? " selected" : "") + '>' + esc(label) + '</option>';
    }
    return out;
  }

  function renderSegmented(opts) {
    const wrapClass = opts.wrap ? " seg-wrap" : "";
    return (
      '<div class="seg-field">' +
        '<input type="hidden" name="' + esc(opts.name) + '" value="' + esc(opts.value) + '" />' +
        '<div class="seg-group' + wrapClass + '" role="radiogroup" aria-label="' + esc(opts.ariaLabel || opts.name) + '">' +
          opts.options.map(function (o) {
            const act = o.value === opts.value;
            return '<button type="button" role="radio" aria-checked="' + (act ? "true" : "false") + '" class="seg-btn' + (act ? " active" : "") + '" data-action="seg-pick" data-field="' + esc(opts.name) + '" data-value="' + esc(o.value) + '">' + esc(o.label) + '</button>';
          }).join("") +
        '</div>' +
      '</div>'
    );
  }

  function getPillar(id) {
    return state.pillars.find(function (p) { return p.id === id; }) || state.pillars[0];
  }

  function getValue(id) {
    if (!id) return null;
    return (state.values || []).find(function (v) { return v.id === id; }) || null;
  }

  function valueTexts() {
    return (state.values || []).map(function (v) { return v.text; });
  }

  function shortText(s, n) {
    const t = String(s || "");
    return t.length > n ? t.slice(0, n - 1).trim() + "..." : t;
  }

  function getCommitment(id) {
    return state.commitments.find(function (c) { return c.id === id; }) || null;
  }

  const GRIP_SVG =
    '<svg width="12" height="18" viewBox="0 0 12 18" aria-hidden="true" focusable="false">' +
      '<circle cx="3.5" cy="3" r="1.5" fill="currentColor"/><circle cx="8.5" cy="3" r="1.5" fill="currentColor"/>' +
      '<circle cx="3.5" cy="9" r="1.5" fill="currentColor"/><circle cx="8.5" cy="9" r="1.5" fill="currentColor"/>' +
      '<circle cx="3.5" cy="15" r="1.5" fill="currentColor"/><circle cx="8.5" cy="15" r="1.5" fill="currentColor"/>' +
    '</svg>';

  function renderDragHandle(kind, id, label) {
    return '<button type="button" class="drag-handle" data-drag-kind="' + kind + '" data-drag-id="' + esc(id) + '" aria-label="' + esc(label) + '">' + GRIP_SVG + '</button>';
  }

  function isStandalone() {
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true;
  }

  function isAwayFromNow() {
    return state.ui.cursorYear !== Data.CURRENT_YEAR ||
      state.ui.cursorSeasonId !== Data.CURRENT_SEASON_ID ||
      state.ui.pillarFocus !== "all";
  }

  function backToNow() {
    state.ui.cursorYear = Data.CURRENT_YEAR;
    state.ui.cursorSeasonId = Data.CURRENT_SEASON_ID;
    state.ui.pillarFocus = "all";
    save();
    render();
  }

  function showToast(message, undoFn) {
    if (undoTimer) clearTimeout(undoTimer);
    undoSnapshot = undoFn || null;
    $toastRoot.innerHTML =
      '<div class="toast">' +
        '<span>' + esc(message) + '</span>' +
        (undoFn ? '<button type="button" class="toast-undo" data-action="undo-toast">Undo</button>' : '') +
      '</div>';
    undoTimer = setTimeout(function () {
      $toastRoot.innerHTML = "";
      undoSnapshot = null;
    }, 5000);
  }

  function compressImageFile(file, callback) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        const maxDim = 900;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
        callback(dataUrl);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  /* ==================== HEADER & BOTTOM NAV ==================== */

  function renderTopbar() {
    const season = Data.getSeasonById(state.ui.cursorSeasonId);
    const contextText = state.ui.cursorYear + ", " + season.label;
    $topbar.innerHTML =
      '<div class="topbar-left">' +
        '<span class="brand">Ledger</span>' +
        '<span class="topbar-context">' + esc(contextText) + '</span>' +
      '</div>' +
      '<button type="button" class="utility-btn" data-action="open-phone" aria-label="Phone and backup">' +
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
          '<rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect>' +
          '<line x1="12" y1="18" x2="12.01" y2="18"></line>' +
        '</svg>' +
        '<span>Phone &amp; backup</span>' +
      '</button>';
  }

  function renderBottomNav() {
    const tabs = [
      {
        id: "now",
        label: "Now",
        icon: '<circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 15 14"></polyline>'
      },
      {
        id: "ledger",
        label: "Ledger",
        icon: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>'
      },
      {
        id: "wheel",
        label: "Wheel",
        icon: '<circle cx="12" cy="12" r="9"></circle><line x1="12" y1="3" x2="12" y2="21"></line><line x1="3" y1="12" x2="21" y2="12"></line>'
      }
    ];

    $nav.innerHTML = tabs.map(function (t) {
      const isAct = state.ui.activeTab === t.id;
      return '<button type="button" class="nav-item' + (isAct ? " active" : "") + '" data-action="switch-tab" data-tab="' + t.id + '" aria-current="' + (isAct ? "page" : "false") + '">' +
        '<svg viewBox="0 0 24 24">' + t.icon + '</svg>' +
        '<span>' + t.label + '</span>' +
      '</button>';
    }).join("");
  }

  /* ==================== TAB 1: NOW ==================== */

  function getActiveSeasonIntentions(year, seasonId) {
    return state.intentions.filter(function (item) {
      return item.year === year &&
        (item.seasonId === seasonId || item.horizon === "year") &&
        item.status === "active";
    });
  }

  function findRealEcho() {
    const candidates = [Data.CURRENT_YEAR - 5, Data.CURRENT_YEAR - 10];
    for (let i = 0; i < candidates.length; i++) {
      const y = candidates[i];
      const rec = state.years[String(y)];
      if (rec && rec.yearLine && (rec.yearLine.line.trim() || rec.yearLine.milestone.trim())) {
        return { year: y, yearsAgo: Data.CURRENT_YEAR - y, record: rec };
      }
    }
    return null;
  }

  function renderNow() {
    const year = Data.CURRENT_YEAR;
    const season = Data.getSeasonById(Data.CURRENT_SEASON_ID);
    const seasonRec = Data.ensureSeason(state, year, season.id);
    const activeCommitments = state.commitments.filter(function (c) { return c.status === "active"; });
    const activeIntentions = getActiveSeasonIntentions(year, season.id);

    // Ensure todayChoice is for today only (zero carry-over)
    if (!state.todayChoice || state.todayChoice.dateStr !== Data.todayStr()) {
      state.todayChoice = { dateStr: Data.todayStr(), intentionId: "" };
      save();
    }

    let html = '<div class="stack">';

    // Gentle dismissible iOS Home Screen hint (when in Safari, not standalone)
    if (!isStandalone() && !state.ui.iosHintDismissed) {
      html +=
        '<div class="card-linen row-between">' +
          '<div class="muted" style="font-size:12px;">Keep your records safe on this phone: tap Share then Add to Home Screen before writing much.</div>' +
          '<button type="button" class="btn btn-xs btn-subtle" data-action="dismiss-ios-hint">Got it</button>' +
        '</div>';
    }

    // Calm dismissible Year turn invitation card
    if (!state.ui.yearTurnDismissed) {
      html +=
        '<section class="card-warm stack-sm" aria-label="2027 draft invitation">' +
          '<div class="row-between">' +
            '<span class="eyebrow" style="color:var(--warm);">Year turn</span>' +
            '<button type="button" class="btn-ghost btn-xs" data-action="dismiss-yearturn" aria-label="Dismiss">Hide</button>' +
          '</div>' +
          '<h2 class="serif-h2">Your 2027 draft is ready</h2>' +
          '<p class="muted" style="margin:0;">Pre-filled from your notes so nothing starts cold. Edit freely, talk it through, or clear 2027 to start blank.</p>' +
          '<div class="row-wrap" style="margin-top:4px;">' +
            '<button type="button" class="btn btn-primary btn-sm" data-action="review-draft">Review my draft</button>' +
            '<button type="button" class="btn btn-sm" data-action="open-yearturn">Talk it through</button>' +
            '<button type="button" class="btn btn-subtle btn-sm" data-action="start-blank">Start blank</button>' +
          '</div>' +
        '</section>';
    }

    // Season & calm year progress header
    const dots = Data.SEASONS.map(function (s) {
      const cls = s.num < season.num ? "past" : (s.num === season.num ? "current" : "");
      return '<div class="season-dot ' + cls + '" title="' + esc(s.label) + '"></div>';
    }).join("");

    html +=
      '<section class="card">' +
        '<div class="row-between">' +
          '<span class="eyebrow">Season ' + season.num + ' of 6  |  ' + year + '</span>' +
          '<span class="soft">' + esc(season.label) + '</span>' +
        '</div>' +
        '<h1 class="serif-h1">' + esc(season.label) + '</h1>' +
        (seasonRec.summary ? '<p class="muted" style="margin:6px 0 0;">' + esc(seasonRec.summary) + '</p>' : '') +
        '<div class="season-dots" aria-label="Season ' + season.num + ' of 6">' + dots + '</div>' +
      '</section>';

    // Vision in mind (Harry's locked pick: 1 Commitment in rotation on normal open, Whole Vision on Sundays or toggle)
    html += '<section class="card stack-sm" aria-label="Vision in mind">';
    html +=
      '<div class="row-between">' +
        '<span class="eyebrow">' + (state.ui.showWholeVision ? 'Whole Vision' : 'Vision in mind') + '</span>' +
        '<div class="row">' +
          (!state.ui.showWholeVision && activeCommitments.length > 1
            ? '<button type="button" class="btn btn-xs btn-subtle" data-action="rotate-commitment">Next</button>'
            : '') +
          '<button type="button" class="btn btn-xs" data-action="toggle-whole-vision">' +
            (state.ui.showWholeVision ? 'One in rotation' : 'Whole Vision') +
          '</button>' +
        '</div>' +
      '</div>';

    if (activeCommitments.length === 0) {
      html += '<p class="muted" style="margin:0;">No 10-year Commitments written yet. Add 3 to 5 in Ledger under Vision.</p>' +
        '<div><button type="button" class="btn btn-sm" data-action="jump-vision">Open Vision</button></div>';
    } else if (state.ui.showWholeVision) {
      if (valueTexts().length > 0) {
        html +=
          '<div class="pillar-edit-row" style="gap:4px;">' +
            '<span class="eyebrow">Who I want to be</span>' +
            valueTexts().map(function (line) {
              return '<div class="muted" style="line-height:1.4;">' + esc(line) + '</div>';
            }).join("") +
          '</div>';
      }
      html += '<div class="stack-sm">';
      activeCommitments.forEach(function (c) {
        const pillar = getPillar(c.pillarId);
        const dist = Data.anchorDistance(c.anchorYear, year);
        html +=
          '<div class="pillar-edit-row" style="gap:4px;">' +
            '<div class="row-between">' +
              '<span class="row" style="gap:6px;"><span class="pill-dot" style="background:' + esc(pillar.colour) + '"></span><strong style="font-size:14px;">' + esc(c.text) + '</strong></span>' +
              '<span class="soft">' + esc(c.anchorYear) + '</span>' +
            '</div>' +
            '<div class="soft">' + esc(pillar.name) + (dist ? '  |  ' + esc(dist) : '') + (c.isPrivate ? '  |  Private cue: ' + esc(c.cueWord || "Quiet") : '') + '</div>' +
          '</div>';
      });
      html += '</div>' +
        '<div class="row-between" style="margin-top:2px;">' +
          '<span class="soft">Whole Vision shows automatically on Sundays.</span>' +
          '<button type="button" class="btn btn-xs btn-subtle" data-action="jump-vision">Edit Vision</button>' +
        '</div>';
    } else {
      const idx = state.ui.commitmentRotationIndex % activeCommitments.length;
      const c = activeCommitments[idx];
      const pillar = getPillar(c.pillarId);
      const dist = Data.anchorDistance(c.anchorYear, year);
      const servingThisSeason = activeIntentions.filter(function (i) { return i.commitmentId === c.id; });
      html +=
        '<div class="row" style="gap:6px;margin-top:2px;">' +
          '<span class="pill-dot" style="background:' + esc(pillar.colour) + '"></span>' +
          '<span class="soft">' + esc(pillar.name) + '  |  ' + esc(c.anchorYear) + (dist ? ' (' + esc(dist) + ')' : '') + '</span>' +
        '</div>' +
        '<div class="commitment-quote">' + esc(c.text) + '</div>' +
        (servingThisSeason.length > 0
          ? '<div class="chain-crumb"><span>Project this season:</span> <strong>' + esc(servingThisSeason[0].title) + '</strong></div>'
          : '<div class="soft">No active season project linked yet.</div>') +
        (function () {
          const vals = state.values || [];
          if (vals.length === 0) return '';
          const linkedVal = getValue(c.valueId);
          const shown = linkedVal || vals[idx % vals.length];
          return '<div class="soft" style="margin-top:6px;padding-top:8px;border-top:1px solid var(--border);">Who I want to be: <span style="color:var(--ink);">' + esc(shown.text) + '</span></div>';
        })();
    }
    html += '</section>';

    // Today's move (at most ONE move, zero carry-over, hard-day counts the exact same)
    const chosen = activeIntentions.find(function (i) { return i.id === state.todayChoice.intentionId; }) || null;
    const todayMoves = state.moves.filter(function (m) { return m.dateStr === Data.todayStr(); });
    const loggedToday = chosen && todayMoves.some(function (m) { return m.intentionId === chosen.id; });

    html += '<section class="card-accent stack-sm" aria-label="Today move">';
    html +=
      '<div class="row-between">' +
        '<span class="eyebrow" style="color:var(--accent);">Today&#39;s move</span>' +
        '<span class="soft">One chosen move, or none</span>' +
      '</div>';

    if (!chosen) {
      html += '<p class="muted" style="margin:0;">Pick at most one intention to move forward today, or leave today open.</p>';
      if (activeIntentions.length > 0) {
        html += '<div class="row-wrap">';
        activeIntentions.slice(0, 4).forEach(function (item) {
          html += '<button type="button" class="pill" data-action="pick-today-move" data-id="' + esc(item.id) + '">' + esc(item.title) + '</button>';
        });
        html += '</div>';
      }
    } else {
      const linkedC = getCommitment(chosen.commitmentId);
      const pillar = getPillar(chosen.pillarId);
      html +=
        '<div class="serif-h3">' + esc(chosen.title) + '</div>' +
        '<div class="row-wrap" style="gap:6px;">' +
          '<span class="pill" style="pointer-events:none;"><span class="pill-dot" style="background:' + esc(pillar.colour) + '"></span>' + esc(pillar.name) + '</span>' +
          (linkedC ? '<span class="soft">Serves: ' + esc(linkedC.text) + '</span>' : '') +
        '</div>' +
        (chosen.hardDay ? '<div class="soft">Hard-day version: ' + esc(chosen.hardDay) + '</div>' : '') +
        '<div class="row-wrap" style="margin-top:4px;">' +
          '<button type="button" class="btn btn-primary btn-sm" data-action="log-move" data-id="' + esc(chosen.id) + '" data-hard="0">' +
            (loggedToday ? 'Log another +1' : 'Log +1') +
          '</button>' +
          (chosen.hardDay
            ? '<button type="button" class="btn btn-sm" data-action="log-move" data-id="' + esc(chosen.id) + '" data-hard="1">Hard-day (+1)</button>'
            : '') +
          '<button type="button" class="btn btn-ghost btn-sm" data-action="clear-today-move">None today</button>' +
        '</div>';
    }
    html += '</section>';

    // Active season intentions (1 to 3 items with quick +1 or Done)
    html += '<section class="stack-sm" aria-label="Active season intentions">';
    html +=
      '<div class="row-between">' +
        '<span class="eyebrow">Active this season</span>' +
        '<button type="button" class="btn-ghost btn-xs" data-action="jump-season">See all in Ledger</button>' +
      '</div>';

    if (activeIntentions.length === 0) {
      html += '<div class="card"><p class="muted" style="margin:0;">Nothing active for this season yet. Add an intention in Ledger.</p></div>';
    } else {
      activeIntentions.slice(0, 3).forEach(function (item) {
        const pillar = getPillar(item.pillarId);
        html +=
          '<div class="intention-item">' +
            '<div class="row-between">' +
              '<span class="row" style="gap:6px;"><span class="pill-dot" style="background:' + esc(pillar.colour) + '"></span><span class="soft">' + esc(pillar.name) + '</span></span>' +
              '<span class="count-badge">' + (item.count || 0) + ' this season</span>' +
            '</div>' +
            '<div class="intention-title">' + esc(item.title) + '</div>' +
            '<div class="row-between">' +
              '<button type="button" class="btn btn-xs btn-primary" data-action="log-move" data-id="' + esc(item.id) + '" data-hard="0">+1</button>' +
              '<button type="button" class="btn btn-xs btn-subtle" data-action="toggle-done" data-id="' + esc(item.id) + '">Mark done</button>' +
            '</div>' +
          '</div>';
      });
    }
    html += '</section>';

    // Due ritual: Sunday check-in (always 1 tap away)
    const lastCheckin = state.sundayCheckins[0] || null;
    html +=
      '<section class="card row-between" aria-label="Sunday check-in">' +
        '<div>' +
          '<div class="eyebrow">Weekly ritual</div>' +
          '<div class="serif-h3" style="margin-top:2px;">Sunday check-in</div>' +
          '<div class="soft">' + (lastCheckin ? 'Last saved ' + esc(lastCheckin.dateStr) : 'Three calm questions, under a minute.') + '</div>' +
        '</div>' +
        '<button type="button" class="btn btn-sm" data-action="open-sunday">Open</button>' +
      '</section>';

    // Occasional Echo (ONLY when a real record exists 5 or 10 years ago)
    const echo = findRealEcho();
    if (echo) {
      const gratVal = state.echoGratitude[String(echo.year)] || "";
      html +=
        '<section class="card-linen stack-sm" aria-label="Echo from ' + echo.year + '">' +
          '<div class="row-between">' +
            '<span class="eyebrow">Echo  |  ' + echo.yearsAgo + ' years ago</span>' +
            '<span class="soft">' + echo.year + '</span>' +
          '</div>' +
          '<div class="serif-h3">' + esc(echo.record.yearLine.line || echo.record.yearLine.milestone) + '</div>' +
          '<label class="field-label" for="echo-grat-input">What from ' + echo.year + ' am I grateful for now?</label>' +
          '<input id="echo-grat-input" class="input" type="text" value="' + esc(gratVal) + '" placeholder="One honest line..." data-action="echo-gratitude" data-year="' + echo.year + '" />' +
        '</section>';
    }

    html += '</div>';
    $main.innerHTML = html;
  }

  /* ==================== TAB 2: LEDGER ==================== */

  function renderLedgerStickyHeader() {
    const zooms = [
      { id: "season", label: "Season" },
      { id: "year", label: "Year" },
      { id: "decade", label: "Decade" },
      { id: "vision", label: "Vision" }
    ];
    const season = Data.getSeasonById(state.ui.cursorSeasonId);
    const away = isAwayFromNow();

    let html = '<div class="sticky-ladder">';
    html += '<div class="zoom-segmented" role="tablist" aria-label="Zoom ladder">';
    zooms.forEach(function (z) {
      const act = state.ui.ledgerZoom === z.id;
      html += '<button type="button" role="tab" aria-selected="' + act + '" class="zoom-btn' + (act ? " active" : "") + '" data-action="set-zoom" data-zoom="' + z.id + '">' + z.label + '</button>';
    });
    html += '</div>';

    // Cursor + 1-tap Back to now
    html +=
      '<div class="row-between">' +
        '<span class="soft">Cursor: <strong>' + state.ui.cursorYear + '</strong>, ' + esc(season.label) + '</span>' +
        (away ? '<button type="button" class="btn btn-xs btn-warm" data-action="back-to-now">Back to now</button>' : '<span class="soft">At current season</span>') +
      '</div>';

    // Pillar focus chips + Edit pillars
    html += '<div class="chip-scroll" aria-label="Pillar focus">';
    html += '<button type="button" class="pill' + (state.ui.pillarFocus === "all" ? " active" : "") + '" data-action="set-pillar-focus" data-pillar="all">All pillars</button>';
    state.pillars.forEach(function (p) {
      const act = state.ui.pillarFocus === p.id;
      html += '<button type="button" class="pill' + (act ? " active" : "") + '" data-action="set-pillar-focus" data-pillar="' + esc(p.id) + '">' +
        '<span class="pill-dot" style="background:' + (act ? "#FFFDF9" : esc(p.colour)) + '"></span>' +
        esc(p.name) +
      '</button>';
    });
    html += '<button type="button" class="pill" data-action="open-pillars-modal">+ Pillars</button>';
    html += '</div>';

    html += '</div>';
    return html;
  }

  function renderLedgerSeason() {
    const year = state.ui.cursorYear;
    const seasonId = state.ui.cursorSeasonId;
    const season = Data.getSeasonById(seasonId);
    const seasonRec = Data.ensureSeason(state, year, seasonId);
    const focus = state.ui.pillarFocus;

    const items = state.intentions.filter(function (i) {
      const matchTime = i.year === year && (i.seasonId === seasonId || i.horizon === "year");
      const matchPillar = focus === "all" || i.pillarId === focus;
      return matchTime && matchPillar;
    });

    let html = '<div class="stack">';

    // Season switcher
    html += '<div class="card stack-sm">';
    html +=
      '<div class="row-between">' +
        '<span class="eyebrow">Season ' + season.num + '</span>' +
        '<div class="row" style="gap:6px;">' +
          '<button type="button" class="btn btn-xs btn-subtle" aria-label="Previous year" data-action="step-year" data-delta="-1">&lt;</button>' +
          '<select class="select select-compact" aria-label="Select year" data-action="jump-year-select">' +
            renderYearOptions(year, Data.NAV_YEAR_MIN, Data.NAV_YEAR_MAX, false) +
          '</select>' +
          '<button type="button" class="btn btn-xs btn-subtle" aria-label="Next year" data-action="step-year" data-delta="1">&gt;</button>' +
        '</div>' +
      '</div>';

    html += '<div class="chip-scroll">';
    Data.SEASONS.forEach(function (s) {
      const act = s.id === seasonId;
      html += '<button type="button" class="pill' + (act ? " active" : "") + '" data-action="set-cursor-season" data-season="' + s.id + '">' + esc(s.short) + '</button>';
    });
    html += '</div>';

    html +=
      '<label class="field-label" for="season-summary-input">Season rhythm</label>' +
      '<input id="season-summary-input" class="input" type="text" value="' + esc(seasonRec.summary) + '" placeholder="One calm line for ' + esc(season.label) + '..." data-action="edit-season-summary" />';
    html += '</div>';

    // Intentions list
    html += '<section class="stack-sm">';
    html +=
      '<div class="row-between">' +
        '<span class="eyebrow">Intentions (' + items.length + ')</span>' +
        '<button type="button" class="btn btn-xs btn-primary" data-action="new-intention">+ Add intention</button>' +
      '</div>';

    if (items.length === 0) {
      html += '<div class="card"><p class="muted" style="margin:0;">No intentions in this view yet.</p></div>';
    } else {
      items.forEach(function (item) {
        const pillar = getPillar(item.pillarId);
        const linkedC = getCommitment(item.commitmentId);
        html +=
          '<div class="intention-item drag-row' + (item.status === "done" ? " is-done" : "") + '" data-drag-item="project" data-project-row data-id="' + esc(item.id) + '" data-project-group="season" data-action="edit-intention">' +
            renderDragHandle("project", item.id, "Drag to reorder " + item.title) +
            '<div class="drag-row-body">' +
            '<div class="row-between">' +
              '<span class="row" style="gap:6px;">' +
                '<span class="pill-dot" style="background:' + esc(pillar.colour) + '"></span>' +
                '<span class="soft">' + esc(pillar.name) + '  |  ' + (item.horizon === "year" ? "Whole year" : esc(season.short)) + '</span>' +
              '</span>' +
              '<span class="count-badge">' + (item.count || 0) + '</span>' +
            '</div>' +
            '<div class="intention-title">' + esc(item.title) + '</div>' +
            (linkedC ? '<div><span class="link-chip"><span class="pill-dot" style="background:' + esc(getPillar(linkedC.pillarId).colour) + '"></span>Serves: ' + esc(linkedC.text) + '</span></div>' : '') +
            (item.hardDay ? '<div class="soft">Hard day: ' + esc(item.hardDay) + '</div>' : '') +
            (item.condition ? '<div class="soft">Condition: ' + esc(item.condition) + '</div>' : '') +
            '<div class="row-between" style="margin-top:2px;">' +
              '<div class="row">' +
                '<button type="button" class="btn btn-xs btn-primary" data-action="log-move" data-id="' + esc(item.id) + '" data-hard="0">+1</button>' +
                '<button type="button" class="btn btn-xs btn-subtle" data-action="toggle-done" data-id="' + esc(item.id) + '">' + (item.status === "done" ? "Reopen" : "Done") + '</button>' +
              '</div>' +
              '<button type="button" class="btn btn-xs btn-ghost" data-action="edit-intention" data-id="' + esc(item.id) + '">Edit</button>' +
            '</div>' +
            '</div>' +
          '</div>';
      });
    }
    html += '</section>';

    // Season stances
    html += '<section class="card stack-sm">';
    html += '<div class="row-between"><span class="eyebrow">Season stance</span><span class="soft">Lead, Steady, or Quiet by choice</span></div>';
    state.pillars.forEach(function (p) {
      if (focus !== "all" && focus !== p.id) return;
      const curSt = seasonRec.stances[p.id] || "steady";
      html +=
        '<div class="row-between" style="padding:4px 0;">' +
          '<span class="row" style="gap:6px;"><span class="pill-dot" style="background:' + esc(p.colour) + '"></span><span style="font-size:13px;font-weight:500;">' + esc(p.name) + '</span></span>' +
          '<div class="row" style="gap:4px;">' +
            ["lead", "steady", "quiet"].map(function (st) {
              const lbl = st === "lead" ? "Lead" : (st === "quiet" ? "Quiet" : "Steady");
              return '<button type="button" class="btn btn-xs' + (curSt === st ? " btn-primary" : " btn-subtle") + '" data-action="set-stance" data-pillar="' + esc(p.id) + '" data-stance="' + st + '">' + lbl + '</button>';
            }).join("") +
          '</div>' +
        '</div>';
    });
    html += '</section>';

    // Season memory (one line + one local compressed JPEG photo)
    html += '<section class="card stack-sm">';
    html += '<span class="eyebrow">Season memory</span>';
    html += '<input class="input" type="text" value="' + esc(seasonRec.memory.line || "") + '" placeholder="One line to remember ' + esc(season.label) + ' ' + year + '..." data-action="edit-season-memory" />';
    if (seasonRec.memory.photoDataUrl) {
      html += '<img class="memory-photo" src="' + seasonRec.memory.photoDataUrl + '" alt="Season memory photo" />';
      html += '<div><button type="button" class="btn btn-xs btn-subtle" data-action="clear-season-photo">Remove photo</button></div>';
    } else {
      html +=
        '<label class="btn btn-xs btn-subtle" style="align-self:flex-start;cursor:pointer;">' +
          'Add one local photo' +
          '<input type="file" accept="image/*" class="sr-only" data-action="upload-season-photo" />' +
        '</label>';
    }
    html += '</section>';

    // Mini Wheel summary
    html +=
      '<section class="card row-between">' +
        '<div style="flex:1;">' +
          '<div class="eyebrow">Wheel snapshot</div>' +
          '<div class="serif-h3" style="margin-top:2px;">' + esc(season.label) + ' ' + year + '</div>' +
          '<p class="soft" style="margin:4px 0 10px;">Proportional 1 to 10 across your ' + state.pillars.length + ' pillars.</p>' +
          '<button type="button" class="btn btn-sm" data-action="switch-tab" data-tab="wheel">Open Wheel</button>' +
        '</div>' +
        '<div style="width:128px;flex-shrink:0;">' +
          Wheel.renderWheelSvg({ pillars: state.pillars, values: seasonRec.wheel, compact: true, interactive: false, size: 128 }) +
        '</div>' +
      '</section>';

    html += '</div>';
    return html;
  }

  function renderExperiencesList(year, list) {
    let html = '<div class="stack-sm modular-list" data-exp-year="' + year + '">';
    if (list.length === 0) html += '<div class="soft">No experiences added yet.</div>';
    list.forEach(function (ex, idx) {
      html +=
        '<div class="modular-row">' +
          '<input class="input" type="text" value="' + esc(ex) + '" aria-label="Experience ' + (idx + 1) + '" data-action="edit-experience-item" data-year="' + year + '" data-index="' + idx + '" />' +
          '<button type="button" class="row-x" aria-label="Remove experience ' + (idx + 1) + '" data-action="delete-experience-item" data-year="' + year + '" data-index="' + idx + '">&times;</button>' +
        '</div>';
    });
    if (list.length < 12) {
      html +=
        '<form class="modular-row" data-action="add-experience-item" data-year="' + year + '">' +
          '<input class="input" type="text" name="experience" placeholder="Add an experience..." aria-label="Add an experience" />' +
          '<button type="submit" class="btn btn-sm btn-subtle" style="white-space:nowrap;">+ Add</button>' +
        '</form>';
    }
    html += '</div>';
    return html;
  }

  function renderYearProjectRows(list, groupKey) {
    if (list.length === 0) return '<div class="soft drop-empty">No projects here yet. Drag one in.</div>';
    return '<div class="stack-sm year-project-list">' + list.map(function (item) {
      const pillar = getPillar(item.pillarId);
      return '<div class="project-link-row' + (item.status === "done" ? " is-done" : "") + '" data-drag-item="project" data-project-row data-id="' + esc(item.id) + '" data-project-group="' + esc(groupKey) + '" data-action="edit-intention">' +
        renderDragHandle("project", item.id, "Drag to move " + item.title) +
        '<span class="pill-dot" style="background:' + esc(pillar.colour) + '"></span>' +
        '<span class="project-link-title">' + esc(item.title) + '</span>' +
        (function () {
          const lc = getCommitment(item.commitmentId);
          return lc ? '<span class="link-chip link-chip-sm">' + esc(shortText(lc.text, 18)) + '</span>' : '';
        })() +
      '</div>';
    }).join("") + '</div>';
  }

  function renderLedgerYear() {
    const year = state.ui.cursorYear;
    const rec = Data.ensureYear(state, year);
    const isPastArchiveYear = year < 2026;

    let html = '<div class="stack">';

    // Year selector with native dropdown + prev/next for 1-tap 5 or 10 year jumps
    html +=
      '<div class="card stack-sm">' +
        '<div class="row-between">' +
          '<span class="eyebrow">Select year</span>' +
          (year !== Data.CURRENT_YEAR ? '<button type="button" class="btn btn-xs btn-subtle" data-action="set-cursor-year" data-year="' + Data.CURRENT_YEAR + '">This year (' + Data.CURRENT_YEAR + ')</button>' : '<span class="soft">Current year</span>') +
        '</div>' +
        '<div class="row" style="gap:8px;">' +
          '<button type="button" class="btn btn-sm btn-subtle" aria-label="Previous year" data-action="step-year" data-delta="-1">&lt;</button>' +
          '<select class="select" aria-label="Jump to year" data-action="jump-year-select" style="flex:1;">' +
            renderYearOptions(year, Data.NAV_YEAR_MIN, Data.NAV_YEAR_MAX, false) +
          '</select>' +
          '<button type="button" class="btn btn-sm btn-subtle" aria-label="Next year" data-action="step-year" data-delta="1">&gt;</button>' +
        '</div>' +
      '</div>';

    if (isPastArchiveYear) {
      const hasLine = !!(rec.yearLine.line.trim() || rec.yearLine.milestone.trim());
      html +=
        '<section class="card stack-sm">' +
          '<span class="eyebrow">' + year + ' lookback</span>' +
          (!hasLine ? '<p class="muted" style="margin:0;">Not written yet. Add one honest line whenever you feel like it.</p>' : '') +
          '<label class="field-label" for="past-year-line">One line for ' + year + '</label>' +
          '<input id="past-year-line" class="input" type="text" value="' + esc(rec.yearLine.line) + '" placeholder="Add a line for ' + year + '..." data-action="edit-year-line" data-field="line" />' +
          '<label class="field-label" for="past-year-mile">Optional milestone</label>' +
          '<input id="past-year-mile" class="input" type="text" value="' + esc(rec.yearLine.milestone) + '" placeholder="Place, race, person, turning point..." data-action="edit-year-line" data-field="milestone" />' +
        '</section>';
    } else {
      // Year opening
      html +=
        '<section class="card stack-sm">' +
          '<span class="eyebrow">' + year + ' opening</span>' +
          '<label class="field-label" for="yr-big-goal">One big goal for ' + year + '</label>' +
          '<textarea id="yr-big-goal" class="textarea" data-action="edit-year-opening" data-field="bigGoal" placeholder="What one goal would make ' + year + ' feel like a year well spent?">' + esc(rec.opening.bigGoal) + '</textarea>' +
          '<label class="field-label" for="yr-habit">Main habit</label>' +
          '<input id="yr-habit" class="input" type="text" value="' + esc(rec.opening.mainHabit) + '" data-action="edit-year-opening" data-field="mainHabit" placeholder="One main habit for the year..." />' +
          '<label class="field-label" for="yr-habit-hard">Easiest version on a difficult day</label>' +
          '<input id="yr-habit-hard" class="input" type="text" value="' + esc(rec.opening.mainHabitHardDay) + '" data-action="edit-year-opening" data-field="mainHabitHardDay" placeholder="5 minutes, tiny version that still counts..." />' +
          '<label class="field-label" for="yr-exp">Experiences bucket list (one per line)</label>' +
          renderExperiencesList(year, rec.opening.experiences || []) +
        '</section>';

      // Whole-year projects
      const wholeYearItems = state.intentions.filter(function (i) {
        return i.year === year && i.horizon === "year" && (state.ui.pillarFocus === "all" || i.pillarId === state.ui.pillarFocus);
      });
      html += '<section class="card stack-sm season-group" data-drop-season="year" data-drop-year="' + year + '">' +
        '<div class="row-between"><span class="eyebrow">Whole year projects</span><span class="pill">' + wholeYearItems.length + '</span></div>' +
        renderYearProjectRows(wholeYearItems, "year") +
      '</section>';

      // Six seasons overview
      html += '<section class="stack-sm"><span class="eyebrow">Six seasons of ' + year + '</span>';
      Data.SEASONS.forEach(function (s) {
        const sRec = Data.ensureSeason(state, year, s.id);
        const count = state.intentions.filter(function (i) {
          return i.year === year && i.seasonId === s.id && (state.ui.pillarFocus === "all" || i.pillarId === state.ui.pillarFocus);
        }).length;
        html +=
          '<div class="card stack-sm season-group" data-drop-season="' + s.id + '" data-drop-year="' + year + '">' +
            '<button type="button" class="row-between season-group-head" data-action="zoom-into-season" data-season="' + s.id + '">' +
              '<div>' +
                '<div class="eyebrow">Season ' + s.num + '  |  ' + esc(s.label) + '</div>' +
                '<div class="muted" style="margin-top:3px;">' + esc(sRec.summary || "Tap to open this season") + '</div>' +
              '</div>' +
              '<span class="pill">' + count + '</span>' +
            '</button>' +
            renderYearProjectRows(state.intentions.filter(function (i) {
              return i.year === year && i.horizon !== "year" && i.seasonId === s.id && (state.ui.pillarFocus === "all" || i.pillarId === state.ui.pillarFocus);
            }), "season:" + s.id) +
          '</div>';
      });
      html += '</section>';

      // Year closing (@keyforsuccessmind Slide 3 & Slide 8)
      html +=
        '<section class="card stack-sm">' +
          '<span class="eyebrow">' + year + ' closing</span>' +
          '<h3 class="serif-h3">What did ' + year + ' teach me?</h3>' +
          '<p class="soft" style="margin:0;">Be honest with yourself. This is not about making the year sound perfect.</p>' +
          '<label class="field-label">3 things I am genuinely proud of</label>' +
          '<input class="input" type="text" value="' + esc(rec.closing.proud1) + '" placeholder="1..." data-action="edit-year-closing" data-field="proud1" />' +
          '<input class="input" type="text" value="' + esc(rec.closing.proud2) + '" placeholder="2..." data-action="edit-year-closing" data-field="proud2" />' +
          '<input class="input" type="text" value="' + esc(rec.closing.proud3) + '" placeholder="3..." data-action="edit-year-closing" data-field="proud3" />' +
          '<label class="field-label">1 mistake I learned something from</label>' +
          '<input class="input" type="text" value="' + esc(rec.closing.mistakeLearned) + '" data-action="edit-year-closing" data-field="mistakeLearned" />' +
          '<label class="field-label">1 experience I will always remember</label>' +
          '<input class="input" type="text" value="' + esc(rec.closing.rememberedExperience) + '" data-action="edit-year-closing" data-field="rememberedExperience" />' +
          '<label class="field-label">1 thing I kept putting off</label>' +
          '<input class="input" type="text" value="' + esc(rec.closing.keptPuttingOff) + '" data-action="edit-year-closing" data-field="keptPuttingOff" />' +
          '<label class="field-label">1 thing I am truly grateful for</label>' +
          '<input class="input" type="text" value="' + esc(rec.closing.gratefulFor) + '" data-action="edit-year-closing" data-field="gratefulFor" />' +
          '<div class="divider"></div>' +
          '<label class="field-label">Ready to let go of (3 things)</label>' +
          '<input class="input" type="text" value="' + esc(rec.closing.letGo1) + '" placeholder="Letting go of..." data-action="edit-year-closing" data-field="letGo1" />' +
          '<input class="input" type="text" value="' + esc(rec.closing.letGo2) + '" placeholder="Letting go of..." data-action="edit-year-closing" data-field="letGo2" />' +
          '<input class="input" type="text" value="' + esc(rec.closing.letGo3) + '" placeholder="Letting go of..." data-action="edit-year-closing" data-field="letGo3" />' +
        '</section>';
    }

    html += '</div>';
    return html;
  }

  function renderLedgerDecade() {
    let maxAnchor = 2034;
    state.commitments.forEach(function (c) {
      const y = parseInt(c.anchorYear, 10);
      if (y && y > maxAnchor) maxAnchor = y;
    });
    const minYear = 2016;
    const focus = state.ui.pillarFocus;

    let html = '<div class="stack">';
    html +=
      '<div class="row-between">' +
        '<div>' +
          '<div class="eyebrow">Continuous Time Spine</div>' +
          '<div class="soft">' + minYear + ' through ' + maxAnchor + '</div>' +
        '</div>' +
        '<button type="button" class="btn btn-sm" data-action="open-fill-years">Fill in the years</button>' +
      '</div>';

    html += '<div class="decade-spine">';
    for (let y = maxAnchor; y >= minYear; y--) {
      const rec = state.years[String(y)];
      const anchored = state.commitments.filter(function (c) {
        return parseInt(c.anchorYear, 10) === y && (focus === "all" || c.pillarId === focus);
      });
      const cameTrue = state.commitments.filter(function (c) {
        return c.status === "came_true" && parseInt(c.cameTrueYear, 10) === y && (focus === "all" || c.pillarId === focus);
      });
      const summary = rec
        ? (rec.opening && rec.opening.bigGoal) || (rec.yearLine && rec.yearLine.line) || ""
        : "";
      const milestone = rec && rec.yearLine ? rec.yearLine.milestone : "";
      const isCursor = y === state.ui.cursorYear;
      const isEmpty = !summary && !milestone && anchored.length === 0 && cameTrue.length === 0;

      html +=
        '<div class="decade-row' + (isCursor ? " is-cursor" : "") + (isEmpty ? " is-empty" : "") + '">' +
          '<span class="decade-dot"></span>' +
          '<div class="row-between">' +
            '<button type="button" class="serif-h3" data-action="zoom-into-year" data-year="' + y + '">' + y + '</button>' +
            (isCursor ? '<span class="pill active" style="font-size:11px;padding:2px 8px;">Cursor</span>' :
              (isEmpty && y < Data.CURRENT_YEAR
                ? '<button type="button" class="btn btn-xs btn-subtle" data-action="zoom-into-year" data-year="' + y + '">Add a line</button>'
                : '<button type="button" class="btn-ghost btn-xs" data-action="zoom-into-year" data-year="' + y + '">Open</button>')) +
          '</div>' +
          (summary ? '<div class="muted" style="margin-top:4px;">' + esc(summary) + '</div>' : (isEmpty ? '<div class="soft" style="margin-top:3px;">Not written yet</div>' : '')) +
          (milestone ? '<div class="soft" style="margin-top:2px;">Milestone: ' + esc(milestone) + '</div>' : '') +
          anchored.map(function (c) {
            const p = getPillar(c.pillarId);
            return '<div class="chain-crumb" style="margin-top:6px;"><span class="pill-dot" style="background:' + esc(p.colour) + '"></span><span>Commitment: ' + esc(c.text) + '</span></div>';
          }).join("") +
          cameTrue.map(function (c) {
            return '<div class="chain-crumb" style="margin-top:6px;background:var(--accent-soft);color:var(--accent);">Came true: ' + esc(c.text) + '</div>';
          }).join("") +
        '</div>';
    }
    html += '</div></div>';
    return html;
  }

  function renderLedgerVision() {
    const focus = state.ui.pillarFocus;
    const list = state.commitments.filter(function (c) {
      return focus === "all" || c.pillarId === focus;
    });

    const whoLines = state.values || [];
    let html = '<div class="stack">';

    // Set-and-forget Who I want to be block (character & values, written once, zero maintenance)
    html +=
      '<section class="card-linen stack-sm" aria-label="Who I want to be">' +
        '<div class="row-between">' +
          '<div>' +
            '<div class="eyebrow">Who I want to be</div>' +
            '<div class="soft">Write it once, check in, work on your projects, and live it.</div>' +
          '</div>' +
          '<span class="soft">' + whoLines.length + '</span>' +
        '</div>' +
        (whoLines.length === 0
          ? '<p class="muted" style="margin:0;">A few quiet lines on the person you want to be.</p>'
          : '<div class="stack-sm" style="gap:2px;margin-top:2px;">' +
              whoLines.map(function (v) {
                const vp = v.pillarId ? state.pillars.find(function (p) { return p.id === v.pillarId; }) : null;
                const linkedCount = state.commitments.filter(function (c) { return c.valueId === v.id; }).length;
                return '<div class="who-line" data-drag-item="value" data-id="' + esc(v.id) + '">' +
                  renderDragHandle("value", v.id, "Drag to reorder " + v.text) +
                  '<button type="button" class="who-line-text" data-action="edit-value" data-id="' + esc(v.id) + '">' +
                    '<span class="value-text">' + esc(v.text) + '</span>' +
                    '<span class="value-meta">' +
                      (vp ? '<span class="pill-dot" style="background:' + esc(vp.colour) + '" title="' + esc(vp.name) + '"></span>' : '') +
                      (linkedCount > 0 ? '<span class="link-chip link-chip-sm">' + linkedCount + (linkedCount === 1 ? ' Commitment' : ' Commitments') + '</span>' : '') +
                    '</span>' +
                  '</button>' +
                  '<button type="button" class="row-x" aria-label="Delete value: ' + esc(v.text) + '" data-action="delete-value" data-id="' + esc(v.id) + '">&times;</button>' +
                '</div>';
              }).join("") +
            '</div>') +
        (whoLines.length < Data.MAX_VALUES ? '<div><button type="button" class="btn btn-xs btn-subtle" data-action="new-value">+ Add value</button></div>' : '') +
      '</section>';

    html +=
      '<div class="row-between" style="margin-top:4px;">' +
        '<div>' +
          '<div class="eyebrow">10-year Vision</div>' +
          '<div class="soft">3 to 5 one-line Commitments, anchored in time</div>' +
        '</div>' +
        '<button type="button" class="btn btn-sm btn-primary" data-action="new-commitment">+ Add</button>' +
      '</div>';

    if (list.length === 0) {
      html += '<div class="card"><p class="muted" style="margin:0;">No Commitments in this pillar yet.</p></div>';
    } else {
      list.forEach(function (c) {
        const pillar = getPillar(c.pillarId);
        const dist = Data.anchorDistance(c.anchorYear, Data.CURRENT_YEAR);
        const linkedIntentions = state.intentions.filter(function (i) { return i.commitmentId === c.id; });
        const statusLabel = c.status === "came_true" ? "Came true" : (c.status === "let_go" ? "Let go" : "Active");

        html +=
          '<section class="card stack-sm commitment-card tap-edit" data-drag-item="commitment" data-id="' + esc(c.id) + '" data-drop-commitment="' + esc(c.id) + '" data-action="edit-commitment">' +
            '<div class="row-between">' +
              '<span class="row" style="gap:4px;">' +
                renderDragHandle("commitment", c.id, "Drag to reorder " + c.text) +
                '<span class="pill-dot" style="background:' + esc(pillar.colour) + '"></span><span class="soft">' + esc(pillar.name) + '  |  ' + esc(c.anchorYear) + (dist ? ' (' + esc(dist) + ')' : '') + '</span>' +
              '</span>' +
              '<span class="pill" style="font-size:11px;padding:2px 8px;">' + statusLabel + '</span>' +
            '</div>' +
            '<div class="serif-h2">' + esc(c.text) + '</div>' +
            (function () {
              const lv = getValue(c.valueId);
              return lv ? '<div><button type="button" class="link-chip" data-action="edit-value" data-id="' + esc(lv.id) + '">Value: ' + esc(shortText(lv.text, 34)) + '</button></div>' : '';
            })() +
            (c.isPrivate ? '<div class="soft">Private on Lock Screen (shows cue word: <strong>' + esc(c.cueWord || "Quiet") + '</strong>)</div>' : '') +
            (c.imageDataUrl ? '<img class="memory-photo" src="' + c.imageDataUrl + '" alt="Commitment image" />' : '') +
            '<div class="divider"></div>' +
            '<div class="eyebrow">Projects serving this (' + linkedIntentions.length + ')</div>' +
            (linkedIntentions.length === 0
              ? '<div class="soft">No active Season or Year projects linked yet.</div>'
              : '<div class="stack-sm project-serving-list">' + linkedIntentions.map(function (i) {
                  return '<div class="project-link-row" data-drag-item="project" data-project-row data-id="' + esc(i.id) + '" data-project-group="commitment:' + esc(c.id) + '" data-action="edit-intention">' +
                    renderDragHandle("project", i.id, "Drag to move " + i.title) +
                    '<span class="project-link-title">' + esc(i.title) + '</span>' +
                    '<span class="soft">' + i.year + '</span>' +
                  '</div>';
                }).join("") + '</div>') +
            '<div><button type="button" class="btn btn-xs btn-subtle" data-action="add-project-for-commitment" data-id="' + esc(c.id) + '">+ Add project</button></div>' +
            '<div class="row-between" style="margin-top:4px;">' +
              '<button type="button" class="btn btn-xs btn-subtle" data-action="edit-commitment" data-id="' + esc(c.id) + '">Edit</button>' +
              (c.status === "active"
                ? '<button type="button" class="btn btn-xs" data-action="mark-came-true" data-id="' + esc(c.id) + '">Mark came true</button>'
                : '') +
            '</div>' +
          '</section>';
      });
    }

    html += '</div>';
    return html;
  }

  function renderLedger() {
    let content = "";
    if (state.ui.ledgerZoom === "season") content = renderLedgerSeason();
    else if (state.ui.ledgerZoom === "year") content = renderLedgerYear();
    else if (state.ui.ledgerZoom === "decade") content = renderLedgerDecade();
    else content = renderLedgerVision();

    $main.innerHTML = renderLedgerStickyHeader() + content;
  }

  /* ==================== TAB 3: WHEEL (EDITABLE PILLARS) ==================== */

  function getWheelCompareValues() {
    if (state.ui.wheelCompareMode === "year") {
      const targetYear = String(state.ui.wheelCompareTarget || "2026");
      return state.yearWheel[targetYear] || null;
    }
    if (state.ui.wheelCompareMode === "season") {
      const targetSeason = state.ui.wheelCompareTarget || "s2";
      const rec = Data.ensureSeason(state, state.ui.cursorYear, targetSeason);
      return rec.wheel;
    }
    return null;
  }

  function renderInlinePillarEditor() {
    let html = '<section class="card-linen stack-sm" id="pillar-editor-panel" aria-label="Edit Wheel pillars">';
    html +=
      '<div class="row-between">' +
        '<div>' +
          '<div class="eyebrow">Edit pillars (' + state.pillars.length + ' of 8)</div>' +
          '<div class="soft">Changes update Wheel, Ledger, and Now together.</div>' +
        '</div>' +
        '<button type="button" class="btn btn-xs" data-action="toggle-wheel-edit">Done</button>' +
      '</div>';

    state.pillars.forEach(function (p, idx) {
      html +=
        '<div class="pillar-edit-row">' +
          '<div class="row">' +
            '<span class="pill-dot" style="background:' + esc(p.colour) + ';width:12px;height:12px;"></span>' +
            '<input class="input" type="text" value="' + esc(p.name) + '" aria-label="Rename pillar ' + esc(p.name) + '" data-action="rename-pillar" data-pillar="' + esc(p.id) + '" />' +
          '</div>' +
          '<div class="row-between">' +
            '<div class="swatch-row">' +
              Data.SWATCHES.map(function (sw) {
                return '<button type="button" class="swatch-btn' + (sw.hex === p.colour ? " active" : "") + '" style="background:' + sw.hex + ';" title="' + sw.name + '" aria-label="Colour ' + sw.name + '" data-action="recolour-pillar" data-pillar="' + esc(p.id) + '" data-colour="' + sw.hex + '"></button>';
              }).join("") +
            '</div>' +
            '<div class="row" style="gap:4px;">' +
              (idx > 0 ? '<button type="button" class="btn btn-xs btn-subtle" data-action="move-pillar" data-pillar="' + esc(p.id) + '" data-dir="-1" aria-label="Move up">Up</button>' : '') +
              (idx < state.pillars.length - 1 ? '<button type="button" class="btn btn-xs btn-subtle" data-action="move-pillar" data-pillar="' + esc(p.id) + '" data-dir="1" aria-label="Move down">Down</button>' : '') +
              '<button type="button" class="btn btn-xs btn-subtle" data-action="remove-pillar" data-pillar="' + esc(p.id) + '"' + (state.pillars.length <= 3 ? ' disabled style="opacity:0.45;"' : '') + '>Remove</button>' +
            '</div>' +
          '</div>' +
        '</div>';
    });

    if (state.pillars.length < 8) {
      const nextSwatch = Data.SWATCHES[state.pillars.length % Data.SWATCHES.length].hex;
      html +=
        '<form class="pillar-edit-row" id="add-pillar-form" data-action="add-pillar-form">' +
          '<label class="field-label" for="new-pillar-name">Add a new pillar</label>' +
          '<div class="row">' +
            '<input id="new-pillar-name" name="pillarName" class="input" type="text" placeholder="e.g. Creativity, Family, Rest..." required />' +
            '<input type="hidden" name="pillarColour" value="' + nextSwatch + '" />' +
            '<button type="submit" class="btn btn-primary btn-sm" style="white-space:nowrap;">+ Add</button>' +
          '</div>' +
        '</form>';
    } else {
      html += '<div class="soft">Maximum 8 pillars reached so the Wheel stays calm and legible.</div>';
    }

    html += '</section>';
    return html;
  }

  function renderPillarLinks(pillar) {
    const vals = (state.values || []).filter(function (v) { return v.pillarId === pillar.id; });
    const coms = state.commitments.filter(function (c) { return c.pillarId === pillar.id; });
    const projs = state.intentions.filter(function (i) {
      return i.pillarId === pillar.id && i.status === "active" && i.year === state.ui.cursorYear;
    });
    function group(label, rows) {
      return '<div class="stack-sm" style="gap:2px;"><span class="eyebrow">' + label + ' (' + rows.length + ')</span>' +
        (rows.length === 0 ? '<div class="soft">None linked yet.</div>' : rows.join("")) + '</div>';
    }
    return '<div class="divider"></div>' +
      '<div class="stack-sm pillar-links" aria-label="Linked to ' + esc(pillar.name) + '">' +
        group("Who I want to be", vals.map(function (v) {
          return '<button type="button" class="link-row" data-action="edit-value" data-id="' + esc(v.id) + '">' + esc(v.text) + '</button>';
        })) +
        group("Commitments", coms.map(function (c) {
          return '<button type="button" class="link-row" data-action="edit-commitment" data-id="' + esc(c.id) + '"><span>' + esc(c.text) + '</span><span class="soft">' + esc(c.anchorYear) + '</span></button>';
        })) +
        group("Active projects " + state.ui.cursorYear, projs.map(function (i) {
          return '<button type="button" class="link-row" data-action="edit-intention" data-id="' + esc(i.id) + '"><span>' + esc(i.title) + '</span><span class="soft">' + (i.horizon === "year" ? "Whole year" : esc(Data.getSeasonById(i.seasonId).short)) + '</span></button>';
        })) +
      '</div>';
  }

  function renderWheel() {
    const year = state.ui.cursorYear;
    const seasonId = state.ui.cursorSeasonId;
    const season = Data.getSeasonById(seasonId);
    const seasonRec = Data.ensureSeason(state, year, seasonId);

    // Ensure selectedWheelPillarId still exists
    if (!state.pillars.some(function (p) { return p.id === state.ui.selectedWheelPillarId; })) {
      state.ui.selectedWheelPillarId = state.pillars[0].id;
    }
    const selPillar = getPillar(state.ui.selectedWheelPillarId);
    const selVal = seasonRec.wheel[selPillar.id] || 5;
    const selStance = seasonRec.stances[selPillar.id] || "steady";
    const selWhy = (seasonRec.stanceWhy && seasonRec.stanceWhy[selPillar.id]) || "";
    const compareValues = getWheelCompareValues();

    let html = '<div class="stack">';

    // Wheel header with shared time cursor + Edit pillars button right on the Wheel tab!
    html +=
      '<div class="row-between">' +
        '<div>' +
          '<div class="eyebrow">Wheel of Life  |  ' + year + '</div>' +
          '<h1 class="serif-h2" style="margin-top:2px;">' + esc(season.label) + '</h1>' +
        '</div>' +
        '<div class="row">' +
          (isAwayFromNow() ? '<button type="button" class="btn btn-xs btn-warm" data-action="back-to-now">Back to now</button>' : '') +
          '<button type="button" class="btn btn-sm' + (state.ui.wheelEditOpen ? " btn-primary" : "") + '" data-action="toggle-wheel-edit">' +
            (state.ui.wheelEditOpen ? 'Done editing' : 'Edit pillars') +
          '</button>' +
        '</div>' +
      '</div>';

    // Directly editable Wheel pillars panel (when toggled open)
    if (state.ui.wheelEditOpen) {
      html += renderInlinePillarEditor();
    }

    // Proportional Radial Petal SVG Wheel card
    html += '<section class="card stack-sm">';
    html +=
      '<div class="wheel-stage">' +
        '<div class="wheel-svg-wrap" id="main-wheel-svg">' +
          Wheel.renderWheelSvg({
            pillars: state.pillars,
            values: seasonRec.wheel,
            compareValues: compareValues,
            selectedId: selPillar.id,
            interactive: true,
            size: 340
          }) +
        '</div>' +
        '<div class="soft" style="margin-top:4px;">Proportional area (5 is half the area of 10). Tap any wedge to rate.</div>' +
      '</div>';

    // Compare mode controls
    html += '<div class="divider"></div>';
    html += '<div class="row-between"><span class="eyebrow">Compare overlay</span>';
    html += '<div class="row" style="gap:4px;">' +
      '<button type="button" class="btn btn-xs' + (state.ui.wheelCompareMode === "none" ? " btn-primary" : " btn-subtle") + '" data-action="set-compare-mode" data-mode="none">Off</button>' +
      '<button type="button" class="btn btn-xs' + (state.ui.wheelCompareMode === "year" ? " btn-primary" : " btn-subtle") + '" data-action="set-compare-mode" data-mode="year">By year</button>' +
      '<button type="button" class="btn btn-xs' + (state.ui.wheelCompareMode === "season" ? " btn-primary" : " btn-subtle") + '" data-action="set-compare-mode" data-mode="season">By season</button>' +
    '</div></div>';

    if (state.ui.wheelCompareMode === "year") {
      html += '<div><label class="field-label" for="wheel-compare-year">Compare with year</label>' +
        '<select id="wheel-compare-year" class="select" data-action="set-compare-target-select">' +
          ["2026", "2027", "2028", "2029", "2030"].map(function (yr) {
            return '<option value="' + yr + '"' + (String(state.ui.wheelCompareTarget) === yr ? " selected" : "") + '>' + yr + '</option>';
          }).join("") +
        '</select></div>';
    } else if (state.ui.wheelCompareMode === "season") {
      html += '<div><label class="field-label" for="wheel-compare-season">Compare with season</label>' +
        '<select id="wheel-compare-season" class="select" data-action="set-compare-target-select">' +
          Data.SEASONS.map(function (s) {
            return '<option value="' + s.id + '"' + (state.ui.wheelCompareTarget === s.id ? " selected" : "") + '>' + esc(s.label) + '</option>';
          }).join("") +
        '</select></div>';
    }
    html += '</section>';

    // Selected pillar 1 to 10 rating + stance + why
    html +=
      '<section class="card stack-sm" aria-label="Rate selected pillar">' +
        '<div class="row-between">' +
          '<span class="row" style="gap:7px;"><span class="pill-dot" style="background:' + esc(selPillar.colour) + ';width:11px;height:11px;"></span><strong class="serif-h3">' + esc(selPillar.name) + '</strong></span>' +
          '<span style="font-weight:700;color:' + esc(selPillar.colour) + ';">' + selVal + ' / 10</span>' +
        '</div>' +
        '<div class="rating-grid" role="group" aria-label="Rating 1 to 10">' +
          [1,2,3,4,5,6,7,8,9,10].map(function (n) {
            const act = selVal === n;
            return '<button type="button" class="rating-cell' + (act ? " active" : "") + '" style="' + (act ? 'background:' + esc(selPillar.colour) + ';border-color:' + esc(selPillar.colour) + ';' : '') + '" data-action="rate-pillar" data-pillar="' + esc(selPillar.id) + '" data-val="' + n + '">' + n + '</button>';
          }).join("") +
        '</div>' +
        '<div class="stance-grid">' +
          [
            { id: "lead", label: "Lead" },
            { id: "steady", label: "Steady" },
            { id: "quiet", label: "Quiet by choice" }
          ].map(function (st) {
            return '<button type="button" class="stance-btn' + (selStance === st.id ? " active" : "") + '" data-action="set-stance" data-pillar="' + esc(selPillar.id) + '" data-stance="' + st.id + '">' + st.label + '</button>';
          }).join("") +
        '</div>' +
        '<input class="input" type="text" value="' + esc(selWhy) + '" placeholder="Optional one-line note on this stance..." data-action="edit-stance-why" data-pillar="' + esc(selPillar.id) + '" />' +
        renderPillarLinks(selPillar) +
      '</section>';

    // All pillars quick list + quick + Add pillar CTA
    html += '<section class="card stack-sm">';
    html +=
      '<div class="row-between">' +
        '<span class="eyebrow">Your pillars (' + state.pillars.length + ')</span>' +
        '<button type="button" class="btn btn-xs btn-subtle" data-action="open-wheel-add-pillar">+ Add pillar</button>' +
      '</div>';
    state.pillars.forEach(function (p) {
      const v = seasonRec.wheel[p.id] || 5;
      const st = seasonRec.stances[p.id] || "steady";
      const stLabel = st === "lead" ? "Lead" : (st === "quiet" ? "Quiet by choice" : "Steady");
      const isSel = p.id === selPillar.id;
      html +=
        '<button type="button" class="row-between" style="padding:7px 9px;border-radius:9px;background:' + (isSel ? "var(--linen)" : "transparent") + ';width:100%;text-align:left;" data-action="select-wheel-pillar" data-pillar="' + esc(p.id) + '">' +
          '<span class="row" style="gap:7px;"><span class="pill-dot" style="background:' + esc(p.colour) + '"></span><span style="font-weight:' + (isSel ? "600" : "500") + ';">' + esc(p.name) + '</span></span>' +
          '<span class="soft">' + v + '/10  |  ' + stLabel + '</span>' +
        '</button>';
    });
    html += '</section>';

    // Wheel reflection prompts (structured pillar pickers, minimal typing)
    const attnList = Array.isArray(seasonRec.wheelReflection.attentionTwo) ? seasonRec.wheelReflection.attentionTwo : [];
    const impactPid = seasonRec.wheelReflection.biggestImpactPillarId || "";
    html +=
      '<section class="card stack-sm">' +
        '<span class="eyebrow">Wheel reflection</span>' +
        '<div>' +
          '<div class="field-label">Which two areas could use the most attention? (' + attnList.length + ' of 2)</div>' +
          '<div class="row-wrap" role="group" aria-label="Pick up to two pillars">' +
            state.pillars.map(function (p) {
              const picked = attnList.indexOf(p.id) >= 0;
              return '<button type="button" class="pill' + (picked ? " active" : "") + '" data-action="toggle-attention-pillar" data-pillar="' + esc(p.id) + '">' +
                '<span class="pill-dot" style="background:' + (picked ? "#FFFDF9" : esc(p.colour)) + '"></span>' +
                esc(p.name) +
              '</button>';
            }).join("") +
          '</div>' +
        '</div>' +
        '<div>' +
          '<label class="field-label" for="wr-impact-pillar">Which one would have the biggest positive impact on the rest of my life?</label>' +
          '<select id="wr-impact-pillar" class="select" data-action="select-biggest-impact-pillar">' +
            '<option value="">Choose a pillar...</option>' +
            state.pillars.map(function (p) {
              return '<option value="' + esc(p.id) + '"' + (p.id === impactPid ? " selected" : "") + '>' + esc(p.name) + '</option>';
            }).join("") +
          '</select>' +
        '</div>' +
        '<div>' +
          '<label class="field-label" for="wr-one">Optional note</label>' +
          '<input id="wr-one" class="input" type="text" value="' + esc(seasonRec.wheelReflection.biggestImpact || "") + '" placeholder="Why that one matters most right now..." data-action="edit-wheel-reflection" data-field="biggestImpact" />' +
        '</div>' +
      '</section>';

    html += '</div>';
    $main.innerHTML = html;
  }

  /* ==================== SHEETS / MODALS ==================== */

  function openSheet(name, payload) {
    activeSheet = name;
    sheetPayload = payload || null;
    renderSheet();
  }

  function closeSheet() {
    activeSheet = null;
    sheetPayload = null;
    $sheetRoot.classList.remove("open");
    $sheetRoot.setAttribute("aria-hidden", "true");
    $sheetRoot.innerHTML = "";
  }

  function renderSheet() {
    if (!activeSheet) {
      closeSheet();
      return;
    }

    let title = "";
    let body = "";

    if (activeSheet === "phone") {
      title = "Phone & backup";
      const prefs = state.ui.wallpaperPrefs;
      const selC = state.commitments.find(function (c) { return c.id === prefs.commitmentId; }) || state.commitments[0];
      body =
        '<div class="stack">' +
          '<section class="card stack-sm">' +
            '<span class="eyebrow">Lock Screen wallpaper (1179x2556)</span>' +
            '<div class="wallpaper-preview-wrap"><canvas id="wallpaper-canvas"></canvas></div>' +
            '<div class="row-between">' +
              '<span class="muted">Paper tone</span>' +
              '<div class="row">' +
                '<button type="button" class="btn btn-xs' + (prefs.tone === "paper" ? " btn-primary" : " btn-subtle") + '" data-action="wp-tone" data-tone="paper">Paper</button>' +
                '<button type="button" class="btn btn-xs' + (prefs.tone === "linen" ? " btn-primary" : " btn-subtle") + '" data-action="wp-tone" data-tone="linen">Linen</button>' +
              '</div>' +
            '</div>' +
            renderSwitchRow({ label: "Show proportional Wheel", checked: prefs.showWheel, action: "wp-toggle-switch", extra: 'data-key="showWheel"' }) +
            renderSwitchRow({ label: "Show Active season intentions", checked: prefs.showSeasonIntentions, action: "wp-toggle-switch", extra: 'data-key="showSeasonIntentions"' }) +
            renderSwitchRow({ label: "Show 10-year Commitment", checked: prefs.showCommitment, action: "wp-toggle-switch", extra: 'data-key="showCommitment"' }) +
            (prefs.showCommitment && state.commitments.length > 0
              ? '<select class="select" data-action="wp-commitment">' +
                  state.commitments.map(function (c) {
                    return '<option value="' + esc(c.id) + '"' + (c.id === prefs.commitmentId ? " selected" : "") + '>' +
                      esc(c.text) + (c.isPrivate ? ' (Private cue: ' + esc(c.cueWord || "Quiet") + ')' : '') +
                    '</option>';
                  }).join("") +
                '</select>' +
                (selC && selC.isPrivate
                  ? '<div class="soft">Private flag active: only your cue word "' + esc(selC.cueWord || "Quiet") + '" appears on the Lock Screen.</div>'
                  : '')
              : '') +
            '<button type="button" class="btn btn-primary" data-action="download-wallpaper">Save PNG wallpaper</button>' +
          '</section>' +

          '<section class="card stack-sm">' +
            '<span class="eyebrow">Add to iPhone Home Screen</span>' +
            '<ol class="muted" style="margin:0;padding-left:18px;">' +
              '<li>Open this link in Safari on your iPhone.</li>' +
              '<li>Tap the Share button at the bottom of Safari.</li>' +
              '<li>Choose Add to Home Screen, then tap Add.</li>' +
            '</ol>' +
            '<p class="soft" style="margin:0;">Safari and the Home Screen app keep separate on-device storage, and Safari may clear idle site data after about 7 days. Home Screen storage stays put.</p>' +
          '</section>' +

          '<section class="card stack-sm">' +
            '<span class="eyebrow">Local JSON backup &amp; restore</span>' +
            '<p class="soft" style="margin:0;">100% saved on this phone. Zero cloud, zero accounts. Export a backup each season so a decade of records is always safe.</p>' +
            '<div class="row-wrap">' +
              '<button type="button" class="btn btn-sm btn-primary" data-action="export-json">Download JSON backup</button>' +
              '<label class="btn btn-sm" style="cursor:pointer;">Restore from JSON<input type="file" accept="application/json" class="sr-only" data-action="import-json" /></label>' +
            '</div>' +
          '</section>' +
        '</div>';
    } else if (activeSheet === "sunday") {
      title = "Sunday check-in";
      body =
        '<form class="stack" data-action="save-sunday">' +
          '<p class="muted" style="margin:0;">Three calm questions, under a minute.</p>' +
          '<div><label class="field-label" for="sc-lit">What lit me up this week?</label><textarea id="sc-lit" name="litUp" class="textarea" placeholder="People, moments, energy..."></textarea></div>' +
          '<div><label class="field-label" for="sc-drain">What drained me?</label><textarea id="sc-drain" name="drained" class="textarea" placeholder="Friction, noise, rushing..."></textarea></div>' +
          '<div><label class="field-label" for="sc-twice">Who did I see twice?</label><input id="sc-twice" name="sawTwice" class="input" type="text" placeholder="Names..." /></div>' +
          '<button type="submit" class="btn btn-primary">Save check-in</button>' +
          (state.sundayCheckins.length > 0
            ? '<div class="divider"></div><div class="eyebrow">Recent check-ins</div>' +
              state.sundayCheckins.slice(0, 4).map(function (c) {
                return '<div class="card-linen stack-sm"><div class="soft">' + esc(c.dateStr) + '</div>' +
                  (c.litUp ? '<div class="muted"><strong>Lit up:</strong> ' + esc(c.litUp) + '</div>' : '') +
                  (c.drained ? '<div class="muted"><strong>Drained:</strong> ' + esc(c.drained) + '</div>' : '') +
                  (c.sawTwice ? '<div class="muted"><strong>Saw twice:</strong> ' + esc(c.sawTwice) + '</div>' : '') +
                '</div>';
              }).join("")
            : '') +
        '</form>';
    } else if (activeSheet === "yearturn") {
      title = "Talk it through (Year turn)";
      const y26 = Data.ensureYear(state, 2026);
      const y27 = Data.ensureYear(state, 2027);
      if (yearTurnStep === 0) {
        body =
          '<div class="stack">' +
            '<div class="eyebrow">Step 1 of 3  |  10-year Commitments</div>' +
            '<p class="muted" style="margin:0;">Read your Commitments slowly. Still yours? Every step is skippable.</p>' +
            state.commitments.map(function (c) {
              return '<div class="card-linen"><div class="serif-h3">' + esc(c.text) + '</div><div class="soft">' + esc(c.anchorYear) + '</div></div>';
            }).join("") +
            '<div class="row-between">' +
              '<button type="button" class="btn btn-subtle btn-sm" data-action="yearturn-step" data-step="1">Skip</button>' +
              '<button type="button" class="btn btn-primary btn-sm" data-action="yearturn-step" data-step="1">Next: 2026 closing</button>' +
            '</div>' +
          '</div>';
      } else if (yearTurnStep === 1) {
        body =
          '<div class="stack">' +
            '<div class="eyebrow">Step 2 of 3  |  What did 2026 teach me?</div>' +
            '<p class="soft" style="margin:0;">Be honest with yourself. This is not about making the year sound perfect.</p>' +
            '<div><label class="field-label">3 things I am genuinely proud of</label>' +
              '<input class="input" style="margin-bottom:6px;" value="' + esc(y26.closing.proud1) + '" placeholder="1..." data-action="edit-specific-year-closing" data-year="2026" data-field="proud1" />' +
              '<input class="input" style="margin-bottom:6px;" value="' + esc(y26.closing.proud2) + '" placeholder="2..." data-action="edit-specific-year-closing" data-year="2026" data-field="proud2" />' +
              '<input class="input" value="' + esc(y26.closing.proud3) + '" placeholder="3..." data-action="edit-specific-year-closing" data-year="2026" data-field="proud3" /></div>' +
            '<div><label class="field-label">1 mistake I learned something from</label><input class="input" value="' + esc(y26.closing.mistakeLearned) + '" data-action="edit-specific-year-closing" data-year="2026" data-field="mistakeLearned" /></div>' +
            '<div><label class="field-label">1 experience I will always remember</label><input class="input" value="' + esc(y26.closing.rememberedExperience) + '" data-action="edit-specific-year-closing" data-year="2026" data-field="rememberedExperience" /></div>' +
            '<div><label class="field-label">1 thing I kept putting off</label><input class="input" value="' + esc(y26.closing.keptPuttingOff) + '" data-action="edit-specific-year-closing" data-year="2026" data-field="keptPuttingOff" /></div>' +
            '<div><label class="field-label">1 thing I am truly grateful for</label><input class="input" value="' + esc(y26.closing.gratefulFor) + '" data-action="edit-specific-year-closing" data-year="2026" data-field="gratefulFor" /></div>' +
            '<div class="row-between">' +
              '<button type="button" class="btn btn-subtle btn-sm" data-action="yearturn-step" data-step="0">Back</button>' +
              '<button type="button" class="btn btn-primary btn-sm" data-action="yearturn-step" data-step="2">Next: 2027 opening</button>' +
            '</div>' +
          '</div>';
      } else {
        body =
          '<div class="stack">' +
            '<div class="eyebrow">Step 3 of 3  |  2027 opening &amp; letting go</div>' +
            '<div><label class="field-label">One big goal for 2027</label><textarea class="textarea" data-action="edit-specific-year-opening" data-year="2027" data-field="bigGoal">' + esc(y27.opening.bigGoal) + '</textarea></div>' +
            '<div><label class="field-label">One main habit</label><input class="input" value="' + esc(y27.opening.mainHabit) + '" data-action="edit-specific-year-opening" data-year="2027" data-field="mainHabit" /></div>' +
            '<div><label class="field-label">Easiest version on a difficult day</label><input class="input" value="' + esc(y27.opening.mainHabitHardDay) + '" data-action="edit-specific-year-opening" data-year="2027" data-field="mainHabitHardDay" /></div>' +
            '<div><label class="field-label">In 2027, I am ready to let go of (3 things)</label>' +
              '<input class="input" style="margin-bottom:6px;" value="' + esc(y27.closing.letGo1) + '" placeholder="1..." data-action="edit-specific-year-closing" data-year="2027" data-field="letGo1" />' +
              '<input class="input" style="margin-bottom:6px;" value="' + esc(y27.closing.letGo2) + '" placeholder="2..." data-action="edit-specific-year-closing" data-year="2027" data-field="letGo2" />' +
              '<input class="input" value="' + esc(y27.closing.letGo3) + '" placeholder="3..." data-action="edit-specific-year-closing" data-year="2027" data-field="letGo3" /></div>' +
            '<div class="row-between">' +
              '<button type="button" class="btn btn-subtle btn-sm" data-action="yearturn-step" data-step="1">Back</button>' +
              '<button type="button" class="btn btn-primary btn-sm" data-action="finish-yearturn">Finish Year turn</button>' +
            '</div>' +
          '</div>';
      }
    } else if (activeSheet === "fillYears") {
      title = "Fill in the years";
      let rows = "";
      for (let y = 2025; y >= 2016; y--) {
        const rec = Data.ensureYear(state, y);
        rows +=
          '<div class="stack-sm">' +
            '<label class="field-label">' + y + '</label>' +
            '<input class="input" type="text" value="' + esc(rec.yearLine.line) + '" placeholder="One honest line for ' + y + '..." data-action="edit-past-line-quick" data-year="' + y + '" />' +
          '</div>';
      }
      body = '<div class="stack"><p class="muted" style="margin:0;">Add one line for any past year at your own pace. Unwritten years stay quietly empty.</p>' + rows + '<button type="button" class="btn btn-primary" data-action="close-sheet">Done</button></div>';
    } else if (activeSheet === "editValue") {
      const isNew = !sheetPayload || !sheetPayload.id;
      const v = isNew
        ? { id: "", text: "", pillarId: "" }
        : (state.values || []).find(function (x) { return x.id === sheetPayload.id; });
      if (!v) {
        closeSheet();
        return;
      }
      const linked = isNew ? [] : state.commitments.filter(function (c) { return c.valueId === v.id; });
      title = isNew ? "Add value" : "Edit value";
      body =
        '<form class="stack" data-action="save-value" data-id="' + esc(v.id) + '">' +
          '<div><label class="field-label" for="val-text">Value</label><input id="val-text" class="input" name="text" value="' + esc(v.text) + '" required placeholder="e.g. Present and there for family" /></div>' +
          '<div><label class="field-label" for="val-pillar">Pillar (optional)</label><select id="val-pillar" class="select" name="pillarId">' +
            '<option value="">None</option>' +
            state.pillars.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === v.pillarId ? " selected" : "") + '>' + esc(p.name) + '</option>'; }).join("") +
          '</select></div>' +
          (!isNew
            ? '<div class="stack-sm" style="gap:2px;"><span class="field-label">Linked Commitments (' + linked.length + ')</span>' +
              (linked.length === 0
                ? '<div class="soft">None yet. Link one from Edit Commitment.</div>'
                : linked.map(function (c) {
                    return '<div class="modular-row">' +
                      '<button type="button" class="link-row" style="flex:1;" data-action="edit-commitment" data-id="' + esc(c.id) + '"><span>' + esc(c.text) + '</span><span class="soft">' + esc(c.anchorYear) + '</span></button>' +
                      '<button type="button" class="btn btn-xs btn-subtle" data-action="unlink-commitment-value" data-id="' + esc(c.id) + '">Unlink</button>' +
                    '</div>';
                  }).join("")) +
              '</div>'
            : '') +
          '<div class="sheet-footer">' +
            (!isNew ? '<button type="button" class="btn btn-subtle btn-sm" data-action="delete-value" data-id="' + esc(v.id) + '">Delete</button>' : '<button type="button" class="btn btn-subtle btn-sm" data-action="close-sheet">Cancel</button>') +
            '<button type="submit" class="btn btn-primary">Save</button>' +
          '</div>' +
        '</form>';
    } else if (activeSheet === "pillarsModal") {
      title = "Edit pillars";
      body = renderInlinePillarEditor();
    } else if (activeSheet === "editIntention") {
      const isNew = !sheetPayload || !sheetPayload.id;
      const item = isNew
        ? {
            id: "",
            title: "",
            pillarId: (sheetPayload && sheetPayload.pillarId) || state.pillars[0].id,
            horizon: "season",
            year: state.ui.cursorYear,
            seasonId: state.ui.cursorSeasonId,
            commitmentId: (sheetPayload && sheetPayload.commitmentId) || "",
            status: "active",
            trackType: "ongoing",
            count: 0,
            hardDay: "",
            condition: "",
            privateOnLockScreen: false
          }
        : state.intentions.find(function (i) { return i.id === sheetPayload.id; });
      const trackType = item.trackType || "ongoing";
      const showSeason = item.horizon === "season";
      const showCount = trackType === "ongoing";
      const showHardDay = trackType === "ongoing" || trackType === "tick";
      title = isNew ? "Add intention" : "Edit intention";
      body =
        '<form class="stack" data-action="save-intention" data-id="' + esc(item.id) + '">' +
          '<div><label class="field-label" for="int-title">Intention</label><input id="int-title" class="input" name="title" value="' + esc(item.title) + '" required placeholder="Write it plainly..." /></div>' +
          '<div><label class="field-label" for="int-pillar">Pillar</label><select id="int-pillar" class="select" name="pillarId">' +
            state.pillars.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === item.pillarId ? " selected" : "") + '>' + esc(p.name) + '</option>'; }).join("") +
          '</select></div>' +
          '<div><div class="field-label">Horizon</div>' +
            renderSegmented({
              name: "horizon",
              ariaLabel: "Horizon",
              value: item.horizon,
              options: [
                { value: "season", label: "Season" },
                { value: "year", label: "Whole year" }
              ]
            }) +
          '</div>' +
          '<div class="form-row">' +
            '<div><label class="field-label" for="int-year">Year</label><select id="int-year" class="select" name="year">' +
              renderYearOptions(item.year, Data.NAV_YEAR_MIN, Data.NAV_YEAR_MAX, false) +
            '</select></div>' +
            '<div data-cond="season-wrap" class="' + (showSeason ? "" : "hidden-field") + '"><label class="field-label" for="int-season">Season</label><select id="int-season" class="select" name="seasonId">' +
              Data.SEASONS.map(function (s) {
                return '<option value="' + s.id + '"' + (s.id === item.seasonId ? " selected" : "") + '>' + esc(s.short) + '</option>';
              }).join("") +
            '</select></div>' +
          '</div>' +
          '<div><div class="field-label">Tracking style</div>' +
            renderSegmented({
              name: "trackType",
              ariaLabel: "Tracking style",
              value: trackType,
              wrap: true,
              options: [
                { value: "tick", label: "Tick" },
                { value: "ongoing", label: "Ongoing (+1)" },
                { value: "decision", label: "Decision" },
                { value: "direction", label: "Direction" }
              ]
            }) +
          '</div>' +
          '<div data-cond="count-wrap" class="row-between ' + (showCount ? "" : "hidden-field") + '">' +
            '<span class="field-label" style="margin:0;">Moves logged</span>' +
            '<div class="stepper-row">' +
              '<input type="hidden" name="count" value="' + (item.count || 0) + '" />' +
              '<button type="button" class="stepper-btn" aria-label="Decrease count" data-action="stepper-step" data-delta="-1">-</button>' +
              '<span class="stepper-val" data-stepper-val>' + (item.count || 0) + '</span>' +
              '<button type="button" class="stepper-btn" aria-label="Increase count" data-action="stepper-step" data-delta="1">+</button>' +
            '</div>' +
          '</div>' +
          '<div><div class="field-label">Status</div>' +
            renderSegmented({
              name: "status",
              ariaLabel: "Status",
              value: item.status,
              wrap: true,
              options: [
                { value: "active", label: "Active" },
                { value: "done", label: "Done" },
                { value: "later", label: "Later" },
                { value: "let_go", label: "Let go" }
              ]
            }) +
          '</div>' +
          '<div><label class="field-label" for="int-com">Serves Commitment (optional)</label><select id="int-com" class="select" name="commitmentId">' +
            '<option value="">None</option>' +
            state.commitments.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === item.commitmentId ? " selected" : "") + '>' + esc(c.text) + '</option>'; }).join("") +
          '</select></div>' +
          '<div data-cond="hardday-wrap" class="' + (showHardDay ? "" : "hidden-field") + '"><label class="field-label" for="int-hardday">Hard-day version (counts the exact same)</label><input id="int-hardday" class="input" name="hardDay" value="' + esc(item.hardDay) + '" placeholder="Easiest version on a difficult day..." /></div>' +
          '<div><label class="field-label" for="int-cond">Condition (optional)</label><input id="int-cond" class="input" name="condition" value="' + esc(item.condition) + '" placeholder="e.g. If ankle feels ready..." /></div>' +
          renderSwitchRow({
            name: "privateOnLockScreen",
            label: "Hide from Lock Screen wallpaper",
            checked: !!item.privateOnLockScreen,
            action: "form-switch"
          }) +
          '<div class="sheet-footer">' +
            (!isNew ? '<button type="button" class="btn btn-subtle btn-sm" data-action="delete-intention" data-id="' + esc(item.id) + '">Delete</button>' : '<span></span>') +
            '<button type="submit" class="btn btn-primary">Save</button>' +
          '</div>' +
        '</form>';
    } else if (activeSheet === "editCommitment") {
      const isNew = !sheetPayload || !sheetPayload.id;
      const c = isNew
        ? { id: "", text: "", anchorYear: "2034", pillarId: state.pillars[0].id, isPrivate: false, cueWord: "", status: "active", cameTrueYear: "", imageDataUrl: "" }
        : state.commitments.find(function (x) { return x.id === sheetPayload.id; });
      const showCue = !!c.isPrivate;
      const showCameTrueYear = c.status === "came_true";
      title = isNew ? "Add Commitment" : "Edit Commitment";
      body =
        '<form class="stack" data-action="save-commitment" data-id="' + esc(c.id) + '">' +
          '<div><label class="field-label" for="com-text">One-line Commitment</label><input id="com-text" class="input" name="text" value="' + esc(c.text) + '" required placeholder="e.g. Married by 40..." /></div>' +
          '<div class="form-row">' +
            '<div><label class="field-label" for="com-anchor">Anchor year</label><select id="com-anchor" class="select" name="anchorYear">' +
              renderYearOptions(c.anchorYear, Data.ANCHOR_YEAR_MIN, Data.ANCHOR_YEAR_MAX, true) +
            '</select></div>' +
            '<div><label class="field-label" for="com-pillar">Pillar</label><select id="com-pillar" class="select" name="pillarId">' +
              state.pillars.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === c.pillarId ? " selected" : "") + '>' + esc(p.name) + '</option>'; }).join("") +
            '</select></div>' +
          '</div>' +
          '<div><label class="field-label" for="com-value">Who I want to be (optional)</label><select id="com-value" class="select" name="valueId">' +
            '<option value="">None</option>' +
            (state.values || []).map(function (v) { return '<option value="' + esc(v.id) + '"' + (v.id === c.valueId ? " selected" : "") + '>' + esc(v.text) + '</option>'; }).join("") +
          '</select></div>' +
          '<div><div class="field-label">Status</div>' +
            renderSegmented({
              name: "status",
              ariaLabel: "Status",
              value: c.status,
              options: [
                { value: "active", label: "Active" },
                { value: "came_true", label: "Came true" },
                { value: "let_go", label: "Let go" }
              ]
            }) +
          '</div>' +
          '<div data-cond="cametrue-wrap" class="' + (showCameTrueYear ? "" : "hidden-field") + '"><label class="field-label" for="com-cametrue-year">Year it came true</label><select id="com-cametrue-year" class="select" name="cameTrueYear">' +
            renderYearOptions(c.cameTrueYear || Data.CURRENT_YEAR, Data.NAV_YEAR_MIN, Data.NAV_YEAR_MAX, false) +
          '</select></div>' +
          renderSwitchRow({
            name: "isPrivate",
            label: "Private (Lock Screen shows cue word only)",
            checked: showCue,
            action: "form-switch",
            extra: 'data-controls="cue-wrap"'
          }) +
          '<div data-cond="cue-wrap" class="' + (showCue ? "" : "hidden-field") + '"><label class="field-label" for="com-cue">Lock Screen cue word</label><input id="com-cue" class="input" name="cueWord" value="' + esc(c.cueWord) + '" placeholder="One quiet word, e.g. Home" /></div>' +
          '<div class="sheet-footer">' +
            (!isNew ? '<button type="button" class="btn btn-subtle btn-sm" data-action="delete-commitment" data-id="' + esc(c.id) + '">Delete</button>' : '<span></span>') +
            '<button type="submit" class="btn btn-primary">Save</button>' +
          '</div>' +
        '</form>';
    }

    $sheetRoot.innerHTML =
      '<div class="sheet-panel" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
        '<div class="sheet-header">' +
          '<h2 class="serif-h3">' + esc(title) + '</h2>' +
          '<button type="button" class="btn btn-xs btn-subtle" data-action="close-sheet">Close</button>' +
        '</div>' +
        '<div class="sheet-body">' + body + '</div>' +
      '</div>';
    $sheetRoot.classList.add("open");
    $sheetRoot.setAttribute("aria-hidden", "false");

    // Lift any sheet footer out of the scrolling body so it stays pinned at the bottom.
    const panelEl = $sheetRoot.querySelector(".sheet-panel");
    if (panelEl) {
      const bodyEl = panelEl.querySelector(".sheet-body");
      const footerEl = bodyEl && bodyEl.querySelector(".sheet-footer");
      if (footerEl) {
        const ownerForm = footerEl.closest("form");
        if (ownerForm) {
          if (!ownerForm.id) ownerForm.id = "sheet-form";
          footerEl.querySelectorAll('button[type="submit"]').forEach(function (b) { b.setAttribute("form", ownerForm.id); });
        }
        footerEl.classList.add("sheet-footer-pinned");
        panelEl.appendChild(footerEl);
      }
    }

    if (activeSheet === "editValue" && sheetPayload && sheetPayload.focus) {
      const vi = document.getElementById("val-text");
      if (vi) vi.focus();
    }

    if (activeSheet === "phone") {
      const canvas = document.getElementById("wallpaper-canvas");
      if (canvas) Wallpaper.renderWallpaper(canvas, state);
    }
  }

  /* ==================== MAIN RENDER ==================== */

  function render() {
    renderTopbar();
    renderBottomNav();
    if (state.ui.activeTab === "now") renderNow();
    else if (state.ui.activeTab === "ledger") renderLedger();
    else renderWheel();
  }

  /* ==================== EVENT DELEGATION ==================== */

  document.addEventListener("click", function (ev) {
    // Handle SVG wedge clicks on Wheel
    const wedge = ev.target.closest(".wheel-wedge");
    if (wedge && wedge.dataset.pillarId) {
      state.ui.selectedWheelPillarId = wedge.dataset.pillarId;
      save();
      render();
      return;
    }

    // Backdrop click closes sheet
    if (ev.target === $sheetRoot && activeSheet) {
      closeSheet();
      return;
    }

    if (suppressNextClick) {
      suppressNextClick = false;
      if (!ev.target.closest(".toast-root")) return;
    }
    if (ev.target.closest(".drag-handle")) return;

    const btn = ev.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === "switch-tab") {
      state.ui.activeTab = btn.dataset.tab;
      save();
      render();
      window.scrollTo(0, 0);
    } else if (action === "open-phone") {
      openSheet("phone");
    } else if (action === "open-sunday") {
      openSheet("sunday");
    } else if (action === "open-yearturn") {
      yearTurnStep = 0;
      openSheet("yearturn");
    } else if (action === "yearturn-step") {
      yearTurnStep = parseInt(btn.dataset.step, 10) || 0;
      renderSheet();
    } else if (action === "finish-yearturn") {
      state.ui.yearTurnDismissed = true;
      save();
      closeSheet();
      render();
      showToast("2027 Year turn saved.");
    } else if (action === "open-fill-years") {
      openSheet("fillYears");
    } else if (action === "edit-value") {
      openSheet("editValue", { id: btn.dataset.id });
    } else if (action === "new-value") {
      openSheet("editValue", { focus: true });
    } else if (action === "delete-value") {
      const backup = JSON.stringify(state);
      const v = getValue(btn.dataset.id);
      Data.removeValueCleanly(state, btn.dataset.id);
      save();
      closeSheet();
      render();
      showToast('Deleted "' + shortText(v ? v.text : "value", 28) + '".', function () {
        state = Data.normaliseState(JSON.parse(backup));
        save();
        render();
      });
    } else if (action === "unlink-commitment-value") {
      const c = getCommitment(btn.dataset.id);
      const backValue = c ? c.valueId : "";
      if (c) {
        c.valueId = "";
        save();
        render();
        renderSheet();
        showToast("Commitment unlinked.", function () {
          const again = getCommitment(btn.dataset.id);
          if (again) again.valueId = backValue;
          save();
          render();
          if (activeSheet) renderSheet();
        });
      }
    } else if (action === "delete-experience-item") {
      const yr = parseInt(btn.dataset.year, 10);
      const idx = parseInt(btn.dataset.index, 10);
      const rec = Data.ensureYear(state, yr);
      const list = rec.opening.experiences || [];
      if (idx < 0 || idx >= list.length) return;
      const backup = JSON.stringify(state);
      list.splice(idx, 1);
      rec.opening.experiences = list;
      save();
      render();
      if (activeSheet) renderSheet();
      showToast("Experience removed.", function () {
        state = Data.normaliseState(JSON.parse(backup));
        save();
        render();
        if (activeSheet) renderSheet();
      });
    } else if (action === "open-pillars-modal") {
      openSheet("pillarsModal");
    } else if (action === "close-sheet") {
      closeSheet();
    } else if (action === "dismiss-ios-hint") {
      state.ui.iosHintDismissed = true;
      save();
      render();
    } else if (action === "dismiss-yearturn") {
      state.ui.yearTurnDismissed = true;
      save();
      render();
    } else if (action === "review-draft") {
      state.ui.activeTab = "ledger";
      state.ui.ledgerZoom = "year";
      state.ui.cursorYear = 2027;
      save();
      render();
    } else if (action === "start-blank") {
      if (!window.confirm("Clear your 2027 draft intentions and opening? You can undo for 5 seconds.")) return;
      const backup = JSON.stringify(state);
      state.intentions = state.intentions.filter(function (i) { return i.year !== 2027; });
      state.years["2027"] = Data.createEmptyYearRecord();
      state.ui.yearTurnDismissed = true;
      save();
      render();
      showToast("2027 draft cleared.", function () {
        state = JSON.parse(backup);
        save();
        render();
      });
    } else if (action === "rotate-commitment") {
      state.ui.commitmentRotationIndex = (state.ui.commitmentRotationIndex || 0) + 1;
      save();
      render();
    } else if (action === "toggle-whole-vision") {
      state.ui.showWholeVision = !state.ui.showWholeVision;
      save();
      render();
    } else if (action === "jump-vision") {
      state.ui.activeTab = "ledger";
      state.ui.ledgerZoom = "vision";
      save();
      render();
    } else if (action === "jump-season") {
      state.ui.activeTab = "ledger";
      state.ui.ledgerZoom = "season";
      save();
      render();
    } else if (action === "pick-today-move") {
      state.todayChoice = { dateStr: Data.todayStr(), intentionId: btn.dataset.id };
      save();
      render();
    } else if (action === "clear-today-move") {
      state.todayChoice = { dateStr: Data.todayStr(), intentionId: "" };
      save();
      render();
    } else if (action === "log-move") {
      const id = btn.dataset.id;
      const isHard = btn.dataset.hard === "1";
      const item = state.intentions.find(function (i) { return i.id === id; });
      if (item) {
        item.count = (item.count || 0) + 1;
        state.moves.unshift({
          id: Data.makeId("mv"),
          dateStr: Data.todayStr(),
          year: item.year,
          seasonId: item.seasonId,
          intentionId: item.id,
          note: "",
          isHardDay: isHard
        });
        save();
        render();
        showToast(isHard ? "Logged +1 (hard-day version counts the same)." : "Logged +1.");
      }
    } else if (action === "toggle-done") {
      const item = state.intentions.find(function (i) { return i.id === btn.dataset.id; });
      if (item) {
        item.status = item.status === "done" ? "active" : "done";
        save();
        render();
      }
    } else if (action === "set-zoom") {
      state.ui.ledgerZoom = btn.dataset.zoom;
      save();
      render();
    } else if (action === "set-pillar-focus") {
      state.ui.pillarFocus = btn.dataset.pillar;
      save();
      render();
    } else if (action === "back-to-now") {
      backToNow();
    } else if (action === "set-cursor-season") {
      state.ui.cursorSeasonId = btn.dataset.season;
      save();
      render();
    } else if (action === "set-cursor-year") {
      state.ui.cursorYear = parseInt(btn.dataset.year, 10);
      save();
      render();
    } else if (action === "step-year") {
      state.ui.cursorYear = Math.max(2016, Math.min(2036, state.ui.cursorYear + parseInt(btn.dataset.delta, 10)));
      save();
      render();
    } else if (action === "zoom-into-season") {
      state.ui.cursorSeasonId = btn.dataset.season;
      state.ui.ledgerZoom = "season";
      save();
      render();
    } else if (action === "zoom-into-year") {
      state.ui.cursorYear = parseInt(btn.dataset.year, 10);
      state.ui.ledgerZoom = "year";
      save();
      render();
    } else if (action === "set-stance") {
      const rec = Data.ensureSeason(state, state.ui.cursorYear, state.ui.cursorSeasonId);
      rec.stances[btn.dataset.pillar] = btn.dataset.stance;
      save();
      render();
    } else if (action === "clear-season-photo") {
      const rec = Data.ensureSeason(state, state.ui.cursorYear, state.ui.cursorSeasonId);
      rec.memory.photoDataUrl = "";
      save();
      render();
    } else if (action === "new-intention") {
      openSheet("editIntention", {});
    } else if (action === "add-project-for-commitment") {
      const com = getCommitment(btn.dataset.id);
      openSheet("editIntention", com ? { commitmentId: com.id, pillarId: com.pillarId } : {});
    } else if (action === "edit-intention") {
      openSheet("editIntention", { id: btn.dataset.id });
    } else if (action === "delete-intention") {
      const backup = JSON.stringify(state);
      Data.removeIntentionCleanly(state, btn.dataset.id);
      save();
      closeSheet();
      render();
      showToast("Project deleted.", function () {
        state = Data.normaliseState(JSON.parse(backup));
        save();
        render();
      });
    } else if (action === "new-commitment") {
      openSheet("editCommitment", {});
    } else if (action === "edit-commitment") {
      openSheet("editCommitment", { id: btn.dataset.id });
    } else if (action === "delete-commitment") {
      const backup = JSON.stringify(state);
      Data.removeCommitmentCleanly(state, btn.dataset.id);
      save();
      closeSheet();
      render();
      showToast("Commitment deleted.", function () {
        state = Data.normaliseState(JSON.parse(backup));
        save();
        render();
      });
    } else if (action === "mark-came-true") {
      const c = getCommitment(btn.dataset.id);
      if (c) {
        c.status = "came_true";
        c.cameTrueYear = String(Data.CURRENT_YEAR);
        save();
        render();
        showToast("Marked came true in " + Data.CURRENT_YEAR + ".");
      }
    } else if (action === "toggle-wheel-edit") {
      state.ui.wheelEditOpen = !state.ui.wheelEditOpen;
      save();
      if (activeSheet === "pillarsModal") closeSheet();
      render();
    } else if (action === "open-wheel-add-pillar") {
      state.ui.wheelEditOpen = true;
      save();
      render();
      const inp = document.getElementById("new-pillar-name");
      if (inp) inp.focus();
    } else if (action === "select-wheel-pillar") {
      state.ui.selectedWheelPillarId = btn.dataset.pillar;
      save();
      render();
    } else if (action === "rate-pillar") {
      const rec = Data.ensureSeason(state, state.ui.cursorYear, state.ui.cursorSeasonId);
      const val = parseInt(btn.dataset.val, 10);
      rec.wheel[btn.dataset.pillar] = val;
      if (!state.yearWheel[String(state.ui.cursorYear)]) state.yearWheel[String(state.ui.cursorYear)] = {};
      state.yearWheel[String(state.ui.cursorYear)][btn.dataset.pillar] = val;
      save();
      render();
    } else if (action === "set-compare-mode") {
      state.ui.wheelCompareMode = btn.dataset.mode;
      if (btn.dataset.mode === "year" && !["2026","2027","2028"].includes(String(state.ui.wheelCompareTarget))) {
        state.ui.wheelCompareTarget = "2026";
      } else if (btn.dataset.mode === "season" && !/^s[1-6]$/.test(String(state.ui.wheelCompareTarget))) {
        state.ui.wheelCompareTarget = "s2";
      }
      save();
      render();
    } else if (action === "set-compare-target") {
      state.ui.wheelCompareTarget = btn.dataset.target;
      save();
      render();
    } else if (action === "recolour-pillar") {
      const p = state.pillars.find(function (x) { return x.id === btn.dataset.pillar; });
      if (p) {
        p.colour = btn.dataset.colour;
        save();
        render();
        if (activeSheet === "pillarsModal") renderSheet();
      }
    } else if (action === "move-pillar") {
      const idx = state.pillars.findIndex(function (x) { return x.id === btn.dataset.pillar; });
      const dir = parseInt(btn.dataset.dir, 10);
      const target = idx + dir;
      if (idx >= 0 && target >= 0 && target < state.pillars.length) {
        const tmp = state.pillars[idx];
        state.pillars[idx] = state.pillars[target];
        state.pillars[target] = tmp;
        save();
        render();
        if (activeSheet === "pillarsModal") renderSheet();
      }
    } else if (action === "remove-pillar") {
      if (state.pillars.length <= 3) return;
      const backup = JSON.stringify(state);
      const pid = btn.dataset.pillar;
      const removed = state.pillars.find(function (x) { return x.id === pid; });
      Data.removePillarCleanly(state, pid);
      save();
      render();
      if (activeSheet === "pillarsModal") renderSheet();
      showToast('Removed pillar "' + (removed ? removed.name : "") + '".', function () {
        state = Data.normaliseState(JSON.parse(backup));
        save();
        render();
        if (activeSheet === "pillarsModal") renderSheet();
      });
    } else if (action === "seg-pick") {
      const segField = btn.closest(".seg-field");
      const form = btn.closest("form");
      if (!segField) return;
      const hidden = segField.querySelector('input[type="hidden"]');
      const val = btn.dataset.value;
      const field = btn.dataset.field;
      if (hidden) hidden.value = val;
      segField.querySelectorAll(".seg-btn").forEach(function (b) {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-checked", active ? "true" : "false");
      });
      if (form) {
        if (field === "horizon") {
          const sw = form.querySelector('[data-cond="season-wrap"]');
          if (sw) sw.classList.toggle("hidden-field", val !== "season");
        } else if (field === "trackType") {
          const cw = form.querySelector('[data-cond="count-wrap"]');
          if (cw) cw.classList.toggle("hidden-field", val !== "ongoing");
          const hw = form.querySelector('[data-cond="hardday-wrap"]');
          if (hw) hw.classList.toggle("hidden-field", val !== "ongoing" && val !== "tick");
        } else if (field === "status") {
          const ctw = form.querySelector('[data-cond="cametrue-wrap"]');
          if (ctw) ctw.classList.toggle("hidden-field", val !== "came_true");
        }
      }
    } else if (action === "form-switch") {
      const wrap = btn.closest(".switch-wrap");
      const form = btn.closest("form");
      const next = btn.getAttribute("aria-checked") !== "true";
      btn.setAttribute("aria-checked", next ? "true" : "false");
      if (wrap) {
        const hidden = wrap.querySelector('input[type="hidden"]');
        if (hidden) hidden.value = next ? "1" : "0";
      }
      if (form && btn.dataset.controls) {
        const cond = form.querySelector('[data-cond="' + btn.dataset.controls + '"]');
        if (cond) cond.classList.toggle("hidden-field", !next);
      }
    } else if (action === "stepper-step") {
      const row = btn.closest(".stepper-row");
      if (!row) return;
      const hidden = row.querySelector('input[type="hidden"]');
      const valEl = row.querySelector("[data-stepper-val]");
      const cur = parseInt(hidden ? hidden.value : "0", 10) || 0;
      const delta = parseInt(btn.dataset.delta, 10) || 0;
      const next = Math.max(0, Math.min(999, cur + delta));
      if (hidden) hidden.value = String(next);
      if (valEl) valEl.textContent = String(next);
    } else if (action === "wp-toggle-switch") {
      const key = btn.dataset.key;
      if (key) {
        state.ui.wallpaperPrefs[key] = !state.ui.wallpaperPrefs[key];
        save();
        renderSheet();
      }
    } else if (action === "toggle-attention-pillar") {
      const rec = Data.ensureSeason(state, state.ui.cursorYear, state.ui.cursorSeasonId);
      const pid = btn.dataset.pillar;
      let list = Array.isArray(rec.wheelReflection.attentionTwo) ? rec.wheelReflection.attentionTwo.slice() : [];
      const idx = list.indexOf(pid);
      if (idx >= 0) {
        list.splice(idx, 1);
      } else {
        if (list.length >= 2) list.shift();
        list.push(pid);
      }
      rec.wheelReflection.attentionTwo = list;
      save();
      render();
    } else if (action === "wp-tone") {
      state.ui.wallpaperPrefs.tone = btn.dataset.tone;
      save();
      renderSheet();
    } else if (action === "download-wallpaper") {
      const canvas = document.getElementById("wallpaper-canvas");
      if (canvas) {
        Wallpaper.renderWallpaper(canvas, state);
        const link = document.createElement("a");
        link.download = "ledger-lockscreen-" + state.ui.cursorYear + "-" + state.ui.cursorSeasonId + ".png";
        link.href = canvas.toDataURL("image/png");
        link.click();
        showToast("Wallpaper PNG saved.");
      }
    } else if (action === "export-json") {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "ledger-v5-backup-" + Data.todayStr() + ".json";
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      showToast("JSON backup downloaded.");
    } else if (action === "undo-toast") {
      if (undoSnapshot) {
        const fn = undoSnapshot;
        undoSnapshot = null;
        $toastRoot.innerHTML = "";
        fn();
      }
    }
  });

  document.addEventListener("input", function (ev) {
    const el = ev.target;
    const action = el.dataset.action;
    if (!action) return;

    if (action === "rename-pillar") {
      const p = state.pillars.find(function (x) { return x.id === el.dataset.pillar; });
      if (p) {
        p.name = el.value.trim() || "Pillar";
        save();
        // Live update SVG spoke label without losing input focus!
        const svgWrap = document.getElementById("main-wheel-svg");
        if (svgWrap) {
          const seasonRec = Data.ensureSeason(state, state.ui.cursorYear, state.ui.cursorSeasonId);
          svgWrap.innerHTML = Wheel.renderWheelSvg({
            pillars: state.pillars,
            values: seasonRec.wheel,
            compareValues: getWheelCompareValues(),
            selectedId: state.ui.selectedWheelPillarId,
            interactive: true,
            size: 340
          });
        }
      }
    } else if (action === "edit-season-summary") {
      const rec = Data.ensureSeason(state, state.ui.cursorYear, state.ui.cursorSeasonId);
      rec.summary = el.value;
      save();
    } else if (action === "edit-season-memory") {
      const rec = Data.ensureSeason(state, state.ui.cursorYear, state.ui.cursorSeasonId);
      rec.memory.line = el.value;
      save();
    } else if (action === "edit-stance-why") {
      const rec = Data.ensureSeason(state, state.ui.cursorYear, state.ui.cursorSeasonId);
      rec.stanceWhy[el.dataset.pillar] = el.value;
      save();
    } else if (action === "edit-wheel-reflection") {
      const rec = Data.ensureSeason(state, state.ui.cursorYear, state.ui.cursorSeasonId);
      rec.wheelReflection[el.dataset.field] = el.value;
      save();
    } else if (action === "edit-year-line") {
      const rec = Data.ensureYear(state, state.ui.cursorYear);
      rec.yearLine[el.dataset.field] = el.value;
      save();
    } else if (action === "edit-past-line-quick") {
      const rec = Data.ensureYear(state, parseInt(el.dataset.year, 10));
      rec.yearLine.line = el.value;
      save();
    } else if (action === "edit-year-opening") {
      const rec = Data.ensureYear(state, state.ui.cursorYear);
      rec.opening[el.dataset.field] = el.value;
      save();
    } else if (action === "edit-specific-year-opening") {
      const rec = Data.ensureYear(state, parseInt(el.dataset.year, 10));
      rec.opening[el.dataset.field] = el.value;
      save();
    } else if (action === "edit-experience-item") {
      const rec = Data.ensureYear(state, parseInt(el.dataset.year, 10));
      const idx = parseInt(el.dataset.index, 10);
      if (rec.opening.experiences && idx >= 0 && idx < rec.opening.experiences.length) {
        rec.opening.experiences[idx] = el.value;
        save();
      }
    } else if (action === "edit-year-experiences") {
      const rec = Data.ensureYear(state, state.ui.cursorYear);
      rec.opening.experiences = el.value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
      save();
    } else if (action === "edit-year-closing") {
      const rec = Data.ensureYear(state, state.ui.cursorYear);
      rec.closing[el.dataset.field] = el.value;
      save();
    } else if (action === "edit-specific-year-closing") {
      const rec = Data.ensureYear(state, parseInt(el.dataset.year, 10));
      rec.closing[el.dataset.field] = el.value;
      save();
    } else if (action === "echo-gratitude") {
      state.echoGratitude[String(el.dataset.year)] = el.value;
      save();
    }
  });

  document.addEventListener("change", function (ev) {
    const el = ev.target;
    const action = el.dataset.action;
    if (!action) return;

    if (action === "jump-year-select") {
      const yr = parseInt(el.value, 10);
      if (!isNaN(yr)) {
        state.ui.cursorYear = yr;
        save();
        render();
      }
    } else if (action === "set-compare-target-select") {
      state.ui.wheelCompareTarget = el.value;
      save();
      render();
    } else if (action === "select-biggest-impact-pillar") {
      const rec = Data.ensureSeason(state, state.ui.cursorYear, state.ui.cursorSeasonId);
      rec.wheelReflection.biggestImpactPillarId = el.value;
      save();
    } else if (action === "wp-toggle") {
      state.ui.wallpaperPrefs[el.dataset.key] = !!el.checked;
      save();
      renderSheet();
    } else if (action === "wp-commitment") {
      state.ui.wallpaperPrefs.commitmentId = el.value;
      save();
      renderSheet();
    } else if (action === "upload-season-photo") {
      const file = el.files && el.files[0];
      if (!file) return;
      compressImageFile(file, function (dataUrl) {
        const rec = Data.ensureSeason(state, state.ui.cursorYear, state.ui.cursorSeasonId);
        rec.memory.photoDataUrl = dataUrl;
        save();
        render();
        showToast("Photo saved on this phone.");
      });
    } else if (action === "import-json") {
      const file = el.files && el.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function (e) {
        try {
          const parsed = JSON.parse(e.target.result);
          if (!parsed || !Array.isArray(parsed.pillars) || parsed.pillars.length < 1) {
            showToast("That file could not be read, so nothing changed.");
            return;
          }
          if (!window.confirm("Restore this backup and replace current records on this phone?")) return;
          const res = Data.importState(parsed);
          if (!res.ok) {
            showToast(res.error || "That file could not be read, so nothing changed.");
            return;
          }
          state = res.state;
          closeSheet();
          render();
          showToast("Backup restored.");
        } catch (err) {
          showToast("That file could not be read, so nothing changed.");
        }
      };
      reader.readAsText(file);
    }
  });

  document.addEventListener("submit", function (ev) {
    const form = ev.target;
    const action = form.dataset.action;
    if (!action) return;
    ev.preventDefault();

    if (action === "add-pillar-form") {
      if (state.pillars.length >= 8) return;
      const nameInput = form.querySelector('input[name="pillarName"]');
      const colourInput = form.querySelector('input[name="pillarColour"]');
      const name = nameInput ? nameInput.value.trim() : "";
      if (!name) return;
      const id = Data.makeId("pil");
      const colour = (colourInput && colourInput.value) || Data.SWATCHES[state.pillars.length % Data.SWATCHES.length].hex;
      state.pillars.push({ id: id, name: name, colour: colour });
      // Seed default rating 5 and stance steady across existing seasons and yearWheel
      Object.keys(state.seasons).forEach(function (k) {
        state.seasons[k].wheel[id] = 5;
        state.seasons[k].stances[id] = "steady";
      });
      Object.keys(state.yearWheel).forEach(function (yr) {
        state.yearWheel[yr][id] = 5;
      });
      state.ui.selectedWheelPillarId = id;
      save();
      render();
      if (activeSheet === "pillarsModal") renderSheet();
      showToast('Added pillar "' + name + '".');
    } else if (action === "save-sunday") {
      const fd = new FormData(form);
      state.sundayCheckins.unshift({
        id: Data.makeId("sc"),
        dateStr: Data.todayStr(),
        year: Data.CURRENT_YEAR,
        seasonId: Data.CURRENT_SEASON_ID,
        litUp: String(fd.get("litUp") || "").trim(),
        drained: String(fd.get("drained") || "").trim(),
        sawTwice: String(fd.get("sawTwice") || "").trim()
      });
      save();
      closeSheet();
      render();
      showToast("Sunday check-in saved.");
    } else if (action === "save-intention") {
      const fd = new FormData(form);
      const id = form.dataset.id;
      const horizon = String(fd.get("horizon") || "season");
      const trackType = String(fd.get("trackType") || "ongoing");
      const yearVal = parseInt(String(fd.get("year") || state.ui.cursorYear), 10) || state.ui.cursorYear;
      const seasonVal = horizon === "season" ? String(fd.get("seasonId") || state.ui.cursorSeasonId) : "s1";
      const countVal = trackType === "ongoing" ? Math.max(0, parseInt(String(fd.get("count") || "0"), 10) || 0) : 0;
      const payload = {
        id: id || Data.makeId("int"),
        title: String(fd.get("title") || "").trim(),
        pillarId: String(fd.get("pillarId") || state.pillars[0].id),
        horizon: horizon,
        year: yearVal,
        seasonId: seasonVal,
        commitmentId: String(fd.get("commitmentId") || ""),
        status: String(fd.get("status") || "active"),
        trackType: trackType,
        count: countVal,
        hardDay: (trackType === "ongoing" || trackType === "tick") ? String(fd.get("hardDay") || "").trim() : "",
        condition: String(fd.get("condition") || "").trim(),
        privateOnLockScreen: String(fd.get("privateOnLockScreen") || "0") === "1"
      };
      if (!payload.title) return;
      if (id) {
        const idx = state.intentions.findIndex(function (i) { return i.id === id; });
        if (idx >= 0) {
          payload.order = state.intentions[idx].order;
          state.intentions[idx] = payload;
        }
      } else {
        state.intentions.unshift(payload);
      }
      state = Data.normaliseState(state);
      save();
      closeSheet();
      render();
      showToast(id ? "Intention updated." : "Intention added.");
    } else if (action === "save-value") {
      const fd = new FormData(form);
      const id = form.dataset.id;
      const text = String(fd.get("text") || "").trim();
      const pillarId = String(fd.get("pillarId") || "");
      if (!text) return;
      if (!Array.isArray(state.values)) state.values = [];
      if (id) {
        const v = state.values.find(function (x) { return x.id === id; });
        if (v) {
          v.text = text;
          v.pillarId = pillarId;
        }
      } else {
        state.values.push({ id: Data.makeId("val"), text: text, pillarId: pillarId, order: state.values.length });
      }
      state = Data.normaliseState(state);
      save();
      closeSheet();
      render();
      showToast(id ? "Value updated." : "Value added.");
    } else if (action === "add-experience-item") {
      const fd = new FormData(form);
      const text = String(fd.get("experience") || "").trim();
      if (!text) return;
      const rec = Data.ensureYear(state, parseInt(form.dataset.year, 10));
      rec.opening.experiences = (rec.opening.experiences || []).concat([text]).slice(0, 12);
      save();
      render();
      if (activeSheet) renderSheet();
    } else if (action === "save-commitment") {
      const fd = new FormData(form);
      const id = form.dataset.id;
      const isPrivate = String(fd.get("isPrivate") || "0") === "1";
      const status = String(fd.get("status") || "active");
      const payload = {
        id: id || Data.makeId("com"),
        text: String(fd.get("text") || "").trim(),
        anchorYear: String(fd.get("anchorYear") || "2034").trim(),
        pillarId: String(fd.get("pillarId") || state.pillars[0].id),
        valueId: String(fd.get("valueId") || ""),
        isPrivate: isPrivate,
        cueWord: isPrivate ? String(fd.get("cueWord") || "").trim() : "",
        status: status,
        cameTrueYear: status === "came_true" ? String(fd.get("cameTrueYear") || Data.CURRENT_YEAR) : "",
        imageDataUrl: ""
      };
      if (!payload.text) return;
      if (id) {
        const idx = state.commitments.findIndex(function (c) { return c.id === id; });
        if (idx >= 0) {
          payload.imageDataUrl = state.commitments[idx].imageDataUrl || "";
          payload.order = state.commitments[idx].order;
          state.commitments[idx] = payload;
        }
      } else {
        state.commitments.push(payload);
      }
      state = Data.normaliseState(state);
      save();
      closeSheet();
      render();
      showToast(id ? "Commitment updated." : "Commitment added.");
    }
  });

/* ==================== POINTER DRAG AND DROP (iOS Safari safe) ==================== */

  let dragState = null;
  let dragGhost = null;
  let dropLine = null;
  let autoScrollTimer = null;
  let autoScrollDir = 0;

  function clearDropMarks() {
    document.querySelectorAll(".drop-target-card").forEach(function (el) { el.classList.remove("drop-target-card"); });
    if (dropLine) { dropLine.remove(); dropLine = null; }
  }

  function showDropLine(targetEl, before) {
    if (dropLine) dropLine.remove();
    const r = targetEl.getBoundingClientRect();
    dropLine = document.createElement("div");
    dropLine.className = "drop-line";
    dropLine.style.left = r.left + "px";
    dropLine.style.width = r.width + "px";
    dropLine.style.top = (before ? r.top - 3 : r.bottom + 1) + "px";
    document.body.appendChild(dropLine);
  }

  function startDragVisual(ds) {
    ds.active = true;
    const r = ds.item.getBoundingClientRect();
    ds.offsetX = ds.startX - r.left;
    ds.offsetY = ds.startY - r.top;
    dragGhost = ds.item.cloneNode(true);
    dragGhost.classList.add("drag-ghost");
    dragGhost.removeAttribute("data-action");
    dragGhost.style.width = r.width + "px";
    dragGhost.style.left = "0px";
    dragGhost.style.top = "0px";
    document.body.appendChild(dragGhost);
    ds.item.classList.add("drag-source");
    document.body.classList.add("is-dragging");
    moveGhost(ds.lastX, ds.lastY);
    autoScrollTimer = setInterval(function () {
      if (autoScrollDir !== 0) {
        window.scrollBy(0, autoScrollDir * 9);
        if (dragState && dragState.active) updateDropTarget(dragState.lastX, dragState.lastY);
      }
    }, 16);
  }

  function moveGhost(x, y) {
    if (!dragGhost || !dragState) return;
    const gx = x - dragState.offsetX;
    const gy = y - dragState.offsetY;
    dragGhost.style.transform = "translate3d(" + gx + "px, " + gy + "px, 0) scale(1.02)";
  }

  function elementUnder(x, y) {
    if (dragGhost) dragGhost.style.visibility = "hidden";
    const cx = Math.max(1, Math.min(window.innerWidth - 2, x));
    const cy = Math.max(1, Math.min(window.innerHeight - 2, y));
    const el = document.elementFromPoint(cx, cy);
    if (dragGhost) dragGhost.style.visibility = "";
    return el;
  }

  function groupMembers(selector) {
    return Array.prototype.slice.call(document.querySelectorAll(selector));
  }

  function updateDropTarget(x, y) {
    const ds = dragState;
    clearDropMarks();
    ds.drop = null;
    const el = elementUnder(x, y);
    if (!el) return;
    // Over the bottom nav or top bar: keep the last valid drop target so releasing near an edge still lands.
    if (el.closest(".bottom-nav, .topbar") && ds.lastDrop) {
      ds.drop = ds.lastDrop;
      if (ds.lastDropEl && ds.lastDrop.type !== "reorder") ds.lastDropEl.classList.add("drop-target-card");
      return;
    }

    if (ds.kind === "value" || ds.kind === "commitment") {
      const sel = '[data-drag-item="' + ds.kind + '"]';
      const target = el.closest(sel);
      if (!target || target === ds.item) return;
      const r = target.getBoundingClientRect();
      const before = y < r.top + r.height / 2;
      showDropLine(target, before);
      ds.drop = { type: "reorder", targetId: target.dataset.id, before: before };
      return;
    }

    // Projects
    const sourceGroup = ds.item.dataset.projectGroup || "";
    const row = el.closest("[data-project-row]");
    const rowGroup = row ? row.dataset.projectGroup : "";

    if (sourceGroup.indexOf("commitment:") === 0) {
      const card = el.closest("[data-drop-commitment]");
      if (!card) return;
      const targetCom = card.dataset.dropCommitment;
      if (row && rowGroup === sourceGroup && row !== ds.item) {
        const r = row.getBoundingClientRect();
        const before = y < r.top + r.height / 2;
        showDropLine(row, before);
        ds.drop = { type: "reorder", targetId: row.dataset.id, before: before, group: sourceGroup };
      } else if (targetCom !== sourceGroup.slice("commitment:".length)) {
        card.classList.add("drop-target-card");
        let beforeId = null;
        if (row && rowGroup === "commitment:" + targetCom && row !== ds.item) {
          const r = row.getBoundingClientRect();
          if (y < r.top + r.height / 2) beforeId = row.dataset.id;
          else {
            const rows = groupMembers('[data-project-row][data-project-group="commitment:' + targetCom + '"]');
            const idx = rows.indexOf(row);
            beforeId = idx >= 0 && idx + 1 < rows.length ? rows[idx + 1].dataset.id : null;
          }
        }
        ds.drop = { type: "commitment", commitmentId: targetCom, beforeId: beforeId };
      }
      return;
    }

    if (sourceGroup.indexOf("season:") === 0 || sourceGroup === "year") {
      const block = el.closest("[data-drop-season]");
      if (!block) return;
      const targetSeason = block.dataset.dropSeason;
      const targetGroup = targetSeason === "year" ? "year" : "season:" + targetSeason;
      if (row && rowGroup === sourceGroup && row !== ds.item) {
        const r = row.getBoundingClientRect();
        const before = y < r.top + r.height / 2;
        showDropLine(row, before);
        ds.drop = { type: "reorder", targetId: row.dataset.id, before: before, group: sourceGroup };
      } else if (targetGroup !== sourceGroup) {
        block.classList.add("drop-target-card");
        let beforeId = null;
        if (row && rowGroup === targetGroup && row !== ds.item) {
          const r = row.getBoundingClientRect();
          if (y < r.top + r.height / 2) beforeId = row.dataset.id;
        }
        ds.drop = { type: "season", seasonId: targetSeason, year: parseInt(block.dataset.dropYear, 10), beforeId: beforeId };
      }
      return;
    }

    // Season view list: reorder only
    if (row && row !== ds.item && rowGroup === sourceGroup) {
      const r = row.getBoundingClientRect();
      const before = y < r.top + r.height / 2;
      showDropLine(row, before);
      ds.drop = { type: "reorder", targetId: row.dataset.id, before: before, group: sourceGroup };
    }
    if (ds.drop) {
      ds.lastDrop = ds.drop;
      ds.lastDropEl = document.querySelector(".drop-target-card");
    }
  }

  function reorderedIds(kind, selector, fromId, targetId, before) {
    const ids = groupMembers(selector).map(function (el) { return el.dataset.id; });
    const without = ids.filter(function (id) { return id !== fromId; });
    let idx = without.indexOf(targetId);
    if (idx < 0) return null;
    if (!before) idx += 1;
    without.splice(idx, 0, fromId);
    return without;
  }

  function neighbourAfterDrop(group, targetId, before, movingId) {
    if (before) return targetId;
    const rows = groupMembers('[data-project-row][data-project-group="' + group + '"]').filter(function (el) { return el.dataset.id !== movingId; });
    const idx = rows.findIndex(function (el) { return el.dataset.id === targetId; });
    return idx >= 0 && idx + 1 < rows.length ? rows[idx + 1].dataset.id : null;
  }

  function finishDrag(commit) {
    const ds = dragState;
    dragState = null;
    if (autoScrollTimer) { clearInterval(autoScrollTimer); autoScrollTimer = null; }
    autoScrollDir = 0;
    const drop = ds && ds.drop;
    clearDropMarks();
    if (dragGhost) { dragGhost.remove(); dragGhost = null; }
    document.body.classList.remove("is-dragging");
    if (!ds) return;
    if (ds.item) ds.item.classList.remove("drag-source");
    if (!ds.active) return;
    suppressNextClick = true;
    setTimeout(function () { suppressNextClick = false; }, 350);
    if (!commit || !drop) return;

    if (ds.kind === "value") {
      const ids = reorderedIds("value", '[data-drag-item="value"]', ds.id, drop.targetId, drop.before);
      if (!ids) return;
      Data.reorderValues(state, ids);
      save();
      render();
      return;
    }
    if (ds.kind === "commitment") {
      const ids = reorderedIds("commitment", '[data-drag-item="commitment"]', ds.id, drop.targetId, drop.before);
      if (!ids) return;
      Data.reorderCommitments(state, ids);
      save();
      render();
      return;
    }

    // Projects
    if (drop.type === "reorder") {
      const beforeId = neighbourAfterDrop(drop.group, drop.targetId, drop.before, ds.id);
      Data.moveIntention(state, ds.id, { beforeId: beforeId });
      save();
      render();
    } else if (drop.type === "commitment") {
      const backup = JSON.stringify(state);
      const target = getCommitment(drop.commitmentId);
      Data.moveIntention(state, ds.id, { commitmentId: drop.commitmentId, beforeId: drop.beforeId });
      save();
      render();
      showToast('Moved to "' + (target ? target.text : "Commitment") + '".', function () {
        state = Data.normaliseState(JSON.parse(backup));
        save();
        render();
      });
    } else if (drop.type === "season") {
      const backup = JSON.stringify(state);
      const opts = { beforeId: drop.beforeId, year: drop.year };
      if (drop.seasonId === "year") opts.horizon = "year";
      else opts.seasonId = drop.seasonId;
      Data.moveIntention(state, ds.id, opts);
      save();
      render();
      const label = drop.seasonId === "year" ? "Whole year" : Data.getSeasonById(drop.seasonId).label;
      showToast("Moved to " + label + ".", function () {
        state = Data.normaliseState(JSON.parse(backup));
        save();
        render();
      });
    }
  }

  document.addEventListener("pointerdown", function (ev) {
    const handle = ev.target.closest(".drag-handle");
    if (!handle || dragState) return;
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    const item = handle.closest("[data-drag-item]");
    if (!item) return;
    dragState = {
      pointerId: ev.pointerId,
      kind: handle.dataset.dragKind,
      id: handle.dataset.dragId,
      item: item,
      startX: ev.clientX,
      startY: ev.clientY,
      lastX: ev.clientX,
      lastY: ev.clientY,
      active: false,
      drop: null
    };
    try { handle.setPointerCapture(ev.pointerId); } catch (e) { /* optional */ }
    ev.preventDefault();
  });

  document.addEventListener("pointermove", function (ev) {
    const ds = dragState;
    if (!ds || ev.pointerId !== ds.pointerId) return;
    ds.lastX = ev.clientX;
    ds.lastY = ev.clientY;
    if (!ds.active) {
      if (Math.hypot(ev.clientX - ds.startX, ev.clientY - ds.startY) < 6) return;
      startDragVisual(ds);
    }
    ev.preventDefault();
    moveGhost(ev.clientX, ev.clientY);
    const vh = window.innerHeight;
    autoScrollDir = ev.clientY < 90 ? -1 : (ev.clientY > vh - 110 ? 1 : 0);
    updateDropTarget(ev.clientX, ev.clientY);
  }, { passive: false });

  document.addEventListener("pointerup", function (ev) {
    if (!dragState || ev.pointerId !== dragState.pointerId) return;
    finishDrag(true);
  });

  document.addEventListener("pointercancel", function (ev) {
    if (!dragState || ev.pointerId !== dragState.pointerId) return;
    finishDrag(false);
  });

  // Keep sheets inside the visible area when the iOS keyboard opens or Safari shifts the viewport.
  function syncVisualViewport() {
    const vv = window.visualViewport;
    const root = document.documentElement;
    if (!vv) return;
    root.style.setProperty("--vvh", Math.round(vv.height) + "px");
    root.style.setProperty("--vvtop", Math.round(vv.offsetTop) + "px");
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", syncVisualViewport);
    window.visualViewport.addEventListener("scroll", syncVisualViewport);
    syncVisualViewport();
  }

  // Initial render: cold open lands directly on Now with bottom nav visible (zero welcome gate!)
  render();

})(window);
