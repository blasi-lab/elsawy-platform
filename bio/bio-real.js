/* =====================================================================
   bio/bio-real.js — موديلات حقيقية (BodyParts3D) بدل الأشكال الهندسية
   المصدر: BodyParts3D — قاعدة LSDB / DBCLS، رخصة CC BY 4.0
   https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
   ===================================================================== */
const gltfCache = new Map();

export async function loadGLB(url) {
  if (gltfCache.has(url)) return gltfCache.get(url);
  const p = (async () => {
    const { GLTFLoader } = await import('./GLTFLoader.js');
    const loader = new GLTFLoader();
    return new Promise((res, rej) => loader.load(url, res, undefined, rej));
  })();
  gltfCache.set(url, p);
  return p;
}

export const REGIONS = {
  head:     { ar: 'الرأس',   muscle: null,                        bone: 'الجمجمة والفك السفلي' },
  neck:     { ar: 'الرقبة',  muscle: 'العضلة القصية الترقوية الحلمية', bone: 'فقرات العنق' },
  chest:    { ar: 'الصدر',   muscle: 'العضلة الصدرية الكبرى',      bone: 'القص والأضلاع' },
  abdomen:  { ar: 'البطن',   muscle: 'العضلة المائلة الخارجية',    bone: 'فقرات القطن' },
  pelvis:   { ar: 'الحوض',   muscle: 'العضلة الحرقفية',            bone: 'عظم الحوض والعجز' },
  upperarm: { ar: 'العضد',   muscle: 'العضلة ذات الرأسين العضدية',  bone: 'عظم العضد' },
  forearm:  { ar: 'الساعد',  muscle: 'العضلة العضدية الكعبرية',    bone: 'الكعبرة والزند' },
  hand:     { ar: 'الكف',    muscle: 'عضلات الكف',                 bone: 'الرسغ والسنع والسلاميات' },
  thigh:    { ar: 'الفخذ',   muscle: 'العضلة الرباعية الفخذية',    bone: 'عظم الفخذ والرضفة' },
  shin:     { ar: 'الساق',   muscle: 'عضلة السمانة والنعلية',      bone: 'الظنبوب والشظية' },
  foot:     { ar: 'القدم',   muscle: 'عضلات القدم',                bone: 'الرصغ والمشط والسلاميات' }
};

const HEART_AR = {
  ra: 'الأذين الأيمن', la: 'الأذين الأيسر',
  rv: 'البطين الأيمن', lv: 'البطين الأيسر',
  aorta: 'الأورطى (الأبهر)', pa: 'الشريان الرئوي',
  svc: 'الوريد الأجوف العلوي', ivc: 'الوريد الأجوف السفلي',
  pv: 'الأوردة الرئوية'
};

const COL = {
  bone: 0xEFE9D8, muscle: 0x9C6157, artery: 0xB3342C, vein: 0x2E5C9A, heart: 0x8E2420
};

function mat(T, color, opacity) {
  const m = new T.MeshStandardMaterial({
    color, roughness: 0.62, metalness: 0.0, flatShading: false
  });
  if (opacity !== undefined && opacity < 1) {
    m.transparent = true; m.opacity = opacity; m.depthWrite = false;
  }
  return m;
}

