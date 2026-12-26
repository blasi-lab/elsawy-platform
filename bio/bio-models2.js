/* =====================================================================
   bio/bio-models2.js — الخلية الحيوانية، الـDNA، القلب
   ===================================================================== */
function mat(T, color, o = {}) {
  return new T.MeshStandardMaterial({
    color,
    roughness: o.r === undefined ? 0.6 : o.r,
    metalness: o.m === undefined ? 0.05 : o.m,
    transparent: !!o.t,
    opacity: o.o === undefined ? 1 : o.o,
    side: o.side || T.FrontSide,
    emissive: o.e || 0x000000,
    emissiveIntensity: o.ei || 0,
  });
}
function ball(T, m, r, x, y, z, seg) {
  const s = new T.Mesh(new T.SphereGeometry(r, seg || 20, Math.round((seg || 20) * 0.72)), m);
  s.position.set(x || 0, y || 0, z || 0);
  return s;
}
function blob(T, m, rx, ry, rz, x, y, z) {
  const s = new T.Mesh(new T.SphereGeometry(1, 22, 16), m);
  s.scale.set(rx, ry, rz);
  s.position.set(x || 0, y || 0, z || 0);
  return s;
}
function tube(T, m, pts, r) {
  const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2])));
  return new T.Mesh(new T.TubeGeometry(curve, 26, r, 10, false), m);
}
function arc(T, m, radius, tubeR, from, len, pos, rot) {
  const g = new T.Mesh(new T.TorusGeometry(radius, tubeR, 8, 26, len), m);
  g.rotation.set(rot[0], rot[1], rot[2]);
  g.position.set(pos[0], pos[1], pos[2]);
  return g;
}

/* =============================== الخلية =============================== */
export function buildCell(T) {
  const root = new T.Group();
  const labels = [];
  const membrane = mat(T, 0xC6D122, { r: 0.35, t: true, o: 0.24, side: T.DoubleSide, e: 0x2A3310, ei: 0.4 });
  const cyto = mat(T, 0xE7EDB6, { r: 0.9, t: true, o: 0.13, side: T.DoubleSide });
  const nucleusM = mat(T, 0x7E5CA6, { r: 0.55 });
  const nucleolusM = mat(T, 0x4A2F6E, { r: 0.6 });
  const mitoM = mat(T, 0xC0504D, { r: 0.62 });
  const roughM = mat(T, 0x4C86B4, { r: 0.55 });
  const smoothM = mat(T, 0x7FB4D2, { r: 0.55 });
  const golgiM = mat(T, 0xD9A441, { r: 0.5 });
  const lysoM = mat(T, 0xB45FA0, { r: 0.5 });
  const riboM = mat(T, 0x2E3527, { r: 0.8 });
  const centM = mat(T, 0x7C8A6A, { r: 0.5 });

  root.add(new T.Mesh(new T.SphereGeometry(1, 40, 28), membrane));
  root.add(new T.Mesh(new T.SphereGeometry(0.965, 32, 22), cyto));

  const nuc = ball(T, nucleusM, 0.33, -0.3, 0.1, 0.12, 32);
  root.add(nuc);
  root.add(ball(T, nucleolusM, 0.125, -0.36, 0.14, 0.24, 20));
  labels.push({ p: [-0.3, 0.47, 0.12], n: [-0.3, 0.9, 0.3], text: 'النواة' });
  labels.push({ p: [-0.5, 0.14, 0.3], n: [-0.6, 0.1, 0.8], text: 'النوية' });

  const mito = (x, y, z, rot) => {
    const g = new T.Group();
    const body = new T.Mesh(new T.CapsuleGeometry(0.085, 0.19, 5, 14), mitoM);
    g.add(body);
    for (let i = 0; i < 4; i++) {
      const cr = new T.Mesh(new T.TorusGeometry(0.072, 0.008, 5, 14, Math.PI), riboM);
      cr.rotation.y = Math.PI / 2;
      cr.position.x = -0.09 + i * 0.06;
      g.add(cr);
    }
    g.position.set(x, y, z);
    g.rotation.set(rot[0], rot[1], rot[2]);
    root.add(g);
    return g;
  };
  mito(0.42, -0.3, 0.28, [0.3, 0.5, 0.9]);
  mito(-0.5, -0.42, -0.2, [0.9, 0.2, -0.4]);
  mito(0.5, 0.38, -0.18, [-0.4, 0.3, 0.5]);
  labels.push({ p: [0.52, -0.42, 0.4], n: [0.8, -0.5, 0.5], text: 'الميتوكوندريا' });

  for (let i = 0; i < 3; i++) {
    const r = arc(T, roughM, 0.4 + i * 0.07, 0.028, 0.4, 2.1, [0.12 + i * 0.05, 0.28 + i * 0.06, -0.05 - i * 0.05], [1.35, 0.5 + i * 0.2, 0.35]);
    root.add(r);
  }
  labels.push({ p: [0.42, 0.42, -0.16], n: [0.7, 0.6, -0.3], text: 'شبكة إندوبلازمية خشنة' });
  for (let i = 0; i < 2; i++) {
    root.add(arc(T, smoothM, 0.36 + i * 0.08, 0.026, 0.3, 1.7, [-0.06 - i * 0.06, -0.05 - i * 0.07, 0.42 + i * 0.04], [0.5, 1.1, 1.5]));
  }
  labels.push({ p: [-0.16, -0.14, 0.62], n: [-0.2, -0.2, 1], text: 'شبكة إندوبلازمية ملساء' });

  for (let i = 0; i < 4; i++) {
    const g = new T.Mesh(new T.TorusGeometry(0.19 - i * 0.012, 0.016, 6, 22, Math.PI * 1.1), golgiM);
    g.rotation.set(1.2, 0.3, 0.4 + i * 0.06);
    g.position.set(0.06, -0.52 + i * 0.045, -0.34);
    root.add(g);
  }
  labels.push({ p: [0.1, -0.62, -0.42], n: [0.1, -0.7, -0.7], text: 'جهاز جولجي' });

  [[-0.62, 0.32, 0.32], [0.14, -0.72, 0.28], [-0.2, 0.55, -0.5]].forEach((p) => root.add(ball(T, lysoM, 0.072, p[0], p[1], p[2], 16)));
  labels.push({ p: [-0.68, 0.34, 0.4], n: [-0.7, 0.4, 0.6], text: 'الليزوسومات' });

  for (let i = 0; i < 26; i++) {
    const a = i * 2.1;
    const rr = 0.5 + (i % 5) * 0.07;
    root.add(ball(T, riboM, 0.026, Math.cos(a) * rr, Math.sin(a * 1.3) * 0.6, Math.sin(a) * rr * 0.6, 10));
  }
  labels.push({ p: [0.3, 0.66, 0.3], n: [0.4, 0.8, 0.4], text: 'الريبوسومات' });

  const c1 = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.17, 10), centM);
  c1.position.set(0.3, 0.5, 0.34); c1.rotation.z = 0.5;
  const c2 = c1.clone(); c2.position.set(0.38, 0.56, 0.28); c2.rotation.z = -0.5;
  root.add(c1, c2);
  labels.push({ p: [0.36, 0.62, 0.44], n: [0.5, 0.6, 0.6], text: 'المريكزات' });

  labels.push({ p: [0.0, 1.02, 0.0], n: [0, 1, 0], text: 'الغشاء البلازمي' });
  labels.push({ p: [-0.7, -0.5, 0.3], n: [-0.7, -0.5, 0.3], text: 'السيتوبلازم' });

  return { group: root, labels, fit: 1.34 };
}

