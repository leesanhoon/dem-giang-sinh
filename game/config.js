// Số liệu cân chỉnh. Đơn vị: búp bê Bông cao 1.1 (≈ 30 cm), 1 đơn vị ≈ 27 cm.
window.CFG = {
  DT: 1 / 60,
  G: 30,
  WALK: 3.2, RUN: 5.4, CROUCH: 1.7, PUSH: 1.5,
  JUMP_V: 9.0, // nhảy cao ≈ 1.35
  GRAB: 0.56, // bám mép khi mép cao hơn chân tối đa chừng này lúc đang bay (tổng ≈ 1.9 từ đất)
  STEP: 0.66, // tự bước lên bậc thấp
  MANTLE_T: 0.46,
  PH: 1.1, PH_CROUCH: 0.62, HW: 0.24, HW_CROUCH: 0.58, // bò: người nằm dài ra nên rộng hơn
  HD: 0.2, // nửa bề dày thân theo chiều sâu (W/S đi vào trong / ra ngoài)
  NC: {
    z: -2.08, halfZ: 1.0, patrol: 1.7, investigate: 2.6, chase: 4.5, tree: 4.4,
    patrolX: [66.5, 86], guardX: 137, minX: 61.0, maxX: 176, kitchenMaxX: 95.6, livingMinX: 101, treeMaxX: 160.4,
    reachY: 4.6, catchDx: 1.35, treeReach: 2.3,
    seeOn: 15, near: 2.3,
    meterRate: 1.25, meterDecay: 0.45, curious: 0.35,
    lostT: 1.7, searchT: 3.2, pauseT: 1.6,
    guardLook: 6.5, guardLookBlink: 4.2,
  },
  BLINK: { on: 3.0, off: 3.4, warn: 0.8 },
  SHAKE: { every: 3.3, warn: 1.15, hit: 0.45, firstDelay: 0.4 },
  NOISE: { run: 8, land: 7, push: 6, landH: 2.2 },
  CAUGHT_T: 2.2,
};
