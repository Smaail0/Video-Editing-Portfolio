import { headings } from "./hand.js";
import { reel, tapes, vertical, long, needs, when } from "./data.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const still = matchMedia("(prefers-reduced-motion: reduce)").matches, phone = matchMedia("(max-width:820px)").matches, touch = matchMedia("(max-width:820px),(pointer:coarse)").matches; // touch: keycaps and notes are pictures in the page
let desk = null;
headings(still);

/* player */
const box = $(".player"), frame = $(".player__frame");
let onScreen = null;
function watch(f, tall) {
  onScreen = f; pauseReel(); $(".player__bar b").textContent = f.name; box.style.setProperty("--r", tall ? .5625 : 1.7778);
  frame.innerHTML = `<iframe src="https://player.vimeo.com/video/${f.vimeo}?${f.hash ? `h=${f.hash}&` : ""}autoplay=1&title=0&byline=0&portrait=0&dnt=1" title="${f.name}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`; box.showModal();
}
box.addEventListener("close", () => frame.innerHTML = ""); box.addEventListener("click", e => { if (e.target === box || e.target.closest("[data-close]")) box.close(); });

/* showreel */
const rv = $("#reel-video"), bPlay = $('[data-reel="play"]'), bSound = $('[data-reel="sound"]'), seek = $('[data-reel="seek"]');
let userPaused = still, inReel = false, fresh = false; // fresh: started by the play key, begins again once the tape has landed
const loadReel = () => { if (!rv.src) { rv.src = `/assets/video/reel-${phone ? 540 : 720}.mp4`; rv.preload = "auto"; } };
const teaser = Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, preload: "none" }); // highlights on the hero tape, so the work shows before anyone scrolls (not on phones, to keep them smooth)
function tease(on) { if (!desk || still || touch) return; if (!on) teaser.pause(); else { teaser.src ||= "/assets/video/loop-reel.mp4"; teaser.play().then(() => desk.setFilm(desk.main, teaser)).catch(() => {}); } }
teaser.addEventListener("play", () => sync()); teaser.addEventListener("pause", () => sync());
const sync = () => { bPlay.textContent = rv.paused ? "Play" : "Pause"; bSound.textContent = rv.muted ? "Sound on" : "Sound off"; bSound.setAttribute("aria-pressed", !rv.muted); if (desk) desk.playing = !rv.paused || !teaser.paused; };
const playReel = () => { loadReel(); return rv.play().catch(() => { rv.muted = true; return rv.play().catch(() => {}); }).finally(sync); };
function pauseReel() { rv.pause(); }
rv.addEventListener("play", sync); rv.addEventListener("pause", sync); rv.addEventListener("volumechange", sync);
rv.addEventListener("playing", () => { teaser.pause(); desk?.setFilm(desk.main, rv); });
rv.addEventListener("seeked", () => desk?.wake(200)); rv.addEventListener("timeupdate", () => { if (rv.duration && document.activeElement !== seek) seek.value = rv.currentTime / rv.duration * 1000; });
const toggle = () => { if (rv.paused) { userPaused = false; playReel(); } else { userPaused = true; pauseReel(); } };
bPlay.onclick = toggle; bSound.onclick = () => { rv.muted = !rv.muted; if (rv.paused) { userPaused = false; playReel(); } };
seek.oninput = () => { loadReel(); if (rv.duration) rv.currentTime = seek.value / 1000 * rv.duration; }; seek.onchange = () => seek.blur();
$('[data-watch="reel"]').onclick = () => watch(reel);
function onReel(on) { if (on === inReel) return; inReel = on; document.documentElement.classList.toggle("is-reel", on); if (on && fresh) { fresh = false; rv.currentTime = 0; rv.volume = 1; } if (on && !userPaused && !box.open) playReel(); if (!on) { pauseReel(); rv.volume = 1; if (scrollY < innerHeight * .9) tease(true); } }

