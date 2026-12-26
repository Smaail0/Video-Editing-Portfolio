// Renders the keycaps and notes of the 3D desk to transparent pictures for phones (assets/bake).
// Run in the page at desktop width with ?debug. Returns { name: dataURL }.
const { scene: S, renderer: R, cam, sun, keys, notes } = desk, U = 100, H = 20.7, FOV = 24, PX = 900, out = {};
const paper = S.children.find(o => o.renderOrder === -1), all = S.children.filter(o => !o.isLight && o !== paper && o !== sun.target), was = all.map(o => o.visible);
R.setPixelRatio(1); R.setSize(PX, PX, false);
function shoot(name, o, x, region, size, place) {
  all.forEach(q => q.visible = q === o); const y = -60, view = region * 1.02, d = H; place(o, x, y);
  cam.aspect = 1; cam.position.set(0, y, d); cam.fov = 2 * Math.atan((view / 2 + Math.abs(x)) / d) * 180 / Math.PI; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const c = sun.shadow.camera; c.left = c.bottom = -15; c.right = c.top = 15; c.updateProjectionMatrix(); sun.shadow.radius = 5; sun.shadow.intensity = name === "tape" ? 1 : .8;
  sun.target.position.set(0, y, 0); sun.position.set(-10.5, y + 15.5, 25); sun.target.updateMatrixWorld(); paper.position.set(0, y, 0); paper.scale.set(40, 40, 1);
  const full = view + Math.abs(x) * 2, k = Math.ceil(size / region * full); R.setSize(k, k, false); R.render(S, cam);
  const cv = document.createElement("canvas"); cv.width = cv.height = size; cv.getContext("2d").drawImage(R.domElement, (k - size) / 2 + x / full * k, (k - size) / 2, size, size, 0, 0, size, size); out[name] = cv.toDataURL("image/png");
}
const lay = (s, z, rot) => (o, x, y) => { o.scale.setScalar(s); const k = (H - z) / H; o.position.set(x * k, y, z); o.rotation.z = rot * Math.PI / 180; };
[["key-play", -1, -5], ["key-s", 0, 4], ["key-curve", 1, -3], ["key-ig", -1, -4], ["key-at", 0, 3], ["key-up", 1, -2], ["key-rew", -1.2, 0]].forEach(([n, x, r]) => shoot(n, keys[n], x, 2, 440, lay(.92, .01, r)));
shoot("key-run", desk.runner, 0, 2, 440, lay(.92, .01, 0));
notes.forEach((n, i) => shoot("note" + i, n, i % 2 ? .9 : -.9, 1.62 * 1.36, 640, (o, x, y) => { lay(1.62 * .94, .004, [-4, 3, 2.5, -3][i])(o, x, y); o.children[0].rotation.x = 0; }));
all.forEach((o, i) => o.visible = was[i]); cam.fov = FOV; return out;
