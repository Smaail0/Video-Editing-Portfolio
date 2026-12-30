// The desk: one sheet of paper that scrolls with the page, seen straight from above.
// The canvas lies on top of the page: objects cover the text, and the "paper" only draws their shadows.
// Objects are placed on empty boxes in the HTML ([data-at]), so the layout lives in the CSS.
import * as T from "/vendor/three.js";
import { write, length, smooth } from "./hand.js";
import { tapes } from "./data.js";

const LANDS = .06; // the reel tape is open this far (in screens) into its section: one scroll from the top
const U = 100, FOV = 24, rad = d => d * Math.PI / 180, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export function bezier(x1, y1, x2, y2) {
  const f = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return x => { if (x <= 0) return 0; if (x >= 1) return 1; let a = 0, b = 1, t = x; for (let i = 0; i < 24; i++) { t = (a + b) / 2; f(x1, x2, t) < x ? a = t : b = t; } return f(y1, y2, t); };
}
export const land = bezier(.265, 0, .012, 1), turn = bezier(.857, 0, .12, 1), swing = bezier(.66, 0, .16, 1), soft = t => t * t * (3 - 2 * t), silk = t => { t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10); };
const COL = { blue: [.010,.070,.90], sky: [.10,.42,1], yellow: [.95,.62,.03], coral: [.92,.10,.045], cream: [.86,.80,.68], ink: [.008,.009,.014], white: [.86,.86,.84], lilac: [.42,.36,.86], label: [.88,.85,.78], dark: [.02,.021,.028], pencil: [.13,.14,.18], red: [.75,.07,.04] };

// Sunlight through a window: soft slanted bars, fixed to the page. Works because the camera never tilts.
const fade = { value: new T.Vector2(-9, -14) }; // page heights where the paper starts and stops turning into plain cream
T.MeshStandardMaterial.prototype.onBeforeCompile = function (s) { s.uniforms.uFade = fade; };
T.ShaderChunk.lights_pars_begin += `
uniform vec2 uFade;float deskWindow(vec3 w){vec2 q=w.xy-vec2(-.42,.62)*w.z;float a=.42;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;
 vec2 d=abs(fract(vec2(q.x/4.6,q.y/9.4)+.5)-.5)*vec2(4.6,9.4);float b=smoothstep(.10,.42,d.x)*smoothstep(.10,.46,d.y);return mix(1.,mix(.50,1.,b),smoothstep(uFade.y,uFade.x,w.y));}`;
T.ShaderChunk.lights_fragment_begin = T.ShaderChunk.lights_fragment_begin.replace("getDirectionalLightInfo( directionalLight, directLight );", "getDirectionalLightInfo( directionalLight, directLight );\n directLight.color *= deskWindow(cameraPosition - vViewPosition);");