/* rack */
let cur = -1; const info = $(".rack__info"), stage = $("[data-rack]"), list = $(".rack__list"), loops = {}; let rackSeen = false;
list.innerHTML = tapes.map((t, i) => `<li><button data-go="${i}">${t.short}</button></li>`).join("");
function loopFor(i) { return loops[i] ||= Object.assign(document.createElement("video"), { src: `/assets/video/loop-${tapes[i].id}.mp4`, muted: true, loop: true, playsInline: true, preload: "auto" }); }
function fill() { const t = tapes[cur]; $(".rack__count").textContent = `${t.kind}, ${t.len}. Tape ${cur + 1} of ${tapes.length}`; $(".rack__name").textContent = t.name; $(".rack__text").textContent = t.text; $(".rack__tags").innerHTML = t.did.map(d => `<li>${d}</li>`).join(""); const im = $(".rack__still"); im.src = `/assets/img/${t.id}.jpg`; }
function go(i) {
  i = clamp(i, 0, tapes.length - 1); desk?.rackTo(i); if (i === cur) return; const first = cur < 0; cur = i;
  $$("button", list).forEach((b, k) => b.setAttribute("aria-current", k === i)); $('[data-step="-1"]').disabled = i === 0; $('[data-step="1"]').disabled = i === tapes.length - 1;
  if (first) fill(); else { info.classList.add("is-out"); clearTimeout(go.t); go.t = setTimeout(() => { fill(); info.classList.remove("is-out"); }, 230); }
  playLoops();
}
function playLoops() { if (!desk) return; for (const k in loops) if (+k !== cur || !rackSeen) loops[k].pause(); desk.rackOn = false; if (!rackSeen || still) return; const i = cur, v = loopFor(i); v.play().then(() => { if (i === cur && rackSeen) { desk.setFilm(desk.rack[i], v); desk.rackOn = true; } }).catch(() => {}); }
list.onclick = e => { const b = e.target.closest("[data-go]"); if (b) go(+b.dataset.go); }; $$("[data-step]").forEach(b => b.onclick = () => go(cur + +b.dataset.step));
$(".rack__watch").onclick = () => watch(tapes[cur]); $(".rack__like").onclick = () => contact({ liked: tapes[cur].name });
stage.addEventListener("keydown", e => { if (e.key === "ArrowRight") go(cur + 1); else if (e.key === "ArrowLeft") go(cur - 1); else if (e.key === "Enter" || e.key === " ") watch(tapes[cur]); else return; e.preventDefault(); });
{ let d = null; const span = () => stage.clientWidth * .52;
  stage.addEventListener("pointerdown", e => { if (e.button) return; d = { x: e.clientX, p: desk ? desk.rackPos : cur, t: e.timeStamp, lx: e.clientX, v: 0, far: 0 }; });
  stage.addEventListener("pointermove", e => { if (!d) return; const dx = e.clientX - d.x; d.far = Math.max(d.far, Math.abs(dx)); if (d.far < 7) return; if (!d.cap) { d.cap = 1; stage.setPointerCapture(e.pointerId); } d.v = (e.clientX - d.lx) / Math.max(4, e.timeStamp - d.t); d.lx = e.clientX; d.t = e.timeStamp; let p = d.p - dx / span(); if (p < 0) p *= .3; if (p > tapes.length - 1) p = tapes.length - 1 + (p - tapes.length + 1) * .3; desk?.rackDragTo(p); });
  const up = e => { if (!d) return; const q = d; d = null; if (q.far < 7) { if (e.type !== "pointerup") return; const x = (e.clientX - stage.getBoundingClientRect().left) / stage.clientWidth; if (x < .2 && cur) go(cur - 1); else if (x > .8 && cur < tapes.length - 1) go(cur + 1); else watch(tapes[cur]); return; } desk?.rackDrop(); const pos = desk ? desk.rackPos : q.p - (q.lx - q.x) / span(); const moved = pos - q.p; go(Math.abs(moved) > .5 ? Math.round(pos) : Math.abs(q.v) > .25 ? cur - Math.sign(q.v) : cur); };
  stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up); }
new IntersectionObserver(([e]) => { rackSeen = e.isIntersecting; playLoops(); }, { threshold: .25 }).observe(stage);

/* wipe */
{ const w = $("[data-wipe]"), r = $("input", w), set = v => w.style.setProperty("--x", v + "%"); r.oninput = () => set(r.value);
  $$("[data-scene]").forEach(b => b.onclick = () => { $$("[data-scene]").forEach(x => x.classList.toggle("is-on", x === b)); const [f, c] = $$("img", w); f.src = `/assets/img/${b.dataset.scene}-final.jpg`; c.src = `/assets/img/${b.dataset.scene}-clay.jpg`; f.alt = b.dataset.scene === "mac" ? "Finished desk scene with a laptop, a cup and a lamp" : "Finished shot of a hand holding a phone"; }); }
