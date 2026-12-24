// Vòng lặp chính: bàn phím, cố định 60 bước/giây, màn hình tiêu đề, tạm dừng, lưu, gợi ý phím.
(function () {
  const L = window.LEVEL, C = window.CFG;
  const $ = (id) => document.getElementById(id);
  const SAVE = 'dgs_save_v1';
  let S = SIM.newState();
  const keys = {};
  let paused = false, started = false, frozen = false;
  const game = { fast: false };
  window.game = game;

  // ---------- bàn phím
  const MAP = {
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    Space: 'jump', ShiftLeft: 'run', ShiftRight: 'run', KeyC: 'crouch', ControlLeft: 'crouch', KeyE: 'use', KeyF: 'use',
  };
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (started && S.phase !== 'end') togglePause(); e.preventDefault(); return; }
    if (e.code === 'KeyM') { AUDIO.setMute(!AUDIO.muted); syncMute(); return; }
    if (MAP[e.code]) { keys[MAP[e.code]] = true; e.preventDefault(); }
    if (!started && (e.code === 'Enter' || e.code === 'Space') && !$('title').hidden) { e.preventDefault(); $('bPlay').click(); }
  });
  addEventListener('keyup', (e) => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (started && S.phase === 'play') setPause(true); });
  let prevJump = false, prevUse = false;
  function readInput() {
    const i = Object.assign({}, keys);
    i.jumpPressed = !!i.jump && !prevJump; i.usePressed = !!i.use && !prevUse;
    prevJump = !!i.jump; prevUse = !!i.use;
    return i;
  }

  // ---------- lưu
  function save() {
    try { localStorage.setItem(SAVE, JSON.stringify({ snap: S.snap, cp: S.cp, deaths: S.deaths, time: S.time, revealDone: S.revealDone })); } catch (e) {}
  }
  function loadSave() { try { return JSON.parse(localStorage.getItem(SAVE)); } catch (e) { return null; } }

  // ---------- màn hình
  function show(id, on) { $(id).hidden = !on; }
  function togglePause() { setPause(!paused); }
  function setPause(p) {
    paused = p; show('pause', p);
    $('pGoal').textContent = goalText();
    $('pOrbs').textContent = S.orbs.filter(Boolean).length + ' / 5';
  }
  function goalText() {
    const P = S.P;
    if (S.tree) return 'Trèo lên đỉnh cây thông. Khi Kẹp Hạt Dẻ sắp lay cây, giữ C để bám chặt cành.';
    if (S.blink) return 'Chỉ đi khi đèn cây thông tắt. Trốn sau đồ vật khi đèn sáng. Đẩy hộp quà tới chân cây.';
    if (P.x > 100) return 'Kẹp Hạt Dẻ đứng gác cạnh lò sưởi. Tìm cách làm phòng tối đi.';
    if (S.revealDone && P.x > 60) return 'Lẻn qua bếp. Cúi dưới gầm bàn khi Kẹp Hạt Dẻ đi ngang. Cổng chắn ở cuối bếp cao quá, cần thứ gì đó để kê chân.';
    if (S.revealDone) return 'Xuống cầu thang. Đừng để Kẹp Hạt Dẻ nhìn thấy.';
    return 'Về lại đỉnh cây thông dưới nhà trước khi trời sáng.';
  }
  function syncMute() { $('bMute').textContent = AUDIO.muted ? 'Bật tiếng (M)' : 'Tắt tiếng (M)'; $('vol').value = AUDIO.vol; }

  async function begin(cont) {
    show('title', false); show('pause', false);
    $('hud').hidden = false;
    S = SIM.newState();
    const sv = cont && loadSave();
    SIM.start(S);
    if (sv && sv.snap) {
      S.snap = sv.snap; S.cp = sv.cp; S.deaths = sv.deaths || 0; S.time = sv.time || 0;
      SIM.restore(S);
    } else {
      localStorage.removeItem(SAVE);
      intro();
    }
    GFX.snapCam(S);
    started = true; paused = false;
    AUDIO.init().then(() => AUDIO.resume());
    AUDIO.resume();
  }
  function intro() {
    const el = $('intro'); el.hidden = false; el.classList.remove('out');
    setTimeout(() => el.classList.add('out'), game.fast ? 10 : 3800);
    setTimeout(() => { el.hidden = true; }, game.fast ? 20 : 5200);
  }
  $('bPlay').onclick = () => begin(false);
  $('bCont').onclick = () => begin(true);
  $('bResume').onclick = () => setPause(false);
  $('bRestart').onclick = () => { setPause(false); SIM.restore(S); };
  $('bQuit').onclick = () => { setPause(false); save(); started = false; $('hud').hidden = true; refreshTitle(); show('title', true); };
  $('bMute').onclick = () => { AUDIO.setMute(!AUDIO.muted); syncMute(); };
  $('vol').oninput = (e) => { AUDIO.setVol(+e.target.value); };
  $('bAgain').onclick = () => { show('end', false); localStorage.removeItem(SAVE); begin(false); };
  function refreshTitle() { $('bCont').hidden = !loadSave(); }

  // ---------- gợi ý phím: nhãn nổi cạnh Bông
  const hintEl = $('hint');
  function updateHints() {
    const P = S.P;
    let h = null;
    if (S.phase === 'play' && !S.cine) {
      for (const k of L.hints) {
        if (S.hints[k.id]) continue;
        if (Math.abs(P.x - k.x) < k.r && Math.abs(P.y - k.floor) < 2.5) { h = k; break; }
      }
      if (!h && S.tree && !S.hints.grip && S.nc.warn) h = { id: 'grip', keys: ['C'], hold: true };
      if (!h && S.tree && !S.hints.climb && P.y < 3.5) h = { id: 'climb', keys: ['Space'] };
    }
    if (S.tree && P.y > 4.5) S.hints.climb = true;
    if (h) {
      const p = GFX.project(P.x, P.y + 1.7, P.z);
      hintEl.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
      const key = h.keys.map((k) => `<kbd>${k}</kbd>`).join('') + (h.hold ? '<span>giữ</span>' : '');
      if (hintEl.dataset.id !== h.id) { hintEl.innerHTML = key; hintEl.dataset.id = h.id; }
      hintEl.classList.add('on');
    } else hintEl.classList.remove('on');
  }

  // ---------- HUD
  let savedT = 0, orbT = 0;
  function updateHUD(dt) {
    for (const e of S.events) {
      if (e.type === 'save') { savedT = 2.2; save(); }
      if (e.type === 'orb') { orbT = 3; }
      if (e.type === 'win') setTimeout(showEnd, game.fast ? 50 : 6500);
    }
    savedT -= dt; orbT -= dt;
    $('saved').classList.toggle('on', savedT > 0);
    const n = S.orbs.filter(Boolean).length;
    $('orbs').classList.toggle('on', orbT > 0 || paused);
    $('orbN').textContent = n;
    // viền đỏ khi bị nhìn thấy
    const N = S.nc;
    const danger = S.phase === 'caught' ? 1 : Math.max(N.meter * 0.8, N.state === 'chase' ? 1 : 0, S.tree && N.warn ? 0.6 : 0);
    $('vig').style.opacity = danger.toFixed(2);
    $('blackout').classList.toggle('on', S.phase === 'caught' && S.caughtT > C.CAUGHT_T - 0.9);
    $('letter').classList.toggle('on', !!S.cine);
  }
  function showEnd() {
    const n = S.orbs.filter(Boolean).length;
    const m = Math.floor(S.time / 60), s = Math.floor(S.time % 60);
    $('eTime').textContent = `${m} phút ${String(s).padStart(2, '0')} giây`;
    $('eOrbs').textContent = `${n} / 5`;
    $('eDeaths').textContent = S.deaths;
    show('end', true);
    localStorage.removeItem(SAVE);
    try { const best = JSON.parse(localStorage.getItem('dgs_done') || 'null'); if (!best || S.time < best.time) localStorage.setItem('dgs_done', JSON.stringify({ time: S.time, orbs: n })); } catch (e) {}
  }

  // ---------- vòng lặp
  const canvas = $('c');
  const NOSCENE = /[?&]noscene\b/.test(location.search); // chỉ dùng khi quét giao diện
  if (!NOSCENE) GFX.init(canvas); else GFX.render = GFX.snapCam = () => {}, GFX.project = () => ({ x: 0, y: 0 });
  if (NOSCENE && /screen=end/.test(location.search)) setTimeout(() => { $('title').hidden = true; $('end').hidden = false; }, 50);
  if (NOSCENE && /screen=pause/.test(location.search)) setTimeout(() => { $('title').hidden = true; $('pause').hidden = false; }, 50);
  refreshTitle(); syncMute();
  let acc = 0, last = performance.now();
  function frame(now) {
    const real = (now - last) / 1000, dt = Math.min(0.1, real); last = now;
    if (GFX.pace && !frozen) GFX.pace.tick(document.hidden ? 1 : real);
    if (frozen) { requestAnimationFrame(frame); return; }
    if (started && !paused) {
      acc += dt;
      let n = 0;
      const allEv = [];
      while (acc >= C.DT && n < 5) {
        SIM.step(S, readInput()); acc -= C.DT; n++;
        allEv.push(...S.events);
      }
      S.events = allEv;
      updateHUD(dt);
    } else S.events = [];
    if (!started) { S.P.x = 15 + Math.sin(now / 9000) * 3; }
    AUDIO.update(S, !started);
    GFX.render(S);
    updateHints();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  document.addEventListener('pointerdown', () => { AUDIO.init().then(() => AUDIO.resume()); }, { once: true });
  document.addEventListener('keydown', () => { AUDIO.init().then(() => AUDIO.resume()); }, { once: true });

  // ---------- móc cho bot kiểm thử
  game.state = () => S;
  game.start = (cont) => begin(cont);
  game.freeze = (f) => { frozen = !!f; }; // chỉ dùng cho công cụ chụp dáng
  game.teleport = (x, y, z) => { S.P.x = x; S.P.y = y; S.P.z = z || 0; S.P.vx = S.P.vy = S.P.vz = 0; S.P.ground = true; GFX.snapCam(S); };
  game.keys = keys;
  game.pause = setPause;
})();