export async function makeDesk(canvas, { still }) {
  const phone = matchMedia("(max-width:820px)").matches || matchMedia("(pointer:coarse)").matches;
  // On touch screens the browser scrolls before scripts hear about it. So keycaps and notes are pictures in the page
  // (assets/bake, made by tools/bake.js), the desk canvas is parked on one section at a time and scrolls with it, and
  // the flying tape has a pinned layer of its own.
  const glide = phone; let fly = null;
  if (glide) { document.documentElement.classList.add("glide"); const d = document.createElement("div"); d.className = "fly"; d.append(fly = document.createElement("canvas")); d.ariaHidden = "true"; canvas.after(d); }
  const renderer = el => { const R = new T.WebGLRenderer({ canvas: el, antialias: true, alpha: true, powerPreference: "high-performance" }); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.NoToneMapping; return R; };
  const R = renderer(canvas), F = glide ? renderer(fly) : null;
  const S = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, 1, 80);
  // a few softboxes for the plastic to reflect
  { const e = new T.Scene(), box = new T.BoxGeometry(), add = (c, i, s, p) => { const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.scale.set(...s); m.position.set(...p); e.add(m); };
    add("#c9cbd6", .8, [30, 30, 30], [0, 0, 0]); add("#ffffff", 7, [7, 4, .1], [-5, 6, 12]); add("#ffffff", 4, [2, 9, .1], [8, -2, 12]); add("#ffffff", 3, [.1, 9, 6], [-13, 0, 4]);
    for (const x of [R, F]) if (x) x.env = new T.PMREMGenerator(x).fromScene(e, .035).texture; S.environment = R.env; S.environmentIntensity = .42; }
  const sun = new T.DirectionalLight("#fff8ee", 2.08); sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
  const sky = new T.HemisphereLight("#eef1ff", "#e6e5e6", 1.0); S.add(sun, sun.target, sky); sun.layers.enableAll(); sky.layers.enableAll();

  let awakeB = 0, wasEnd = null, idle = 1 / 60, load = 1 / 60, drew = false, count = 0, filmAt = 0; const wakeB = ms => { if (glide) awakeB = Math.max(awakeB, performance.now() + ms); else wake(ms); }, wakeM = ms => wasEnd ? wake(ms) : wakeB(ms); // B: the flying layer, M: wherever the main tape is
  const [gltf] = await Promise.all([new T.GLTFLoader().loadAsync("/assets/models/desk.glb"), document.fonts.load("700 40px Unbounded").catch(() => {})]);
  const paper = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshStandardMaterial({ roughness: 1, transparent: true, depthWrite: false })); paper.receiveShadow = true; paper.renderOrder = -1; S.add(paper);
  // 1.11 is the full light on a white sheet; whatever is missing from it becomes shadow over the page
  paper.material.onBeforeCompile = s => { s.uniforms.uFade = fade; s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "float lit = clamp(dot(outgoingLight, vec3(.3333)) / 1.09, 0., 1.);\n gl_FragColor = vec4(.012, .013, .030, 1. - pow(lit, .4545));"); };

  const under = new T.Mesh(paper.geometry, new T.MeshStandardMaterial({ roughness: 1, transparent: true, depthWrite: false })); under.receiveShadow = true; under.renderOrder = -1; under.layers.set(1); if (glide) S.add(under);
  const noBars = { value: new T.Vector2(1e6, 1e5) }; // the flying layer only draws the tape's shadow, the window light is already on the desk
  under.material.onBeforeCompile = s => { s.uniforms.uFade = noBars; s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "float litB = clamp(dot(outgoingLight, vec3(.3333)) / 1.09, 0., 1.);\n gl_FragColor = vec4(.012, .013, .030, 1. - pow(litB, .4545));"); };

  // ---- parts
  const mats = {}, mat = (c, rough = .42, more) => mats[c + rough] ||= new T.MeshStandardMaterial({ color: new T.Color().setRGB(...COL[c]), roughness: rough, ...more });
  const parts = {}; gltf.scene.traverse(o => { if (o.isMesh) { const [g, m] = (o.userData.part ? o.name : o.name).split("|"); (parts[o.userData.group || g] ||= []).push([o.userData.name || m || o.material.name, o.geometry, o.material.name]); } });
  const part = (name, pick) => { const g = new T.Group(); for (const [, geo, mn] of parts[name] || []) { const m = pick(mn); if (!m) continue; const x = new T.Mesh(geo, m); x.castShadow = x.receiveShadow = true; g.add(x); } return g; };
  const film = new T.PlaneGeometry(1.92, 1.08), texLoader = new T.TextureLoader();
  const still_ = src => { let done; const ready = new Promise(r => done = r), t = texLoader.load(src, () => { done(); wake(400); wakeB(400); }, undefined, done); t.colorSpace = T.SRGBColorSpace; t.userData.ready = ready; return t; };
  function label(text, fill = "#0c0d12") {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 128; const x = c.getContext("2d"); x.fillStyle = fill; x.textBaseline = "middle";
    let s = 92; do x.font = `700 ${s -= 4}px Unbounded, sans-serif`; while (x.measureText(text).width > 1000); x.fillText(text, 6, 68);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(2.24, .28), new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(-.26, .79, .2475); return m;
  }
  function tape(color, text, poster, year) {
    const G = new T.Group(), light = color === "cream" || color === "yellow";
    G.add(part("tape", n => /Window/.test(n) ? null : /shell/.test(n) ? mat(color, .34) : /label/.test(n) ? mat("label", .85) : /dark/.test(n) ? mat("dark", .5) : /Screw/.test(n) ? mat("white", .3) : /red/.test(n) ? (year ? mat("red", .8) : null) : /Print/.test(n) ? mat(/0/.test(n) ? "coral" : /1/.test(n) ? "yellow" : "blue", .8) : mat("ink")));
    const f = new T.Mesh(film, new T.MeshBasicMaterial({ map: poster ? still_(poster) : null, toneMapped: false })); f.position.set(0, .02, .15); G.add(f, label(text)); if (phone) G.traverse(o => { if (o.isMesh) o.castShadow = o.material === mats[color + .34]; }); // the shell alone throws the same shadow
    const hubs = [part("hubL", () => mat("white", .4)), part("hubR", () => mat("white", .4))]; hubs.forEach((h, i) => { if (phone) h.traverse(o => o.castShadow = false); h.position.set(i ? .62 : -.62, -.80, .262); G.add(h); });
    if (year) { // side B, seen while it turns
      const b = new T.Mesh(film, f.material), l = label("SIDE B", "#f3ead6"); b.rotation.y = l.rotation.y = Math.PI; b.position.set(0, .02, -.17); l.position.set(-.26, .79, -.286); G.add(b, l); }
    G.userData = { film: f, hubs, poster: f.material.map }; return G;
  }
  const key = (name, c, l = "white") => { const G = new T.Group(), k = part(name, n => /Legend/.test(n) ? mat(l, .6) : mat(c, .38)); G.add(k); G.userData.cap = k; return G; };

  // marker line: a flat ribbon that can be drawn from start to end
  function ink(P, w, m) {
    const pts = []; P.forEach((p, i) => { if (i) { const q = P[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0]-q[0], p[1]-q[1]) / .03)); for (let k = 1; k <= n; k++) pts.push([mix(q[0], p[0], k / n), mix(q[1], p[1], k / n)]); } else pts.push(p); });
    const v = [], K = 32, disc = ([x, y]) => { for (let k = 0; k < K; k++) { const a = k / K * 6.2832, b = (k + 1) / K * 6.2832; v.push(x, y, 0, x + Math.cos(a) * w, y + Math.sin(a) * w, 0, x + Math.cos(b) * w, y + Math.sin(b) * w, 0); } };
    disc(pts[0]);
    for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], L = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1, nx = -(b[1]-a[1]) / L * w, ny = (b[0]-a[0]) / L * w; v.push(a[0]-nx, a[1]-ny, 0, b[0]-nx, b[1]-ny, 0, b[0]+nx, b[1]+ny, 0, a[0]-nx, a[1]-ny, 0, b[0]+nx, b[1]+ny, 0, a[0]+nx, a[1]+ny, 0); disc(b); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(v.map((_, i) => i % 3 === 2 ? 1 : 0), 3));
    const o = new T.Mesh(g, m); o.receiveShadow = true; o.userData = { pts, len: length(pts), set(t) { const n = clamp(t); o.visible = n > 0; g.setDrawRange(0, (K + Math.round(n * (pts.length - 1)) * (K + 2)) * 3); } };
    return o;
  }

  // ---- layout: measure the boxes once, scrolling only moves the camera
  const at = {}; let vw = 1, vh = 1, sharp = phone ? 1.6 : 2, size = "";
  const A = { el: canvas, top: 0, h: 1, H: 1 }, B = glide ? { el: fly, top: 0, h: 1, H: 1 } : A; let V = A; // views: the desk and the flying layer
  const boxes = [...document.querySelectorAll("[data-at]")];
  function measure() {
    vw = document.documentElement.clientWidth; A.h = canvas.clientHeight || innerHeight; B.h = B.el.clientHeight || innerHeight; vh = glide ? B.h - 120 : B.h; // the flying layer reaches under Safari's floating bar
    const now_ = [vw, A.h, vh, document.body.offsetHeight, sharp].join(); if (now_ === size) return; size = now_; // the address bar sliding away changes nothing here
    for (const [v, x] of [[A, R], [B, F]]) if (x) { x.setPixelRatio(Math.min(devicePixelRatio || 1, sharp)); x.setSize(vw, v.h, false); v.H = v.h / U / 2 / Math.tan(rad(FOV / 2)); }
    const sy = scrollY; for (const b of boxes) { const r = b.getBoundingClientRect(); at[b.dataset.at] = { x: r.left + r.width / 2, y: r.top + sy + r.height / 2, w: r.width, h: r.height }; }
    const reel = document.querySelector(".reel"), r = reel.getBoundingClientRect(), st = reel.firstElementChild.offsetHeight; at.film.y = st / 2; at.reel = { top: r.top + sy, end: r.bottom + sy - st, h: st };
    const hero = document.querySelector(".hero").offsetHeight; fade.value.set(-hero * .56 / U, -hero * .95 / U);
    paper.scale.set(vw / U * 1.02, A.h / U * 1.02, 1); under.scale.set(vw / U * 1.02, B.h / U * 1.02, 1); if (glide) { fly.parentNode.style.height = at.reel.end + B.h + "px"; anchor(true); }
    props.forEach(p => p.home?.()); layoutTitle(); wake(900); wakeB(900);
  }
  // puts an object so it shows at page position (px, py) even when it is lifted by z
  const camY = () => -(V.top + V.h / 2) / U;
  function look(v) { // camera and sun over one view
    const y = -(v.top + v.h / 2) / U, c = sun.shadow.camera, e = Math.max(vw, v.h) / U * .62 + 2;
    cam.aspect = vw / v.h; cam.position.set(0, y, v.H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (c.right !== e) { c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.near = 1; c.far = 60; c.updateProjectionMatrix(); }
    sun.target.position.set(0, y, 0); sun.position.set(-10.5, y + 15.5, 25); sun.target.updateMatrixWorld(); 
    if (!glide) return paper.position.set(0, y, 0);
    if (v === A) { paper.position.set(0, A.top ? -A.cy / U : y, 0); paper.scale.y = A.top ? Math.min(A.h, 580) / U : A.h / U * 1.02; }
    else { const s = main.scale.x, z = main.position.z, k = v.H / (v.H - z); under.position.set(main.position.x * k + z * .2, y + (main.position.y - y) * k - z * .3, 0); under.scale.set(s * 3.7 * k + z * .6 + 1, s * 2.7 * k + z * .8 + 1, 1); } // only as much ground as the shadow needs
  }
  // parks the desk canvas on the section nearest to the screen: title, tape rack or last tape. It only ever moves out of sight.
  function anchor(force) {
    const most = Math.max(0, document.documentElement.scrollHeight - A.h - 2), mid = scrollYs + vh / 2; let to = 0, cy = A.h / 2, best = Math.abs(mid - A.h / 2);
    for (const q of [at.rack, at.end]) if (Math.abs(mid - q.y) < best) { best = Math.abs(mid - q.y); to = clamp(Math.round(q.y - A.h / 2), 0, most); cy = q.y; }
    if (to === A.top && !force) return false; A.top = to; A.cy = cy; canvas.style.transform = `translate3d(0,${to}px,0)`; return true;
  }
  function put(o, px, py, z = 0) { const H = V.H, k = (H - z) / H, cy = camY(); o.position.set((px - vw / 2) / U * k, cy + (-py / U - cy) * k, z); return k; }

  // ---- objects
  const props = [], order = [];
  const main = tape("coral", "SHOWREEL", "/assets/img/reel.jpg", true); S.add(main);
  const rack = tapes.map((t, i) => { const g = tape(t.color, t.label, `/assets/img/${t.id}.jpg`); g.userData.i = i; S.add(g); return g; });
  const keys = {}; for (const [k, n, c, l] of glide ? [] : [["key-play","cap_play","blue"],["key-s","cap_s","cream","ink"],["key-curve","cap_key","yellow","ink"],["key-ig","cap_ig","coral"],["key-at","cap_at","blue"],["key-up","cap_up","cream","ink"],["key-rew","cap_rew","ink"]]) { keys[k] = key(n, c, l); keys[k].userData.press = 0; S.add(keys[k]); }
  const runner = key("cap_key", "blue"); if (!glide) S.add(runner);
  // pen
  const pen = new T.Group(), penIn = part("pen", n => /Band/.test(n) ? mat("yellow") : /Barrel/.test(n) ? mat("blue", .36) : /Nib/.test(n) ? mat("ink", .7) : mat("ink")); pen.add(penIn); pen.rotation.order = "ZYX"; S.add(pen);
  // title and sketches
  const inkMat = new T.MeshStandardMaterial({ color: new T.Color().setRGB(.010, .012, .022), roughness: .7, envMapIntensity: .12, polygonOffset: true, polygonOffsetFactor: -4 }), pencil = new T.MeshStandardMaterial({ color: new T.Color().setRGB(.30, .33, .45), roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }), redP = new T.MeshStandardMaterial({ color: new T.Color().setRGB(.85, .16, .10), roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 });
  const word = write("ISMAIL", .17), title = new T.Group(), strokes = word.strokes.map(p => { const o = ink(p, .055, inkMat); title.add(o); return o; }); S.add(title);
  const path = []; { let end = null, D = 0; for (const s of strokes) { const a = s.userData.pts[0]; if (end) { const d = Math.hypot(a[0]-end[0], a[1]-end[1]) * .55 + .08; path.push({ hop: 1, a: end, b: a, s: D, d }); D += d; } path.push({ o: s, s: D, d: s.userData.len }); D += s.userData.len; end = s.userData.pts.at(-1); } path.total = D; }
  const sketch = new T.Group(), low = new T.Group(), high = new T.Group(); sketch.add(low, high); S.add(sketch);
  { const add = (P, w, m, x, y, s = 1, to = y < -.3 ? low : sketch) => { const o = ink(P, w / s, m); o.position.set(x, y, .003); o.scale.setScalar(s); to.add(o); }, line = (...p) => p;
    add(line([-.5, 1.17], [word.width + .5, 1.175]), .0026, pencil, 0, 0, 1, high); add(line([-.5, -.17], [word.width + .5, -.175]), .0026, pencil, 0, 0);
    for (const x of [-.12, word.width + .12]) { add(line([x, 1.03], [x + .008, -.34]), .0022, pencil, 0, 0); add(line([x - .001, 1.21], [x, 1.02]), .0022, pencil, 0, 0, 1, high); }
    if (!phone) {
      const e = Array.from({ length: 25 }, (_, i) => [i / 24 * 1.1, land(i / 24) * .62]), gx = -.1, gy = -.80;
      add(line([0, .74], [0, 0], [1.2, .01]), .0034, pencil, gx, gy, .62); add(e, .0064, redP, gx, gy, .62);
      for (let i = 0; i < 3; i++) add(line([0, 0], [.46, .01], [.47, .28], [0, .27], [0, -.01]), .003, pencil, word.width - .60 + i * .30, -.70, .56);
      add(line([.06, .06], [.17, .2], [.27, .07]), .003, pencil, word.width - .60, -.70, .56); add(line([.05, .06], [.4, .21]), .003, redP, word.width - .30, -.70, .56);
    }
  }
  function layoutTitle() { high.name = "high"; const a = at.title; if (!a) return; const s = Math.min(a.w / word.width, a.h) / U; title.scale.setScalar(s); title.position.set((a.x - vw / 2) / U - word.width * s / 2, -a.y / U - s / 2, .012); sketch.scale.setScalar(s); sketch.position.copy(title.position).setZ(.004); title.userData.s = s;
    const room = document.querySelector(".hero__copy").getBoundingClientRect().top + scrollY; high.visible = a.y - s * U * .73 > document.querySelector(".cta").getBoundingClientRect().bottom + 4; low.visible = a.y + s * U * (.5 + .86) < Math.min(room, at["key-play"].y - at["key-play"].h / 2); }
  // sticky notes with hand lettering
  const notes = (glide ? [] : [["CREATIVE","DIRECTION"],["MOTION","DESIGN"],["PRODUCT","FILMS"],["SOCIAL","MOTION"]]).map((w, i) => {
    const c = document.createElement("canvas"); c.width = c.height = 512; const x = c.getContext("2d"); x.fillStyle = ["#ffd84a", "#9cc4ff", "#ff9a86", "#cdbcff"][i]; x.fillRect(0, 0, 512, 512); x.lineWidth = 13; x.lineCap = x.lineJoin = "round"; x.strokeStyle = "#0c0d12";
    w.forEach((s, k) => { const t = write(s, .16), z = Math.min(96, 420 / t.width); for (const p of t.strokes) { x.beginPath(); p.forEach(([a, b], q) => x[q ? "lineTo" : "moveTo"](46 + a * z, 208 + k * 134 - b * z)); x.stroke(); } });
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const g = new T.PlaneGeometry(1, 1, 1, 14), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const y = .5 - P.getY(k); P.setZ(k, .010 + y * y * .040); } g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: t, roughness: .9, side: T.DoubleSide, envMapIntensity: .3 })); m.castShadow = m.receiveShadow = true; const G = new T.Group(); G.add(m); S.add(G); return G;
  });

  // things you can pick up and move
  function movable(o, name, size, rot) { const p = { o, dx: 0, dy: 0, lift: 0, up: 0, home() { const a = at[name]; p.a = a; o.scale.setScalar(a.w / U * size); } }; o.rotation.z = rot; o.userData.prop = p; props.push(p); if (name !== "pen") order.push(p); return p; }
  notes.forEach((n, i) => movable(n, "note" + i, .94, rad([-4, 3, 2.5, -3][i])));
  const penProp = { o: pen, dx: 0, dy: 0, lift: 0, up: 0, pen: true }; pen.userData.prop = penProp; props.push(penProp);

  // ---- state
  const now = () => performance.now() / 1000; let scrollYs = scrollY, awake = 0, writeAt = null, tSpin = { y: 0, x: 0, gy: 0, gx: 0, v: 0, to: 0, drag: false }, rackPos = 0, rackGoal = 0, rackDrag = false, hubSpin = 0, rewinding = 0, started = false;
  const wake = ms => { awake = Math.max(awake, performance.now() + ms); };
  const keyList = Object.entries(keys);
  let runCurve = land, runStart = now(); const seen = { track: false };
  new IntersectionObserver(([e]) => { seen.track = e.isIntersecting; wake(300); }).observe(document.querySelector('[data-at="track"]'));

  function penAlong(t) {
    const d = clamp(t) * path.total; let done = null;
    for (const s of path) if (s.o) s.o.userData.set((d - s.s) / s.d);
    const s = path.find(s => d <= s.s + s.d) || path.at(-1), k = clamp((d - s.s) / s.d); let p, z = 0;
    if (s.hop) { const e = soft(k); p = [mix(s.a[0], s.b[0], e), mix(s.a[1], s.b[1], e)]; z = Math.sin(k * Math.PI) * .16; } else { const q = s.o.userData.pts, f = k * (q.length - 1), i = Math.min(q.length - 2, Math.floor(f)); p = [mix(q[i][0], q[i + 1][0], f - i), mix(q[i][1], q[i + 1][1], f - i)]; }
    return { x: title.position.x + p[0] * title.userData.s, y: title.position.y + p[1] * title.userData.s, z: .02 + z * title.userData.s };
  }
  const WRITE = 2.5;
  function drawPen(t) {
    const s = title.userData.s * .62, rest = at.pen.w > 0; let u = still ? 2 : writeAt === null ? 0 : (t - writeAt) / WRITE;
    const p = penAlong(swing(clamp(u))), out = clamp((u - .97) / .42), e = land(out);
    pen.scale.setScalar(s);
    if (u < 1.4) wake(100);
    // lying down: the barrel runs along the paper
    const rx = rest ? (at.pen.x - vw / 2 + at.pen.w * .42) / U + penProp.dx : (vw / 2 + 260) / U, ry = -at.pen.y / U + penProp.dy, ux = rest ? rx : rx, uy = rest ? ry : p.y;
    pen.position.set(mix(p.x, ux, e), mix(p.y, uy, e), mix(p.z, .125 * s, e) + Math.sin(e * Math.PI) * .7 + penProp.up * .5);
    pen.rotation.set(0, mix(rad(38), rad(-90), e), mix(rad(-34), rad(14), e));
  }

  // ---- per frame
  let warm = 0, last = now(), prog = 0, lead = 0, endA = 0, endB = 0, rackLead = 0;
  const video = {}; // tape group -> video texture
  function setFilm(g, v) {
    const m = g.userData.film.material, u = g.userData, seen = u.films ||= new Map(); if (v && !seen.has(v)) seen.set(v, Object.assign(new T.VideoTexture(v), { colorSpace: T.SRGBColorSpace })); const vt = v && seen.get(v); u.want = v; // one screen per video: the hero tape shows the highlights, then the reel
    const show = () => { if (u.want !== v || m.map === (vt || u.poster)) return; m.map = vt || u.poster; m.needsUpdate = true; g === main ? wakeM(200) : wake(200); };
    if (vt && !vt.version && v.requestVideoFrameCallback) { const first = () => vt.version ? show() : v.requestVideoFrameCallback(first); v.requestVideoFrameCallback(first); } else show(); // the still stays until the film has a picture
  }
  const api = { onReel() {}, onRack() {}, hubs: 0, reelVideo: null, playing: false };
  const vis = (px, py, w, h) => py + h > A.top - 200 && py - h < A.top + A.h + 200 && px + w > -200 && px - w < vw + 200;

  function frame() {
    requestAnimationFrame(frame);
    const t = now(), gap = t - last, dt = Math.min(.05, gap); last = t; let moved = false;
    if (started && warm++ < 4 && gap > .08) { api.t0 += gap - .02; if (writeAt !== null) writeAt += gap - .02; } // a slow first frame never eats the intro
    if (scrollY !== scrollYs) { scrollYs = scrollY; if (glide) { moved = anchor(); wakeB(60); } else wake(1200); }
    const ms = performance.now(); let filmA = false, filmB = false;
    if (glide) { // films run at 30, so a playing tape never costs more than that
      if (ms - filmAt > 30) { filmA = api.rackOn || (api.playing && wasEnd); filmB = api.playing && !wasEnd; if (filmA || filmB) filmAt = ms; }
      if (gap < .2) { if (drew) { load += (gap - load) * .06; count++; } else idle += (gap - idle) * .05; } // a phone that can't keep up gets fewer pixels
      if (count > 40 && load > Math.max(.021, idle * 1.3) && sharp > 1) { sharp = sharp > 1.25 ? 1.25 : 1; load = idle; count = 0; measure(); }
    } else if (api.playing) wake(120);
    if (tSpin.drag || Math.abs(tSpin.v) > .01 || rewinding > t) wakeM(120);
    if (rackDrag || Math.abs(rackGoal - rackPos) > .002 || (seen.track && !still && !glide)) wake(120);
    const doA = moved || filmA || ms <= awake || (started && !api.frames), doB = glide && scrollYs < at.reel.end + B.h && (filmB || ms <= awakeB || (started && !api.flights)); // the first picture always comes, however slow the start drew = doA || doB; if (!drew || document.hidden) return;
    const damp = r => still ? 1 : 1 - Math.exp(-dt * r);
    if (!glide) A.top = scrollYs; else B.top = clamp(scrollYs / at.reel.end) * at.reel.end; V = A;

    // pen and title
    const heroOn = A.top < vh * 1.4; title.visible = sketch.visible = heroOn; pen.visible = heroOn && started; if (started && heroOn) drawPen(t);

    // the main tape: on the desk, up, one turn, into its window; at the end it is back on the paper
    const r = at.reel, a = at.tape, f = at.film, goal = clamp(scrollYs / (r.top + r.h * LANDS)); const quick = glide ? 14 : 10; lead += (goal - lead) * damp(quick); prog += (lead - prog) * damp(quick); if (Math.abs(goal - prog) > .0004) wakeB(200); // two followers in a row: no jolt from a wheel tick
    api.onReel(prog > .965 && scrollYs < r.end + r.h * .45); // every frame, so a jump past the reel also closes its player
    const atEnd = scrollYs > at.end.y - vh * 1.6;
    { const g = clamp((scrollYs - (at.end.y - vh * 1.35)) / Math.max(1, Math.min(vh * .95, document.documentElement.scrollHeight - vh - (at.end.y - vh * 1.35) - 4))); endA += (g - endA) * damp(6); endB += (endA - endB) * damp(6); if (Math.abs(g - endB) > .0004) wake(200); }
    const calm = 1 - .36 * clamp((glide ? A.top : scrollYs) / (vh * 1.2)); let soften = 0;
    if (atEnd !== wasEnd) { wasEnd = atEnd; const n = glide && !atEnd ? 1 : 0; main.traverse(o => o.layers.set(n)); wake(200); }
    if (atEnd) { const e = at.end, m = silk(endB), t2 = silk((endB - .06) / .94), s = e.w / U / 3.2; main.visible = true; main.scale.setScalar(s); put(main, mix(e.x + vw * .26, e.x, m), e.y - (1 - m) * 130, .29 * s + Math.abs(Math.sin(rad(-180) * (1 - t2) + tSpin.y)) * 1.6 * s + (1 - m) * 3.6); main.rotation.set(tSpin.x + Math.sin(t2 * Math.PI) * .16, rad(-180) * (1 - t2) + tSpin.y, rad(mix(20, -5, t2))); }
    else {
      V = B; const e = silk(prog * 1.06), rot = silk((prog - .05) / .93), g = silk((prog - .12) / .88), sA = Math.min(a.w, a.h * 1.5) / U / 3.2, intro = started ? (still || glide ? 1 : swing(clamp((t - api.t0 - .1) / 1.8))) : 0, lift = silk(Math.sin(clamp(prog) * Math.PI)) * 2.2;
      const filmZ = 1.2, kz = (V.H - filmZ) / V.H, sB = f.w / U / 1.92 * kz, s = Math.exp(mix(Math.log(sA), Math.log(sB), g)); if (intro < 1) wakeB(100);
      const sy = glide ? prog * (r.top + r.h * LANDS) : scrollYs, off = glide ? B.top - sy : 0; // pinned layer: placed on the screen from the smoothed scroll, never from the raw one
      const stageTop = clamp(sy, r.top, r.end), fx = f.x, fy = stageTop + f.y, fl = sy + vh * .36, kk = Math.max(0, 140 - Math.abs(a.y - fl)) / 140, ay = Math.max(a.y, fl) + kk * kk * 35; // never leaves the screen
      const spin = Math.abs(Math.sin(tSpin.y)) * 1.6 * s * (1 - g), z = mix(.29 * s + spin, filmZ - .15 * s, g) + lift + (1 - intro) * 5;
      main.visible = started && scrollYs < r.end + r.h * 1.3; main.scale.setScalar(s); put(main, mix(a.x + (1 - intro) * 90, fx, e), mix(ay - (1 - intro) * 220, fy, e) + s * U * .02 * g + off, z);
      main.rotation.set(tSpin.x * (1 - rot) - Math.sin(rot * Math.PI) * .20, rot * Math.PI * 2 + tSpin.y * (1 - rot) - (1 - intro) * 1.15, rad(-7) * (1 - silk(prog * 1.15)) + rad(12) * (1 - intro));
      soften = lift; V = A;
    }
    // a spin keeps the speed of your hand and eases into the nearest full turn, all one curve
    if (!tSpin.drag) { const w = 3.1, n = 4, h = dt / n; for (let i = 0; i < n; i++) { tSpin.v += (-2 * w * tSpin.v - w * w * (tSpin.y - tSpin.to)) * h; tSpin.y += tSpin.v * h; } tSpin.x += -tSpin.x * damp(3.2); if (Math.abs(tSpin.to - tSpin.y) + Math.abs(tSpin.v) > .002) wakeM(100); else if (tSpin.to) { tSpin.y = tSpin.to = tSpin.v = 0; } }
    else { tSpin.y += (tSpin.gy - tSpin.y) * damp(20); tSpin.x += (tSpin.gx - tSpin.x) * damp(20); }
    hubSpin -= dt * (api.playing ? 1.5 : 0) + (rewinding > t ? -dt * 16 : 0); main.userData.hubs.forEach(h => h.rotation.z = hubSpin - tSpin.y * .6 - prog * 5);

    // rack: a tape always passes over the one after it, and neighbours tilt the same way, so they never meet
    if (!rackDrag) { rackLead += (rackGoal - rackLead) * damp(8); rackPos += (rackLead - rackPos) * damp(8); }
    const k = at.rack, on = vis(k.x, k.y, k.w, k.h), base = Math.min(k.w * (vw < 821 ? .74 : .66), k.h / 2.02 * 3.2 * .82) / U / 3.2;
    rack.forEach((g, i) => {
      const d = i - rackPos, ad = Math.abs(d); g.visible = on && ad < 2.6; if (!g.visible) return;
      const n = Math.min(1, ad), s = base * mix(1, .62, soft(n)), side = d > 0 ? soft(n) * k.w * (vw < 821 ? .56 : .30) + Math.max(0, ad - 1) * k.w * (vw < 821 ? .2 : .035) : -(soft(n) * base * 3.2 * U * .84 + Math.max(0, ad - 1) * base * 3.2 * U * .75), arc = Math.sin(n * Math.PI) ** 2;
      g.scale.setScalar(s); put(g, k.x + side, k.y + soft(n) * k.h * (vw < 821 ? .10 : .27) * Math.sign(d) + Math.max(0, ad - 1) * 14 * Math.sign(d), mix(.9, .30 * s, soft(n)) + (1 - n) * .25 * s + (d < 0 ? arc * 1.1 : 0) - Math.max(0, ad - 1) * .1);
      g.rotation.set(0, -arc * .5, rad(-2.5) * (1 - n) + rad(11) * soft(n) * Math.sign(d)); g.userData.hubs.forEach(h => h.rotation.z = -rackPos * 4 - (ad < .5 && api.rackOn ? t * 1.4 : 0));
    });
    if (on && api.rackOn && !glide) wake(60);

    // keycaps
    keyList.forEach(([n, g], i) => { const q = at[n]; g.visible = vis(q.x, q.y, q.w, q.h) && (started || !n.startsWith("key-p")); if (!g.visible) return; const s = q.w / U * .92, u = g.userData, goal = u.down ? 1 : u.over ? -.28 : 0; u.press += (goal - u.press) * damp(u.down ? 26 : 13); if (Math.abs(goal - u.press) > .01) wake(100);
      const hero = i < 3, e = hero && !still ? land(clamp((t - api.t0 - .35 - i * .11) / 1.3)) : 1; if (e < 1) wake(100); g.scale.set(s, s, s * (1 - .42 * Math.max(0, u.press))); put(g, q.x, q.y - q.h / 2 + q.w / 2 + (1 - e) * (vh - q.y + q.h * 2), .01 + Math.max(0, -u.press) * .5 + (1 - e) * .6); g.rotation.set(0, 0, rad([-5, 4, -3, -4, 3, -2, 0][i]) + (1 - e) * .5); });

    // the key that follows your curve
    { const q = at.track; runner.visible = !glide && vis(q.x, q.y, q.w, q.h); if (runner.visible) { const s = Math.min(1.15, q.h / U * .62), L = q.w / U - s * 1.1, P = 1.5, c = ((t - runStart) % (P * 2 + .5)) / P, u = still ? 1 : c < 1 ? runCurve(c) : c < 1.17 ? 1 : 1 - runCurve(clamp(c - 1.17)); runner.scale.setScalar(s); put(runner, q.x + (u - .5) * L * U, q.y + q.h / 2 - s * U * .56 - 6, .01); api.runU = u; } }

    // loose things
    for (const p of props) { p.up += ((p.held ? 1 : 0) - p.up) * damp(12); if (p.held || p.up > .01) wake(100); }
    // notes rest on whatever they overlap: the height grows before they touch
    order.forEach((p, i) => {
      const q = p.a, sz = q.w / U * .94; p.o.visible = vis(q.x + p.dx * U, q.y - p.dy * U, 400, 400); p.x = q.x / U + p.dx; p.y = -q.y / U + p.dy; let z = .004 + p.up * .55;
      for (let j = 0; j < i; j++) { const o = order[j], far = Math.max(Math.abs(p.x - o.x), Math.abs(p.y - o.y)) / sz, near = soft(clamp((1.35 - far) / .22)); if (near) z = Math.max(z, mix(.004, o.z + sz * (.056 + .065 * (p.up + o.up)), near)); }
      p.z = z; p.zs = p.zs === undefined ? z : p.zs + (z - p.zs) * damp(14); if (Math.abs(z - p.zs) > .001) wake(100);
      p.o.scale.setScalar(sz * (A.H - z) / (A.H - p.zs)); put(p.o, q.x + p.dx * U, q.y - p.dy * U, z); p.o.children[0].rotation.x = -p.up * .12;
    });
    // a marker left on the tape goes home when the tape takes off
    if (!penProp.held && prog > .004 && prog < .5 && (Math.abs(penProp.dx) + Math.abs(penProp.dy)) > .001) { const m = 1 - damp(9); penProp.dx *= m; penProp.dy *= m; wake(200); }
    if (doA) { look(A); cam.layers.set(0); S.environment = R.env; const m = glide ? 0 : soften; sun.shadow.radius = 5 + m * 5; sun.shadow.intensity = calm * (1 - m * .14); R.render(S, cam); api.frames = (api.frames || 0) + 1; }
    if (glide) { const on = main.visible && !atEnd; if (fly.hidden === on) fly.hidden = !on;
      if (doB && on) { look(B); cam.layers.set(1); S.environment = F.env; sun.shadow.radius = 5 + soften * 5; sun.shadow.intensity = (1 - .36 * clamp(scrollYs / (vh * 1.2))) * (1 - soften * .14); F.render(S, cam); if (!api.flights) requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add("fly-on"))); api.flights = (api.flights || 0) + 1; } }
  }

  // Every loose object draws into its own slice of the depth buffer, front to back, so two of them can never cut into each other.
  { const W = .5 / 11, layer = (root, slot) => root.traverse(o => { if (!o.isMesh) return; o.onBeforeRender = x => { const n = slot(), gl = x.getContext(); n < 0 ? gl.depthRange(.5, 1) : gl.depthRange(n * W, (n + 1) * W); }; o.onAfterRender = x => x.getContext().depthRange(0, 1); });
    layer(S, () => -1); layer(pen, () => penProp.held || penProp.up > .02 || Math.abs(penProp.dx) + Math.abs(penProp.dy) > .04 ? 0 : -1);
    notes.forEach(n => layer(n, () => 4 - order.indexOf(n.userData.prop))); rack.forEach((g, i) => layer(g, () => 5 + i)); }

  // ---- touch and mouse
  const ray = new T.Raycaster(), m2 = new T.Vector2(); ray.layers.enableAll();
  const aim = (e, v = A) => { look(v); const r = v.el.getBoundingClientRect(); m2.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(m2, cam); };
  const hit = list => ray.intersectObjects(list.filter(o => o.visible), true)[0];
  const owner = h => { let o = h?.object; while (o && !o.userData.prop && o !== main) o = o.parent; return o; };
  let held = null;
  const root = document.documentElement, busy = e => e.target.closest?.("a,button,input,dialog,svg,.strip,[data-rack],[data-scrub]");
  // loose objects come first, even above a button they are lying on; the tape only answers where nothing else does
  const grab = e => { if (document.querySelector("dialog[open]")) return null; aim(e); const p = owner(hit([pen, ...notes])); if (p) return p; if (busy(e)) return null; aim(e, wasEnd ? A : B); return owner(hit([main])); };
  let swallow = false;
  // Only the ground under a loose object refuses to scroll; every other touch goes straight to the browser.
  const grips = props.map(p => { const g = document.createElement("i"), box = document.querySelector(p.pen ? '[data-at="pen"]' : `[data-at="note${notes.indexOf(p.o)}"]`); g.className = "grip"; box.append(g); return () => { g.style.transform = `translate(${p.dx * U}px,${-p.dy * U}px)`; }; });
  addEventListener("pointerdown", e => {
    swallow = false; if (e.button || held) return; const o = grab(e); if (!o) return;
    if (o === main) { if (prog > .5 && scrollYs < at.reel.end + vh) { api.onFilm?.(); return; } held = { spin: 1, x: e.clientX, y: e.clientY, t: e.timeStamp }; tSpin.drag = true; tSpin.v = 0; tSpin.gy = tSpin.y; tSpin.gx = tSpin.x; }
    else { const p = o.userData.prop; if (p.pen && writeAt !== null && now() - writeAt < WRITE * 1.4) return; p.held = true; held = { p, x: e.clientX, y: e.clientY, dx: p.dx, dy: p.dy }; if (!p.pen) order.push(order.splice(order.indexOf(p), 1)[0]); swallow = true; e.stopPropagation(); }
    held.id = e.pointerId; root.style.cursor = "grabbing"; api.touched?.(); (held.spin ? wakeM : wake)(300);
  }, true);
  addEventListener("mousedown", e => { if (held) e.preventDefault(); }, true);
  addEventListener("click", e => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); } }, true);
  addEventListener("pointermove", e => {
    if (!held) { if (e.pointerType === "mouse" && !e.buttons) root.style.cursor = grab(e) ? "grab" : ""; return; }
    if (e.pointerId !== held.id) return;
    if (held.spin) { const dx = e.clientX - held.x, d = Math.max(4, e.timeStamp - held.t) / 1000, w = main.scale.x * 3.2 * U; tSpin.gy += dx / w * 3.1; tSpin.gx = clamp(tSpin.gx + (e.clientY - held.y) / w * 1.6, -.7, .7); tSpin.v = mix(tSpin.v, dx / w * 3.1 / d, .35); held.x = e.clientX; held.y = e.clientY; held.t = e.timeStamp; }
    else { const p = held.p, a = p.pen ? at.pen : p.a; p.dx = clamp(held.dx + (e.clientX - held.x) / U, (-a.x + 30) / U, (vw - a.x - 30) / U); p.dy = held.dy - (e.clientY - held.y) / U; }
    (held.spin ? wakeM : wake)(200);
  });
  const drop = e => { if (!held || e.pointerId !== held.id) return; (held.spin ? wakeM : wake)(800); if (held.spin) { tSpin.drag = false; if (e.timeStamp - held.t > 90) tSpin.v = 0; tSpin.v = clamp(tSpin.v, -26, 26); const T2 = Math.PI * 2; tSpin.to = Math.round((tSpin.y + tSpin.v / 3.1 * .9) / T2) * T2; } else held.p.held = false; grips.forEach(f => f()); held = null; root.style.cursor = ""; };
  addEventListener("pointerup", drop, true); addEventListener("pointercancel", drop, true);

  Object.defineProperties(api, Object.getOwnPropertyDescriptors({
    start() { if (started) return; started = true; api.t0 = last = now(); writeAt = now() + (glide ? -.7 : .15); if (glide) prog = lead = clamp(scrollY / (at.reel.top + at.reel.h * LANDS)); // on phones everything is in place and the pen is already writing
      for (const v of [canvas, fly]) v?.classList.add("is-ready"); if (still) strokes.forEach(s => s.userData.set(1)); wake(glide ? 600 : 6000); wakeB(600); },
    rewrite() { writeAt = now(); penProp.dx = penProp.dy = 0; grips.forEach(f => f()); wake(5000); },
    key(n, s) { const u = keys[n]?.userData; if (u) { Object.assign(u, s); wake(500); } },
    main, rack, keys, notes, runner, sun, setFilm, wake, measure,
    rackTo(i) { rackGoal = i; wake(1500); }, rackDragTo(p) { rackDrag = true; rackPos = rackLead = p; wake(300); }, rackDrop() { rackDrag = false; wake(1500); }, get rackPos() { return rackPos; },
    curve(f) { runCurve = f; }, restart() { runStart = now(); },
    rewind(sec) { rewinding = now() + sec; wakeB(sec * 1000 + 600); }, get prog() { return prog; }, get film() { return at.film; }, get reelTop() { return at.reel.top + at.reel.h * (LANDS + .06); }, renderer: R, scene: S, cam
  }));
  strokes.forEach(s => s.userData.set(0)); measure();
  new ResizeObserver(() => { clearTimeout(api.rt); api.rt = setTimeout(measure, 80); }).observe(document.body); addEventListener("resize", () => { clearTimeout(api.rt); api.rt = setTimeout(measure, 80); });
  // the first visible frame has its picture and every shader
  await Promise.race([main.userData.poster.userData.ready, new Promise(r => setTimeout(r, 5000))]);
  look(A); S.environment = R.env; const ready = [R.compileAsync(S, cam)]; if (F) { S.environment = F.env; ready.push(F.compileAsync(main, cam, S), F.compileAsync(under, cam, S)); F.initTexture(main.userData.poster); } await Promise.all(ready);
  requestAnimationFrame(frame); return api;
}