/* scrub a shot */
{ const s = $("[data-scrub]"), v = $("video", s); let goal = .35, p = .35, on = false, run = false, d = null;
  const step = () => { p += (goal - p) * .16; s.style.setProperty("--p", p); if (v.duration && !v.seeking) v.currentTime = clamp(p * v.duration, 0, v.duration - .04); if (Math.abs(goal - p) > .0008) requestAnimationFrame(step); else run = false; }, kick = () => { if (!run) { run = true; requestAnimationFrame(step); } };
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { v.preload = "auto"; v.load(); v.addEventListener("loadeddata", async () => { try { await v.play(); v.pause(); } catch {} kick(); goal += .0001; kick(); }, { once: true }); o.disconnect(); } }, { rootMargin: "400px" }).observe(s);
  s.addEventListener("pointerdown", e => { d = { x: e.clientX, g: goal }; s.setPointerCapture(e.pointerId); }); s.addEventListener("pointermove", e => { if (d) { goal = clamp(d.g + (e.clientX - d.x) / s.clientWidth, 0, 1); kick(); } }); s.addEventListener("pointerup", () => d = null); s.addEventListener("pointercancel", () => d = null); }
/* easing curve */
let bez = null;
{ const svg = $("#curve svg"), out = $(".curve__read"); let c = [.265, 0, .012, 1]; const X = v => v * 300, Y = v => 220 - v * 220;
  svg.innerHTML = `<g fill="none" stroke="#0c0d12" stroke-linecap="round"><path stroke-width="3" d="M0-14L0 220 312 221"/><path stroke="#0c0d1230" stroke-dasharray="4 8" d="M0 0H300V220"/><path class="a" stroke="#f2452f" stroke-width="2.5"/><path class="b" stroke="#f2452f" stroke-width="2.5"/><path class="c" stroke="#0d3cf5" stroke-width="7"/></g>` + [0, 1].map(i => `<g class="h" data-h="${i}" tabindex="0" role="slider" aria-label="Handle ${i + 1}" aria-valuemin="0" aria-valuemax="100"><circle r="26" fill="transparent"/><circle r="10" fill="#fff" stroke="#f2452f" stroke-width="5"/></g>`).join("");
  const draw = () => { const [a, b, e, f] = c; $(".a", svg).setAttribute("d", `M0 220L${X(a)} ${Y(b)}`); $(".b", svg).setAttribute("d", `M300 0L${X(e)} ${Y(f)}`); $(".c", svg).setAttribute("d", `M0 220C${X(a)} ${Y(b)} ${X(e)} ${Y(f)} 300 0`); $$(".h", svg).forEach((h, i) => { h.setAttribute("transform", `translate(${X(c[i * 2])} ${Y(c[i * 2 + 1])})`); h.setAttribute("aria-valuenow", Math.round(c[i * 2] * 100)); }); out.textContent = `cubic-bezier(${c.map(v => +v.toFixed(2)).join(", ")})`; if (desk) desk.curve(bez(...c)); run(); };
  // on touch screens the browser itself moves the key, so it stays smooth whatever the page is doing
  const key = $(".runner"), frames = () => { const easing = `cubic-bezier(${c.map((v, i) => i % 2 ? v : clamp(v, 0, 1))})`, a = "translate3d(0,0,0)", b = "translate3d(100%,0,0)"; return [{ transform: a, easing, offset: 0 }, { transform: b, offset: .4286 }, { transform: b, easing, offset: .5014 }, { transform: a, offset: .93 }, { transform: a, offset: 1 }]; };
  let ride = null; const run = () => { if (!touch || still || !key.animate) return; if (!ride) { ride = key.animate(frames(), { duration: 3500, iterations: Infinity }); new IntersectionObserver(([e]) => e.isIntersecting ? ride.play() : ride.pause(), { rootMargin: "80px" }).observe(key.parentNode); } else ride.effect.setKeyframes(frames()); }, again = () => { desk?.restart(); if (ride) ride.currentTime = 0; };
  const set = n => { c = n; draw(); }; $$("[data-curve]").forEach(b => b.onclick = () => { $$("[data-curve]").forEach(x => x.classList.toggle("is-on", x === b)); const from = c, to = b.dataset.curve.split(",").map(Number), t0 = performance.now(); const go = t => { const u = still ? 1 : clamp((t - t0) / 600, 0, 1), e = 1 - (1 - u) ** 4; set(from.map((v, i) => v + (to[i] - v) * e)); if (u < 1) requestAnimationFrame(go); else again(); }; requestAnimationFrame(go); });
  let h = null; const off = () => $$("[data-curve]").forEach(x => x.classList.remove("is-on"));
  svg.addEventListener("pointerdown", e => { const g = e.target.closest(".h"); if (!g) return; h = +g.dataset.h; svg.setPointerCapture(e.pointerId); off(); }); svg.addEventListener("pointermove", e => { if (h === null) return; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()), n = [...c]; n[h * 2] = clamp(p.x / 300, 0, 1); n[h * 2 + 1] = clamp((220 - p.y) / 220, -.2, 1.2); set(n); });
  const end = () => { if (h !== null) again(); h = null; }; svg.addEventListener("pointerup", end); svg.addEventListener("pointercancel", end);
  svg.addEventListener("keydown", e => { const g = e.target.closest(".h"), m = { ArrowLeft: [-.03, 0], ArrowRight: [.03, 0], ArrowUp: [0, .03], ArrowDown: [0, -.03] }[e.key]; if (!g || !m) return; e.preventDefault(); off(); const i = +g.dataset.h * 2, n = [...c]; n[i] = clamp(n[i] + m[0], 0, 1); n[i + 1] = clamp(n[i + 1] + m[1], -.2, 1.2); set(n); });
  draw(); }

