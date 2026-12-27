/* =====================================================================
   bio/bio3d.js — محرك العرض ثلاثي الأبعاد لمختبر الأحياء
   مفيش أي مكتبة تانية: three.js بس، بتتحمّل لما القسم يقرّب من الشاشة.
   ===================================================================== */
const THREE_URL = './three.module.min.js';
let threePromise = null;
const loadThree = () => (threePromise || (threePromise = import(THREE_URL)));

const CAM_FOV = 34;

class Viewer {
  constructor(root) {
    this.root = root;
    this.kind = root.dataset.bio3d || 'body';
    this.host = root.querySelector('[data-stage-canvas]') || root;
    this.labelLayer = root.querySelector('[data-stage-labels]');
    this.loading = root.querySelector('[data-stage-loading]');
    this.hint = root.querySelector('.bio-stage__hint');
    const roSel = root.dataset.readout;
    this.readout = roSel ? document.querySelector(roSel) : null;
    this.labels = [];
    this.parts = {};
    this.model = null;
    this.activeId = null;
    this.visible = false;
    this.ready = false;
    this.dirty = true;
    this.rotY = -0.18;
    this.rotX = 0.06;
    this.dist = 3;
    this.baseDist = 3;
    this.auto = true;
    this.idleAt = performance.now();
    this.pointers = new Map();
    this.lastMove = 0;
    this.moved = 0;
  }

  async init() {
    if (this.ready) return;
    this.ready = true;
    const T = await loadThree();
    this.T = T;
    const w = this.host.clientWidth || 320;
    const h = this.host.clientHeight || 400;

    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(CAM_FOV, w / h, 0.1, 100);
    this.camera.position.set(0, 0, this.dist);

    this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.prCap = Math.min(window.devicePixelRatio || 1, 2);
    this.prNow = this.prCap;
    this.avgMs = 16;
    this.frames = 0;
    this.renderer.setPixelRatio(this.prNow);
    this.renderer.setSize(w, h, false);
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.host.appendChild(this.renderer.domElement);

    this.hemi = new T.HemisphereLight(0xFFF2E2, 0x2A3318, 1.15);
    this.scene.add(this.hemi);
    this.key = new T.DirectionalLight(0xFFF4E8, 2.1);
    this.key.position.set(2.4, 3.2, 3.4);
    this.scene.add(this.key);
    this.fill = new T.DirectionalLight(0x9FB8FF, 0.85);
    this.fill.position.set(-3, 0.6, 1.6);
    this.scene.add(this.fill);
    this.rim = new T.DirectionalLight(0xFFD7AE, 0.9);
    this.rim.position.set(0, -1.6, -3.2);
    this.scene.add(this.rim);

    this.raycaster = new T.Raycaster();
    this.ndc = new T.Vector2();

    this.setModel(this.kind);
    this.bindControls();
    this.resize();

    if (this.loading) this.loading.classList.add('is-off');
    this.loop();
  }

  setModel(kind) {
    const T = this.T;
    if (this.model) {
      this.scene.remove(this.model.group);
      disposeTree(this.model.group);
    }
    this.kind = kind;
    this.root.dataset.bio3d = kind;
    /* إضاءة الاستوديو للجسم: مفتاح دافي + تعبئة باردة + ضوء حافة قوي */
    const L = (kind === 'body')
      ? { hemi: 0.30, key: 2.7, fill: 0.85, rim: 1.9 }
      : { hemi: 1.15, key: 2.1, fill: 0.85, rim: 0.9 };
    if (this.hemi) {
      this.hemi.intensity = L.hemi;
      this.key.intensity = L.key;
      this.fill.intensity = L.fill;
      this.rim.intensity = L.rim;
    }
    const builder = MODELS[kind] || MODELS.body;
    this.model = builder(T);
    this.scene.add(this.model.group);
    this.parts = this.model.parts || {};
    this.activeId = null;
    const ready = () => {
      this.parts = this.model.parts || {};
      if (this.model.rotY0 !== undefined) this.rotY = this.model.rotY0;
      this.buildLabels();
      this.fit();
      if (this.readout) updateReadout(this.readout, null, this.kind);
      this.dirty = true;
    };
    if (this.model.pending) this.model.onReady = ready; else ready();
  }

