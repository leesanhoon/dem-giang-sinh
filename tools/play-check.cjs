// Kiểm bằng phím thật trong trình duyệt: node tools/play-check.cjs <url> <outdir>
const { chromium } = require(process.env.PW || 'playwright-core');
const url = process.argv[2] || 'http://127.0.0.1:8118/';
const out = process.argv[3] || 'evidence';
const exe = require('child_process').execSync('ls -d ~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome | tail -1').toString().trim();
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 562 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  p.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  await p.goto(url + '?r=' + Date.now()); await p.waitForTimeout(2500);
  const st = () => p.evaluate(() => { const S = game.state(); return { x: +S.P.x.toFixed(2), y: +S.P.y.toFixed(2), ph: S.phase, crouch: S.P.crouch, hint: document.getElementById('hint').className + ':' + (document.getElementById('hint').dataset.id || ''), fps: window.__fps }; });
  await p.evaluate(() => { let n = 0, t0 = performance.now(); (function f() { n++; if (performance.now() - t0 > 1000) { window.__fps = n; n = 0; t0 = performance.now(); } requestAnimationFrame(f); })(); });
  await p.click('#bPlay'); await p.waitForTimeout(800);
  await p.screenshot({ path: out + '/pc-intro.png' });
  await p.waitForTimeout(5000);
  console.log('sau intro', await st());
  await p.screenshot({ path: out + '/pc-hint.png' });
  await p.keyboard.down('KeyD'); await p.waitForTimeout(1500); await p.keyboard.up('KeyD');
  const a = await st(); console.log('giữ D 1.5s', a);
  await p.keyboard.press('Space'); await p.waitForTimeout(300);
  console.log('nhảy', await st());
  await p.keyboard.down('KeyC'); await p.waitForTimeout(400); console.log('cúi', await st()); await p.keyboard.up('KeyC');
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  await p.screenshot({ path: out + '/pc-pause.png' });
  const paused = await p.evaluate(() => !document.getElementById('pause').hidden);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  const resumed = await p.evaluate(() => document.getElementById('pause').hidden);
  console.log('pause', paused, 'resume', resumed);
  // về màn chính rồi chơi tiếp từ lưu
  await p.keyboard.press('Escape'); await p.click('#bQuit'); await p.waitForTimeout(500);
  const contVisible = await p.evaluate(() => !document.getElementById('bCont').hidden);
  console.log('nút Chơi tiếp hiện', contVisible);
  // thắng: đặt cạnh ngôi sao
  await p.evaluate(() => { game.start(false); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const S = game.state(); S.tree = true; S.nc.state = 'shake'; S.nc.zone = 'living'; S.nc.x = 159.2; game.teleport(166.2, 7.2, 0); });
  await p.keyboard.down('Space'); await p.waitForTimeout(700); await p.keyboard.up('Space');
  await p.waitForTimeout(2500); await p.screenshot({ path: out + '/pc-win.png' });
  await p.waitForTimeout(5000); await p.screenshot({ path: out + '/pc-end.png' });
  console.log('kết', await st(), 'end hiện', await p.evaluate(() => !document.getElementById('end').hidden));
  console.log('errs', errs);
  await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
