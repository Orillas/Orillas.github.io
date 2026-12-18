(function () {
  const S = document.getElementById("stage");
  const STATIC = /[?&]static\b/.test(location.search) || FK.reduced();

  // Per GPU. Verified 2026-10-08 against (see research/fig1_verified.md):
  // [GB] nvidia.com/en-us/data-center/gb200-nvl72 spec table (superchip column = 2 GPUs; sparse, dense = sparse / 2)
  // [VR] nvidia.com/en-us/data-center/vera-rubin-nvl72 spec table, "NVIDIA Rubin GPU" column
  // [PB] developer.nvidia.com "Inside the NVIDIA Vera Rubin Platform: Six New Chips", Table 2 (Blackwell | Rubin)
  const DATA = [
    { sec: "HBM memory", sub: "8 stacks · HBM3e → HBM4", link: "hbm", rows: [
      { m: "Capacity",   u: "GB",   gb: 186, rb: 288,  d: 0 },             // GB 372/2; VR 288
      { m: "Bandwidth",  u: "TB/s", gb: 7.94, rb: 19.16, d: 2 },           // GB 7936*4*2/8 = 7.94; VR 16128*4.752*2/8 = 19.16
    ]},
    { sec: "Tensor Cores", sub: "Dense, except * (see note)", link: "tc", rows: [
      { m: "BF16",              u: "PFLOPS", gb: 2.5, rb: 4.0,  d: 1 },    // GB 10 sparse /2 /2; VR 4 dense
      { m: "FP8",               u: "PFLOPS", gb: 5.0, rb: 17.5, d: 1 },    // GB 20 sparse /2 /2; VR 17.5 dense
      { m: "NVFP4 training",    u: "PFLOPS", gb: 10,  rb: 35,   d: 0 },    // GB 20 dense /2; VR 35 dense
      { m: "NVFP4 inference",   u: "PFLOPS", gb: 10,  rb: 50,   d: 0, mark: "*" },  // GB 10 dense (20 sparse /2); VR 50 = NVL72 "Sparse specification" (PB: Transformer Engine compute)
    ]},
    { sec: "NVLink", sub: "NVLink 5 → NVLink 6 · bidirectional", link: "nvlink", rows: [
      { m: "Bandwidth",  u: "TB/s", gb: 1.8, rb: 3.0, d: 1 },              // GB 3.6/2; VR 3
    ]},
    { sec: "GPU dies", sub: "Full chip · 2 compute dies each", link: "gpu", rows: [
      { m: "Transistors", u: "billions", tu: "billion", gb: 208, rb: 336, d: 0 },  // PB Table 2
    ]},
    { sec: "Softmax (SFU)", sub: "Per SM per clock, GB200 = 1×", link: "softmax", rows: [
      { m: "FP32 exponentials",      u: "", suf: "×", gb: 1, rb: 2, d: 0 },  // PB Table 2: EX2 ops/clk/SM 16 | 32
      { m: "BF16/FP16 exponentials", u: "", suf: "×", gb: 1, rb: 4, d: 0 },  // PB Table 2: 16 | 64 (FP16); DB: "4x BF16/FP16"
    ]},
  ];

  const num = (row, v) => v.toFixed(row.d) + (row.suf || "");
  const tval = (row, v) => num(row, v) + (row.tu || row.u ? " " + (row.tu || row.u) : "");
  const labelOf = (row) => row.u ? row.m + " · " + row.u : row.m;
  const ratioOf = (row) => row.rb / row.gb;
  const ratioStr = (r) => (Number.isInteger(r) ? String(r) : r.toFixed(1)) + "×";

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

  let bars = [], grown = STATIC, hl = null, io = null, mode = null;

  const line = (p, x1, y1, x2, y2, cls, attrs) =>
    FK.svg("line", Object.assign({ x1, y1, x2, y2, class: cls }, attrs || {}), p);
  const rect = (p, x, y, w, h, cls) => FK.svg("rect", { x, y, width: w, height: h, class: cls }, p);
  const dot = (p, cx, cy) => FK.svg("circle", { cx, cy, r: 2.5, class: "sch-dot" }, p);

  /* one metric row: label + big ratio on one line, then GB200 (green) and
     Vera Rubin (gold) bars on a shared scale, mono value at each bar end */
  function metric(x0, colW, ry, sec, row) {
    const g = FK.svg("g", { "data-link": sec.link }, S);
    const track = colW - 48;  // room for the mono value past the full-width bar (5 chars, e.g. "19.16")
    const full = Math.max(row.gb, row.rb);
    const bw = track * row.gb / full, gw = track * row.rb / full;
    FK.text(g, x0, ry + 13, labelOf(row), "t-lab-b");
    FK.text(g, x0 + colW, ry + 16, ratioStr(ratioOf(row)), "t-ratio", { "text-anchor": "end" });
    const fin = STATIC || grown;
    const b1 = rect(g, x0, ry + 24, fin ? bw : 0, 8, "b-baseline");
    const b2 = rect(g, x0, ry + 40, fin ? gw : 0, 8, "b-gold");
    bars.push({ el: b1, w: bw }, { el: b2, w: gw });
    FK.text(g, x0 + bw + 6, ry + 31, num(row, row.gb), "t-vb");
    const rv = FK.text(g, x0 + gw + 6, ry + 47, num(row, row.rb), "t-vg");
    if (row.mark) {  // footnote mark as a small superscript on the value
      const sup = FK.svg("tspan", { dy: -5, "font-size": "8.5px" }, rv);
      sup.textContent = row.mark;
    }
    const tipHtml = "<b>" + sec.sec + " · " + row.m + "</b><br>GB200 " + tval(row, row.gb) +
      " · Vera Rubin " + tval(row, row.rb) + (row.mark ? "<sup>" + row.mark + "</sup>" : "") + " · " + ratioStr(ratioOf(row));
    const hit = rect(g, x0, ry, colW, 56, "hit");
    hit.setAttribute("tabindex", "0");
    hit.setAttribute("aria-label", sec.sec + ", " + row.m + ": GB200 " + tval(row, row.gb) +
      ", Vera Rubin " + tval(row, row.rb) + (row.mark || "") + ", ratio " + ratioStr(ratioOf(row)));
    hit.addEventListener("mousemove", (e) => showTip(tipHtml, e.clientX, e.clientY));
    hit.addEventListener("mouseleave", hideTip);
    hit.addEventListener("focus", () => {
      const b = hit.getBoundingClientRect();
      showTip(tipHtml, b.left + b.width / 2, b.top);
    });
    hit.addEventListener("blur", hideTip);
  }

  /* hairline rule, bold section title, mono muted sub line, then the rows */
  function section(x0, colW, sy, sec) {
    const g = FK.svg("g", { "data-link": sec.link }, S);
    line(g, x0, sy, x0 + colW, sy, "m-rule");
    FK.text(g, x0, sy + 17, sec.sec, "t-sec");
    FK.text(g, x0, sy + 33, sec.sub, "t-sub");
    sec.rows.forEach((row, ri) => metric(x0, colW, sy + 46 + ri * 62, sec, row));
  }

  const ROWS = (sec) => sec.rows.length;

  /* leader line from a section edge to its schematic part, dot at the target */
  function leader(link, x1, y1, x2, y2) {
    const g = FK.svg("g", { "data-link": link }, S);
    line(g, x1, y1, x2, y2, "m-line");
    dot(g, x2, y2);
  }

  /* top of the center column: NVL72 rack strip — two rows of GPU trays around
     one row of NVLink switches, all-to-all fan of thin crossing lines */
  function rack() {
    FK.text(S, 365, 18, "NVL72 · 72 GPUS · ALL-TO-ALL NVLINK", "t-sch", { "text-anchor": "middle" });
    const g = FK.svg("g", { "data-link": "nvlink" }, S);
    const trayX = (i) => 256 + i * 25, swX = (i) => 253 + i * 25.5;
    for (let i = 0; i < 9; i++) {
      rect(g, trayX(i), 26, 18, 8, "m-computed");
      rect(g, trayX(i), 66, 18, 8, "m-computed");
    }
    for (let i = 0; i < 9; i++) rect(g, swX(i), 44, 20, 14, "m-computed sch-hot");
    for (let i = 0; i < 9; i++)
      for (let j = Math.max(0, i - 1); j <= Math.min(8, i + 1); j++) {
        line(g, trayX(i) + 9, 34, swX(j) + 10, 44, "sch-fan");
        line(g, trayX(i) + 9, 66, swX(j) + 10, 58, "sch-fan");
      }
    // one GPU marked, dotted zoom lines down to the package below
    rect(g, trayX(3) + 2, 66, 14, 8, "sch-mark");
    line(S, trayX(3) + 4, 74, 254, 148, "m-line", { "stroke-dasharray": "2 3" });
    line(S, trayX(3) + 14, 74, 476, 148, "m-line", { "stroke-dasharray": "2 3" });
  }

  /* middle: one GPU package — 8 HBM stacks, 2 compute dies with SM cells,
     a die-to-die link, NVLink I/O bars on the sides */
  function gpuPackage(narrow) {
    const px = narrow ? 40 : 252, pw = narrow ? 280 : 226;
    const py = narrow ? 8 : 148, ph = narrow ? 156 : 226;
    rect(S, px, py, pw, ph, "m-computed");
    const stackW = narrow ? 60 : 47, stackH = narrow ? 24 : 30, gap = 8;
    const sx = (i) => px + (pw - 4 * stackW - 3 * gap) / 2 + i * (stackW + gap);
    const ty = narrow ? py + 8 : py + 12, by = narrow ? py + 122 : py + 184;
    const hbm = FK.svg("g", { "data-link": "hbm" }, S);
    for (let i = 0; i < 4; i++) {
      rect(hbm, sx(i), ty, stackW, stackH, "sch-inner sch-hot");
      rect(hbm, sx(i), by, stackW, stackH, "sch-inner sch-hot");
      FK.text(hbm, sx(i) + stackW / 2, ty + stackH / 2 + 4, "HBM", "t-sch", { "text-anchor": "middle" });
      FK.text(hbm, sx(i) + stackW / 2, by + stackH / 2 + 4, "HBM", "t-sch", { "text-anchor": "middle" });
    }
    const dieY = narrow ? py + 42 : py + 54, dieH = narrow ? 70 : 116;
    const ioW = 9, dieW = narrow ? 124 : 88;
    const d1x = px + (narrow ? 8 : 7) + ioW + 4, d2x = px + pw - (narrow ? 8 : 7) - ioW - 4 - dieW;
    if (!narrow) {
      const nvio = FK.svg("g", { "data-link": "nvlink" }, S);
      rect(nvio, px + 7, dieY, ioW, dieH, "m-computed sch-hot");
      rect(nvio, px + pw - 7 - ioW, dieY, ioW, dieH, "m-computed sch-hot");
      [px + 7 + ioW / 2, px + pw - 7 - ioW / 2].forEach((cx) =>
        FK.text(nvio, cx, dieY + dieH / 2, "NVLINK I/O", "t-sch",
          { "text-anchor": "middle", transform: "rotate(-90 " + cx + " " + (dieY + dieH / 2) + ")" }));
    }
    const gpu = FK.svg("g", { "data-link": "gpu" }, S);
    [d1x, d2x].forEach((dx) => {
      rect(gpu, dx, dieY, dieW, dieH, "sch-die sch-hot");
      const cols = narrow ? 8 : 6, rowsC = narrow ? 4 : 8;
      const cw = narrow ? 10 : 9, ch = narrow ? 9 : 8, cgx = 5, cgy = narrow ? 6 : 5;
      const gx = dx + (dieW - cols * cw - (cols - 1) * cgx) / 2;
      const gy = dieY + (dieH - rowsC * ch - (rowsC - 1) * cgy) / 2;
      for (let r = 0; r < rowsC; r++)
        for (let c = 0; c < cols; c++) rect(gpu, gx + c * (cw + cgx), gy + r * (ch + cgy), cw, ch, "sch-sm");
    });
    rect(gpu, (d1x + dieW + d2x) / 2 - 2.5, dieY + dieH / 2 - 22, 5, 44, "m-computed");  // die-to-die link
    if (!narrow) {
      // one SM marked, dotted zoom lines down to the SM box
      const mx = d1x + (88 - 6 * 9 - 5 * 5) / 2 + 2 * 14, my = dieY + 8 + 5 * 13;
      rect(gpu, mx, my, 9, 8, "sch-mark");
      line(S, mx + 1, my + 8, 254, 412, "m-line", { "stroke-dasharray": "2 3" });
      line(S, mx + 8, my + 8, 476, 412, "m-line", { "stroke-dasharray": "2 3" });
    }
  }

  /* bottom: one streaming multiprocessor — 4 columns of cells, labeled rows;
     Tensor Core emphasized, SFU cells striped */
  function smBox() {
    FK.text(S, 365, 402, "ONE STREAMING MULTIPROCESSOR", "t-sch", { "text-anchor": "middle" });
    rect(S, 252, 412, 226, 152, "m-computed");
    const cx = (i) => 342 + i * 34, cw = 28;
    const row = (y, h, label, cls, cells) => {
      const g = cells ? FK.svg("g", { "data-link": cells }, S) : FK.svg("g", {}, S);
      FK.text(g, 332, y + h / 2 + 4, label, cls || "t-mut", { "text-anchor": "end" });
      for (let i = 0; i < 4; i++) rect(g, cx(i), y, cw, h, "sch-inner" + (cells ? " sch-hot" : ""));
      return g;
    };
    row(428, 8, "Scheduler");
    row(444, 16, "Registers");
    row(468, 16, "FP32/INT32");
    row(492, 26, "Tensor Core", "t-lab-b", "tc");
    const sfu = row(526, 20, "SFU · exp", "t-lab-b", "softmax");
    for (let i = 0; i < 4; i++)
      for (let k = 1; k <= 8; k++)
        line(sfu, cx(i) + k * 3, 527.5, cx(i) + k * 3, 544.5, "m-rule");
  }

  function buildWide() {
    S.setAttribute("viewBox", "0 0 736 574");
    rack();
    gpuPackage(false);
    smBox();
    leader("hbm", 236, 100, 257, 175);
    leader("tc", 236, 358, 253, 505);
    leader("nvlink", 494, 90, 479, 51);
    leader("gpu", 494, 208, 458, 206);
    leader("softmax", 494, 412, 479, 536);
    const [hbm, tc, nv, gpu, sm] = DATA;
    section(0, 236, 8, hbm);
    section(0, 236, 196, tc);
    section(494, 242, 8, nv);
    section(494, 242, 140, gpu);
    section(494, 242, 330, sm);
  }

  function buildNarrow() {
    S.setAttribute("viewBox", "0 0 360 1148");
    gpuPackage(true);
    let sy = 184;
    DATA.forEach((sec) => {
      section(0, 360, sy, sec);
      sy += 46 + ROWS(sec) * 62 + 26;
    });
  }

  function build() {
    const narrow = S.clientWidth < 560;
    const m = narrow ? "n" : "w";
    if (m === mode) return;
    mode = m;
    if (hl) { hl.destroy(); hl = null; }
    if (io) { io.disconnect(); io = null; }
    S.innerHTML = "";
    bars = [];
    if (narrow) buildNarrow(); else buildWide();
    hl = MO.highlight(S);
    if (STATIC || grown) return;
    const grow = () => {
      grown = true;
      const pairs = [];
      for (let i = 0; i < bars.length; i += 2) pairs.push([bars[i], bars[i + 1]]);
      MO.stagger(pairs, (pair) => pair.forEach((b) => MO.spring(b.el, { width: b.w })), { each: 50 });
    };
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver((es) => {
        if (!es[0].isIntersecting) return;
        io.disconnect(); io = null;
        grow();
      }, { threshold: 0.25 });
      io.observe(S);
    } else {
      grow();
    }
  }
  build();
  window.addEventListener("resize", build);

  // data table toggle
  const tblBtn = document.getElementById("tbl-btn");
  const tblWrap = document.getElementById("tbl-wrap");
  let built = false;
  tblBtn.addEventListener("click", () => {
    if (!built) {
      built = true;
      let h = '<table class="fig-table"><caption>Sources: NVIDIA GB200 NVL72 and Vera Rubin NVL72 ' +
        "product pages (spec tables); NVIDIA developer blogs on the Rubin platform and the Rubin GPU. Ratios are Rubin ÷ GB200.</caption>" +
        '<thead><tr><th>Metric</th><th class="num">GB200 NVL72 (per GPU)</th>' +
        '<th class="num">Vera Rubin NVL72 (per GPU)</th><th class="num">Rubin ÷ GB200</th></tr></thead><tbody>';
      DATA.forEach((sec) => {
        h += '<tr><th colspan="4">' + sec.sec + " · " + sec.sub + "</th></tr>";
        sec.rows.forEach((row) => {
          h += "<tr><td>" + row.m + '</td><td class="num">' + tval(row, row.gb) + '</td>' +
            '<td class="num new">' + tval(row, row.rb) + (row.mark ? "<sup>" + row.mark + "</sup>" : "") + '</td>' +
            '<td class="num">' + ratioStr(ratioOf(row)) + "</td></tr>";
        });
      });
      tblWrap.innerHTML = h + "</tbody></table>";
    }
    const show = tblWrap.hidden;
    tblWrap.hidden = !show;
    tblBtn.textContent = show ? "Hide table" : "Show table";
    tblBtn.setAttribute("aria-expanded", show);
  });
})();
