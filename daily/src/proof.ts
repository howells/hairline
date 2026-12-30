// Runs inside the same Browser Run page as the PNG. CSS has loaded and the
// two web sizes keep their layout even though they are outside the picture.
// Only static code goes in the script. Source text stays in escaped HTML.
export const checkDrawing = String.raw`
const measure = (panel) => {
  const svg = panel.querySelector("svg[role=img]");
  if (!svg?.getAttribute("aria-label")?.trim() || !panel.querySelector("tbody tr")) return "inaccessible";
  const rect = svg.getBoundingClientRect();
  if (!rect.width || !rect.height || rect.height > panel.clientHeight + 1 || rect.width > panel.clientWidth + 1) return "clipped";

  const labels = Array.from(svg.querySelectorAll("text"), node => ({
    box: node.getBoundingClientRect(), text: node.textContent
  })).filter(item => item.box.width > 0);

  for (const [i, {box}] of labels.entries()) {
    if (box.left < rect.left - 1 || box.right > rect.right + 1 ||
        box.top < rect.top - 1 || box.bottom > rect.bottom + 1) return "clipped";
    for (const other of labels.slice(i + 1)) {
      const x = Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left);
      const y = Math.min(box.bottom, other.box.bottom) - Math.max(box.top, other.box.top);
      if (x > 1 && y > 2) return "overlap";
    }
  }
  const compact = text => text.replace(/\s/gu, "");
  const visible = labels.map(label => compact(label.text)).join("");
  const required = JSON.parse(document.body.dataset.required);
  if (!labels.length || required.some(word => !visible.includes(compact(word)))) return "missing";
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
