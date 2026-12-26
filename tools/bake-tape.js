// Phone build only (narrow window, ?debug): the hero tape at rest, shown until the 3D is ready.
const { scene: S, renderer: R, cam, sun, main } = desk, U = 100;
const box = document.querySelector('.hero__tape').getBoundingClientRect(), ch = document.querySelector('.fly canvas').clientHeight, W0 = Math.min(box.width, box.height * 1.5), size = 1100;
const meshes = S.children.filter(o => !o.isLight && o !== sun.target), planes = meshes.filter(o => o.renderOrder === -1), was = meshes.map(o => o.visible);
main.traverse(o => o.layers.set(0)); planes[1].layers.set(0); meshes.forEach(o => o.visible = o === main || o === planes[1]);
const H = ch / U / 2 / Math.tan(12 * Math.PI / 180), y = -ch / 2 / U; cam.fov = 24; cam.layers.set(0); S.environment = R.env; const k = size / (W0 * 1.6), vw = document.documentElement.clientWidth;
cam.aspect = vw / ch; cam.position.set(0, y, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
const c = sun.shadow.camera; c.left = c.bottom = -(ch / U * .62 + 2); c.right = c.top = -c.left; c.updateProjectionMatrix(); sun.shadow.radius = 5; sun.shadow.intensity = 1; sun.target.position.set(0, y, 0); sun.position.set(-10.5, y + 15.5, 25); sun.target.updateMatrixWorld();
// wider than the screen, so the picture has its whole shadow
const pad = W0; cam.setViewOffset(vw, ch, -pad, 0, vw + pad * 2, ch); R.setPixelRatio(1); R.setSize(Math.round((vw + pad * 2) * k), Math.round(ch * k), false); R.render(S, cam);
const cv = document.createElement('canvas'); cv.width = cv.height = size; const cx = (box.left + box.width / 2 + pad) * k, cy = (box.top + scrollY + box.height / 2) * k; cv.getContext('2d').drawImage(R.domElement, cx - size / 2, cy - size / 2, size, size, 0, 0, size, size);
return { tape: cv.toDataURL('image/png'), info: btoa(JSON.stringify([W0, vw, ch, box.top])) };
