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
  head:     { ar: 'الرأس',   muscle: null,                        bone: 'عظام الجمجمة' },
  neck:     { ar: 'الرقبة',  muscle: 'عضلات الرقبة',                bone: 'فقرات العنق' },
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
  bone: 0xEDE6D6, muscle: 0x9E4A44, artery: 0xB3342C, vein: 0x2E5C9A, heart: 0x8E2420,
  deep: 0x3E1D18, skin: 0xE2A87F, belly: 0x94473F
};

function mat(T, color, opacity, emissive) {
  const m = new T.MeshStandardMaterial({
    color, roughness: 0.62, metalness: 0.0, flatShading: false
  });
  if (emissive !== undefined) { m.emissive = new T.Color(emissive); m.emissiveIntensity = 0.35; }
  if (opacity !== undefined && opacity < 1) {
    m.transparent = true; m.opacity = opacity; m.depthWrite = false;
  }
  return m;
}

/* ---------- الجسم: عظام + عضلات حقيقية، إقليم ورا إقليم ---------- */
export function makeBody(T0, gltfPromise, metaPromise, skullPromise) {
  return (T) => {
    T = T || T0;
    const group = new T.Group();
    const parts = {};
    let headM = null;
    const model = { group, parts, labels: [], fit: 1.04, rotY0: -0.3, pending: true };

    Promise.all([gltfPromise, metaPromise, skullPromise || Promise.resolve(null)]).then(([gltf, meta, skullGltf]) => {
      let skullGeo = null;
      if (skullGltf) skullGltf.scene.traverse((o) => { if (o.isMesh && !skullGeo) skullGeo = o.geometry; });
      const mats = {
        bone: mat(T, COL.bone),
        muscle: mat(T, COL.muscle, undefined, 0x2A0A08),
        deep: mat(T, COL.deep, undefined, 0x1C0605),
        belly: mat(T, COL.belly, undefined, 0x2A0A08),
        skin: mat(T, COL.skin)
      };
      mats.bone.roughness = 0.45;
      mats.bone.side = T.DoubleSide;
      mats.deep.roughness = 0.78;
      mats.belly.roughness = 0.74;
      mats.skin.roughness = 0.60;
      const buckets = {};
      const bb = {};
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        const bits = (o.name || '').split('|');
        const region = bits[0], layer = bits[1] === 'muscles' ? 'muscle' : 'bone';
        if (!REGIONS[region]) return;
        (buckets[region] = buckets[region] || { muscle: [], bone: [] })[layer].push(o);
        const rec = bb[region] = bb[region] || { muscle: new T.Box3(), bone: new T.Box3(), hasM: false, hasB: false };
        const box = new T.Box3().setFromObject(o);
        if (layer === 'muscle') { rec.muscle.union(box); rec.hasM = true; }
        else { rec.bone.union(box); rec.hasB = true; }
      });
      const unionB = (ids, which) => {
        const b = new T.Box3(); let any = false;
        ids.forEach((id) => { const r = bb[id]; if (r && r['has' + which]) { b.union(r[which === 'M' ? 'muscle' : 'bone']); any = true; } });
        return any ? b : null;
      };
      const MIXED = { hand: 1, foot: 1 };
      Object.keys(REGIONS).forEach((id) => {
        const b = buckets[id] || { muscle: [], bone: [] };
        const rg = new T.Group();
        rg.userData.part = id;
        const objs = {};
        ['muscle', 'bone'].forEach((layer) => {
          const lg = new T.Group();
          lg.visible = layer === 'muscle';
          /* جمجمة البيانات مقطّعة لأجزاء مش متصلة، فمش بنعرضها: الرأس شكل مبسّط في كل الطبقات */
          if (id === 'head') return;
          (b[layer] || []).forEach((mesh) => {
            const nm = mesh.name || '';
            /* شريحتان رفيعتان من البيانات بيعملوا «مقبض» فوق الكتف، مش بنعرضهم */
            if (nm === 'chest|muscles|FMA45874' || nm === 'chest|muscles|FMA45875') return;
            if (nm === 'chest|muscles|FMA34690' || nm === 'chest|muscles|FMA34691') return;
            if (nm === 'upperarm|muscles|FMA37684' || nm === 'upperarm|muscles|FMA37685') return;
            if (nm === 'upperarm|muscles|FMA37665' || nm === 'upperarm|muscles|FMA37666') return;
            if (nm === 'upperarm|muscles|FMA37686' || nm === 'upperarm|muscles|FMA37687') return;
            const m = new T.Mesh(mesh.geometry, mats[layer]);
            /* شرائح العضد والصدر بتمد فوق خط الكتف كأطراف مدببة: بنقصّها عند خط الكتف */
            if (layer === 'muscle' && (id === 'upperarm' || id === 'chest')) {
              const g2 = mesh.geometry.clone();
              g2.computeBoundingBox();
              const bb2 = g2.boundingBox;
              const cx2 = (bb2.min.x + bb2.max.x) / 2, cz2 = (bb2.min.z + bb2.max.z) / 2;
              const pa = g2.attributes.position;
              let cut = false;
              for (let i = 0; i < pa.count; i++) {
                const vy = pa.getY(i);
                const yS = id === 'upperarm' ? 0.420 : 0.440;
                const yC = id === 'upperarm' ? 0.462 : 0.478;
                if (vy > yS) {
                  /* بنضيّق الطرف اللي فوق خط الكتف بدل ما نقصّه بمسطرة: الطرف المدبب بيرجع لجوه */
                  const t = Math.min(1, (vy - yS) / (0.534 - yS));
                  const k = 1 - 0.95 * t;
                  pa.setX(i, cx2 + (pa.getX(i) - cx2) * k);
                  pa.setZ(i, cz2 + (pa.getZ(i) - cz2) * k);
                  if (vy > yC) pa.setY(i, yC);
                  cut = true;
                }
              }
              if (cut) { pa.needsUpdate = true; g2.computeVertexNormals(); m.geometry = g2; }
            }
            /* العضلة القصية الترقوية الحلمية بتطلع فوق الفك كشريطين، مكانها عمود الرقبة */
            if (nm === 'neck|muscles|FMA13408' || nm === 'neck|muscles|FMA13409') m.visible = false;
            m.userData.part = id;
            lg.add(m);
          });
          rg.add(lg);
          if (lg.children.length) objs[layer] = lg;
        });
        /* الرأس: مفيش عضلات ليه في البيانات، فبنعرض كتلة رأس ورقبة واحدة ناعمة بدل جمجمة معلّقة */
        if (id === 'head' && bb.head && bb.head.hasB) {
          const hb = bb.head.bone, hs = hb.getSize(new T.Vector3()), hc = hb.getCenter(new T.Vector3());
          const skullCY = hc.y - hs.y * 0.14;
          const RX = hs.x * 0.50, RZ = hs.z * 0.58;
          const nb = unionB(['neck'], 'M');
          const nsz = nb ? nb.getSize(new T.Vector3()) : null;
          const topY = skullCY + hs.y * 0.57;
          const jawY = skullCY - hs.y * 0.34;
          const botY = jawY - hs.y * 0.13;
          const H = Math.max(topY - botY, 0.001);
          const neckR = 0.52;
          const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
          const pts = [];
          const N = 26;
          for (let i = 0; i <= N; i++) {
            const y = botY + (i / N) * H;
            const dy = (y - skullCY) / (hs.y * 0.60);
            const rs = dy >= 1 ? 0 : Math.sqrt(Math.max(0, 1 - dy * dy));
            const w = ss(jawY - hs.y * 0.06, jawY + hs.y * 0.30, y);
            const r = neckR * (1 - w) + Math.max(rs, neckR * 0.99) * w;
            pts.push(new T.Vector2(Math.max(r, 0.015), y - botY));
          }
          const skinG = new T.Group();
          const form = new T.Mesh(new T.LatheGeometry(pts, 48), mats.skin);
          form.scale.set(RX, 1, RZ);
          form.position.set(hc.x, botY, hc.z);
          form.userData.part = id;
          skinG.add(form);
          skinG.userData.part = id;
          rg.add(skinG);
          objs.skin = skinG;
          headM = { hs, hc, botY, topY, jawY };
          /* الجمجمة الحقيقية في طبقة العظام: مسح NIH 3D برخصة CC BY 4.0 (تفاصيل في NOTICE.txt) */
          if (skullGeo) {
            const sk = new T.Group();
            sk.userData.part = id;
            const geo = skullGeo.clone();
            if (!geo.attributes.normal) geo.computeVertexNormals();
            const sm = new T.Mesh(geo, mats.bone);
            sm.userData.part = id;
            sm.scale.setScalar(hs.y * 0.99);
            sm.position.set(hc.x, hc.y, hc.z);
            sk.add(sm);
            rg.add(sk);
            objs.bone = sk;
          }
        }
        group.add(rg);
        const r = REGIONS[id];
        parts[id] = {
          id, label: r.ar, muscleName: r.muscle, boneName: r.bone,
          layer: objs.bone ? 'bone' : (objs.muscle ? 'muscle' : 'skin'),
          objs: { skin: objs.skin || null, muscle: objs.muscle || null, bone: objs.bone || null },
          layerOrder: objs.skin ? ['skin'] : (objs.muscle && objs.bone ? ['muscle', 'bone'] : [objs.muscle ? 'muscle' : 'bone'])
        };
        /* الرأس: جمجمة في طبقة العظام، والشكل الناعم في طبقة العضلات */
        /* الرأس: نفس الجمجمة الحقيقية في الطبقتين، مفيش رأس جلد */
        if (id === 'head') parts[id].byLayer = { muscle: 'bone', bone: 'bone' };
        Object.keys(objs).forEach((k) => { objs[k].visible = (k === parts[id].layer); });
        /* المنطقة اللي مفيهاش عضلات كفاية (الكف والقدم) بتتعرض عظم في طبقة العضلات */
        const mB = bb[id] && bb[id].hasM ? bb[id].muscle.getSize(new T.Vector3()) : null;
        const bB = bb[id] && bb[id].hasB ? bb[id].bone.getSize(new T.Vector3()) : null;
        const mV = mB ? mB.x * mB.y * mB.z : 0;
        const bV = bB ? bB.x * bB.y * bB.z : 0;
        parts[id].muscleThin = !mV || (bV && mV < bV * 0.35);
        parts[id].keepBone = false;
        const a = meta[id];
        if (a) model.labels.push({ p: [0, (a.min[1] + a.max[1]) / 2, 0], n: [0, 0, 1], text: r.ar, part: id, _y: (a.min[1] + a.max[1]) / 2 });
      });
      /* حشو الأنسجة العميقة: يسدّ فراغ خط منتصف البطن والرقبة من غير ما يبان ككيس */
      const tb = bb.abdomen && bb.abdomen.hasM ? bb.abdomen.muscle : null;
      if (tb) {
        const ts = tb.getSize(new T.Vector3()), tc = tb.getCenter(new T.Vector3());
        const m = new T.Mesh(new T.SphereGeometry(1, 40, 28), mats.belly);
        m.scale.set(ts.x * 0.46, ts.y * 0.62, ts.z * 0.42);
        m.position.set(tc.x, tc.y - ts.y * 0.02, tc.z - ts.z * 0.06);
        m.userData.part = 'abdomen';
        if (parts.abdomen && parts.abdomen.objs.muscle) parts.abdomen.objs.muscle.add(m);
        else group.add(m);
      }
      /* الرقبة: عمود عضلي ناعم من أعلى الصدر لحد الفك، بدل الشريطين الطايرين */
      const nb2 = unionB(['neck'], 'M');
      if (nb2) {
        const ns = nb2.getSize(new T.Vector3()), nc = nb2.getCenter(new T.Vector3());
        const y0 = nb2.min.y - ns.y * 0.04;
        const y1 = headM ? headM.botY + headM.hs.y * 0.20 : nb2.max.y + ns.y * 0.06;
        const h = Math.max(y1 - y0, 0.001);
        const m = new T.Mesh(new T.CylinderGeometry(1.25, 1.06, 1, 32), mats.muscle);
        m.scale.set(ns.x * 0.36, h, ns.z * 0.46);
        m.position.set(nc.x, y0 + h / 2, nc.z);
        m.userData.part = 'neck';
        if (parts.neck && parts.neck.objs.muscle) parts.neck.objs.muscle.add(m);
        else group.add(m);
      }
      /* حشو العانة: يسدّ الفتحة بين أعلى الفخذين */
      const pvB = unionB(['pelvis'], 'M');
      if (pvB && parts.pelvis && parts.pelvis.objs.muscle) {
        const ps = pvB.getSize(new T.Vector3());
        const m = new T.Mesh(new T.SphereGeometry(1, 24, 18), mats.belly);
        m.scale.set(ps.x * 0.30, ps.y * 0.34, ps.z * 0.42);
        m.position.set(0, pvB.min.y + ps.y * 0.10, pvB.min.z + ps.z * 0.55);
        m.userData.part = 'pelvis';
        parts.pelvis.objs.muscle.add(m);
      }
      /* تكبير بسيط لكل شريحة عضلية حوالين مركزها: الأشرطة الرقيقة بتبقى كتلة من غير ما تخرج عن شكلها */
      Object.keys(parts).forEach((id) => {
        const p = parts[id];
        if (!p.objs.muscle) return;
        const extra = [];
        p.objs.muscle.children.forEach((mm) => {
          if (mm.userData.fill) return;
          if (mm.scale.x !== 1 || mm.scale.y !== 1 || mm.scale.z !== 1) return;
          const g = mm.geometry;
          if (!g.boundingBox) g.computeBoundingBox();
          const c = g.boundingBox.getCenter(new T.Vector3());
          const s = 1.16;
          const cl = new T.Mesh(g, mats.belly);
          cl.scale.setScalar(s);
          cl.position.set(c.x * (1 - s), c.y * (1 - s), c.z * (1 - s));
          cl.userData.part = id;
          cl.userData.fill = true;
          extra.push(cl);
        });
        extra.forEach((c) => p.objs.muscle.add(c));
      });

      /* ظل تلامس ناعم تحت القدمين بدل ظل حقيقي (تكلفته على الموبايل مش مستحقة) */
      const fb = unionB(['foot'], 'B');
      if (fb) {
        const fsz = fb.getSize(new T.Vector3()), fc = fb.getCenter(new T.Vector3());
        const cv = document.createElement('canvas'); cv.width = cv.height = 128;
        const c2 = cv.getContext('2d');
        const grd = c2.createRadialGradient(64, 64, 2, 64, 64, 62);
        grd.addColorStop(0, 'rgba(0,0,0,0.5)');
        grd.addColorStop(0.5, 'rgba(0,0,0,0.22)');
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        c2.fillStyle = grd; c2.fillRect(0, 0, 128, 128);
        const tex = new T.CanvasTexture(cv);
        const pl = new T.Mesh(
          new T.PlaneGeometry(Math.max(fsz.x, 0.1) * 2.4, Math.max(fsz.z, 0.1) * 3.2),
          new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.85 })
        );
        pl.rotation.x = -Math.PI / 2;
        pl.position.set(fc.x, fb.min.y - 0.004, fc.z);
        pl.renderOrder = 2;
        group.add(pl);
      }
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
