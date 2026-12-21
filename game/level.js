// Bản đồ chương 1. Trục x: trái → phải, y: cao, z: sâu (âm = vào trong, dương = ra phía camera).
// Va chạm chỉ xét x-y (khung nhìn ngang); z dùng cho hình, chỗ nấp và độ sâu của nhân vật.
(function () {
  const U = 10.6; // mặt sàn tầng trên
  const L = {
    U,
    solids: [], oneway: [], pushables: [], hides: [], buttons: [], orbs: [], cps: [], hints: [],
    rooms: [
      { id: 'bed', x0: -2, x1: 40, floor: U },
      { id: 'hall', x0: 40, x1: 44, floor: U },
      { id: 'stairs', x0: 44, x1: 60, floor: 0 },
      { id: 'foyer', x0: 60, x1: 64, floor: 0 },
      { id: 'kitchen', x0: 64, x1: 100, floor: 0 },
      { id: 'living', x0: 100, x1: 179, floor: 0 },
    ],
    see: { stairs: 7, foyer: 7, kitchen: 9 },
    tile: [64, 100], // sàn gạch bếp: kéo đồ kêu to
    tree: { cx: 166, z: -1.8, top: 8.8, star: { x0: 165.3, x1: 167.1, y: 8.9, cy: 9.15 }, zone: [158.6, 172] },
    gate: { x0: 96.8, x1: 97.2, h: 3.0 },
    start: { x: 15.2, y: U, z: 0.3 },
  };
  // Dải sâu Bông đi được (W/S). Mọi vật cản trong level phủ kín dải này nên không đi vòng/xuyên được;
  // đồ trang trí (chân bàn, cốc, lá cây...) phải nằm ngoài dải ±HD.
  L.zBand = (x) => (x > 160.6 && x < 171.6 ? [-0.1, 0.45] : [-0.45, 0.45]); // cây thông: tán lá ở sau
  const S = (x0, y0, x1, y1, tag) => L.solids.push({ x0, y0, x1, y1, tag: tag || 'furn' });
  const O = (x0, x1, y, tag) => L.oneway.push({ x0, x1, y, tag: tag || '' });

  // ---- vỏ nhà
  S(-2, U - 0.6, 44, U, 'slab');
  S(40, -1, 182, 0, 'slab');
  S(-1, U, 0, U + 9.4, 'wall');
  S(43, 0, 44, U - 0.6, 'wall');
  S(178, 0, 179, 10, 'wall');
  S(39.6, U + 7.2, 40.4, U + 9.4, 'lintel');
  S(-2, U + 9.4, 64, U + 10, 'slab');
  S(60, 10, 182, U, 'slab');
  // cầu thang 16 bậc: mỗi bậc thấp hơn 1/17 chiều cao tầng
  const rise = U / 17;
  L.stairs = [];
  for (let i = 0; i < 16; i++) {
    const top = U - (i + 1) * rise;
    S(44 + i, 0, 45 + i, top, 'stairs');
    L.stairs.push({ x0: 44 + i, x1: 45 + i, top });
  }

  // ---- phòng ngủ (tầng trên)
  S(2, U + 0.8, 14, U + 2.0, 'bed');
  S(1.2, U, 2.2, U + 4.2, 'bed');
  S(13.4, U + 0.8, 14.2, U + 2.6, 'bed');
  S(19, U, 20.4, U + 1.4, 'block');
  L.pushables.push({ id: 'blockB', x: 22.4, y: U, w: 1.4, h: 1.2, kind: 'block', home: 22.4 });
  S(28.4, U, 32.4, U + 2.8, 'chest');
  S(33, U + 0.75, 38, U + 4.5, 'dresser');
  L.hides.push({ x0: 2.6, x1: 13.2, crouch: true, name: 'underBed' });
  L.hides.push({ x0: 33.3, x1: 37.7, crouch: true, name: 'dresser' });

  // ---- bếp
  S(70, 2.65, 79, 2.85, 'table');
  S(79.3, 1.55, 81.1, 1.75, 'chair');
  S(67.9, 1.55, 69.7, 1.75, 'chair');
  S(80.93, 1.75, 81.11, 4.3, 'chairBack');
  S(67.89, 1.75, 68.07, 4.3, 'chairBack');
  L.hides.push({ x0: 70.3, x1: 78.7, crouch: true, name: 'table' });
  L.pushables.push({ id: 'tin', x: 89.4, y: 0, w: 1.6, h: 1.3, kind: 'tin', home: 89.4 });
  L.hides.push({ x0: 91.6, x1: 94.0, crouch: true, front: true, name: 'bin' });
  L.hides.push({ x0: 60.5, x1: 63.4, crouch: true, front: true, name: 'boots' });
  S(L.gate.x0, 0, L.gate.x1, L.gate.h, 'gate');

  // ---- phòng khách
  S(104, 0.7, 116, 1.5, 'sofa');
  S(103.4, 0.7, 104.6, 1.85, 'sofaArm');
  S(115.4, 0.7, 116.6, 1.85, 'sofaArm');
  L.hides.push({ x0: 103.6, x1: 116.4, crouch: true, name: 'sofa' });
  L.buttons.push({ id: 'lights', x: 119.6, y: 0 });
  S(124, 1.42, 132, 1.6, 'coffee');
  L.hides.push({ x0: 124.4, x1: 131.7, crouch: true, name: 'coffee' });
  L.fireplace = { x: 137, w: 6 };
  L.hides.push({ x0: 140.4, x1: 143.6, crouch: true, front: true, name: 'gifts' });
  L.hides.push({ x0: 146.2, x1: 149.2, crouch: true, front: true, name: 'ottoman' });
  L.pushables.push({ id: 'gift', x: 152.8, y: 0, w: 1.6, h: 1.5, kind: 'gift', home: 152.8 });
  S(163, 0, 169, 0.9, 'stand');
  // cành so le trái/phải: hai cành liền nhau không chồng lên nhau theo chiều ngang
  // (nếu chồng, đầu Bông đứng ở cành dưới sẽ xuyên qua cành trên)
  L.branches = [
    [160.4, 165.0, 3.0], [165.4, 170.4, 4.05], [161.6, 165.0, 5.1],
    [165.4, 169.2, 6.15], [163.0, 165.0, 7.2],
  ];
  L.branches.forEach(([a, b, y], i) => O(a, b, y, 'branch' + i));

  // ---- quả châu (đồ sưu tầm, không bắt buộc)
  L.orbs = [
    { x: 6.0, y: U + 0.1, color: 0xd8304a },
    { x: 35.6, y: U + 4.5, color: 0x3a9ad8 },
    { x: 74.5, y: 2.85, color: 0xe8b020 },
    { x: 110, y: 1.5, color: 0x2fb06a }, // trên đệm sofa
    { x: 128, y: 1.6, color: 0xb44ad8 },
  ];

  // ---- điểm lưu (đi ngang qua là lưu)
  L.cps = [
    { x: 15.2, y: U, z: 0.3 },
    { x: 41.6, y: U, z: 0 },
    { x: 62, y: 0, z: 1.2 },
    { x: 101.8, y: 0, z: 0 },
    { x: 155.4, y: 0, z: 0 },
  ];

  // ---- gợi ý phím: hiện cạnh Bông tới khi người chơi làm được
  L.hints = [
    { id: 'move', x: 15.2, floor: U, r: 3.5, keys: ['W', 'A', 'S', 'D'] },
    { id: 'jump', x: 18.4, floor: U, r: 1.6, keys: ['Space'] },
    { id: 'push', x: 21.6, floor: U, r: 1.3, keys: ['E'], hold: true },
    { id: 'crouch', x: 32.7, floor: U, r: 1.5, keys: ['C'], hold: true },
    { id: 'hide', x: 69.7, floor: 0, r: 1.8, keys: ['C'], hold: true },
    { id: 'button', x: 119.6, floor: 0, r: 1.3, keys: ['E'] },
  ];

  window.LEVEL = L;
})();
