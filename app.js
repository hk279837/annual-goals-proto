(function (global) {
  "use strict";

  var D = global.LedgerData;
  var W = global.LedgerWheel;
  var WP = global.LedgerWallpaper;

  var state = D.loadState();
  var activeTab = "now";
  var mapSub = "2027";
  var mapView = "cards"; // "cards" | "timeline"
  var lookbackSub = "years"; // "years" | "echoes"
  var selectedPillarId = (state.pillars[0] && state.pillars[0].id) || "body";
  var wheelCompare = false;
  var wheelSnapIdx = Math.max(0, state.wheelSnapshots.length - 1);
  var quietTool = "sunday";
  var activeSheet = null;
  var toastTimer = null;
  var undoSnapshot = null;

  var mainEl = document.getElementById("main-scroll");
  var navEl = document.getElementById("bottom-nav");
  var brandSubEl = document.getElementById("brand-sub");
  var quietBtn = document.getElementById("quiet-btn");
  var sheetRoot = document.getElementById("sheet-root");
  var toastRoot = document.getElementById("toast-root");

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function cloneState(s) {
    return JSON.parse(JSON.stringify(s));
  }

  function commit(msg, prevSnapshot, durationMs) {
    state = D.saveState(state);
    render();
    if (msg) showToast(msg, prevSnapshot, durationMs);
  }

  function showToast(msg, prevSnapshot, durationMs) {
    if (toastTimer) clearTimeout(toastTimer);
    undoSnapshot = prevSnapshot || null;
    toastRoot.innerHTML =
      '<div class="toast" role="status">' +
        '<span>' + esc(msg) + '</span>' +
        (undoSnapshot ? '<button type="button" class="toast-undo" id="toast-undo-btn">Undo</button>' : '') +
      '</div>';
    var btn = document.getElementById("toast-undo-btn");
    if (btn) {
      btn.addEventListener("click", function () {
        if (!undoSnapshot) return;
        state = D.saveState(undoSnapshot);
        undoSnapshot = null;
        toastRoot.innerHTML = "";
        render();
      });
    }
    toastTimer = setTimeout(function () {
      toastRoot.innerHTML = "";
      undoSnapshot = null;
    }, durationMs || 5500);
  }

  function syncViewport() {
    var vv = global.visualViewport;
    if (!vv) return;
    document.documentElement.style.setProperty("--vvh", Math.round(vv.height) + "px");
    document.documentElement.style.setProperty("--vvtop", Math.round(vv.offsetTop) + "px");
  }
  if (global.visualViewport) {
    global.visualViewport.addEventListener("resize", syncViewport);
    global.visualViewport.addEventListener("scroll", syncViewport);
    syncViewport();
  }

  function gripSvg() {
    return '<svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true">' +
      '<circle cx="4" cy="3.5" r="1.4" fill="currentColor"/>' +
      '<circle cx="10" cy="3.5" r="1.4" fill="currentColor"/>' +
      '<circle cx="4" cy="9" r="1.4" fill="currentColor"/>' +
      '<circle cx="10" cy="9" r="1.4" fill="currentColor"/>' +
      '<circle cx="4" cy="14.5" r="1.4" fill="currentColor"/>' +
      '<circle cx="10" cy="14.5" r="1.4" fill="currentColor"/>' +
    '</svg>';
  }

  function seasonRangeLabel(start, end) {
    var a = D.seasonShort(start);
    var b = D.seasonShort(end);
    return a === b ? a : (a + "-" + b);
  }

  function renderYearBar() {
    var html = '<div class="year-bar" role="group" aria-label="Year position">';
    for (var i = 0; i < D.SEASONS.length; i++) {
      var s = D.SEASONS[i];
      var active = state.activeSeason === s.id;
      html += '<button type="button" class="season-slot' + (active ? ' active' : '') + '" data-season-pick="' + s.id + '">' +
        '<span>' + esc(s.short) + '</span>' +
        '<span class="' + (active ? 'season-dot-now' : 'season-dot-idle') + '"></span>' +
      '</button>';
    }
    html += '</div>';
    return html;
  }

  // ==================== TAB 1: NOW (Pillar Lanes) ====================
  function renderNow() {
    var html = '<div class="stack">';
    html += renderYearBar();

    for (var i = 0; i < state.pillars.length; i++) {
      var p = state.pillars[i];
      var projs = D.getProjectsForPillar(state, p.id, true);
      html += '<section class="lane-card" data-drop-pillar="' + esc(p.id) + '" data-drop-kind="project">';
      html += '<div class="lane-head">' +
        '<div class="lane-title">' +
          '<span class="pill-dot" style="background:' + esc(p.colour) + '"></span>' +
          '<span>' + esc(p.name) + '</span>' +
        '</div>' +
        '<button type="button" class="btn btn-xs btn-subtle" data-add-project-pillar="' + esc(p.id) + '">+ Add</button>' +
      '</div>';

      if (!projs.length) {
        html += '<div class="soft" style="padding:4px 2px;">No active projects in this lane.</div>';
      } else {
        html += '<div class="stack-sm">';
        for (var j = 0; j < projs.length; j++) {
          var pr = projs[j];
          html += '<div class="project-tile" style="border-left-color:' + esc(p.colour) + ';" data-drag-item="project" data-item-id="' + esc(pr.id) + '" data-pillar-id="' + esc(p.id) + '">' +
            '<button type="button" class="drag-handle" aria-label="Drag ' + esc(pr.title) + '" data-drag-handle="project" data-item-id="' + esc(pr.id) + '" data-pillar-id="' + esc(p.id) + '">' + gripSvg() + '</button>' +
            '<div class="tile-title" data-open-project="' + esc(pr.id) + '">' + esc(pr.title) + '</div>' +
            '<span class="tile-tag" data-open-project="' + esc(pr.id) + '">' + esc(seasonRangeLabel(pr.startSeason, pr.endSeason)) + '</span>' +
          '</div>';
        }
        html += '</div>';
      }
      html += '</section>';
    }

    var unlinked = D.getUnlinked2027Goals(state);
    if (unlinked.length) {
      var first = unlinked[0];
      var label = unlinked.length === 1
        ? ('1 goal has no project yet: ' + first.title)
        : (unlinked.length + ' goals have no project yet, including ' + first.title);
      html += '<button type="button" class="orphan-bar" data-link-goal="' + esc(first.id) + '">' +
        '<span style="font-size:13px;font-weight:500;">' + esc(label) + '</span>' +
        '<span class="orphan-tag">Link</span>' +
      '</button>';
    }

    html += '</div>';
    return html;
  }

  // ==================== TAB 2: MAP ====================
  function renderMap() {
    var html = '<div class="stack">';

    html += '<div class="map-controls">';
    html += '<div class="seg-group" role="tablist" aria-label="Time horizon">' +
      '<button type="button" class="seg-btn' + (mapSub === '2027' ? ' active' : '') + '" data-map-sub="2027">2027</button>' +
      '<button type="button" class="seg-btn' + (mapSub === '5y' ? ' active' : '') + '" data-map-sub="5y">5 Years</button>' +
      '<button type="button" class="seg-btn' + (mapSub === '10y' ? ' active' : '') + '" data-map-sub="10y">10 Years</button>' +
      '<button type="button" class="seg-btn' + (mapSub === 'lookback' ? ' active' : '') + '" data-map-sub="lookback">Lookback</button>' +
    '</div>';

    if (mapSub !== "lookback") {
      html += '<div class="view-bar">' +
        '<div class="view-toggle" role="group" aria-label="View mode">' +
          '<button type="button" class="' + (mapView === 'cards' ? 'active' : '') + '" data-map-view="cards">Cards</button>' +
          '<button type="button" class="' + (mapView === 'timeline' ? 'active' : '') + '" data-map-view="timeline">Timeline</button>' +
        '</div>' +
        '<button type="button" class="btn btn-xs btn-subtle" data-add-goal="' + esc(mapSub) + '">+ Add</button>' +
      '</div>';
    }
    html += '</div>';

    if (mapSub === "2027") {
      html += mapView === "timeline" ? renderMap2027Timeline() : renderMap2027Cards();
    } else if (mapSub === "5y") {
      html += mapView === "timeline" ? renderMap5yTimeline() : renderMap5yCards();
    } else if (mapSub === "10y") {
      html += mapView === "timeline" ? renderMap10yTimeline() : renderMap10yCards();
    } else {
      html += renderLookback();
    }

    html += '</div>';
    return html;
  }

  function renderMap2027Cards() {
    var html = '<div class="stack">';
    for (var i = 0; i < state.pillars.length; i++) {
      var p = state.pillars[i];
      var vals = D.getValuesForPillar(state, p.id);
      var goals = D.getGoalsByHorizon(state, "2027", p.id);
      html += '<section class="lane-card" data-drop-pillar="' + esc(p.id) + '" data-drop-kind="goal-2027">';
      html += '<div class="lane-head">' +
        '<div class="lane-title">' +
          '<span class="pill-dot" style="background:' + esc(p.colour) + '"></span>' +
          '<span>' + esc(p.name) + '</span>' +
        '</div>' +
        '<button type="button" class="btn btn-xs btn-subtle" data-add-goal-pillar="' + esc(p.id) + '">+ Goal</button>' +
      '</div>';

      for (var v = 0; v < vals.length; v++) {
        html += '<button type="button" class="value-strip" data-edit-value="' + esc(vals[v].id) + '">' +
          '<span>' + esc(vals[v].statement) + '</span>' +
        '</button>';
      }

      if (!goals.length) {
        html += '<div class="soft" style="padding:2px;">No 2027 goals here yet.</div>';
      } else {
        html += '<div class="stack-sm">';
        for (var g = 0; g < goals.length; g++) {
          var goal = goals[g];
          var linked = D.getProjectsForGoal(state, goal.id);
          var isUnlinked = linked.length === 0;
          html += '<div class="goal-card' + (isUnlinked ? ' is-unlinked' : '') + '" data-drag-item="goal-2027" data-item-id="' + esc(goal.id) + '" data-pillar-id="' + esc(p.id) + '">' +
            '<button type="button" class="drag-handle" aria-label="Drag ' + esc(goal.title) + '" data-drag-handle="goal-2027" data-item-id="' + esc(goal.id) + '" data-pillar-id="' + esc(p.id) + '">' + gripSvg() + '</button>' +
            '<div class="goal-body">' +
              '<div class="goal-title" data-edit-goal="' + esc(goal.id) + '">' + esc(goal.title) + '</div>' +
              '<div class="row-wrap">';
          if (isUnlinked) {
            html += '<button type="button" class="btn btn-xs btn-amber" data-link-goal="' + esc(goal.id) + '">Link project</button>';
          } else {
            for (var k = 0; k < linked.length; k++) {
              var pr = linked[k];
              html += '<button type="button" class="proj-chip' + (pr.status === 'Paused' ? ' is-paused' : '') + '" data-open-project="' + esc(pr.id) + '">' +
                '<span class="pill-dot" style="background:' + esc(p.colour) + ';width:7px;height:7px;"></span>' +
                '<span>' + esc(pr.title) + '</span>' +
              '</button>';
            }
          }
          html += '</div></div></div>';
        }
        html += '</div>';
      }
      html += '</section>';
    }
    html += '</div>';
    return html;
  }

  function renderMap2027Timeline() {
    var cols = D.SEASONS;
    var tpl = 'grid-template-columns:repeat(6,minmax(0,1fr));';
    var html = '<div class="stack">';
    html += '<div class="timeline-wrap"><div class="timeline-frame"><div class="timeline-inner">';
    html += '<div class="tl-header" style="' + tpl + '">';
    for (var c = 0; c < cols.length; c++) {
      var isNow = cols[c].id === state.activeSeason;
      html += '<div class="tl-col-head' + (isNow ? ' is-now' : '') + '">' + esc(cols[c].short) + '</div>';
    }
    html += '</div>';

    for (var i = 0; i < state.pillars.length; i++) {
      var p = state.pillars[i];
      var projs = D.getProjectsForPillar(state, p.id, false);
      html += '<div class="tl-group">';
      html += '<div class="tl-group-head">' +
        '<span class="pill-dot" style="background:' + esc(p.colour) + '"></span>' +
        '<span>' + esc(p.name) + '</span>' +
      '</div>';

      if (!projs.length) {
        html += '<div class="soft" style="padding:2px 0 4px;">No projects scheduled.</div>';
      } else {
        for (var j = 0; j < projs.length; j++) {
          var pr = projs[j];
          var startCol = D.seasonIndex(pr.startSeason) + 1;
          var endCol = Math.max(startCol, D.seasonIndex(pr.endSeason) + 1);
          html += '<div class="tl-row">';
          html += '<div class="tl-row-label" data-open-project="' + esc(pr.id) + '">' +
            '<span>' + esc(pr.title) + '</span>' +
            '<span class="tl-row-meta">' + esc(seasonRangeLabel(pr.startSeason, pr.endSeason)) + (pr.status === 'Paused' ? ' · Paused' : '') + '</span>' +
          '</div>';
          html += '<div class="tl-track" style="min-height:18px;' + tpl + '">';
          html += '<div class="tl-grid-bg" style="' + tpl + '">';
          for (var g = 0; g < cols.length; g++) {
            html += '<div class="tl-grid-cell' + (cols[g].id === state.activeSeason ? ' is-now' : '') + '"></div>';
          }
          html += '</div>';
          html += '<button type="button" class="tl-bar tl-bar-thin' + (pr.status === 'Paused' ? ' is-paused' : '') + '" ' +
            'aria-label="' + esc(pr.title) + '" ' +
            'style="grid-column:' + startCol + '/' + (endCol + 1) + ';background:' + esc(p.colour) + ';border-color:' + esc(p.colour) + ';" ' +
            'data-open-project="' + esc(pr.id) + '"></button>';
          html += '</div></div>';
        }
      }
      html += '</div>';
    }
    html += '</div></div></div>';

    var unlinked = D.getUnlinked2027Goals(state);
    if (unlinked.length) {
      var first = unlinked[0];
      var lbl = unlinked.length === 1
        ? ('Unlinked goal: ' + first.title)
        : (unlinked.length + ' unlinked goals, including ' + first.title);
      html += '<button type="button" class="orphan-bar" data-link-goal="' + esc(first.id) + '">' +
        '<span style="font-size:13px;font-weight:500;">' + esc(lbl) + '</span>' +
        '<span class="orphan-tag">Link project</span>' +
      '</button>';
    }
    html += '</div>';
    return html;
  }

  function renderMap5yCards() {
    var html = '<div class="stack">';
    for (var i = 0; i < state.pillars.length; i++) {
      var p = state.pillars[i];
      var goals = D.getGoalsByHorizon(state, "5y", p.id);
      html += '<section class="lane-card">';
      html += '<div class="lane-head">' +
        '<div class="lane-title">' +
          '<span class="pill-dot" style="background:' + esc(p.colour) + '"></span>' +
          '<span>' + esc(p.name) + '</span>' +
        '</div>' +
        '<button type="button" class="btn btn-xs btn-subtle" data-add-5y-pillar="' + esc(p.id) + '">+ Goal</button>' +
      '</div>';

      if (!goals.length) {
        html += '<div class="soft">No 5-year goals here yet.</div>';
      } else {
        html += '<div class="stack-sm">';
        for (var j = 0; j < goals.length; j++) {
          var gl = goals[j];
          html += '<button type="button" class="project-tile" style="border-left-color:' + esc(p.colour) + ';padding-left:10px;text-align:left;" data-edit-goal="' + esc(gl.id) + '">' +
            '<span class="tile-title">' + esc(gl.title) + '</span>' +
            '<span class="year-badge" style="background:' + esc(p.tint) + ';color:' + esc(p.colour) + ';">' + esc(gl.year || 2029) + '</span>' +
          '</button>';
        }
        html += '</div>';
      }
      html += '</section>';
    }
    html += '</div>';
    return html;
  }

  function renderMap5yTimeline() {
    var years = [2027, 2028, 2029, 2030, 2031];
    var tpl = 'grid-template-columns:repeat(5,minmax(0,1fr));';
    var html = '<div class="timeline-wrap"><div class="timeline-frame"><div class="timeline-inner">';
    html += '<div class="tl-header" style="' + tpl + '">';
    for (var y = 0; y < years.length; y++) {
      html += '<div class="tl-col-head' + (years[y] === 2027 ? ' is-now' : '') + '">' + years[y] + '</div>';
    }
    html += '</div>';

    for (var i = 0; i < state.pillars.length; i++) {
      var p = state.pillars[i];
      var goals = D.getGoalsByHorizon(state, "5y", p.id);
      html += '<div class="tl-group">';
      html += '<div class="tl-group-head">' +
        '<span class="pill-dot" style="background:' + esc(p.colour) + '"></span>' +
        '<span>' + esc(p.name) + '</span>' +
      '</div>';

      if (!goals.length) {
        html += '<div class="soft" style="padding:2px 0 4px;">No 5-year goals plotted.</div>';
      } else {
        for (var j = 0; j < goals.length; j++) {
          var gl = goals[j];
          var ty = Math.min(2031, Math.max(2027, Number(gl.year) || 2029));
          var col = ty - 2026;
          html += '<div class="tl-row">';
          html += '<div class="tl-row-label" data-edit-goal="' + esc(gl.id) + '">' +
            '<span>' + esc(gl.title) + '</span>' +
          '</div>';
          html += '<div class="tl-track" style="min-height:26px;' + tpl + '">';
          html += '<div class="tl-grid-bg" style="' + tpl + '">';
          for (var g = 0; g < years.length; g++) {
            html += '<div class="tl-grid-cell' + (years[g] === 2027 ? ' is-now' : '') + '"></div>';
          }
          html += '</div>';
          html += '<button type="button" class="tl-milestone" ' +
            'style="grid-column:' + col + '/' + (col + 1) + ';background:' + esc(p.tint) + ';color:' + esc(p.colour) + ';border-color:' + esc(p.colour) + ';" ' +
            'data-edit-goal="' + esc(gl.id) + '">' + esc(ty) + '</button>';
          html += '</div></div>';
        }
      }
      html += '</div>';
    }
    html += '</div></div></div>';
    return html;
  }

  function renderMap10yCards() {
    var goals = D.getGoalsByHorizon(state, "10y");
    var html = '<div class="lane-card" data-drop-pillar="all" data-drop-kind="goal-10y">';
    if (!goals.length) {
      html += '<div class="soft">No 10-year commitments yet.</div>';
    } else {
      html += '<div class="stack-sm">';
      for (var i = 0; i < goals.length; i++) {
        var gl = goals[i];
        var p = D.findPillar(state, gl.pillarId) || state.pillars[0];
        var colour = p ? p.colour : "#4E6E58";
        var tint = p ? p.tint : "#ECF2EE";
        html += '<div class="project-tile" style="border-left-color:' + esc(colour) + ';" data-drag-item="goal-10y" data-item-id="' + esc(gl.id) + '" data-pillar-id="all">' +
          '<button type="button" class="drag-handle" aria-label="Reorder ' + esc(gl.title) + '" data-drag-handle="goal-10y" data-item-id="' + esc(gl.id) + '" data-pillar-id="all">' + gripSvg() + '</button>' +
          '<span class="year-badge" style="background:' + esc(tint) + ';color:' + esc(colour) + ';" data-edit-goal="' + esc(gl.id) + '">' + esc(gl.year || 2031) + '</span>' +
          '<div class="tile-title" data-edit-goal="' + esc(gl.id) + '">' + esc(gl.title) + '</div>' +
        '</div>';
      }
      html += '</div>';
    }
    html += '</div>';
    return html;
  }

  function renderMap10yTimeline() {
    var years = [];
    for (var yr = 2026; yr <= 2036; yr++) years.push(yr);
    var tpl = 'grid-template-columns:repeat(11,minmax(0,1fr));';
    var goals = D.getGoalsByHorizon(state, "10y");
    var html = '<div class="timeline-wrap has-scroll"><div class="timeline-frame"><div class="timeline-inner decade-wide">';
    html += '<div class="tl-header" style="' + tpl + '">';
    for (var c = 0; c < years.length; c++) {
      html += '<div class="tl-col-head' + (years[c] === 2027 ? ' is-now' : '') + '">' + years[c] + '</div>';
    }
    html += '</div>';

    if (!goals.length) {
      html += '<div class="soft" style="padding:6px 0;">No 10-year commitments plotted.</div>';
    } else {
      for (var i = 0; i < goals.length; i++) {
        var gl = goals[i];
        var p = D.findPillar(state, gl.pillarId) || state.pillars[0];
        var colour = p ? p.colour : "#4E6E58";
        var tint = p ? p.tint : "#ECF2EE";
        var ty = Math.min(2036, Math.max(2026, Number(gl.year) || 2031));
        var col = ty - 2025;
        html += '<div class="tl-row">';
        html += '<div class="tl-row-label" data-edit-goal="' + esc(gl.id) + '">' +
          '<span><span class="pill-dot" style="display:inline-block;margin-right:6px;background:' + esc(colour) + ';"></span>' + esc(gl.title) + '</span>' +
        '</div>';
        html += '<div class="tl-track" style="min-height:26px;' + tpl + '">';
        html += '<div class="tl-grid-bg" style="' + tpl + '">';
        for (var g = 0; g < years.length; g++) {
          html += '<div class="tl-grid-cell' + (years[g] === 2027 ? ' is-now' : '') + '"></div>';
        }
        html += '</div>';
        html += '<button type="button" class="tl-milestone" ' +
          'style="grid-column:' + col + '/' + (col + 1) + ';background:' + esc(tint) + ';color:' + esc(colour) + ';border-color:' + esc(colour) + ';" ' +
          'data-edit-goal="' + esc(gl.id) + '">' + esc(ty) + '</button>';
        html += '</div></div>';
      }
    }
    html += '</div></div></div>';
    html += '<div class="tl-scroll-hint">Scroll sideways across 2026 to 2036</div>';
    return html;
  }

  function renderLookback() {
    var html = '<div class="stack">';
    html += '<div class="view-bar">' +
      '<div class="view-toggle" role="group" aria-label="Lookback section">' +
        '<button type="button" class="' + (lookbackSub === 'years' ? 'active' : '') + '" data-lookback-sub="years">Past years</button>' +
        '<button type="button" class="' + (lookbackSub === 'echoes' ? 'active' : '') + '" data-lookback-sub="echoes">Echoes</button>' +
      '</div>' +
      (lookbackSub === 'years'
        ? '<button type="button" class="btn btn-xs btn-subtle" data-add-year="1">+ Add</button>'
        : '<button type="button" class="btn btn-xs btn-subtle" data-add-echo="1">+ Add</button>') +
    '</div>';

    if (lookbackSub === "years") {
      var yrs = Object.keys(state.pastYears)
        .filter(function (yr) {
          var rec = state.pastYears[yr];
          if (String(yr) === String(D.CURRENT_YEAR)) {
            return !!(rec && (rec.summary || rec.wins || rec.moments || rec.worked || rec.didNotWork));
          }
          return true;
        })
        .sort(function (a, b) { return Number(b) - Number(a); });
      html += '<div class="stack-sm">';
      for (var i = 0; i < yrs.length; i++) {
        var yr = yrs[i];
        var rec = state.pastYears[yr];
        html += '<button type="button" class="card" style="text-align:left;cursor:pointer;" data-edit-year="' + esc(yr) + '">' +
          '<div class="serif-h3">' + esc(yr) + '</div>' +
          '<div class="muted" style="margin-top:4px;">' + esc(rec.summary || "Tap to write this year.") + '</div>' +
        '</button>';
      }
      html += '</div>';
    } else {
      if (!state.echoes.length) {
        html += '<div class="card soft">No echoes yet.</div>';
      } else {
        html += '<div class="stack-sm">';
        for (var j = 0; j < state.echoes.length; j++) {
          var ec = state.echoes[j];
          html += '<button type="button" class="card" style="text-align:left;cursor:pointer;" data-edit-echo="' + esc(ec.id) + '">' +
            '<div class="row-between">' +
              '<span style="font-weight:600;">' + esc(ec.title) + '</span>' +
              '<span class="tile-tag">' + esc(ec.cadence || "seasonal") + '</span>' +
            '</div>' +
            (ec.note ? '<div class="muted" style="margin-top:4px;">' + esc(ec.note) + '</div>' : '') +
          '</button>';
        }
        html += '</div>';
      }
    }
    html += '</div>';
    return html;
  }

  // ==================== TAB 3: WHEEL ====================
  function renderWheel() {
    if (!D.findPillar(state, selectedPillarId) && state.pillars.length) {
      selectedPillarId = state.pillars[0].id;
    }
    var snaps = state.wheelSnapshots;
    if (wheelSnapIdx >= snaps.length) wheelSnapIdx = Math.max(0, snaps.length - 1);
    var curSnap = snaps[wheelSnapIdx] || { date: "Now", scores: {} };
    var prevSnap = (wheelCompare && wheelSnapIdx > 0) ? snaps[wheelSnapIdx - 1] : null;
    var p = D.findPillar(state, selectedPillarId) || state.pillars[0];
    var score = p ? (curSnap.scores[p.id] || 6) : 6;

    var html = '<div class="stack">';
    html += '<div class="row-between">' +
      '<div class="row-wrap">' +
        '<button type="button" class="pill' + (wheelCompare ? ' active' : '') + '" id="wheel-compare-btn" ' + (wheelSnapIdx === 0 ? 'disabled' : '') + '>Compare</button>' +
        '<button type="button" class="btn btn-xs btn-subtle" id="wheel-new-snap">+ Snapshot</button>' +
      '</div>' +
      '<button type="button" class="btn btn-xs btn-subtle" data-add-pillar="1">+ Pillar</button>' +
    '</div>';

    if (snaps.length > 1) {
      html += '<div class="row-wrap">';
      for (var s = 0; s < snaps.length; s++) {
        html += '<button type="button" class="pill' + (s === wheelSnapIdx ? ' active' : '') + '" data-snap-idx="' + s + '">' + esc(snaps[s].date) + '</button>';
      }
      html += '</div>';
    }

    html += '<div class="card wheel-stage">' +
      '<div class="wheel-svg-wrap" id="wheel-svg-wrap">' +
        W.renderWheelSvg({
          pillars: state.pillars,
          values: curSnap.scores,
          compareValues: prevSnap ? prevSnap.scores : null,
          selectedId: p ? p.id : null
        }) +
      '</div>' +
    '</div>';

    if (p) {
      html += '<div class="card stack-sm">';
      html += '<div class="row-between">' +
        '<div class="lane-title">' +
          '<span class="pill-dot" style="background:' + esc(p.colour) + '"></span>' +
          '<span>' + esc(p.name) + ' · ' + score + '/10</span>' +
        '</div>' +
        '<div class="row">' +
          '<button type="button" class="btn btn-xs btn-subtle" data-rate-delta="-1" aria-label="Decrease score">-</button>' +
          '<button type="button" class="btn btn-xs btn-subtle" data-rate-delta="1" aria-label="Increase score">+</button>' +
          '<button type="button" class="btn btn-xs btn-subtle" data-edit-pillar="' + esc(p.id) + '">Edit</button>' +
        '</div>' +
      '</div>';

      html += '<div class="rating-grid">';
      for (var r = 1; r <= 10; r++) {
        var act = r === score;
        html += '<button type="button" class="rating-cell' + (act ? ' active' : '') + '" ' +
          (act ? 'style="background:' + esc(p.colour) + ';border-color:' + esc(p.colour) + ';" ' : '') +
          'data-rate-set="' + r + '">' + r + '</button>';
      }
      html += '</div>';

      var vals = D.getValuesForPillar(state, p.id);
      var goals27 = D.getGoalsByHorizon(state, "2027", p.id);
      var projs = D.getProjectsForPillar(state, p.id, true);

      html += '<div class="divider"></div>';
      html += '<div class="stack-xs">';
      if (vals.length) {
        html += '<div class="eyebrow">Values</div>';
        for (var v = 0; v < vals.length; v++) {
          html += '<button type="button" class="link-row" data-edit-value="' + esc(vals[v].id) + '"><span>' + esc(vals[v].statement) + '</span></button>';
        }
      }
      if (goals27.length) {
        html += '<div class="eyebrow" style="margin-top:4px;">2027 Goals</div>';
        for (var g = 0; g < goals27.length; g++) {
          html += '<button type="button" class="link-row" data-edit-goal="' + esc(goals27[g].id) + '"><span>' + esc(goals27[g].title) + '</span></button>';
        }
      }
      if (projs.length) {
        html += '<div class="eyebrow" style="margin-top:4px;">Active projects</div>';
        for (var k = 0; k < projs.length; k++) {
          html += '<button type="button" class="link-row" data-open-project="' + esc(projs[k].id) + '"><span>' + esc(projs[k].title) + '</span><span class="tile-tag">' + esc(seasonRangeLabel(projs[k].startSeason, projs[k].endSeason)) + '</span></button>';
        }
      }
      html += '</div></div>';
    }

    html += '</div>';
    return html;
  }

  // ==================== SHEETS ====================
  function openSheet(spec) {
    activeSheet = spec;
    renderSheet();
  }

  function closeSheet() {
    activeSheet = null;
    sheetRoot.className = "sheet-root";
    sheetRoot.innerHTML = "";
  }

  function lineageHtml(pillarId, goalId) {
    var p = D.findPillar(state, pillarId);
    var vals = p ? D.getValuesForPillar(state, p.id) : [];
    var gObj = goalId ? D.findGoal(state, goalId) : null;
    var parts = [];
    if (p) parts.push('<strong>' + esc(p.name) + '</strong>');
    if (vals[0]) parts.push(esc(vals[0].statement));
    parts.push(gObj ? ('<strong>' + esc(gObj.title) + '</strong>') : 'Standalone');
    return parts.join(' &rsaquo; ');
  }

  function renderSheet() {
    if (!activeSheet) {
      closeSheet();
      return;
    }
    var title = "";
    var body = "";
    var footer = "";

    if (activeSheet.kind === "project") {
      var existing = activeSheet.id ? D.findProject(state, activeSheet.id) : null;
      var pid = existing ? existing.pillarId : (activeSheet.pillarId || (state.pillars[0] && state.pillars[0].id));
      var gid = existing ? existing.goalId : (activeSheet.goalId || null);
      var pGoals = state.goals.filter(function (g) { return g.pillarId === pid && g.horizon === "2027"; });
      var startS = existing ? existing.startSeason : state.activeSeason;
      var endS = existing ? existing.endSeason : state.activeSeason;
      var status = existing ? existing.status : "Active";

      title = existing ? "Project" : "New project";
      body = '<form id="sheet-form" class="stack-sm">' +
        '<div class="lineage-breadcrumb" id="lineage-preview">' + lineageHtml(pid, gid) + '</div>' +
        '<div><label class="field-label" for="f-title">Title</label><input id="f-title" name="title" class="input" required value="' + esc(existing ? existing.title : "") + '" placeholder="What are you working on?"></div>' +
        '<div class="form-row">' +
          '<div><label class="field-label" for="f-pillar">Pillar</label><select id="f-pillar" name="pillarId" class="select">' +
            state.pillars.map(function (pl) {
              return '<option value="' + esc(pl.id) + '"' + (pl.id === pid ? ' selected' : '') + '>' + esc(pl.name) + '</option>';
            }).join("") +
          '</select></div>' +
          '<div><label class="field-label" for="f-status">Status</label><select id="f-status" name="status" class="select">' +
            '<option value="Active"' + (status === 'Active' ? ' selected' : '') + '>Active</option>' +
            '<option value="Paused"' + (status === 'Paused' ? ' selected' : '') + '>Paused</option>' +
            '<option value="Done"' + (status === 'Done' ? ' selected' : '') + '>Done</option>' +
          '</select></div>' +
        '</div>' +
        '<div><label class="field-label" for="f-goal">2027 Goal</label><select id="f-goal" name="goalId" class="select">' +
          '<option value="">None (standalone)</option>' +
          pGoals.map(function (gl) {
            return '<option value="' + esc(gl.id) + '"' + (gl.id === gid ? ' selected' : '') + '>' + esc(gl.title) + '</option>';
          }).join("") +
        '</select></div>' +
        '<div class="form-row">' +
          '<div><label class="field-label" for="f-start">From</label><select id="f-start" name="startSeason" class="select">' +
            D.SEASONS.map(function (s) { return '<option value="' + s.id + '"' + (s.id === startS ? ' selected' : '') + '>' + esc(s.full) + '</option>'; }).join("") +
          '</select></div>' +
          '<div><label class="field-label" for="f-end">To</label><select id="f-end" name="endSeason" class="select">' +
            D.SEASONS.map(function (s) { return '<option value="' + s.id + '"' + (s.id === endS ? ' selected' : '') + '>' + esc(s.full) + '</option>'; }).join("") +
          '</select></div>' +
        '</div>' +
        '<div><label class="field-label" for="f-note">Note</label><textarea id="f-note" name="note" class="textarea" placeholder="Optional note">' + esc(existing ? existing.note : "") + '</textarea></div>' +
      '</form>';

      footer = '<div class="sheet-footer sheet-footer-pinned">' +
        (existing ? '<button type="button" class="btn btn-subtle" id="sheet-delete-btn">Delete</button>' : '<span></span>') +
        '<button type="submit" form="sheet-form" class="btn btn-primary">Save</button>' +
      '</div>';

    } else if (activeSheet.kind === "goal") {
      var gl = activeSheet.id ? D.findGoal(state, activeSheet.id) : null;
      var hz = gl ? gl.horizon : (activeSheet.horizon || "2027");
      var gpid = gl ? gl.pillarId : (activeSheet.pillarId || (state.pillars[0] && state.pillars[0].id));
      var ty = gl ? gl.year : (hz === "2027" ? 2027 : (hz === "5y" ? 2029 : 2031));
      title = gl ? "Edit goal" : (hz === "10y" ? "New commitment" : "New goal");
      body = '<form id="sheet-form" class="stack-sm">' +
        '<div><label class="field-label" for="f-title">Title</label><input id="f-title" name="title" class="input" required value="' + esc(gl ? gl.title : "") + '" placeholder="Write the goal clearly"></div>' +
        '<div class="form-row">' +
          '<div><label class="field-label" for="f-pillar">Pillar</label><select id="f-pillar" name="pillarId" class="select">' +
            state.pillars.map(function (pl) {
              return '<option value="' + esc(pl.id) + '"' + (pl.id === gpid ? ' selected' : '') + '>' + esc(pl.name) + '</option>';
            }).join("") +
          '</select></div>' +
          '<div><label class="field-label" for="f-horizon">Horizon</label><select id="f-horizon" name="horizon" class="select">' +
            '<option value="2027"' + (hz === '2027' ? ' selected' : '') + '>2027</option>' +
            '<option value="5y"' + (hz === '5y' ? ' selected' : '') + '>5 Years</option>' +
            '<option value="10y"' + (hz === '10y' ? ' selected' : '') + '>10 Years</option>' +
          '</select></div>' +
        '</div>' +
        '<div><label class="field-label" for="f-year">Target year</label><input id="f-year" name="year" type="number" min="2026" max="2045" class="input" value="' + esc(ty) + '"></div>' +
      '</form>';
      footer = '<div class="sheet-footer sheet-footer-pinned">' +
        (gl ? '<button type="button" class="btn btn-subtle" id="sheet-delete-btn">Delete</button>' : '<span></span>') +
        '<button type="submit" form="sheet-form" class="btn btn-primary">Save</button>' +
      '</div>';

    } else if (activeSheet.kind === "value") {
      var val = activeSheet.id ? D.findValue(state, activeSheet.id) : null;
      var vpid = val ? val.pillarId : (activeSheet.pillarId || (state.pillars[0] && state.pillars[0].id));
      title = val ? "Edit value" : "New value";
      body = '<form id="sheet-form" class="stack-sm">' +
        '<div><label class="field-label" for="f-pillar">Pillar</label><select id="f-pillar" name="pillarId" class="select">' +
          state.pillars.map(function (pl) {
            return '<option value="' + esc(pl.id) + '"' + (pl.id === vpid ? ' selected' : '') + '>' + esc(pl.name) + '</option>';
          }).join("") +
        '</select></div>' +
        '<div><label class="field-label" for="f-stmt">Value statement</label><textarea id="f-stmt" name="statement" class="textarea" required>' + esc(val ? val.statement : "") + '</textarea></div>' +
      '</form>';
      footer = '<div class="sheet-footer sheet-footer-pinned">' +
        (val ? '<button type="button" class="btn btn-subtle" id="sheet-delete-btn">Delete</button>' : '<span></span>') +
        '<button type="submit" form="sheet-form" class="btn btn-primary">Save</button>' +
      '</div>';

    } else if (activeSheet.kind === "pillar") {
      var pl = activeSheet.id ? D.findPillar(state, activeSheet.id) : null;
      var pCol = pl ? pl.colour : D.SWATCHES[0].colour;
      var pVals = pl ? D.getValuesForPillar(state, pl.id) : [];
      var targetP = pl && state.pillars.length > 1 ? state.pillars.find(function (x) { return x.id !== pl.id; }) : null;
      title = pl ? "Edit pillar" : "New pillar";
      body = '<form id="sheet-form" class="stack-sm">' +
        '<div><label class="field-label" for="f-name">Pillar name</label><input id="f-name" name="name" class="input" required value="' + esc(pl ? pl.name : "") + '" placeholder="e.g. Home"></div>' +
        '<div><span class="field-label">Colour</span><input type="hidden" name="colour" id="f-colour" value="' + esc(pCol) + '"><div class="swatch-row">' +
          D.SWATCHES.map(function (sw) {
            return '<button type="button" class="swatch-btn' + (sw.colour === pCol ? ' active' : '') + '" style="background:' + esc(sw.colour) + ';" data-swatch="' + esc(sw.colour) + '" aria-label="' + esc(sw.name) + '"></button>';
          }).join("") +
        '</div></div>' +
        '<div><label class="field-label" for="f-val">Core value</label><textarea id="f-val" name="valueStatement" class="textarea" placeholder="One short line for what matters here">' + esc(pVals[0] ? pVals[0].statement : "") + '</textarea></div>' +
        (targetP ? '<div class="soft">Deleting this pillar moves its items into ' + esc(targetP.name) + ' (with Undo).</div>' : '') +
      '</form>';
      footer = '<div class="sheet-footer sheet-footer-pinned">' +
        ((pl && state.pillars.length > 1) ? '<button type="button" class="btn btn-subtle" id="sheet-delete-btn">Delete</button>' : '<span></span>') +
        '<button type="submit" form="sheet-form" class="btn btn-primary">Save</button>' +
      '</div>';

    } else if (activeSheet.kind === "year") {
      var yrKey = activeSheet.year || "";
      var yrObj = yrKey && state.pastYears[yrKey] ? state.pastYears[yrKey] : { summary: "", wins: "", moments: "", worked: "", didNotWork: "" };
      title = yrKey ? ("Year " + yrKey) : "Add year";
      body = '<form id="sheet-form" class="stack-sm">' +
        '<div><label class="field-label" for="f-yr">Year</label><input id="f-yr" name="year" type="number" min="1990" max="2045" class="input" required value="' + esc(yrKey || "2023") + '"' + (yrKey ? ' readonly' : '') + '></div>' +
        '<div><label class="field-label" for="f-summary">One-line summary</label><input id="f-summary" name="summary" class="input" value="' + esc(yrObj.summary) + '" placeholder="The headline of this year"></div>' +
        '<div><label class="field-label" for="f-wins">Wins</label><textarea id="f-wins" name="wins" class="textarea">' + esc(yrObj.wins) + '</textarea></div>' +
        '<div><label class="field-label" for="f-moments">Moments</label><textarea id="f-moments" name="moments" class="textarea">' + esc(yrObj.moments) + '</textarea></div>' +
        '<div><label class="field-label" for="f-worked">What worked</label><textarea id="f-worked" name="worked" class="textarea">' + esc(yrObj.worked) + '</textarea></div>' +
        '<div><label class="field-label" for="f-dnw">What did not</label><textarea id="f-dnw" name="didNotWork" class="textarea">' + esc(yrObj.didNotWork) + '</textarea></div>' +
      '</form>';
      footer = '<div class="sheet-footer sheet-footer-pinned">' +
        (yrKey ? '<button type="button" class="btn btn-subtle" id="sheet-delete-btn">Delete</button>' : '<span></span>') +
        '<button type="submit" form="sheet-form" class="btn btn-primary">Save</button>' +
      '</div>';

    } else if (activeSheet.kind === "echo") {
      var ec = activeSheet.id ? D.findEcho(state, activeSheet.id) : null;
      title = ec ? "Edit echo" : "New echo";
      body = '<form id="sheet-form" class="stack-sm">' +
        '<div><label class="field-label" for="f-title">Title</label><input id="f-title" name="title" class="input" required value="' + esc(ec ? ec.title : "") + '" placeholder="e.g. Call Mum"></div>' +
        '<div><label class="field-label" for="f-cadence">Cadence</label><input id="f-cadence" name="cadence" class="input" value="' + esc(ec ? ec.cadence : "seasonal") + '" placeholder="weekly, monthly, seasonal"></div>' +
        '<div><label class="field-label" for="f-note">Note</label><textarea id="f-note" name="note" class="textarea">' + esc(ec ? ec.note : "") + '</textarea></div>' +
      '</form>';
      footer = '<div class="sheet-footer sheet-footer-pinned">' +
        (ec ? '<button type="button" class="btn btn-subtle" id="sheet-delete-btn">Delete</button>' : '<span></span>') +
        '<button type="submit" form="sheet-form" class="btn btn-primary">Save</button>' +
      '</div>';

    } else if (activeSheet.kind === "quiet") {
      title = "Quiet tools";
      body = renderQuietToolsBody();
      footer = "";
    }

    sheetRoot.className = "sheet-root open";
    sheetRoot.innerHTML =
      '<div class="sheet-panel" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
        '<div class="sheet-header">' +
          '<h2 class="serif-h3">' + esc(title) + '</h2>' +
          '<button type="button" class="btn btn-xs btn-subtle" id="sheet-close-btn">Close</button>' +
        '</div>' +
        '<div class="sheet-body">' + body + '</div>' +
        footer +
      '</div>';

    wireSheetEvents();
  }

  function renderQuietToolsBody() {
    var html = '<div class="stack">';
    html += '<div class="seg-group">' +
      '<button type="button" class="seg-btn' + (quietTool === 'sunday' ? ' active' : '') + '" data-qtool="sunday">Sunday</button>' +
      '<button type="button" class="seg-btn' + (quietTool === 'closing' ? ' active' : '') + '" data-qtool="closing">Year</button>' +
      '<button type="button" class="seg-btn' + (quietTool === 'backup' ? ' active' : '') + '" data-qtool="backup">Backup</button>' +
      '<button type="button" class="seg-btn' + (quietTool === 'lock' ? ' active' : '') + '" data-qtool="lock">Lock</button>' +
    '</div>';

    if (quietTool === "sunday") {
      html += '<div class="muted">A quick Sunday scan. Pause anything that is resting.</div>';
      html += '<div class="stack-xs">';
      for (var i = 0; i < state.projects.length; i++) {
        var pr = state.projects[i];
        var isAct = pr.status === "Active";
        html += '<button type="button" class="switch-row" role="switch" aria-checked="' + (isAct ? 'true' : 'false') + '" data-toggle-proj="' + esc(pr.id) + '">' +
          '<span class="switch-label" style="color:var(--ink);">' + esc(pr.title) + '</span>' +
          '<span class="switch-track"><span class="switch-thumb"></span></span>' +
        '</button>';
      }
      html += '</div>';
    } else if (quietTool === "closing") {
      var y27 = state.pastYears["2027"] || { summary: "", wins: "", moments: "", worked: "", didNotWork: "" };
      html += '<form id="closing-form" class="stack-sm">' +
        '<div class="muted">Saved locally inside Past years under 2027.</div>' +
        '<div><label class="field-label" for="c-summary">One-line summary</label><input id="c-summary" name="summary" class="input" value="' + esc(y27.summary) + '"></div>' +
        '<div><label class="field-label" for="c-wins">Wins</label><textarea id="c-wins" name="wins" class="textarea">' + esc(y27.wins) + '</textarea></div>' +
        '<div><label class="field-label" for="c-moments">Moments</label><textarea id="c-moments" name="moments" class="textarea">' + esc(y27.moments) + '</textarea></div>' +
        '<div><label class="field-label" for="c-worked">What worked</label><textarea id="c-worked" name="worked" class="textarea">' + esc(y27.worked) + '</textarea></div>' +
        '<div><label class="field-label" for="c-dnw">What did not</label><textarea id="c-dnw" name="didNotWork" class="textarea">' + esc(y27.didNotWork) + '</textarea></div>' +
        '<button type="submit" class="btn btn-primary">Save 2027 closing</button>' +
      '</form>';
    } else if (quietTool === "backup") {
      html += '<div class="muted">Everything lives on this device. Export a JSON copy whenever you want a backup.</div>' +
        '<div class="stack-sm">' +
          '<button type="button" class="btn btn-primary" id="btn-export-json">Export JSON backup</button>' +
          '<label class="btn" style="text-align:center;">Import JSON backup<input type="file" id="input-import-json" accept="application/json,.json" class="sr-only"></label>' +
          '<button type="button" class="btn btn-subtle" id="btn-reset-demo">Reset to demo data</button>' +
        '</div>';
    } else if (quietTool === "lock") {
      html += '<div class="muted">Generate a quiet Lock Screen image of your current Pillar lanes.</div>' +
        '<div class="wallpaper-preview-wrap"><canvas id="lock-canvas"></canvas></div>' +
        '<button type="button" class="btn btn-primary" id="btn-download-lock">Download Lock Screen PNG</button>';
    }
    html += '</div>';
    return html;
  }

  function wireSheetEvents() {
    var closeBtn = document.getElementById("sheet-close-btn");
    if (closeBtn) closeBtn.addEventListener("click", closeSheet);

    sheetRoot.onclick = function (ev) {
      if (ev.target === sheetRoot) closeSheet();
    };

    var form = document.getElementById("sheet-form");
    if (form && activeSheet.kind === "project") {
      var pSel = document.getElementById("f-pillar");
      var gSel = document.getElementById("f-goal");
      function refreshLineage() {
        var box = document.getElementById("lineage-preview");
        if (box) box.innerHTML = lineageHtml(pSel.value, gSel.value || null);
      }
      pSel.addEventListener("change", function () {
        var pid = pSel.value;
        var pGoals = state.goals.filter(function (g) { return g.pillarId === pid && g.horizon === "2027"; });
        gSel.innerHTML = '<option value="">None (standalone)</option>' +
          pGoals.map(function (gl) { return '<option value="' + esc(gl.id) + '">' + esc(gl.title) + '</option>'; }).join("");
        refreshLineage();
      });
      gSel.addEventListener("change", refreshLineage);
    }

    if (form && activeSheet.kind === "pillar") {
      sheetRoot.querySelectorAll("[data-swatch]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var col = btn.getAttribute("data-swatch");
          document.getElementById("f-colour").value = col;
          sheetRoot.querySelectorAll("[data-swatch]").forEach(function (b) { b.classList.remove("active"); });
          btn.classList.add("active");
        });
      });
    }

    if (form) {
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var fd = new FormData(form);
        var prev = cloneState(state);

        if (activeSheet.kind === "project") {
          var title = String(fd.get("title") || "").trim();
          if (!title) return;
          var startS = String(fd.get("startSeason") || state.activeSeason);
          var endS = String(fd.get("endSeason") || startS);
          if (D.seasonIndex(endS) < D.seasonIndex(startS)) endS = startS;
          var rec = activeSheet.id ? D.findProject(state, activeSheet.id) : null;
          if (rec) {
            rec.title = title;
            rec.pillarId = String(fd.get("pillarId"));
            rec.goalId = String(fd.get("goalId") || "") || null;
            rec.startSeason = startS;
            rec.endSeason = endS;
            rec.status = String(fd.get("status") || "Active");
            rec.note = String(fd.get("note") || "").trim();
          } else {
            state.projects.push({
              id: D.uid("p"),
              pillarId: String(fd.get("pillarId")),
              goalId: String(fd.get("goalId") || "") || null,
              title: title,
              startSeason: startS,
              endSeason: endS,
              status: String(fd.get("status") || "Active"),
              note: String(fd.get("note") || "").trim()
            });
          }
          closeSheet();
          commit(rec ? "Project updated" : "Project added", prev);

        } else if (activeSheet.kind === "goal") {
          var gTitle = String(fd.get("title") || "").trim();
          if (!gTitle) return;
          var hz = String(fd.get("horizon") || "2027");
          var newPid = String(fd.get("pillarId"));
          var ty = Number(fd.get("year")) || (hz === "2027" ? 2027 : (hz === "5y" ? 2029 : 2031));
          var gRec = activeSheet.id ? D.findGoal(state, activeSheet.id) : null;
          var unlinkedCount = 0;
          if (gRec) {
            var pillarChanged = gRec.pillarId !== newPid;
            var left2027 = gRec.horizon === "2027" && hz !== "2027";
            gRec.title = gTitle;
            gRec.pillarId = newPid;
            gRec.horizon = hz;
            gRec.year = ty;
            if (pillarChanged) {
              var fv = D.getValuesForPillar(state, newPid)[0];
              gRec.valueId = fv ? fv.id : null;
              state.projects.forEach(function (pr) {
                if (pr.goalId === gRec.id) pr.pillarId = newPid;
              });
            }
            if (left2027) {
              state.projects.forEach(function (pr) {
                if (pr.goalId === gRec.id) { pr.goalId = null; unlinkedCount++; }
              });
            }
          } else {
            var fv2 = D.getValuesForPillar(state, newPid)[0];
            state.goals.push({
              id: D.uid("g"),
              pillarId: newPid,
              valueId: fv2 ? fv2.id : null,
              horizon: hz,
              title: gTitle,
              year: ty
            });
          }
          closeSheet();
          var gMsg = gRec ? (unlinkedCount ? ("Goal updated. " + unlinkedCount + " project(s) unlinked") : "Goal updated") : "Goal added";
          commit(gMsg, prev);

        } else if (activeSheet.kind === "value") {
          var stmt = String(fd.get("statement") || "").trim();
          if (!stmt) return;
          var vRec = activeSheet.id ? D.findValue(state, activeSheet.id) : null;
          if (vRec) {
            vRec.pillarId = String(fd.get("pillarId"));
            vRec.statement = stmt;
          } else {
            state.values.push({ id: D.uid("v"), pillarId: String(fd.get("pillarId")), statement: stmt });
          }
          closeSheet();
          commit("Value saved", prev);

        } else if (activeSheet.kind === "pillar") {
          var pName = String(fd.get("name") || "").trim();
          if (!pName) return;
          var pCol = String(fd.get("colour") || D.SWATCHES[0].colour);
          var swObj = D.SWATCHES.find(function (s) { return s.colour === pCol; }) || D.SWATCHES[0];
          var valText = String(fd.get("valueStatement") || "").trim();
          var plRec = activeSheet.id ? D.findPillar(state, activeSheet.id) : null;
          if (plRec) {
            plRec.name = pName;
            plRec.colour = swObj.colour;
            plRec.tint = swObj.tint;
            var existingVals = D.getValuesForPillar(state, plRec.id);
            if (valText) {
              if (existingVals[0]) existingVals[0].statement = valText;
              else state.values.push({ id: D.uid("v"), pillarId: plRec.id, statement: valText });
            }
          } else {
            var newId = D.uid("pil");
            state.pillars.push({ id: newId, name: pName, colour: swObj.colour, tint: swObj.tint });
            var lastSnap = state.wheelSnapshots[state.wheelSnapshots.length - 1];
            if (lastSnap) lastSnap.scores[newId] = 6;
            if (valText) state.values.push({ id: D.uid("v"), pillarId: newId, statement: valText });
            selectedPillarId = newId;
          }
          closeSheet();
          commit(plRec ? "Pillar updated" : "Pillar added", prev);

        } else if (activeSheet.kind === "year") {
          var yrStr = String(fd.get("year") || "").trim();
          if (!/^\d{4}$/.test(yrStr)) return;
          state.pastYears[yrStr] = {
            summary: String(fd.get("summary") || "").trim(),
            wins: String(fd.get("wins") || "").trim(),
            moments: String(fd.get("moments") || "").trim(),
            worked: String(fd.get("worked") || "").trim(),
            didNotWork: String(fd.get("didNotWork") || "").trim()
          };
          closeSheet();
          commit("Year " + yrStr + " saved", prev);

        } else if (activeSheet.kind === "echo") {
          var eTitle = String(fd.get("title") || "").trim();
          if (!eTitle) return;
          var eRec = activeSheet.id ? D.findEcho(state, activeSheet.id) : null;
          if (eRec) {
            eRec.title = eTitle;
            eRec.cadence = String(fd.get("cadence") || "seasonal").trim();
            eRec.note = String(fd.get("note") || "").trim();
          } else {
            state.echoes.push({
              id: D.uid("e"),
              title: eTitle,
              cadence: String(fd.get("cadence") || "seasonal").trim(),
              note: String(fd.get("note") || "").trim()
            });
          }
          closeSheet();
          commit(eRec ? "Echo updated" : "Echo added", prev);
        }
      });
    }

    var delBtn = document.getElementById("sheet-delete-btn");
    if (delBtn) {
      delBtn.addEventListener("click", function () {
        var prev = cloneState(state);
        if (activeSheet.kind === "project") {
          D.removeProjectCleanly(state, activeSheet.id);
          closeSheet();
          commit("Project deleted", prev, 8000);
        } else if (activeSheet.kind === "goal") {
          var u = D.removeGoalCleanly(state, activeSheet.id);
          closeSheet();
          commit(u ? ("Goal deleted. " + u + " project(s) unlinked") : "Goal deleted", prev, 8000);
        } else if (activeSheet.kind === "value") {
          D.removeValueCleanly(state, activeSheet.id);
          closeSheet();
          commit("Value deleted", prev, 8000);
        } else if (activeSheet.kind === "pillar") {
          var info = D.removePillarCleanly(state, activeSheet.id);
          selectedPillarId = (state.pillars[0] && state.pillars[0].id) || "";
          closeSheet();
          var msg = info
            ? ("Pillar deleted. " + info.movedGoals + " goals and " + info.movedProjects + " projects moved to " + info.toPillarName)
            : "Pillar deleted";
          commit(msg, prev, 8500);
        } else if (activeSheet.kind === "year") {
          delete state.pastYears[activeSheet.year];
          closeSheet();
          commit("Year " + activeSheet.year + " deleted", prev, 8000);
        } else if (activeSheet.kind === "echo") {
          state.echoes = state.echoes.filter(function (e) { return e.id !== activeSheet.id; });
          closeSheet();
          commit("Echo deleted", prev, 8000);
        }
      });
    }

    if (activeSheet.kind === "quiet") {
      sheetRoot.querySelectorAll("[data-qtool]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          quietTool = btn.getAttribute("data-qtool");
          renderSheet();
        });
      });

      sheetRoot.querySelectorAll("[data-toggle-proj]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var prev = cloneState(state);
          var pr = D.findProject(state, btn.getAttribute("data-toggle-proj"));
          if (!pr) return;
          pr.status = pr.status === "Active" ? "Paused" : "Active";
          state = D.saveState(state);
          render();
          renderSheet();
          showToast(pr.status === "Active" ? "Project resumed" : "Project paused", prev);
        });
      });

      var closingForm = document.getElementById("closing-form");
      if (closingForm) {
        closingForm.addEventListener("submit", function (ev) {
          ev.preventDefault();
          var prev = cloneState(state);
          var fd = new FormData(closingForm);
          state.pastYears["2027"] = {
            summary: String(fd.get("summary") || "").trim(),
            wins: String(fd.get("wins") || "").trim(),
            moments: String(fd.get("moments") || "").trim(),
            worked: String(fd.get("worked") || "").trim(),
            didNotWork: String(fd.get("didNotWork") || "").trim()
          };
          closeSheet();
          commit("2027 closing saved", prev);
        });
      }

      var expBtn = document.getElementById("btn-export-json");
      if (expBtn) {
        expBtn.addEventListener("click", function () {
          var blob = new Blob([D.exportState(state)], { type: "application/json" });
          var a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = "ledger-backup-2027.json";
          a.click();
          showToast("Backup exported");
        });
      }

      var impInp = document.getElementById("input-import-json");
      if (impInp) {
        impInp.addEventListener("change", function () {
          var f = impInp.files && impInp.files[0];
          if (!f) return;
          var prevBeforeRead = cloneState(state);
          var reader = new FileReader();
          reader.onload = function () {
            try {
              var imported = D.importState(String(reader.result || ""));
              state = imported;
              closeSheet();
              commit("Backup restored", prevBeforeRead, 8000);
            } catch (e) {
              showToast("Could not read backup file");
            }
          };
          reader.readAsText(f);
        });
      }

      var rstBtn = document.getElementById("btn-reset-demo");
      if (rstBtn) {
        rstBtn.addEventListener("click", function () {
          var prev = cloneState(state);
          state = D.createDefaultState();
          selectedPillarId = state.pillars[0].id;
          closeSheet();
          commit("Demo data restored", prev, 8000);
        });
      }

      var lockCanvas = document.getElementById("lock-canvas");
      if (lockCanvas && WP) {
        WP.renderWallpaper(lockCanvas, state);
      }
      var dlLock = document.getElementById("btn-download-lock");
      if (dlLock && lockCanvas && WP) {
        dlLock.addEventListener("click", function () {
          var a = document.createElement("a");
          a.href = WP.wallpaperDataURL(lockCanvas);
          a.download = "ledger-lock-screen.png";
          a.click();
          showToast("Lock Screen PNG saved");
        });
      }
    }
  }

  // ==================== POINTER DRAG & DROP ====================
  var drag = null;

  function clearDragVisuals() {
    if (!drag) return;
    if (drag.ghost && drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
    if (drag.line && drag.line.parentNode) drag.line.parentNode.removeChild(drag.line);
    if (drag.sourceEl) drag.sourceEl.classList.remove("drag-source");
    document.querySelectorAll(".drop-target-card").forEach(function (el) {
      el.classList.remove("drop-target-card");
    });
    drag = null;
  }

  function startDrag(ev, handle) {
    var kind = handle.getAttribute("data-drag-handle");
    var itemId = handle.getAttribute("data-item-id");
    var sourcePillar = handle.getAttribute("data-pillar-id");
    var rowEl = handle.closest("[data-drag-item]");
    if (!rowEl) return;

    ev.preventDefault();
    var rect = rowEl.getBoundingClientRect();
    var ghost = rowEl.cloneNode(true);
    ghost.classList.add("drag-ghost");
    ghost.style.width = rect.width + "px";
    ghost.style.left = rect.left + "px";
    ghost.style.top = rect.top + "px";
    document.body.appendChild(ghost);

    var line = document.createElement("div");
    line.className = "drop-line";
    line.style.display = "none";
    document.body.appendChild(line);

    rowEl.classList.add("drag-source");
    if (handle.setPointerCapture) {
      try { handle.setPointerCapture(ev.pointerId); } catch (e) {}
    }

    drag = {
      kind: kind,
      itemId: itemId,
      sourcePillar: sourcePillar,
      sourceEl: rowEl,
      ghost: ghost,
      line: line,
      offsetY: ev.clientY - rect.top,
      offsetX: ev.clientX - rect.left,
      targetPillar: sourcePillar,
      beforeId: null
    };
  }

  function moveDrag(ev) {
    if (!drag) return;
    ev.preventDefault();
    drag.ghost.style.top = (ev.clientY - drag.offsetY) + "px";
    drag.ghost.style.left = (ev.clientX - drag.offsetX) + "px";

    document.querySelectorAll(".drop-target-card").forEach(function (el) {
      el.classList.remove("drop-target-card");
    });

    var containers = Array.prototype.slice.call(
      document.querySelectorAll('[data-drop-kind="' + drag.kind + '"]')
    );
    var activeContainer = null;
    var bestDist = Infinity;
    for (var i = 0; i < containers.length; i++) {
      var r = containers[i].getBoundingClientRect();
      if (ev.clientY >= r.top - 12 && ev.clientY <= r.bottom + 12) {
        var dist = Math.abs(ev.clientY - (r.top + r.height / 2));
        if (dist < bestDist) {
          bestDist = dist;
          activeContainer = containers[i];
        }
      }
    }

    if (!activeContainer) {
      drag.line.style.display = "none";
      return;
    }

    drag.targetPillar = activeContainer.getAttribute("data-drop-pillar");
    if (drag.targetPillar !== drag.sourcePillar) {
      activeContainer.classList.add("drop-target-card");
    }

    var siblings = Array.prototype.slice.call(
      activeContainer.querySelectorAll('[data-drag-item="' + drag.kind + '"]')
    ).filter(function (el) {
      return el.getAttribute("data-item-id") !== drag.itemId;
    });

    var beforeId = null;
    var lineY = null;
    var cr = activeContainer.getBoundingClientRect();
    for (var j = 0; j < siblings.length; j++) {
      var sr = siblings[j].getBoundingClientRect();
      var mid = sr.top + sr.height / 2;
      if (ev.clientY < mid) {
        beforeId = siblings[j].getAttribute("data-item-id");
        lineY = sr.top - 3;
        break;
      }
    }
    if (lineY === null) {
      if (siblings.length) {
        var lastR = siblings[siblings.length - 1].getBoundingClientRect();
        lineY = lastR.bottom + 3;
      } else {
        var head = activeContainer.querySelector(".lane-head");
        lineY = head ? (head.getBoundingClientRect().bottom + 6) : (cr.top + 16);
      }
    }
    drag.beforeId = beforeId;
    drag.line.style.display = "block";
    drag.line.style.left = (cr.left + 12) + "px";
    drag.line.style.width = (cr.width - 24) + "px";
    drag.line.style.top = lineY + "px";
  }

  function endDrag() {
    if (!drag) return;
    var d = drag;
    clearDragVisuals();

    var prev = cloneState(state);
    var movedCrossPillar = d.targetPillar && d.targetPillar !== d.sourcePillar;

    if (d.kind === "project") {
      if (movedCrossPillar) {
        D.moveProject(state, d.itemId, d.targetPillar, d.beforeId);
        var tp = D.findPillar(state, d.targetPillar);
        commit("Moved to " + (tp ? tp.name : "lane"), prev);
      } else {
        D.reorderProjects(state, d.itemId, d.beforeId);
        state = D.saveState(state);
        render();
      }
    } else if (d.kind === "goal-2027") {
      if (movedCrossPillar) {
        D.moveGoal(state, d.itemId, d.targetPillar, d.beforeId);
        var gp = D.findPillar(state, d.targetPillar);
        commit("Goal moved to " + (gp ? gp.name : "pillar"), prev);
      } else {
        D.reorderGoals(state, d.itemId, d.beforeId);
        state = D.saveState(state);
        render();
      }
    } else if (d.kind === "goal-10y") {
      D.reorderGoals(state, d.itemId, d.beforeId);
      state = D.saveState(state);
      render();
    }
  }

  document.addEventListener("pointerdown", function (ev) {
    var handle = ev.target.closest && ev.target.closest("[data-drag-handle]");
    if (handle) startDrag(ev, handle);
  });
  document.addEventListener("pointermove", moveDrag, { passive: false });
  document.addEventListener("pointerup", endDrag);
  document.addEventListener("pointercancel", clearDragVisuals);

  // ==================== MAIN RENDER & EVENTS ====================
  function render() {
    brandSubEl.textContent = "2027 · " + D.seasonFull(state.activeSeason);

    navEl.querySelectorAll(".nav-item").forEach(function (btn) {
      var isAct = btn.getAttribute("data-tab") === activeTab;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-current", isAct ? "page" : "false");
    });

    if (activeTab === "now") mainEl.innerHTML = renderNow();
    else if (activeTab === "map") mainEl.innerHTML = renderMap();
    else mainEl.innerHTML = renderWheel();
  }

  navEl.addEventListener("click", function (ev) {
    var btn = ev.target.closest("[data-tab]");
    if (!btn) return;
    activeTab = btn.getAttribute("data-tab");
    render();
    window.scrollTo(0, 0);
  });

  quietBtn.addEventListener("click", function () {
    openSheet({ kind: "quiet" });
  });

  mainEl.addEventListener("click", function (ev) {
    var t = ev.target;

    var seasonBtn = t.closest("[data-season-pick]");
    if (seasonBtn) {
      state.activeSeason = seasonBtn.getAttribute("data-season-pick");
      state = D.saveState(state);
      render();
      return;
    }

    var mapSubBtn = t.closest("[data-map-sub]");
    if (mapSubBtn) {
      mapSub = mapSubBtn.getAttribute("data-map-sub");
      render();
      return;
    }

    var mapViewBtn = t.closest("[data-map-view]");
    if (mapViewBtn) {
      mapView = mapViewBtn.getAttribute("data-map-view");
      render();
      return;
    }

    var lbBtn = t.closest("[data-lookback-sub]");
    if (lbBtn) {
      lookbackSub = lbBtn.getAttribute("data-lookback-sub");
      render();
      return;
    }

    var openProj = t.closest("[data-open-project]");
    if (openProj) {
      openSheet({ kind: "project", id: openProj.getAttribute("data-open-project") });
      return;
    }

    var addProjPillar = t.closest("[data-add-project-pillar]");
    if (addProjPillar) {
      openSheet({ kind: "project", pillarId: addProjPillar.getAttribute("data-add-project-pillar") });
      return;
    }

    var linkGoal = t.closest("[data-link-goal]");
    if (linkGoal) {
      var gl = D.findGoal(state, linkGoal.getAttribute("data-link-goal"));
      if (gl) openSheet({ kind: "project", pillarId: gl.pillarId, goalId: gl.id });
      return;
    }

    var addGoal = t.closest("[data-add-goal]");
    if (addGoal) {
      openSheet({ kind: "goal", horizon: addGoal.getAttribute("data-add-goal") });
      return;
    }

    var addGoalP = t.closest("[data-add-goal-pillar]");
    if (addGoalP) {
      openSheet({ kind: "goal", horizon: "2027", pillarId: addGoalP.getAttribute("data-add-goal-pillar") });
      return;
    }

    var add5yP = t.closest("[data-add-5y-pillar]");
    if (add5yP) {
      openSheet({ kind: "goal", horizon: "5y", pillarId: add5yP.getAttribute("data-add-5y-pillar") });
      return;
    }

    var editGoal = t.closest("[data-edit-goal]");
    if (editGoal) {
      openSheet({ kind: "goal", id: editGoal.getAttribute("data-edit-goal") });
      return;
    }

    var editVal = t.closest("[data-edit-value]");
    if (editVal) {
      openSheet({ kind: "value", id: editVal.getAttribute("data-edit-value") });
      return;
    }

    var addYear = t.closest("[data-add-year]");
    if (addYear) {
      openSheet({ kind: "year", year: "" });
      return;
    }

    var editYear = t.closest("[data-edit-year]");
    if (editYear) {
      openSheet({ kind: "year", year: editYear.getAttribute("data-edit-year") });
      return;
    }

    var addEcho = t.closest("[data-add-echo]");
    if (addEcho) {
      openSheet({ kind: "echo" });
      return;
    }

    var editEcho = t.closest("[data-edit-echo]");
    if (editEcho) {
      openSheet({ kind: "echo", id: editEcho.getAttribute("data-edit-echo") });
      return;
    }

    var addPillar = t.closest("[data-add-pillar]");
    if (addPillar) {
      openSheet({ kind: "pillar" });
      return;
    }

    var editPillar = t.closest("[data-edit-pillar]");
    if (editPillar) {
      openSheet({ kind: "pillar", id: editPillar.getAttribute("data-edit-pillar") });
      return;
    }

    var wheelSlice = t.closest(".wheel-wedge[data-pillar-id]");
    if (wheelSlice) {
      selectedPillarId = wheelSlice.getAttribute("data-pillar-id");
      render();
      return;
    }

    if (t.id === "wheel-compare-btn") {
      wheelCompare = !wheelCompare;
      render();
      return;
    }

    if (t.id === "wheel-new-snap") {
      var prev = cloneState(state);
      var latest = state.wheelSnapshots[state.wheelSnapshots.length - 1];
      var today = new Date().toISOString().slice(0, 10);
      state.wheelSnapshots.push({
        id: D.uid("w"),
        date: today,
        scores: Object.assign({}, latest ? latest.scores : {})
      });
      wheelSnapIdx = state.wheelSnapshots.length - 1;
      commit("Wheel snapshot added", prev);
      return;
    }

    var snapBtn = t.closest("[data-snap-idx]");
    if (snapBtn) {
      wheelSnapIdx = Number(snapBtn.getAttribute("data-snap-idx")) || 0;
      if (wheelSnapIdx === 0) wheelCompare = false;
      render();
      return;
    }

    var rateDelta = t.closest("[data-rate-delta]");
    if (rateDelta) {
      var sn = state.wheelSnapshots[wheelSnapIdx];
      if (!sn) return;
      var cur = sn.scores[selectedPillarId] || 6;
      var next = Math.max(1, Math.min(10, cur + Number(rateDelta.getAttribute("data-rate-delta"))));
      sn.scores[selectedPillarId] = next;
      state = D.saveState(state);
      render();
      return;
    }

    var rateSet = t.closest("[data-rate-set]");
    if (rateSet) {
      var sn2 = state.wheelSnapshots[wheelSnapIdx];
      if (!sn2) return;
      sn2.scores[selectedPillarId] = Number(rateSet.getAttribute("data-rate-set"));
      state = D.saveState(state);
      render();
      return;
    }
  });

  render();
})(window);