  buildLabels() {
    const layer = this.labelLayer;
    if (!layer) return;
    layer.textContent = '';
    this.labels = (this.model.labels || []).map((spec) => {
      const el = document.createElement('span');
      el.className = 'bio-label';
      el.textContent = spec.text;
      layer.appendChild(el);
      /* اتجاه ظهور الاسم: ناحية الجزء + ميل ناحية الكاميرا، فالأسماء اللي ورا الجسم تختفي */
      const n = new this.T.Vector3(spec.n[0], spec.n[1], spec.n[2] + 1.25).normalize();
      return { el, pos: new this.T.Vector3(spec.p[0], spec.p[1], spec.p[2]), n, part: spec.part || null };
    });
  }

  fit() {
    const T = this.T;
    const box = new T.Box3().setFromObject(this.model.group);
    const size = box.getSize(new T.Vector3());
    const center = box.getCenter(new T.Vector3());
    this.model.group.position.sub(center);
    const aspect = (this.host.clientWidth || 320) / (this.host.clientHeight || 400);
    const vFov = (CAM_FOV * Math.PI) / 180;
    const distV = size.y / 2 / Math.tan(vFov / 2);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const distH = size.x / 2 / Math.tan(hFov / 2);
    this.baseDist = Math.max(distV, distH) * (this.model.fit || 1.3);

    this.dist = this.baseDist;
    this.camera.position.z = this.baseDist;
    this.minDist = this.baseDist * 0.55;
    this.maxDist = this.baseDist * 1.75;
    this.dirty = true;
  }

