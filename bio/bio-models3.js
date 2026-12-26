/* =====================================================================
   bio/bio-models3.js — الخلية والـDNA بمقاسات علمية حقيقية
   الخلية: غشاء + سيتوبلازم + نواة + كروماتين + نوية + شبكة إندوبلازمية مطوية
           + جهاز جولجي مركّب + ميتوكوندريا بعرف + ليسوسومات + ريبوسومات + سنتريول
   DNA:   حلزون مزدوج B-DNA — 10.5 قاعدة لكل لفة، 3.4 نانومتر لكل لفة،
          قطر 2 نانومتر، أزواج A-T و G-C بالألوان
   ===================================================================== */

const C = {
  membrane: 0x9DB86A, cyto: 0xC9D9A8, nucleus: 0x8E7CC3, nucleolus: 0x4A3B7A,
  er: 0xD98C5F, golgi: 0xE0B84A, mito: 0xC0504A, cristae: 0xE8A6A0,
  lyso: 0xB05AC0, ribo: 0x4F6BD8, centro: 0x6C7A89,
  sugar: 0x5B8DEF, phos: 0xE4B23C, at: 0x7BC043, gc: 0xE0567A, hbond: 0xDDDDDD
};

function mat(T, color, opts = {}) {
  return new T.MeshStandardMaterial({
    color, roughness: opts.rough !== undefined ? opts.rough : 0.55,
    metalness: 0.05, transparent: !!opts.op, opacity: opts.op || 1,
    side: opts.side || T.FrontSide, flatShading: false
  });
}

/* ورقة مموّجة: شبكة نقاط على سطح بارامتري، للشبكة الإندوبلازمية وعرف الميتوكوندريا */
function sheet(T, w, h, sx, sy, fn, color) {
  const pos = [], idx = [];
  for (let j = 0; j <= sy; j++) {
    for (let i = 0; i <= sx; i++) {
      const u = i / sx, v = j / sy;
      const p = fn((u - 0.5) * w, (v - 0.5) * h, u, v);
      pos.push(p[0], p[1], p[2]);
    }
  }
  for (let j = 0; j < sy; j++) {
    for (let i = 0; i < sx; i++) {
      const a = j * (sx + 1) + i, b = a + 1, c = a + sx + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new T.Mesh(g, mat(T, color, { side: T.DoubleSide, rough: 0.65 }));
}

function sphere(T, r, x, y, z, color, opts = {}) {
  const m = new T.Mesh(new T.SphereGeometry(r, opts.seg || 32, opts.seg ? Math.round(opts.seg * 0.7) : 22), mat(T, color, opts));
  m.position.set(x, y, z);
  return m;
}

function curveTube(T, pts, r, color, seg = 64) {
  const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2])));
  return new T.Mesh(new T.TubeGeometry(c, seg, r, 10, false), mat(T, color));
}

