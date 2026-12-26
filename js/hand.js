// The single-line marker alphabet from the showreel. x runs right, y runs up, letters are 1 tall.
const c = (...p) => ({ p, soft: true }), l = (...p) => ({ p });
const O = c([.34,1],[.10,.86],[.02,.5],[.12,.12],[.36,0],[.60,.14],[.67,.5],[.57,.88],[.30,1.01]);
const A = {
  A:[.66,l([0,0],[.32,1.02],[.66,0]),l([.12,.36],[.54,.38])],
  B:[.6,l([.06,1],[.05,0]),c([.04,1],[.36,.98],[.5,.78],[.34,.55],[.06,.53]),c([.3,.54],[.58,.4],[.54,.12],[.32,0],[.05,.01])],
  C:[.62,c([.6,.86],[.4,1],[.14,.88],[.03,.5],[.14,.12],[.4,0],[.62,.14])],
  D:[.62,l([.06,1],[.05,0]),c([.03,1],[.36,.94],[.6,.55],[.46,.12],[.04,0])],
  E:[.6,l([.58,.98],[.06,1],[.05,.01],[.6,0]),l([.06,.51],[.48,.52])],
  F:[.56,l([.56,.98],[.06,1],[.05,0]),l([.06,.52],[.46,.53])],
  G:[.66,c([.6,.86],[.4,1],[.14,.88],[.03,.5],[.14,.12],[.4,0],[.62,.12]),l([.62,.12],[.63,.46],[.38,.45])],
  H:[.62,l([.06,1],[.05,0]),l([.56,1.02],[.58,.01]),l([.04,.52],[.6,.5])],
  I:[.12,l([.06,1],[.05,0])],
  J:[.48,c([.44,1],[.45,.3],[.34,.03],[.12,.02],[.02,.22])],
  K:[.58,l([.06,1],[.05,0]),l([.54,1],[.07,.46]),l([.2,.58],[.58,0])],
  L:[.56,l([.07,1],[.05,.01],[.56,0])],
  M:[.84,l([.03,0],[.1,1],[.42,.28],[.74,1.01],[.82,0])],
  N:[.62,l([.05,0],[.06,1],[.56,.02],[.57,1.02])],
  O:[.68,O],
  P:[.58,l([.06,0],[.05,1]),c([.03,.99],[.42,.98],[.58,.76],[.42,.5],[.07,.46])],
  Q:[.7,O,l([.42,.22],[.7,-.06])],
  R:[.62,l([.06,0],[.05,1]),c([.03,.99],[.42,.98],[.58,.78],[.42,.55],[.07,.5]),l([.28,.51],[.62,0])],
  S:[.62,c([.62,.88],[.4,1],[.14,.93],[.06,.74],[.2,.57],[.48,.47],[.6,.28],[.5,.07],[.24,0],[.02,.12])],
  T:[.62,l([0,.99],[.62,1]),l([.32,1],[.3,0])],
  U:[.62,c([.05,1],[.04,.35],[.14,.05],[.34,0],[.52,.1],[.58,.42],[.58,1.01])],
  V:[.62,l([0,1],[.3,0],[.62,1.02])],
  W:[.82,l([0,1],[.2,0],[.4,.66],[.6,0],[.82,1.02])],
  X:[.6,l([.02,1],[.6,0]),l([.58,1.01],[0,0])],
  Y:[.6,l([0,1],[.3,.5]),l([.6,1.01],[.26,0])],
  Z:[.6,l([.03,.99],[.58,1],[.01,.01],[.6,0])],
  "'":[.1,l([.06,1],[.04,.76])], " ":[.24]
};
export function smooth(P, n = 7) {
  const Q = [P[0], ...P, P[P.length - 1]], o = [];
  for (let i = 0; i + 3 < Q.length; i++) for (let j = 0; j < n; j++) {
    const t = j / n, [a, b, d, e] = Q.slice(i, i + 4);
    o.push([0, 1].map(k => .5 * (2*b[k] + (d[k]-a[k])*t + (2*a[k]-5*b[k]+4*d[k]-e[k])*t*t + (3*b[k]-a[k]-3*d[k]+e[k])*t**3)));
  }
  return [...o, P[P.length - 1]];
}
export const length = P => P.reduce((s, p, i) => i ? s + Math.hypot(p[0]-P[i-1][0], p[1]-P[i-1][1]) : 0, 0);
export function write(text, gap = .15) {
  let x = 0; const strokes = [];
  for (const ch of text.toUpperCase().replace(/’/g, "'")) {
    const [w, ...S] = A[ch] || A[" "];
    for (const s of S) strokes.push((s.soft ? smooth(s.p) : s.p).map(([a, b]) => [a + x, b]));
    x += w + gap;
  }
  return { strokes, width: x - gap };
}
export function headings(still) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -18% 0px" });
  document.querySelectorAll("[data-hand]").forEach(h => {
    const { strokes, width } = write(h.textContent), total = strokes.reduce((s, p) => s + length(p), 0), T = Math.min(1.9, .5 + total * .055);
    let at = 0;
    h.setAttribute("aria-label", h.textContent);
    h.innerHTML = `<svg viewBox="-.08 -.1 ${(width + .16).toFixed(3)} 1.2" aria-hidden="true">` + strokes.map(p => {
      const d = length(p) / total, s = `<path pathLength="1" style="--t:${(at * T).toFixed(3)}s;--d:${Math.max(.09, d * T * 1.7).toFixed(3)}s" d="M${p.map(q => q[0].toFixed(3) + " " + (1 - q[1]).toFixed(3)).join("L")}"/>`;
      at += d; return s;
    }).join("") + "</svg>";
    still ? h.classList.add("is-in") : io.observe(h);
  });
}
