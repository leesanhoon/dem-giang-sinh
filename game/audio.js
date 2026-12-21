// Âm thanh: bản ghi âm thật CC0 (xem audio/CREDITS.md). Nền + tiếng theo vị trí.
(function () {
  const L = window.LEVEL;
  const A = { ready: false, muted: localStorage.getItem('dgs_mute') === '1', vol: +(localStorage.getItem('dgs_vol') || 0.8) };
  const FILES = ['amb_house_room', 'amb_wind', 'amb_clock', 'loop_fire', 'mus_dread_1', 'mus_musicbox', 'loop_heartbeat', 'loop_giant_steps',
    'sfx_breath', 'sfx_creak_floor_1', 'sfx_creak_floor_2', 'sfx_creak_floor_3', 'sfx_door_creak', 'sfx_step_wood_1', 'sfx_step_wood_2', 'sfx_step_wood_3', 'sfx_step_wood_4',
    'sfx_knock3', 'sfx_pickup', 'sfx_chime', 'sfx_clack', 'sfx_fireworks', 'sfx_sleigh', 'sfx_box', 'sfx_sigh'];
  let ctx, master, buf = {}, loops = {};
  A.init = async function () {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = A.muted ? 0 : A.vol; master.connect(ctx.destination);
    await Promise.all(FILES.map(async (f) => {
      try { const r = await fetch('audio/' + f + '.ogg'); buf[f] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn('audio', f, e && e.message); }
    }));
    for (const f of ['amb_house_room', 'amb_wind', 'amb_clock', 'loop_fire', 'mus_dread_1', 'mus_musicbox', 'loop_heartbeat', 'loop_giant_steps']) {
      if (!buf[f]) continue;
      const s = ctx.createBufferSource(); s.buffer = buf[f]; s.loop = true;
      const g = ctx.createGain(); g.gain.value = 0; const p = ctx.createStereoPanner();
      s.connect(g); g.connect(p); p.connect(master); s.start(0, Math.random() * buf[f].duration * 0.5);
      loops[f] = { s, g, p, v: 0 };
    }
    A.ready = true;
  };
  A.resume = function () { if (ctx && ctx.state !== 'running') ctx.resume(); };
  A.setMute = function (m) { A.muted = m; localStorage.setItem('dgs_mute', m ? '1' : '0'); if (master) master.gain.setTargetAtTime(m ? 0 : A.vol, ctx.currentTime, 0.05); };
  A.setVol = function (v) { A.vol = v; localStorage.setItem('dgs_vol', v); if (master && !A.muted) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); };
  function play(name, o) {
    if (!A.ready || !buf[name]) return;
    o = o || {};
    const s = ctx.createBufferSource(); s.buffer = buf[name]; s.playbackRate.value = o.rate || 1;
    const g = ctx.createGain(); g.gain.value = o.vol == null ? 1 : o.vol;
    const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan || 0));
    s.connect(g); g.connect(p); p.connect(master);
    s.start(0, o.offset || 0, o.dur);
    return s;
  }
  A.play = play;
  function setLoop(name, v, pan) {
    const l = loops[name]; if (!l) return;
    l.g.gain.setTargetAtTime(Math.max(0, v), ctx.currentTime, 0.25);
    if (pan !== undefined) l.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime, 0.1);
  }
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  let stepCount = 0;
  A.update = function (S, phaseMenu) {
    if (!A.ready) return;
    const P = S.P, N = S.nc;
    const upstairs = P.x < 44 && P.y > 7;
    if (phaseMenu) {
      setLoop('mus_musicbox', 0.5); setLoop('amb_house_room', 0.3); setLoop('amb_wind', 0.25);
      ['amb_clock', 'loop_fire', 'mus_dread_1', 'loop_heartbeat', 'loop_giant_steps'].forEach((n) => setLoop(n, 0));
      return;
    }
    setLoop('amb_house_room', 0.45);
    setLoop('amb_wind', upstairs ? 0.35 : 0.22);
    setLoop('mus_musicbox', upstairs && !S.revealDone ? 0.35 : (S.phase === 'end' ? 0.5 : 0));
    const dk = P.x - 76; setLoop('amb_clock', P.y < 7 ? Math.max(0, 0.7 - Math.abs(dk) / 30) : 0, dk / -20);
    const df = P.x - L.fireplace.x; setLoop('loop_fire', P.y < 7 ? Math.max(0, 0.55 - Math.abs(df) / 30) : 0, df / -20);
    const active = N.state !== 'dormant' && S.phase !== 'end';
    const dn = N.x - P.x;
    setLoop('mus_dread_1', active ? (N.state === 'chase' || S.tree ? 0.75 : 0.35) : 0);
    setLoop('loop_heartbeat', S.phase === 'end' ? 0 : Math.min(1, N.meter * 1.2 + (N.state === 'chase' || S.tree ? 0.6 : 0) + (P.hidden && Math.abs(dn) < 6 && active ? 0.3 : 0)));
    const walking = active && ['patrol', 'investigate', 'chase', 'tree'].includes(N.state) && (S.P.y < 9);
    setLoop('loop_giant_steps', walking ? Math.max(0, 1 - Math.abs(dn) / 26) * (N.state === 'chase' ? 1 : 0.65) : 0, dn / 14);
    const pan = (x) => (x - P.x) / 14;
    for (const e of S.events) {
      switch (e.type) {
        case 'step': play('sfx_step_wood_' + (1 + (stepCount++ % 4)), { vol: e.run ? 0.35 : e.crouch ? 0.1 : 0.18, rate: 1.7 + Math.random() * 0.2 }); break;
        case 'land': if (e.h > 0.8) play(rnd(['sfx_creak_floor_2', 'sfx_creak_floor_3']), { vol: Math.min(0.9, e.h * 0.25), rate: 1.1 }); else play('sfx_step_wood_2', { vol: 0.25, rate: 1.6 }); break;
        case 'jump': play('sfx_step_wood_3', { vol: 0.15, rate: 2 }); break;
        case 'mantle': play('sfx_step_wood_4', { vol: 0.2, rate: 1.4 }); break;
        case 'scrape': play('sfx_box', { vol: e.tile ? 0.9 : 0.4, rate: e.kind === 'tin' ? 1.3 : 0.9, offset: Math.random() * 0.2 }); break;
        case 'orb': case 'save': play('sfx_chime', { vol: e.type === 'orb' ? 0.55 : 0.2, rate: e.type === 'orb' ? 1 : 1.3 }); break;
        case 'clack': play('sfx_clack', { vol: 0.6, pan: pan(N.x), rate: 0.85 + Math.random() * 0.1 }); break;
        case 'ncturn': play('sfx_creak_floor_1', { vol: 0.35, pan: pan(N.x), rate: 0.7 }); break;
        case 'alert': play(e.level === 2 ? 'sfx_clack' : 'sfx_creak_floor_3', { vol: e.level === 2 ? 1 : 0.4, rate: e.level === 2 ? 0.7 : 0.6, pan: pan(N.x) }); break;
        case 'reveal': play('sfx_door_creak', { vol: 0.6, pan: 0.6, rate: 0.8 }); break;
        case 'caught': play('sfx_clack', { vol: 1, rate: 0.6 }); play('sfx_breath', { vol: 0.6 }); break;
        case 'hide': if (active && Math.abs(dn) < 10) play('sfx_breath', { vol: 0.25, rate: 1.4 }); break;
        case 'button': play('sfx_sleigh', { vol: 0.7 }); play('sfx_knock3', { vol: 0.2, rate: 1.6, dur: 0.3 }); break;
        case 'warn': play('sfx_creak_floor_1', { vol: 0.8, rate: 0.6 }); break;
        case 'shake': play('sfx_creak_floor_2', { vol: 1, rate: 0.5 }); play('sfx_sleigh', { vol: 0.5, rate: 0.8 }); break;
        case 'grip': play('sfx_step_wood_1', { vol: 0.25, rate: 1.8 }); break;
        case 'shaken': play('sfx_sigh', { vol: 0.3, rate: 1.6 }); break;
        case 'lightsOff': play('sfx_knock3', { vol: 0.15, rate: 2.2, dur: 0.15 }); break;
        case 'lightsOn': play('sfx_knock3', { vol: 0.15, rate: 2.4, dur: 0.15 }); break;
        case 'win': play('sfx_chime', { vol: 0.8, rate: 0.8 }); setTimeout(() => play('sfx_sleigh', { vol: 0.6 }), 500); setTimeout(() => play('sfx_fireworks', { vol: 0.5 }), 4500); break;
        case 'respawn': play('sfx_sigh', { vol: 0.2, rate: 1.5 }); break;
      }
    }
  };
  window.AUDIO = A;
})();