/* ------------------------------ الخلية ------------------------------ */
export function buildCell(T) {
  const root = new T.Group();
  const parts = {};
  const labels = [];

  const add = (id, ar, obj, anchor, normal) => {
    const g = new T.Group();
    g.userData.part = id;
    g.add(obj);
    root.add(g);
    parts[id] = { id, label: ar, muscleName: ar, boneName: ar, layer: 'muscle',
      objs: { skin: null, muscle: g, bone: null }, layerOrder: ['muscle'] };
    labels.push({ p: anchor, n: normal, text: ar, part: id });
    return g;
  };

  /* الغشاء البلازمي */
  const mem = sphere(T, 1.0, 0, 0, 0, C.membrane, { op: 0.1, side: T.DoubleSide, seg: 48, rough: 0.35 });
  add('membrane', 'الغشاء البلازمي', mem, [0.72, 0.62, 0.36], [0, 0, 1]);
  const cyto = sphere(T, 0.985, 0, 0, 0, C.cyto, { op: 0.1, side: T.BackSide, seg: 40 });
  add('cyto', 'السيتوبلازم', cyto, [-0.55, -0.62, 0.55], [0, 0, 1]);

  /* النواة + الكروماتين + النوية */
  const nucG = new T.Group();
  nucG.add(sphere(T, 0.37, -0.1, 0.06, 0.0, C.nucleus, { op: 0.28, seg: 40 }));
  for (let k = 0; k < 14; k++) {
    const a0 = (k / 14) * Math.PI * 2;
    const pts = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26, ang = a0 + t * 3.1;
      const rr = 0.3 * (0.45 + 0.5 * Math.sin(t * Math.PI));
      pts.push([
        -0.14 + Math.cos(ang) * rr * Math.cos(a0),
        0.1 + (t - 0.5) * 0.5,
        0.02 + Math.sin(ang) * rr * Math.sin(a0 + 1.2)
      ]);
    }
    nucG.add(curveTube(T, pts, 0.009, 0x6B5BA8, 40));
  }
  nucG.add(sphere(T, 0.1, -0.2, 0.16, 0.06, C.nucleolus, { seg: 28 }));
  add('nucleus', 'النواة', nucG, [-0.14, 0.52, 0.2], [0, 0, 1]);
  add('nucleolus', 'النوية', sphere(T, 0.1, -0.2, 0.16, 0.06, C.nucleolus, { seg: 28 }),
    [-0.42, 0.3, 0.26], [0, 0, 1]);

  /* الشبكة الإندوبلازمية الخشنة: أوراق مطوية حوالين النواة */
  const erG = new T.Group();
  const riboG = new T.Group();
  for (let s = 0; s < 4; s++) {
    const a = s * (Math.PI * 2 / 5) + 0.3;
    const R = 0.46 + 0.05 * s;
    const sh = sheet(T, 0.3, 0.22, 14, 9, (u, v) => {
      const r = R + 0.05 * Math.sin(u * 9 + s);
      return [Math.cos(a + u * 1.1) * r, v * 1.1 + 0.1 * Math.sin(u * 7), Math.sin(a + u * 1.1) * r];
    }, C.er);
    erG.add(sh);
    for (let k = 0; k < 16; k++) {
      const u = (Math.random() - 0.5) * 0.5, v = (Math.random() - 0.5) * 0.38;
      const r = R + 0.05 * Math.sin(u * 9 + s) + 0.035;
      riboG.add(sphere(T, 0.014, Math.cos(a + u * 1.1) * r, v * 1.1, Math.sin(a + u * 1.1) * r, C.ribo, { seg: 8 }));
    }
  }
  add('er', 'الشبكة الإندوبلازمية الخشنة', erG, [0.62, 0.34, -0.5], [0, 0, 1]);
  add('ribosome', 'الريبوسومات', riboG, [0.5, -0.2, -0.62], [0, 0, 1]);

  /* جهاز جولجي: أكوام مقوّسة + حويصلات */
  const golgiG = new T.Group();
  for (let i = 0; i < 5; i++) {
    const w = 0.3 - i * 0.028;
    const t = new T.Mesh(new T.BoxGeometry(w, 0.016, w * 0.5), mat(T, C.golgi, { rough: 0.45 }));
    t.rotation.set(0.12, 0.6, i * 0.05);
    t.position.set(0.34, -0.3 + i * 0.045, 0.34);
    golgiG.add(t);
  }
  for (let i = 0; i < 9; i++) {
    golgiG.add(sphere(T, 0.028, 0.34 + (Math.random() - 0.5) * 0.34, -0.5 + Math.random() * 0.1,
      0.34 + (Math.random() - 0.5) * 0.34, C.golgi, { seg: 12 }));
  }
  add('golgi', 'جهاز جولجي', golgiG, [0.5, -0.62, 0.5], [0, 0, 1]);

  /* ميتوكوندريا بعرف داخلية */
  const mitoG = new T.Group();
  const mitoPos = [[0.34, 0.42, 0.34], [-0.5, -0.3, 0.4], [0.1, -0.55, -0.5], [-0.45, 0.42, -0.4]];
  mitoPos.forEach((p, i) => {
    const cap = new T.Mesh(new T.CapsuleGeometry(0.07, 0.15, 10, 20), mat(T, C.mito, { rough: 0.5 }));
    cap.position.set(p[0], p[1], p[2]);
    cap.rotation.set(0.5 + i, 0.9 * i, 0.3);
    mitoG.add(cap);
    for (let k = 0; k < 4; k++) {
      const cr = sheet(T, 0.15, 0.13, 6, 4, (u, v) => [u, v, 0.02 * Math.sin(u * 30)], C.cristae);
      cr.position.set(p[0], p[1] - 0.09 + k * 0.06, p[2]);
      cr.rotation.copy(cap.rotation);
      mitoG.add(cr);
    }
  });
  add('mito', 'الميتوكوندريا', mitoG, [-0.62, 0.5, 0.34], [0, 0, 1]);

  /* ليسوسومات + سنتريول */
  const lysoG = new T.Group();
  [[-0.05, -0.3, 0.62], [0.5, 0.1, -0.42]].forEach((p) => {
    lysoG.add(sphere(T, 0.075, p[0], p[1], p[2], C.lyso, { seg: 18, rough: 0.8 }));
  });
  add('lyso', 'الليسوسومات', lysoG, [-0.1, -0.45, 0.66], [0, 0, 1]);

  const cenG = new T.Group();
  for (let i = 0; i < 2; i++) {
    const cy = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.16, 12), mat(T, C.centro));
    cy.position.set(-0.5, -0.05 + i * 0.11, -0.05);
    cy.rotation.z = Math.PI / 2;
    cenG.add(cy);
  }
  add('centro', 'المريكزات', cenG, [-0.6, 0.05, -0.15], [0, 0, 1]);
  labels.forEach((l) => { l.p[2] = Math.max(l.p[2], 0.62); });

  return { group: root, parts, labels, fit: 1.42 };
}

