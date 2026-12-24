(function (global) {
  "use strict";

  const SCHEMA_VERSION = 6;
  const STORAGE_KEY = "ledger_v5_time_spine";
  const BACKUP_KEY = "ledger_v5_backup";
  const CURRENT_YEAR = 2027;
  const CURRENT_SEASON_ID = "s1";

  const YEAR_MIN = 2016;
  const YEAR_MAX = 2060;
  const ANCHOR_YEAR_MIN = 2026;
  const ANCHOR_YEAR_MAX = 2050;
  const NAV_YEAR_MIN = 2016;
  const NAV_YEAR_MAX = 2036;

  const SEASONS = [
    { id: "s1", num: 1, label: "Jan to Feb", short: "Jan-Feb", endDate: "28 Feb" },
    { id: "s2", num: 2, label: "Mar to Apr", short: "Mar-Apr", endDate: "30 Apr" },
    { id: "s3", num: 3, label: "May to Jun", short: "May-Jun", endDate: "30 Jun" },
    { id: "s4", num: 4, label: "Jul to Aug", short: "Jul-Aug", endDate: "31 Aug" },
    { id: "s5", num: 5, label: "Sep to Oct", short: "Sep-Oct", endDate: "31 Oct" },
    { id: "s6", num: 6, label: "Nov to Dec", short: "Nov-Dec", endDate: "31 Dec" }
  ];

  const SEASON_IDS = SEASONS.map(function (s) { return s.id; });
  const COMMITMENT_STATUSES = ["active", "came_true", "let_go"];
  const INTENTION_STATUSES = ["active", "done", "later", "let_go"];
  const INTENTION_HORIZONS = ["season", "year"];
  const INTENTION_TRACK_TYPES = ["tick", "ongoing", "decision", "direction"];
  const STANCES = ["lead", "steady", "quiet"];
  const TABS = ["now", "ledger", "wheel"];
  const ZOOMS = ["season", "year", "decade", "vision"];
  const COMPARE_MODES = ["none", "year", "season"];
  const WALLPAPER_TONES = ["paper", "linen"];

  // Seed links follow Harry's own cues: identity and money sit with Craft & Money, family and kindness with Heart.
  const DEFAULT_VALUES = [
    { id: "val_1", text: "My identity is not tied to my work", pillarId: "craft" },
    { id: "val_2", text: "Financially steady, never a burden on others", pillarId: "craft" },
    { id: "val_3", text: "Present and there for family", pillarId: "heart" },
    { id: "val_4", text: "Kind and generous, bringing happiness and value", pillarId: "heart" }
  ];
  const MAX_VALUES = 12;

  const SWATCHES = [
    { name: "Forest", hex: "#3F5E4D" },
    { name: "Terracotta", hex: "#B86B4B" },
    { name: "Plum", hex: "#8E5B6D" },
    { name: "Slate", hex: "#546780" },
    { name: "Ochre", hex: "#A67632" },
    { name: "Sage", hex: "#5E7A6B" },
    { name: "Clay", hex: "#9B5B52" },
    { name: "Dusk", hex: "#6A5D7B" }
  ];

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function isSunday() {
    return new Date().getDay() === 0;
  }

  function seasonKey(year, seasonId) {
    return String(year) + "-" + String(seasonId);
  }

  function getSeasonById(id) {
    return SEASONS.find(function (s) { return s.id === id; }) || SEASONS[0];
  }

  function anchorDistance(anchorYear, fromYear) {
    const target = parseInt(anchorYear, 10);
    const base = typeof fromYear === "number" ? fromYear : CURRENT_YEAR;
    if (isNaN(target)) return "";
    const diff = target - base;
    if (diff === 0) return "this year";
    if (diff === 1) return "1 year away";
    if (diff > 1) return diff + " years away";
    if (diff === -1) return "1 year ago";
    return Math.abs(diff) + " years ago";
  }

  function clampInt(val, min, max, fallback) {
    const n = parseInt(val, 10);
    if (isNaN(n)) return fallback;
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function oneOf(val, list, fallback) {
    return list.indexOf(val) >= 0 ? val : fallback;
  }

  function cleanStr(val, maxLen) {
    const s = typeof val === "string" ? val.trim() : (val == null ? "" : String(val).trim());
    return maxLen && s.length > maxLen ? s.slice(0, maxLen) : s;
  }

  function isHexColour(val) {
    return typeof val === "string" && /^#[0-9a-f]{6}$/i.test(val);
  }

  function makeId(prefix) {
    return prefix + "_" + Math.random().toString(36).slice(2, 9);
  }

  function createEmptyYearRecord() {
    return {
      opening: {
        bigGoal: "",
        bigGoalCommitmentId: "",
        mainHabit: "",
        mainHabitHardDay: "",
        experiences: []
      },
      closing: {
        proud1: "",
        proud2: "",
        proud3: "",
        mistakeLearned: "",
        rememberedExperience: "",
        keptPuttingOff: "",
        gratefulFor: "",
        letGo1: "",
        letGo2: "",
        letGo3: ""
      },
      yearLine: {
        line: "",
        milestone: "",
        photoDataUrl: ""
      }
    };
  }

  function createDefaultState() {
    const pillars = [
      { id: "body", name: "Body", colour: "#3F5E4D" },
      { id: "adventure", name: "Adventure", colour: "#B86B4B" },
      { id: "heart", name: "Heart", colour: "#8E5B6D" },
      { id: "craft", name: "Craft & Money", colour: "#546780" }
    ];

    const commitments = [
      {
        id: "c1",
        text: "Married by 40",
        anchorYear: "2034",
        pillarId: "heart",
        isPrivate: true,
        cueWord: "Home",
        status: "active",
        cameTrueYear: "",
        imageDataUrl: ""
      },
      {
        id: "c2",
        text: "Sober for good",
        anchorYear: "2027",
        pillarId: "body",
        isPrivate: true,
        cueWord: "Clear",
        status: "active",
        cameTrueYear: "",
        imageDataUrl: ""
      },
      {
        id: "c3",
        text: "A winter season on snow every year",
        anchorYear: "2030",
        pillarId: "adventure",
        isPrivate: false,
        cueWord: "Snow",
        status: "active",
        cameTrueYear: "",
        imageDataUrl: ""
      },
      {
        id: "c4",
        text: "Independent work that funds a free life",
        anchorYear: "2029",
        pillarId: "craft",
        isPrivate: false,
        cueWord: "Craft",
        status: "active",
        cameTrueYear: "",
        imageDataUrl: ""
      }
    ];

    const intentions = [
      {
        id: "i1",
        title: "Ankle rehab first, no rushing",
        pillarId: "body",
        horizon: "season",
        year: 2027,
        seasonId: "s1",
        commitmentId: "c2",
        status: "active",
        count: 6,
        hardDay: "5 minutes of ankle mobility on the bedroom floor",
        condition: "Before booking anything heavy on snow",
        privateOnLockScreen: false
      },
      {
        id: "i2",
        title: "Sober all of 2027",
        pillarId: "body",
        horizon: "year",
        year: 2027,
        seasonId: "s1",
        commitmentId: "c2",
        status: "active",
        count: 14,
        hardDay: "Order sparkling water and leave early if tired",
        condition: "",
        privateOnLockScreen: true
      },
      {
        id: "i3",
        title: "See the same friends every week",
        pillarId: "heart",
        horizon: "season",
        year: 2027,
        seasonId: "s1",
        commitmentId: "c1",
        status: "active",
        count: 3,
        hardDay: "Send one voice note to a close friend",
        condition: "",
        privateOnLockScreen: false
      },
      {
        id: "i4",
        title: "Keep AI skills sharp, 1 to 2 days a week",
        pillarId: "craft",
        horizon: "season",
        year: 2027,
        seasonId: "s1",
        commitmentId: "c4",
        status: "active",
        count: 4,
        hardDay: "20 minutes reading or testing one small idea",
        condition: "",
        privateOnLockScreen: false
      },
      {
        id: "i5",
        title: "Ski Innsbruck and Hintertux, BASI L1 (decide L2 in March)",
        pillarId: "adventure",
        horizon: "season",
        year: 2027,
        seasonId: "s2",
        commitmentId: "c3",
        status: "active",
        count: 0,
        hardDay: "Review ski notes and stretch calves for 10 minutes",
        condition: "Cleared by ankle check",
        privateOnLockScreen: false
      },
      {
        id: "i6",
        title: "Copenhagen Marathon on 9 May if cleared, or a half later",
        pillarId: "body",
        horizon: "season",
        year: 2027,
        seasonId: "s3",
        commitmentId: "c2",
        status: "later",
        count: 0,
        hardDay: "Easy 15 minute walk or jog",
        condition: "Only if ankle feels ready",
        privateOnLockScreen: false
      },
      {
        id: "i7",
        title: "Spain: all-in on Spanish and van weekends",
        pillarId: "adventure",
        horizon: "season",
        year: 2027,
        seasonId: "s3",
        commitmentId: "c3",
        status: "later",
        count: 0,
        hardDay: "10 minutes of Spanish listening over coffee",
        condition: "",
        privateOnLockScreen: false
      },
      {
        id: "i8",
        title: "Let someone in, open and unhurried",
        pillarId: "heart",
        horizon: "year",
        year: 2027,
        seasonId: "s1",
        commitmentId: "c1",
        status: "active",
        count: 1,
        hardDay: "Stay present and curious in one real conversation",
        condition: "",
        privateOnLockScreen: true
      },
      {
        id: "i9",
        title: "Proper time with family in England",
        pillarId: "heart",
        horizon: "season",
        year: 2027,
        seasonId: "s4",
        commitmentId: "c1",
        status: "later",
        count: 0,
        hardDay: "Call Mum or Dad for 10 minutes",
        condition: "",
        privateOnLockScreen: false
      },
      {
        id: "i10",
        title: "Stay cash-calm through the transition",
        pillarId: "craft",
        horizon: "year",
        year: 2027,
        seasonId: "s1",
        commitmentId: "c4",
        status: "active",
        count: 2,
        hardDay: "Check runway once and close the tab",
        condition: "",
        privateOnLockScreen: false
      },
      {
        id: "i11",
        title: "UK physio for Sept 2027: decide by feel",
        pillarId: "craft",
        horizon: "season",
        year: 2027,
        seasonId: "s5",
        commitmentId: "c4",
        status: "later",
        count: 0,
        hardDay: "Write three honest lines on how the path feels",
        condition: "",
        privateOnLockScreen: false
      },
      {
        id: "i12",
        title: "Take the camera on every trip",
        pillarId: "adventure",
        horizon: "year",
        year: 2027,
        seasonId: "s1",
        commitmentId: "c3",
        status: "active",
        count: 3,
        hardDay: "Take three unhurried frames on a walk",
        condition: "",
        privateOnLockScreen: false
      }
    ];

    const seasons = {
      "2027-s1": {
        summary: "South Africa, ankle rehab, then skiing starts in Innsbruck.",
        stances: { body: "lead", adventure: "lead", heart: "steady", craft: "steady" },
        stanceWhy: {
          body: "Rehab first so the rest of the year opens up.",
          adventure: "South Africa and early snow.",
          heart: "Keep seeing the same close friends.",
          craft: "Light rhythm, 1 to 2 days a week."
        },
        wheel: { body: 7, adventure: 8, heart: 6, craft: 6 },
        wheelReflection: {
          attentionTwo: "Heart and Craft & Money",
          biggestImpact: "Body: a strong, pain-free ankle unlocks running, skiing, and calm energy."
        },
        memory: { line: "", photoDataUrl: "" }
      },
      "2027-s2": {
        summary: "Ski in Innsbruck and Hintertux. Decide on BASI L2.",
        stances: { body: "steady", adventure: "lead", heart: "steady", craft: "quiet" },
        stanceWhy: {},
        wheel: { body: 7, adventure: 9, heart: 6, craft: 5 },
        wheelReflection: { attentionTwo: "", biggestImpact: "" },
        memory: { line: "", photoDataUrl: "" }
      },
      "2027-s3": {
        summary: "Copenhagen Marathon on 9 May if cleared, then Spain and Spanish.",
        stances: { body: "lead", adventure: "lead", heart: "steady", craft: "steady" },
        stanceWhy: {},
        wheel: { body: 8, adventure: 8, heart: 6, craft: 6 },
        wheelReflection: { attentionTwo: "", biggestImpact: "" },
        memory: { line: "", photoDataUrl: "" }
      },
      "2027-s4": {
        summary: "Family in England, friends, van weekends.",
        stances: { body: "steady", adventure: "steady", heart: "lead", craft: "quiet" },
        stanceWhy: {},
        wheel: { body: 7, adventure: 7, heart: 8, craft: 5 },
        wheelReflection: { attentionTwo: "", biggestImpact: "" },
        memory: { line: "", photoDataUrl: "" }
      },
      "2027-s5": {
        summary: "Settle into the autumn path. Physio or not, decided by feel.",
        stances: { body: "steady", adventure: "quiet", heart: "steady", craft: "lead" },
        stanceWhy: {},
        wheel: { body: 7, adventure: 6, heart: 7, craft: 8 },
        wheelReflection: { attentionTwo: "", biggestImpact: "" },
        memory: { line: "", photoDataUrl: "" }
      },
      "2027-s6": {
        summary: "Wind down, tidy money and admin, look back on the year.",
        stances: { body: "steady", adventure: "quiet", heart: "lead", craft: "steady" },
        stanceWhy: {},
        wheel: { body: 7, adventure: 6, heart: 8, craft: 7 },
        wheelReflection: { attentionTwo: "", biggestImpact: "" },
        memory: { line: "", photoDataUrl: "" }
      }
    };

    const y2026 = createEmptyYearRecord();
    y2026.yearLine.line = "Closing 2026 and clearing space for a calmer 2027.";
    y2026.closing.gratefulFor = "Good friends, family in England, and the freedom to choose what comes next.";

    const y2027 = createEmptyYearRecord();
    y2027.opening = {
      bigGoal: "Rebuild a strong body, ski a real winter, and stay sober and unhurried.",
      bigGoalCommitmentId: "c2",
      mainHabit: "Move daily: physio, run, ski, or salsa",
      mainHabitHardDay: "5 minutes of ankle physio and a 10 minute walk",
      experiences: [
        "South Africa with the camera",
        "Innsbruck and Hintertux ski season",
        "Spain van weekends and speaking Spanish",
        "Unhurried weeks with family in England"
      ]
    };

    const years = {
      "2026": y2026,
      "2027": y2027
    };

    return {
      version: 6,
      values: DEFAULT_VALUES.map(function (v) { return { id: v.id, text: v.text, pillarId: v.pillarId }; }),
      pillars: pillars,
      commitments: commitments,
      intentions: intentions,
      moves: [],
      todayChoice: { dateStr: todayStr(), intentionId: "i1" },
      years: years,
      seasons: seasons,
      yearWheel: {
        "2026": { body: 5, adventure: 6, heart: 5, craft: 7 },
        "2027": { body: 7, adventure: 8, heart: 6, craft: 6 },
        "2028": { body: 8, adventure: 8, heart: 8, craft: 8 }
      },
      sundayCheckins: [],
      echoGratitude: {},
      ui: {
        activeTab: "now",
        cursorYear: CURRENT_YEAR,
        cursorSeasonId: CURRENT_SEASON_ID,
        ledgerZoom: "season",
        pillarFocus: "all",
        commitmentRotationIndex: 0,
        showWholeVision: isSunday(),
        yearTurnDismissed: false,
        iosHintDismissed: false,
        wheelCompareMode: "none",
        wheelCompareTarget: "2026",
        selectedWheelPillarId: "body",
        wheelEditOpen: false,
        wallpaperPrefs: {
          tone: "paper",
          showWheel: true,
          showCommitment: true,
          commitmentId: "c1",
          showSeasonIntentions: true
        }
      }
    };
  }

  

  function normaliseYearRecord(raw, commitmentIds) {
    const base = createEmptyYearRecord();
    if (!raw || typeof raw !== "object") return base;
    const ro = raw.opening && typeof raw.opening === "object" ? raw.opening : {};
    const rc = raw.closing && typeof raw.closing === "object" ? raw.closing : {};
    const rl = raw.yearLine && typeof raw.yearLine === "object" ? raw.yearLine : {};
    const bigComId = cleanStr(ro.bigGoalCommitmentId, 60);
    const exps = Array.isArray(ro.experiences)
      ? ro.experiences.map(function (x) { return cleanStr(x, 160); }).filter(Boolean).slice(0, 12)
      : [];
    return {
      opening: {
        bigGoal: cleanStr(ro.bigGoal, 300),
        bigGoalCommitmentId: commitmentIds.has(bigComId) ? bigComId : "",
        mainHabit: cleanStr(ro.mainHabit, 160),
        mainHabitHardDay: cleanStr(ro.mainHabitHardDay, 160),
        experiences: exps
      },
      closing: {
        proud1: cleanStr(rc.proud1, 240),
        proud2: cleanStr(rc.proud2, 240),
        proud3: cleanStr(rc.proud3, 240),
        mistakeLearned: cleanStr(rc.mistakeLearned, 240),
        rememberedExperience: cleanStr(rc.rememberedExperience, 240),
        keptPuttingOff: cleanStr(rc.keptPuttingOff, 240),
        gratefulFor: cleanStr(rc.gratefulFor, 240),
        letGo1: cleanStr(rc.letGo1, 240),
        letGo2: cleanStr(rc.letGo2, 240),
        letGo3: cleanStr(rc.letGo3, 240)
      },
      yearLine: {
        line: cleanStr(rl.line, 240),
        milestone: cleanStr(rl.milestone, 160),
        photoDataUrl: typeof rl.photoDataUrl === "string" && rl.photoDataUrl.indexOf("data:image/") === 0 ? rl.photoDataUrl : ""
      }
    };
  }

  function normaliseAttentionTwo(val, pillars, pillarIds) {
    if (Array.isArray(val)) {
      const seen = new Set();
      const out = [];
      val.forEach(function (id) {
        if (typeof id === "string" && pillarIds.has(id) && !seen.has(id) && out.length < 2) {
          seen.add(id);
          out.push(id);
        }
      });
      return out;
    }
    if (typeof val === "string" && val.trim()) {
      const lower = val.toLowerCase();
      const matched = [];
      pillars.forEach(function (p) {
        if (matched.length < 2 && lower.indexOf(p.name.toLowerCase()) >= 0) {
          matched.push(p.id);
        }
      });
      return matched;
    }
    return [];
  }

  function normaliseSeasonRecord(raw, pillars, pillarIds) {
    const wheel = {};
    const stances = {};
    const stanceWhy = {};
    const rawWheel = raw && raw.wheel && typeof raw.wheel === "object" ? raw.wheel : {};
    const rawStances = raw && raw.stances && typeof raw.stances === "object" ? raw.stances : {};
    const rawWhy = raw && raw.stanceWhy && typeof raw.stanceWhy === "object" ? raw.stanceWhy : {};

    pillars.forEach(function (p) {
      wheel[p.id] = clampInt(rawWheel[p.id], 1, 10, 5);
      stances[p.id] = oneOf(rawStances[p.id], STANCES, "steady");
      if (typeof rawWhy[p.id] === "string" && rawWhy[p.id].trim()) {
        stanceWhy[p.id] = cleanStr(rawWhy[p.id], 200);
      }
    });

    const rw = raw && raw.wheelReflection && typeof raw.wheelReflection === "object" ? raw.wheelReflection : {};
    const attentionTwo = normaliseAttentionTwo(rw.attentionTwo, pillars, pillarIds);
    let biggestImpactPillarId = cleanStr(rw.biggestImpactPillarId, 60);
    if (!pillarIds.has(biggestImpactPillarId)) biggestImpactPillarId = "";
    const biggestImpact = cleanStr(rw.biggestImpact, 280);

    const rm = raw && raw.memory && typeof raw.memory === "object" ? raw.memory : {};
    return {
      summary: raw ? cleanStr(raw.summary, 280) : "",
      stances: stances,
      stanceWhy: stanceWhy,
      wheel: wheel,
      wheelReflection: {
        attentionTwo: attentionTwo,
        biggestImpactPillarId: biggestImpactPillarId,
        biggestImpact: biggestImpact
      },
      memory: {
        line: cleanStr(rm.line, 240),
        photoDataUrl: typeof rm.photoDataUrl === "string" && rm.photoDataUrl.indexOf("data:image/") === 0 ? rm.photoDataUrl : ""
      }
    };
  }

  // Stable order: items with a numeric order sort by it (keeping array order on ties);
  // items without one keep their array position after the ordered ones.
  function sortAndIndexByOrder(list) {
    const decorated = list.map(function (item, idx) { return { item: item, idx: idx }; });
    decorated.sort(function (a, b) {
      const ao = a.item.order;
      const bo = b.item.order;
      if (ao == null && bo == null) return a.idx - b.idx;
      if (ao == null) return 1;
      if (bo == null) return -1;
      if (ao !== bo) return ao - bo;
      return a.idx - b.idx;
    });
    list.length = 0;
    decorated.forEach(function (e, idx) {
      e.item.order = idx;
      list.push(e.item);
    });
    return list;
  }

  function reindexOrder(list) {
    list.forEach(function (item, idx) { item.order = idx; });
    return list;
  }

  // Reorder a visible subset of a list in place, leaving every other item where it is.
  function reorderSubset(list, orderedIds) {
    const idSet = new Set(orderedIds);
    const byId = {};
    list.forEach(function (item) { byId[item.id] = item; });
    const queue = orderedIds.filter(function (id) { return !!byId[id]; });
    for (let i = 0; i < list.length; i++) {
      if (idSet.has(list[i].id) && queue.length > 0) {
        list[i] = byId[queue.shift()];
      }
    }
    return reindexOrder(list);
  }

  function reorderCommitments(state, orderedIds) {
    return reorderSubset(state.commitments, orderedIds);
  }

  function reorderIntentions(state, orderedIds) {
    return reorderSubset(state.intentions, orderedIds);
  }

  function reorderValues(state, orderedIds) {
    return reorderSubset(state.values, orderedIds);
  }

  function removeValueCleanly(state, valueId) {
    if (!state || !Array.isArray(state.values)) return false;
    const before = state.values.length;
    state.values = state.values.filter(function (v) { return v.id !== valueId; });
    if (state.values.length === before) return false;
    state.commitments.forEach(function (c) {
      if (c.valueId === valueId) c.valueId = "";
    });
    reindexOrder(state.values);
    return true;
  }

  function removeIntentionCleanly(state, intentionId) {
    if (!state || !Array.isArray(state.intentions)) return false;
    const before = state.intentions.length;
    state.intentions = state.intentions.filter(function (i) { return i.id !== intentionId; });
    if (state.intentions.length === before) return false;
    if (state.todayChoice && state.todayChoice.intentionId === intentionId) state.todayChoice.intentionId = "";
    state.moves = (state.moves || []).filter(function (m) { return m.intentionId !== intentionId; });
    reindexOrder(state.intentions);
    return true;
  }

  function reorderWhoLines(state, orderedIndexes) {
    const src = Array.isArray(state.whoIWantToBe) ? state.whoIWantToBe : [];
    const next = [];
    orderedIndexes.forEach(function (i) {
      if (typeof src[i] === "string" && next.length < src.length) next.push(src[i]);
    });
    if (next.length === src.length) state.whoIWantToBe = next;
    return state.whoIWantToBe;
  }

  // Move an intention before beforeId (or to the end), optionally re-linking it to a Commitment.
  function moveIntention(state, intentionId, opts) {
    const options = opts || {};
    const list = state.intentions;
    const from = list.findIndex(function (i) { return i.id === intentionId; });
    if (from < 0) return false;
    const item = list.splice(from, 1)[0];
    if (options.commitmentId !== undefined) {
      const ok = options.commitmentId === "" || state.commitments.some(function (c) { return c.id === options.commitmentId; });
      item.commitmentId = ok ? options.commitmentId : "";
    }
    if (options.seasonId && SEASON_IDS.indexOf(options.seasonId) >= 0) {
      item.seasonId = options.seasonId;
      item.horizon = "season";
      if (typeof options.year === "number") item.year = options.year;
    } else if (options.horizon === "year") {
      item.horizon = "year";
      item.seasonId = "s1";
      if (typeof options.year === "number") item.year = options.year;
    }
    let to = options.beforeId ? list.findIndex(function (i) { return i.id === options.beforeId; }) : -1;
    if (to < 0) to = list.length;
    list.splice(to, 0, item);
    reindexOrder(list);
    return true;
  }

  function normaliseState(raw) {
    try {
      if (!raw || typeof raw !== "object" || !Array.isArray(raw.pillars) || raw.pillars.length < 1) {
        return normaliseState(createDefaultState());
      }

      const def = createDefaultState();


      // 1. Pillars (1 to 8, unique ids)
      const seenPillars = new Set();
      const pillars = [];
      raw.pillars.forEach(function (p, idx) {
        if (!p || typeof p !== "object" || pillars.length >= 8) return;
        let id = cleanStr(p.id, 40);
        if (!id || seenPillars.has(id)) id = makeId("pil");
        seenPillars.add(id);
        const name = cleanStr(p.name, 28) || "Pillar";
        const colour = isHexColour(p.colour) ? p.colour : SWATCHES[idx % SWATCHES.length].hex;
        pillars.push({
          id: id,
          name: name,
          colour: colour,
          order: typeof p.order === "number" && isFinite(p.order) ? p.order : null
        });
      });
      if (pillars.length < 1) return normaliseState(def);
      sortAndIndexByOrder(pillars);

      const pillarIds = new Set(pillars.map(function (p) { return p.id; }));
      const fallbackPillarId = pillars[0].id;

      // 1b. Values (Who I want to be), migrating legacy whoIWantToBe string arrays with no data loss
      const values = [];
      const seenVal = new Set();
      let rawValues = null;
      if (Array.isArray(raw.values)) {
        rawValues = raw.values;
      } else if (Array.isArray(raw.whoIWantToBe)) {
        rawValues = raw.whoIWantToBe.map(function (line, idx) {
          if (line && typeof line === "object") return line;
          return { id: "val_" + (idx + 1), text: line, pillarId: "" };
        });
      }
      if (rawValues === null) {
        rawValues = DEFAULT_VALUES.map(function (v) { return { id: v.id, text: v.text, pillarId: v.pillarId }; });
      }
      rawValues.forEach(function (v, idx) {
        if (values.length >= MAX_VALUES) return;
        const isObj = v && typeof v === "object";
        const text = cleanStr(isObj ? v.text : v, 140);
        if (!text) return;
        let id = isObj ? cleanStr(v.id, 40) : "";
        if (!id || seenVal.has(id)) id = "val_" + (idx + 1);
        while (seenVal.has(id)) id = makeId("val");
        seenVal.add(id);
        const pid = isObj && typeof v.pillarId === "string" && pillarIds.has(v.pillarId) ? v.pillarId : "";
        values.push({
          id: id,
          text: text,
          pillarId: pid,
          order: isObj && typeof v.order === "number" && isFinite(v.order) ? v.order : null
        });
      });
      sortAndIndexByOrder(values);
      const valueIds = new Set(values.map(function (v) { return v.id; }));

      // 2. Commitments
      const seenCom = new Set();
      const commitments = [];
      if (Array.isArray(raw.commitments)) {
        raw.commitments.forEach(function (c) {
          if (!c || typeof c !== "object") return;
          const text = cleanStr(c.text, 120);
          if (!text) return;
          let id = cleanStr(c.id, 40);
          if (!id || seenCom.has(id)) id = makeId("com");
          seenCom.add(id);
          const status = oneOf(c.status, COMMITMENT_STATUSES, "active");
          const isPrivate = !!c.isPrivate;
          const cameTrueYear = status === "came_true"
            ? String(clampInt(c.cameTrueYear, YEAR_MIN, YEAR_MAX, CURRENT_YEAR))
            : "";
          commitments.push({
            id: id,
            text: text,
            anchorYear: String(clampInt(c.anchorYear, ANCHOR_YEAR_MIN, YEAR_MAX, 2034)),
            pillarId: pillarIds.has(c.pillarId) ? c.pillarId : fallbackPillarId,
            valueId: valueIds.has(c.valueId) ? c.valueId : "",
            isPrivate: isPrivate,
            cueWord: isPrivate ? cleanStr(c.cueWord, 24) : "",
            status: status,
            cameTrueYear: cameTrueYear,
            order: typeof c.order === "number" && isFinite(c.order) ? c.order : null,
            imageDataUrl: typeof c.imageDataUrl === "string" && c.imageDataUrl.indexOf("data:image/") === 0 ? c.imageDataUrl : ""
          });
        });
      }
      sortAndIndexByOrder(commitments);
      const commitmentIds = new Set(commitments.map(function (c) { return c.id; }));

      // 3. Intentions
      const seenInt = new Set();
      const intentions = [];
      if (Array.isArray(raw.intentions)) {
        raw.intentions.forEach(function (i) {
          if (!i || typeof i !== "object") return;
          const title = cleanStr(i.title, 140);
          if (!title) return;
          let id = cleanStr(i.id, 40);
          if (!id || seenInt.has(id)) id = makeId("int");
          seenInt.add(id);
          const horizon = oneOf(i.horizon, INTENTION_HORIZONS, "season");
          const year = clampInt(i.year, YEAR_MIN, YEAR_MAX, CURRENT_YEAR);
          const seasonId = horizon === "year" ? "s1" : oneOf(i.seasonId, SEASON_IDS, CURRENT_SEASON_ID);
          const status = oneOf(i.status, INTENTION_STATUSES, "active");
          const count = clampInt(i.count, 0, 999, 0);
          const inferredTrack = i.trackType
            ? oneOf(i.trackType, INTENTION_TRACK_TYPES, "ongoing")
            : (count > 0 || cleanStr(i.hardDay, 10) ? "ongoing" : "tick");
          intentions.push({
            id: id,
            title: title,
            pillarId: pillarIds.has(i.pillarId) ? i.pillarId : fallbackPillarId,
            horizon: horizon,
            year: year,
            seasonId: seasonId,
            commitmentId: commitmentIds.has(i.commitmentId) ? i.commitmentId : "",
            status: status,
            trackType: inferredTrack,
            count: count,
            hardDay: cleanStr(i.hardDay, 160),
            condition: cleanStr(i.condition, 160),
            privateOnLockScreen: !!i.privateOnLockScreen,
            order: typeof i.order === "number" && isFinite(i.order) ? i.order : null
          });
        });
      }

      sortAndIndexByOrder(intentions);

      // 4. Years
      const years = {};
      if (raw.years && typeof raw.years === "object") {
        Object.keys(raw.years).forEach(function (k) {
          if (/^\d{4}$/.test(k)) {
            years[k] = normaliseYearRecord(raw.years[k], commitmentIds);
          }
        });
      }

      // 5. Seasons
      const seasons = {};
      if (raw.seasons && typeof raw.seasons === "object") {
        Object.keys(raw.seasons).forEach(function (k) {
          if (/^\d{4}-s[1-6]$/.test(k)) {
            seasons[k] = normaliseSeasonRecord(raw.seasons[k], pillars, pillarIds);
          }
        });
      }

      // 6. YearWheel
      const yearWheel = {};
      if (raw.yearWheel && typeof raw.yearWheel === "object") {
        Object.keys(raw.yearWheel).forEach(function (k) {
          if (!/^\d{4}$/.test(k)) return;
          const src = raw.yearWheel[k];
          if (!src || typeof src !== "object") return;
          const clean = {};
          pillars.forEach(function (p) {
            if (src[p.id] != null) clean[p.id] = clampInt(src[p.id], 1, 10, 5);
          });
          yearWheel[k] = clean;
        });
      }

      // 7. Moves
      const moves = [];
      if (Array.isArray(raw.moves)) {
        raw.moves.slice(-500).forEach(function (m) {
          if (!m || typeof m !== "object") return;
          moves.push({
            id: cleanStr(m.id, 40) || makeId("mov"),
            dateStr: cleanStr(m.dateStr, 20) || todayStr(),
            intentionId: cleanStr(m.intentionId, 40),
            note: cleanStr(m.note, 200)
          });
        });
      }

      // 8. Sunday check-ins (max 104)
      const sundayCheckins = [];
      if (Array.isArray(raw.sundayCheckins)) {
        raw.sundayCheckins.slice(0, 104).forEach(function (s) {
          if (!s || typeof s !== "object") return;
          sundayCheckins.push({
            id: cleanStr(s.id, 40) || makeId("sun"),
            dateStr: cleanStr(s.dateStr, 20) || todayStr(),
            litUp: cleanStr(s.litUp, 400),
            drained: cleanStr(s.drained, 400),
            sawTwice: cleanStr(s.sawTwice, 200)
          });
        });
      }

      // 9. Echo gratitude
      const echoGratitude = {};
      if (raw.echoGratitude && typeof raw.echoGratitude === "object") {
        Object.keys(raw.echoGratitude).forEach(function (k) {
          if (/^\d{4}$/.test(k)) echoGratitude[k] = cleanStr(raw.echoGratitude[k], 280);
        });
      }

      // 10. todayChoice + UI + wallpaperPrefs (exact keys matching createDefaultState)
      const rtc = raw.todayChoice && typeof raw.todayChoice === "object" ? raw.todayChoice : {};
      const todayChoice = {
        dateStr: cleanStr(rtc.dateStr, 20) || todayStr(),
        intentionId: intentions.some(function (i) { return i.id === rtc.intentionId; }) ? rtc.intentionId : ""
      };

      const rui = raw.ui && typeof raw.ui === "object" ? raw.ui : {};
      const rwp = rui.wallpaperPrefs && typeof rui.wallpaperPrefs === "object" ? rui.wallpaperPrefs : {};
      const firstActiveCom = commitments.find(function (c) { return c.status === "active"; }) || commitments[0];
      const wpComId = commitmentIds.has(rwp.commitmentId)
        ? rwp.commitmentId
        : (firstActiveCom ? firstActiveCom.id : "");

      const ui = {
        activeTab: oneOf(rui.activeTab, TABS, "now"),
        cursorYear: clampInt(rui.cursorYear, YEAR_MIN, YEAR_MAX, CURRENT_YEAR),
        cursorSeasonId: oneOf(rui.cursorSeasonId, SEASON_IDS, CURRENT_SEASON_ID),
        ledgerZoom: oneOf(rui.ledgerZoom, ZOOMS, "season"),
        pillarFocus: rui.pillarFocus === "all" || pillarIds.has(rui.pillarFocus) ? rui.pillarFocus : "all",
        commitmentRotationIndex: clampInt(rui.commitmentRotationIndex, 0, Math.max(0, commitments.length - 1), 0),
        showWholeVision: rui.showWholeVision !== undefined ? !!rui.showWholeVision : isSunday(),
        yearTurnDismissed: !!rui.yearTurnDismissed,
        iosHintDismissed: !!rui.iosHintDismissed,
        wheelCompareMode: oneOf(rui.wheelCompareMode, COMPARE_MODES, "none"),
        wheelCompareTarget: cleanStr(rui.wheelCompareTarget, 10) || "2026",
        selectedWheelPillarId: pillarIds.has(rui.selectedWheelPillarId) ? rui.selectedWheelPillarId : fallbackPillarId,
        wheelEditOpen: !!rui.wheelEditOpen,
        wallpaperPrefs: {
          tone: oneOf(rwp.tone, WALLPAPER_TONES, "paper"),
          showWheel: rwp.showWheel !== undefined ? !!rwp.showWheel : true,
          showCommitment: rwp.showCommitment !== undefined ? !!rwp.showCommitment : true,
          commitmentId: wpComId,
          showSeasonIntentions: rwp.showSeasonIntentions !== undefined ? !!rwp.showSeasonIntentions : true
        }
      };

      const normalised = {
        version: SCHEMA_VERSION,
        ownerName: cleanStr(raw.ownerName, 60) || "Harry",
        values: values,
        pillars: pillars,
        commitments: commitments,
        intentions: intentions,
        moves: moves,
        todayChoice: todayChoice,
        years: years,
        seasons: seasons,
        yearWheel: yearWheel,
        sundayCheckins: sundayCheckins,
        echoGratitude: echoGratitude,
        ui: ui
      };

      // Ensure active cursor year & season exist
      ensureYear(normalised, normalised.ui.cursorYear);
      ensureSeason(normalised, normalised.ui.cursorYear, normalised.ui.cursorSeasonId);
      return normalised;
    } catch (e) {
      return createDefaultState();
    }
  }

  function loadState() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.pillars) && parsed.pillars.length >= 1) {
          return normaliseState(parsed);
        }
      }
    } catch (e) {
      // Fall back to default state cleanly
    }
    const fresh = normaliseState(createDefaultState());
    saveState(fresh);
    return fresh;
  }

  function saveState(state) {
    try {
      const clean = normaliseState(state);
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      return true;
    } catch (e) {
      return false;
    }
  }

  function importState(raw) {
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.pillars) || raw.pillars.length < 1) {
      return { ok: false, error: "That file could not be read, so nothing changed." };
    }
    try {
      const prev = global.localStorage.getItem(STORAGE_KEY);
      if (prev) {
        global.localStorage.setItem(BACKUP_KEY, JSON.stringify({
          savedAt: new Date().toISOString(),
          data: JSON.parse(prev)
        }));
      }
    } catch (e) {
      // Backup best-effort only
    }
    const clean = normaliseState(raw);
    const saved = saveState(clean);
    if (!saved) {
      return { ok: false, error: "Not saved, storage is full." };
    }
    return { ok: true, state: clean };
  }

  function removePillarCleanly(state, pillarId, fallbackId) {
    if (!state || !Array.isArray(state.pillars) || state.pillars.length <= 1) return false;
    const remaining = state.pillars.filter(function (p) { return p.id !== pillarId; });
    if (remaining.length === state.pillars.length) return false;
    const targetId = remaining.some(function (p) { return p.id === fallbackId; }) ? fallbackId : remaining[0].id;

    state.pillars = remaining;
    state.commitments.forEach(function (c) {
      if (c.pillarId === pillarId) c.pillarId = targetId;
    });
    state.intentions.forEach(function (i) {
      if (i.pillarId === pillarId) i.pillarId = targetId;
    });
    Object.keys(state.seasons).forEach(function (k) {
      const s = state.seasons[k];
      if (!s) return;
      if (s.wheel) delete s.wheel[pillarId];
      if (s.stances) delete s.stances[pillarId];
      if (s.stanceWhy) delete s.stanceWhy[pillarId];
      if (s.wheelReflection) {
        if (Array.isArray(s.wheelReflection.attentionTwo)) {
          s.wheelReflection.attentionTwo = s.wheelReflection.attentionTwo.filter(function (id) { return id !== pillarId; });
        }
        if (s.wheelReflection.biggestImpactPillarId === pillarId) {
          s.wheelReflection.biggestImpactPillarId = "";
        }
      }
    });
    Object.keys(state.yearWheel).forEach(function (k) {
      if (state.yearWheel[k]) delete state.yearWheel[k][pillarId];
    });
    (state.values || []).forEach(function (v) {
      if (v.pillarId === pillarId) v.pillarId = "";
    });
    if (state.ui.pillarFocus === pillarId) state.ui.pillarFocus = "all";
    if (state.ui.selectedWheelPillarId === pillarId) state.ui.selectedWheelPillarId = targetId;
    return true;
  }

  function removeCommitmentCleanly(state, commitmentId) {
    if (!state || !Array.isArray(state.commitments)) return false;
    const before = state.commitments.length;
    state.commitments = state.commitments.filter(function (c) { return c.id !== commitmentId; });
    if (state.commitments.length === before) return false;

    state.intentions.forEach(function (i) {
      if (i.commitmentId === commitmentId) i.commitmentId = "";
    });
    Object.keys(state.years).forEach(function (k) {
      const y = state.years[k];
      if (y && y.opening && y.opening.bigGoalCommitmentId === commitmentId) {
        y.opening.bigGoalCommitmentId = "";
      }
    });
    if (state.ui && state.ui.wallpaperPrefs && state.ui.wallpaperPrefs.commitmentId === commitmentId) {
      const firstActive = state.commitments.find(function (c) { return c.status === "active"; }) || state.commitments[0];
      state.ui.wallpaperPrefs.commitmentId = firstActive ? firstActive.id : "";
    }
    return true;
  }

  function ensureYear(state, year) {
    const key = String(clampInt(year, YEAR_MIN, YEAR_MAX, CURRENT_YEAR));
    if (!state.years[key]) {
      state.years[key] = createEmptyYearRecord();
    }
    return state.years[key];
  }

  function ensureSeason(state, year, seasonId) {
    const safeYear = clampInt(year, YEAR_MIN, YEAR_MAX, CURRENT_YEAR);
    const safeSeason = oneOf(seasonId, SEASON_IDS, CURRENT_SEASON_ID);
    const key = seasonKey(safeYear, safeSeason);
    const pillarIds = new Set(state.pillars.map(function (p) { return p.id; }));
    if (!state.seasons[key]) {
      state.seasons[key] = normaliseSeasonRecord(null, state.pillars, pillarIds);
    } else {
      state.pillars.forEach(function (p) {
        if (typeof state.seasons[key].wheel[p.id] !== "number") {
          state.seasons[key].wheel[p.id] = 5;
        }
        if (!state.seasons[key].stances[p.id]) {
          state.seasons[key].stances[p.id] = "steady";
        }
      });
      if (!state.seasons[key].wheelReflection || typeof state.seasons[key].wheelReflection !== "object") {
        state.seasons[key].wheelReflection = { attentionTwo: [], biggestImpactPillarId: "", biggestImpact: "" };
      }
      if (!Array.isArray(state.seasons[key].wheelReflection.attentionTwo)) {
        state.seasons[key].wheelReflection.attentionTwo = normaliseAttentionTwo(
          state.seasons[key].wheelReflection.attentionTwo,
          state.pillars,
          pillarIds
        );
      }
      if (typeof state.seasons[key].wheelReflection.biggestImpactPillarId !== "string") {
        state.seasons[key].wheelReflection.biggestImpactPillarId = "";
      }
    }
    return state.seasons[key];
  }

  global.LedgerData = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    STORAGE_KEY: STORAGE_KEY,
    BACKUP_KEY: BACKUP_KEY,
    CURRENT_YEAR: CURRENT_YEAR,
    CURRENT_SEASON_ID: CURRENT_SEASON_ID,
    YEAR_MIN: YEAR_MIN,
    YEAR_MAX: YEAR_MAX,
    ANCHOR_YEAR_MIN: ANCHOR_YEAR_MIN,
    ANCHOR_YEAR_MAX: ANCHOR_YEAR_MAX,
    NAV_YEAR_MIN: NAV_YEAR_MIN,
    NAV_YEAR_MAX: NAV_YEAR_MAX,
    SEASONS: SEASONS,
    SWATCHES: SWATCHES,
    COMMITMENT_STATUSES: COMMITMENT_STATUSES,
    INTENTION_STATUSES: INTENTION_STATUSES,
    INTENTION_HORIZONS: INTENTION_HORIZONS,
    INTENTION_TRACK_TYPES: INTENTION_TRACK_TYPES,
    STANCES: STANCES,
    todayStr: todayStr,
    isSunday: isSunday,
    seasonKey: seasonKey,
    getSeasonById: getSeasonById,
    anchorDistance: anchorDistance,
    createEmptyYearRecord: createEmptyYearRecord,
    createDefaultState: createDefaultState,
    normaliseState: normaliseState,
    loadState: loadState,
    saveState: saveState,
    importState: importState,
    removePillarCleanly: removePillarCleanly,
    removeCommitmentCleanly: removeCommitmentCleanly,
    reorderCommitments: reorderCommitments,
    reorderIntentions: reorderIntentions,
    reorderWhoLines: reorderWhoLines,
    reorderValues: reorderValues,
    removeValueCleanly: removeValueCleanly,
    removeIntentionCleanly: removeIntentionCleanly,
    MAX_VALUES: MAX_VALUES,
    moveIntention: moveIntention,
    ensureYear: ensureYear,
    ensureSeason: ensureSeason,
    makeId: makeId
  };
})(window);