/* ---------- الجسم: عظام + عضلات حقيقية، إقليم ورا إقليم ---------- */
export function makeBody(T0, gltfPromise, metaPromise) {
  return (T) => {
    T = T || T0;
    const group = new T.Group();
    const parts = {};
    const model = { group, parts, labels: [], fit: 1.04, rotY0: -0.3, pending: true };

    Promise.all([gltfPromise, metaPromise]).then(([gltf, meta]) => {
      const mats = { bone: mat(T, COL.bone), muscle: mat(T, COL.muscle) };
      const buckets = {};
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        const bits = (o.name || '').split('|');
        const region = bits[0], layer = bits[1] === 'muscles' ? 'muscle' : 'bone';
        if (!REGIONS[region]) return;
        (buckets[region] = buckets[region] || { muscle: [], bone: [] })[layer].push(o);
      });
      const MIXED = { hand: 1, foot: 1 };
      Object.keys(REGIONS).forEach((id) => {
        const b = buckets[id] || { muscle: [], bone: [] };
        const rg = new T.Group();
        rg.userData.part = id;
        const objs = {};
        ['muscle', 'bone'].forEach((layer) => {
          const lg = new T.Group();
          lg.visible = layer === 'muscle';
          (b[layer] || []).forEach((mesh) => {
            const m = new T.Mesh(mesh.geometry, mats[layer]);
            m.userData.part = id;
            lg.add(m);
          });
          if (layer === 'muscle' && MIXED[id]) {
            (b.bone || []).forEach((mesh) => {
              const m = new T.Mesh(mesh.geometry, mats.bone);
              m.userData.part = id;
              lg.add(m);
            });
          }
          rg.add(lg);
          if (lg.children.length) objs[layer] = lg;
        });
        group.add(rg);
        const r = REGIONS[id];
        parts[id] = {
          id, label: r.ar, muscleName: r.muscle, boneName: r.bone,
          layer: objs.muscle ? 'muscle' : 'bone',
          objs: { skin: null, muscle: objs.muscle || null, bone: objs.bone || null },
          layerOrder: objs.muscle && objs.bone ? ['muscle', 'bone'] : [objs.muscle ? 'muscle' : 'bone']
        };
        Object.keys(objs).forEach((k) => { objs[k].visible = (k === parts[id].layer); });
        const a = meta[id];
        if (a) model.labels.push({ p: [0, (a.min[1] + a.max[1]) / 2, 0], n: [0, 0, 1], text: r.ar, part: id, _y: (a.min[1] + a.max[1]) / 2 });
      });
      /* عمود واحد جنب الجسم: الأسماء مش بتتراكب ومش بتغطّي الشكل */
      let half = 0;
      Object.keys(meta).forEach((k) => { half = Math.max(half, Math.abs(meta[k].min[0]), Math.abs(meta[k].max[0])); });
      const colX = half + 0.055;
      const sorted = model.labels.slice().sort((p, q) => q._y - p._y);
      const gap = 0.066;
      sorted.forEach((l, i) => { l.p = [colX, 0.74 - i * gap, 0.02]; l.n = [0, 0, 1]; });
      model.pending = false;
      if (model.onReady) model.onReady();
    }).catch((err) => {
      console.error('[bio] GLB load failed', err);
      if (model.onError) model.onError(err);
    });
    return model;
  };
}

/* ---------- القلب: أذينان وبطينان وأوعية، كل جزء باسمه ---------- */
export function makeHeart(T0, gltfPromise, metaPromise) {
  return (T) => {
    T = T || T0;
    const group = new T.Group();
    const parts = {};
    const model = { group, parts, labels: [], fit: 2.7, pending: true };

    Promise.all([gltfPromise, metaPromise]).then(([gltf, meta]) => {
      const cols = { aorta: COL.artery, pv: COL.artery, pa: COL.vein, svc: COL.vein, ivc: COL.vein };
      let cx = 0, cy = 0, cz = 0, n = 0;
      Object.keys(meta).forEach((k) => { const c = meta[k].center; cx += c[0]; cy += c[1]; cz += c[2]; n++; });
      cx /= n; cy /= n; cz /= n;
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        const id = o.name;
        if (!HEART_AR[id]) return;
        const rg = new T.Group();
        rg.userData.part = id;
        const m = new T.Mesh(o.geometry, mat(T, cols[id] || COL.heart));
        m.userData.part = id;
        rg.add(m);
        group.add(rg);
        parts[id] = {
          id, label: HEART_AR[id], muscleName: HEART_AR[id], boneName: HEART_AR[id],
          layer: 'muscle', objs: { skin: null, muscle: rg, bone: null }, layerOrder: ['muscle']
        };
        const c = meta[id].center;
        model.labels.push({ p: [c[0], c[1], c[2]], n: [0, 0, 1], text: HEART_AR[id], part: id, _c: c });
      });
      /* رصّ الأسماء في عمودين يمين ويسار عشان متتراكبش على 390 */
      const sorted = model.labels.slice().sort((a, b) => b.p[1] - a.p[1]);
      const step = 0.042;
      sorted.forEach((l, i) => {
        const side = i % 2 === 0 ? 1 : -1;
        const row = Math.floor(i / 2);
        l.p = [side * 0.082, cy + 0.055 - row * step, 0.06];
        l.n = [0, 0, 1];
      });
      model.pending = false;
      if (model.onReady) model.onReady();
    }).catch((err) => {
      console.error('[bio] heart load failed', err);
      if (model.onError) model.onError(err);
    });
    return model;
  };
}
