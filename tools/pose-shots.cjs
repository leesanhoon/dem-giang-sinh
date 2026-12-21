// Chụp cận dáng Bông ở các trạng thái: node tools/pose-shots.cjs <url> <outdir>
const { chromium } = require(process.env.PW || 'playwright-core');
const url = process.argv[2] || 'http://127.0.0.1:8118/';
const out = process.argv[3] || 'evidence/pose';
const exe = require('child_process').execSync('ls -d ~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome | tail -1').toString().trim();
require('fs').mkdirSync(out, { recursive: true });
// mỗi ca: đặt chỗ đứng rồi giữ phím trong N khung logic, chụp
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
const CASES = [
  ['walk-in-W', 25, 'U', { up: true }, 30],
  ['walk-out-S', 25, 'U', { down: true }, 30],
  ['diag-WD', 25, 'U', { up: true, right: true }, 14],
  ['diag-SA', 25, 'U', { down: true, left: true }, 14],
  ['crouch-walk', 26, 'U', { right: true, crouch: true }, 50],
  ['under-bed', 9, 'U', { left: true, crouch: true }, 40],
  ['stairs-down', 47.5, 'auto', { right: true }, 20],
  ['mantle-a', 18.3, 'U', { right: true, jump: true }, 200, 'S.P.mantle && S.P.mantle.t > 0.12'],
  ['mantle-b', 18.3, 'U', { right: true, jump: true }, 200, 'S.P.mantle && S.P.mantle.t > 0.33'],
  ['jump-up', 24, 'U', { right: true, jump: true }, 200, '!S.P.ground && S.P.vy > 2'],
  ['fall', 26, 'U+2.5', { right: true }, 200, '!S.P.ground && S.P.vy < -5'],
  ['under-table', 72, 0, { right: true, crouch: true }, 40],
  ['push-tin', 87.5, 0, { right: true, use: true }, 60],
  ['land', 26, 'U+2.5', { right: true }, 200, 'S.P.ground'],
];
(async () => {
  const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.setDefaultTimeout(120000);
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url + '?r=' + Date.now()); await p.waitForTimeout(2500);
  for (const [name, x, yy, inp, n, until] of CASES.filter((c) => !ONLY || ONLY.test(c[0]))) {
    const info = await p.evaluate(([x, yy, inp, n, until]) => {
      const L = LEVEL;
      game.start(false);
      const S = game.state(); // start() tạo trạng thái mới
      S.cine = null; S.revealDone = true; S.phase = 'play'; S.nc.state = 'dormant';
      const y = yy === 'U' ? L.U : yy === 'U+2.5' ? L.U + 2.5 : yy === 'auto' ? (L.stairs.find((s) => x >= s.x0 && x < s.x1) || { top: 0 }).top : yy;
      game.teleport(x, y, 0);
      S.P.ground = yy !== 'U+2.5'; S.P.crouch = !!inp.crouch;
      const stop = until ? new Function('S', 'return ' + until) : () => false;
      if (x > 100) { S.nc.zone = 'living'; S.nc.state = 'dormant'; }
      game.freeze(true);
      for (let i = 0; i < n; i++) { SIM.step(S, Object.assign({}, inp, { jumpPressed: !!inp.jump && i === 0 })); S.nc.state = 'dormant'; if (i % 6 === 0) GFX.render(S); S.events.length = 0; if (stop(S)) break; }
      GFX.snapCam(S);
      for (let i = 0; i < 3; i++) GFX.render(S);
      document.querySelectorAll('.ov, #hint, #intro, #pause, #title').forEach((e) => { e.hidden = true; });
      return { x: +S.P.x.toFixed(2), y: +S.P.y.toFixed(2), z: +S.P.z.toFixed(2), ground: S.P.ground, crouch: S.P.crouch, mantle: !!S.P.mantle, push: !!S.P.push, hidden: S.P.hidden };
    }, [x, yy, inp, n, until]);
    // cận cảnh quanh Bông
    const box = await p.evaluate(() => { const S = game.state(); const a = GFX.project(S.P.x, S.P.y + 0.55, S.P.z); return a; });
    const w = 420, h = 300;
    await p.screenshot({ path: `${out}/${name}.png`, timeout: 120000, clip: { x: Math.max(0, Math.min(1280 - w, box.x - w / 2)), y: Math.max(0, Math.min(720 - h, box.y - h / 2)), width: w, height: h } });
    console.log(name, JSON.stringify(info));
    await p.evaluate(() => game.freeze(false));
  }
  if (errs.length) console.log('JS errs', errs);
  await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
