(function () {
  const S = document.getElementById("stage");
  const STATIC = /[?&]static\b/.test(location.search) || FK.reduced();

  const TOKENS = [32, 64, 96, 128, 160, 192, 224, 256, 512, 1024, 2048, 4096];
  const CFGS = ["TP2", "TP4", "EP2", "EP4"];  // tab order; TP2 is the default
  const cell = {};  // cell[cfg][bf][tok] = { base, loc, sp }
  moeLatencyData.forEach(([c, tok, bf, base, loc]) => {
    (cell[c] = cell[c] || {})[bf] = cell[c][bf] || {};
    cell[c][bf][tok] = { base, loc, sp: base / loc };
  });
  // geometric mean of the speedups over the 12 token counts of a tab, in the current SMs view
  const gmean = (vs) => Math.exp(vs.reduce((a, v) => a + Math.log(v), 0) / vs.length);
  const avgOf = (c) => gmean(TOKENS.map((t) => cell[c][view][t].sp));

  let view = /[?&]sms=200\b/.test(location.search) ? 0 : 1;  // backfill on (default) | off
  const mc = /[?&]cfg=(ep2|ep4|tp2|tp4)\b/i.exec(location.search);
  let cfg = mc ? mc[1].toUpperCase() : "TP2";
  let grown = false, geo = null, narrow = null, dom = 0, step = 0;
  let pairs = [];      // { g, b0, b1, lab, hit, i } one per token count
  let ticks = [];      // { k, rule, lab } y gridline + label per tick
  let summaryEl = null;

  const fmtUs = (v) => v.toFixed(2) + " µs";
  const fmtSp = (v) => v.toFixed(2) + "×";
  const fmtTok = (t) => t.toLocaleString("en-US");

  // per-tab y scale: 4 intervals of a nice round step covering the tallest bar
  function scaleFor(m) {
    const steps = [5, 10, 20, 25, 40, 50, 80, 100, 125, 160, 200, 250, 400, 500];
    for (const s of steps) if (s * 4 >= m) return s;
    return m / 4;
  }
  function rescale() {
    step = scaleFor(Math.max.apply(null, TOKENS.map((t) => Math.max(cell[cfg][view][t].base, cell[cfg][view][t].loc))));
    dom = step * 4;
    geo.y = (v) => geo.YB - (v / dom) * (geo.YB - geo.YT);
  }

  // claim for the svg aria-label, recomputed per tab and view
  function claim() {
    const vs = TOKENS.map((t) => cell[cfg][view][t]);
    const pcts = vs.slice(0, 10).map((d) => (1 - d.loc / d.base) * 100);  // 32 … 1,024
    const lo = Math.round(Math.min.apply(null, pcts)), hi = Math.round(Math.max.apply(null, pcts));
    const rng = lo === hi ? lo + "%" : lo + "–" + hi + "%";
    const slow = [];
    TOKENS.forEach((t, i) => {
      const d = vs[i];
      if (d.loc <= d.base) return;
      const p = (d.loc / d.base - 1) * 100;
      slow.push("at " + fmtTok(t) + " tokens it is " + (p >= 0.5 ? Math.round(p) + "%" : "less than 1%") + " slower");
    });
    return cfg + ": localized FC1 + FC2 latency is " + rng + " lower than non-localized from 32 to 1,024 tokens " +
      "(avg speedup " + fmtSp(avgOf(cfg)) + ")" + (slow.length ? "; " + slow.join(" and ") : "") + ".";
  }

  // tooltip
  const tip = document.createElement("div");
  tip.className = "fig-tip";
  document.body.appendChild(tip);
  function showTip(html, x, y) {
    tip.innerHTML = html;
    tip.classList.add("show");
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.max(4, Math.min(x + 12, window.innerWidth - r.width - 8)) + "px";
    tip.style.top = Math.max(4, y - r.height - 10) + "px";
  }
  function hideTip() { tip.classList.remove("show"); }
  function tipHtml(p) {
    const d = cell[cfg][view][TOKENS[p.i]];
    return "<b>" + cfg + " · " + fmtTok(TOKENS[p.i]) + " tokens</b><br>" +
      "non-localized " + fmtUs(d.base) + " → localized " + fmtUs(d.loc) + "<br>" +
      "speedup <b>" + fmtSp(d.sp) + "</b>";
  }
  function hitLabel(p) {
    const d = cell[cfg][view][TOKENS[p.i]];
    return cfg + ", " + fmtTok(TOKENS[p.i]) + " tokens: non-localized " + fmtUs(d.base) +
      ", localized " + fmtUs(d.loc) + ", speedup " + fmtSp(d.sp);
  }

  // hover: the hovered token group stays, other groups dim
  function hoverOn(p) {
    S.classList.add("hov");
    pairs.forEach((m) => m.g.classList.toggle("hot", m.i === p.i));
  }
  function hoverOff() {
    S.classList.remove("hov");
    pairs.forEach((m) => m.g.classList.remove("hot"));
    hideTip();
  }

  function setBar(rect, v, animate) {
    const t = { y: geo.y(v), height: geo.YB - geo.y(v) };
    if (animate) FK.tween(rect, t);
    else { rect.setAttribute("y", t.y); rect.setAttribute("height", t.height); }
  }
  // the speedup sits at a common y above the taller bar of the pair; bold ink below 1.00x
  function setLabel(p, animate) {
    if (!p.lab) return;
    const d = cell[cfg][view][TOKENS[p.i]];
    p.lab.textContent = fmtSp(d.sp);
    p.lab.setAttribute("class", Math.round(d.sp * 100) < 100 ? "t-spb" : "t-sp");
    const y = geo.y(Math.max(d.base, d.loc)) - 6 - (p.lift || 0);
    if (animate) FK.tween(p.lab, { y });
    else p.lab.setAttribute("y", y);
  }
  // phone: every other label, but a label below 1× always shows (its neighbors hide; two adjacent
  // regressions stack, the second one line higher)
  function phoneLayout() {
    const below = pairs.map((p) => Math.round(cell[cfg][view][TOKENS[p.i]].sp * 100) < 100);
    pairs.forEach((p, i) => {
      const show = !narrow || below[i] || (i % 2 === 0 && !below[i - 1] && !below[i + 1]);
      p.lab.style.display = show ? "" : "none";
      p.lift = narrow && below[i] && below[i - 1] ? 14 : 0;
    });
  }
  function updateSummary() {
    summaryEl.textContent = cfg + " · avg speedup " + fmtSp(avgOf(cfg));
  }

  function build() {
    narrow = S.clientWidth < 560;
    const W = narrow ? 360 : 736;
    geo = narrow
      ? { X0: 32, X1: 352, YT: 46, YB: 238, BW: 9, IG: 2, BRK: 8 }
      : { X0: 44, X1: 724, YT: 48, YB: 308, BW: 22, IG: 2, BRK: 14 };
    const H = geo.YB + 34;
    S.setAttribute("viewBox", "0 0 " + W + " " + H);
    S.innerHTML = "";
    rescale();
    const GW = 2 * geo.BW + geo.IG;                           // pair width
    const GG = (geo.X1 - geo.X0 - 12 * GW - geo.BRK) / 11;    // gap between groups
    const gx = (i) => geo.X0 + i * (GW + GG) + (i >= 8 ? geo.BRK : 0);

    // per-tab summary in the plot's top-left corner; "µs · lower is better" above the y labels
    summaryEl = FK.text(S, geo.X0, narrow ? 15 : 16, "", "t-lab-b");
    const ay = geo.YT - 14;
    FK.text(S, geo.X0 - 6, ay, "µs", "t-mut", { "text-anchor": "end" });
    FK.text(S, geo.X0 + 4, ay, "lower is better", "t-mut");

    // gridlines + y labels at each tick
    ticks = [];
    for (let k = 0; k <= 4; k++) {
      const v = k * step, yy = geo.y(v);
      const t = { k, rule: null, lab: null };
      if (k > 0) t.rule = FK.svg("line", { x1: geo.X0, x2: geo.X1, y1: yy, y2: yy, class: "m-rule" }, S);
      t.lab = FK.text(S, geo.X0 - 6, yy + 4.5, String(v), "t-faint", { "text-anchor": "end" });
      ticks.push(t);
    }

    // x axis with a clear gap and a "//" mark at the break (spacing changes +32 → ×2);
    // phone: label the first, last and both sides of the break: 32, 128, 256 | 512, 4096
    const PHONELAB = [0, 3, 7, 8, 11];
    TOKENS.forEach((t, i) => {
      if (narrow && PHONELAB.indexOf(i) < 0) return;
      FK.text(S, gx(i) + GW / 2, geo.YB + 22, String(t), "t-lab-b", { "text-anchor": "middle" });
    });
    const gxm = (gx(7) + GW + gx(8)) / 2;
    FK.svg("line", { x1: geo.X0, x2: gxm - 7, y1: geo.YB, y2: geo.YB, class: "m-rule" }, S);
    FK.svg("line", { x1: gxm + 7, x2: geo.X1, y1: geo.YB, y2: geo.YB, class: "m-rule" }, S);
    FK.svg("line", { x1: gxm - 5, y1: geo.YB - 6, x2: gxm - 1, y2: geo.YB + 6, class: "m-line" }, S);
    FK.svg("line", { x1: gxm + 1, y1: geo.YB - 6, x2: gxm + 5, y2: geo.YB + 6, class: "m-line" }, S);

    // bars: one group per token count, two bars (non-localized, localized), from 0
    pairs = [];
    const done = STATIC || grown;
    TOKENS.forEach((t, i) => {
      const g = FK.svg("g", { class: "pair" }, S);
      const p = { g, i };
      p.b0 = FK.svg("rect", { x: gx(i), width: geo.BW, y: geo.YB, height: 0, class: "bar f-baseline" }, g);
      p.b1 = FK.svg("rect", { x: gx(i) + geo.BW + geo.IG, width: geo.BW, y: geo.YB, height: 0, class: "bar f-gold" }, g);
      p.lab = FK.text(g, gx(i) + GW / 2, geo.YB, "", "t-sp", { "text-anchor": "middle", opacity: done ? 1 : 0 });
      if (done) {
        const d = cell[cfg][view][t];
        setBar(p.b0, d.base, false);
        setBar(p.b1, d.loc, false);
      }
      pairs.push(p);

      // hit target: the full column height of this pair's slot
      const hit = FK.svg("rect", {
        x: gx(i) - GG / 2, y: geo.YT, width: GW + GG, height: geo.YB - geo.YT,
        class: "hit", tabindex: "0", "aria-label": hitLabel(p),
      }, S);
      p.hit = hit;
      hit.addEventListener("mousemove", (e) => { hoverOn(p); showTip(tipHtml(p), e.clientX, e.clientY); });
      hit.addEventListener("mouseleave", hoverOff);
      hit.addEventListener("focus", () => {
        hoverOn(p);
        const hr = hit.getBoundingClientRect();
        showTip(tipHtml(p), hr.left + hr.width / 2, hr.top);
      });
      hit.addEventListener("blur", hoverOff);
    });
    phoneLayout();
    pairs.forEach((p) => setLabel(p, false));

    updateSummary();
    S.setAttribute("aria-label", claim());

    // grow once when the chart scrolls into view
    if (!STATIC && !grown) {
      const grow = () => {
        grown = true;
        MO.stagger([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], (i) => {
          const p = pairs[i], d = cell[cfg][view][TOKENS[i]];
          setBar(p.b0, d.base, true);
          setBar(p.b1, d.loc, true);
          if (p.lab) FK.tween(p.lab, { opacity: 1 }, 320);
        }, { each: 42 });
      };
      if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver((es) => {
          if (!es[0].isIntersecting) return;
          io.disconnect();
          grow();
        }, { threshold: 0.3 });
        io.observe(S);
      } else grow();
    } else grown = true;
  }

  // retarget ticks, bars and labels to the current tab and view, with motion
  function applyView(animate) {
    rescale();
    ticks.forEach((t) => {
      const v = t.k * step, yy = geo.y(v);
      t.lab.textContent = String(v);
      if (animate) {
        FK.tween(t.lab, { y: yy + 4.5 });
        if (t.rule) FK.tween(t.rule, { y1: yy, y2: yy });
      } else {
        t.lab.setAttribute("y", yy + 4.5);
        if (t.rule) { t.rule.setAttribute("y1", yy); t.rule.setAttribute("y2", yy); }
      }
    });
    phoneLayout();
    pairs.forEach((p) => {
      const d = cell[cfg][view][TOKENS[p.i]];
      setBar(p.b0, d.base, animate);
      setBar(p.b1, d.loc, animate);
      setLabel(p, animate);
      if (p.lab) p.lab.setAttribute("opacity", 1);
      p.hit.setAttribute("aria-label", hitLabel(p));
    });
    updateSummary();
    S.setAttribute("aria-label", claim());
    hideTip();
    if (tblBuilt) buildTable();
  }

  // SMs view toggle
  const segBtns = [...document.querySelectorAll("#seg button")];
  function setSeg() {
    segBtns.forEach((b) => b.setAttribute("aria-pressed", (b.dataset.v === "on" ? 1 : 0) === view ? "true" : "false"));
  }
  segBtns.forEach((b) => b.addEventListener("click", () => {
    const v = b.dataset.v === "on" ? 1 : 0;
    if (v === view) return;
    view = v;
    setSeg();
    applyView(true);
  }));
  setSeg();

  // config tabs; the table tab follows the chart tab (and the chart follows the table tab)
  const cfgBtns = [...document.querySelectorAll("#cfgseg button")];
  function setCfgSeg() {
    cfgBtns.forEach((b) => b.setAttribute("aria-pressed", b.dataset.c === cfg ? "true" : "false"));
  }
  function setCfg(c, animate) {
    if (c === cfg) return;
    cfg = c;
    setCfgSeg();
    applyView(animate);
  }
  cfgBtns.forEach((b) => b.addEventListener("click", () => setCfg(b.dataset.c, true)));
  setCfgSeg();

  // data table: one tab per config (12 rows), for the current SMs view
  const tblBtn = document.getElementById("tbl-btn");
  const tblWrap = document.getElementById("tbl-wrap");
  let tblBuilt = false;
  function buildTable() {
    let h = '<div class="fig-seg tbl-tabs" role="group" aria-label="Configuration">' +
      CFGS.map((c) => '<button type="button" data-c="' + c + '" aria-pressed="' + (c === cfg) + '">' +
        c + "</button>").join("") + "</div>" +
      '<table class="fig-table"><caption>' + cfg + ", " + (view ? "212/212 SMs · backfill" : "200/212 SMs") +
      ". Combined FC1 + FC2 latency per rank; mean of five " +
      "repeats; CUDA Graph timing; fixed kernel configurations; HBM at 4752 MHz; balanced routing; " +
      "both arms include the FC2 asynchronous-reduction completion fix. Speedup = non-localized ÷ localized. " +
      "Source: minimax_m3_balanced_latencies.csv.</caption>" +
      "<thead><tr><th class=\"num\">Tokens</th><th class=\"num\">Non-localized (µs)</th>" +
      "<th class=\"num\">Localized (µs)</th><th class=\"num\">Speedup</th></tr></thead><tbody>";
    TOKENS.forEach((t) => {
      const d = cell[cfg][view][t];
      h += "<tr><td class=\"num\">" + t.toLocaleString("en-US") + "</td><td class=\"num\">" +
        d.base.toFixed(2) + "</td><td class=\"num\">" + d.loc.toFixed(2) + "</td><td class=\"num new\">" +
        fmtSp(d.sp) + "</td></tr>";
    });
    h += "<tr><td class=\"num\"><b>avg</b></td><td></td><td></td><td class=\"num new\"><b>" +
      fmtSp(avgOf(cfg)) + "</b></td></tr>";
    tblWrap.innerHTML = h + "</tbody></table>";
    tblWrap.querySelectorAll(".tbl-tabs button").forEach((b) => b.addEventListener("click", () => {
      setCfg(b.dataset.c, true);
      buildTable();
      tblWrap.querySelector('.tbl-tabs button[data-c="' + b.dataset.c + '"]').focus();
    }));
  }
  tblBtn.addEventListener("click", () => {
    if (!tblBuilt) { tblBuilt = true; buildTable(); }
    const show = tblWrap.hidden;
    tblWrap.hidden = !show;
    tblBtn.textContent = show ? "Hide table" : "Show table";
    tblBtn.setAttribute("aria-expanded", show);
  });

  // phone re-layout: rebuild the SVG only when the layout mode changes
  window.addEventListener("resize", () => {
    if ((S.clientWidth < 560) !== narrow) build();
  });

  build();
})();
