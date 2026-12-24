(function (global) {
  "use strict";

  const WIDTH = 1179;
  const HEIGHT = 2556;

  function wrapLines(ctx, text, maxWidth) {
    const words = String(text || "").trim().split(/\s+/).filter(Boolean);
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

  function drawProportionalWheel(ctx, cx, cy, maxR, pillars, values) {
    const n = Math.max(pillars.length, 1);
    const step = (Math.PI * 2) / n;
    const gap = 0.045;
    const startOffset = -Math.PI / 2;

    // Guide rings
    [5, 10].forEach(function (val) {
      const r = maxR * Math.sqrt(val / 10);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = "#DED5C6";
      ctx.lineWidth = val === 10 ? 2.2 : 1.5;
      if (val !== 10) ctx.setLineDash([6, 8]);
      ctx.stroke();
      ctx.restore();
    });

    // Petals
    pillars.forEach(function (pillar, i) {
      const a0 = startOffset + i * step + gap;
      const a1 = startOffset + (i + 1) * step - gap;
      const score = Math.max(1, Math.min(10, Number(values[pillar.id]) || 5));
      const r = maxR * Math.sqrt(score / 10);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = pillar.colour;
      ctx.globalAlpha = 0.78;
      ctx.fill();
      ctx.restore();

      const mid = (a0 + a1) / 2;
      const lx = cx + (maxR + 38) * Math.cos(mid);
      const ly = cy + (maxR + 38) * Math.sin(mid);
      ctx.font = '500 24px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
      ctx.fillStyle = "#686157";
      ctx.textAlign = Math.cos(mid) > 0.3 ? "left" : (Math.cos(mid) < -0.3 ? "right" : "center");
      ctx.textBaseline = "middle";
      ctx.fillText(pillar.name, lx, ly);
    });

    // Centre dot
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFDF9";
    ctx.fill();
    ctx.strokeStyle = "#DED5C6";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function renderWallpaper(canvas, state) {
    if (!canvas) return;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext("2d");

    const prefs = state.ui.wallpaperPrefs || {};
    const isLinen = prefs.tone === "linen";
    const bg = isLinen ? "#F4EFE6" : "#FBF8F3";
    const cardBg = isLinen ? "#FBF8F3" : "#F4EFE6";
    const ink = "#24201B";
    const muted = "#686157";
    const soft = "#91887C";
    const border = "#E2DACD";
    const accent = "#3F5E4D";

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Subtle paper border
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, WIDTH - 96, HEIGHT - 96);

    // Top 30% (0..780) intentionally clear for iOS Lock Screen clock & date
    const year = state.ui.cursorYear || global.LedgerData.CURRENT_YEAR;
    const seasonId = state.ui.cursorSeasonId || global.LedgerData.CURRENT_SEASON_ID;
    const season = global.LedgerData.getSeasonById(seasonId);
    const seasonRec = global.LedgerData.ensureSeason(state, year, seasonId);

    const padX = 96;
    const contentW = WIDTH - padX * 2;
    let y = 820;

    // Eyebrow
    ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    ctx.fillStyle = soft;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(year + "  |  SEASON " + season.num + ", " + season.label.toUpperCase(), padX, y);
    y += 70;

    // Optional 10-year Commitment (strictly respects private flag -> cue word only!)
    if (prefs.showCommitment) {
      const commitment = state.commitments.find(function (c) { return c.id === prefs.commitmentId; }) || state.commitments[0];
      if (commitment) {
        const displayLine = commitment.isPrivate
          ? (commitment.cueWord || "Quiet commitment")
          : commitment.text;
        const caption = commitment.isPrivate
          ? "PRIVATE CUE  |  " + commitment.anchorYear
          : "VISION  |  " + commitment.anchorYear;

        ctx.fillStyle = cardBg;
        ctx.fillRect(padX - 20, y - 44, contentW + 40, 178);
        ctx.strokeStyle = border;
        ctx.lineWidth = 2;
        ctx.strokeRect(padX - 20, y - 44, contentW + 40, 178);

        ctx.font = '600 21px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
        ctx.fillStyle = accent;
        ctx.fillText(caption, padX + 12, y - 2);

        ctx.font = '500 54px "Iowan Old Style", "Palatino Linotype", Georgia, serif';
        ctx.fillStyle = ink;
        const cLines = wrapLines(ctx, displayLine, contentW - 24);
        cLines.slice(0, 2).forEach(function (line, idx) {
          ctx.fillText(line, padX + 12, y + 62 + idx * 58);
        });
        y += 196;
      }
    }

    // Active season intentions (excluding privateOnLockScreen)
    if (prefs.showSeasonIntentions) {
      const activeItems = state.intentions.filter(function (item) {
        return item.year === year &&
          (item.seasonId === seasonId || item.horizon === "year") &&
          item.status === "active" &&
          !item.privateOnLockScreen;
      }).slice(0, 4);

      if (activeItems.length > 0) {
        ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
        ctx.fillStyle = soft;
        ctx.fillText("THIS SEASON", padX, y);
        y += 46;

        activeItems.forEach(function (item) {
          const pillar = state.pillars.find(function (p) { return p.id === item.pillarId; });
          ctx.beginPath();
          ctx.arc(padX + 10, y - 12, 8, 0, Math.PI * 2);
          ctx.fillStyle = pillar ? pillar.colour : accent;
          ctx.fill();

          ctx.font = '400 34px "Iowan Old Style", "Palatino Linotype", Georgia, serif';
          ctx.fillStyle = ink;
          const lines = wrapLines(ctx, item.title, contentW - 44);
          lines.slice(0, 2).forEach(function (line, idx) {
            ctx.fillText(line, padX + 34, y + idx * 42);
          });
          y += lines.slice(0, 2).length * 42 + 26;
        });
      }
    }

    // Optional proportional Wheel at bottom half
    if (prefs.showWheel) {
      const wheelY = Math.max(y + 230, 1980);
      drawProportionalWheel(ctx, WIDTH / 2, wheelY, 210, state.pillars, seasonRec.wheel);
    }

    // Quiet footer
    ctx.font = '400 22px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    ctx.fillStyle = soft;
    ctx.textAlign = "center";
    ctx.fillText("Ledger  |  Local on this phone", WIDTH / 2, HEIGHT - 84);
  }

  global.LedgerWallpaper = {
    WIDTH: WIDTH,
    HEIGHT: HEIGHT,
    renderWallpaper: renderWallpaper
  };
})(window);
