// Runs in the actual Browser Run page, once the fonts used in the PNG load.
// Offscreen web samples still participate in layout. Only static code goes in
// this script. The readings and labels are always escaped document text.
export const checkDrawing = String.raw`
const measure = (panel) => {
  const fail = (reason, text) => {
    panel.dataset.problem = text;
    return reason;
  };
  const charts = Array.from(panel.querySelectorAll("svg[role=img]"));
  if (!charts.length || charts.some(svg => !svg.getAttribute("aria-label")?.trim()) ||
      !panel.querySelector("table caption") || !panel.querySelector("tbody tr")) return "inaccessible";

  const sheet = panel.getBoundingClientRect();
  const outside = (box,rect) => box.left < rect.left - 1 || box.right > rect.right + 1 ||
        box.top < rect.top - 1 || box.bottom > rect.bottom + 1;
  const labels = [];
  // Printed names can share an SVG text element with the value, either
  // in their own tspan or before the separator on a scatterplot.
  const normal = text => text.trim().replace(/\s+/gu, " ");
  const visible = new Set();
  for (const svg of charts) {
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height || outside(rect,sheet)) return fail("clipped", "frame");
    const frame=getComputedStyle(svg).overflow==="visible" ? sheet:rect;
    if (!svg.querySelector("path,rect,circle,line,polygon,polyline,use")) return fail("missing","marks");
    for (const node of svg.querySelectorAll("text")) {
      const box = node.getBoundingClientRect();
      if (!box.width || node.closest("defs") || !node.checkVisibility({opacityProperty:true,visibilityProperty:true})) continue;
      if (outside(box,frame)) return fail("clipped",node.textContent);
      labels.push({box, text:node.textContent});
      for (const span of node.querySelectorAll("tspan")) {
        if (span.checkVisibility({opacityProperty:true,visibilityProperty:true})) visible.add(normal(span.textContent));
      }
      visible.add(normal(node.textContent.split(" · ")[0]));
    }
  }

  // Panel titles, legend entries and the units can be ordinary HTML.
  // Screen-reader tables, tooltips and SVG titles never prove a visible claim.
  const walker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
  for (let node=walker.nextNode();node;node=walker.nextNode()) {
    if (!node.textContent.trim() || node.parentElement.closest("svg,.sr-only,table,[hidden]")) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const box = range.getBoundingClientRect();
    if (!box.width || !node.parentElement.checkVisibility({opacityProperty:true,visibilityProperty:true})) continue;
    if (outside(box,sheet)) return fail("clipped",node.textContent);
    labels.push({box,text:node.textContent});
  }

  for (const [i, {box,text}] of labels.entries()) {
    for (const other of labels.slice(i + 1)) {
      const x = Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left);
      const y = Math.min(box.bottom, other.box.bottom) - Math.max(box.top, other.box.top);
      if (x > 1 && y > 2) return fail("overlap",text+" / "+other.text);
    }
  }
  for (const label of labels) visible.add(normal(label.text));
  const required = JSON.parse(document.body.dataset.required);
  for (const word of required) {
    if (!visible.has(normal(word))) return fail("missing",word);
  }
  return "clear";
};

Promise.all(["400", "600"].map(weight => document.fonts.load(weight + " 16px Inter")))
  .then(faces => {
    if (!faces.every(found => found.length)) return;
    const results = Array.from(document.querySelectorAll("[data-size]"), measure);
    const report = document.getElementById("proof");
    report.textContent = results.find(result => result !== "clear") ?? "clear";
    report.dataset.ready = "";
  });
`;
