(function (global) {
  "use strict";

  var WIDTH = 1179;
  var HEIGHT = 2556;

  function wrapLines(ctx, text, maxWidth, maxLines) {
    var words = String(text || "").split(/\s+/).filter(Boolean);
    var lines = [];
    var current = "";
    for (var i = 0; i < words.length; i++) {
      var test = current ? current + " " + words[i] : words[i];
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = words[i];
        if (lines.length === maxLines - 1) break;
      }
    }
    if (current && lines.length < maxLines) lines.push(current);
    return lines;
  }

  function drawProportionalWheel(ctx, cx, cy, maxR, pillars, values) {
    var n = Math.max(pillars.length, 1);
    var step = (Math.PI * 2) / n;
    [5, 10].forEach(function (ring) {
      var r = maxR * Math.sqrt(ring / 10);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = ring === 10 ? "#D2C8B8" : "#E6DFD2";
      ctx.lineWidth = 2;
      ctx.setLineDash(ring === 5 ? [8, 8] : []);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    pillars.forEach(function (pillar, i) {
      var start = -Math.PI / 2 + i * step;
      var end = start + step;
      var score = Math.max(0, Math.min(10, Number(values && values[pillar.id]) || 6));
      var r = maxR * Math.sqrt(score / 10);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = pillar.colour || "#4E6E58";
      ctx.globalAlpha = 0.72;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#FFFDF9";
      ctx.lineWidth = 3;
      ctx.stroke();
    });
  }

  function renderWallpaper(canvas, state) {
    if (!canvas || !state) return;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    var ctx = canvas.getContext("2d");
    var D = global.LedgerData;

    ctx.fillStyle = "#F8F5EE";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    var y = 620;
    ctx.fillStyle = "#6F685E";
    ctx.textAlign = "center";
    ctx.font = "600 32px -apple-system, BlinkMacSystemFont, sans-serif";
    var seasonLabel = D ? D.seasonFull(state.activeSeason) : "Mar/Apr";
    ctx.fillText("LEDGER  ·  2027  ·  " + seasonLabel.toUpperCase(), WIDTH / 2, y);
    y += 100;

    var active = (state.projects || []).filter(function (p) { return p.status === "Active"; }).slice(0, 6);
    ctx.textAlign = "left";
    var leftX = 140;
    active.forEach(function (item) {
      var pillar = (state.pillars || []).find(function (p) { return p.id === item.pillarId; });
      ctx.beginPath();
      ctx.arc(leftX + 12, y - 10, 10, 0, Math.PI * 2);
      ctx.fillStyle = pillar ? pillar.colour : "#4E6E58";
      ctx.fill();
      ctx.fillStyle = "#24211D";
      ctx.font = "500 36px -apple-system, BlinkMacSystemFont, sans-serif";
      var line = wrapLines(ctx, item.title, WIDTH - 320, 1)[0] || "";
      ctx.fillText(line, leftX + 44, y);
      y += 74;
    });

    var snaps = Array.isArray(state.wheelSnapshots) ? state.wheelSnapshots : [];
    var latest = snaps[snaps.length - 1];
    var scores = latest ? latest.scores : {};
    drawProportionalWheel(ctx, WIDTH / 2, Math.max(y + 260, 1940), 210, state.pillars || [], scores);
  }

  function wallpaperDataURL(canvas) {
    return canvas ? canvas.toDataURL("image/png") : "";
  }

  global.LedgerWallpaper = {
    WIDTH: WIDTH,
    HEIGHT: HEIGHT,
    renderWallpaper: renderWallpaper,
    wallpaperDataURL: wallpaperDataURL
  };
})(window);
