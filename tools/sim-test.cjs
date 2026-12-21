// Kiểm logic chương 1 không cần trình duyệt: node tools/sim-test.cjs [--verbose]
// Bot đi trọn đường: tập trèo, đẩy khối, cúi chui, lẻn qua bếp, đẩy hộp bánh tới cổng,
// bật đèn nháy, lẻn qua lính gác, đẩy hộp quà tới cây, trèo cây khi bị lay, lên tới ngôi sao.
// Có thêm các ca lỗi: đi thẳng trước mặt lính phải bị bắt rồi hồi sinh ở điểm lưu.
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'game');
function load() {
  const ctx = { window: {}, console, Math, JSON };
  ctx.window = ctx; vm.createContext(ctx);
  for (const f of ['config.js', 'level.js', 'sim.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
  return ctx;
}
const VERB = process.argv.includes('--verbose');

function makeRunner(W) {
  const S = W.SIM.newState(); W.SIM.start(S);
  const log = [];
  let prevJump = false, prevUse = false;
  const R = {
    S, log, f: 0, caught: 0,
    tick(inp) {
      inp = inp || {};
      const i2 = Object.assign({}, inp, { jumpPressed: !!inp.jump && !prevJump, usePressed: !!inp.use && !prevUse });
      prevJump = !!inp.jump; prevUse = !!inp.use;
      W.SIM.step(S, i2);
      R.f++;
      for (const e of S.events) {
        if (['caught', 'save', 'reveal', 'treeStart', 'win', 'button', 'alert', 'lost', 'shaken', 'grip', 'respawn', 'orb'].includes(e.type)) {
          const line = `${(R.f / 60).toFixed(1)}s ${e.type}${e.level ? ':' + e.level : ''}${e.i !== undefined ? ':' + e.i : ''} x=${S.P.x.toFixed(2)} y=${S.P.y.toFixed(2)} nc=${S.nc.x.toFixed(1)}/${S.nc.state}`;
          log.push(line); if (VERB) console.log(line);
        }
        if (e.type === 'caught') R.caught++;
      }
      while (S.phase === 'caught') { W.SIM.step(S, {}); R.f++; }
    },
    run(n, inp) { for (let i = 0; i < n; i++) R.tick(typeof inp === 'function' ? inp() : inp); },
    until(pred, inpFn, max, label) {
      max = max || 60 * 30;
      for (let i = 0; i < max; i++) { if (pred()) return true; R.tick(typeof inpFn === 'function' ? inpFn() : inpFn); }
      throw new Error('timeout: ' + label + ` at x=${S.P.x.toFixed(2)} y=${S.P.y.toFixed(2)} nc=${S.nc.x.toFixed(1)}/${S.nc.state} f=${R.f}`);
    },
    walkTo(x, o) {
      o = o || {};
      R.until(() => Math.abs(S.P.x - x) < 0.08 || (o.stopOnBlock && S.P.vx === 0 && R.f > 2 && Math.abs(S.P.x - x) < 3),
        () => Object.assign({ right: S.P.x < x, left: S.P.x > x }, o.inp || {}), o.max, 'walkTo ' + x);
      R.run(4, o.inp || {});
      R.until(() => S.P.ground && !S.P.mantle, o.inp || {}, 240, 'land after walk');
    },
    // nhảy về một phía cho tới khi đứng vững (có bám mép)
    jump(dir, o) {
      o = o || {};
      const y0 = S.P.y;
      R.tick({ jump: true, right: dir > 0, left: dir < 0 });
      R.until(() => S.P.ground && !S.P.mantle && R.f > 0, () => ({ jump: true, right: dir > 0, left: dir < 0, run: o.run }), 240, 'jump');
      R.run(3, {});
      return S.P.y - y0;
    },
    push(id, x) {
      const b = S.boxes.find((q) => q.id === id);
      R.until(() => Math.abs(b.x - x) < 0.08 || (R.f % 30 === 0 && R._last === b.x), () => { R._last = b.x; return { use: true, right: b.x < x, left: b.x > x }; }, 60 * 30, 'push ' + id);
      R.run(3, {});
    },
  };
  return R;
}
function assert(c, m) { if (!c) { throw new Error('ASSERT ' + m); } }

// ---------------- đường đi chuẩn
function fullRun(W) {
  const R = makeRunner(W), S = R.S, U = W.LEVEL.U;
  // 1. phòng ngủ: trèo khối A (1.4)
  R.walkTo(18.5);
  const up = R.jump(1); assert(S.P.y > U + 1.3, 'lên khối A, y=' + S.P.y + ' up=' + up);
  R.walkTo(21.0); assert(Math.abs(S.P.y - U) < 0.01, 'xuống sàn');
  R.walkTo(21.4);
  R.push('blockB', 27.7);
  const bB = S.boxes.find((b) => b.id === 'blockB'); assert(Math.abs(bB.x - 27.7) < 0.1, 'khối B sát rương ' + bB.x);
  R.walkTo(26.2); R.jump(1); assert(S.P.y > U + 1.1, 'lên khối B y=' + S.P.y);
  R.walkTo(27.8); R.jump(1); assert(S.P.y > U + 2.7, 'lên rương y=' + S.P.y);
  // nhảy lên nóc tủ lấy quả châu (tuỳ chọn)
  R.walkTo(32.1); R.jump(1);
  console.log('  nóc tủ: y=' + (S.P.y - U).toFixed(2), 'quả châu', S.orbs[1]);
  R.walkTo(35.6); R.walkTo(39.2); R.run(30, {});
  // đường thường: cúi chui gầm tủ
  if (S.P.x < 38) { R.walkTo(32.7); R.walkTo(38.6, { inp: { crouch: true } }); }
  R.run(10, {});
  assert(S.P.x > 38, 'qua tủ');
  // 2. hành lang + cầu thang
  R.walkTo(42.5);
  assert(S.revealDone, 'cảnh lộ diện');
  R.until(() => !S.cine, {}, 600, 'cine');
  R.walkTo(62.4); assert(S.P.y < 0.01, 'xuống tầng trệt y=' + S.P.y);
  assert(S.cp >= 2, 'lưu ở sảnh cp=' + S.cp);
  // 3. bếp: chờ lính đi về phía phải rồi lẻn tới gầm bàn
  const N = S.nc;
  R.until(() => N.x > 80 && N.face > 0 && N.state === 'patrol', { crouch: true }, 60 * 40, 'chờ lính sang phải');
  R.walkTo(74.5, {});
  R.run(6, { crouch: true });
  assert(S.P.hidden, 'nấp gầm bàn');
  // chờ lính quay sang trái đi qua bàn rồi tới đầu trái
  R.until(() => N.x < 70 && N.face < 0, { crouch: true }, 60 * 40, 'chờ lính qua bàn');
  R.walkTo(88.3, {});
  R.push('tin', 96.0);
  R.walkTo(94.4); R.jump(1); assert(S.P.y > 1.2, 'lên hộp bánh y=' + S.P.y);
  R.walkTo(95.6); R.jump(1); assert(S.P.y > 2.9, 'lên cổng y=' + S.P.y);
  R.walkTo(99.5); assert(S.P.y < 0.01, 'qua cổng');
  console.log('  bếp xong: bị bắt', R.caught, 'lần, t=' + (R.f / 60).toFixed(0) + 's');
  // 4. phòng khách: lẻn qua sofa tới nút đèn
  R.walkTo(116, { inp: { crouch: true } });
  R.walkTo(119.6, { inp: { crouch: true } });
  R.tick({ use: true }); R.run(2, {});
  assert(S.blink, 'bật đèn nháy');
  // chờ đèn tắt rồi chạy tới bàn nước, chờ lượt tắt kế tiếp chạy qua lính tới chỗ nấp
  const waitDark = () => { R.until(() => S.lightsOn, { crouch: true }, 600, 'chờ đèn sáng'); R.until(() => !S.lightsOn, { crouch: true }, 600, 'chờ đèn tắt'); };
  const hops = [131.2, 141.8, 147.7, 151.6];
  for (const hx of hops) {
    waitDark();
    R.walkTo(hx, { max: 600 });
    R.run(4, { crouch: true });
    assert(S.P.hidden || hx === 151.6, 'nấp tại ' + hx + ' hidden=' + S.P.hidden);
  }
  R.push('gift', 162.2);
  const g = S.boxes.find((b) => b.id === 'gift'); assert(Math.abs(g.x - 162.2) < 0.1, 'hộp quà sát chân cây ' + g.x);
  console.log('  phòng khách xong: bị bắt', R.caught, 'lần, t=' + (R.f / 60).toFixed(0) + 's, cp=' + S.cp);
  // 5. trèo cây
  R.walkTo(160.8); R.jump(1); assert(S.P.y > 1.4, 'lên hộp quà');
  R.walkTo(162.4); assert(S.tree, 'bắt đầu đoạn cây');
  // người thật chậm hơn bot: nghỉ 0.8s mỗi cành; khi lính sắp lay (warn) thì cúi bám
  const safe = (n) => { for (let i = 0; i < n; i++) R.tick(S.nc.warn || (S.nc.state === 'shake' && S.nc.shakeT > C.SHAKE.every - C.SHAKE.warn - 0.6) ? { crouch: true } : {}); };
  // cành so le: đứng mép cành, nhảy chéo sang cành kế bên
  const climb = [[164.7, 1, 4.05], [165.7, -1, 5.1], [164.7, 1, 6.15], [165.7, -1, 7.2]];
  R.walkTo(162.4, { max: 300 }); R.jump(0); assert(Math.abs(S.P.y - 3.0) < 0.01, 'lên cành 0 y=' + S.P.y);
  for (const [cx, dir, ty] of climb) {
    R.walkTo(cx, { max: 300 }); safe(48);
    R.until(() => !(S.nc.state === 'shake' && S.nc.shakeT > C.SHAKE.every - C.SHAKE.warn - 0.6) && !S.nc.warn, () => (S.nc.warn ? { crouch: true } : {}), 400, 'chờ lượt');
    R.jump(dir);
    assert(Math.abs(S.P.y - ty) < 0.01, 'lên cành y=' + ty + ' thực tế ' + S.P.y.toFixed(2) + ' x=' + S.P.x.toFixed(2));
  }
  assert(R.log.some((l) => /grip/.test(l)), 'đã phải bám khi cây bị lay');
  R.walkTo(164.8); safe(30);
  R.tick({ jump: true, right: true }); R.run(40, { jump: true, right: true });
  assert(S.phase === 'end', 'tới ngôi sao, phase=' + S.phase + ' y=' + S.P.y);
  return R;
}
var C;

// ---------------- ca lỗi
function caughtCase(W) {
  const R = makeRunner(W), S = R.S;
  // nhảy thẳng tới cuối phòng ngủ, đi xuống bếp trước mặt lính
  S.P.x = 41.5; S.P.y = W.LEVEL.U; R.run(2, {});
  R.until(() => !S.cine && S.revealDone, { right: true }, 900, 'cine');
  R.walkTo(62);
  R.until(() => S.nc.x < 75 && S.nc.face < 0, {}, 60 * 40, 'lính trái');
  const cp = S.cp;
  R.until(() => R.caught > 0, { right: true, run: true }, 60 * 10, 'phải bị bắt');
  assert(S.cp === cp && Math.abs(S.P.x - W.LEVEL.cps[cp].x) < 1.5, 'hồi sinh ở điểm lưu x=' + S.P.x);
  // nấp trong ủng ngay lối vào khi lính đến gần thì không bị bắt
  return R;
}
function hideCase(W) {
  const R = makeRunner(W), S = R.S;
  S.P.x = 41.5; S.P.y = W.LEVEL.U; R.run(2, {});
  R.until(() => !S.cine && S.revealDone, { right: true }, 900, 'cine');
  R.walkTo(74.5, { inp: { crouch: true } });
  const c0 = R.caught;
  R.run(60 * 40, { crouch: true });
  assert(R.caught === c0, 'nấp dưới bàn 40s không bị bắt');
  return R;
}
function noiseCase(W) {
  const R = makeRunner(W), S = R.S;
  S.P.x = 41.5; S.P.y = W.LEVEL.U; R.run(2, {});
  R.until(() => !S.cine && S.revealDone, { right: true }, 900, 'cine');
  R.walkTo(74.5, { inp: { crouch: true } });
  R.until(() => S.nc.x < 68 && S.nc.face < 0, { crouch: true }, 60 * 40, 'lính trái');
  R.walkTo(88.3, {});
  R.until(() => S.nc.x > 81 && S.nc.face > 0, {}, 60 * 30, 'lính tới gần');
  // kéo hộp trên gạch: lính phải nghe thấy
  let heard = false;
  R.until(() => (heard = heard || S.nc.state === 'investigate' || S.nc.state === 'chase') || S.boxes[1].x > 92, { use: true, right: true }, 60 * 20, 'kéo');
  return { R, heard };
}

// đi xuống/lên cầu thang: phải bám từng bậc, không lần nào bị bay; đi xuyên đồ vật không được
function stairsCase(W) {
  const R = makeRunner(W), S = R.S, U = W.LEVEL.U;
  S.P.x = 41.5; S.P.y = U; R.run(2, {});
  R.until(() => !S.cine && S.revealDone, {}, 900, 'cine');
  let air = 0;
  R.until(() => S.P.x > 61, () => { if (!S.P.ground) air++; return { right: true }; }, 60 * 20, 'xuống thang');
  assert(air === 0, 'xuống thang bị bay ' + air + ' khung');
  air = 0;
  R.until(() => S.P.x < 43.5, () => { if (!S.P.ground) air++; return { left: true }; }, 60 * 20, 'lên thang');
  assert(air === 0, 'lên thang bị bay ' + air + ' khung');
  assert(Math.abs(S.P.y - U) < 0.01, 'lên tới tầng trên y=' + S.P.y);
  // chạy + cúi xuống thang cũng không bay
  air = 0;
  R.until(() => S.P.x > 61, () => { if (!S.P.ground) air++; return { right: true, run: true }; }, 60 * 20, 'chạy xuống');
  assert(air === 0, 'chạy xuống thang bị bay ' + air);
  return R;
}
function wallCase(W) {
  // đi/chạy/cúi vào mọi vật rắn: không được lọt vào trong
  const R = makeRunner(W), S = R.S, L = W.LEVEL;
  const inside = () => { const hw = W.SIM.halfW(S.P) - 0.02, h = W.SIM.height(S.P) - 0.02; return L.solids.some((s) => !/slab/.test(s.tag) && S.P.x + hw > s.x0 && S.P.x - hw < s.x1 && S.P.y + h > s.y0 + 0.02 && S.P.y + 0.02 < s.y1); };
  const spots = [[17, 0], [25, 0], [5, 1], [35, 1], [66, 0], [85, 0], [74, 1], [118, 0], [110, 1], [127, 1], [150, 0]];
  for (const [x, cr] of spots) {
    const inps = cr ? [{ left: true, crouch: true }, { right: true, crouch: true }, { left: true, up: true, crouch: true }, { right: true, down: true, crouch: true }]
      : [{ right: true }, { left: true }, { right: true, run: true }, { left: true, crouch: true }, { right: true, crouch: true }, { right: true, up: true, run: true }, { left: true, down: true }];
    for (const inp of inps) {
      S.P.x = x; S.P.y = x < 44 ? L.U : 0; S.P.vx = S.P.vy = 0; S.P.ground = true; S.P.crouch = !!cr; S.phase = 'play'; S.nc.state = 'dormant';
      assert(!inside(), 'điểm thả nằm trong vật x=' + x);
      for (let i = 0; i < 240; i++) { R.tick(inp); S.nc.state = 'dormant'; assert(!inside(), 'lọt vào vật ở x=' + S.P.x.toFixed(2) + ' y=' + S.P.y.toFixed(2) + ' ' + JSON.stringify(inp)); }
    }
  }
  return R;
}

function gapCase(W) {
  // khe giữa rương đồ chơi và tủ ngăn kéo (Hoon kẹt ở đây): giữ C phải chui được gầm tủ đi tiếp, và quay lại được
  const R = makeRunner(W), S = R.S, L = W.LEVEL;
  S.phase = 'play'; S.revealDone = true; S.nc.state = 'dormant';
  for (const face of [1, -1]) {
    S.P.x = 32.7; S.P.y = L.U; S.P.vx = S.P.vy = 0; S.P.ground = true; S.P.crouch = false; S.P.face = face;
    R.run(30, {});
    R.until(() => S.P.x > 38.6, () => { S.nc.state = 'dormant'; return { right: true, crouch: true }; }, 60 * 10, 'chui gầm tủ từ khe (face ' + face + ')');
  }
  // tìm mọi khe hẹp khác trên sàn: đứng lọt được thì phải cúi được
  const floors = [[0, 43, L.U], [60, 178, 0]];
  for (const [a, b, fl] of floors) for (let x = a; x < b; x += 0.1) {
    S.P.x = x; S.P.y = fl; S.P.crouch = false; S.P.ground = true; S.P.vx = S.P.vy = 0; S.P.face = 1; S.P.push = null; S.P.mantle = null;
    if (W.SIM.boxHits(x, fl, C.PH, W.SIM.solidsFor(S, null))) continue;
    R.tick({ crouch: true });
    assert(S.P.crouch, 'đứng được mà không cúi được ở x=' + x.toFixed(1));
  }
  return R;
}
function depthCase(W) {
  // W/S: đi vào trong / ra ngoài trong dải sâu, quay người theo hướng; không vượt dải, không đổi x
  const R = makeRunner(W), S = R.S, L = W.LEVEL;
  S.phase = 'play'; S.P.x = 25; S.P.y = L.U; S.nc.state = 'dormant';
  R.run(60, { up: true });
  const [z0, z1] = L.zBand(25);
  assert(Math.abs(S.P.z - z0) < 0.01, 'W tới mép trong z=' + S.P.z);
  assert(S.P.dirZ === -1 && Math.abs(S.P.x - 25) < 0.01, 'W quay vào trong, không trôi x');
  R.run(90, { down: true });
  assert(Math.abs(S.P.z - z1) < 0.01 && S.P.dirZ === 1, 'S tới mép ngoài z=' + S.P.z);
  // đi chéo cả tầng trệt: z luôn trong dải
  S.P.x = 101.8; S.P.y = 0; S.P.z = 0; S.P.ground = true;
  let k = 0;
  R.until(() => S.P.x > 150, () => { k++; const [a, b] = L.zBand(S.P.x); assert(S.P.z >= a - 0.08 && S.P.z <= b + 1e-6, 'z ngoài dải ' + S.P.z + ' x=' + S.P.x); S.nc.state = 'dormant'; return { right: true, crouch: true, up: (k >> 6) % 2 === 0, down: (k >> 6) % 2 === 1 }; }, 60 * 60, 'bò chéo qua gầm sofa');
  // vào vùng cây (dải hẹp hơn) từ mép trong: trượt ra dần
  S.P.x = 159.5; S.P.z = -0.45; R.run(60, { right: true });
  assert(S.P.z >= L.zBand(S.P.x)[0] - 1e-6, 'không bị kẹt trong tán cây z=' + S.P.z);
  return R;
}
function main() {
  let W = load(); C = W.CFG;
  console.log('— đường chuẩn');
  const R = fullRun(W);
  console.log('  THẮNG sau ' + (R.S.time).toFixed(0) + 's chơi, bị bắt ' + R.caught + ' lần, quả châu ' + R.S.orbs.filter(Boolean).length + '/5');
  console.log('— lộ mặt trước lính');
  W = load(); C = W.CFG; const R2 = caughtCase(W); console.log('  bị bắt + hồi sinh: OK', R2.log.filter((l) => /caught|respawn/.test(l)).join(' | '));
  W = load(); C = W.CFG; hideCase(W); console.log('— nấp gầm bàn 40s: OK');
  W = load(); C = W.CFG; const n = noiseCase(W); console.log('— kéo hộp trên gạch làm lính nghe:', n.heard ? 'OK' : 'KHÔNG'); assert(n.heard, 'tiếng kéo');
  W = load(); C = W.CFG; stairsCase(W); console.log('— lên/xuống cầu thang không bị bay: OK');
  W = load(); C = W.CFG; wallCase(W); console.log('— không lọt vào trong vật rắn: OK');
  W = load(); C = W.CFG; gapCase(W); console.log('— khe rương/tủ: cúi chui gầm được, không còn chỗ đứng mà không cúi được: OK');
  W = load(); C = W.CFG; depthCase(W); console.log('— W/S vào trong/ra ngoài, quay người, không vượt dải: OK');
  if (!VERB) console.log(R.log.join('\n'));
  console.log('ALL PASS');
}
try { main(); } catch (e) { console.error(e.message); process.exit(1); }