/* vertical and long films */
const card = (f, i, k) => `<button class="card" data-film="${k}:${i}"><span class="card__pic"><img src="${f.pic}" alt="" loading="lazy" draggable="false">${f.loop ? `<video src="${f.loop}" muted loop playsinline preload="none"></video>` : ""}</span><b>${f.name}</b><small>${f.len}</small></button>`;
for (const [k, L] of [["vertical", vertical], ["long", long]]) { const s = $(`[data-strip="${k}"]`); s.innerHTML = L.map((f, i) => card(f, i, k)).join(""); s.onclick = e => { const b = e.target.closest(".card"); if (b) watch(L[+b.dataset.film.split(":")[1]], k === "vertical"); }; }
if (!still) $$(".card video").forEach(v => { const c = v.closest(".card"), on = () => v.play().then(() => v.classList.add("is-on")).catch(() => {}), off = () => { v.pause(); v.classList.remove("is-on"); }; if (matchMedia("(hover:hover)").matches) { c.addEventListener("pointerenter", on); c.addEventListener("pointerleave", off); c.addEventListener("focus", on); c.addEventListener("blur", off); } else { let w = 0; new IntersectionObserver(([e]) => { clearTimeout(w); if (e.intersectionRatio > .7) w = setTimeout(on, 350); else off(); }, { threshold: [0, .7, .9] }).observe(c); } }); // starts once the page has settled on it

/* keycaps */
const jump = (y, sec) => { if (still) return scrollTo(0, y); const a = scrollY, t0 = performance.now(), f = t => { const u = clamp((t - t0) / 1000 / sec, 0, 1), e = u * u * u * (u * (6 * u - 15) + 10); scrollTo(0, a + (y - a) * e); if (u < 1 && !jump.stop) requestAnimationFrame(f); }; jump.stop = false; requestAnimationFrame(f); };
addEventListener("wheel", () => jump.stop = true, { passive: true }); addEventListener("touchstart", () => jump.stop = true, { passive: true });
const top = el => el.getBoundingClientRect().top + scrollY, act = {
  play() { userPaused = false; rv.muted = false; if (!inReel) { rv.volume = 0; fresh = true; } playReel(); jump(desk ? desk.reelTop : top($(".reel")), 1.7); },
  sketch() { desk?.rewrite(); }, curve() { jump(top($("#curve")) - innerHeight * .22, 1.8); }, rewind() { desk?.rewind(2.6); jump(0, 2.6); }
};
$$(".key").forEach(b => { const n = b.dataset.at, s = o => { desk?.key(n, o); if ("down" in o) b.classList.toggle("is-down", !!o.down); }; b.addEventListener("pointerenter", e => e.pointerType === "mouse" && s({ over: 1 })); b.addEventListener("pointerleave", () => s({ over: 0, down: 0 })); b.addEventListener("pointerdown", () => s({ down: 1 })); for (const e of ["pointerup", "pointercancel", "blur"]) b.addEventListener(e, () => setTimeout(() => s({ down: 0 }), 110)); b.addEventListener("focus", () => b.matches(":focus-visible") && s({ over: 1 })); b.addEventListener("blur", () => s({ over: 0 })); b.addEventListener("click", () => { s({ down: 1 }); setTimeout(() => s({ down: 0 }), 140); act[b.dataset.key]?.(); }); });
$$('a[href^="#"]:not([data-contact])').forEach(a => a.addEventListener("click", e => { const t = $(a.getAttribute("href")); if (!t) return; e.preventDefault(); history.replaceState(null, "", a.getAttribute("href")); jump(a.getAttribute("href") === "#top" ? 0 : top(t), 1.6); if (a.classList.contains("skip")) stage.focus({ preventScroll: true }); }));

