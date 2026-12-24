(function (global) {
  "use strict";

  var STORAGE_KEY = "ledger_v6_pillar_lanes";
  var LEGACY_V5_KEY = "ledger_v5_time_spine";
  var BACKUP_KEY = "ledger_v6_pre_restore_backup";
  var SCHEMA_VERSION = 7;
  var CURRENT_YEAR = 2027;

  var SEASONS = [
    { id: "jf", short: "J/F", full: "Jan/Feb" },
    { id: "ma", short: "M/A", full: "Mar/Apr" },
    { id: "mj", short: "M/J", full: "May/Jun" },
    { id: "ja", short: "J/A", full: "Jul/Aug" },
    { id: "so", short: "S/O", full: "Sep/Oct" },
    { id: "nd", short: "N/D", full: "Nov/Dec" }
  ];
  var SEASON_IDS = SEASONS.map(function (s) { return s.id; });

  var SWATCHES = [
    { name: "Forest", colour: "#4E6E58", tint: "#ECF2EE" },
    { name: "Terracotta", colour: "#B86B43", tint: "#F7EDE7" },
    { name: "Rose", colour: "#9E5B66", tint: "#F6ECEE" },
    { name: "Slate", colour: "#4C6478", tint: "#EBF0F4" },
    { name: "Ochre", colour: "#A67C37", tint: "#F7F1E4" },
    { name: "Plum", colour: "#755B7A", tint: "#F2EDF4" },
    { name: "Teal", colour: "#457072", tint: "#E9F2F2" }
  ];

  function uid(prefix) {
    return (prefix || "id") + "_" + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
  }

  function cleanStr(v, max) {
    if (typeof v !== "string") return "";
    return v.trim().slice(0, max || 200);
  }

  function clampInt(v, min, max, fallback) {
    var n = parseInt(v, 10);
    if (isNaN(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function seasonIndex(id) {
    var idx = SEASON_IDS.indexOf(id);
    return idx >= 0 ? idx : 1;
  }

  function seasonShort(id) {
    var s = SEASONS[seasonIndex(id)];
    return s ? s.short : "M/A";
  }

  function seasonFull(id) {
    var s = SEASONS[seasonIndex(id)];
    return s ? s.full : "Mar/Apr";
  }

  function normaliseStatus(st) {
    var low = String(st || "Active").toLowerCase();
    if (low === "paused") return "Paused";
    if (low === "done") return "Done";
    return "Active";
  }

  function createDefaultState() {
    return {
      schemaVersion: SCHEMA_VERSION,
      currentYear: CURRENT_YEAR,
      activeSeason: "ma",
      pillars: [
        { id: "body", name: "Body", colour: "#4E6E58", tint: "#ECF2EE" },
        { id: "adventure", name: "Adventure", colour: "#B86B43", tint: "#F7EDE7" },
        { id: "heart", name: "Heart", colour: "#9E5B66", tint: "#F6ECEE" },
        { id: "craft", name: "Craft and Money", colour: "#4C6478", tint: "#EBF0F4" }
      ],
      values: [
        { id: "v_body", pillarId: "body", statement: "Strong, clear-headed, and still running well at fifty" },
        { id: "v_adv", pillarId: "adventure", statement: "Mountains, movement, and stories worth keeping" },
        { id: "v_heart", pillarId: "heart", statement: "Present with the people I love, open to building a family" },
        { id: "v_craft", pillarId: "craft", statement: "Mastery of one or two things, calm income, never back in an office" }
      ],
      goals: [
        { id: "g1", pillarId: "body", valueId: "v_body", horizon: "2027", title: "Sober all of 2027", year: 2027 },
        { id: "g2", pillarId: "body", valueId: "v_body", horizon: "2027", title: "Copenhagen Marathon in May", year: 2027 },
        { id: "g3", pillarId: "body", valueId: "v_body", horizon: "2027", title: "Ankle strong and pain-free", year: 2027 },
        { id: "g4", pillarId: "adventure", valueId: "v_adv", horizon: "2027", title: "Ski season in the Alps", year: 2027 },
        { id: "g5", pillarId: "adventure", valueId: "v_adv", horizon: "2027", title: "Camera on every trip", year: 2027 },
        { id: "g6", pillarId: "heart", valueId: "v_heart", horizon: "2027", title: "Weekly salsa and meeting people", year: 2027 },
        { id: "g7", pillarId: "heart", valueId: "v_heart", horizon: "2027", title: "Closer to family in London", year: 2027 },
        { id: "g8", pillarId: "craft", valueId: "v_craft", horizon: "2027", title: "Calm independent income", year: 2027 },
        { id: "g9", pillarId: "craft", valueId: "v_craft", horizon: "2027", title: "Ship Mellem well", year: 2027 },

        { id: "g10", pillarId: "body", valueId: "v_body", horizon: "5y", title: "Run a sub-1:35 half marathon", year: 2028 },
        { id: "g11", pillarId: "adventure", valueId: "v_adv", horizon: "5y", title: "Two full ski winters in Europe", year: 2029 },
        { id: "g12", pillarId: "adventure", valueId: "v_adv", horizon: "5y", title: "Print a small book of trip photographs", year: 2029 },
        { id: "g13", pillarId: "heart", valueId: "v_heart", horizon: "5y", title: "Meet a partner and build a shared home", year: 2030 },
        { id: "g14", pillarId: "craft", valueId: "v_craft", horizon: "5y", title: "Buy a calm flat in London", year: 2029 },
        { id: "g15", pillarId: "craft", valueId: "v_craft", horizon: "5y", title: "Sustainable solo product income", year: 2028 },

        { id: "g16", pillarId: "heart", valueId: "v_heart", horizon: "10y", title: "Start a family", year: 2031 },
        { id: "g17", pillarId: "craft", valueId: "v_craft", horizon: "10y", title: "Never work in an office again", year: 2036 },
        { id: "g18", pillarId: "body", valueId: "v_body", horizon: "10y", title: "Still running and skiing at forty-five", year: 2036 },
        { id: "g19", pillarId: "adventure", valueId: "v_adv", horizon: "10y", title: "Die with Zero: spend on experiences, not clutter", year: 2036 }
      ],
      projects: [
        { id: "p1", pillarId: "body", goalId: "g2", title: "Copenhagen Marathon build", startSeason: "jf", endSeason: "mj", status: "Active", note: "Long runs on Sunday, keep pace honest." },
        { id: "p2", pillarId: "body", goalId: "g3", title: "Daily ankle physio", startSeason: "jf", endSeason: "nd", status: "Active", note: "10 minutes every morning before coffee." },
        { id: "p3", pillarId: "body", goalId: "g1", title: "Sober year rhythm", startSeason: "jf", endSeason: "nd", status: "Active", note: "Zero alcohol, better sleep and calmer mornings." },
        { id: "p4", pillarId: "adventure", goalId: "g4", title: "Val d'Isere ski weeks", startSeason: "jf", endSeason: "ma", status: "Active", note: "Book train and mountain pass early." },
        { id: "p5", pillarId: "adventure", goalId: "g4", title: "Summer Dolomites hike", startSeason: "ja", endSeason: "ja", status: "Paused", note: "Pick huts in May." },
        { id: "p6", pillarId: "heart", goalId: "g6", title: "Tuesday salsa class", startSeason: "jf", endSeason: "nd", status: "Active", note: "Stay for the social hour after class." },
        { id: "p7", pillarId: "heart", goalId: "g7", title: "Monthly London family weekends", startSeason: "ma", endSeason: "nd", status: "Active", note: "Sunday roast with Mum and Dad." },
        { id: "p8", pillarId: "heart", goalId: "g6", title: "Host a spring dinner", startSeason: "ma", endSeason: "mj", status: "Active", note: "Six friends around the table." },
        { id: "p9", pillarId: "craft", goalId: "g9", title: "Mellem Danish stories launch", startSeason: "ma", endSeason: "mj", status: "Active", note: "Ship weekly stories with clean audio." },
        { id: "p10", pillarId: "craft", goalId: "g8", title: "Calm 25-hour work week", startSeason: "jf", endSeason: "nd", status: "Active", note: "Deep mornings, laptop shut by 15:00." },
        { id: "p11", pillarId: "craft", goalId: "g8", title: "London flat savings plan", startSeason: "ma", endSeason: "nd", status: "Active", note: "Review allocation each quarter." }
      ],
      pastYears: {
        "2026": {
          summary: "Left the office chapter behind and built a calmer foundation.",
          wins: "Moved cleanly out of corporate rhythm; started building products on my own terms.",
          moments: "Autumn runs along the lakes and long dinners with old friends.",
          worked: "Morning runs, fewer meetings, writing plans down on paper.",
          didNotWork: "Spreading attention across too many side ideas at once."
        },
        "2025": {
          summary: "Big year in Copenhagen, learning Danish and testing solo projects.",
          wins: "Consistent training block and first real Danish conversations.",
          moments: "Winter ski trip with friends and summer swims in the harbour.",
          worked: "Keeping weekends unscheduled.",
          didNotWork: "Late nights on the laptop."
        },
        "2024": {
          summary: "Settled into Copenhagen life and found a steadier weekly cadence.",
          wins: "Half marathon PB and a solid circle of friends.",
          moments: "Cycling home in June daylight.",
          worked: "Simple weekly routines.",
          didNotWork: "Saying yes to obligations out of habit."
        },
        "2022": {
          summary: "The leap abroad that opened up a bigger life.",
          wins: "Packed up and started fresh in a new city.",
          moments: "First autumn walking through Frederiksberg.",
          worked: "Trusting curiosity over comfort.",
          didNotWork: "Overthinking every small decision."
        }
      },
      echoes: [
        { id: "e1", title: "Call Mum and Dad on Sunday", cadence: "weekly", note: "Unrushed call while walking in the park." },
        { id: "e2", title: "Book next ski trip before prices climb", cadence: "autumn", note: "Check train routes in October." }
      ],
      wheelSnapshots: [
        { id: "w1", date: "2026-12", scores: { body: 6, adventure: 7, heart: 6, craft: 6 } },
        { id: "w2", date: "2027-03", scores: { body: 8, adventure: 7, heart: 7, craft: 7 } }
      ]
    };
  }

  function migrateLegacyV5(raw) {
    var def = createDefaultState();
    var out = {
      schemaVersion: SCHEMA_VERSION,
      currentYear: clampInt(raw.currentYear, 2020, 2050, CURRENT_YEAR),
      activeSeason: SEASON_IDS.indexOf(raw.activeSeason || (raw.ui && raw.ui.currentSeason)) >= 0
        ? (raw.activeSeason || raw.ui.currentSeason)
        : "ma",
      pillars: [],
      values: [],
      goals: [],
      projects: [],
      pastYears: {},
      echoes: [],
      wheelSnapshots: []
    };

    var oldPillarMap = {};
    var srcPillars = Array.isArray(raw.pillars) && raw.pillars.length ? raw.pillars : def.pillars;
    for (var i = 0; i < srcPillars.length; i++) {
      var sp = srcPillars[i];
      var sw = SWATCHES[i % SWATCHES.length];
      var pid = cleanStr(sp.id, 40) || uid("pil");
      oldPillarMap[sp.id || pid] = pid;
      out.pillars.push({
        id: pid,
        name: cleanStr(sp.name, 50) || ("Pillar " + (i + 1)),
        colour: cleanStr(sp.colour || sp.color, 20) || sw.colour,
        tint: cleanStr(sp.tint, 20) || sw.tint
      });
    }
    var fallbackPid = out.pillars[0].id;

    var oldValMap = {};
    if (Array.isArray(raw.values)) {
      for (var v = 0; v < raw.values.length; v++) {
        var sv = raw.values[v];
        var stmt = cleanStr(sv.statement || sv.text || sv.title, 180);
        if (!stmt) continue;
        var newVid = cleanStr(sv.id, 40) || uid("v");
        if (sv.id) oldValMap[sv.id] = newVid;
        var vpid = oldPillarMap[sv.pillarId] || fallbackPid;
        out.values.push({ id: newVid, pillarId: vpid, statement: stmt });
      }
    }

    var srcCommitments = Array.isArray(raw.commitments) ? raw.commitments : [];
    for (var c = 0; c < srcCommitments.length; c++) {
      var sc = srcCommitments[c];
      var ct = cleanStr(sc.title || sc.text, 140);
      if (!ct) continue;
      var cpid = oldPillarMap[sc.pillarId] || fallbackPid;
      var mappedVid = sc.valueId && oldValMap[sc.valueId] ? oldValMap[sc.valueId] : null;
      var yr = clampInt(sc.year || sc.targetYear, 2026, 2050, 2031);
      var hz = sc.horizon === "5y" || sc.horizon === "10y" || sc.horizon === "2027"
        ? sc.horizon
        : (yr <= 2027 ? "2027" : (yr <= 2031 ? "5y" : "10y"));
      out.goals.push({
        id: cleanStr(sc.id, 40) || uid("g"),
        pillarId: cpid,
        valueId: mappedVid,
        horizon: hz,
        title: ct,
        year: yr
      });
    }

    var srcIntentions = Array.isArray(raw.intentions) ? raw.intentions : [];
    for (var t = 0; t < srcIntentions.length; t++) {
      var si = srcIntentions[t];
      var it = cleanStr(si.title || si.text, 140);
      if (!it) continue;
      var ipid = oldPillarMap[si.pillarId] || fallbackPid;
      var gid = uid("g");
      out.goals.push({
        id: gid,
        pillarId: ipid,
        valueId: si.valueId && oldValMap[si.valueId] ? oldValMap[si.valueId] : null,
        horizon: "2027",
        title: it,
        year: 2027
      });
      var sSeason = SEASON_IDS.indexOf(si.season) >= 0 ? si.season : "jf";
      var eSeason = si.season === "all" ? "nd" : (SEASON_IDS.indexOf(si.season) >= 0 ? si.season : "nd");
      out.projects.push({
        id: cleanStr(si.id, 40) || uid("p"),
        pillarId: ipid,
        goalId: gid,
        title: it,
        startSeason: sSeason,
        endSeason: eSeason,
        status: normaliseStatus(si.status),
        note: cleanStr(si.note, 400)
      });
    }

    if (out.goals.length === 0) {
      out.goals = def.goals.slice();
    }

    if (raw.pastYears && typeof raw.pastYears === "object") {
      Object.keys(raw.pastYears).forEach(function (k) {
        if (!/^\d{4}$/.test(k)) return;
        var yNum = clampInt(k, 1990, 2050, 0);
        if (!yNum) return;
        var py = raw.pastYears[k] || {};
        out.pastYears[String(yNum)] = {
          summary: cleanStr(py.summary || py.line, 240),
          wins: cleanStr(py.wins || py.proudOf || py.milestone, 400),
          moments: cleanStr(py.moments || py.worthRemembering, 400),
          worked: cleanStr(py.worked || py.learnedFrom || py.gratefulFor, 400),
          didNotWork: cleanStr(py.didNotWork || py.letGo, 400)
        };
      });
    }

    if (Array.isArray(raw.echoes)) {
      for (var e = 0; e < raw.echoes.length; e++) {
        var se = raw.echoes[e];
        var et = cleanStr(se.title || se.seasonLabel || se.note, 120);
        if (!et) continue;
        out.echoes.push({
          id: cleanStr(se.id, 40) || uid("e"),
          title: et,
          cadence: cleanStr(se.cadence || se.seasonLabel || "seasonal", 40),
          note: cleanStr(se.note, 300)
        });
      }
    }

    if (raw.wheelSnapshots && !Array.isArray(raw.wheelSnapshots) && typeof raw.wheelSnapshots === "object") {
      Object.keys(raw.wheelSnapshots).forEach(function (k) {
        var scObj = raw.wheelSnapshots[k];
        if (!scObj || typeof scObj !== "object") return;
        var scores = {};
        var hasAny = false;
        out.pillars.forEach(function (pl) {
          if (scObj[pl.id] != null) {
            scores[pl.id] = clampInt(scObj[pl.id], 1, 10, 6);
            hasAny = true;
          }
        });
        if (hasAny) out.wheelSnapshots.push({ id: uid("w"), date: cleanStr(k, 20), scores: scores });
      });
    }

    return out;
  }

  function normaliseState(raw) {
    if (!raw || typeof raw !== "object") return createDefaultState();

    var isLegacy = (!Array.isArray(raw.projects) || raw.projects.length === 0) &&
      (Array.isArray(raw.intentions) || Array.isArray(raw.commitments));
    if (isLegacy) {
      raw = migrateLegacyV5(raw);
    }

    var def = createDefaultState();
    var pillars = [];
    var seenP = {};
    var srcPillars = Array.isArray(raw.pillars) && raw.pillars.length ? raw.pillars : def.pillars;
    for (var i = 0; i < srcPillars.length; i++) {
      var sp = srcPillars[i];
      if (!sp || typeof sp !== "object") continue;
      var pid = cleanStr(sp.id, 40) || uid("pil");
      if (seenP[pid]) continue;
      seenP[pid] = true;
      var sw = SWATCHES[i % SWATCHES.length];
      pillars.push({
        id: pid,
        name: cleanStr(sp.name, 50) || ("Pillar " + (i + 1)),
        colour: cleanStr(sp.colour || sp.color, 20) || sw.colour,
        tint: cleanStr(sp.tint, 20) || sw.tint
      });
    }
    if (!pillars.length) pillars = def.pillars.slice();
    var validP = {};
    pillars.forEach(function (p) { validP[p.id] = true; });
    var firstPid = pillars[0].id;

    var values = [];
    var seenV = {};
    if (Array.isArray(raw.values)) {
      for (var v = 0; v < raw.values.length; v++) {
        var sv = raw.values[v];
        if (!sv || typeof sv !== "object") continue;
        var stmt = cleanStr(sv.statement, 200);
        if (!stmt) continue;
        var vid = cleanStr(sv.id, 40) || uid("v");
        if (seenV[vid]) continue;
        seenV[vid] = true;
        values.push({
          id: vid,
          pillarId: validP[sv.pillarId] ? sv.pillarId : firstPid,
          statement: stmt
        });
      }
    }

    var goals = [];
    var seenG = {};
    var srcGoals = Array.isArray(raw.goals) ? raw.goals : [];
    for (var g = 0; g < srcGoals.length; g++) {
      var sg = srcGoals[g];
      if (!sg || typeof sg !== "object") continue;
      var gt = cleanStr(sg.title, 160);
      if (!gt) continue;
      var gid = cleanStr(sg.id, 40) || uid("g");
      if (seenG[gid]) continue;
      seenG[gid] = true;
      var gpid = validP[sg.pillarId] ? sg.pillarId : firstPid;
      var hz = sg.horizon === "5y" || sg.horizon === "10y" ? sg.horizon : "2027";
      var gvid = sg.valueId && values.some(function (x) { return x.id === sg.valueId && x.pillarId === gpid; })
        ? sg.valueId
        : (function () {
            var fv = values.find(function (x) { return x.pillarId === gpid; });
            return fv ? fv.id : null;
          })();
      var yr = clampInt(sg.year != null ? sg.year : sg.targetYear, 2026, 2050, hz === "2027" ? 2027 : (hz === "5y" ? 2029 : 2031));
      goals.push({
        id: gid,
        pillarId: gpid,
        valueId: gvid,
        horizon: hz,
        title: gt,
        year: yr
      });
    }
    var validG = {};
    goals.forEach(function (gl) { validG[gl.id] = gl; });

    var projects = [];
    var seenPr = {};
    var srcProjs = Array.isArray(raw.projects) ? raw.projects : [];
    for (var k = 0; k < srcProjs.length; k++) {
      var spr = srcProjs[k];
      if (!spr || typeof spr !== "object") continue;
      var pt = cleanStr(spr.title, 160);
      if (!pt) continue;
      var prid = cleanStr(spr.id, 40) || uid("p");
      if (seenPr[prid]) continue;
      seenPr[prid] = true;
      var ppid = validP[spr.pillarId] ? spr.pillarId : firstPid;
      var linkedGoal = spr.goalId && validG[spr.goalId] && validG[spr.goalId].pillarId === ppid && validG[spr.goalId].horizon === "2027"
        ? spr.goalId
        : null;
      var sS = SEASON_IDS.indexOf(spr.startSeason) >= 0
        ? spr.startSeason
        : (spr.season === "all" ? "jf" : (SEASON_IDS.indexOf(spr.season) >= 0 ? spr.season : "ma"));
      var eS = SEASON_IDS.indexOf(spr.endSeason) >= 0
        ? spr.endSeason
        : (spr.season === "all" ? "nd" : sS);
      if (seasonIndex(eS) < seasonIndex(sS)) eS = sS;
      projects.push({
        id: prid,
        pillarId: ppid,
        goalId: linkedGoal,
        title: pt,
        startSeason: sS,
        endSeason: eS,
        status: normaliseStatus(spr.status),
        note: cleanStr(spr.note, 400)
      });
    }

    var pastYears = {};
    if (raw.pastYears && typeof raw.pastYears === "object") {
      Object.keys(raw.pastYears).forEach(function (yrKey) {
        if (!/^\d{4}$/.test(yrKey)) return;
        var yNum = clampInt(yrKey, 1990, 2050, 0);
        if (!yNum) return;
        var py = raw.pastYears[yrKey] || {};
        pastYears[String(yNum)] = {
          summary: cleanStr(py.summary || py.line, 240),
          wins: cleanStr(py.wins || py.proudOf || py.milestone, 400),
          moments: cleanStr(py.moments || py.worthRemembering, 400),
          worked: cleanStr(py.worked || py.learnedFrom || py.gratefulFor, 400),
          didNotWork: cleanStr(py.didNotWork || py.letGo, 400)
        };
      });
    }

    var echoes = [];
    if (Array.isArray(raw.echoes)) {
      for (var e = 0; e < raw.echoes.length; e++) {
        var se = raw.echoes[e];
        if (!se || typeof se !== "object") continue;
        var et = cleanStr(se.title || se.note, 120);
        if (!et) continue;
        echoes.push({
          id: cleanStr(se.id, 40) || uid("e"),
          title: et,
          cadence: cleanStr(se.cadence || "seasonal", 40),
          note: cleanStr(se.note, 300)
        });
      }
    }

    var wheelSnapshots = [];
    if (Array.isArray(raw.wheelSnapshots)) {
      for (var w = 0; w < raw.wheelSnapshots.length && wheelSnapshots.length < 60; w++) {
        var sws = raw.wheelSnapshots[w];
        if (!sws || typeof sws !== "object") continue;
        var dt = cleanStr(sws.date, 24);
        if (!dt) continue;
        var scores = {};
        if (sws.scores && typeof sws.scores === "object") {
          pillars.forEach(function (pl) {
            if (sws.scores[pl.id] != null) {
              scores[pl.id] = clampInt(sws.scores[pl.id], 1, 10, 6);
            }
          });
        }
        wheelSnapshots.push({
          id: cleanStr(sws.id, 40) || uid("w"),
          date: dt,
          scores: scores
        });
      }
    } else if (raw.wheelSnapshots && typeof raw.wheelSnapshots === "object") {
      Object.keys(raw.wheelSnapshots).forEach(function (k) {
        var sc = raw.wheelSnapshots[k];
        if (!sc || typeof sc !== "object") return;
        var scores = {};
        var any = false;
        pillars.forEach(function (pl) {
          if (sc[pl.id] != null) { scores[pl.id] = clampInt(sc[pl.id], 1, 10, 6); any = true; }
        });
        if (any) wheelSnapshots.push({ id: uid("w"), date: cleanStr(k, 24), scores: scores });
      });
    }
    if (!wheelSnapshots.length) {
      var initScores = {};
      pillars.forEach(function (pl) { initScores[pl.id] = 7; });
      wheelSnapshots.push({ id: uid("w"), date: "2027-03", scores: initScores });
    }

    var activeSeason = SEASON_IDS.indexOf(raw.activeSeason) >= 0
      ? raw.activeSeason
      : (raw.ui && SEASON_IDS.indexOf(raw.ui.currentSeason) >= 0 ? raw.ui.currentSeason : "ma");

    return {
      schemaVersion: SCHEMA_VERSION,
      currentYear: clampInt(raw.currentYear, 2020, 2050, CURRENT_YEAR),
      activeSeason: activeSeason,
      pillars: pillars,
      values: values,
      goals: goals,
      projects: projects,
      pastYears: pastYears,
      echoes: echoes,
      wheelSnapshots: wheelSnapshots
    };
  }

  function loadState() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) return normaliseState(JSON.parse(raw));
      var legacy = global.localStorage.getItem(LEGACY_V5_KEY);
      if (legacy) {
        var migrated = normaliseState(JSON.parse(legacy));
        saveState(migrated);
        return migrated;
      }
    } catch (e) {}
    var def = createDefaultState();
    saveState(def);
    return def;
  }

  function saveState(state) {
    var clean = normaliseState(state);
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
    return clean;
  }

  function exportState(state) {
    return JSON.stringify(normaliseState(state), null, 2);
  }

  function importState(jsonStr) {
    var parsed = typeof jsonStr === "string" ? JSON.parse(jsonStr) : jsonStr;
    if (!parsed || typeof parsed !== "object") throw new Error("Invalid backup");
    return normaliseState(parsed);
  }

  // Read helpers
  function findPillar(state, id) {
    return state.pillars.find(function (p) { return p.id === id; }) || null;
  }
  function findValue(state, id) {
    return state.values.find(function (v) { return v.id === id; }) || null;
  }
  function findGoal(state, id) {
    return state.goals.find(function (g) { return g.id === id; }) || null;
  }
  function findProject(state, id) {
    return state.projects.find(function (p) { return p.id === id; }) || null;
  }
  function findEcho(state, id) {
    return state.echoes.find(function (e) { return e.id === id; }) || null;
  }
  function getValuesForPillar(state, pillarId) {
    return state.values.filter(function (v) { return v.pillarId === pillarId; });
  }
  function getGoalsByHorizon(state, horizon, pillarId) {
    return state.goals.filter(function (g) {
      if (g.horizon !== horizon) return false;
      if (pillarId && g.pillarId !== pillarId) return false;
      return true;
    });
  }
  function getProjectsForPillar(state, pillarId, activeOnly) {
    return state.projects.filter(function (p) {
      if (p.pillarId !== pillarId) return false;
      if (activeOnly && p.status !== "Active") return false;
      return true;
    });
  }
  function getProjectsForGoal(state, goalId) {
    return state.projects.filter(function (p) { return p.goalId === goalId; });
  }
  function getUnlinked2027Goals(state) {
    return state.goals.filter(function (g) {
      if (g.horizon !== "2027") return false;
      return !state.projects.some(function (p) { return p.goalId === g.id; });
    });
  }

  // Relational drag & delete helpers (splice-based)
  function moveProject(state, projectId, targetPillarId, beforeId) {
    var idx = state.projects.findIndex(function (p) { return p.id === projectId; });
    if (idx < 0) return false;
    var item = state.projects.splice(idx, 1)[0];
    if (targetPillarId && targetPillarId !== item.pillarId) {
      item.pillarId = targetPillarId;
      if (item.goalId) {
        var g = findGoal(state, item.goalId);
        if (!g || g.pillarId !== targetPillarId) item.goalId = null;
      }
    }
    if (beforeId) {
      var bIdx = state.projects.findIndex(function (p) { return p.id === beforeId; });
      if (bIdx >= 0) {
        state.projects.splice(bIdx, 0, item);
        return true;
      }
    }
    state.projects.push(item);
    return true;
  }

  function reorderProjects(state, projectId, beforeId) {
    var pr = findProject(state, projectId);
    if (!pr) return false;
    return moveProject(state, projectId, pr.pillarId, beforeId);
  }

  function moveGoal(state, goalId, targetPillarId, beforeId) {
    var idx = state.goals.findIndex(function (g) { return g.id === goalId; });
    if (idx < 0) return false;
    var item = state.goals.splice(idx, 1)[0];
    if (targetPillarId && targetPillarId !== item.pillarId) {
      item.pillarId = targetPillarId;
      var fv = getValuesForPillar(state, targetPillarId)[0];
      item.valueId = fv ? fv.id : null;
      state.projects.forEach(function (p) {
        if (p.goalId === item.id) p.pillarId = targetPillarId;
      });
    }
    if (beforeId) {
      var bIdx = state.goals.findIndex(function (g) { return g.id === beforeId; });
      if (bIdx >= 0) {
        state.goals.splice(bIdx, 0, item);
        return true;
      }
    }
    state.goals.push(item);
    return true;
  }

  function reorderGoals(state, goalId, beforeId) {
    var gl = findGoal(state, goalId);
    if (!gl) return false;
    return moveGoal(state, goalId, gl.pillarId, beforeId);
  }

  function removeProjectCleanly(state, projectId) {
    state.projects = state.projects.filter(function (p) { return p.id !== projectId; });
  }

  function removeGoalCleanly(state, goalId) {
    state.goals = state.goals.filter(function (g) { return g.id !== goalId; });
    var unlinked = 0;
    state.projects.forEach(function (p) {
      if (p.goalId === goalId) { p.goalId = null; unlinked++; }
    });
    return unlinked;
  }

  function removeValueCleanly(state, valueId) {
    state.values = state.values.filter(function (v) { return v.id !== valueId; });
    state.goals.forEach(function (g) {
      if (g.valueId === valueId) {
        var alt = getValuesForPillar(state, g.pillarId)[0];
        g.valueId = alt ? alt.id : null;
      }
    });
  }

  function removePillarCleanly(state, pillarId) {
    if (state.pillars.length <= 1) return null;
    state.pillars = state.pillars.filter(function (p) { return p.id !== pillarId; });
    var target = state.pillars[0];
    var movedValues = 0, movedGoals = 0, movedProjects = 0;
    state.values.forEach(function (v) {
      if (v.pillarId === pillarId) { v.pillarId = target.id; movedValues++; }
    });
    var targetVal = getValuesForPillar(state, target.id)[0];
    state.goals.forEach(function (g) {
      if (g.pillarId === pillarId) {
        g.pillarId = target.id;
        g.valueId = targetVal ? targetVal.id : null;
        movedGoals++;
      }
    });
    state.projects.forEach(function (p) {
      if (p.pillarId === pillarId) { p.pillarId = target.id; movedProjects++; }
    });
    state.wheelSnapshots.forEach(function (sn) {
      if (sn.scores && sn.scores[pillarId] != null) delete sn.scores[pillarId];
    });
    return {
      movedValues: movedValues,
      movedGoals: movedGoals,
      movedProjects: movedProjects,
      toPillarName: target.name
    };
  }

  global.LedgerData = {
    STORAGE_KEY: STORAGE_KEY,
    LEGACY_V5_KEY: LEGACY_V5_KEY,
    BACKUP_KEY: BACKUP_KEY,
    SCHEMA_VERSION: SCHEMA_VERSION,
    CURRENT_YEAR: CURRENT_YEAR,
    SEASONS: SEASONS,
    SWATCHES: SWATCHES,
    uid: uid,
    seasonIndex: seasonIndex,
    seasonShort: seasonShort,
    seasonFull: seasonFull,
    createDefaultState: createDefaultState,
    normaliseState: normaliseState,
    loadState: loadState,
    saveState: saveState,
    exportState: exportState,
    importState: importState,
    findPillar: findPillar,
    findValue: findValue,
    findGoal: findGoal,
    findProject: findProject,
    findEcho: findEcho,
    getValuesForPillar: getValuesForPillar,
    getGoalsByHorizon: getGoalsByHorizon,
    getProjectsForPillar: getProjectsForPillar,
    getProjectsForGoal: getProjectsForGoal,
    getUnlinked2027Goals: getUnlinked2027Goals,
    moveProject: moveProject,
    reorderProjects: reorderProjects,
    moveGoal: moveGoal,
    reorderGoals: reorderGoals,
    removeProjectCleanly: removeProjectCleanly,
    removeGoalCleanly: removeGoalCleanly,
    removeValueCleanly: removeValueCleanly,
    removePillarCleanly: removePillarCleanly
  };
})(window);