/* ================================ DNA ================================ */
export function buildDNA(T) {
  const root = new T.Group();
  const labels = [];
  const sugarA = mat(T, 0x4C86B4, { r: 0.4, m: 0.15 });
  const sugarB = mat(T, 0xC6D122, { r: 0.4, m: 0.15 });
  const baseM = mat(T, 0xD9A441, { r: 0.55 });
  const bondM = mat(T, 0xE7EDB6, { r: 0.7, t: true, o: 0.55 });

  const turns = 2.4;
  const height = 3.0;
  const R = 0.46;
  const N = 96;
  const strand = (mat_, phase) => {
    const g = new T.Group();
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const ang = t * Math.PI * 2 * turns + phase;
      const y = -height / 2 + t * height;
      g.add(ball(T, mat_, 0.052, Math.cos(ang) * R, y, Math.sin(ang) * R, 10));
    }
    return g;
  };
  root.add(strand(sugarA, 0), strand(sugarB, Math.PI));

  for (let i = 4; i < N - 2; i += 7) {
    const t = i / N;
    const ang = t * Math.PI * 2 * turns;
    const y = -height / 2 + t * height;
    const a = new T.Vector3(Math.cos(ang) * R, y, Math.sin(ang) * R);
    const b = new T.Vector3(Math.cos(ang + Math.PI) * R, y, Math.sin(ang + Math.PI) * R);
    const len = a.distanceTo(b);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const rung = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, len * 0.52, 8), baseM);
    rung.position.copy(mid);
    rung.lookAt(a);
    rung.rotateX(Math.PI / 2);
    root.add(rung);
    const h1 = new T.Mesh(new T.SphereGeometry(0.03, 8, 6), bondM);
    h1.position.copy(mid).add(a.clone().sub(mid).multiplyScalar(0.26));
    const h2 = h1.clone();
    h2.position.copy(mid).add(b.clone().sub(mid).multiplyScalar(0.26));
    root.add(h1, h2);
  }

  labels.push({ p: [R * 1.06, height / 2 - 0.1, 0.1], n: [1, 0.3, 0.2], text: 'سلسلة السكر والفوسفات' });
  labels.push({ p: [0, 0.42, 0], n: [0.2, 0.1, 1], text: 'قاعدة نيتروجينية' });
  labels.push({ p: [-0.16, 0.2, 0.24], n: [-0.4, 0, 0.9], text: 'رابطة هيدروجينية' });
  labels.push({ p: [-R, -0.9, 0], n: [-1, 0, 0], text: 'الحلزون المزدوج' });

  root.rotation.z = 0.06;
  return { group: root, labels, fit: 1.16 };
}

