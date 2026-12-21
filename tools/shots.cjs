// Chụp màn hình các khu: node tools/shots.cjs <url> <outdir> [pick,...]
const { chromium } = require(process.env.PW || 'playwright-core');
const url = process.argv[2] || 'http://127.0.0.1:8107/';
const out = process.argv[3] || 'evidence';
const pick = (process.argv[4] || '').split(',').filter(Boolean);
const exe = require('child_process').execSync('ls -d ~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome | tail -1').toString().trim();
require('fs').mkdirSync(out, { recursive: true });
const SHOTS = [
  ['title', null],
  ['bed', (g) => { g.start(false); }, 6500],
  ['bed2', (g) => { g.start(false); g.teleport(30, 10.6 + 2.8, 0); }, 6500],
  ['reveal', (g) => { g.start(false); g.teleport(41.6, 10.6, 0); document.getElementById('intro').hidden = true; }, 2600],
  ['nc', (g) => { g.start(false); g.teleport(41.6, 10.6, 0); }, 9000, (g) => { g.teleport(64.5, 0, 0); const N = g.state().nc; N.x = 69; N.face = -1; N.faceV = -1; N.state = 'pause'; N.timer = -99; }, 800],
  ['chase', (g) => { g.start(false); g.teleport(41.6, 10.6, 0); }, 9000, (g) => { g.teleport(80, 0, 0); const N = g.state().nc; N.x = 84.5; N.face = -1; N.state = 'chase'; N.meter = 1; }, 600],
  ['stairs', (g) => { g.start(false); g.teleport(41.6, 10.6, 0); }, 9000, (g) => g.teleport(52, 4, 0)],
  ['kitchen', (g) => { g.start(false); g.teleport(41.6, 10.6, 0); }, 9000, (g) => g.teleport(72, 0, 0)],
  ['hide', (g) => { g.start(false); g.teleport(41.6, 10.6, 0); }, 9000, (g) => { g.teleport(74.5, 0, 0); g.keys.crouch = true; }],
  ['living', (g) => { g.start(false); g.teleport(41.6, 10.6, 0); }, 9000, (g) => g.teleport(106, 0, 0), 1500, (g) => g.teleport(120, 0, 0)],
  ['living-dark', (g) => { g.start(false); g.teleport(41.6, 10.6, 0); }, 9000, (g) => { g.teleport(106, 0, 0); }, 1500, (g) => { g.teleport(119.6, 0, 0); g.state().blink = true; g.state().blinkT = 3.3; g.teleport(140, 0, 0); }],
  ['tree', (g) => { g.start(false); g.teleport(41.6, 10.6, 0); }, 9000, (g) => g.teleport(106, 0, 0), 1500, (g) => { g.teleport(162.4, 1.5, 0); }],
];
(async () => {
  const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [name, fn, wait, fn2, wait2, fn3] of SHOTS) {
    if (pick.length && !pick.includes(name)) continue;
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
    await p.goto(url + '?r=' + Date.now()); await p.waitForTimeout(2500);
    if (fn) { await p.evaluate(`(${fn.toString()})(game)`); await p.waitForTimeout(wait || 1500); }
    if (fn2) { await p.evaluate(`(${fn2.toString()})(game)`); await p.waitForTimeout(wait2 || 2500); }
    if (fn3) { await p.evaluate(`(${fn3.toString()})(game)`); await p.waitForTimeout(2500); }
    await p.screenshot({ path: `${out}/${name}.png` });
    const info = await p.evaluate(() => { const S = game.state(); return { x: +S.P.x.toFixed(2), y: +S.P.y.toFixed(2), nc: S.nc.state, ncx: +S.nc.x.toFixed(1), phase: S.phase, gfx: GFX.info() }; });
    console.log(name, JSON.stringify(info), errs.length ? 'ERRS ' + errs.join(' | ') : '');
    await p.close();
  }
  await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
