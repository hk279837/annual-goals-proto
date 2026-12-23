(function (global) {
  "use strict";

  function polar(cx, cy, r, angleRad) {
    return {
      x: cx + r * Math.cos(angleRad),
      y: cy + r * Math.sin(angleRad)
    };
  }

  function buildPetalPath(cx, cy, r, startAngle, endAngle) {
    if (r <= 1) return "";
    const p1 = polar(cx, cy, r, startAngle);
    const p2 = polar(cx, cy, r, endAngle);
    const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
    return [
      "M", cx.toFixed(2), cy.toFixed(2),
      "L", p1.x.toFixed(2), p1.y.toFixed(2),
      "A", r.toFixed(2), r.toFixed(2), 0, largeArc, 1, p2.x.toFixed(2), p2.y.toFixed(2),
      "Z"
    ].join(" ");
  }

  function buildArcPath(cx, cy, r, startAngle, endAngle) {
    if (r <= 1) return "";
    const p1 = polar(cx, cy, r, startAngle);
    const p2 = polar(cx, cy, r, endAngle);
    const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
    return [
      "M", p1.x.toFixed(2), p1.y.toFixed(2),
      "A", r.toFixed(2), r.toFixed(2), 0, largeArc, 1, p2.x.toFixed(2), p2.y.toFixed(2)
    ].join(" ");
  }

  function escapeXml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /**
   * Renders a proportional Radial Petal SVG Wheel of Life.
   * Radius uses r = R * Math.sqrt(v / 10) so a 5 has exact half the ink area of a 10.
   * Fixed area order. Zero target ring. Zero total or average score.
   */
  function renderWheelSvg(options) {
    const areas = options.areas || [];
    const primaryMap = options.primaryMap || {};
    const compareMap = options.compareMap || null;
    const size = options.size || 320;
    const cx = size / 2;
    const cy = size / 2;
    const maxR = size * 0.29;
    const n = Math.max(areas.length, 1);
    const step = (Math.PI * 2) / n;
    const gap = 0.04;
    const startOffset = -Math.PI / 2;

    const guideRings = [2.5, 5, 7.5, 10].map(function (val) {
      const r = maxR * Math.sqrt(val / 10);
      return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r.toFixed(2) + '" fill="none" stroke="#E3DACB" stroke-width="' + (val === 10 ? "1.1" : "0.8") + '" stroke-dasharray="' + (val === 10 ? "" : "2 3") + '" />';
    }).join("");

    const spokes = areas.map(function (_, i) {
      const angle = startOffset + i * step;
      const p = polar(cx, cy, maxR, angle);
      return '<line x1="' + cx + '" y1="' + cy + '" x2="' + p.x.toFixed(2) + '" y2="' + p.y.toFixed(2) + '" stroke="#E3DACB" stroke-width="0.9" />';
    }).join("");

    const petals = areas.map(function (area, i) {
      const a0 = startOffset + i * step + gap;
      const a1 = startOffset + (i + 1) * step - gap;
      const entry = primaryMap[area.id] || { score: 5 };
      const score = Math.max(1, Math.min(10, Number(entry.score) || 1));
      const r = maxR * Math.sqrt(score / 10);
      const path = buildPetalPath(cx, cy, r, a0, a1);
      const hitPath = buildPetalPath(cx, cy, maxR, a0, a1);
      const midAngle = (a0 + a1) / 2;
      const labelPos = polar(cx, cy, maxR + 18, midAngle);
      const scorePos = polar(cx, cy, Math.max(24, r * 0.62), midAngle);

      let anchor = "middle";
      if (Math.cos(midAngle) > 0.35) anchor = "start";
      else if (Math.cos(midAngle) < -0.35) anchor = "end";

      const shortName = area.name.length > 15 ? area.name.slice(0, 14) + "." : area.name;

      let compareOverlay = "";
      if (compareMap && compareMap[area.id]) {
        const cScore = Math.max(1, Math.min(10, Number(compareMap[area.id].score) || 1));
        const cr = maxR * Math.sqrt(cScore / 10);
        const cPath = buildPetalPath(cx, cy, cr, a0, a1);
        const cArc = buildArcPath(cx, cy, cr, a0, a1);
        compareOverlay =
          '<path d="' + cPath + '" fill="none" stroke="#B86B4B" stroke-width="1.6" stroke-dasharray="4 3" opacity="0.85" pointer-events="none" />' +
          '<path d="' + cArc + '" fill="none" stroke="#B86B4B" stroke-width="2.2" stroke-dasharray="4 3" pointer-events="none" />';
      }

      return (
        '<g class="wheel-petal" data-area-id="' + escapeXml(area.id) + '">' +
          '<path d="' + hitPath + '" fill="transparent" />' +
          '<path d="' + path + '" fill="' + (area.colour || "#3F5E4D") + '" fill-opacity="0.26" stroke="' + (area.colour || "#3F5E4D") + '" stroke-width="1.8" />' +
          compareOverlay +
          '<text x="' + scorePos.x.toFixed(1) + '" y="' + (scorePos.y + 4).toFixed(1) + '" text-anchor="middle" font-size="13" font-weight="600" fill="#24201B" pointer-events="none">' + score + '</text>' +
          '<text x="' + labelPos.x.toFixed(1) + '" y="' + (labelPos.y + 4).toFixed(1) + '" text-anchor="' + anchor + '" font-size="12" font-weight="500" fill="#24201B" pointer-events="none">' + escapeXml(shortName) + '</text>' +
        '</g>'
      );
    }).join("");

    return (
      '<svg viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="Proportional Wheel of Life" xmlns="http://www.w3.org/2000/svg">' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + maxR.toFixed(2) + '" fill="#FBF8F3" />' +
        guideRings +
        spokes +
        petals +
        '<circle cx="' + cx + '" cy="' + cy + '" r="3.5" fill="#24201B" />' +
      '</svg>'
    );
  }

  /**
   * Draws a crisp proportional Radial Petal Wheel directly onto a 2D canvas (for Lock Screen wallpaper).
   */
  function drawWheelOnCanvas(ctx, areas, scoreMap, cx, cy, maxR) {
    const n = Math.max(areas.length, 1);
    const step = (Math.PI * 2) / n;
    const gap = 0.04;
    const startOffset = -Math.PI / 2;

    ctx.save();
    [5, 10].forEach(function (val) {
      const r = maxR * Math.sqrt(val / 10);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = "#DCD2C2";
      ctx.lineWidth = val === 10 ? 2 : 1.5;
      ctx.setLineDash(val === 10 ? [] : [6, 8]);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    areas.forEach(function (area, i) {
      const a0 = startOffset + i * step + gap;
      const a1 = startOffset + (i + 1) * step - gap;
      const entry = scoreMap[area.id] || { score: 5 };
      const score = Math.max(1, Math.min(10, Number(entry.score) || 1));
      const r = maxR * Math.sqrt(score / 10);

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = area.colour || "#3F5E4D";
      ctx.globalAlpha = 0.25;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = area.colour || "#3F5E4D";
      ctx.lineWidth = 3;
      ctx.stroke();

      const mid = (a0 + a1) / 2;
      const lp = polar(cx, cy, maxR + 34, mid);
      ctx.font = '500 24px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
      ctx.fillStyle = "#6E665C";
      ctx.textAlign = Math.cos(mid) > 0.35 ? "left" : (Math.cos(mid) < -0.35 ? "right" : "center");
      ctx.textBaseline = "middle";
      ctx.fillText(area.name, lp.x, lp.y);
    });

    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#24201B";
    ctx.fill();
    ctx.restore();
  }

  global.LedgerWheel = {
    renderWheelSvg: renderWheelSvg,
    drawWheelOnCanvas: drawWheelOnCanvas
  };
})(window);
