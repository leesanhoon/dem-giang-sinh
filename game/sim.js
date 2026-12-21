// Mô phỏng chương 1: vật lý búp bê, đồ đẩy được, Kẹp Hạt Dẻ, dây đèn, cây thông.
// Không dùng THREE ở đây để chạy được trong node khi kiểm thử.
(function () {
  const C = window.CFG, L = window.LEVEL;
  const EPS = 0.001;

  function roomAt(x, y) {
    if (x < 44) return x < 40 ? L.rooms[0] : L.rooms[1];
    for (let i = 2; i < L.rooms.length; i++) if (x < L.rooms[i].x1) return L.rooms[i];
    return L.rooms[L.rooms.length - 1];
  }
  function floorOf(x) { return x < 44 ? L.U : 0; }

  function newState() {
    const S = {
      phase: 'title', t: 0, frame: 0,
      P: {
        x: L.start.x, y: L.start.y, z: L.start.z, vx: 0, vy: 0, vz: 0, dirX: 1, dirZ: 0, face: 1, ground: true, crouch: false,
        run: false, mantle: null, push: null, hidden: false, dropY: null, dropT: 0, peakY: L.start.y,
        walkPhase: 0, stepAcc: 0, noiseAcc: 0, pushAcc: 0, grip: false, lastHideT: -9, airT: 0,
      },
      boxes: L.pushables.map((b) => ({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h, kind: b.kind })),
      nc: {
        x: 74, z: C.NC.z, face: -1, faceV: -1, state: 'dormant', timer: 0, meter: 0, target: 74,
        lastSeenX: 74, lostT: 0, walkPhase: 0, reach: 0, jaw: 0, zone: 'kitchen', seeing: false,
        shakeT: 0, shook: 0, stepAcc: 0, warn: false, alert: 0,
      },
      blink: false, blinkT: 0, lightsOn: true,
      orbs: L.orbs.map(() => false),
      cp: 0, snap: null, hints: {}, tree: false, revealDone: false,
      cine: null, caughtT: 0, endT: 0, deaths: 0, time: 0,
      events: [],
    };
    return S;
  }

  // ---- va chạm
  function solidsFor(S, skipBox) {
    const out = L.solids.slice();
    for (const b of S.boxes) if (b.id !== skipBox) out.push({ x0: b.x - b.w / 2, x1: b.x + b.w / 2, y0: b.y, y1: b.y + b.h, tag: 'box:' + b.id });
    return out;
  }
  function height(P) { return P.crouch ? C.PH_CROUCH : C.PH; }
  function halfW(P) { return P.crouch ? C.HW_CROUCH : C.HW; }
  function boxHits(x, y, h, solids, hw) {
    hw = hw || C.HW;
    for (const s of solids) if (x - hw < s.x1 - EPS && x + hw > s.x0 + EPS && y < s.y1 - EPS && y + h > s.y0 + EPS) return s;
    return null;
  }
  function supportAt(S, x, y, solids) {
    // cùng bề ngang + biên EPS với boxHits: hễ thân còn chạm mặt này thì còn đứng được
    const hw = halfW(S.P);
    for (const s of solids) if (x - hw < s.x1 - EPS && x + hw > s.x0 + EPS && Math.abs(s.y1 - y) < 0.04) return { y: s.y1, tag: s.tag };
    for (const o of L.oneway) {
      if (S.P.dropY !== null && Math.abs(o.y - S.P.dropY) < 0.01) continue;
      if (x > o.x0 - 0.05 && x < o.x1 + 0.05 && Math.abs(o.y - y) < 0.04) return { y: o.y, tag: o.tag, oneway: true };
    }
    return null;
  }

  function ev(S, type, data) { S.events.push(Object.assign({ type }, data || {})); }
  function noise(S, x, r) {
    ev(S, 'noise', { x, r });
    const N = S.nc;
    if (N.state === 'dormant' || N.state === 'chase' || N.state === 'tree' || N.state === 'shake' || S.tree) return;
    if (S.P.y > 7) return;
    if (!ncZoneHas(S, x)) return;
    if (Math.abs(x - N.x) > r) return;
    N.meter = Math.min(0.95, N.meter + 0.25);
    N.state = 'investigate'; N.target = x; N.timer = 0;
    ev(S, 'alert', { level: 1 });
  }
  function ncZoneHas(S, x) {
    const z = S.nc.zone;
    if (z === 'kitchen') return x >= 44 && x < 97;
    if (z === 'living') return x >= 97 && x < 178;
    return false;
  }

  // ---- người chơi
  function updatePlayer(S, inp, dt) {
    const P = S.P;
    if (P.dropT > 0) { P.dropT -= dt; if (P.dropT <= 0) P.dropY = null; }

    if (P.mantle) {
      const m = P.mantle; m.t += dt;
      const k = Math.min(1, m.t / C.MANTLE_T);
      const ky = Math.min(1, k * 1.6), kx = Math.max(0, (k - 0.45) / 0.55);
      P.y = m.y0 + (m.y1 - m.y0) * (1 - Math.pow(1 - ky, 2));
      P.x = m.x0 + (m.x1 - m.x0) * kx;
      if (k >= 1) { P.mantle = null; P.ground = true; P.vy = 0; P.vx = 0; P.vz = 0; P.peakY = P.y; }
      return;
    }

    const solidsAll = solidsFor(S, P.push ? P.push.id : null);
    // cúi
    const wantCrouch = !!inp.crouch;
    if (wantCrouch && !P.crouch) {
      // nằm xuống thì người dài ra: đẩy nhẹ ra khỏi tường nếu cần, không lọt vào trong vật
      // khe hẹp (vd giữa rương và tủ): dịch tới 0.7 về phía còn chỗ, miễn đường dịch không xuyên vật
      let ok = false;
      const ds = [0];
      for (let d = 0.05; d <= 0.7 + 1e-9; d += 0.05) ds.push(+d.toFixed(2) * P.face, -(+d.toFixed(2)) * P.face);
      for (const d of ds) {
        if (boxHits(P.x + d, P.y, C.PH_CROUCH, solidsAll, C.HW_CROUCH)) continue;
        let clear = true;
        for (let t = 0; t <= 1; t += 0.1) if (boxHits(P.x + d * t, P.y, C.PH_CROUCH, solidsAll, C.HW)) { clear = false; break; }
        if (clear) { P.x += d; ok = true; break; }
      }
      if (ok) P.crouch = true;
    }
    else if (!wantCrouch && P.crouch) {
      if (!boxHits(P.x, P.y, C.PH, solidsAll)) P.crouch = false;
    }

    // đẩy / kéo
    if (P.push && (!inp.use || !P.ground)) { P.push = null; }
    if (!P.push && inp.use && P.ground && !P.crouch) {
      for (const b of S.boxes) {
        if (Math.abs(b.y - P.y) > 0.05) continue;
        const left = b.x - b.w / 2, right = b.x + b.w / 2;
        if (Math.abs(P.x + C.HW - left) < 0.16) { P.push = { id: b.id, side: -1, off: P.x - b.x }; P.face = 1; break; }
        if (Math.abs(P.x - C.HW - right) < 0.16) { P.push = { id: b.id, side: 1, off: P.x - b.x }; P.face = -1; break; }
      }
      if (P.push) ev(S, 'grab');
    }

    let ax = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    let az = P.push ? 0 : (inp.down ? 1 : 0) - (inp.up ? 1 : 0); // W = vào trong (z âm), S = ra ngoài
    P.run = !!inp.run && !P.crouch && !P.push && (ax !== 0 || az !== 0);
    const maxV = P.push ? C.PUSH : P.crouch ? C.CROUCH : P.run ? C.RUN : C.WALK;
    const acc = P.ground ? 38 : 16;
    const diag = ax !== 0 && az !== 0 ? Math.SQRT1_2 : 1;
    const target = ax * maxV * diag;
    P.vx += Math.max(-acc * dt, Math.min(acc * dt, target - P.vx));
    P.vz += Math.max(-acc * dt, Math.min(acc * dt, az * maxV * diag - P.vz));
    if (ax !== 0 && !P.push) P.face = ax;
    if ((ax !== 0 || az !== 0) && !P.push) { P.dirX = ax; P.dirZ = az; }
    if (P.push) { P.dirX = -P.push.side; P.dirZ = 0; }

    // ---- đi vào trong / ra ngoài. Vật cản phủ kín cả dải sâu nên va chạm vẫn chỉ cần trái/phải + trên/dưới.
    const [zmin, zmax] = L.zBand(P.x);
    let nz = P.z + P.vz * dt;
    if (nz > zmax) { nz = zmax; if (P.vz > 0) P.vz = 0; }
    if (nz < zmin) { nz = P.z < zmin ? Math.min(zmin, P.z + 4 * dt) : zmin; if (P.vz < 0) P.vz = 0; } // vào vùng hẹp: trượt dần ra
    P.z = nz;

    // nhảy
    if (inp.jumpPressed && P.ground && !P.push) {
      if (!P.crouch || !boxHits(P.x, P.y, C.PH, solidsAll)) {
        P.crouch = false;
        P.vy = C.JUMP_V; P.ground = false; P.peakY = P.y;
        ev(S, 'jump'); S.hints.jump = true;
      }
    }

    // ---- di chuyển ngang
    let dx = P.vx * dt;
    if (P.push) {
      const b = S.boxes.find((q) => q.id === P.push.id);
      const others = solidsFor(S, b.id);
      // hộp đi trước, người theo sau
      let nbx = b.x + dx;
      const hit = boxHits(nbx, b.y, b.h, others, b.w / 2);
      if (hit) {
        nbx = dx > 0 ? hit.x0 - b.w / 2 : hit.x1 + b.w / 2;
      }
      const npx = nbx + P.push.off;
      if (boxHits(npx, P.y, height(P), others)) { nbx = b.x; }
      // hộp không được rơi khỏi mép (giữ trên mặt đỡ)
      const sup = (function () { for (const s of others) if (nbx - b.w / 2 < s.x1 - 0.05 && nbx + b.w / 2 > s.x0 + 0.05 && Math.abs(s.y1 - b.y) < 0.05) return true; return false; })();
      if (!sup) nbx = b.x;
      const moved = nbx - b.x;
      b.x = nbx; P.x = b.x + P.push.off;
      if (Math.abs(moved) > 0.0005) {
        P.pushAcc += Math.abs(moved);
        S.hints.push = true;
        const tile = b.x > L.tile[0] && b.x < L.tile[1];
        if (P.pushAcc > 0.7) { P.pushAcc = 0; noise(S, P.x, tile ? C.NOISE.push : C.NOISE.push * 0.45); ev(S, 'scrape', { kind: b.kind, tile }); }
      } else P.vx = 0;
    } else {
      let nx = P.x + dx;
      const h = height(P), hw = halfW(P);
      const hit = boxHits(nx, P.y, h, solidsAll, hw);
      if (hit) {
        const stepH = hit.y1 - P.y;
        if (P.ground && stepH > 0 && stepH <= C.STEP && !boxHits(nx, hit.y1 + 0.001, h, solidsAll, hw)) {
          P.y = hit.y1; P.x = nx;
        } else {
          // bám mép khi đang bay
          if (!P.ground && tryMantleSolid(S, hit, dx > 0 ? 1 : -1, solidsAll)) return;
          P.x = dx > 0 ? hit.x0 - hw - EPS : hit.x1 + hw + EPS; P.vx = 0;
          P.blocked = hit;
        }
      } else P.x = nx;
    }

    // ---- di chuyển dọc
    const h = height(P);
    if (!P.ground) {
      P.vy -= C.G * dt;
      if (P.vy < -22) P.vy = -22;
      const ny = P.y + P.vy * dt;
      if (P.vy > 0) {
        const hit = boxHits(P.x, ny, h, solidsAll, halfW(P));
        if (hit) { P.y = hit.y0 - h - EPS; P.vy = 0; }
        else P.y = ny;
        P.peakY = Math.max(P.peakY, P.y);
      } else {
        let land = null;
        for (const s of solidsAll) {
          if (P.x - halfW(P) < s.x1 - EPS && P.x + halfW(P) > s.x0 + EPS && P.y >= s.y1 - 0.02 && ny < s.y1) if (!land || s.y1 > land.y) land = { y: s.y1, tag: s.tag };
        }
        for (const o of L.oneway) {
          if (P.dropY !== null && Math.abs(o.y - P.dropY) < 0.01) continue;
          if (P.x > o.x0 - 0.05 && P.x < o.x1 + 0.05 && P.y >= o.y - 0.02 && ny < o.y) if (!land || o.y > land.y) land = { y: o.y, tag: o.tag };
        }
        if (land) {
          const fall = P.peakY - land.y;
          P.y = land.y; P.vy = 0; P.ground = true;
          ev(S, 'land', { h: fall, tag: land.tag });
          if (fall >= C.NOISE.landH) noise(S, P.x, C.NOISE.land);
        } else {
          // bám cành (oneway) khi giữ Space
          if (inp.jump) {
            for (const o of L.oneway) {
              if (P.dropY !== null && Math.abs(o.y - P.dropY) < 0.01) continue;
              if (P.x > o.x0 + 0.1 && P.x < o.x1 - 0.1 && ny < o.y && o.y - ny <= C.GRAB && P.y + h > o.y) {
                if (!boxHits(P.x, o.y, C.PH, solidsAll)) { startMantle(S, P.x, o.y); return; }
              }
            }
          }
          P.y = ny;
        }
      }
    } else {
      let sup = supportAt(S, P.x, P.y, solidsAll);
      if (!sup && !P.push) {
        // bước xuống bậc thấp: dính xuống mặt ngay dưới thay vì bay
        let best = null;
        for (const s of solidsAll) {
          if (P.x - halfW(P) < s.x1 - EPS && P.x + halfW(P) > s.x0 + EPS && s.y1 < P.y && P.y - s.y1 <= C.STEP + 0.01) if (!best || s.y1 > best.y1) best = s;
        }
        if (best && !boxHits(P.x, best.y1 + 0.001, h, solidsAll, halfW(P))) { P.y = best.y1; sup = { y: best.y1, tag: best.tag }; P.stepDown = 0.12; }
      }
      if (!sup) { P.ground = false; P.vy = 0; P.peakY = P.y; }
      else { P.y = sup.y; P.onTag = sup.tag; }
    }
    if (!P.ground) P.airT += dt; else P.airT = 0;

    // bước chân + tiếng động khi chạy
    const spd = Math.hypot(P.vx, P.vz);
    if (P.ground && spd > 0.3) {
      P.walkPhase += spd * dt * 2.4;
      P.stepAcc += spd * dt;
      const stride = P.run ? 0.9 : P.crouch ? 0.55 : 0.7;
      if (P.stepAcc > stride) {
        P.stepAcc = 0;
        ev(S, 'step', { run: P.run, crouch: P.crouch, tile: P.x > L.tile[0] && P.x < L.tile[1], stairs: P.onTag === 'stairs' });
        if (P.run) { P.noiseAcc += 1; if (P.noiseAcc >= 2) { P.noiseAcc = 0; noise(S, P.x, C.NOISE.run * ((P.x > L.tile[0] && P.x < L.tile[1]) ? 1.2 : 1)); } }
      }
      if (Math.abs(P.x - L.start.x) > 2) S.hints.move = true;
    } else P.walkPhase *= 0.9;

    // nấp
    const fl = floorOf(P.x);
    let hidden = false;
    if (P.crouch && P.ground && Math.abs(P.y - fl) < 0.05) {
      for (const hd of L.hides) if (P.x > hd.x0 && P.x < hd.x1) { hidden = true; P.hideName = hd.name; break; }
    }
    if (hidden && !P.hidden) { ev(S, 'hide'); S.hints.hide = S.hints.hide || P.x > 60; }
    P.hidden = hidden;
    if (P.crouch && P.x > 33.4 && P.x < 37.6 && P.y > 7) S.hints.crouch = true;
  }

  function tryMantleSolid(S, s, dir, solids) {
    const P = S.P;
    const top = s.y1;
    // chỉ bám mép của vật ở phía trước mặt
    if (dir > 0 ? s.x0 < P.x - 0.01 : s.x1 > P.x + 0.01) return false;
    if (top - P.y > C.GRAB || top - P.y < -0.02) return false;
    const nx = dir > 0 ? s.x0 + C.HW + 0.06 : s.x1 - C.HW - 0.06;
    if (dir > 0 && nx > s.x1 - 0.02 && s.x1 - s.x0 < 2 * C.HW) { /* vật mảnh (cổng): đứng chính giữa */ }
    const fx = (s.x1 - s.x0) < 2 * C.HW + 0.12 ? (s.x0 + s.x1) / 2 : nx;
    if (boxHits(fx, top + 0.001, C.PH, solids)) return false;
    startMantle(S, fx, top);
    return true;
  }
  function startMantle(S, x1, y1) {
    const P = S.P;
    P.mantle = { t: 0, x0: P.x, y0: P.y, x1, y1 };
    P.vx = 0; P.vy = 0; P.vz = 0; P.crouch = false; P.ground = false;
    P.dirX = x1 > P.x ? 1 : x1 < P.x ? -1 : P.dirX; P.dirZ = 0;
    ev(S, 'mantle');
  }

  // ---- Kẹp Hạt Dẻ
  function sightRange(S) {
    const P = S.P, N = S.nc;
    if (N.zone === 'living') {
      if (S.blink && !S.lightsOn) return 0;
      return 14;
    }
    const r = roomAt(P.x, P.y);
    return L.see[r.id] || 8;
  }
  function canSee(S) {
    const P = S.P, N = S.nc;
    if (P.hidden) return false;
    if (P.y > 7.2 && !(S.tree)) return false;
    if (!ncZoneHas(S, P.x)) return false;
    if (N.turning) return false;
    const dx = P.x - N.x;
    let R = sightRange(S);
    if (P.crouch) R *= 0.75;
    const lit = !(N.zone === 'living' && S.blink && !S.lightsOn);
    if (lit && Math.abs(dx) < C.NC.near) return true;
    if (dx * N.face < 0) return false;
    return Math.abs(dx) < R;
  }

  function moveNC(S, tx, speed, dt) {
    const N = S.nc;
    const lim = N.zone === 'kitchen' ? [C.NC.minX, C.NC.kitchenMaxX] : [C.NC.livingMinX, S.tree ? C.NC.treeMaxX : 158.4];
    tx = Math.max(lim[0], Math.min(lim[1], tx));
    const d = tx - N.x;
    if (Math.abs(d) < 0.05) return true;
    const st = Math.sign(d) * Math.min(Math.abs(d), speed * dt);
    N.x += st; N.face = Math.sign(d);
    N.walkPhase += Math.abs(st) * 1.1;
    N.stepAcc += Math.abs(st);
    if (N.stepAcc > 1.6) { N.stepAcc = 0; ev(S, 'ncstep', { x: N.x, run: speed > 3 }); }
    return Math.abs(tx - N.x) < 0.05;
  }

  function updateNC(S, dt) {
    const N = S.nc, P = S.P;
    N.turning = Math.abs(N.faceV - N.face) > 1.2;
    N.faceV += Math.sign(N.face - N.faceV) * Math.min(Math.abs(N.face - N.faceV), dt * 3.2);
    N.jaw = Math.max(0, N.jaw - dt * 4);
    if (N.state === 'dormant') return;

    // chuyển khu: người chơi qua cổng sang phòng khách
    if (N.zone === 'kitchen' && P.x > 104) {
      N.zone = 'living'; N.state = 'guard'; N.x = C.NC.guardX; N.face = -1; N.faceV = -1; N.timer = 0; N.meter = 0;
    }

    if (N.state === 'tree' || N.state === 'shake') return updateTreeNC(S, dt);

    const sees = canSee(S);
    N.seeing = sees;
    if (sees) {
      const dx = Math.abs(P.x - N.x);
      const R = sightRange(S);
      N.meter = Math.min(1, N.meter + C.NC.meterRate * dt * (1 + Math.max(0, (R - dx) / R)) * (P.run ? 1.5 : 1));
      N.lastSeenX = P.x; N.lostT = 0;
    } else if (N.state !== 'chase') N.meter = Math.max(0, N.meter - C.NC.meterDecay * dt);

    if (N.state !== 'chase' && N.meter >= 1) {
      N.state = 'chase'; ev(S, 'alert', { level: 2 }); N.jaw = 1;
    } else if ((N.state === 'patrol' || N.state === 'guard' || N.state === 'pause') && N.meter > C.NC.curious && sees) {
      N.state = 'investigate'; N.target = P.x; N.timer = 0; ev(S, 'alert', { level: 1 });
    }

    switch (N.state) {
      case 'patrol': {
        const [a, b] = C.NC.patrolX;
        const tgt = N.face > 0 ? b : a;
        if (moveNC(S, tgt, C.NC.patrol, dt)) { N.state = 'pause'; N.timer = 0; N.nextFace = -N.face; }
        break;
      }
      case 'pause': {
        N.timer += dt;
        if (N.timer > C.NC.pauseT * 0.5 && N.nextFace) { N.face = N.nextFace; N.nextFace = 0; }
        if (N.timer > C.NC.pauseT) { N.state = N.zone === 'living' ? 'guard' : 'patrol'; N.timer = 0; }
        break;
      }
      case 'guard': {
        if (Math.abs(N.x - C.NC.guardX) > 0.1) { moveNC(S, C.NC.guardX, C.NC.patrol, dt); break; }
        N.timer += dt;
        const look = S.blink ? C.NC.guardLookBlink : C.NC.guardLook;
        if (N.timer > look) { N.timer = 0; N.face = -N.face; ev(S, 'ncturn'); N.jaw = 0.6; }
        break;
      }
      case 'investigate': {
        if (sees) N.target = P.x;
        if (moveNC(S, N.target, C.NC.investigate, dt)) {
          N.timer += dt;
          if (N.timer > C.NC.searchT) { N.state = N.zone === 'living' ? 'guard' : 'patrol'; N.timer = 0; N.meter = Math.min(N.meter, 0.2); }
          else if (Math.floor(N.timer / 1.1) !== Math.floor((N.timer - dt) / 1.1)) N.face = -N.face;
        }
        break;
      }
      case 'chase': {
        if (!sees) {
          N.lostT += dt;
          if (P.hidden && Math.abs(P.x - N.x) < 2.6 && S.t - P.lastHideT < 0.6) { /* vừa thấy chui vào: vẫn bắt */ }
          else if (N.lostT > C.NC.lostT) { N.state = 'investigate'; N.target = N.lastSeenX; N.timer = 0; N.meter = 0.6; ev(S, 'lost'); break; }
        }
        const tx = sees ? P.x : N.lastSeenX;
        moveNC(S, tx, C.NC.chase, dt);
        const dx = Math.abs(P.x - N.x);
        N.reach = Math.min(1, Math.max(0, (3.2 - dx) / 2));
        if (Math.floor(S.t * 3) !== Math.floor((S.t - dt) * 3)) { N.jaw = 1; ev(S, 'clack'); }
        if (dx < C.NC.catchDx && P.y < C.NC.reachY && (!P.hidden || S.t - P.lastHideT < 0.45)) caught(S);
        break;
      }
    }
    if (N.state !== 'chase') N.reach = Math.max(0, N.reach - dt * 2);
    N.alert = N.state === 'chase' ? 2 : (N.meter > C.NC.curious ? 1 : 0);
  }

  function updateTreeNC(S, dt) {
    const N = S.nc, P = S.P;
    N.seeing = true;
    const base = 159.2;
    if (N.state === 'tree') {
      // người chơi rơi xuống đất: đuổi theo
      const tx = P.y < 1.6 ? Math.min(P.x - Math.sign(P.x - N.x) * 0.6, C.NC.treeMaxX) : base;
      const arrived = moveNC(S, tx, P.y < 1.6 ? C.NC.chase : C.NC.tree, dt);
      if (Math.floor(S.t * 2.5) !== Math.floor((S.t - dt) * 2.5)) { N.jaw = 1; ev(S, 'clack'); }
      if (arrived && P.y >= 1.6) { N.state = 'shake'; N.shakeT = -C.SHAKE.firstDelay; }
    } else {
      N.face = 1;
      if (P.y < 1.6) { N.state = 'tree'; }
      N.shakeT += dt;
      const E = C.SHAKE.every;
      if (N.shakeT > E - C.SHAKE.warn && !N.warn) { N.warn = true; ev(S, 'warn'); N.jaw = 1; }
      if (N.shakeT > E) {
        N.shakeT = 0; N.warn = false; N.shook = 1; ev(S, 'shake');
        if (P.ground && /^branch/.test(P.onTag || '') ) {
          if (P.crouch) { ev(S, 'grip'); S.hints.grip = true; }
          else { P.dropY = P.y; P.dropT = 0.4; P.ground = false; P.vy = 1.5; P.vx = (P.x < 166 ? 1 : -1) * 1.2; P.peakY = P.y; ev(S, 'shaken'); }
        }
      }
      N.shook = Math.max(0, N.shook - dt * 2.2);
    }
    const dx = P.x - N.x;
    N.reach = Math.min(1, Math.max(0, (C.NC.treeReach + 1.5 - Math.abs(dx)) / 1.5));
    if (P.y < 4.6 && dx < C.NC.treeReach && dx > -1.2 && (N.state === 'shake' || P.y < 1.6)) caught(S);
    else if (P.y < 1.6 && (Math.abs(dx) < C.NC.catchDx || (P.x > L.tree.zone[0] && N.x >= C.NC.treeMaxX - 0.1))) caught(S); // rơi xuống gốc cây: lính thò tay vào tóm
  }

  function caught(S) {
    if (S.phase !== 'play') return;
    S.phase = 'caught'; S.caughtT = 0; S.deaths++;
    ev(S, 'caught');
  }

  // ---- đèn cây thông
  function updateLights(S, dt) {
    if (!S.blink) { S.lightsOn = true; return; }
    S.blinkT += dt;
    const per = C.BLINK.on + C.BLINK.off;
    const t = S.blinkT % per;
    const on = t < C.BLINK.on;
    if (on !== S.lightsOn) { S.lightsOn = on; ev(S, on ? 'lightsOn' : 'lightsOff'); }
    S.lightsWarn = on ? t > C.BLINK.on - C.BLINK.warn : t > per - C.BLINK.warn;
  }

  // ---- lưu / hồi sinh
  function snapshot(S) {
    return JSON.parse(JSON.stringify({ P: S.P, boxes: S.boxes, nc: S.nc, blink: S.blink, blinkT: S.blinkT, orbs: S.orbs, tree: S.tree, hints: S.hints, revealDone: S.revealDone }));
  }
  function restore(S) {
    const s = JSON.parse(JSON.stringify(S.snap));
    Object.assign(S, s);
    S.P.vx = 0; S.P.vy = 0; S.P.vz = 0; S.P.mantle = null; S.P.push = null; S.P.crouch = false; S.P.hidden = false; S.P.dropY = null;
    const N = S.nc;
    N.meter = 0; N.reach = 0; N.lostT = 0;
    if (S.tree) { N.state = 'tree'; N.x = 152; N.face = 1; N.faceV = 1; N.zone = 'living'; }
    else if (N.zone === 'living') { N.state = 'guard'; N.x = C.NC.guardX; N.face = -1; N.faceV = -1; N.timer = 0; }
    else if (N.state !== 'dormant') { N.state = 'patrol'; N.x = C.NC.patrolX[1] - 2; N.face = 1; N.faceV = 1; N.timer = 0; }
    S.phase = 'play';
    ev(S, 'respawn');
  }

  function checkProgress(S) {
    const P = S.P;
    // điểm lưu
    for (let i = S.cp + 1; i < L.cps.length; i++) {
      const c = L.cps[i];
      if (P.x >= c.x && P.ground && Math.abs(P.y - c.y) < 0.6 && S.nc.state !== 'chase') {
        S.cp = i; S.snap = snapshot(S); ev(S, 'save'); break;
      }
    }
    // cảnh mở màn tầng dưới
    if (!S.revealDone && P.x > 41.2 && P.y > 7) {
      S.revealDone = true;
      const N = S.nc;
      N.state = 'patrol'; N.x = 80; N.face = -1; N.faceV = -1; N.zone = 'kitchen';
      S.cine = { id: 'reveal', t: 0, dur: 5.2 };
      ev(S, 'reveal');
    }
    // quả châu
    L.orbs.forEach((o, i) => {
      if (!S.orbs[i] && Math.abs(P.x - o.x) < 0.6 && P.y > o.y - 0.4 && P.y < o.y + 1.0) { S.orbs[i] = true; ev(S, 'orb', { i }); }
    });
    // cây thông
    const T = L.tree;
    if (!S.tree && P.x > T.zone[0] && P.y >= 1.4 && P.ground) {
      S.tree = true; const N = S.nc; N.state = 'tree'; N.zone = 'living'; S.snap = snapshot(S); ev(S, 'treeStart');
    }
    const st = T.star;
    if (P.x + C.HW > st.x0 && P.x - C.HW < st.x1 && P.y + height(P) > st.y) {
      S.phase = 'end'; S.endT = 0; ev(S, 'win');
    }
  }

  function useButton(S, inp) {
    if (!inp.usePressed) return;
    for (const b of L.buttons) {
      if (Math.abs(S.P.x - b.x) < 1.0 && Math.abs(S.P.y - b.y) < 0.1 && !S.blink) {
        S.blink = true; S.blinkT = 0; S.hints.button = true; ev(S, 'button');
        noise(S, b.x, 3);
      }
    }
  }

  function step(S, inp) {
    const dt = C.DT;
    S.events.length = 0;
    S.frame++;
    if (S.phase === 'title') return;
    S.t += dt;
    if (S.phase === 'caught') {
      S.caughtT += dt;
      S.nc.jaw = Math.max(S.nc.jaw, 0.5 + 0.5 * Math.sin(S.caughtT * 18));
      S.nc.reach = 1;
      if (S.caughtT > C.CAUGHT_T) restore(S);
      return;
    }
    if (S.phase === 'end') { S.endT += dt; updateLights(S, dt); return; }
    S.time += dt;
    if (S.cine) {
      S.cine.t += dt;
      updateNC(S, dt);
      updateLights(S, dt);
      if (S.cine.t >= S.cine.dur) S.cine = null;
      inp = {};
    }
    const wasHidden = S.P.hidden;
    updatePlayer(S, inp, dt);
    if (S.P.hidden && !wasHidden) S.P.lastHideT = S.t;
    useButton(S, inp);
    updateLights(S, dt);
    if (!S.cine) updateNC(S, dt);
    checkProgress(S);
  }

  function start(S) {
    S.phase = 'play';
    S.snap = snapshot(S);
  }

  window.SIM = { newState, step, start, restore, canSee, roomAt, height, halfW, snapshot, boxHits, solidsFor };
})();