  resize() {
    if (!this.renderer) return;
    const w = this.host.clientWidth || 320;
    const h = this.host.clientHeight || 400;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  bindControls() {
    const el = this.root;
    const stage = this.root.closest('.bio-stage') || el;
    const onDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.moved = 0;
      this.lastMove = performance.now();
      this.auto = false;
      stage.classList.add('is-grabbing');
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
    };
    const onMove = (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (this.pointers.size === 1) {
        this.rotY += dx * 0.008;
        this.rotX = Math.max(-1.1, Math.min(1.1, this.rotX + dy * 0.006));
      } else if (this.pointers.size === 2) {
        const pts = [...this.pointers.values()];
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this.pinch) {
          this.dist = clamp(this.dist * (this.pinch / Math.max(1, d)), this.minDist, this.maxDist);
          this.rotX = Math.max(-1.1, Math.min(1.1, this.rotX + dy * 0.004));
        }
        this.pinch = d;
      }
      this.moved += Math.abs(dx) + Math.abs(dy);
      this.lastMove = performance.now();
      this.dirty = true;
    };
    const onUp = (e) => {
      const wasSingle = this.pointers.size === 1;
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this.pinch = 0;
      stage.classList.remove('is-grabbing');
      if (!wasSingle) return;
      const quick = performance.now() - this.lastMove < 700;
      if (this.moved < 9 && quick) this.pick(e);
      this.idleAt = performance.now();
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.auto = false;
      this.dist = clamp(this.dist * (1 + Math.sign(e.deltaY) * 0.08), this.minDist, this.maxDist);
      this.idleAt = performance.now();
      this.dirty = true;
    }, { passive: false });
    el.addEventListener('dblclick', () => { this.rotY = -0.18; this.rotX = 0.06; this.dist = this.baseDist; this.dirty = true; });

    if ('ResizeObserver' in window) {
      this.ro = new ResizeObserver(() => { this.resize(); this.fit(); });
      this.ro.observe(this.host);
    }
  }

  pick(e) {
    if (!this.model || !this.model.parts) return;
    const rect = this.root.getBoundingClientRect();
    this.ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.model.group.children, true);
    if (!hits.length) return;
    let id = null;
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.part) o = o.parent;
      if (o && o.userData.part) { id = o.userData.part; break; }
    }
    if (!id || !this.parts[id]) return;
    this.cycle(id);
  }

  cycle(id) {
    /* اللمس بيعلّم المنطقة ويقرا اسمها بس — الطبقة بتتغيّر من الأزرار فوق */
    const p = this.parts[id];
    if (!p) return;
    this.activeId = id;
    this.dirty = true;
    if (this.root.closest('.bio-stage')) this.root.closest('.bio-stage').classList.add('is-touched');
    if (this.readout) updateReadout(this.readout, p, this.kind);
    this.labels.forEach((l) => l.el.classList.toggle('is-hot', l.part === id));
  }

  setLayer(id, layer) {
    const p = this.parts[id];
    if (!p) return;
    if (!p.objs[layer]) layer = (p.layerOrder && p.layerOrder[0]) || layer;
    p.layer = layer;
    for (const k of ['skin', 'muscle', 'bone']) {
      if (!p.objs[k]) continue;
      p.objs[k].visible = (k === layer) || (k === 'bone' && p.keepBone);
    }
    this.activeId = id;
    this.dirty = true;
    if (this.root.closest('.bio-stage')) this.root.closest('.bio-stage').classList.add('is-touched');
    if (this.readout) updateReadout(this.readout, p, this.kind);
    this.labels.forEach((l) => l.el.classList.toggle('is-hot', l.part === id));
  }

  setAllLayers(layer) {
    /* طبقة واحدة نضيفة في المرة: عظام، أو عضلات، أو جلد — مفيش خلط */
    this.mode = layer;
    Object.keys(this.parts).forEach((id) => {
      const p = this.parts[id];
      let want = layer;
      /* في طبقة العضلات: المنطقة اللي مفيهاش عضلات بتعرض عظمها بدل فراغ */
      if (layer === 'muscle' && p.muscleThin && p.objs.bone) want = 'bone';
      /* الرأس: عظم في طبقة العظام، وشكل ناعم في طبقة العضلات */
      if (p.byLayer && p.byLayer[layer]) want = p.byLayer[layer];
      if (!p.objs[want]) want = p.objs.bone ? 'bone' : (p.objs.muscle ? 'muscle' : 'skin');
      p.layer = want;
      for (const k of ['skin', 'muscle', 'bone']) {
        if (p.objs[k]) p.objs[k].visible = (k === want);
      }
    });
    this.dirty = true;
  }

  loop() {
    const T = this.T;
    const tick = () => {
      this.raf = requestAnimationFrame(tick);
      if (!this.visible || document.hidden) return;
      const now = performance.now();
      if (this.lastFrame) {
        const dt = now - this.lastFrame;
        if (dt < 200) this.avgMs = this.avgMs * 0.92 + dt * 0.08;
        this.frames++;
        /* قرار الدقة على حسب الزمن الحقيقي: لو الشاشة بتتعب نقلّل البكسل */
        if (this.frames % 90 === 0 && this.renderer) {
          if (this.avgMs > 26 && this.prNow > 1.2) {
            this.prNow = Math.max(1.2, this.prNow - 0.4);
            this.renderer.setPixelRatio(this.prNow);
            this.resize();
          } else if (this.avgMs < 11 && this.prNow < this.prCap) {
            this.prNow = Math.min(this.prCap, this.prNow + 0.4);
            this.renderer.setPixelRatio(this.prNow);
            this.resize();
          }
        }
      }
      this.lastFrame = now;
      if (this.auto && now - this.idleAt > 3600) this.rotY += 0.0032;
      if (this.model) {
        this.model.group.rotation.y = this.rotY;
        this.model.group.rotation.x = this.rotX;
        if (this.model.spin) this.model.spin(this.model.group, now);
      }
      this.camera.position.z += (this.dist - this.camera.position.z) * 0.18;
      this.camera.lookAt(0, 0, 0);
      this.renderer.render(this.scene, this.camera);
      this.updateLabels();
    };
    tick();
  }

  updateLabels() {
    if (!this.labels.length || !this.model) return;
    const T = this.T;
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    const camPos = this.camera.position;
    const v = new T.Vector3();
    const n = new T.Vector3();
    const q = this.model.group.quaternion;
    for (const l of this.labels) {
      v.copy(l.pos).applyMatrix4(this.model.group.matrixWorld);
      n.copy(l.n).applyQuaternion(q);
      const toCam = camPos.clone().sub(v).normalize();
      const facing = n.dot(toCam);
      v.project(this.camera);
      const on = facing > 0.1 && v.z < 1;
      l.el.classList.toggle('is-vis', on);
      l.el.style.opacity = on ? '1' : '0';
      if (!on) continue;
      l.el.style.transform = `translate(-50%,-50%) translate(${((v.x + 1) / 2) * w}px, ${((-v.y + 1) / 2) * h}px)`;
    }
  }
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function disposeTree(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
      else o.material.dispose();
    }
  });
}