/* what you need: the problem picks the film, and the brief remembers it */
{ const box = $(".need"), L = $(".need__list"), v = $(".need video"), pic = $(".need__pic"), find = n => tapes.find(t => t.id === n.film) || vertical.find(t => t.name === n.film); let at = -1, seen = false, swap = 0;
  L.innerHTML = needs.map((n, i) => `<button role="tab" id="need-${i}" aria-controls="need-side" data-i="${i}">${n.ask}</button>`).join("");
  $(".need__texts").innerHTML = needs.map(n => `<div><h3>${n.what}</h3><p>${n.text}</p><p class="need__by">Judge it by ${n.by}.</p></div>`).join("");
  const texts = $$(".need__texts > div"), tabs = $$("button", L), show = f => { v.poster = f.pic || `/assets/img/${f.id}.jpg`; v.src = f.loop || `/assets/video/loop-${f.id}.mp4`; pic.classList.toggle("is-tall", !f.id); if (seen && !still) v.play().catch(() => {}); };
  const pick = i => { if (i === at) return; const first = at < 0; at = i; const f = find(needs[i]);
    tabs.forEach((b, k) => { b.setAttribute("aria-selected", k === i); b.tabIndex = k === i ? 0 : -1; }); texts.forEach((t, k) => { t.classList.toggle("is-on", k === i); t.inert = k !== i; });
    clearTimeout(swap); if (first) return show(f); pic.classList.add("is-out"); swap = setTimeout(() => { show(f); pic.classList.remove("is-out"); }, still ? 0 : 220); };
  L.onclick = e => { const b = e.target.closest("button"); if (b) pick(+b.dataset.i); };
  L.onkeydown = e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); pick((at + d + needs.length) % needs.length); tabs[at].focus(); };
  $("[data-need-watch]").onclick = () => { const f = find(needs[at]); watch(f, !f.id); }; $("[data-need-quote]").onclick = () => contact({ what: needs[at].what });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !still) v.play().catch(() => {}); else v.pause(); }, { rootMargin: "120px" }).observe(pic); pick(0); }

/* the brief: every contact button leads here, and it writes the email */
const form = $(".brief"), MAIL = $('a[href^="mailto:"]').href.slice(7), brief = { what: "", when: "", liked: "" };
{ const rows = { what: [...needs.map(n => n.what), "Not sure yet"], when };
  for (const k in rows) { const r = $(`[data-pick="${k}"]`); r.innerHTML = rows[k].map(t => `<label class="pill"><input type="radio" name="${k}" value="${t}">${t}</label>`).join(""); r.onchange = e => brief[k] = e.target.value; } }