/* =============================== القلب =============================== */
export function buildHeart(T) {
  const root = new T.Group();
  const labels = [];
  const musc = mat(T, 0xB2453D, { r: 0.6, m: 0.03 });
  const muscDeep = mat(T, 0x8E332E, { r: 0.65 });
  const artery = mat(T, 0xC0563F, { r: 0.45, m: 0.08 });
  const vein = mat(T, 0x4C7FB4, { r: 0.45, m: 0.08 });

  root.add(blob(T, musc, 0.185, 0.165, 0.165, -0.185, 0.3, 0.02));
  root.add(blob(T, musc, 0.185, 0.16, 0.16, 0.19, 0.32, -0.01));
  root.add(blob(T, muscDeep, 0.2, 0.26, 0.19, -0.135, -0.17, 0.02));
  root.add(blob(T, muscDeep, 0.215, 0.295, 0.2, 0.15, -0.2, 0));
  root.add(blob(T, musc, 0.045, 0.28, 0.14, 0.005, -0.12, 0));
  root.add(blob(T, musc, 0.1, 0.1, 0.08, 0.03, 0.16, 0.02));

  const aorta = tube(T, artery, [[0.11, 0.02, 0], [0.1, 0.36, 0.01], [0.02, 0.62, 0.0], [-0.14, 0.66, -0.02], [-0.22, 0.5, -0.04]], 0.055);
  root.add(aorta);
  root.add(tube(T, artery, [[-0.22, 0.5, -0.04], [-0.26, 0.34, -0.05]], 0.032));
  root.add(tube(T, artery, [[-0.22, 0.5, -0.04], [-0.3, 0.42, 0.02]], 0.026));

  const pulm = tube(T, vein, [[-0.13, 0.12, 0.06], [-0.1, 0.44, 0.06], [-0.02, 0.56, 0.02], [0.06, 0.5, 0.0]], 0.045);
  root.add(pulm);
  root.add(tube(T, vein, [[-0.05, 0.55, 0.03], [-0.16, 0.62, 0.05]], 0.024));
  root.add(tube(T, vein, [[-0.05, 0.55, 0.03], [0.1, 0.62, -0.02]], 0.024));

  root.add(tube(T, vein, [[-0.3, 0.62, -0.03], [-0.24, 0.42, 0.0], [-0.2, 0.34, 0.01]], 0.042));
  root.add(tube(T, vein, [[-0.19, -0.02, 0.02], [-0.22, -0.3, -0.02], [-0.24, -0.58, -0.04]], 0.04));

  root.add(tube(T, artery, [[0.34, 0.36, -0.06], [0.26, 0.3, -0.03], [0.2, 0.28, 0]], 0.026));
  root.add(tube(T, artery, [[0.36, 0.26, -0.04], [0.27, 0.24, -0.02], [0.2, 0.24, 0]], 0.024));

  labels.push({ p: [-0.28, 0.36, 0.12], n: [-0.6, 0.5, 0.6], text: 'الأذين الأيمن' });
  labels.push({ p: [0.28, 0.38, 0.1], n: [0.6, 0.5, 0.5], text: 'الأذين الأيسر' });
  labels.push({ p: [-0.24, -0.3, 0.12], n: [-0.5, -0.4, 0.7], text: 'البطين الأيمن' });
  labels.push({ p: [0.26, -0.34, 0.12], n: [0.5, -0.4, 0.7], text: 'البطين الأيسر' });
  labels.push({ p: [0.03, 0.66, 0.02], n: [0.2, 1, 0.2], text: 'الأورطى (الأبهر)' });
  labels.push({ p: [-0.1, 0.5, 0.14], n: [-0.3, 0.4, 0.9], text: 'الشريان الرئوي' });
  labels.push({ p: [-0.32, 0.6, -0.06], n: [-0.9, 0.5, -0.2], text: 'الوريد الأجوف العلوي' });
  labels.push({ p: [-0.26, -0.56, -0.06], n: [-0.7, -0.6, -0.2], text: 'الوريد الأجوف السفلي' });
  labels.push({ p: [0.34, 0.32, -0.1], n: [0.9, 0.3, -0.3], text: 'الأوردة الرئوية' });
  labels.push({ p: [0.02, -0.1, 0.16], n: [0.1, 0.1, 1], text: 'الحاجز بين البطينين' });

  root.rotation.z = -0.04;
  return { group: root, labels, fit: 1.34 };
}
