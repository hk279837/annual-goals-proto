(function (global) {
  "use strict";

  const STORAGE_KEY = "ledger_v5_time_spine";
  const CURRENT_YEAR = 2027;
  const CURRENT_SEASON_ID = "s1";

  const SEASONS = [
    { id: "s1", num: 1, label: "Jan to Feb", short: "Jan-Feb", endDate: "28 Feb" },
    { id: "s2", num: 2, label: "Mar to Apr", short: "Mar-Apr", endDate: "30 Apr" },
    { id: "s3", num: 3, label: "May to Jun", short: "May-Jun", endDate: "30 Jun" },
    { id: "s4", num: 4, label: "Jul to Aug", short: "Jul-Aug", endDate: "31 Aug" },
    { id: "s5", num: 5, label: "Sep to Oct", short: "Sep-Oct", endDate: "31 Oct" },
    { id: "s6", num: 6, label: "Nov to Dec", short: "Nov-Dec", endDate: "31 Dec" }
  ];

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
    const base = parseInt(fromYear || CURRENT_YEAR, 10);
    if (!target || isNaN(target)) return "";
    const diff = target - base;
    if (diff <= 0) return "Living it now";
    if (diff === 1) return "1 year away";
    return diff + " years away";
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
      version: 5,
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

  function loadState() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.pillars)) {
        return createDefaultState();
      }
      const def = createDefaultState();
      parsed.ui = Object.assign({}, def.ui, parsed.ui || {});
      parsed.ui.wallpaperPrefs = Object.assign({}, def.ui.wallpaperPrefs, (parsed.ui && parsed.ui.wallpaperPrefs) || {});
      if (!parsed.years) parsed.years = def.years;
      if (!parsed.seasons) parsed.seasons = def.seasons;
      if (!parsed.yearWheel) parsed.yearWheel = def.yearWheel;
      if (!parsed.echoGratitude) parsed.echoGratitude = {};
      if (!Array.isArray(parsed.moves)) parsed.moves = [];
      if (!Array.isArray(parsed.sundayCheckins)) parsed.sundayCheckins = [];
      // Clear stale daily choice on a new calendar date (zero carry-over)
      if (!parsed.todayChoice || parsed.todayChoice.dateStr !== todayStr()) {
        parsed.todayChoice = { dateStr: todayStr(), intentionId: "" };
      }
      return parsed;
    } catch (e) {
      return createDefaultState();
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

  function ensureYear(state, year) {
    const key = String(year);
    if (!state.years[key]) {
      state.years[key] = createEmptyYearRecord();
    }
    return state.years[key];
  }

  function ensureSeason(state, year, seasonId) {
    const key = seasonKey(year, seasonId);
    if (!state.seasons[key]) {
      const wheel = {};
      const stances = {};
      state.pillars.forEach(function (p) {
        wheel[p.id] = 5;
        stances[p.id] = "steady";
      });
      state.seasons[key] = {
        summary: "",
        stances: stances,
        stanceWhy: {},
        wheel: wheel,
        wheelReflection: { attentionTwo: "", biggestImpact: "" },
        memory: { line: "", photoDataUrl: "" }
      };
    } else {
      // Ensure every current pillar has a rating & stance
      state.pillars.forEach(function (p) {
        if (typeof state.seasons[key].wheel[p.id] !== "number") {
          state.seasons[key].wheel[p.id] = 5;
        }
        if (!state.seasons[key].stances[p.id]) {
          state.seasons[key].stances[p.id] = "steady";
        }
      });
    }
    return state.seasons[key];
  }

  function makeId(prefix) {
    return prefix + "_" + Math.random().toString(36).slice(2, 9);
  }

  global.LedgerData = {
    STORAGE_KEY: STORAGE_KEY,
    CURRENT_YEAR: CURRENT_YEAR,
    CURRENT_SEASON_ID: CURRENT_SEASON_ID,
    SEASONS: SEASONS,
    SWATCHES: SWATCHES,
    todayStr: todayStr,
    isSunday: isSunday,
    seasonKey: seasonKey,
    getSeasonById: getSeasonById,
    anchorDistance: anchorDistance,
    createEmptyYearRecord: createEmptyYearRecord,
    createDefaultState: createDefaultState,
    loadState: loadState,
    saveState: saveState,
    ensureYear: ensureYear,
    ensureSeason: ensureSeason,
    makeId: makeId
  };
})(window);
