/* =====================================================================
   bio/bio-models.js — موديل جسم الإنسان (جلد/عضلات/عظام) + إعادة تصدير الباقي
   ===================================================================== */
export { buildCell, buildDNA, buildHeart } from './bio-models2.js';

function mat(T, color, o = {}) {
  return new T.MeshStandardMaterial({
    color,
    roughness: o.r === undefined ? 0.62 : o.r,
    metalness: o.m === undefined ? 0.04 : o.m,
    transparent: !!o.t,
    opacity: o.o === undefined ? 1 : o.o,
    side: o.side || T.FrontSide,
    flatShading: !!o.flat,
    emissive: o.e || 0x000000,
    emissiveIntensity: o.ei || 0,
  });
}

export function ell(T, m, rx, ry, rz, x, y, z, seg) {
  const s = new T.Mesh(new T.SphereGeometry(1, seg || 22, Math.round((seg || 22) * 0.7)), m);
  s.scale.set(rx, ry, rz);
  s.position.set(x || 0, y || 0, z || 0);
  return s;
}

export function capsule(T, m, r, len) {
  return new T.Mesh(new T.CapsuleGeometry(r, len, 6, 16), m);
}

function box(T, m, w, h, d, x, y, z) {
  const b = new T.Mesh(new T.BoxGeometry(w, h, d), m);
  b.position.set(x || 0, y || 0, z || 0);
  return b;
}

function longBone(T, m, r, len) {
  const g = new T.Group();
  g.add(new T.Mesh(new T.CylinderGeometry(r, r * 0.9, len, 12), m));
  const k1 = new T.Mesh(new T.SphereGeometry(r * 1.85, 12, 9), m);
  k1.position.y = len / 2;
  const k2 = k1.clone();
  k2.position.y = -len / 2;
  g.add(k1, k2);
  return g;
}

