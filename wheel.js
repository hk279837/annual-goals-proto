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
   * Proportional Radial Petal SVG Wheel of Life.
   * Dynamically renders N equal wedges for 3 to 8 pillars.
   * Radius uses r = R * Math.sqrt(v / 10) so 5 has half the visual area of 10.
   * Zero aggregate score or average.
   */
  function renderWheelSvg(options) {
    const pillars = options.pillars || [];
    const values = options.values || {};
    const compareValues = options.compareValues || null;
    const selectedId = options.selectedId || "";
    const interactive = options.interactive !== false;
    const compact = !!options.compact;
    const size = options.size || (compact ? 170 : 360);
    const cx = size / 2;
    const cy = size / 2;
    const maxR = compact ? size * 0.42 : size * 0.255;
    const n = Math.max(pillars.length, 1);
    const step = (Math.PI * 2) / n;
    const gap = n >= 7 ? 0.032 : 0.045;
    const startOffset = -Math.PI / 2;

    const guideVals = compact ? [5, 10] : [2.5, 5, 7.5, 10];
    const guideRings = guideVals.map(function (val) {
      const r = maxR * Math.sqrt(val / 10);
      const isOuter = val === 10;
      return '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + r.toFixed(2) +
        '" fill="none" stroke="#E2DACD" stroke-width="' + (isOuter ? "1.1" : "0.85") +
        '" stroke-dasharray="' + (isOuter ? "" : "2 3") + '" />';
    }).join("");

    const spokes = pillars.map(function (_, i) {
      const angle = startOffset + i * step;
      const p = polar(cx, cy, maxR, angle);
      return '<line class="wheel-spoke" x1="' + cx.toFixed(1) + '" y1="' + cy.toFixed(1) +
        '" x2="' + p.x.toFixed(2) + '" y2="' + p.y.toFixed(2) +
        '" stroke="#E2DACD" stroke-width="0.95" />';
    }).join("");

    const petals = pillars.map(function (pillar, i) {
      const a0 = startOffset + i * step + gap;
      const a1 = startOffset + (i + 1) * step - gap;
      const score = Math.max(1, Math.min(10, Number(values[pillar.id]) || 5));
      const r = maxR * Math.sqrt(score / 10);
      const path = buildPetalPath(cx, cy, r, a0, a1);
      const hitPath = buildPetalPath(cx, cy, maxR, a0, a1);
      const midAngle = (a0 + a1) / 2;
      const isSelected = !compact && selectedId === pillar.id;
      const fillOpacity = isSelected ? "0.90" : "0.68";

      let compareOverlay = "";
      if (compareValues && typeof compareValues[pillar.id] === "number") {
        const cScore = Math.max(1, Math.min(10, Number(compareValues[pillar.id])));
        const cr = maxR * Math.sqrt(cScore / 10);
        const arc = buildArcPath(cx, cy, cr, a0, a1);
        const pStart = polar(cx, cy, cr, a0);
        const pEnd = polar(cx, cy, cr, a1);
        compareOverlay =
          '<path d="' + arc + '" fill="none" stroke="#24201B" stroke-width="1.8" stroke-dasharray="4 3" opacity="0.65" />' +
          '<circle cx="' + pStart.x.toFixed(1) + '" cy="' + pStart.y.toFixed(1) + '" r="2" fill="#24201B" opacity="0.55" />' +
          '<circle cx="' + pEnd.x.toFixed(1) + '" cy="' + pEnd.y.toFixed(1) + '" r="2" fill="#24201B" opacity="0.55" />';
      }

      let labels = "";
      if (!compact) {
        const labelRadius = maxR + 14;
        const labelPos = polar(cx, cy, labelRadius, midAngle);
        const scorePos = polar(cx, cy, Math.max(22, r * 0.62), midAngle);
        let anchor = "middle";
        if (Math.cos(midAngle) > 0.3) anchor = "start";
        else if (Math.cos(midAngle) < -0.3) anchor = "end";
        const shortName = pillar.name.length > 14 ? pillar.name.slice(0, 13) + "." : pillar.name;
        const labelWeight = isSelected ? "700" : "500";
        const labelFill = isSelected ? "#24201B" : "#686157";

        labels =
          '<text x="' + scorePos.x.toFixed(1) + '" y="' + (scorePos.y + 4).toFixed(1) +
          '" text-anchor="middle" font-size="11.5" font-weight="600" fill="#FFFDF9" pointer-events="none">' +
          score + '</text>' +
          '<text class="wheel-pillar-label" data-pillar-label="' + escapeXml(pillar.id) + '" x="' + labelPos.x.toFixed(1) + '" y="' + (labelPos.y + 4).toFixed(1) +
          '" text-anchor="' + anchor + '" font-size="12" font-weight="' + labelWeight + '" fill="' + labelFill + '">' +
          escapeXml(shortName) + '</text>';
      }

      return '<g class="wheel-wedge" data-pillar-id="' + escapeXml(pillar.id) + '"' +
        (interactive ? ' style="cursor:pointer" role="button" tabindex="0" aria-label="' + escapeXml(pillar.name) + ' rated ' + score + ' out of 10"' : "") + '>' +
        '<path d="' + hitPath + '" fill="transparent" />' +
        '<path d="' + path + '" fill="' + escapeXml(pillar.colour) + '" fill-opacity="' + fillOpacity +
        '" stroke="' + (isSelected ? "#24201B" : "#FFFDF9") + '" stroke-width="' + (isSelected ? "1.8" : "1.2") + '" />' +
        compareOverlay +
        labels +
        '</g>';
    }).join("");

    const centerDot = '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + (compact ? "3" : "5") + '" fill="#FFFDF9" stroke="#E2DACD" stroke-width="1.2" />';

    return '<svg viewBox="' + (compact ? 0 : -24) + ' 0 ' + (compact ? size : size + 48) + ' ' + size + '" width="' + size + '" height="' + size + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Proportional Wheel of Life with ' + n + ' pillars">' +
      guideRings +
      spokes +
      petals +
      centerDot +
      '</svg>';
  }

  global.LedgerWheel = {
    renderWheelSvg: renderWheelSvg
  };
})(window);