/* ------------------------------ DNA ------------------------------ */
export function buildDNA(T) {
  const root = new T.Group();
  const parts = {};
  const labels = [];
  const R = 1.0;          // نصف قطر الحلزون = 1 نانومتر
  const RISE = 0.34;      // 0.34 نانومتر بين كل قاعدتين
  const BP_TURN = 10.5;   // قاعدة لكل لفة كاملة
  const N = 74;           // عدد أزواج القواعد المعروضة
  const H = (N - 1) * RISE;

  const A = [], B = [];
  for (let i = 0; i < N; i++) {
    const ang = (i / BP_TURN) * Math.PI * 2;
    const y = i * RISE - H / 2;
    A.push([Math.cos(ang) * R, y, Math.sin(ang) * R]);
    B.push([Math.cos(ang + Math.PI) * R, y, Math.sin(ang + Math.PI) * R]);
  }

  const strands = new T.Group();
  strands.add(curveTube(T, A, 0.13, C.sugar, 220));
  strands.add(curveTube(T, B, 0.13, C.sugar, 220));
  /* مجموعات الفوسفات: كرات صغيرة على العمودين */
  for (let i = 0; i < N; i += 1) {
    strands.add(sphere(T, 0.1, A[i][0], A[i][1], A[i][2], C.phos, { seg: 10 }));
    strands.add(sphere(T, 0.1, B[i][0], B[i][1], B[i][2], C.phos, { seg: 10 }));
  }
  const sg = new T.Group();
  sg.userData.part = 'strand';
  sg.add(strands);
  root.add(sg);
  parts.strand = { id: 'strand', label: 'العمود الفقري (سكر + فوسفات)', muscleName: 'العمود الفقري (سكر + فوسفات)',
    boneName: 'العمود الفقري (سكر + فوسفات)', layer: 'muscle',
    objs: { skin: null, muscle: sg, bone: null }, layerOrder: ['muscle'] };
  labels.push({ p: [R + 0.35, H / 2 - 0.2, 0], n: [0, 0, 1], text: 'سكر وفوسفات', part: 'strand' });

  /* أزواج القواعد A-T و G-C */
  const pairs = new T.Group();
  const seq = 'ATGCGGATCCTAGCATGCGTAGCTTAGGCATCGATTCGGATCCGTAGCATGCTAGGCATCG';
  for (let i = 0; i < N; i++) {
    const a = A[i], b = B[i];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const len = Math.hypot(a[0] - b[0], a[2] - b[2]);
    const isAT = (seq[i % seq.length] || 'A') === 'A';
    const col = isAT ? C.at : C.gc;
    for (const [p0, p1, half] of [[a, mid, true], [mid, b, false]]) {
      const bar = new T.Mesh(new T.BoxGeometry(0.075, 0.075, len / 2 - 0.02),
        mat(T, half ? col : (isAT ? 0xF2C14E : 0xE0567A), { rough: 0.5 }));
      bar.position.set((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2);
      bar.lookAt(p1[0], p1[1], p1[2]);
      pairs.add(bar);
    }
  }
  const pg = new T.Group();
  pg.userData.part = 'pair';
  pg.add(pairs);
  root.add(pg);
  parts.pair = { id: 'pair', label: 'أزواج القواعد A-T و G-C', muscleName: 'أزواج القواعد A-T و G-C',
    boneName: 'أزواج القواعد A-T و G-C', layer: 'muscle',
    objs: { skin: null, muscle: pg, bone: null }, layerOrder: ['muscle'] };
  labels.push({ p: [0.05, 0.1, 0.55], n: [0, 0, 1], text: 'أزواج القواعد A-T و G-C', part: 'pair' });

  /* الرابطة الهيدروجينية في المنتصف */
  const hb = new T.Group();
  hb.add(sphere(T, 0.05, 0, 0, 0, C.hbond, { seg: 10 }));
  const hg = new T.Group();
  hg.userData.part = 'hbond';
  hg.add(hb);
  root.add(hg);
  parts.hbond = { id: 'hbond', label: 'الرابطة الهيدروجينية', muscleName: 'الرابطة الهيدروجينية',
    boneName: 'الرابطة الهيدروجينية', layer: 'muscle',
    objs: { skin: null, muscle: hg, bone: null }, layerOrder: ['muscle'] };
  labels.push({ p: [0.0, 0.02, 0.62], n: [0, 0, 1], text: 'الرابطة الهيدروجينية', part: 'hbond' });

  labels.push({ p: [R + 0.5, H / 2 - 0.05, 0], n: [0, 0, 1], text: 'لفة كاملة = 10.5 قاعدة', part: null });
  labels.push({ p: [-R - 0.5, -H / 2 + 0.15, 0], n: [0, 0, 1], text: 'بين كل قاعدتين 0.34 نانومتر', part: null });

  return { group: root, parts, labels, fit: 1.5 };
}