function updateReadout(el, part, kind) {
  const cells = el.querySelectorAll('[data-ro]');
  if (!part) {
    cells.forEach((c) => c.classList.remove('is-active'));
    const a = el.querySelector('[data-ro="region"] b');
    const b = el.querySelector('[data-ro="muscle"] b');
    const c = el.querySelector('[data-ro="bone"] b');
    if (a) a.textContent = kind === 'body' ? 'دوس على أي منطقة' : '—';
    if (b) b.textContent = '—';
    if (c) c.textContent = '—';
    return;
  }
  const label = { region: part.label, muscle: part.muscle, bone: part.bone };
  cells.forEach((c) => {
    const k = c.dataset.ro;
    const b = c.querySelector('b');
    if (b) b.textContent = label[k] || '—';
    c.classList.toggle('is-active', k === part.layer);
  });
}

/* ------------------------- التشغيل ------------------------- */
const MODELS = {};
const instances = [];

async function boot() {
  const { buildCell, buildDNA } = await import('./bio-models3.js');
  const { makeBody, makeHeart, loadGLB } = await import('./bio-real.js');
  const u = (f) => new URL(f, import.meta.url).href;
  const bodyP = loadGLB(u('./body.glb'));
  const skullP = loadGLB(u('./skull.glb')).catch(() => null);
  const heartP = loadGLB(u('./heart.glb'));
  const bodyMeta = fetch(u('./body-regions.json')).then((r) => r.json());
  const heartMeta = fetch(u('./heart-parts.json')).then((r) => r.json());
  MODELS.cell = buildCell;
  MODELS.dna = buildDNA;
  MODELS.body = makeBody(null, bodyP, bodyMeta, skullP);
  MODELS.heart = makeHeart(null, heartP, heartMeta);

  document.querySelectorAll('[data-bio3d]').forEach((root) => {
    const v = new Viewer(root);
    instances.push(v);
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        v.visible = en.isIntersecting;
        if (en.isIntersecting && !v.ready) v.init();
        if (en.isIntersecting) v.idleAt = performance.now();
      });
    }, { rootMargin: '320px 0px' });
    io.observe(root.closest('.bio-stage') || root);
  });

  document.querySelectorAll('[data-bio-set]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const stageRoot = document.querySelector(btn.dataset.target || '#bio-body');
      const v = instances.find((x) => stageRoot && (x.root === stageRoot || stageRoot.contains(x.root)));
      if (!v) return;
      const grp = btn.parentElement;
      grp.querySelectorAll('[data-bio-set]').forEach((b) => b.classList.toggle('is-on', b === btn));
      v.setAllLayers(btn.dataset.bioSet);
    });
  });

  document.querySelectorAll('[data-bio-model]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const stage = document.querySelector(btn.dataset.target);
      const v = instances.find((x) => stage && (x.root === stage || stage.contains(x.root)));
      if (!v) return;
      btn.parentElement.querySelectorAll('[data-bio-model]').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      v.setModel(btn.dataset.bioModel);
      v.rotY = -0.18; v.rotX = 0.06;
    });
  });

  document.querySelectorAll('[data-bio-labels-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const stage = document.querySelector(btn.dataset.bioLabelsToggle);
      if (!stage) return;
      const off = stage.classList.toggle('labels-off');
      btn.setAttribute('aria-pressed', off ? 'false' : 'true');
      stage.querySelectorAll('.bio-label').forEach((l) => { if (off) l.classList.remove('is-vis'); });
      if (off) {
        const v = instances.find((x) => stage.contains(x.root));
        if (v) v.labels = [];
      } else {
        const v = instances.find((x) => stage.contains(x.root));
        if (v && v.model) v.buildLabels();
      }
    });
  });

  if (document.readyState !== 'complete') window.addEventListener('load', () => instances.forEach((v) => v.resize()));
  window.addEventListener('orientationchange', () => setTimeout(() => instances.forEach((v) => { v.resize(); v.fit(); }), 260));
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
