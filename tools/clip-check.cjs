// Kiểm xuyên vật thể + dáng búp bê trong trình duyệt: node tools/clip-check.cjs <url>
// 1) Đồ vật nằm trong làn đi của Bông mà không có va chạm (Bông đi xuyên qua được).
// 2) Đồ vật nằm trên làn đi của Kẹp Hạt Dẻ (lính đi xuyên qua).
// 3) Mặt đứng (va chạm) lệch với mặt hình (đứng lơ lửng / lún vào đồ).
// 4) Dáng búp bê: đứng cao ≈ PH, cúi thấp ≤ PH_CROUCH, không thò quá rộng, chân chạm sàn.
const { chromium } = require(process.env.PW || 'playwright-core');
const url = process.argv[2] || 'http://127.0.0.1:8118/';
const exe = require('child_process').execSync('ls -d ~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome | tail -1').toString().trim();
(async () => {
  const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 562 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url + '?r=' + Date.now()); await p.waitForTimeout(2000);
  const res = await p.evaluate(() => {
    const { scene, doll, nc } = GFX.dbg, L = LEVEL, C = CFG;
    const out = { player: [], ncLane: [], surface: [], pose: {} };
    const skip = (o) => { for (let q = o; q; q = q.parent) { if (q === doll.root || q === nc.root || q.userData.noclip || q.userData.pushable) return true; } return false; };
    const meshes = [];
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (!o.isMesh || !o.visible || skip(o)) return;
      if (o.geometry.type === 'PlaneGeometry' || o.geometry.type === 'CircleGeometry' || o.geometry.type === 'TubeGeometry') return;
      if (o.material && o.material.blending === THREE.AdditiveBlending) return;
      const bb = new THREE.Box3().setFromObject(o);
      const sz = bb.getSize(new THREE.Vector3());
      if (sz.x > 30) return;
      meshes.push({ o, bb });
    });
    const inSolid = (x, y) => L.solids.some((s) => x > s.x0 && x < s.x1 && y > s.y0 && y < s.y1);
    const floorOf = (x) => (x < 44 ? L.U : 0);
    const band = (x) => { const b = L.zBand(x); return [b[0] - C.HD, b[1] + C.HD]; }; // dải sâu Bông đi được (W/S) + bề dày thân
    const tag = (o) => { const n = []; for (let q = o; q && q !== scene; q = q.parent) if (q.name) n.push(q.name); const c = new THREE.Vector3(); new THREE.Box3().setFromObject(o).getCenter(c); return (n.join('<') || o.geometry.type) + '@' + c.x.toFixed(1) + ',' + c.y.toFixed(1); };
    const T = 0.05;
    for (const { o, bb } of meshes) {
      let bad = 0, where = null;
      for (let x = bb.min.x + T; x <= bb.max.x - T; x += 0.1) {
        if (x >= 44 && x < 60) continue;
        const [z0, z1] = band(x);
        if (bb.max.z - T < z0 || bb.min.z + T > z1) continue;
        const fl = floorOf(x);
        for (let y = Math.max(bb.min.y + T, fl + 0.02); y <= Math.min(bb.max.y - T, fl + 9.3); y += 0.1) {
          if (!inSolid(x, y)) { bad++; if (!where) where = [+x.toFixed(1), +y.toFixed(1)]; }
        }
      }
      let ow = false; for (let q = o; q; q = q.parent) if (q.userData.oneway) ow = true;
      if (bad > 2 && !ow) out.player.push(tag(o) + ' z[' + bb.min.z.toFixed(2) + ',' + bb.max.z.toFixed(2) + '] at ' + where);
      const nz0 = C.NC.z - C.NC.halfZ, nz1 = C.NC.z + C.NC.halfZ, nw = 0.85;
      const ncX = (x) => (x >= C.NC.minX - nw && x <= C.NC.kitchenMaxX + nw) || (x >= C.NC.livingMinX - nw && x <= C.NC.treeMaxX + nw);
      if (bb.max.z - T > nz0 && bb.min.z + T < nz1 && bb.min.y < 7.6 && bb.max.y > 0.05) {
        let hit = null;
        for (let x = bb.min.x + T; x <= bb.max.x - T; x += 0.1) if (ncX(x)) { hit = +x.toFixed(1); break; }
        if (hit !== null) out.ncLane.push(tag(o) + ' z[' + bb.min.z.toFixed(2) + ',' + bb.max.z.toFixed(2) + '] x=' + hit);
      }
    }
    const rc = new THREE.Raycaster(); const down = new THREE.Vector3(0, -1, 0);
    const targets = meshes.map((m) => m.o);
    const tops = L.solids.filter((s) => !/slab|wall|lintel|gate|stairs/.test(s.tag)).map((s) => ({ x0: s.x0, x1: s.x1, y: s.y1, tag: s.tag }))
      .concat(L.oneway.map((o) => ({ x0: o.x0, x1: o.x1, y: o.y, tag: o.tag, ow: true })));
    for (const s of tops) {
      const e = [];
      for (let x = s.x0 + 0.2; x <= s.x1 - 0.2; x += 0.3) {
        const [z0, z1] = L.zBand(x);
        for (const z of [z0, 0, z1]) {
          if (L.solids.some((o) => o !== s && x > o.x0 && x < o.x1 && s.y + 0.05 > o.y0 && s.y + 0.05 < o.y1)) continue; // vật khác phủ lên
          rc.set(new THREE.Vector3(x, s.y + 0.6, z), down); rc.far = 1.2;
          const h = rc.intersectObjects(targets, false)[0];
          const d = h ? h.point.y - s.y : null;
          if (d === null || Math.abs(d) > 0.12) e.push([+x.toFixed(1), +z.toFixed(1), d === null ? 'trống' : +d.toFixed(2)]);
        }
      }
      if (e.length) out.surface.push(s.tag + ' y=' + s.y.toFixed(2) + ' lệch ' + e.length + ' điểm, vd ' + JSON.stringify(e.slice(0, 4)));
    }
    const S = game.state();
    const measure = (crouch, face) => {
      S.phase = 'play'; S.P.x = 26; S.P.y = L.U; S.P.z = 0; S.P.crouch = crouch; S.P.vx = 0; S.P.face = face; S.P.ground = true; S.P.hidden = false; S.P.mantle = null; S.P.push = null;
      for (let i = 0; i < 90; i++) GFX.render(S);
      doll.root.updateMatrixWorld(true);
      const bb = new THREE.Box3();
      doll.root.traverse((o) => { if (o.isMesh) bb.expandByObject(o); });
      return { top: +(bb.max.y - L.U).toFixed(2), bottom: +(bb.min.y - L.U).toFixed(2), back: +(face > 0 ? S.P.x - bb.min.x : bb.max.x - S.P.x).toFixed(2), front: +(face > 0 ? bb.max.x - S.P.x : S.P.x - bb.min.x).toFixed(2) };
    };
    out.pose.stand = measure(false, 1); out.pose.crouch = measure(true, 1); out.pose.crouchL = measure(true, -1);
    out.pose.limits = { PH: C.PH, PH_CROUCH: C.PH_CROUCH, HW: C.HW, HWC: C.HW_CROUCH };
    return out;
  });
  const P = res.pose, poseBad = [];
  if (Math.abs(P.stand.top - P.limits.PH) > 0.06) poseBad.push('đứng cao ' + P.stand.top + ' (va chạm ' + P.limits.PH + ')');
  if (P.crouch.top > P.limits.PH_CROUCH + 0.03) poseBad.push('cúi cao ' + P.crouch.top + ' > ' + P.limits.PH_CROUCH);
  for (const k of ['stand', 'crouch', 'crouchL']) {
    const hw = k === 'stand' ? P.limits.HW + 0.12 : P.limits.HWC + 0.03;
    if (P[k].front > hw || P[k].back > hw) poseBad.push(k + ' thò sau/trước ' + P[k].back + '/' + P[k].front);
    if (Math.abs(P[k].bottom) > 0.04) poseBad.push(k + ' chân lệch sàn ' + P[k].bottom);
  }
  const sec = (n, a) => { console.log(`\n== ${n}: ${a.length} lỗi`); a.slice(0, 60).forEach((s) => console.log('  ' + s)); };
  sec('Bông đi xuyên', res.player); sec('Lính đi xuyên', res.ncLane); sec('Mặt đứng lệch hình', res.surface); sec('Dáng búp bê', poseBad);
  console.log('\nsố đo dáng', JSON.stringify(P));
  if (errs.length) console.log('JS errs', errs);
  const total = res.player.length + res.ncLane.length + res.surface.length + poseBad.length;
  console.log('\nTỔNG', total);
  await b.close();
  process.exit(total ? 1 : 0);
})().catch((e) => { console.error('FAIL', e.message); process.exit(2); });
