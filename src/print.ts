/* Copies a piece of laid-out HTML onto a canvas, so it can be torn. Handles exactly what the sheets
   use: solid backgrounds, solid borders, text, bullets and underlines. Not a general renderer. */
const widths: [number, string][] = [[75, "condensed"], [87.5, "semi-condensed"], [100, "normal"], [112.5, "semi-expanded"], [125, "expanded"]];
const stretch = (v: string) => {
  const n = parseFloat(v) || 100;
  return widths.reduce((a, b) => (Math.abs(b[0] - n) < Math.abs(a[0] - n) ? b : a))[1];
};
const clear = (c: string) => c === "transparent" || c === "rgba(0, 0, 0, 0)";

/** Pasted-paper creases and worn ink, laid over posters in both the HTML and the copy. */
export const grain = new Image();

export function print(el: HTMLElement, w: number, h: number, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const c = canvas.getContext("2d")!;
  c.scale(canvas.width / w, canvas.height / h);
  const o = el.getBoundingClientRect(), range = document.createRange();
  c.textBaseline = "alphabetic";

  const box = (e: HTMLElement, s: CSSStyleDeclaration) => {
    const r = e.getBoundingClientRect(), x = r.left - o.left, y = r.top - o.top;
    if (!clear(s.backgroundColor)) {
      c.fillStyle = s.backgroundColor;
      c.fillRect(x, y, r.width, r.height);
    }
    const t = parseFloat(s.borderTopWidth), b = parseFloat(s.borderBottomWidth), l = parseFloat(s.borderLeftWidth), q = parseFloat(s.borderRightWidth);
    if (t) (c.fillStyle = s.borderTopColor), c.fillRect(x, y, r.width, t);
    if (b) (c.fillStyle = s.borderBottomColor), c.fillRect(x, y + r.height - b, r.width, b);
    if (l) (c.fillStyle = s.borderLeftColor), c.fillRect(x, y, l, r.height);
    if (q) (c.fillStyle = s.borderRightColor), c.fillRect(x + r.width - q, y, q, r.height);
  };

  const picture = (svg: SVGSVGElement) => {
    for (const p of svg.querySelectorAll("path")) {
      const m = p.getScreenCTM(), s = getComputedStyle(p);
      if (!m) continue;
      const d = new Path2D(p.getAttribute("d")!);
      c.save();
      c.transform(m.a, m.b, m.c, m.d, m.e - o.left, m.f - o.top);
      if (s.fill !== "none") (c.fillStyle = s.fill), c.fill(d);
      if (s.stroke !== "none") {
        c.strokeStyle = s.stroke;
        c.lineWidth = parseFloat(s.strokeWidth);
        c.lineCap = c.lineJoin = "round";
        c.stroke(d);
      }
      c.restore();
    }
  };

  const walk = (e: HTMLElement) => {
    if (e.classList.contains("pull")) return;
    const s = getComputedStyle(e);
    if (s.display === "none") return;
    box(e, s);
    const size = parseFloat(s.fontSize);
    const font = `${s.fontStyle} ${s.fontWeight} ${stretch(s.fontStretch)} ${size}px ${s.fontFamily}`;
    const line = s.textDecorationLine.includes("underline");
    let first = e.tagName === "LI";
    for (const n of e.childNodes) {
      if (n instanceof SVGSVGElement) picture(n);
      else if (n instanceof HTMLElement) walk(n);
      else if (n instanceof Text) {
        c.font = font;
        c.fillStyle = s.color;
        const up = c.measureText("x").fontBoundingBoxAscent;
        for (const m of n.data.matchAll(/\S+/g)) {
          range.setStart(n, m.index);
          range.setEnd(n, m.index + m[0].length);
          const r = range.getClientRects()[0];
          if (!r) continue;
          const x = r.left - o.left, y = r.top - o.top + up;
          if (first) {
            c.beginPath();
            c.arc(x - size * 0.72, y - size * 0.29, size * 0.17, 0, 7);
            c.fill();
            first = false;
          }
          c.fillText(m[0], x, y, r.width + 0.5); // never wider than the real text, whatever the browser does with font widths
          if (line) c.fillRect(x, y + size * 0.13, r.width, Math.max(1, size * 0.06));
        }
      }
    }
  };
  walk(el);
  if (el.dataset.bill !== undefined && grain.complete && grain.naturalWidth) {
    const p = c.createPattern(grain, "repeat")!;
    p.setTransform(new DOMMatrix().scale(0.625));
    c.fillStyle = p;
    c.fillRect(0, 0, w, h);
  }
  return canvas;
}
