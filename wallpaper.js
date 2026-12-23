(function (global) {
  "use strict";

  const WIDTH = 1179;
  const HEIGHT = 2556;

  function wrapLines(ctx, text, maxWidth) {
    const words = String(text || "").split(/s+/);
    const lines = [];
    let current = "";
    words.forEach(function (w) {
      const test = current ? current + " " + w : w;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    });
    if (current) lines.push(current);
    return lines;
  }

  function renderWallpaper(canvas, state) {
    if (!canvas) return;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext("2d");

    const prefs = state.wallpaperPrefs || { tone: "paper", areasOnly: false, showWheel: true };
    const isLinen = prefs.tone === "linen";
    const bg = isLinen ? "#F4EFE6" : "#FBF8F3";
    const cardBg = isLinen ? "#FBF8F3" : "#F4EFE6";
    const ink = "#24201B";
    const muted = "#6E665C";
    const soft = "#938A7E";
    const border = "#E3DACB";
    const accent = "#3F5E4D";

    // Fill warm paper/linen background
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Subtle calm paper frame lines
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, WIDTH - 96, HEIGHT - 96);

    // Top ~30% (0..780) is intentionally kept clear for iOS Lock Screen clock and date
    const season = global.LedgerData.SEASONS.find(function (s) { return s.id === state.activeSeasonId; }) || global.LedgerData.SEASONS[0];
    const padX = 96;
    const contentW = WIDTH - padX * 2;
    let y = 800;

    // Eyebrow: Season + fixed end date (never a live countdown)
    ctx.font = '600 26px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    ctx.fillStyle = soft;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText((state.activeYear || 2027) + "  ·  " + season.label.toUpperCase() + ", UNTIL " + season.endDate.toUpperCase(), padX, y);
    y += 66;

    // Main serif heading
    ctx.font = '500 64px "Iowan Old Style", "Palatino Linotype", Georgia, serif';
    ctx.fillStyle = ink;
    ctx.fillText(season.label, padX, y);
    y += 42;

    // Season summary line if present
    const summary = (state.seasonSummaries && state.seasonSummaries[season.id]) || "";
    if (summary) {
      ctx.font = '400 30px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
      ctx.fillStyle = muted;
      const sumLines = wrapLines(ctx, summary, contentW);
      sumLines.slice(0, 2).forEach(function (line) {
        y += 40;
        ctx.fillText(line, padX, y);
      });
    }

    y += 46;
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(WIDTH - padX, y);
    ctx.stroke();
    y += 54;

    const stances = (state.stances && state.stances[season.id]) || {};
    const maxY = prefs.showWheel ? 1740 : 2160;

    state.areas.forEach(function (area) {
      if (y > maxY) return;
      const stance = stances[area.id] || "steady";
      const stanceLabel = stance === "lead" ? "Lead" : (stance === "quiet" ? "Quiet by choice" : "Steady");

      // Area header row
      ctx.beginPath();
      ctx.arc(padX + 10, y - 12, 9, 0, Math.PI * 2);
      ctx.fillStyle = area.colour || accent;
      ctx.fill();

      ctx.font = '500 38px "Iowan Old Style", "Palatino Linotype", Georgia, serif';
      ctx.fillStyle = ink;
      ctx.fillText(area.name, padX + 34, y);

      ctx.font = '500 26px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
      ctx.fillStyle = stance === "lead" ? accent : soft;
      ctx.textAlign = "right";
      ctx.fillText(stanceLabel, WIDTH - padX, y - 2);
      ctx.textAlign = "left";
      y += 44;

      if (!prefs.areasOnly) {
        const areaGoals = state.goals.filter(function (g) {
          if (g.areaId !== area.id) return false;
          if (g.status !== "active") return false;
          if (g.hiddenOnWallpaper) return false;
          if (g.layer === "season" && g.seasonId === season.id) return true;
          if (g.layer === "year") return true;
          return false;
        });

        areaGoals.slice(0, 3).forEach(function (g) {
          if (y > maxY) return;
          ctx.font = '400 29px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
          ctx.fillStyle = muted;
          const lines = wrapLines(ctx, g.title, contentW - 44);
          lines.slice(0, 2).forEach(function (ln, idx) {
            ctx.fillText((idx === 0 ? "·  " : "   ") + ln, padX + 18, y);
            y += 38;
          });
        });
      }
      y += 26;
    });

    // Optional proportional Wheel graphic in lower calm zone (above bottom home bar safe zone)
    if (prefs.showWheel && global.LedgerWheel) {
      const wheelScores = (state.wheels && state.wheels.seasonal && state.wheels.seasonal[season.id]) || {};
      const wheelCenterY = 2020;
      const wheelR = 148;

      ctx.fillStyle = cardBg;
      ctx.beginPath();
      ctx.roundRect(padX, wheelCenterY - 205, contentW, 410, 32);
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      ctx.stroke();

      global.LedgerWheel.drawWheelOnCanvas(ctx, state.areas, wheelScores, WIDTH / 2, wheelCenterY, wheelR);
    }

    // Bottom quiet signature above iOS home bar safe zone
    ctx.font = '400 24px "Iowan Old Style", "Palatino Linotype", Georgia, serif';
    ctx.fillStyle = soft;
    ctx.textAlign = "center";
    ctx.fillText("Ledger  ·  Season Folio", WIDTH / 2, 2320);
    ctx.textAlign = "left";
  }

  function downloadWallpaper(canvas, state) {
    renderWallpaper(canvas, state);
    const season = global.LedgerData.SEASONS.find(function (s) { return s.id === state.activeSeasonId; }) || global.LedgerData.SEASONS[0];
    const slug = season.label.toLowerCase().replace(/s+/g, "-");
    const link = document.createElement("a");
    link.download = "ledger-" + (state.activeYear || 2027) + "-" + slug + "-wallpaper.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  global.LedgerWallpaper = {
    WIDTH: WIDTH,
    HEIGHT: HEIGHT,
    renderWallpaper: renderWallpaper,
    downloadWallpaper: downloadWallpaper
  };
})(window);
