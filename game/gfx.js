// Hình 3D: dựng căn nhà, búp bê Bông, Kẹp Hạt Dẻ, ánh sáng, camera nhìn ngang.
(function () {
  const L = window.LEVEL, C = window.CFG;
  const G = {};
  let R, scene, cam;
  const tex = {};

  // ---------- tiện ích
  function canvasTex(w, h, draw, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  }
  function noiseFill(g, w, h, a, n) {
    for (let i = 0; i < (n || w * h / 30); i++) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
  }
  const matCache = {};
  function M(color, o) {
    o = o || {};
    const key = color + JSON.stringify(o);
    if (!o.unique && matCache[key]) return matCache[key];
    const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, metalness: 0 }, o));
    delete m.unique;
    if (!o.unique) matCache[key] = m;
    return m;
  }
  function box(w, h, d, mat, x, y, z, parent, o) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = !(o && o.noShadow); m.receiveShadow = true;
    (parent || scene).add(m); return m;
  }
  function cyl(rt, rb, h, mat, x, y, z, parent, seg) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 20), mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    (parent || scene).add(m); return m;
  }
  function sph(r, mat, x, y, z, parent, seg) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg || 18, (seg || 18) * 0.75 | 0), mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    (parent || scene).add(m); return m;
  }
  function plane(w, h, mat, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.receiveShadow = true;
    (parent || scene).add(m); return m;
  }
  function capsule(r, len, mat, parent) {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat);
    m.castShadow = true; (parent || scene).add(m); return m;
  }
  function pivot(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

  const BACK = -4.4, FRONT = 3.0, DEPTH = FRONT - BACK, ZC = (BACK + FRONT) / 2;

  // ---------- kết cấu vẽ bằng canvas
  function makeTextures() {
    tex.wood = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#5a3a26'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        const y = i * 64; const tone = 70 + Math.random() * 30;
        g.fillStyle = `rgb(${tone + 20},${tone - 8},${tone - 30})`; g.fillRect(0, y, w, 62);
        for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(30,15,5,${0.08 + Math.random() * 0.12})`; g.beginPath(); const yy = y + Math.random() * 62; g.moveTo(0, yy); g.bezierCurveTo(w * 0.3, yy + 3, w * 0.6, yy - 3, w, yy + 1); g.stroke(); }
        g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, y + 62, w, 2);
        const cut = Math.random() * w; g.fillRect(cut, y, 2, 62);
      }
      noiseFill(g, w, h, 0.06);
    }, [6, 2]);
    tex.wallBed = canvasTex(256, 512, (g, w, h) => {
      g.fillStyle = '#4a5d7a'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 64) { g.fillStyle = '#3e5070'; g.fillRect(x, 0, 30, h); }
      g.fillStyle = 'rgba(230,220,180,0.25)';
      for (let y = 30; y < h; y += 80) for (let x = 47; x < w; x += 64) { drawStar(g, x, y + ((x / 64) % 2) * 40, 7); }
      noiseFill(g, w, h, 0.05);
      g.fillStyle = '#2a2420'; g.fillRect(0, h - 40, w, 40);
    }, [14, 1]);
    tex.wallHall = canvasTex(256, 512, (g, w, h) => {
      g.fillStyle = '#5b4a3c'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x, 0, 2, h); }
      g.fillStyle = '#3a2c22'; g.fillRect(0, h * 0.62, w, h * 0.38);
      g.fillStyle = '#2a1e16'; g.fillRect(0, h * 0.62, w, 8);
      noiseFill(g, w, h, 0.06);
    }, [10, 1]);
    tex.wallKitchen = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#6c7360'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = 2;
      for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 * 16; x <= w; x += 32) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); }
      noiseFill(g, w, h, 0.07);
    }, [18, 5]);
    tex.wallLiving = canvasTex(256, 512, (g, w, h) => {
      g.fillStyle = '#5e2a2a'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(220,170,90,0.18)'; g.lineWidth = 3;
      for (let x = 0; x < w + 64; x += 64) for (let y = 0; y < h; y += 96) {
        g.beginPath(); g.ellipse(x, y, 22, 40, 0, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.ellipse(x + 32, y + 48, 8, 14, 0, 0, Math.PI * 2); g.stroke();
      }
      g.fillStyle = '#2e1a14'; g.fillRect(0, h * 0.7, w, h * 0.3);
      g.fillStyle = 'rgba(0,0,0,0.3)'; for (let x = 0; x < w; x += 42) g.fillRect(x, h * 0.7, 3, h * 0.3);
      g.fillStyle = '#1c100c'; g.fillRect(0, h * 0.7, w, 8);
      noiseFill(g, w, h, 0.05);
    }, [26, 1]);
    tex.tile = canvasTex(256, 256, (g, w, h) => {
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        g.fillStyle = (x + y) % 2 ? '#d8d2c0' : '#2a2a30'; g.fillRect(x * 64, y * 64, 64, 64);
      }
      g.strokeStyle = 'rgba(0,0,0,0.35)'; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); }
      noiseFill(g, w, h, 0.08);
    }, [18, 3.7]);
    tex.rug = canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = '#6a1e22'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c89a50'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28);
      g.lineWidth = 3; g.strokeRect(30, 30, w - 60, h - 60);
      g.fillStyle = 'rgba(200,154,80,0.5)';
      for (let x = 60; x < w - 40; x += 50) { g.beginPath(); g.moveTo(x, h / 2 - 30); g.lineTo(x + 20, h / 2); g.lineTo(x, h / 2 + 30); g.lineTo(x - 20, h / 2); g.fill(); }
      noiseFill(g, w, h, 0.1);
    });
    tex.blanket = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#2f5a8a'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.12)'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 12, h);
      g.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 12);
      g.fillStyle = 'rgba(255,230,140,0.55)'; for (let i = 0; i < 18; i++) drawStar(g, Math.random() * w, Math.random() * h, 6);
    }, [3, 1]);
    tex.sky = canvasTex(256, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0a1430'); gr.addColorStop(1, '#2a3a66');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 70; i++) g.fillRect(Math.random() * w, Math.random() * h * 0.6, 1.5, 1.5);
      g.fillStyle = '#dfe8ff'; g.beginPath(); g.arc(w * 0.68, h * 0.24, 34, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(200,215,255,0.15)'; g.beginPath(); g.arc(w * 0.68, h * 0.24, 70, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e8eef8'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.82); g.quadraticCurveTo(w * 0.3, h * 0.76, w * 0.55, h * 0.84); g.quadraticCurveTo(w * 0.8, h * 0.8, w, h * 0.78); g.lineTo(w, h); g.fill();
      g.fillStyle = '#121a30'; for (let i = 0; i < 4; i++) { const x = 20 + i * 70; g.beginPath(); g.moveTo(x, h * 0.83); g.lineTo(x + 18, h * 0.6 - i * 6); g.lineTo(x + 36, h * 0.83); g.fill(); }
    });
    tex.letters = {};
    ['N', 'B', 'O', 'E', 'L'].forEach((ch, i) => {
      const cols = ['#c83a3a', '#3a7ac8', '#e0a830', '#3aa860', '#a050c8'];
      tex.letters[ch] = canvasTex(128, 128, (g, w, h) => {
        g.fillStyle = '#e8d8b0'; g.fillRect(0, 0, w, h);
        g.strokeStyle = cols[i]; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
        g.fillStyle = cols[i]; g.font = 'bold 80px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, w / 2, h / 2 + 4);
        noiseFill(g, w, h, 0.08);
      });
    });
    tex.tin = canvasTex(512, 128, (g, w, h) => {
      g.fillStyle = '#1e3f8a'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#d8b050'; g.fillRect(0, 8, w, 6); g.fillRect(0, h - 14, w, 6);
      g.strokeStyle = 'rgba(240,240,255,0.7)'; g.lineWidth = 2;
      for (let x = 30; x < w; x += 80) { g.beginPath(); g.arc(x, h / 2, 22, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(x, h / 2, 12, 0, Math.PI * 2); g.stroke(); }
    });
    tex.gift = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#a41c26'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.18)'; for (let y = 0; y < h; y += 40) for (let x = (y / 40 % 2) * 20; x < w; x += 40) drawStar(g, x, y + 20, 7);
      g.fillStyle = '#e0b448'; g.fillRect(w / 2 - 16, 0, 32, h);
    });
    tex.gift2 = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#1f6a45'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.15)'; for (let x = 0; x < w; x += 24) g.fillRect(x, 0, 8, h);
      g.fillStyle = '#d8d0c0'; g.fillRect(w / 2 - 14, 0, 28, h);
    });
    tex.fabric = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#efe2c8'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(120,90,60,0.12)'; for (let i = 0; i < w; i += 3) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
    });
    tex.dress = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#a5232b'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(20,60,30,0.55)'; for (let i = 0; i < w; i += 32) { g.fillRect(i, 0, 10, h); g.fillRect(0, i, w, 10); }
      g.fillStyle = 'rgba(255,240,200,0.25)'; for (let i = 14; i < w; i += 32) { g.fillRect(i, 0, 2, h); g.fillRect(0, i, w, 2); }
    }, [2, 1]);
    tex.glow = canvasTex(128, 128, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    tex.beam = canvasTex(64, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    tex.frame = canvasTex(256, 192, (g, w, h) => {
      g.fillStyle = '#3a2a1c'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#6a5a48'; g.fillRect(16, 16, w - 32, h - 32);
      // chân dung gia đình mờ
      g.fillStyle = '#3c3026'; [[80, 90], [128, 80], [176, 92]].forEach(([x, y], i) => { g.beginPath(); g.arc(x, y, 18 - i * 2 + 4, 0, 7); g.fill(); g.fillRect(x - 22, y + 18, 44, 70); });
      noiseFill(g, w, h, 0.15);
    });
  }
  function drawStar(g, x, y, r) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  }

  // ---------- căn nhà
  const dyn = { snow: [], bulbs: [], beams: [], orbs: [], boxes: {}, flick: [] };
  function buildHouse() {
    const U = L.U;
    // nền tối ngoài nhà
    const dark = M(0x06070c);
    box(400, 60, 1, dark, 80, 10, BACK - 1.2, null, { noShadow: true });

    // tường sau
    const wall = (x0, x1, y0, y1, t, rep) => {
      const tt = t.clone(); tt.needsUpdate = true; tt.repeat.set((x1 - x0) / rep, 1);
      const m = plane(x1 - x0, y1 - y0, new THREE.MeshStandardMaterial({ map: tt, roughness: 0.95 }), (x0 + x1) / 2, (y0 + y1) / 2, BACK);
      return m;
    };
    wall(-1, 40, U, U + 9.4, tex.wallBed, 4.5);
    wall(40, 64, 0, U + 9.4, tex.wallHall, 4);
    wall(64, 100, 0, 10, tex.wallKitchen, 2.2);
    wall(100, 179, 0, 10, tex.wallLiving, 4);

    // sàn
    const floorMat = (rx) => { const t = tex.wood.clone(); t.needsUpdate = true; t.repeat.set(rx, 1.2); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }); };
    const fl = (x0, x1, y, mat) => { const m = plane(x1 - x0, DEPTH, mat, (x0 + x1) / 2, y + 0.001, ZC); m.rotation.x = -Math.PI / 2; return m; };
    fl(-1, 44, U, floorMat(9));
    fl(60, 64, 0, floorMat(1));
    { const t = tex.tile.clone(); t.needsUpdate = true; t.repeat.set(18, 3.7); fl(64, 100, 0, new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 })); }
    fl(100, 179, 0, floorMat(16));
    // mặt cắt sàn tầng trên + trần tầng trệt
    const slab = M(0x17120e);
    box(46, 0.6, DEPTH + 0.6, slab, 21, U - 0.3, ZC + 0.3);
    box(118, 0.6, DEPTH + 0.6, slab, 121, 10.3, ZC + 0.3);
    box(66, 0.6, DEPTH + 0.6, slab, 31, U + 9.7, ZC + 0.3);
    box(4, 10.6, DEPTH + 0.6, M(0x120e0b), 42, 5.0, ZC + 0.3); // khối dưới hành lang
    // tường bên
    box(1, 9.4, DEPTH + 0.6, M(0x1a1612), -0.5, U + 4.7, ZC + 0.3);
    box(1, 10, DEPTH + 0.6, M(0x1a1612), 178.5, 5, ZC + 0.3);
    // khung cửa (chỉ cột mặt trước + sau)
    const door = (x, y0, h) => {
      const fm = M(0x2b1d14);
      box(0.5, h, 0.5, fm, x, y0 + h / 2, BACK + 0.25);
      box(0.6, h + 0.4, 0.9, M(0x0d0a08), x, y0 + h / 2, FRONT + 1.2, null, { noShadow: true });
    };
    door(40, U, 9.4); door(64, 0, 10); door(100, 0, 10);
    // len chân tường
    [[-1, 40, U], [40, 64, 0], [64, 100, 0], [100, 179, 0]].forEach(([a, b, y]) => box(b - a, 0.35, 0.12, M(0x2a1c14), (a + b) / 2, y + 0.175, BACK + 0.06));

    buildWindows();
    buildBedroom();
    buildStairs();
    buildKitchen();
    buildLiving();
    buildForeground();
  }

  function windowAt(x, y, w, h, noLight) {
    const fr = M(0x2a2018);
    const sky = plane(w, h, new THREE.MeshBasicMaterial({ map: tex.sky, toneMapped: true, color: 0x9fb0d8 }), x, y, BACK + 0.02);
    box(w + 0.4, 0.3, 0.3, fr, x, y - h / 2, BACK + 0.15);
    box(w + 0.4, 0.3, 0.3, fr, x, y + h / 2, BACK + 0.15);
    box(0.3, h, 0.3, fr, x - w / 2, y, BACK + 0.15);
    box(0.3, h, 0.3, fr, x + w / 2, y, BACK + 0.15);
    box(0.14, h, 0.14, fr, x, y, BACK + 0.12);
    box(w, 0.14, 0.14, fr, x, y + h * 0.1, BACK + 0.12);
    box(w + 0.8, 0.2, 0.6, fr, x, y - h / 2 - 0.12, BACK + 0.3);
    // rèm
    const cur = M(0x3a2030, { side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const c = plane(w * 0.28, h + 1.2, cur, x + s * (w / 2 + w * 0.1), y + 0.2, BACK + 0.4);
      c.castShadow = true;
    }
    // tuyết rơi ngoài cửa
    const N = 60, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = x + (Math.random() - 0.5) * w; pos[i * 3 + 1] = y + (Math.random() - 0.5) * h; pos[i * 3 + 2] = BACK + 0.05; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, transparent: true, opacity: 0.85 }));
    scene.add(pts); dyn.snow.push({ pts, x, y, w, h });
    // ánh trăng rọi qua cửa sổ xuống sàn
    if (noLight) return;
    const sp = new THREE.SpotLight(0x9ab0f0, 40, 18, 0.5, 0.6, 1.1);
    sp.position.set(x - 1, y + 1, BACK + 0.6); sp.target.position.set(x + 2.5, y - h / 2 - 5, 1.5);
    scene.add(sp); scene.add(sp.target);
  }
  function buildWindows() {
    windowAt(8, L.U + 5.6, 4, 4.4);
    windowAt(52, 13.5, 3.4, 5.4);
    windowAt(83, 5.6, 5, 3.6, true);
    windowAt(122, 5.6, 4, 5);
    windowAt(156, 5.6, 4, 5, true);
  }

  function buildBedroom() {
    // LÀN ĐI của Bông là z∈[-0.05, 0.62]. Mọi khối hình chạm làn này phải khớp đúng khối va chạm trong level.js.
    const U = L.U, Z = -1.7; // giường phủ z -4.4..1.0; chân giường trước đặt ở z 0.85 (ngoài làn)
    const wood = M(0x6a4028), woodD = M(0x3e2618);
    // khớp va chạm: thân giường x 2..14, y U+0.8..U+2.0; đầu giường 1.2..2.2 cao 4.2; cuối giường 13.4..14.2 từ U+0.8 tới U+2.6
    box(12, 0.3, 5.4, wood, 8, U + 0.95, Z);
    for (const x of [2.4, 13.6]) for (const z of [-4.1, 0.85]) box(0.26, 0.8, 0.26, woodD, x, U + 0.4, z);
    box(1.0, 4.2, 5.4, wood, 1.7, U + 2.1, Z);
    box(0.8, 1.8, 5.4, wood, 13.8, U + 1.7, Z);
    box(11.6, 0.9, 5.2, M(0xe8e0d0), 7.9, U + 1.55, Z);
    const pil = sph(1, M(0xf0ece0), 3.4, U + 2.05, -2.4, null, 16); pil.scale.set(1.0, 0.35, 1.5);
    const bl = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.04, 5.3), new THREE.MeshStandardMaterial({ map: tex.blanket, roughness: 0.95 }));
    bl.position.set(8.9, U + 2.02, Z); bl.castShadow = bl.receiveShadow = true; scene.add(bl);
    // bé đang ngủ (cục chăn nhô lên + tóc)
    // bé nằm phía sau, không chạm làn đi trên giường
    const lump = sph(1, new THREE.MeshStandardMaterial({ map: tex.blanket, roughness: 0.95 }), 7, U + 2.0, -2.5, null, 20); lump.scale.set(3.4, 0.9, 1.4);
    dyn.kid = lump;
    const hair = sph(0.7, M(0x2a1a10), 4.6, U + 2.3, -2.6); hair.scale.set(1, 0.9, 1.1);
    // váy giường che gầm (tối)
    box(11.6, 0.3, 0.05, M(0x22324a), 8, U + 0.95, 1.02);
    // đèn ngủ trên tủ đầu giường (sau)
    box(1.6, 1.8, 1.4, woodD, -0.0 + 0.4, U + 0.9, BACK + 1.0);
    cyl(0.2, 0.35, 0.8, M(0x8a7a60), 0.4, U + 2.2, BACK + 1.0);
    const shade = cyl(0.35, 0.7, 0.9, M(0xffd8a0, { emissive: 0xffa040, emissiveIntensity: 1.4, side: THREE.DoubleSide }), 0.4, U + 2.9, BACK + 1.0);
    shade.castShadow = false;
    // khối chữ N + B
    const blk = (ch, w, h, x, y, z, parent) => {
      const mats = [0, 1, 2, 3, 4, 5].map(() => new THREE.MeshStandardMaterial({ map: tex.letters[ch], roughness: 0.8 }));
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mats);
      m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; (parent || scene).add(m); return m;
    };
    blk('N', 1.4, 1.4, 19.7, U, 0);
    blk('O', 1.0, 1.0, 17.0, U, -2.6).rotation.y = 0.4;
    blk('E', 1.0, 1.0, 24.6, U, -3.0).rotation.y = -0.3;
    blk('L', 0.9, 0.9, 24.9, U + 1.0, -3.0).rotation.y = 0.2;
    // rương đồ chơi
    const chest = new THREE.Group(); chest.position.set(30.4, U, 0); scene.add(chest);
    box(4, 2.5, 3.2, M(0x7a3a28), 0, 1.25, 0, chest);
    box(4.0, 0.35, 3.4, M(0x5a2a1c), 0, 2.62, 0, chest);
    for (const x of [-1.6, 1.6]) box(0.25, 2.6, 3.3, M(0xb08a40, { metalness: 0.5, roughness: 0.5 }), x, 1.3, 0, chest);
    // gấu bông thò ra
    const bear = new THREE.Group(); bear.position.set(1.2, 2.8, -1.1); bear.rotation.z = -0.4; chest.add(bear);
    const fur = M(0x8a5a30);
    sph(0.45, fur, 0, 0.3, 0, bear); sph(0.35, fur, 0, 1.0, 0, bear); sph(0.13, fur, -0.25, 1.3, 0, bear); sph(0.13, fur, 0.25, 1.3, 0, bear);
    sph(0.05, M(0x0a0a0a), -0.12, 1.05, 0.3, bear); sph(0.05, M(0x0a0a0a), 0.12, 1.05, 0.3, bear);
    // tủ ngăn kéo (gầm thấp 0.75)
    const dr = new THREE.Group(); dr.position.set(35.5, U, -1.0); scene.add(dr);
    box(5, 3.75, 4.2, M(0x5a3a28), 0, 0.75 + 1.875, 0, dr);
    for (let i = 0; i < 3; i++) { box(4.4, 1.0, 0.1, M(0x6a4a34), 0, 1.3 + i * 1.18, 2.12, dr); sph(0.12, M(0xc0a050, { metalness: 0.6, roughness: 0.4 }), 0, 1.3 + i * 1.18, 2.22, dr); }
    for (const x of [-2.35, 2.35]) for (const z of [-1.9, 1.9]) box(0.25, 0.75, 0.25, M(0x2a1a10), x, 0.375, z, dr); // chân trước z=0.9: ngoài làn
    // đồ trên tủ: khung ảnh, hộp nhạc
    const fr = plane(1.6, 1.2, new THREE.MeshStandardMaterial({ map: tex.frame }), 34.2, U + 5.2, -2.6); fr.rotation.y = 0.1;
    const mb = new THREE.Group(); mb.position.set(37.3, U + 4.5, -2.2); scene.add(mb);
    box(1.0, 0.5, 0.7, M(0x8a2a3a), 0, 0.25, 0, mb);
    const bal = new THREE.Group(); bal.position.set(0, 0.5, 0); mb.add(bal); dyn.ballerina = bal;
    cyl(0.02, 0.02, 0.3, M(0xd0c0a0), 0, 0.15, 0, bal); cyl(0.0, 0.18, 0.15, M(0xf0c0d0), 0, 0.32, 0, bal); sph(0.06, M(0xf0d8c0), 0, 0.46, 0, bal);
    // thảm
    const rug = plane(10, 4, new THREE.MeshStandardMaterial({ map: tex.rug, roughness: 1 }), 22, U + 0.02, 0); rug.rotation.x = -Math.PI / 2;
    // tàu hoả đồ chơi (trang trí phía sau)
    const train = new THREE.Group(); train.position.set(14, U, -3.6); scene.add(train);
    for (let i = 0; i < 3; i++) { box(1.0, 0.6, 0.6, M([0xc03030, 0x3060c0, 0x30a050][i]), i * 1.2, 0.45, 0, train); for (const z of [-0.3, 0.3]) for (const dx of [-0.3, 0.3]) { const w = cyl(0.16, 0.16, 0.08, M(0x202020), i * 1.2 + dx, 0.16, z, train, 12); w.rotation.x = Math.PI / 2; } }
    cyl(0.12, 0.12, 0.4, M(0x202020), 0.3, 0.95, 0, train, 10);
    // quả bóng
    sph(0.5, M(0xd04040), 26, U + 0.5, 1.6);
    // ánh trăng trong phòng ngủ: dải gỗ sàn sáng hơn qua cửa
  }

  function buildStairs() {
    const carpet = M(0x6a1e24), step = M(0x4a2e1e);
    for (const s of L.stairs) {
      box(1, s.top, 5.2, step, (s.x0 + s.x1) / 2, s.top / 2, -1.6);
      box(1.0, 0.04, 2.0, carpet, (s.x0 + s.x1) / 2, s.top - 0.02 + 0.001, -0.2);
    }
    // tay vịn phía trước (bóng đen)
    const rail = M(0x1a120c);
    for (const s of L.stairs) if (s.x0 % 2 === 0) box(0.12, 3.0, 0.12, rail, s.x0 + 0.5, s.top + 1.5, 2.0);
    const len = Math.hypot(16, L.U - 0.6);
    const hr = box(len, 0.22, 0.22, rail, 52, (L.U + 0.6) / 2 + 3.0, 2.0); hr.rotation.z = -Math.atan2(L.U - 0.6, 16);
    // hành lang: lan can
    for (let x = 40.8; x < 44; x += 1.1) box(0.1, 3.0, 0.1, rail, x, L.U + 1.5, 2.0);
    box(3.6, 0.2, 0.2, rail, 42, L.U + 3.0, 2.0);
    // tranh treo cầu thang
    const fr = plane(2.2, 1.6, new THREE.MeshStandardMaterial({ map: tex.frame }), 46.5, 12.8, BACK + 0.05);
    // sảnh: giá treo áo + ủng + cửa chính + vòng nguyệt quế
    const door = box(3.0, 7.2, 0.3, M(0x3a2216), 62, 3.6, BACK + 0.15);
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.24, 10, 24), M(0x1e4a2a)); wreath.position.set(62, 5.2, BACK + 0.45); scene.add(wreath);
    sph(0.18, M(0xc02028), 62, 4.5, BACK + 0.6);
    cyl(0.12, 0.12, 6.5, M(0x2a1a10), 60.7, 3.25, BACK + 0.8);
    const coat = sph(1, M(0x3a3a48), 60.7, 4.6, BACK + 0.8); coat.scale.set(0.8, 1.8, 0.5);
    // ủng (chỗ nấp phía trước)
    const boot = (x, z, r) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r; scene.add(g); box(0.9, 2.4, 0.8, M(0x2a2018), 0, 1.2, 0, g); box(1.5, 0.7, 0.8, M(0x2a2018), 0.3, 0.35, 0, g); box(0.95, 0.3, 0.85, M(0xb0a080), 0, 2.3, 0, g); };
    boot(61.2, 1.5, 0.15); boot(62.6, 1.7, -0.2);
    // cầu thang: thảm chiếu nghỉ
  }

  function buildKitchen() {
    const cab = M(0x4a5a4a), top = M(0x9a9080), dk = M(0x232820);
    // tủ bếp dài phía sau
    // tủ bếp nông (z tới -3.1) để lính Kẹp Hạt Dẻ đi phía trước tủ mà không xuyên qua
    box(22, 3.4, 1.2, cab, 77, 1.7, BACK + 0.6);
    box(22.4, 0.25, 1.3, top, 77, 3.5, BACK + 0.65);
    for (let x = 67; x < 88; x += 2.2) { box(2.0, 2.8, 0.06, M(0x52624f), x + 1, 1.65, BACK + 1.22); box(0.1, 0.6, 0.1, M(0xc0b090, { metalness: 0.6 }), x + 1.7, 2.4, BACK + 1.28); }
    // tủ treo
    box(14, 2.6, 1.2, cab, 76, 7.6, BACK + 0.6);
    // tủ lạnh
    box(3.4, 8.2, 1.2, M(0xd8d4c8, { roughness: 0.4 }), 92, 4.1, BACK + 0.6);
    box(0.12, 2.2, 0.08, M(0x909090, { metalness: 0.7 }), 90.6, 5.2, BACK + 1.25);
    // bếp lò với đèn nhỏ
    box(3, 0.2, 1.1, M(0x202020), 85, 3.65, BACK + 0.6);
    // đồ trên bàn bếp
    cyl(0.5, 0.55, 1.4, M(0xb06030), 70, 4.3, BACK + 0.6);
    cyl(0.35, 0.35, 0.9, M(0xe0e0d0), 72, 4.05, BACK + 0.6);
    // đồng hồ treo tường
    const clock = new THREE.Group(); clock.position.set(76, 8.2, BACK + 0.05); scene.add(clock);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.9, 32), M(0xe8e0c8)); face.position.z = 1.45; clock.add(face);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.1, 8, 32), M(0x3a2a1c)); rim.position.z = 1.45; clock.add(rim);
    const hand = (len, w) => { const p = new THREE.Group(); p.position.z = 1.5; clock.add(p); const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.03), M(0x111111)); m.position.y = len / 2; p.add(m); return p; };
    dyn.clockH = hand(0.5, 0.07); dyn.clockM = hand(0.75, 0.05); dyn.clockH.rotation.z = -0.05; dyn.clockM.rotation.z = 0.0;
    clock.position.z = BACK - 1.4 + 0.05;
    // bàn ăn
    // bàn: mặt bàn khớp va chạm (x 70..79, y 2.65..2.85); chân bàn ngoài làn đi (z=0), lính đi phía sau bàn
    // bàn nằm giữa làn của lính (z ≤ -1) và mép trước; chân bàn z ±0.78 nằm ngoài làn đi của Bông
    const T = new THREE.Group(); T.position.set(74.5, 0, 0); scene.add(T);
    box(9.0, 0.2, 1.9, M(0x6a4a30), 0, 2.75, 0, T);
    for (const x of [-4.3, 4.3]) for (const z of [-0.78, 0.78]) box(0.22, 2.65, 0.22, M(0x4a3020), x, 1.325, z, T);
    // khăn trải bàn đỏ caro buông xuống mặt trước (che bớt gầm)
    const cloth = new THREE.MeshStandardMaterial({ map: canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#a02028'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < w; i += 32) { g.fillRect(i, 0, 12, h); } for (let j = 0; j < h; j += 32) g.fillRect(0, j, w, 12); }), side: THREE.DoubleSide, roughness: 0.95 });
    const cl = plane(9.2, 0.9, cloth, 0, 2.4, 0.97, T); cl.castShadow = true;
    // đồ trên bàn: bánh quy + ly sữa cho ông già Noel
    // đồ trên bàn đặt phía sau làn đi để Bông đi trên bàn không xuyên qua
    cyl(0.18, 0.18, 0.05, M(0xe8e0d0), -1.5, 2.875, -0.8, T);
    for (let i = 0; i < 3; i++) cyl(0.08, 0.08, 0.05, M(0xb07a40), -1.6 + i * 0.1, 2.93 + i * 0.04, -0.8, T, 12);
    cyl(0.13, 0.11, 0.5, M(0xf0f0f0, { roughness: 0.3 }), -0.6, 3.1, -0.8, T);
    cyl(0.09, 0.09, 0.6, M(0xe8d8b0), 2.4, 3.15, -0.8, T);
    const flame = sph(0.07, new THREE.MeshBasicMaterial({ color: 0xffcc66 }), 2.4, 3.55, -0.8, T); flame.castShadow = false;
    // ghế
    const chair = (x, flip) => { const g = new THREE.Group(); g.position.set(x, 0, 0); scene.add(g); box(1.8, 0.2, 1.8, M(0x5a3a26), 0, 1.65, 0, g); for (const dx of [-0.75, 0.75]) for (const dz of [-0.75, 0.75]) box(0.18, 1.55, 0.18, M(0x4a2e1c), dx, 0.78, dz, g); box(0.18, 2.6, 1.8, M(0x5a3a26), 0.82 * flip, 3.0, 0, g); };
    chair(80.2, 1); chair(68.8, -1);
    // thùng rác (chỗ nấp mặt trước)
    cyl(1.0, 0.9, 2.8, M(0x8a8a80, { metalness: 0.4, roughness: 0.5 }), 92.8, 1.4, 1.9);
    cyl(1.05, 1.05, 0.2, M(0x707068, { metalness: 0.4 }), 92.8, 2.85, 1.9);
    // cổng chắn trẻ em
    const gm = M(0xe8e0d0);
    for (let z = BACK + 0.3; z < FRONT - 0.2; z += 0.36) box(0.1, 3.0, 0.1, gm, 97, 1.5, z);
    box(0.18, 0.18, DEPTH - 0.4, gm, 97, 2.95, ZC);
    box(0.18, 0.18, DEPTH - 0.4, gm, 97, 0.15, ZC);
  }

  function buildLiving() {
    // sofa
    // sofa khớp va chạm: thân x 104..116 y 0.7..1.5, tay x 103.4..104.6 / 115.4..116.6 cao 1.85; gầm 0..0.7 để nấp
    const sofa = new THREE.Group(); sofa.position.set(110, 0, 0); scene.add(sofa);
    const fab = M(0x3a4a6a), fabD = M(0x2a3550);
    box(12, 0.4, 1.75, fab, 0, 0.9, 0.025, sofa);
    box(12, 2.0, 0.32, fab, 0, 1.7, -0.84, sofa); // lưng sofa sau dải Bông đi (z ≥ -0.65), trước làn lính
    box(10.8, 0.25, 0.32, fabD, 0, 2.75, -0.84, sofa);
    for (const x of [-6.0, 6.0]) box(1.2, 1.15, 1.75, fabD, x, 1.275, 0.025, sofa);
    for (const x of [-5.6, 5.6]) for (const z of [-0.76, 0.76]) box(0.16, 0.7, 0.16, M(0x1a120c), x, 0.35, z, sofa); // chân ngoài dải đi
    for (let i = 0; i < 3; i++) box(3.4, 0.4, 1.4, fabD, -3.6 + i * 3.6, 1.3, -0.02, sofa);
    const pl = box(1.4, 1.2, 0.1, M(0xb03030), -4, 2.1, -0.73, sofa); pl.rotation.z = 0.2;
    const blk = box(3, 0.6, 0.1, M(0x8a7050), 3, 2.4, -0.73, sofa); blk.rotation.z = -0.1;
    // công tắc dây đèn (đế bấm chân)
    const sw = new THREE.Group(); sw.position.set(119.6, 0, 0.2); sw.userData.noclip = true; scene.add(sw); // nút giẫm: Bông đứng lên được
    box(0.9, 0.25, 0.7, M(0x222428), 0, 0.125, 0, sw);
    const btn = cyl(0.22, 0.24, 0.14, M(0xd02020, { emissive: 0xff2020, emissiveIntensity: 0.8 }), 0, 0.3, 0, sw);
    dyn.button = btn;
    // dây điện chạy tới cây
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(119.6, 0.06, 0.2), new THREE.Vector3(130, 0.05, -2.2), new THREE.Vector3(150, 0.05, -3.4), new THREE.Vector3(164, 0.05, -1.6), new THREE.Vector3(165, 0.9, -0.6)]);
    const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.04, 6), M(0x1e3a22)); scene.add(cord);
    // bàn nước
    const ct = new THREE.Group(); ct.position.set(128, 0, 0); scene.add(ct);
    box(8, 0.18, 2.0, M(0x4a2e1c), 0, 1.51, 0, ct);
    for (const x of [-3.7, 3.7]) for (const z of [-0.85, 0.85]) box(0.2, 1.42, 0.2, M(0x2e1c10), x, 0.71, z, ct); // chân ngoài dải đi
    // tách cacao + sách (mép sau bàn, không chắn đường)
    cyl(0.14, 0.12, 0.35, M(0xe8e0d0), -2.4, 1.775, -0.84, ct, 14);
    box(1.4, 0.2, 0.28, M(0x5a2020), 1.5, 1.7, -0.84, ct);
    // thảm phòng khách
    const rug = plane(22, 6, new THREE.MeshStandardMaterial({ map: tex.rug, roughness: 1 }), 130, 0.02, -0.4); rug.rotation.x = -Math.PI / 2;
    // lò sưởi
    const fp = new THREE.Group(); fp.position.set(L.fireplace.x, 0, BACK + 0.45); scene.add(fp); // nông: lính đi trước lò sưởi
    const brick = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#3a2a24'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 24) for (let x = ((y / 24) % 2) * 24; x < w; x += 48) { g.fillStyle = `rgb(${110 + Math.random() * 40},${50 + Math.random() * 20},${40})`; g.fillRect(x + 2, y + 2, 44, 20); } }, [2, 2]), roughness: 0.95 });
    box(6.4, 5.4, 1.2, brick, 0, 2.7, 0, fp);
    box(7.2, 0.4, 1.3, M(0x2e1e16), 0, 5.6, 0.05, fp);
    box(3.4, 2.8, 0.1, M(0x080404), 0, 1.6, 0.56, fp);
    // than hồng
    for (let i = 0; i < 6; i++) { const e = sph(0.2, M(0x200800, { emissive: 0xff3a08, emissiveIntensity: 1.6 }), -1 + i * 0.4, 0.4, 0.45, fp, 8); e.scale.y = 0.5; dyn.flick.push(e); }
    // tất treo
    const stock = (x, col) => { const g = new THREE.Group(); g.position.set(x, 5.0, 0.75); fp.add(g); box(0.6, 1.4, 0.25, M(col), 0, -0.7, 0, g); box(0.9, 0.45, 0.25, M(col), 0.2, -1.4, 0, g); box(0.7, 0.3, 0.3, M(0xf0f0e8), 0, 0, 0, g); };
    stock(-2, 0xb02028); stock(0, 0x2a7040); stock(2, 0xb02028);
    // đồng hồ quả lắc trên lò sưởi + nến
    cyl(0.12, 0.12, 0.8, M(0xf0e8d0), -2.8, 6.2, 0.2, fp); cyl(0.12, 0.12, 0.8, M(0xf0e8d0), 2.8, 6.2, 0.2, fp);
    // gối/hộp quà chồng (chỗ nấp trước)
    const giftPile = new THREE.Group(); giftPile.position.set(142, 0, 1.75); scene.add(giftPile);
    const gbox = (w, h, d, t, x, y, r) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })); m.position.set(x, y + h / 2, 0); m.rotation.y = r; m.castShadow = m.receiveShadow = true; giftPile.add(m); return m; };
    gbox(2.4, 1.6, 1.6, tex.gift2, -0.4, 0, 0.1); gbox(1.6, 1.2, 1.3, tex.gift, 0.9, 0, -0.2); gbox(1.4, 1.0, 1.2, tex.gift, -0.3, 1.6, 0.3);
    // ghế đôn
    const ot = new THREE.Group(); ot.position.set(147.7, 0, 2.3); scene.add(ot); // trước làn đi: chỗ nấp phía trước
    cyl(1.5, 1.5, 1.6, M(0x7a4a2a), 0, 0.95, 0, ot, 24); cyl(1.55, 1.55, 0.25, M(0x5a3420), 0, 1.8, 0, ot, 24);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6; cyl(0.12, 0.1, 0.2, M(0x2a1a10), Math.cos(a) * 1.2, 0.1, Math.sin(a) * 1.2, ot, 8); }
    // cây thông
    buildTree();
  }

  function buildTree() {
    const T = L.tree, cx = T.cx, z = T.z;
    const grp = new THREE.Group(); grp.position.set(cx, 0, z); scene.add(grp); dyn.tree = grp;
    // chậu/chân
    // bục gỗ vuông khớp va chạm 'stand' (x 163..169, cao 0.9), phủ qua làn đi
    box(6, 0.9, 4.6, M(0x7a2020), 0, 0.45, 0.4, grp);
    box(6.1, 0.08, 4.7, M(0xc8a040, { metalness: 0.5, roughness: 0.5 }), 0, 0.86, 0.4, grp);
    cyl(0.4, 0.5, 8.6, M(0x3a2414), 0, 4.8, 0, grp, 10);
    // tầng lá (nón)
    const needle = new THREE.MeshStandardMaterial({ color: 0x1f4a2c, roughness: 0.95, flatShading: true });
    const tiers = [[5.2, 3.2, 1.4], [4.6, 3.0, 2.6], [4.0, 2.8, 3.8], [3.3, 2.6, 5.0], [2.6, 2.4, 6.2], [1.8, 2.2, 7.3], [1.0, 1.8, 8.3]];
    for (const [r, h, y] of tiers) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(r * 0.62, h, 9, 1), needle);
      c.position.y = y + h / 2 - 0.3; c.castShadow = true; c.receiveShadow = true; c.scale.z = 0.42; grp.add(c); // tán lá nằm sau làn đi (z ≤ -0.45)
    }
    // cành đứng được: cành gỗ thò ra phía trước có lá
    const bm = M(0x4a2e18), lm = new THREE.MeshStandardMaterial({ color: 0x2a6a3a, roughness: 0.9, flatShading: true });
    dyn.branchMeshes = [];
    L.branches.forEach(([a, b, y]) => {
      const g = new THREE.Group(); g.userData.oneway = true; grp.add(g); // cành = sàn một chiều: nhảy xuyên từ dưới lên là đúng luật
      const w = b - a, mx = (a + b) / 2 - cx;
      // cành thò ra khỏi tán tới làn đi (z -1.2..0.8 tuyệt đối); mặt trên đúng y va chạm
      const log = box(w, 0.22, 1.7, bm, mx, y - 0.11, 1.75, g);
      for (let i = 0; i < Math.ceil(w / 0.6); i++) {
        const t = a + 0.3 + i * 0.6 - cx;
        const n = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.6, 6), lm);
        n.position.set(t, y - 0.45, 1.7); n.rotation.z = Math.PI; n.castShadow = true; g.add(n);
        const n2 = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.55, 6), lm);
        n2.position.set(t + 0.2, y + 0.1, 1.1 + Math.random() * 0.15); n2.castShadow = true; g.add(n2); // lá phía sau làn
      }
      dyn.branchMeshes.push(g);
    });
    // bóng đèn dây
    const cols = [0xff4040, 0x40ff70, 0xffcc40, 0x50a0ff];
    for (let i = 0; i < 70; i++) {
      const t = i / 70, y = 1.6 + t * 7.0, r = (5.2 - t * 4.4) * 0.62 * 0.95, a = t * Math.PI * 9;
      const col = cols[i % 4];
      const m = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.2 });
      const b = sph(0.09, m, Math.cos(a) * r, y, Math.sin(a) * r * 0.5, grp, 8); b.castShadow = false;
      if (Math.sin(a) > -0.2) dyn.bulbs.push(b);
      else b.visible = Math.random() < 0.3;
      b.userData.mat = m;
    }
    // quả châu treo
    for (let i = 0; i < 22; i++) {
      const t = Math.random(), y = 1.8 + t * 6.0, r = (5.0 - t * 4.2) * 0.6, a = Math.random() * Math.PI - 0.1;
      sph(0.22, M([0xc02030, 0xd0a030, 0x2a60b0, 0xe0e0e0][i % 4], { metalness: 0.6, roughness: 0.25 }), Math.cos(a) * r, y, -Math.abs(Math.sin(a)) * r * 0.42 - 0.2, grp, 12); // quả châu nằm phía sau làn đi
    }
    // ngôi sao đỉnh
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, rr = i % 2 ? 0.28 : 0.65; if (i) sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.18, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04 }), M(0xffd060, { emissive: 0xffb020, emissiveIntensity: 0.4, metalness: 0.4, roughness: 0.3 }));
    star.position.set(0, T.star.cy + 0.25, 1.9); star.userData.noclip = true; grp.add(star); dyn.star = star; // ngôi sao ở làn đi để Bông chạm được
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: 0xffd070, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.set(3, 3, 1); halo.position.copy(star.position); grp.add(halo); dyn.starHalo = halo;
  }

  function buildForeground() {
    // bóng đen tiền cảnh (cách camera gần) tạo chiều sâu
    const sil = M(0x050405);
    const leg = (x, y, h) => box(0.5, h, 0.5, sil, x, y + h / 2, 4.6, null, { noShadow: true });
    // phòng ngủ: chân ghế + rèm
    // phòng ngủ: chân ghế con xa camera bên trái
    leg(-0.2, L.U, 2.4); box(1.6, 0.3, 1.2, sil, 0.4, L.U + 2.4, 4.6, null, { noShadow: true });
    // bếp: chân bàn đảo
    leg(84, 0, 4.5); box(0.35, 1.4, 0.35, sil, 84, 6, 4.6, null, { noShadow: true });
    // phòng khách: chậu cây cao
    const pot = cyl(1.0, 0.8, 1.6, sil, 134.5, 0.8, 5.0); pot.castShadow = false;
    for (let i = 0; i < 7; i++) { const lf = new THREE.Mesh(new THREE.ConeGeometry(0.35, 3.2, 4), sil); lf.position.set(134.5 + (i - 3) * 0.3, 2.8, 5.0); lf.rotation.z = (i - 3) * 0.25; scene.add(lf); }
    leg(172, 0, 5.0); box(3, 0.4, 1.4, sil, 172.8, 5.2, 4.6, null, { noShadow: true });
  }

  // ---------- búp bê Bông
  function buildDoll() {
    const root = new THREE.Group(); scene.add(root);
    const body = new THREE.Group(); root.add(body); // xoay theo hướng
    const fab = new THREE.MeshStandardMaterial({ map: tex.fabric, color: 0xffffff, roughness: 1 });
    const dress = new THREE.MeshStandardMaterial({ map: tex.dress, roughness: 1 });
    const hips = pivot(body, 0, 0.42, 0);
    const torso = pivot(hips, 0, 0, 0);
    const skirt = cyl(0.13, 0.25, 0.4, dress, 0, 0.12, 0, torso, 14);
    cyl(0.11, 0.13, 0.18, dress, 0, 0.38, 0, torso, 12);
    const col = cyl(0.16, 0.12, 0.06, M(0xf0ece0), 0, 0.47, 0, torso, 14);
    const scarf = cyl(0.13, 0.13, 0.07, M(0x2a7a44), 0, 0.5, 0, torso, 12);
    const scarfTail = box(0.07, 0.2, 0.03, M(0x2a7a44), 0.06, 0.4, 0.12, torso); scarfTail.rotation.z = 0.2;
    // đầu
    const neck = pivot(torso, 0, 0.52, 0);
    const head = sph(0.2, fab, 0, 0.17, 0, neck, 20);
    head.scale.set(1, 0.95, 0.92);
    // mắt cúc áo
    const btnM = M(0x111014, { roughness: 0.4 });
    const eyes = [];
    for (const s of [-1, 1]) {
      const e = cyl(0.045, 0.045, 0.025, btnM, s * 0.075, 0.2, 0.175, neck, 12); e.rotation.x = Math.PI / 2;
      const st = box(0.05, 0.008, 0.008, M(0xd8c8a0), s * 0.075, 0.2, 0.19, neck); st.rotation.z = 0.7 * s;
      eyes.push(e);
    }
    // miệng khâu
    for (let i = 0; i < 4; i++) { const m = box(0.012, 0.03, 0.01, M(0x7a2a2a), -0.045 + i * 0.03, 0.1, 0.18, neck); }
    // má hồng
    for (const s of [-1, 1]) { const c = sph(0.03, M(0xe08a8a), s * 0.13, 0.13, 0.15, neck, 8); c.scale.z = 0.3; }
    // tóc len đỏ: mái + hai bím
    const hairM = M(0xb83a1c, { roughness: 1 });
    const cap = sph(0.21, hairM, 0, 0.22, -0.02, neck, 16); cap.scale.set(1.02, 0.8, 0.98);
    const fringe = box(0.3, 0.06, 0.06, hairM, 0, 0.3, 0.15, neck);
    const braids = [];
    for (const s of [-1, 1]) {
      const p = pivot(neck, s * 0.2, 0.17, -0.02);
      const b1 = capsule(0.04, 0.2, hairM, p); b1.position.y = -0.12;
      const bow = sph(0.05, M(0x2a7a44), 0, -0.24, 0, p, 8); bow.scale.set(1.6, 0.8, 0.8);
      braids.push(p);
    }
    // tay
    const arms = [];
    for (const s of [-1, 1]) {
      const sh = pivot(torso, s * 0.15, 0.44, 0);
      const a = capsule(0.04, 0.2, fab, sh); a.position.y = -0.13;
      const cuff = cyl(0.05, 0.05, 0.05, dress, 0, -0.04, 0, sh, 10);
      arms.push(sh);
    }
    // chân
    const legs = [];
    for (const s of [-1, 1]) {
      const hp = pivot(hips, s * 0.07, 0.0, 0);
      const l = capsule(0.045, 0.28, fab, hp); l.position.y = -0.2;
      const sock = cyl(0.05, 0.05, 0.1, M(0xe8e8e8), 0, -0.3, 0, hp, 10);
      const shoe = box(0.1, 0.06, 0.15, M(0x1a1416), 0, -0.39, 0.03, hp);
      legs.push(hp);
    }
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    // đèn rọi nhẹ quanh búp bê để luôn thấy nhân vật
    const fill = new THREE.PointLight(0xa8b8ff, 1.6, 3.2, 1.2); fill.position.set(0.4, 1.2, 1.6); root.add(fill);
    // mô hình cao 1.31 → thu về đúng chiều cao va chạm (CFG.PH = 1.1) để đầu không xuyên trần/gầm
    body.scale.setScalar(C.PH / 1.31);
    // cp: dáng bò (đo bằng tools/clip-check.cjs cho vừa hộp va chạm khi cúi)
    return { root, body, hips, torso, neck, arms, legs, braids, fill, rot: Math.PI / 2, crouch: 0, yVis: null, land: 0, cp: { hipY: 0.24, hipZ: -0.25, lean: 1.55, neck: -0.9, leg: 1.3 } };
  }

  // ---------- Kẹp Hạt Dẻ
  function buildNC() {
    const root = new THREE.Group(); scene.add(root);
    const body = new THREE.Group(); root.add(body);
    const red = M(0xa01820, { roughness: 0.6 }), white = M(0xece4d0, { roughness: 0.7 }), black = M(0x101014, { roughness: 0.5 }), gold = M(0xd0a040, { metalness: 0.6, roughness: 0.35 }), skin = M(0xe8c8a8, { roughness: 0.45 });
    const hips = pivot(body, 0, 2.6, 0);
    const legs = [];
    for (const s of [-1, 1]) {
      const p = pivot(hips, s * 0.32, 0, 0);
      cyl(0.27, 0.25, 1.3, white, 0, -0.65, 0, p, 14);
      cyl(0.3, 0.3, 1.35, black, 0, -1.9, 0, p, 14);
      box(0.6, 0.25, 0.9, black, 0, -2.5, 0.16, p);
      legs.push(p);
    }
    const torso = pivot(hips, 0, 0, 0);
    box(1.35, 1.6, 0.95, red, 0, 0.8, 0, torso);
    box(1.45, 0.25, 1.02, white, 0, 0.15, 0, torso);
    box(0.32, 0.3, 0.05, gold, 0, 0.15, 0.52, torso);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) sph(0.06, gold, s * 0.28, 0.55 + i * 0.28, 0.49, torso, 8);
    for (let i = 0; i < 4; i++) box(0.5, 0.05, 0.03, gold, 0, 0.55 + i * 0.28, 0.48, torso);
    // vạt áo
    box(1.4, 0.5, 1.0, red, 0, -0.2, 0, torso);
    // vai
    for (const s of [-1, 1]) { const e = cyl(0.3, 0.3, 0.12, gold, s * 0.74, 1.62, 0, torso, 14); for (let i = 0; i < 6; i++) box(0.04, 0.22, 0.04, gold, s * 0.74 + (i - 2.5) * 0.09, 1.48, 0.28, torso); }
    // tay
    const arms = [];
    for (const s of [-1, 1]) {
      const p = pivot(torso, s * 0.85, 1.5, 0);
      cyl(0.22, 0.2, 1.4, red, 0, -0.7, 0, p, 12);
      box(0.5, 0.12, 0.5, gold, 0, -1.25, 0, p);
      const hand = sph(0.24, white, 0, -1.55, 0, p, 12); hand.scale.set(1, 1.2, 1);
      arms.push(p);
    }
    // đầu
    const head = pivot(torso, 0, 1.65, 0);
    cyl(0.5, 0.5, 0.95, skin, 0, 0.75, 0, head, 20);
    // tóc trắng 2 bên
    for (const s of [-1, 1]) { const h = box(0.18, 0.9, 0.7, white, s * 0.5, 0.75, -0.1, head); }
    // mắt sơn
    const eyeM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe8a0, emissiveIntensity: 0, roughness: 0.3 });
    const pupM = new THREE.MeshStandardMaterial({ color: 0x0a0a20, emissive: 0xff2010, emissiveIntensity: 0, roughness: 0.3 });
    const pupils = [];
    for (const s of [-1, 1]) {
      const e = sph(0.12, eyeM, s * 0.2, 0.95, 0.44, head, 12); e.scale.z = 0.5;
      const p = sph(0.065, pupM, s * 0.2, 0.95, 0.5, head, 10); p.scale.z = 0.5; pupils.push(p);
      const br = box(0.26, 0.06, 0.06, black, s * 0.2, 1.12, 0.47, head); br.rotation.z = -0.35 * s;
    }
    // má + mũi
    for (const s of [-1, 1]) { const c = sph(0.09, M(0xd86060), s * 0.3, 0.72, 0.43, head, 10); c.scale.z = 0.3; }
    const nose = sph(0.1, skin, 0, 0.8, 0.52, head, 10);
    // ria
    for (const s of [-1, 1]) { const m = box(0.3, 0.09, 0.1, black, s * 0.16, 0.62, 0.5, head); m.rotation.z = 0.25 * s; }
    // hàm dưới có bản lề: râu trắng + răng
    const jaw = pivot(head, 0, 0.42, 0.1);
    box(0.92, 0.42, 0.75, white, 0, -0.2, 0.05, jaw);
    for (let i = 0; i < 5; i++) box(0.12, 0.12, 0.05, M(0xfafaf0), -0.26 + i * 0.13, 0.02, 0.43, jaw);
    for (let i = 0; i < 5; i++) box(0.12, 0.1, 0.05, M(0xfafaf0), -0.26 + i * 0.13, 0.47, 0.5, head);
    const mouthIn = box(0.8, 0.2, 0.1, M(0x200608), 0, 0.42, 0.42, head);
    // mũ lông cao
    cyl(0.56, 0.54, 1.35, black, 0, 1.85, 0, head, 20);
    cyl(0.58, 0.58, 0.14, gold, 0, 1.25, 0, head, 20);
    cyl(0.1, 0.1, 0.5, M(0xc02020), 0.32, 2.65, 0.25, head, 8);
    const plume = sph(0.18, M(0xc02020), 0.32, 2.95, 0.25, head, 10); plume.scale.y = 1.6;
    box(0.3, 0.3, 0.06, gold, 0, 1.6, 0.56, head);
    // đèn lồng (bếp)
    const lantern = new THREE.Group(); lantern.position.set(0, -1.85, 0.15); arms[1].add(lantern);
    box(0.04, 0.3, 0.04, M(0x2a2a2a), 0, 0.15, 0, lantern);
    const lb = new THREE.Group(); lantern.add(lb); lb.position.y = -0.25;
    box(0.5, 0.06, 0.5, M(0x2a2a2a, { metalness: 0.6 }), 0, 0.3, 0, lb);
    box(0.5, 0.06, 0.5, M(0x2a2a2a, { metalness: 0.6 }), 0, -0.3, 0, lb);
    for (const x of [-0.22, 0.22]) for (const z of [-0.22, 0.22]) box(0.04, 0.6, 0.04, M(0x2a2a2a, { metalness: 0.6 }), x, 0, z, lb);
    const glass = box(0.4, 0.5, 0.4, new THREE.MeshStandardMaterial({ color: 0xffd080, emissive: 0xffa030, emissiveIntensity: 2.5, transparent: true, opacity: 0.85 }), 0, 0, 0, lb);
    glass.castShadow = false;
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    const lampLight = new THREE.PointLight(0xffb050, 10, 9, 1.4); lampLight.position.set(0, 0, 0.5); lb.add(lampLight);
    // tia nhìn (chùm sáng từ đèn lồng hoặc từ mắt)
    const spot = new THREE.SpotLight(0xffd090, 60, 16, 0.42, 0.55, 1.2);
    spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0005; spot.shadow.camera.near = 0.5;
    scene.add(spot); scene.add(spot.target);
    const coneMat = new THREE.MeshBasicMaterial({ color: 0xffd090, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 9, 24, 1, true), coneMat);
    scene.add(cone);
    return { root, body, hips, torso, head, jaw, arms, legs, eyeM, pupM, pupils, lantern, lampLight, spot, cone, coneMat, rot: -Math.PI / 2 };
  }

  // ---------- đồ đẩy được + quả châu
  function buildDynamic() {
    for (const p of L.pushables) {
      let m;
      if (p.kind === 'block') {
        const mats = [0, 1, 2, 3, 4, 5].map(() => new THREE.MeshStandardMaterial({ map: tex.letters.B, roughness: 0.8 }));
        m = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.w), mats);
      } else if (p.kind === 'tin') {
        m = new THREE.Group();
        const side = new THREE.MeshStandardMaterial({ map: tex.tin, metalness: 0.5, roughness: 0.35 });
        const lid = M(0x1e3f8a, { metalness: 0.5, roughness: 0.35 });
        const c = new THREE.Mesh(new THREE.CylinderGeometry(p.w / 2, p.w / 2, p.h, 32), [side, lid, lid]); m.add(c);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(p.w / 2, 0.04, 6, 32), M(0xd8b050, { metalness: 0.7, roughness: 0.3 })); rim.rotation.x = Math.PI / 2; rim.position.y = p.h / 2; m.add(rim);
      } else {
        m = new THREE.Group();
        const b = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.w), new THREE.MeshStandardMaterial({ map: tex.gift, roughness: 0.7 })); m.add(b);
        const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, p.h + 0.02, p.w + 0.02), M(0xe0b448)); m.add(r1);
        const bow1 = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.07, 6, 14), M(0xe0b448)); bow1.position.set(-0.2, p.h / 2 + 0.15, 0); bow1.rotation.y = 0.3; m.add(bow1);
        const bow2 = bow1.clone(); bow2.position.x = 0.2; bow2.rotation.y = -0.3; m.add(bow2);
      }
      m.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
      m.position.set(p.x, p.y + p.h / 2, 0);
      m.userData.pushable = true; scene.add(m); dyn.boxes[p.id] = m;
    }
    L.orbs.forEach((o) => {
      const g = new THREE.Group(); g.position.set(o.x, o.y + 0.32, 0.2); g.userData.noclip = true; scene.add(g);
      const b = sph(0.2, M(o.color, { metalness: 0.5, roughness: 0.2, emissive: o.color, emissiveIntensity: 0.35 }), 0, 0, 0, g, 16);
      cyl(0.06, 0.06, 0.08, M(0xd0b050, { metalness: 0.7 }), 0, 0.21, 0, g, 8);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: o.color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
      halo.scale.set(1.0, 1.0, 1); g.add(halo);
      dyn.orbs.push({ g, got: 0 });
    });
  }

  // ---------- ánh sáng chung
  const lights = {};
  function buildLights() {
    lights.hemi = new THREE.HemisphereLight(0x4a5a90, 0x18121a, 0.9); scene.add(lights.hemi);
    lights.moon = new THREE.DirectionalLight(0x8ea4e8, 0.55);
    lights.moon.position.set(-6, 14, 12); lights.moon.castShadow = true;
    const sc = lights.moon.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 10; sc.bottom = -6; sc.near = 1; sc.far = 50;
    lights.moon.shadow.mapSize.set(2048, 2048); lights.moon.shadow.bias = -0.0008; lights.moon.shadow.normalBias = 0.02;
    scene.add(lights.moon); scene.add(lights.moon.target);
    lights.night = new THREE.PointLight(0xffa860, 30, 22, 1.3); lights.night.position.set(0.6, L.U + 3.0, BACK + 1.6); scene.add(lights.night);
    lights.candle = new THREE.PointLight(0xffb060, 4, 6, 1.5); lights.candle.position.set(76.9, 3.8, -0.8); scene.add(lights.candle);
    lights.fire = new THREE.PointLight(0xff6a20, 14, 14, 1.3); lights.fire.position.set(L.fireplace.x, 1.2, BACK + 2.4); scene.add(lights.fire);
    lights.tree = [0xff5050, 0x50ff80, 0xffc850].map((c, i) => { const l = new THREE.PointLight(c, 22, 20, 1.2); l.position.set(L.tree.cx + (i - 1) * 2, 2.5 + i * 2.2, L.tree.z + 2.4); scene.add(l); return l; });
    lights.stairs = new THREE.PointLight(0x8090c0, 22, 20, 1.1); lights.stairs.position.set(48, 13, BACK + 3); scene.add(lights.stairs);
  }

  // ---------- bụi lơ lửng
  function buildDust() {
    const N = 260, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = Math.random() * 18 - 9; pos[i * 3 + 1] = Math.random() * 9; pos[i * 3 + 2] = Math.random() * 7 - 4; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    dyn.dust = new THREE.Points(geo, new THREE.PointsMaterial({ map: tex.glow, color: 0xd8d0c0, size: 0.06, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(dyn.dust);
  }

  // ---------- khởi tạo
  let doll, nc;
  G.init = function (canvas) {
    R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.55;
    R.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05060a);
    scene.fog = new THREE.Fog(0x080a14, 16, 40);
    cam = new THREE.PerspectiveCamera(36, 16 / 9, 0.3, 120);
    makeTextures(); buildHouse(); buildDynamic(); buildLights(); buildDust();
    doll = buildDoll(); nc = buildNC();
    G.dbg = { scene, doll, nc, cam };
    G.resize();
    window.addEventListener('resize', G.resize);
    G.pace = PACE({ get: () => R.getPixelRatio(), set: (k) => { R.setPixelRatio(k); G.resize(); } });
    camS.x = L.start.x; camS.y = L.U + 2.6;
  };
  G.resize = function () {
    const w = window.innerWidth, h = window.innerHeight;
    R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  };

  // ---------- camera
  const camS = { x: 0, y: 0, d: 13.5, lead: 0, tx: 0, ty: 0, shake: 0 };
  function updateCamera(S, dt) {
    const P = S.P, N = S.nc;
    let tx = P.x + camS.lead, ty = P.y + 2.4, d = 13.5, lookY = 0;
    camS.lead += ((P.face * 1.6) - camS.lead) * Math.min(1, dt * 1.2);
    // giữ khung trong nhà
    const floorY = P.x < 44 ? L.U : 0;
    if (P.x < 44 && P.y > 7) { ty = Math.max(ty, L.U + 3.6); ty = Math.min(ty, L.U + 5.2); }
    else if (P.x >= 60) { ty = Math.max(3.8, Math.min(ty, 5.6)); }
    else { ty = Math.max(3.8, ty); }
    if (S.cine && S.cine.id === 'reveal') {
      const k = S.cine.t / S.cine.dur;
      const w = k < 0.25 ? k / 0.25 : k > 0.8 ? (1 - k) / 0.2 : 1;
      const e = w * w * (3 - 2 * w);
      tx = tx + (N.x - 6 - tx) * e; ty = ty + (4.6 - ty) * e; d = 13.5 + 5 * e;
    }
    if (N.state === 'chase' || S.tree) {
      d = 15.5;
      if (S.tree) { tx = 163.5; ty = Math.max(4.6, P.y + 1.8); d = 15 + Math.max(0, 3 - P.y) * 0.3; }
      else { tx = (P.x * 2 + N.x) / 3; }
    }
    if (S.phase === 'end') { tx = L.tree.cx; ty = 7.5 + Math.min(2, S.endT * 0.3); d = 11 - Math.min(3, S.endT * 0.5); }
    tx = Math.max(6, Math.min(171, tx));
    const k = 1 - Math.exp(-dt * 3.0);
    camS.x += (tx - camS.x) * k; camS.y += (ty - camS.y) * k; camS.d += (d - camS.d) * (1 - Math.exp(-dt * 1.5));
    camS.shake = Math.max(0, camS.shake - dt * 1.8);
    const sh = camS.shake * camS.shake;
    const t = performance.now() / 1000;
    cam.position.set(camS.x + Math.sin(t * 0.37) * 0.08 + (Math.random() - 0.5) * sh * 0.3, camS.y + 0.9 + Math.sin(t * 0.29) * 0.05 + (Math.random() - 0.5) * sh * 0.3, camS.d);
    cam.lookAt(camS.x, camS.y - 0.3, -1.0);
  }

  // ---------- cập nhật hình mỗi khung
  const v3 = new THREE.Vector3();
  let lastT = performance.now() / 1000;
  G.render = function (S) {
    const now = performance.now() / 1000; const dt = Math.min(0.05, now - lastT); lastT = now;
    const P = S.P, N = S.nc;
    for (const e of S.events) if (e.type === 'land' && e.h > 1.6) camS.shake = Math.max(camS.shake, Math.min(0.6, e.h * 0.12));
    for (const e of S.events) if (e.type === 'shake') camS.shake = 1;
    for (const e of S.events) if (e.type === 'caught') camS.shake = 0.8;

    // ---- búp bê: luôn ở làn z=0 (đúng chỗ tính va chạm). Dáng lấy thẳng từ trạng thái logic (đứng/bò/nhảy/rơi/leo/đẩy).
    const D = doll;
    let ry = P.y;
    if (S.phase === 'caught') { ry = P.y + Math.min(2.2, S.caughtT * 2.2); }
    // lên/xuống bậc thang: làm mượt độ cao hình (logic bước tức thì 0.66) — chỉ khi đang đứng đất và chênh ít
    if (D.yVis === null || !P.ground || P.mantle || S.phase !== 'play' || Math.abs(ry - D.yVis) > 0.8) D.yVis = ry;
    else D.yVis += (ry - D.yVis) * Math.min(1, dt * 22);
    for (const e of S.events) if (e.type === 'land') D.land = Math.min(1, 0.4 + (e.h || 0) * 0.25);
    D.land = Math.max(0, D.land - dt * 5);
    D.root.position.set(P.x, D.yVis, P.z);
    // xoay người theo hướng đi: A/D sang ngang (hơi hé mặt ra camera), W quay lưng đi vào trong, S quay mặt đi ra
    const dX = P.dirX == null ? P.face : P.dirX, dZ = P.dirZ || 0;
    const targetRot = dZ === 0 ? (dX >= 0 ? Math.PI / 2 - 0.3 : -Math.PI / 2 + 0.3) : Math.atan2(dX, dZ);
    let dr = targetRot - D.rot; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); D.rot += dr * Math.min(1, dt * 12);
    D.body.rotation.y = D.rot;
    D.crouch += ((P.crouch && !P.mantle ? 1 : 0) - D.crouch) * Math.min(1, dt * 14);
    const ph = P.walkPhase * Math.PI;
    const spd = Math.hypot(P.vx, P.vz || 0);
    const sp = Math.min(1, spd / C.RUN);
    const moving = P.ground && spd > 0.2;
    const swing = moving ? Math.sin(ph) * (0.35 + sp * 0.6) : 0;
    const t = now;
    // dáng đứng/đi/chạy
    let armL = -swing, armR = swing, legL = swing, legR = -swing, lean = sp * 0.25, armSideL = 0.12, armSideR = -0.12;
    let hipY = 0.42 + (moving ? Math.abs(Math.cos(ph)) * 0.04 : Math.sin(t * 2) * 0.006) - D.land * 0.12, hipZ = 0, neck = 0;
    if (D.land > 0) { legL = legR = -0.35 * D.land; lean += 0.25 * D.land; }
    if (!P.ground && !P.mantle) {
      if (P.vy > 0) { armL = -2.5; armR = -0.6; legL = -0.9; legR = 0.35; lean = 0.15; } // bật lên: co một chân
      else { const f = Math.min(1, -P.vy / 8); armL = -2.0 - f * 0.6; armR = -2.3 - f * 0.4; armSideL = 0.5; armSideR = -0.5; legL = 0.25; legR = -0.35; lean = -0.1; } // rơi: dang tay
    }
    if (P.mantle) {
      // leo mép: 0–55% treo tay đu người lên (chân đạp), 55–100% chống tay, co gối trèo qua
      const m = P.mantle, k = Math.min(1, m.t / C.MANTLE_T);
      // tay luôn bám vào góc mép đang leo: tính góc vai → góc mép (trong hệ của thân, đã trừ độ nghiêng)
      const sc = C.PH / 1.31, dir = m.x1 > m.x0 ? 1 : -1;
      const edgeX = m.x1 - dir * C.HW * 0.9, edgeY = m.y1;
      if (k < 0.55) { const q = k / 0.55; lean = 0.2 + q * 0.3; legL = 0.3 + Math.sin(q * 9) * 0.35; legR = -0.25 - Math.sin(q * 9) * 0.35; hipY = 0.42; }
      else { const q = (k - 0.55) / 0.45; lean = 0.75 * (1 - q) + 0.1; legL = -1.7 * (1 - q); legR = 0.3 * (1 - q); hipY = 0.42 - 0.12 * (1 - q); }
      const shY = P.y + (hipY + 0.44 * Math.cos(lean)) * sc, shF = 0.44 * Math.sin(lean) * sc;
      const f = (edgeX - P.x) * dir - shF, v = edgeY - shY;
      const reach = Math.atan2(Math.max(0.02, f), -v); // 0 = buông xuống, π = giơ thẳng lên
      armL = armR = -Math.min(3.0, reach) - lean * 0;
      armL -= 0; armSideL = 0.25; armSideR = -0.25;
      armL = armR = armL + lean; // bù lại phần thân đã nghiêng
    }
    if (P.push) { armL = armR = -1.45; armSideL = 0.05; armSideR = -0.05; lean = P.push.side === -P.face ? 0.45 : -0.25; legL = swing * 0.8 + 0.2; legR = -swing * 0.8 + 0.2; }
    if (S.phase === 'caught') { armL = armR = -2.6 + Math.sin(t * 20) * 0.3; legL = Math.sin(t * 22) * 0.6; legR = -legL; lean = -0.2; }
    if (S.phase === 'end') { armL = -2.8; armR = -2.2 + Math.sin(t * 6) * 0.4; lean = 0; D.body.rotation.y += (0 - D.body.rotation.y) * 0.1; D.rot = D.body.rotation.y; }
    // dáng bò (cúi): người nằm gần ngang, gối chạm sàn, tay chống — cao ≤ PH_CROUCH, dài ≤ 2*HW_CROUCH
    const k = D.crouch;
    if (k > 0.001) {
      const cs = moving ? Math.sin(ph) * 0.28 : 0;
      const mix = (a, b) => a + (b - a) * k, cp = D.cp;
      hipY = mix(hipY, cp.hipY); hipZ = mix(hipZ, cp.hipZ); lean = mix(lean, cp.lean); neck = mix(neck, cp.neck);
      legL = mix(legL, cp.leg + cs); legR = mix(legR, cp.leg - cs);
      armL = mix(armL, -1.7 - cs); armR = mix(armR, -1.7 + cs); armSideL = mix(armSideL, 0.15); armSideR = mix(armSideR, -0.15);
    }
    D.hips.position.set(0, hipY, hipZ);
    D.torso.rotation.x = lean;
    D.arms[0].rotation.x = armL; D.arms[1].rotation.x = armR;
    D.arms[0].rotation.z = armSideL; D.arms[1].rotation.z = armSideR;
    D.legs[0].rotation.x = legL; D.legs[1].rotation.x = legR;
    D.neck.rotation.x = (k > 0.001 ? neck : -lean * 0.6) + (P.hidden ? 0.15 : 0);
    D.neck.rotation.y = Math.sin(t * 0.6) * 0.08 + (N.seeing ? 0.3 * Math.sign(N.x - P.x) * P.face : 0);
    D.braids.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * (0.1 + sp * 0.3) + Math.sin(ph + i) * 0.1 * sp; b.rotation.x = sp * 0.5 + (P.vy > 0 ? -0.3 : P.vy < -2 ? 0.6 : 0); });
    D.fill.intensity = P.hidden ? 0.5 : 1.6;

    // ---- Kẹp Hạt Dẻ
    const K = nc;
    const vis = N.state !== 'dormant';
    K.root.visible = vis;
    const ncY = 0;
    K.root.position.set(N.x, ncY, N.z);
    let ang = N.faceV * Math.PI / 2;
    if (N.state === 'shake' || N.state === 'tree') ang = Math.PI / 2 - 0.25;
    K.rot += (ang - K.rot) * Math.min(1, dt * 8);
    K.body.rotation.y = K.rot;
    const nph = N.walkPhase * 1.6;
    const walking = (N.state === 'patrol' || N.state === 'investigate' || N.state === 'chase' || N.state === 'tree') && Math.abs(Math.sin(nph)) > -1;
    const ns = N.state === 'chase' ? 0.55 : 0.32;
    const sw = Math.sin(nph) * ns;
    K.legs[0].rotation.x = sw; K.legs[1].rotation.x = -sw;
    K.hips.position.y = 2.6 + Math.abs(Math.cos(nph)) * 0.08;
    K.torso.rotation.z = Math.sin(nph) * 0.04;
    let aL = -sw * 0.5, aR = sw * 0.5 - 0.3;
    if (N.reach > 0) { aL += (-1.5 - aL) * N.reach; aR += (-1.5 - aR) * N.reach; }
    if (N.state === 'shake') {
      const w = N.warn ? 1 : 0;
      aL = -1.45 - w * 0.2 + N.shook * 0.5; aR = aL;
      K.torso.rotation.x = -0.1 * w + N.shook * 0.25;
    } else K.torso.rotation.x = N.state === 'chase' ? 0.15 : 0;
    if (S.phase === 'caught') { aR = -2.2 + Math.sin(t * 10) * 0.1; aL = -1.2; }
    K.arms[0].rotation.x = aL; K.arms[1].rotation.x = aR;
    K.jaw.rotation.x = N.jaw * 0.55 + (S.phase === 'caught' ? 0.3 : 0);
    K.head.rotation.y = N.state === 'investigate' ? Math.sin(t * 1.5) * 0.4 : N.state === 'guard' ? Math.sin(t * 0.7) * 0.2 : 0;
    // mắt: vàng khi canh, đỏ khi nghi ngờ/đuổi
    const alertK = Math.max(N.meter, N.state === 'chase' || S.tree ? 1 : 0);
    const watching = !(N.zone === 'living' && S.blink && !S.lightsOn);
    K.eyeM.emissiveIntensity = vis ? (watching ? 0.6 + alertK * 0.8 : 0.08) : 0;
    K.pupM.emissiveIntensity = alertK * 2.5;
    K.pupils.forEach((p) => { p.position.x = Math.sign(p.position.x) * 0.2 + Math.max(-0.05, Math.min(0.05, (P.x - N.x) * 0.01 * (N.faceV < 0 ? -1 : 1))); });
    // đèn lồng chỉ ở bếp
    const hasLantern = N.zone === 'kitchen' && vis;
    K.lantern.visible = hasLantern;
    K.lampLight.intensity = hasLantern ? 10 * (0.9 + Math.random() * 0.1) : 0;
    // tia nhìn
    const f = N.face;
    let spotOn = vis && !S.tree && (hasLantern || watching) && N.state !== 'pause';
    const R0 = N.zone === 'kitchen' ? 9 : 14;
    K.spot.position.set(N.x + f * 0.4, hasLantern ? 1.6 : 5.6, N.z + 0.6);
    K.spot.target.position.set(N.x + f * R0 * 0.8, 0, N.z + 2.2);
    K.spot.intensity = spotOn ? (hasLantern ? 70 : 35) * (N.turning ? 0.3 : 1) : 0;
    K.spot.color.setHex(alertK > 0.6 ? 0xff9070 : 0xffd090);
    K.spot.distance = R0 + 4;
    K.cone.visible = spotOn && !N.turning;
    if (K.cone.visible) {
      const from = v3.copy(K.spot.position), to = K.spot.target.position;
      const len = from.distanceTo(to);
      K.cone.scale.set(1, len / 9, 1);
      K.cone.position.copy(from).lerp(to, 0.5);
      K.cone.lookAt(to); K.cone.rotateX(-Math.PI / 2);
      K.coneMat.opacity = 0.035 + alertK * 0.05;
      K.coneMat.color.setHex(alertK > 0.6 ? 0xff8060 : 0xffd090);
    }

    // ---- đồ đẩy
    for (const b of S.boxes) { const m = dyn.boxes[b.id]; m.position.x = b.x; m.position.y = b.y + b.h / 2; }
    // ---- quả châu
    dyn.orbs.forEach((o, i) => {
      if (S.orbs[i]) { o.got = Math.min(1, o.got + dt * 1.6); o.g.position.y += dt * 2.0; o.g.scale.setScalar(Math.max(0.01, 1 - o.got)); o.g.visible = o.got < 1; }
      else { o.g.visible = true; o.got = 0; o.g.scale.setScalar(1); o.g.position.y = L.orbs[i].y + 0.32 + Math.sin(t * 2 + i) * 0.06; o.g.rotation.y = t; }
    });
    // ---- cây thông: đèn + lay
    const on = S.blink ? S.lightsOn : true;
    const warnFlick = S.lightsWarn ? (Math.sin(t * 40) > 0 ? 1 : 0.3) : 1;
    const lvl = on ? warnFlick : (S.lightsWarn ? 0.25 * (Math.sin(t * 40) > 0 ? 1 : 0) : 0);
    dyn.bulbs.forEach((b, i) => { b.userData.mat.emissiveIntensity = 0.05 + 2.2 * lvl * (0.85 + 0.15 * Math.sin(t * 3 + i)); });
    lights.tree.forEach((l, i) => { l.intensity = 1.5 + 13 * lvl; });
    lights.fire.intensity = (S.blink ? 5 : 12) * (0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3));
    dyn.flick.forEach((e, i) => { e.material.emissiveIntensity = 1.2 + 0.6 * Math.sin(t * 9 + i * 2); });
    const tg = dyn.tree;
    if (N.shook > 0) tg.rotation.z = Math.sin(t * 38) * 0.035 * N.shook; else if (N.warn) tg.rotation.z = Math.sin(t * 22) * 0.008; else tg.rotation.z *= 0.9;
    dyn.button.material.emissiveIntensity = S.blink ? 0.1 : 0.6 + 0.6 * Math.sin(t * 4);
    dyn.button.position.y = S.blink ? 0.22 : 0.3;
    dyn.star.rotation.y = Math.sin(t * 0.8) * 0.3;
    dyn.star.material.emissiveIntensity = S.phase === 'end' ? 3 + Math.sin(t * 4) : 0.5 + 0.3 * Math.sin(t * 2);
    dyn.starHalo.material.opacity = S.phase === 'end' ? 0.9 : 0.35;
    dyn.starHalo.scale.setScalar(S.phase === 'end' ? 5 + Math.sin(t * 3) : 3);
    // bé ngủ thở
    dyn.kid.scale.y = 0.9 + Math.sin(t * 1.1) * 0.05;
    dyn.ballerina.rotation.y = t * 0.8;
    dyn.clockM.rotation.z = -t * 0.01; dyn.clockH.rotation.z = -t * 0.001 - 0.05;
    lights.candle.intensity = 3.5 + Math.random() * 1.2;
    lights.night.intensity = 26 + Math.sin(t * 3.1) * 1.5;
    // tuyết
    for (const s of dyn.snow) {
      const a = s.pts.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        let y = a.getY(i) - dt * (0.3 + (i % 5) * 0.08), x = a.getX(i) + Math.sin(t + i) * dt * 0.1;
        if (y < s.y - s.h / 2) { y = s.y + s.h / 2; x = s.x + (Math.random() - 0.5) * s.w; }
        a.setXY(i, x, y);
      }
      a.needsUpdate = true;
    }
    // bụi bay theo camera
    dyn.dust.position.set(camS.x, camS.y - 4.5, 0);
    dyn.dust.rotation.y = Math.sin(t * 0.05) * 0.1;
    dyn.dust.position.y += Math.sin(t * 0.2) * 0.3;

    // trăng theo camera để bóng đổ luôn trong khung
    lights.moon.position.set(camS.x - 6, camS.y + 12, 12); lights.moon.target.position.set(camS.x, camS.y - 3, -1);

    updateCamera(S, dt);
    R.render(scene, cam);
  };

  G.project = function (x, y, z) {
    v3.set(x, y, z).project(cam);
    return { x: (v3.x * 0.5 + 0.5) * window.innerWidth, y: (-v3.y * 0.5 + 0.5) * window.innerHeight, vis: v3.z < 1 };
  };
  G.snapCam = function (S) { camS.x = S.P.x; camS.y = S.P.y + 2.4; };
  G.info = function () { return { calls: R.info.render.calls, tris: R.info.render.triangles, geos: R.info.memory.geometries, tex: R.info.memory.textures }; };
  window.GFX = G;
})();
