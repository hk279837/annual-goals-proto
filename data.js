(function (global) {
  "use strict";

  const STORAGE_KEY = "ledger_v3_season_folio";

  const SEASONS = [
    { id: "s1", label: "Jan to Feb", endDate: "28 February", defaultSummary: "South Africa, Copenhagen ankle check, then skiing starts in Innsbruck." },
    { id: "s2", label: "Mar to Apr", endDate: "30 April", defaultSummary: "Ski in Innsbruck and Hintertux. Decide on L2." },
    { id: "s3", label: "May to Jun", endDate: "30 June", defaultSummary: "Marathon on 9 May if cleared, then Spain and Spanish." },
    { id: "s4", label: "Jul to Aug", endDate: "31 August", defaultSummary: "Family in England, friends, van weekends." },
    { id: "s5", label: "Sep to Oct", endDate: "31 October", defaultSummary: "Settle into the autumn path. Physio or not, decided by feel." },
    { id: "s6", label: "Nov to Dec", endDate: "31 December", defaultSummary: "Wind down, tidy money and admin, look back on the year." }
  ];

  const AREA_COLOURS = ["#3F5E4D", "#B86B4B", "#6B5B7B", "#8C6D46", "#4E6E81", "#7D5A50"];

  function uid(prefix) {
    return (prefix || "id") + "_" + Math.random().toString(36).slice(2, 9);
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createEmptyWheelMap(areas, defaultVal) {
    const map = {};
    areas.forEach(function (a) {
      map[a.id] = { score: defaultVal, why: "", quietChoice: "" };
    });
    return map;
  }

  function createDefaultDraftState() {
    const areas = [
      { id: "body", name: "Body", colour: AREA_COLOURS[0] },
      { id: "adventure", name: "Adventure", colour: AREA_COLOURS[1] },
      { id: "heart", name: "Heart", colour: AREA_COLOURS[2] },
      { id: "craft", name: "Craft & Money", colour: AREA_COLOURS[3] }
    ];

    const seasonSummaries = {};
    SEASONS.forEach(function (s) {
      seasonSummaries[s.id] = s.defaultSummary;
    });

    const stances = {
      s1: { body: "lead", adventure: "lead", heart: "steady", craft: "quiet" },
      s2: { body: "steady", adventure: "lead", heart: "steady", craft: "quiet" },
      s3: { body: "lead", adventure: "lead", heart: "steady", craft: "quiet" },
      s4: { body: "steady", adventure: "steady", heart: "lead", craft: "quiet" },
      s5: { body: "steady", adventure: "quiet", heart: "steady", craft: "lead" },
      s6: { body: "steady", adventure: "quiet", heart: "lead", craft: "lead" }
    };

    const goals = [
      {
        id: "g_sober",
        areaId: "body",
        layer: "year",
        seasonId: "s1",
        type: "ongoing",
        title: "Sober all of 2027",
        note: "Held quietly, season by season.",
        condition: "",
        hardDayVersion: "One calm evening at a time.",
        count: 0,
        target: "",
        status: "active",
        hiddenOnWallpaper: true
      },
      {
        id: "g_ankle",
        areaId: "body",
        layer: "season",
        seasonId: "s1",
        type: "ongoing",
        title: "Ankle rehab first, no rushing",
        note: "Daily physio before adding distance.",
        condition: "",
        hardDayVersion: "Five minutes of ankle mobility before coffee.",
        count: 4,
        target: 12,
        status: "active",
        hiddenOnWallpaper: false
      },
      {
        id: "g_move",
        areaId: "body",
        layer: "season",
        seasonId: "s1",
        type: "ongoing",
        title: "Move daily: run, ski, salsa",
        note: "Keep it playful.",
        condition: "",
        hardDayVersion: "A 15-minute walk outside counts.",
        count: 6,
        target: 20,
        status: "active",
        hiddenOnWallpaper: false
      },
      {
        id: "g_marathon",
        areaId: "body",
        layer: "season",
        seasonId: "s3",
        type: "conditional",
        title: "Copenhagen Marathon, 9 May",
        note: "Only if the ankle feels strong.",
        condition: "If cleared (or a half later)",
        hardDayVersion: "",
        count: 0,
        target: "",
        status: "active",
        hiddenOnWallpaper: false
      },
      {
        id: "g_body_life",
        areaId: "body",
        layer: "life",
        seasonId: "s1",
        type: "direction",
        title: "Strong, supple body well into my fifties",
        note: "",
        condition: "",
        hardDayVersion: "",
        count: 0,
        target: "",
        status: "active",
        hiddenOnWallpaper: false
      },
      {
        id: "g_ankle_check",
        areaId: "adventure",
        layer: "season",
        seasonId: "s1",
        type: "decision",
        title: "Late Jan ankle check before booking anything ski",
        note: "Decide calmly once the ankle is tested.",
        condition: "",
        hardDayVersion: "",
        count: 0,
        target: "",
        status: "active",
        hiddenOnWallpaper: false
      },
      {
        id: "g_ski",
        areaId: "adventure",
        layer: "season",
        seasonId: "s2",
        type: "marker",
        title: "Ski Feb to Apr: Innsbruck and Hintertux, BASI L1",
        note: "Enjoy the mountains, no rush.",
        condition: "",
        hardDayVersion: "",
        count: 0,
        target: "",
        status: "active",
        hiddenOnWallpaper: false
      },
      {
        id: "g_basi_l2",
        areaId: "adventure",
        layer: "season",
        seasonId: "s2",
        type: "decision",
        title: "BASI L2: decide in March",
        note: "Finishes cleanly either way once decided.",
        condition: "",
        hardDayVersion: "",
        count: 0,
        target: "",
        status: "active",
        hiddenOnWallpaper: false
      },
      {
        id: "g_spain",
        areaId: "adventure",
        layer: "season",
        seasonId: "s3",
        type: "marker",
        title: "Spain: all-in on Spanish, van for weekends",
        note: "",
        condition: "",
        hardDayVersion: "",
        count: 0,
        target: "",
        status: "active",
        hiddenOnWallpaper: false
      },
      {
        id: "g_camera",
        areaId: "adventure",
        layer: "year",
        seasonId: "s1",
        type: "direction",
        title: "Take the camera on every trip",
        note: "",
        condition: "",
        hardDayVersion: "",
        count: 0,
        target: "",
        status: "active",
        hiddenOnWallpaper: false
      },
      {
        id: "g_adv_life",
        areaId: "adventure",
        layer: "life",
        seasonId: "s1",
        type: "direction",
        title: "Spend whole seasons in mountains and by the sea",
        note: "",
        condition: "",
        hardDayVersion: "",
        count: 0,
        target: "",
        status: "active",
        hiddenOnWallpaper: false
      },
      {
        id: "g_let_in",
        areaId: "heart",
        layer: "year",
        seasonId: "s1",
        type: "direction",
        title: "Let someone in, open and unhurried",
        note: "A direction, never a score.",
        condition: "",
        hardDayVersion: "",
        count: 0,
        target: "",
        status: "active",
        hiddenOnWallpaper: false
      },
      {
        id: "g_friends",
        areaId: "heart",
        layer: "season",
        seasonId: "s1",
        type: "ongoing",
        title: "See the same friends every week",
        note: "Depth over novelty.",
        condition: "",
        hardDayVersion: "Send one honest voice note to a close friend.",
        count: 2,
        target: 4,
        status: "active",
        hiddenOnWallpaper: false
      },
      {
        id: "g_family",
        areaId: "heart",
        layer: "season",
        seasonId: "s4",
        type: "marker",
        title: "Proper time with family in England",
        note: "",
        condition: "",
        hardDayVersion: "",
        count: 0,
        target: "",
        status: "active",
        hiddenOnWallpaper: false
      },
      {
        id: "g_heart_life",
        areaId: "heart",
        layer: "life",
        seasonId: "s1",
        type: "direction",
        title: "Deep, unhurried roots with the people I love",
        note: "",
        condition: "",
        hardDayVersion: "",
        count: 0,
        target: "",
        status: "active",
        hiddenOnWallpaper: false
      },
      {
        id: "g_ai_skills",
        areaId: "craft",
        layer: "season",
        seasonId: "s1",
        type: "ongoing",
        title: "Keep AI skills sharp, 1 to 2 days a week",
        note: "Quiet tick-over while adventure leads.",
        condition: "",
        hardDayVersion: "Read or build for 20 focused minutes.",
        count: 3,
        target: 8,
        status: "active",
        hiddenOnWallpaper: false
      },
      {
        id: "g_physio",
        areaId: "craft",
        layer: "season",
        seasonId: "s5",
        type: "decision",
        title: "UK physio for Sept 2027: decide by feel",
        note: "Settle into the autumn path.",
        condition: "",
        hardDayVersion: "",
        count: 0,
        target: "",
        status: "active",
        hiddenOnWallpaper: false
      },
      {
        id: "g_cash",
        areaId: "craft",
        layer: "year",
        seasonId: "s6",
        type: "direction",
        title: "Stay cash-calm through the transition",
        note: "Wind down and tidy money in Nov to Dec.",
        condition: "",
        hardDayVersion: "",
        count: 0,
        target: "",
        status: "active",
        hiddenOnWallpaper: true
      },
      {
        id: "g_craft_life",
        areaId: "craft",
        layer: "life",
        seasonId: "s1",
        type: "direction",
        title: "Useful, independent craft with margin to breathe",
        note: "",
        condition: "",
        hardDayVersion: "",
        count: 0,
        target: "",
        status: "active",
        hiddenOnWallpaper: false
      }
    ];

    const wheels = {
      yearly: {
        "2026": {
          body: { score: 6, why: "Ankle niggle slowed running late in the year.", quietChoice: "" },
          adventure: { score: 7, why: "Good trips, ready for longer seasons.", quietChoice: "" },
          heart: { score: 6, why: "Close friends there, want more unhurried time.", quietChoice: "" },
          craft: { score: 7, why: "Big transition year, landed with clear head.", quietChoice: "" }
        },
        "2027": {
          body: { score: 7, why: "Ankle rehab first, steady daily movement.", quietChoice: "" },
          adventure: { score: 8, why: "South Africa, Alps and Spain in one year.", quietChoice: "" },
          heart: { score: 7, why: "Seeing the same friends every week.", quietChoice: "" },
          craft: { score: 6, why: "Quiet by choice while winter and spring lead.", quietChoice: "quiet_by_choice" }
        },
        "2028": {
          body: { score: 8, why: "", quietChoice: "" },
          adventure: { score: 8, why: "", quietChoice: "" },
          heart: { score: 8, why: "", quietChoice: "" },
          craft: { score: 7, why: "", quietChoice: "" }
        }
      },
      seasonal: {
        s1: {
          body: { score: 7, why: "Physio and daily movement leading.", quietChoice: "" },
          adventure: { score: 8, why: "South Africa and Alps prep.", quietChoice: "" },
          heart: { score: 7, why: "Steady weekly catch-ups.", quietChoice: "" },
          craft: { score: 5, why: "Light 1 to 2 days a week on purpose.", quietChoice: "quiet_by_choice" }
        },
        s2: {
          body: { score: 7, why: "Ski legs doing the work.", quietChoice: "" },
          adventure: { score: 9, why: "Innsbruck, Hintertux and BASI L1.", quietChoice: "" },
          heart: { score: 6, why: "Away in the mountains, keeping in touch.", quietChoice: "" },
          craft: { score: 5, why: "Ticking over quietly.", quietChoice: "quiet_by_choice" }
        },
        s3: {
          body: { score: 8, why: "Marathon if cleared, warm weather running.", quietChoice: "" },
          adventure: { score: 8, why: "Spain and van weekends.", quietChoice: "" },
          heart: { score: 7, why: "", quietChoice: "" },
          craft: { score: 5, why: "", quietChoice: "" }
        },
        s4: {
          body: { score: 7, why: "", quietChoice: "" },
          adventure: { score: 7, why: "", quietChoice: "" },
          heart: { score: 8, why: "Proper time with family in England.", quietChoice: "" },
          craft: { score: 6, why: "", quietChoice: "" }
        },
        s5: {
          body: { score: 7, why: "", quietChoice: "" },
          adventure: { score: 6, why: "", quietChoice: "" },
          heart: { score: 7, why: "", quietChoice: "" },
          craft: { score: 8, why: "Autumn path and craft leading.", quietChoice: "" }
        },
        s6: {
          body: { score: 7, why: "", quietChoice: "" },
          adventure: { score: 6, why: "", quietChoice: "" },
          heart: { score: 8, why: "", quietChoice: "" },
          craft: { score: 7, why: "Tidy money and admin.", quietChoice: "" }
        }
      },
      reflection: {
        attentionTwo: "",
        biggestLift: ""
      }
    };

    const memories = {};
    SEASONS.forEach(function (s) {
      memories[s.id] = { line: "", photoDataUrl: "", photoName: "" };
    });

    return {
      version: 3,
      onboarded: false,
      activeYear: 2027,
      activeSeasonId: "s1",
      activeLayer: "season",
      areas: areas,
      seasonSummaries: seasonSummaries,
      stances: stances,
      goals: goals,
      wheels: wheels,
      sundayCheckIns: [],
      memories: memories,
      letGo: [
        "Rushing back from injury to prove a point",
        "Treating a quiet season like falling behind",
        ""
      ],
      oneBigGoal: "",
      experiences: [],
      reflection2026: {
        proud: ["", "", ""],
        mistake: "",
        remember: "",
        puttingOff: "",
        grateful: ""
      },
      reflection2027: {
        gaveMe: "",
        moreOf: "",
        letGo: ""
      },
      pastYears: {
        "2026": {
          title: "2026 Look-back",
          note: "Transition year. Left the old role cleanly, moved out of Bergthorasgade, kept my head clear and started building what comes next."
        }
      },
      wallpaperPrefs: {
        tone: "paper",
        areasOnly: false,
        showWheel: true
      }
    };
  }

  function createBlankState() {
    const base = createDefaultDraftState();
    base.onboarded = true;
    base.areas = [
      { id: "body", name: "Body", colour: AREA_COLOURS[0] },
      { id: "adventure", name: "Adventure", colour: AREA_COLOURS[1] },
      { id: "heart", name: "Heart", colour: AREA_COLOURS[2] },
      { id: "craft", name: "Craft & Money", colour: AREA_COLOURS[3] }
    ];
    base.goals = [];
    base.letGo = ["", "", ""];
    base.wheels.yearly["2026"] = createEmptyWheelMap(base.areas, 5);
    base.wheels.yearly["2027"] = createEmptyWheelMap(base.areas, 5);
    base.wheels.yearly["2028"] = createEmptyWheelMap(base.areas, 5);
    SEASONS.forEach(function (s) {
      base.seasonSummaries[s.id] = "";
      base.wheels.seasonal[s.id] = createEmptyWheelMap(base.areas, 5);
    });
    return base;
  }

  let undoStack = [];

  function loadState() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultDraftState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.areas)) {
        return createDefaultDraftState();
      }
      return parsed;
    } catch (e) {
      return createDefaultDraftState();
    }
  }

  function saveState(state) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  function pushUndo(state, label) {
    undoStack.push({ snapshot: clone(state), label: label || "Change saved" });
    if (undoStack.length > 20) undoStack.shift();
  }

  function popUndo() {
    if (!undoStack.length) return null;
    return undoStack.pop();
  }

  function ensureAreaInMaps(state, areaId) {
    SEASONS.forEach(function (s) {
      if (!state.stances[s.id]) state.stances[s.id] = {};
      if (!state.stances[s.id][areaId]) state.stances[s.id][areaId] = "steady";
      if (!state.wheels.seasonal[s.id]) state.wheels.seasonal[s.id] = {};
      if (!state.wheels.seasonal[s.id][areaId]) {
        state.wheels.seasonal[s.id][areaId] = { score: 5, why: "", quietChoice: "" };
      }
    });
    ["2026", "2027", "2028"].forEach(function (yr) {
      if (!state.wheels.yearly[yr]) state.wheels.yearly[yr] = {};
      if (!state.wheels.yearly[yr][areaId]) {
        state.wheels.yearly[yr][areaId] = { score: 5, why: "", quietChoice: "" };
      }
    });
  }

  function exportBackupJson(state) {
    return JSON.stringify({
      exportedAt: new Date().toISOString(),
      app: "Ledger Season Folio v3",
      data: state
    }, null, 2);
  }

  function parseBackupJson(text) {
    const parsed = JSON.parse(text);
    const data = parsed && parsed.data ? parsed.data : parsed;
    if (!data || !Array.isArray(data.areas) || !Array.isArray(data.goals)) {
      throw new Error("This file does not look like a Ledger backup.");
    }
    let photoCount = 0;
    if (data.memories) {
      Object.keys(data.memories).forEach(function (k) {
        if (data.memories[k] && data.memories[k].photoDataUrl) photoCount++;
      });
    }
    return {
      data: data,
      summary: {
        year: data.activeYear || 2027,
        areas: data.areas.length,
        goals: data.goals.length,
        sundays: Array.isArray(data.sundayCheckIns) ? data.sundayCheckIns.length : 0,
        photos: photoCount
      }
    };
  }

  function compressPhotoFile(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onerror = function () { reject(new Error("Could not read photo.")); };
      reader.onload = function (ev) {
        const img = new Image();
        img.onerror = function () { reject(new Error("Could not load photo.")); };
        img.onload = function () {
          const maxDim = 720;
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round(h * (maxDim / w));
              w = maxDim;
            } else {
              w = Math.round(w * (maxDim / h));
              h = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
          resolve(dataUrl);
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  global.LedgerData = {
    STORAGE_KEY: STORAGE_KEY,
    SEASONS: SEASONS,
    AREA_COLOURS: AREA_COLOURS,
    uid: uid,
    clone: clone,
    createDefaultDraftState: createDefaultDraftState,
    createBlankState: createBlankState,
    loadState: loadState,
    saveState: saveState,
    pushUndo: pushUndo,
    popUndo: popUndo,
    ensureAreaInMaps: ensureAreaInMaps,
    exportBackupJson: exportBackupJson,
    parseBackupJson: parseBackupJson,
    compressPhotoFile: compressPhotoFile
  };
})(window);