function contact({ what, liked } = {}) {
  if (what) { brief.what = what; $$('[name="what"]', form).forEach(r => r.checked = r.value === what); }
  if (liked) { brief.liked = liked; $(".brief__liked b").textContent = liked; $(".brief__liked").hidden = false; }
  if (box.open) box.close(); history.replaceState(null, "", "#contact");
  jump(phone ? top($(".outro__lead")) - 78 : top(form) - Math.max(90, (innerHeight - form.offsetHeight) / 2), 1.6);
}
$(".brief__liked button").onclick = () => { brief.liked = ""; $(".brief__liked").hidden = true; };
$$("a[data-contact]").forEach(a => a.onclick = e => { e.preventDefault(); contact(); });
$("[data-player-contact]").onclick = () => contact({ liked: onScreen && onScreen !== reel ? onScreen.name : "" });
{ const write = () => { const link = form.link.value.trim(), note = form.note.value.trim(), lines = ["Hi ISMAIL,", "", brief.what && brief.what !== "Not sure yet" ? `I need: ${brief.what}` : "I'd like a film for my product, and I'm not sure which kind yet.", brief.when && `When: ${brief.when}`, link && `Product: ${link}`, brief.liked && `A film of yours I liked: ${brief.liked}`, note && `\n${note}`].filter((x, i) => i < 2 || x);
    return { subject: brief.what && brief.what !== "Not sure yet" ? `New project: ${brief.what}` : "New project", body: lines.join("\n") + "\n" }; };
  const done = $(".brief__done"), gmail = $("[data-gmail]"), copy = $("[data-copy]"), enc = encodeURIComponent;
  form.onsubmit = e => { e.preventDefault(); const m = write(); gmail.href = `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(MAIL)}&su=${enc(m.subject)}&body=${enc(m.body)}`; done.hidden = false; desk?.measure(); Object.assign(document.createElement("a"), { href: `mailto:${MAIL}?subject=${enc(m.subject)}&body=${enc(m.body.replace(/\n/g, "\r\n"))}` }).click(); };
  copy.onclick = async () => { const m = write(); try { await navigator.clipboard.writeText(`To: ${MAIL}\nSubject: ${m.subject}\n\n${m.body}`); copy.textContent = "copied"; } catch { copy.textContent = MAIL; } setTimeout(() => copy.textContent = "copy the text", 2600); }; }
$$(".faq details").forEach(d => d.addEventListener("toggle", () => desk?.measure())); // the 3D pieces below move with the page

/* notes on touch screens: pull one sideways or hold it for a moment to pick it up; an up or down swipe scrolls as usual */
if (touch) { let top = 3; $$(".about__notes div").forEach(n => { let d = null, x = 0, y = 0, hold = 0;
  const lift = () => { if (!d || d.on) return; d.on = true; d.x = d.lx; d.y = d.ly; n.style.zIndex = ++top; n.classList.add("is-held"); try { n.setPointerCapture(d.id); } catch {} };
  const drop = () => { clearTimeout(hold); if (d?.on) { x = d.nx ?? x; y = d.ny ?? y; } d = null; n.classList.remove("is-held"); };
  n.addEventListener("pointerdown", e => { if (e.button || d) return; const r = n.getBoundingClientRect(); d = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, home: r.left + r.width / 2 - x }; if (e.pointerType === "mouse") lift(); else hold = setTimeout(lift, 180); });
  n.addEventListener("pointermove", e => { if (!d || e.pointerId !== d.id) return; d.lx = e.clientX; d.ly = e.clientY; if (!d.on) { const ax = Math.abs(d.lx - d.x), ay = Math.abs(d.ly - d.y); if (ax > 6 && ax > ay) lift(); else if (ay > 8) clearTimeout(hold); return; }
    d.nx = clamp(x + d.lx - d.x, 30 - d.home, innerWidth - 30 - d.home); d.ny = y + d.ly - d.y; n.style.translate = `${d.nx}px ${d.ny}px`; });
  n.addEventListener("touchmove", e => { if (d?.on && e.cancelable) e.preventDefault(); }, { passive: false }); n.addEventListener("contextmenu", e => e.preventDefault());
  n.addEventListener("pointerup", drop); n.addEventListener("pointercancel", drop); }); }

/* hero text steps aside while the tape lifts */
{ const h = $("[data-hint]"), f = () => { const v = clamp(1 - (scrollY - innerHeight * .12) / (innerHeight * .26), 0, 1); h.style.opacity = v; }; if (!phone) { addEventListener("scroll", f, { passive: true }); f(); } }

/* 3D */
go(0);
try {
  const t = document.createElement("canvas"); if (!t.getContext("webgl2")) throw new Error("no webgl");
  const m = await import("./desk.js"); bez = m.bezier; desk = await m.makeDesk($("#desk"), { still });
  desk.onReel = onReel; desk.onFilm = toggle; desk.touched = () => $("[data-hint]").classList.add("is-off"); desk.rackTo(0); desk.start(); playLoops();
  new IntersectionObserver(([e]) => tease(e.isIntersecting && rv.paused), { threshold: .15 }).observe($(".hero"));
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { loadReel(); o.disconnect(); } }, { rootMargin: "300px" }).observe($(".reel"));
  if (/[?&]debug/.test(location.search)) window.desk = desk;
} catch (e) { console.warn("3D is off:", e); desk = null; document.documentElement.classList.add("no-gl"); new IntersectionObserver(([e]) => onReel(e.isIntersecting), { threshold: .3 }).observe($(".reel__stage")); }