export function buildBody(T) {
  const SKIN = mat(T, 0xE9B693, { r: 0.66, m: 0.03 });
  const MUSCLE = mat(T, 0xB2453D, { r: 0.74, m: 0.02 });
  const BONE = mat(T, 0xF4EEDF, { r: 0.42, m: 0.0 });

  const root = new T.Group();
  const parts = {};
  const labels = [];

  function addPart(def) {
    const p = { id: def.id, label: def.label, muscle: def.muscleName, bone: def.boneName, layer: 'skin', objs: {} };
    ['skin', 'muscle', 'bone'].forEach((k) => {
      const o = def[k];
      if (!o) return;
      o.visible = k === 'skin';
      o.traverse((n) => { if (n.isMesh) n.userData.part = def.id; });
      root.add(o);
      p.objs[k] = o;
    });
    parts[def.id] = p;
  }

  /* ------------------------------- الرأس ------------------------------- */
  const headSkin = new T.Group();
  headSkin.add(ell(T, SKIN, 0.086, 0.106, 0.09, 0, 1.6, 0));
  headSkin.add(ell(T, SKIN, 0.062, 0.062, 0.07, 0, 1.512, 0.014));
  const headMuscle = new T.Group();
  headMuscle.add(ell(T, MUSCLE, 0.077, 0.097, 0.081, 0, 1.6, 0));
  headMuscle.add(ell(T, MUSCLE, 0.055, 0.05, 0.06, 0, 1.512, 0.016));
  const headBone = new T.Group();
  headBone.add(ell(T, BONE, 0.072, 0.092, 0.077, 0, 1.604, -0.002));
  headBone.add(box(T, BONE, 0.075, 0.026, 0.062, 0, 1.516, 0.018));
  headBone.add(box(T, BONE, 0.052, 0.014, 0.03, 0, 1.556, 0.062));
  addPart({ id: 'head', label: 'الرأس', muscleName: 'عضلات الوجه والمضغ', boneName: 'الجمجمة', skin: headSkin, muscle: headMuscle, bone: headBone });
  labels.push({ p: [0, 1.735, 0], n: [0, 1, 0.2], text: 'الرأس', part: 'head' });

  /* ------------------------------- الرقبة ------------------------------ */
  const neckSkin = capsule(T, SKIN, 0.048, 0.075); neckSkin.position.set(0, 1.487, 0.004);
  const neckMuscle = capsule(T, MUSCLE, 0.042, 0.072); neckMuscle.position.set(0, 1.487, 0.004);
  const neckBone = new T.Group();
  for (let i = 0; i < 4; i++) neckBone.add(box(T, BONE, 0.042, 0.016, 0.036, 0, 1.442 + i * 0.026, 0.004));
  addPart({ id: 'neck', label: 'الرقبة', muscleName: 'العضلة القصية الترقوية الحلمية', boneName: 'فقرات العنق', skin: neckSkin, muscle: neckMuscle, bone: neckBone });
  labels.push({ p: [0.075, 1.49, 0.02], n: [1, 0, 0.25], text: 'الرقبة', part: 'neck' });

  /* ------------------------------- الصدر ------------------------------- */
  const chestSkin = new T.Group();
  chestSkin.add(ell(T, SKIN, 0.157, 0.192, 0.101, 0, 1.28, 0));
  chestSkin.add(ell(T, SKIN, 0.068, 0.052, 0.062, 0.163, 1.4, 0));
  chestSkin.add(ell(T, SKIN, 0.068, 0.052, 0.062, -0.163, 1.4, 0));
  const chestMuscle = new T.Group();
  chestMuscle.add(ell(T, MUSCLE, 0.145, 0.18, 0.093, 0, 1.28, 0));
  chestMuscle.add(ell(T, MUSCLE, 0.062, 0.05, 0.05, 0.072, 1.33, 0.055));
  chestMuscle.add(ell(T, MUSCLE, 0.062, 0.05, 0.05, -0.072, 1.33, 0.055));
  const chestBone = new T.Group();
  for (let i = 0; i < 6; i++) {
    const ring = new T.Mesh(new T.TorusGeometry(0.112 - i * 0.004, 0.0075, 6, 26), BONE);
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(1.06, 0.72, 1);
    ring.position.set(0, 1.418 - i * 0.052, 0);
    chestBone.add(ring);
  }
  chestBone.add(box(T, BONE, 0.022, 0.24, 0.016, 0, 1.33, 0.088));
  const clav = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.15, 8), BONE);
  clav.rotation.z = Math.PI / 2; clav.rotation.y = 0.35; clav.position.set(0.075, 1.44, 0.05);
  const clav2 = clav.clone(); clav2.position.x = -0.075; clav2.rotation.y = -0.35;
  chestBone.add(clav, clav2);
  addPart({ id: 'chest', label: 'الصدر', muscleName: 'العضلة الصدرية الكبرى', boneName: 'القص والأضلاع', skin: chestSkin, muscle: chestMuscle, bone: chestBone });
  labels.push({ p: [-0.17, 1.315, 0.03], n: [-1, 0.1, 0.2], text: 'الصدر', part: 'chest' });

  /* ------------------------------- البطن ------------------------------- */
  const abdSkin = ell(T, SKIN, 0.128, 0.122, 0.092, 0, 1.045, 0);
  const abdMuscle = new T.Group();
  abdMuscle.add(ell(T, MUSCLE, 0.118, 0.112, 0.083, 0, 1.045, 0));
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 2; c++) {
      abdMuscle.add(box(T, MUSCLE, 0.042, 0.036, 0.014, c ? 0.028 : -0.028, 1.088 - r * 0.043, 0.078 - r * 0.004));
    }
  }
  const abdBone = new T.Group();
  for (let i = 0; i < 5; i++) abdBone.add(box(T, BONE, 0.05, 0.017, 0.042, 0, 1.11 - i * 0.035, -0.03));
  addPart({ id: 'abdomen', label: 'البطن', muscleName: 'العضلة المستقيمة البطنية', boneName: 'فقرات أسفل الظهر', skin: abdSkin, muscle: abdMuscle, bone: abdBone });
  labels.push({ p: [0.15, 1.035, 0.02], n: [1, 0, 0.25], text: 'البطن', part: 'abdomen' });

  /* ------------------------------- الحوض ------------------------------- */
  const pelSkin = ell(T, SKIN, 0.152, 0.1, 0.098, 0, 0.885, 0);
  const pelMuscle = ell(T, MUSCLE, 0.142, 0.09, 0.089, 0, 0.885, 0);
  const pelBone = new T.Group();
  const bowl = new T.Mesh(new T.TorusGeometry(0.085, 0.019, 7, 22), BONE);
  bowl.rotation.x = Math.PI / 2; bowl.scale.set(1.12, 0.78, 1); bowl.position.set(0, 0.845, 0);
  pelBone.add(bowl);
  const il1 = box(T, BONE, 0.02, 0.085, 0.075, 0.085, 0.9, -0.005); il1.rotation.z = 0.32;
  const il2 = box(T, BONE, 0.02, 0.085, 0.075, -0.085, 0.9, -0.005); il2.rotation.z = -0.32;
  pelBone.add(il1, il2);
  addPart({ id: 'pelvis', label: 'الحوض', muscleName: 'عضلات الحوض', boneName: 'عظم الحوض', skin: pelSkin, muscle: pelMuscle, bone: pelBone });
  labels.push({ p: [-0.155, 0.878, 0.02], n: [-1, 0, 0.25], text: 'الحوض', part: 'pelvis' });

  /* --------------------------- الأطراف العلوية -------------------------- */
  const armSkin = new T.Group();
  const armMuscle = new T.Group();
  const armBone = new T.Group();
  const foreSkin = new T.Group();
  const foreMuscle = new T.Group();
  const foreBone = new T.Group();
  const handSkin = new T.Group();
  const handMuscle = new T.Group();
  const handBone = new T.Group();
  [1, -1].forEach((s) => {
    const ua = capsule(T, SKIN, 0.045, 0.215); ua.position.set(s * 0.195, 1.255, 0);
    const uam = capsule(T, MUSCLE, 0.041, 0.21); uam.position.set(s * 0.195, 1.255, 0);
    const uab = longBone(T, BONE, 0.017, 0.24); uab.position.set(s * 0.195, 1.255, 0);
    armSkin.add(ua); armMuscle.add(uam); armBone.add(uab);

    const fa = capsule(T, SKIN, 0.034, 0.175); fa.position.set(s * 0.202, 1.0, 0.004);
    const fam = capsule(T, MUSCLE, 0.03, 0.17); fam.position.set(s * 0.202, 1.0, 0.004);
    const fb1 = longBone(T, BONE, 0.012, 0.2); fb1.position.set(s * 0.192, 1.0, 0.004);
    const fb2 = longBone(T, BONE, 0.01, 0.2); fb2.position.set(s * 0.212, 1.0, 0.004);
    foreSkin.add(fa); foreMuscle.add(fam); foreBone.add(fb1, fb2);

    const hs = ell(T, SKIN, 0.036, 0.062, 0.019, s * 0.204, 0.868, 0.006);
    const hm = ell(T, MUSCLE, 0.031, 0.055, 0.016, s * 0.204, 0.868, 0.006);
    handSkin.add(hs); handMuscle.add(hm);
    for (let f = 0; f < 4; f++) handBone.add(box(T, BONE, 0.008, 0.05, 0.008, s * (0.19 + f * 0.009), 0.833, 0.006));
    handBone.add(box(T, BONE, 0.03, 0.038, 0.012, s * 0.204, 0.892, 0.006));
  });
  addPart({ id: 'upperarm', label: 'العضد', muscleName: 'العضلة ذات الرأسين العضدية', boneName: 'عظم العضد', skin: armSkin, muscle: armMuscle, bone: armBone });
  addPart({ id: 'forearm', label: 'الساعد', muscleName: 'عضلات الساعد', boneName: 'الكعبرة والزند', skin: foreSkin, muscle: foreMuscle, bone: foreBone });
  addPart({ id: 'hand', label: 'الكف', muscleName: 'عضلات راحة اليد', boneName: 'الرسغ والسنع والسلاميات', skin: handSkin, muscle: handMuscle, bone: handBone });
  labels.push({ p: [0.255, 1.245, 0], n: [1, 0, 0.15], text: 'العضد', part: 'upperarm' });
  labels.push({ p: [0.26, 1.0, 0], n: [1, 0, 0.15], text: 'الساعد', part: 'forearm' });
  labels.push({ p: [0.235, 0.858, 0.02], n: [1, 0, 0.3], text: 'الكف', part: 'hand' });

  /* --------------------------- الأطراف السفلية -------------------------- */
  const thSkin = new T.Group();
  const thMuscle = new T.Group();
  const thBone = new T.Group();
  const shSkin = new T.Group();
  const shMuscle = new T.Group();
  const shBone = new T.Group();
  const ftSkin = new T.Group();
  const ftMuscle = new T.Group();
  const ftBone = new T.Group();
  [1, -1].forEach((s) => {
    const t = capsule(T, SKIN, 0.067, 0.29); t.position.set(s * 0.082, 0.688, 0);
    const tm = capsule(T, MUSCLE, 0.06, 0.285); tm.position.set(s * 0.082, 0.688, 0);
    const tb = longBone(T, BONE, 0.024, 0.3); tb.position.set(s * 0.082, 0.688, 0);
    thSkin.add(t); thMuscle.add(tm); thBone.add(tb);

    const sh = capsule(T, SKIN, 0.049, 0.27); sh.position.set(s * 0.085, 0.325, 0);
    const shm = capsule(T, MUSCLE, 0.043, 0.265); shm.position.set(s * 0.085, 0.325, 0);
    shMuscle.add(shm);
    const calf = ell(T, MUSCLE, 0.038, 0.075, 0.036, s * 0.085, 0.36, -0.038);
    shMuscle.add(calf);
    shSkin.add(sh);
    const sb1 = longBone(T, BONE, 0.019, 0.28); sb1.position.set(s * 0.078, 0.325, 0);
    const sb2 = longBone(T, BONE, 0.011, 0.27); sb2.position.set(s * 0.1, 0.325, -0.012);
    shBone.add(sb1, sb2);

    const ft = ell(T, SKIN, 0.048, 0.033, 0.098, s * 0.085, 0.038, 0.03);
    const ftm = ell(T, MUSCLE, 0.042, 0.028, 0.088, s * 0.085, 0.038, 0.03);
    ftSkin.add(ft); ftMuscle.add(ftm);
    ftBone.add(box(T, BONE, 0.055, 0.028, 0.05, s * 0.085, 0.042, -0.012));
    for (let f = 0; f < 4; f++) ftBone.add(box(T, BONE, 0.01, 0.012, 0.05, s * (0.062 + f * 0.014), 0.032, 0.055));
  });
  addPart({ id: 'thigh', label: 'الفخذ', muscleName: 'العضلة الرباعية الفخذية', boneName: 'عظم الفخذ', skin: thSkin, muscle: thMuscle, bone: thBone });
  addPart({ id: 'shin', label: 'الساق', muscleName: 'عضلة السمانة', boneName: 'الظنبوب والشظية', skin: shSkin, muscle: shMuscle, bone: shBone });
  addPart({ id: 'foot', label: 'القدم', muscleName: 'عضلات القدم', boneName: 'الرصغ والمشط والسلاميات', skin: ftSkin, muscle: ftMuscle, bone: ftBone });
  labels.push({ p: [-0.16, 0.69, 0], n: [-1, 0, 0.15], text: 'الفخذ', part: 'thigh' });
  labels.push({ p: [-0.16, 0.325, 0], n: [-1, 0, 0.15], text: 'الساق', part: 'shin' });
  labels.push({ p: [-0.055, 0.045, 0.13], n: [-0.2, 0.2, 1], text: 'القدم', part: 'foot' });

  root.position.y = -0.88;
  return { group: root, parts, labels, fit: 1.24 };
}
