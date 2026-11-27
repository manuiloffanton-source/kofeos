import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import {
  beanGeometry, cherryGeometry, cinnamonGeometry, cupDecalGeometry, cupGeometry, CUP_SURFACE_Y, CUP_BOTTOM_Y,
  dropGeometry, handleGeometry, innerRadiusAt, leafGeometry, marshmallowGeometry, pineNutGeometry, puckGeometry,
  saucerGeometry, SAUCER_TOP, stemCurveGeometry,
} from './geometry';
import { dotTexture, gradientData, gradientMap, latteTexture, logoTexture, noiseTexture, shadowTexture, type ArtKind } from './textures';
import { buildChoreo, clamp01, lerp, menuF, smooth, type Choreo } from './choreo';
import { steamMaterial, particleMaterial, sparksMaterial } from './shaders';

export type Quality = { high: boolean; dpr: number; particles: number; beans: number; reduced: boolean };

type Bean = {
  mesh: THREE.Mesh;
  hero: THREE.Vector3;
  far: THREE.Vector3;
  fin: THREE.Vector3;
  finRot: THREE.Euler;
  spin: THREE.Vector3;
  phase: number;
  delay: number;
};

type Part = { g: THREE.Group; off: THREE.Vector3; rot: THREE.Euler; d: number; arc: number; scaleIn?: boolean };

type MenuItem = { group: THREE.Group; garnish: THREE.Group; garnishItems: THREE.Object3D[]; kind: ArtKind };

export type Anchor = { id: string; x: number; y: number; v: number };

const DRINK_KINDS: ArtKind[] = ['rosetta', 'heart', 'raf', 'tulip', 'crema', 'cocoa'];
const DRINK_RIM = ['#FFB070', '#FF9A4A', '#C9B6FF', '#C8E28A', '#FF5A5A', '#FFB070'];
const DRINK_LIQ = ['#2B140C', '#2B140C', '#5A3A24', '#5E7A2E', '#1C0A06', '#3E1D10'];

export class Experience {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  q: Quality;
  tall = false;
  ch: Choreo;

  rig = new THREE.Group();
  parts: Record<string, Part> = {};
  surfCrema!: THREE.Mesh;
  surfArt!: THREE.Mesh;
  pucks!: THREE.Group;
  steam: THREE.Mesh[] = [];
  steamMat = steamMaterial();
  dripTrail!: THREE.Mesh;
  dripDrop!: THREE.Mesh;
  shadow!: THREE.Mesh;
  beans: Bean[] = [];
  heroBean!: THREE.Mesh;
  heroBeanMat!: THREE.MeshPhysicalMaterial;
  points!: THREE.Points;
  pMat = particleMaterial();
  sparks!: THREE.Points;
  sMat = sparksMaterial();
  items: MenuItem[] = [];
  key!: THREE.DirectionalLight;
  rim!: THREE.DirectionalLight;
  hemi!: THREE.HemisphereLight;
  anchors: Record<string, THREE.Object3D> = {};

  mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  intro = 1; // 0..1 time-based intro progress (set externally)
  time = 0;
  private tmpV = new THREE.Vector3();
  private tmpV2 = new THREE.Vector3();
  private camTgt = new THREE.Vector3();
  private rigPosBase = new THREE.Vector3();
  private w = 1;
  private h = 1;

  // shared resources
  private mats: Record<string, THREE.Material> = {};
  private geos: Record<string, THREE.BufferGeometry> = {};

  constructor(canvas: HTMLCanvasElement, q: Quality) {
    this.q = q;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: q.high, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
    this.ch = buildChoreo(false);
    this.buildEnv();
    this.buildLights();
    this.buildMaterials();
    this.buildRig();
    this.buildBeans();
    this.buildJourney();
    this.buildMenu();
    this.scene.add(this.rig);
  }

  /* ---------------- setup ---------------- */

  private buildEnv() {
    const env = new THREE.Scene();
    const room = new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: 0x1a0e09, side: THREE.BackSide }));
    env.add(room);
    const panel = (w: number, h: number, color: number, k: number, pos: [number, number, number]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(...pos);
      m.lookAt(0, 0, 0);
      env.add(m);
    };
    panel(10, 6, 0xfff0dc, 5.5, [-6, 9, 5]); // big softbox
    panel(1.6, 14, 0xffa060, 4.5, [11, 1, -4]); // caramel strip (rim)
    panel(1.2, 12, 0xffe2c4, 2.2, [-11, 0, -3]); // cool-warm strip left
    panel(8, 3, 0xffe9d2, 1.2, [0, 2, 12]); // front fill
    panel(14, 14, 0x3a2216, 0.6, [0, -12, 0]); // floor bounce
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(env, 0.035).texture;
    this.scene.environmentIntensity = 1.0;
    pmrem.dispose();
  }

  private buildLights() {
    this.key = new THREE.DirectionalLight(0xffe4c4, 2.0);
    this.key.position.set(-3, 5, 4);
    this.rim = new THREE.DirectionalLight(0xff9a4a, 2.6);
    this.rim.position.set(4, 2.5, -4);
    this.hemi = new THREE.HemisphereLight(0xfff1e0, 0x2a160f, 0.35);
    this.scene.add(this.key, this.rim, this.hemi);
  }

  private buildMaterials() {
    const noise = noiseTexture(128, 3);
    noise.repeat.set(6, 3);
    const { geo: cupGeo, info } = cupGeometry(this.q.high ? 72 : 48);
    this.geos.cup = cupGeo;
    const f = info.footV, r = info.rimV;
    const cupColor = gradientMap([
      [0, '#CDBBA2'], [f * 0.9, '#CDBBA2'], [f * 1.25, '#F2ECE3'], [r - 0.02, '#F4EEE6'],
      [r, '#FAF6F0'], [r + 0.04, '#EFE7DC'], [1, '#E9DFD2'],
    ]);
    const cupRough = gradientData([
      [0, '#C8C8C8'], [f * 0.9, '#C8C8C8'], [f * 1.25, '#2A2A2A'], [1, '#2E2E2E'],
    ]);
    this.mats.ceramic = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, map: cupColor, roughnessMap: cupRough, roughness: 1, metalness: 0,
      clearcoat: 0.9, clearcoatRoughness: 0.12, bumpMap: noise, bumpScale: 0.25, sheen: 0.2, sheenColor: new THREE.Color('#fff4e6'),
    });
    this.mats.handle = new THREE.MeshPhysicalMaterial({ color: '#F2ECE3', roughness: 0.18, clearcoat: 0.9, clearcoatRoughness: 0.12, bumpMap: noise, bumpScale: 0.2 });
    const { geo: sGeo, rimV } = saucerGeometry(this.q.high ? 72 : 48);
    this.geos.saucer = sGeo;
    const sColor = gradientMap([
      [0, '#CDBBA2'], [0.06, '#CDBBA2'], [0.1, '#F2ECE3'], [rimV - 0.035, '#F2ECE3'], [rimV - 0.02, '#5B2A22'],
      [rimV + 0.03, '#5B2A22'], [rimV + 0.045, '#F4EEE6'], [1, '#EDE5DA'],
    ]);
    const sRough = gradientData([[0, '#C8C8C8'], [0.06, '#C8C8C8'], [0.1, '#2A2A2A'], [1, '#2A2A2A']]);
    this.mats.saucer = new THREE.MeshPhysicalMaterial({ map: sColor, roughnessMap: sRough, roughness: 1, clearcoat: 0.9, clearcoatRoughness: 0.12, bumpMap: noise, bumpScale: 0.2 });
    this.mats.decal = new THREE.MeshPhysicalMaterial({
      map: logoTexture(), transparent: true, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1,
      polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false,
    });
    this.mats.coffee = new THREE.MeshPhysicalMaterial({
      color: '#522514', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06,
      emissive: new THREE.Color('#2d1106'), emissiveIntensity: 0.55, sheen: 0.35, sheenColor: new THREE.Color('#c8864b'),
    });
    this.mats.milk = new THREE.MeshPhysicalMaterial({ color: '#EFE3D2', roughness: 0.35, sheen: 0.6, sheenColor: new THREE.Color('#fff7ea'), emissive: new THREE.Color('#3a2a1a'), emissiveIntensity: 0.15 });
    this.mats.foamSide = new THREE.MeshPhysicalMaterial({ color: '#F4EADC', roughness: 0.85, bumpMap: noise, bumpScale: 1.2 });
    this.mats.beans = new THREE.MeshPhysicalMaterial({ color: '#4A2818', vertexColors: true, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.35, bumpMap: noise, bumpScale: 0.5 });
    this.mats.nut = new THREE.MeshPhysicalMaterial({ color: '#E7D2A8', roughness: 0.55, sheen: 0.5, sheenColor: new THREE.Color('#fff3d6'), bumpMap: noise, bumpScale: 0.4 });
    this.mats.syrup = new THREE.MeshPhysicalMaterial({ color: '#C9781F', roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.88, emissive: new THREE.Color('#7a3a08'), emissiveIntensity: 0.35 });
    this.mats.drip = new THREE.MeshPhysicalMaterial({ color: '#3A1A0C', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03 });
    this.geos.bean = beanGeometry(this.q.high ? 28 : 20);
    this.geos.nut = pineNutGeometry();
    this.geos.drop = dropGeometry();
    this.geos.decal = cupDecalGeometry();
    this.geos.handle = handleGeometry();
  }

  private latteMat(kind: ArtKind, size: number) {
    return new THREE.MeshPhysicalMaterial({ map: latteTexture(kind, size), roughness: 0.62, sheen: 0.4, sheenColor: new THREE.Color('#fff3e2'), transparent: true });
  }

  private makeCupSet(kind: ArtKind, artSize: number) {
    const g = new THREE.Group();
    const saucer = new THREE.Mesh(this.geos.saucer, this.mats.saucer);
    const cup = new THREE.Group();
    cup.position.y = SAUCER_TOP;
    cup.add(new THREE.Mesh(this.geos.cup, this.mats.ceramic));
    cup.add(new THREE.Mesh(this.geos.handle, this.mats.handle));
    cup.add(new THREE.Mesh(this.geos.decal, this.mats.decal));
    const rad = innerRadiusAt(CUP_SURFACE_Y) - 0.003;
    const surf = new THREE.Mesh(new THREE.CircleGeometry(rad, 56), this.latteMat(kind, artSize));
    surf.rotation.x = -Math.PI / 2;
    surf.position.y = CUP_SURFACE_Y;
    cup.add(surf);
    g.add(saucer, cup);
    return { g, saucer, cup, surf };
  }

  private buildRig() {
    const art = this.q.high ? 1024 : 512;
    // parts as groups so they can explode
    const mk = (name: string, off: [number, number, number], rot: [number, number, number], d: number, arc: number, scaleIn = false) => {
      const g = new THREE.Group();
      this.rig.add(g);
      this.parts[name] = { g, off: new THREE.Vector3(...off), rot: new THREE.Euler(...rot), d, arc, scaleIn };
      return g;
    };
    const saucerG = mk('saucer', [0, -0.62, 0], [0.22, 0, 0.12], 0, 0.15);
    const cupG = mk('cup', [0, -0.06, 0], [0, 0.7, 0], 0.04, -0.1);
    const espG = mk('esp', [0.16, 1.02, 0.14], [0.34, 0, -0.12], 0.1, 0.35);
    const milkG = mk('milk', [-0.1, 1.76, -0.05], [0.14, 0, 0.12], 0.18, -0.4);
    const foamG = mk('foam', [0.05, 2.42, 0.06], [0.28, 0, 0.06], 0.26, 0.3);
    const syrupG = mk('syrup', [-1.15, 1.48, 0.35], [0, 0, 0.26], 0.3, 0.5, true);
    const nutsG = mk('nuts', [0, 0, 0], [0, 0, 0], 0.34, 0, true);

    saucerG.add(new THREE.Mesh(this.geos.saucer, this.mats.saucer));
    const cupInner = new THREE.Group();
    cupInner.position.y = SAUCER_TOP;
    cupG.add(cupInner);
    cupInner.add(new THREE.Mesh(this.geos.cup, this.mats.ceramic));
    cupInner.add(new THREE.Mesh(this.geos.handle, this.mats.handle));
    cupInner.add(new THREE.Mesh(this.geos.decal, this.mats.decal));

    // liquid surface (crema + art)
    const rad = innerRadiusAt(CUP_SURFACE_Y) - 0.003;
    const cremaMat = this.latteMat('crema', 1024);
    cremaMat.transparent = false;
    this.surfCrema = new THREE.Mesh(new THREE.CircleGeometry(1, 96), cremaMat);
    this.surfCrema.rotation.x = -Math.PI / 2;
    this.surfArt = new THREE.Mesh(new THREE.CircleGeometry(rad, 96), this.latteMat('rosetta', art));
    this.surfArt.rotation.x = -Math.PI / 2;
    this.surfArt.position.y = CUP_SURFACE_Y + 0.002;
    cupInner.add(this.surfCrema, this.surfArt);

    // drip running down the wall + droplets on saucer
    const phi = 0.62;
    const trailCurve = new THREE.CatmullRomCurve3(
      [0.87, 0.78, 0.66, 0.54, 0.42].map((y) => {
        const r = (y > 0.84 ? 0.58 : 0.4 + (y - 0.17) * 0.27) + 0.004;
        const rr = Math.min(0.582, y > 0.6 ? 0.555 + (y - 0.6) * 0.09 : 0.475 + (y - 0.3) * 0.27) + 0.006;
        void r;
        return new THREE.Vector3(Math.sin(phi) * rr, y, Math.cos(phi) * rr);
      }),
    );
    this.dripTrail = new THREE.Mesh(new THREE.TubeGeometry(trailCurve, 40, 0.012, 10, false), this.mats.drip);
    this.dripDrop = new THREE.Mesh(this.geos.drop, this.mats.drip);
    this.dripDrop.scale.setScalar(0.028);
    cupInner.add(this.dripTrail, this.dripDrop);
    for (const [x, z, s] of [[0.66, 0.42, 0.03], [0.74, 0.3, 0.018], [-0.5, 0.62, 0.022]] as const) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), this.mats.drip);
      d.scale.set(s, s * 0.35, s);
      d.position.set(x, 0.085 + (Math.hypot(x, z) - 0.6) * 0.12, z);
      saucerG.add(d);
    }

    // exploded liquid pucks
    const crema = this.latteMat('crema', 512);
    crema.transparent = false;
    const foamTop = (this.surfArt.material as THREE.MeshPhysicalMaterial).clone();
    foamTop.transparent = false;
    const esp = new THREE.Mesh(puckGeometry(0.2, 0.44), [this.mats.coffee, crema, this.mats.coffee]);
    const milk = new THREE.Mesh(puckGeometry(0.42, 0.72), [this.mats.milk, this.mats.milk, this.mats.milk]);
    const foam = new THREE.Mesh(puckGeometry(0.72, CUP_SURFACE_Y), [this.mats.foamSide, foamTop, this.mats.foamSide]);
    for (const [g, m] of [[espG, esp], [milkG, milk], [foamG, foam]] as const) {
      m.position.y = SAUCER_TOP;
      g.add(m);
    }
    this.pucks = new THREE.Group();
    [esp, milk, foam].forEach((m) => (m.visible = false));
    this.pucks.userData.meshes = [esp, milk, foam];

    // syrup drop
    const drop = new THREE.Mesh(this.geos.drop, this.mats.syrup);
    drop.scale.setScalar(0.17);
    syrupG.add(drop);
    syrupG.userData.home = new THREE.Vector3(0, 0.7, 0);

    // pine nuts
    const nutPos: [number, number, number][] = [
      [0.95, 2.1, 0.2], [-0.75, 2.35, -0.25], [0.7, 1.35, 0.55], [-0.9, 0.95, 0.4], [1.05, 0.7, -0.35], [-0.35, 2.85, 0.3], [0.4, 2.95, -0.2],
    ];
    nutPos.forEach((p, i) => {
      const n = new THREE.Mesh(this.geos.nut, this.mats.nut);
      n.scale.setScalar(0.07);
      n.userData.target = new THREE.Vector3(...p);
      n.userData.spin = new THREE.Vector3(0.6 + i * 0.13, 0.9 - i * 0.07, 0.3);
      nutsG.add(n);
    });

    // steam (world space billboards)
    for (let i = 0; i < 2; i++) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.5), this.steamMat);
      s.userData.offset = i;
      s.renderOrder = 5;
      this.steam.push(s);
      this.scene.add(s);
    }

    // fake contact shadow
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity: 0.8 }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.shadow);

    // label anchors
    const anchor = (id: string, parent: THREE.Object3D, p: [number, number, number]) => {
      const o = new THREE.Object3D();
      o.position.set(...p);
      parent.add(o);
      this.anchors[id] = o;
    };
    anchor('foam', foamG, [0.5, 0.82, 0]);
    anchor('milk', milkG, [0.53, 0.62, 0]);
    anchor('esp', espG, [0.42, 0.33, 0]);
    anchor('syrup', syrupG, [0, 0, 0]);
    anchor('nuts', nutsG.children[1], [0, 0, 0]);
    anchor('cup', cupG, [-0.58, 0.5, 0]);
    anchor('saucer', saucerG, [-0.95, 0.1, 0]);
    // macro anchors
    anchor('m-foam', cupInner, [0.2, CUP_SURFACE_Y, 0.1]);
    anchor('m-logo', cupInner, [0.2, 0.62, 0.55]);
    anchor('m-drip', cupInner, [Math.sin(phi) * 0.5, 0.42, Math.cos(phi) * 0.5]);
  }

  private buildBeans() {
    const slots: [number, number, number][] = [
      [-0.95, 0.5, 0.75], [1.35, 1.25, -0.4], [-1.6, 1.35, -0.9], [1.9, 0.1, 0.3], [-2.1, -0.15, 0.1],
      [0.95, -0.42, 1.1], [-1.25, -0.45, 1.2], [2.4, 1.6, -1.6], [-2.6, 1.9, -1.8], [0.3, 1.75, -1.2],
      [-0.4, -0.55, -1.0], [2.8, -0.6, -0.8], [-3.0, 0.7, -2.4], [1.6, 2.2, -2.6],
    ];
    const n = Math.min(this.q.beans, slots.length);
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(this.geos.bean, this.mats.beans);
      mesh.scale.setScalar(0.085);
      const s = slots[i];
      const a = -0.55 * Math.PI + (i / n) * 2.1 * Math.PI;
      const rr = 1.3 + (i % 3) * 0.3;
      const floating = i % 4 === 1;
      const fin = new THREE.Vector3(Math.cos(a) * rr, floating ? 0.55 + (i % 3) * 0.35 : -0.08 + Math.sin(i) * 0.04, Math.sin(a) * rr * 0.75);
      const dir = new THREE.Vector3(s[0], s[1] - 0.4, s[2] + 1.5).normalize();
      this.beans.push({
        mesh,
        hero: new THREE.Vector3(...s),
        far: dir.multiplyScalar(9).add(new THREE.Vector3(0, 0, -4)),
        fin,
        finRot: new THREE.Euler(floating ? i : Math.PI / 2 * 0.92, i * 1.3, floating ? i * 0.7 : (i * 2.1) % 3),
        spin: new THREE.Vector3(0.2 + (i % 5) * 0.07, 0.3 + (i % 3) * 0.1, 0.1 + (i % 4) * 0.05),
        phase: i * 1.37,
        delay: (i / n) * 0.22,
      });
      this.scene.add(mesh);
    }
  }

  private buildJourney() {
    this.heroBeanMat = new THREE.MeshPhysicalMaterial({
      color: '#8F9467', vertexColors: true, roughness: 0.6, clearcoat: 0.3, clearcoatRoughness: 0.5,
      bumpMap: (this.mats.beans as THREE.MeshPhysicalMaterial).bumpMap, bumpScale: 0.35, emissive: new THREE.Color('#ff4a10'), emissiveIntensity: 0,
    });
    const geo = beanGeometry(this.q.high ? 56 : 36);
    this.heroBean = new THREE.Mesh(geo, this.heroBeanMat);
    this.heroBean.scale.setScalar(0.38);
    this.heroBean.position.set(0, 2.2, 0);
    this.heroBean.visible = false;
    this.scene.add(this.heroBean);

    // particles sampled on bean surface
    const N = this.q.particles;
    const sampler = new MeshSurfaceSampler(new THREE.Mesh(geo)).build();
    const aA = new Float32Array(N * 3), aB = new Float32Array(N * 3), aC = new Float32Array(N * 3), aE = new Float32Array(N * 3);
    const aR = new Float32Array(N * 4);
    const p = new THREE.Vector3();
    const surfaceY = -0.05 + SAUCER_TOP + CUP_SURFACE_Y;
    for (let i = 0; i < N; i++) {
      sampler.sample(p);
      aA.set([p.x, p.y, p.z], i * 3);
      // cloud: flattened torus-ish swirl around bean
      const a = Math.random() * Math.PI * 2;
      const rr = 0.35 + Math.pow(Math.random(), 0.7) * 0.85;
      aB.set([Math.cos(a) * rr, (Math.random() - 0.5) * 0.55 * (1.3 - rr * 0.5), Math.sin(a) * rr], i * 3);
      // organic conical mound of freshly ground coffee + wispy surrounding grains
      const pa = Math.random() * Math.PI * 2;
      const isWisp = Math.random() < 0.16;
      const pr = isWisp ? 0.34 + Math.random() * 0.28 : Math.pow(Math.random(), 0.72) * 0.38;
      const dome = isWisp ? (Math.random() - 0.3) * 0.18 : (1 - Math.min(1, pr / 0.38)) * 0.24;
      aC.set([Math.cos(pa) * pr, 1.98 + dome + (Math.random() - 0.5) * 0.045, Math.sin(pa) * pr], i * 3);
      // in-cup surface
      const ea = Math.random() * Math.PI * 2, er = Math.sqrt(Math.random()) * 0.5;
      aE.set([Math.cos(ea) * er, surfaceY + Math.random() * 0.01, Math.sin(ea) * er], i * 3);
      aR.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(aA, 3));
    g.setAttribute('aB', new THREE.BufferAttribute(aB, 3));
    g.setAttribute('aC', new THREE.BufferAttribute(aC, 3));
    g.setAttribute('aE', new THREE.BufferAttribute(aE, 3));
    g.setAttribute('aR', new THREE.BufferAttribute(aR, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 6);
    this.points = new THREE.Points(g, this.pMat);
    this.pMat.uniforms.uCupY.value = surfaceY;
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.renderOrder = 6;
    this.scene.add(this.points);

    // sparks
    const SN = this.q.high ? 260 : 140;
    const sg = new THREE.BufferGeometry();
    const sr = new Float32Array(SN * 4);
    for (let i = 0; i < SN * 4; i++) sr[i] = Math.random();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SN * 3), 3));
    sg.setAttribute('aR', new THREE.BufferAttribute(sr, 4));
    this.sMat.uniforms.uMap.value = dotTexture();
    this.sparks = new THREE.Points(sg, this.sMat);
    this.sparks.frustumCulled = false;
    this.sparks.visible = false;
    this.scene.add(this.sparks);
  }

  private buildGarnish(i: number): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    const ring = (count: number, make: (k: number) => THREE.Object3D) => {
      for (let k = 0; k < count; k++) {
        const o = make(k);
        const a = (k / count) * Math.PI * 2 + i;
        const r = 1.05 + (k % 3) * 0.22;
        o.userData.home = new THREE.Vector3(Math.cos(a) * r, 0.15 + ((k * 0.37) % 1) * 1.3, Math.sin(a) * r * 0.7);
        o.userData.spin = new THREE.Vector3(0.3 + (k % 4) * 0.12, 0.4 + (k % 3) * 0.15, 0.2);
        o.userData.phase = k * 1.7;
        out.push(o);
      }
    };
    if (i === 0) {
      ring(7, () => {
        const m = new THREE.Mesh(this.geos.nut, this.mats.nut);
        m.scale.setScalar(0.075);
        return m;
      });
    } else if (i === 1) {
      const cin = new THREE.MeshPhysicalMaterial({ color: '#7A3B1C', roughness: 0.8, bumpMap: (this.mats.beans as THREE.MeshPhysicalMaterial).bumpMap, bumpScale: 2, side: THREE.DoubleSide });
      const cg = cinnamonGeometry();
      ring(6, (k) => {
        if (k % 2 === 0) {
          const g = new THREE.Group();
          const a = new THREE.Mesh(cg, cin);
          const b = new THREE.Mesh(cg, cin);
          b.scale.setScalar(0.7);
          g.add(a, b);
          g.scale.setScalar(0.045);
          return g;
        }
        const m = new THREE.Mesh(this.geos.bean, this.mats.beans);
        m.scale.setScalar(0.085);
        return m;
      });
    } else if (i === 2) {
      const stemMat = new THREE.MeshStandardMaterial({ color: '#6F7A55', roughness: 0.8 });
      const budMat = new THREE.MeshPhysicalMaterial({ color: '#7C68B0', roughness: 0.6, sheen: 0.6, sheenColor: new THREE.Color('#d9ccff') });
      const budGeo = new THREE.SphereGeometry(1, 10, 8);
      ring(4, (k) => {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(stemCurveGeometry(1.4, 0.2 + k * 0.05, 0.018), stemMat));
        for (let b = 0; b < 16; b++) {
          const bud = new THREE.Mesh(budGeo, budMat);
          const yy = 0.75 + (b / 16) * 0.6;
          const a = b * 2.4;
          bud.position.set(0.16 + Math.cos(a) * 0.045, yy, Math.sin(a) * 0.045);
          bud.scale.set(0.035, 0.055, 0.035);
          g.add(bud);
        }
        g.scale.setScalar(0.55);
        return g;
      });
    } else if (i === 3) {
      const leafMat = new THREE.MeshPhysicalMaterial({ color: '#5E7F34', roughness: 0.45, clearcoat: 0.4, side: THREE.DoubleSide, sheen: 0.4, sheenColor: new THREE.Color('#d8f0a0') });
      const lg = leafGeometry();
      ring(6, () => {
        const m = new THREE.Mesh(lg, leafMat);
        m.scale.setScalar(0.16);
        return m;
      });
    } else if (i === 4) {
      const cm = new THREE.MeshPhysicalMaterial({ color: '#5A0B14', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.3, sheenColor: new THREE.Color('#ff6070') });
      const sm = new THREE.MeshStandardMaterial({ color: '#5C6B33', roughness: 0.7 });
      const cg = cherryGeometry();
      const stem = stemCurveGeometry(1.3, 0.35, 0.04);
      ring(5, () => {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(cg, cm));
        const s = new THREE.Mesh(stem, sm);
        s.position.y = 0.6;
        g.add(s);
        g.scale.setScalar(0.12);
        return g;
      });
    } else {
      const wm = new THREE.MeshPhysicalMaterial({ color: '#F7F0EA', roughness: 0.85, sheen: 0.8, sheenColor: new THREE.Color('#ffffff') });
      const pm = new THREE.MeshPhysicalMaterial({ color: '#F1C3CC', roughness: 0.85, sheen: 0.8, sheenColor: new THREE.Color('#ffffff') });
      const mg = marshmallowGeometry();
      ring(7, (k) => {
        const m = new THREE.Mesh(mg, k % 3 === 0 ? pm : wm);
        m.scale.setScalar(0.085);
        return m;
      });
    }
    return out;
  }

  private buildMenu() {
    const art = this.q.high ? 512 : 512;
    DRINK_KINDS.forEach((kind, i) => {
      let group: THREE.Group;
      if (i === 0) {
        group = this.rig;
      } else {
        const set = this.makeCupSet(kind, art);
        group = set.g;
        if (kind === 'cocoa') {
          const mg = marshmallowGeometry();
          const wm = new THREE.MeshPhysicalMaterial({ color: '#F7F0EA', roughness: 0.85 });
          [[0.12, 0.08], [-0.15, 0.1], [0.02, -0.2]].forEach(([x, z], k) => {
            const m = new THREE.Mesh(mg, wm);
            m.scale.set(0.09, 0.07, 0.09);
            m.position.set(x, CUP_SURFACE_Y + 0.02, z);
            m.rotation.set(0.3 * k, k, 0.2);
            set.cup.add(m);
          });
        }
        group.visible = false;
        this.scene.add(group);
      }
      const garnish = new THREE.Group();
      const garnishItems = this.buildGarnish(i);
      garnishItems.forEach((o) => garnish.add(o));
      garnish.visible = false;
      this.scene.add(garnish);
      this.items.push({ group, garnish, garnishItems, kind });
    });
  }

  /* ---------------- runtime ---------------- */

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    const tall = h > w * 1.05;
    if (tall !== this.tall) {
      this.tall = tall;
      this.ch = buildChoreo(tall);
    }
    this.renderer.setPixelRatio(this.q.dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.pMat.uniforms.uPR.value = this.q.dpr * (h / 900);
    this.sMat.uniforms.uPR.value = this.q.dpr * (h / 900);
  }

  setMouse(x: number, y: number) {
    this.mouse.x = x;
    this.mouse.y = y;
  }

  refreshLogo() {
    const mat = this.mats.decal as THREE.MeshPhysicalMaterial | undefined;
    if (!mat) return;
    mat.map?.dispose();
    mat.map = logoTexture();
    mat.needsUpdate = true;
  }

  update(t: number, dt: number) {
    const ch = this.ch;
    this.time += dt;
    const time = this.time;
    const reduced = this.q.reduced;
    const ms = 1 - Math.exp(-dt * 3.5);
    this.mouse.sx += (this.mouse.x - this.mouse.sx) * ms;
    this.mouse.sy += (this.mouse.y - this.mouse.sy) * ms;
    const intro = this.intro;
    const ie = 1 - Math.pow(1 - intro, 3);

    /* camera */
    ch.camPos(t, this.camera.position);
    ch.camTgt(t, this.camTgt);
    const par = reduced ? 0 : ch.parallax(t);
    this.camera.position.x += this.mouse.sx * 0.32 * par;
    this.camera.position.y += -this.mouse.sy * 0.18 * par;
    this.camera.position.z += (1 - ie) * 2.5;
    this.camera.lookAt(this.camTgt);
    const fov = ch.fov(t);
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }

    /* rig */
    const idle = reduced ? 0 : ch.idle(t);
    ch.rigPos(t, this.rigPosBase);
    this.rig.position.copy(this.rigPosBase);
    this.rig.position.y += Math.sin(time * 0.9) * 0.035 * idle;
    ch.rigRot(t, this.tmpV);
    this.rig.rotation.set(
      this.tmpV.x + Math.sin(time * 0.7) * 0.02 * idle + this.mouse.sy * 0.05 * idle,
      this.tmpV.y + this.mouse.sx * 0.12 * idle + (1 - ie) * 2.6,
      this.tmpV.z + Math.cos(time * 0.6) * 0.018 * idle,
    );
    this.rig.position.z += -(1 - ie) * 7;
    this.rig.position.y += -(1 - ie) * 0.6;

    // menu carousel
    const n = this.items.length;
    const inMenu = t >= 3.96 && t < 5;
    const f = menuF(t, n);
    const spacing = this.tall ? 2.0 : 3.3;
    const clonesIn = inMenu ? ch.clones(t) : 0;
    if (inMenu) {
      this.rig.position.x += -f * spacing;
      this.rig.position.z += -Math.min(1, f) * 2.2;
      this.rig.rotation.y += (t - 4) * 3;
    }

    /* explode */
    const e = ch.explode(t);
    const exploding = e > 0.0005;
    const meshes = this.pucks.userData.meshes as THREE.Mesh[];
    meshes.forEach((m) => (m.visible = exploding));
    this.surfArt.visible = this.surfCrema.visible = !exploding;
    for (const key in this.parts) {
      const p = this.parts[key];
      const k = smooth(0, 1, clamp01((e - p.d) / (1 - p.d)));
      const hold = (t - 2.3) * 0.9 * k;
      p.g.position.set(p.off.x * k + Math.sin(k * Math.PI) * p.arc, p.off.y * k, p.off.z * k);
      p.g.rotation.set(p.rot.x * k, p.rot.y * k + (key === 'cup' || key === 'saucer' ? 0 : hold), p.rot.z * k);
      if (p.scaleIn) {
        const s = k;
        p.g.visible = s > 0.001;
        if (key === 'syrup') {
          const home = p.g.userData.home as THREE.Vector3;
          p.g.position.set(lerp(home.x, p.off.x, k), lerp(home.y, p.off.y, k) + Math.sin(time * 1.5) * 0.03 * k, lerp(home.z, p.off.z, k));
          p.g.scale.setScalar(s);
        } else {
          p.g.position.set(0, 0, 0);
          p.g.children.forEach((c, i) => {
            const tg = c.userData.target as THREE.Vector3;
            const kk = smooth(0, 1, clamp01((e - p.d - i * 0.03) / (1 - p.d - 0.2)));
            c.position.set(tg.x * kk, lerp(0.7, tg.y, kk), tg.z * kk);
            const sp = c.userData.spin as THREE.Vector3;
            c.rotation.set(sp.x * time, sp.y * time, sp.z * time + i);
            c.scale.setScalar(0.07 * kk);
          });
        }
      }
    }

    /* liquid level & art */
    const level = ch.level(t);
    const art = ch.art(t);
    const ly = lerp(CUP_BOTTOM_Y + 0.02, CUP_SURFACE_Y, level);
    const lr = innerRadiusAt(ly) - 0.004;
    this.surfCrema.position.y = ly;
    this.surfCrema.scale.set(lr, lr, 1);
    this.surfCrema.visible = this.surfCrema.visible && level > 0.005;
    (this.surfArt.material as THREE.MeshPhysicalMaterial).opacity = art;
    this.surfArt.visible = this.surfArt.visible && art > 0.01;
    this.surfArt.scale.setScalar(0.6 + 0.4 * smooth(0, 1, art));

    /* drip */
    const drip = ch.drip(t);
    this.dripTrail.visible = this.dripDrop.visible = drip > 0.01;
    if (drip > 0.01) {
      this.dripTrail.scale.set(1, 1, 1);
      const yy = lerp(0.86, 0.42, drip);
      const rr = (yy > 0.6 ? 0.555 + (yy - 0.6) * 0.09 : 0.475 + (yy - 0.3) * 0.27) + 0.012;
      this.dripDrop.position.set(Math.sin(0.62) * rr, yy - 0.02, Math.cos(0.62) * rr);
      this.dripDrop.rotation.set(0, 0, Math.PI);
      (this.dripTrail.geometry as THREE.TubeGeometry).setDrawRange(0, Math.floor(drip * 40) * 10 * 6);
    }

    /* steam */
    const steamA = ch.steam(t) * ie * (inMenu ? 1 - Math.min(1, f) : 1);
    this.steamMat.uniforms.uTime.value = time;
    this.steamMat.uniforms.uOpacity.value = steamA;
    this.steam.forEach((s, i) => {
      s.visible = steamA > 0.01;
      this.tmpV.set(i * 0.08 - 0.04, SAUCER_TOP + CUP_SURFACE_Y + 0.78, i * 0.05);
      this.rig.localToWorld(this.tmpV);
      s.position.copy(this.tmpV);
      s.quaternion.copy(this.camera.quaternion);
      s.rotateZ(i ? 0.12 : -0.08);
    });

    /* shadow */
    this.shadow.position.set(this.rig.position.x, this.rig.position.y - 0.32, this.rig.position.z);
    const tilt = Math.abs(this.rig.rotation.x) + Math.abs(this.rig.rotation.z);
    const sh = (1 - clamp01(tilt * 1.2)) * (1 - e) * ie * (t > 3.02 && t < 3.7 ? 0 : 1);
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.75 * sh;
    this.shadow.scale.setScalar(2.6 + Math.sin(time * 0.9) * 0.08 * idle);
    this.shadow.visible = sh > 0.01;

    /* beans */
    this.updateBeans(t, time, e, ie);

    /* journey */
    this.updateJourney(t, time);

    /* menu items */
    this.items.forEach((it, i) => {
      const d = i - f;
      const ad = Math.abs(d);
      if (i > 0) {
        const vis = inMenu && ad < 2.4 && clonesIn > 0.001;
        it.group.visible = vis;
        if (vis) {
          it.group.position.set(d * spacing, this.rigPosBase.y + Math.sin(time * 0.8 + i) * 0.03, -Math.min(1, ad) * 2.2 - (1 - clonesIn) * 10);
          it.group.rotation.set(0.14 + (ad > 0.5 ? 0.1 : 0), 12.0 + (t - 4) * 3 + d * 0.6, 0);
          it.group.scale.setScalar(1);
        }
      }
      const w = inMenu ? (1 - clamp01(ad * 1.6)) * clonesIn : 0;
      it.garnish.visible = w > 0.001;
      if (it.garnish.visible) {
        it.garnish.position.set(d * spacing, this.rigPosBase.y, -Math.min(1, ad) * 2.2);
        it.garnishItems.forEach((o) => {
          const home = o.userData.home as THREE.Vector3;
          const sp = o.userData.spin as THREE.Vector3;
          const ph = o.userData.phase as number;
          const out = 1 + (1 - w) * 1.6;
          const a = (1 - w) * 1.2 * Math.sign(d || 1);
          const ca = Math.cos(a), sa = Math.sin(a);
          o.position.set((home.x * ca - home.z * sa) * out, home.y + Math.sin(time + ph) * 0.05, (home.x * sa + home.z * ca) * out);
          o.rotation.set(sp.x * time + ph, sp.y * time, sp.z * time);
          const base = o.userData.base ?? (o.userData.base = o.scale.x);
          o.scale.setScalar(base * w);
        });
      }
    });

    /* lights */
    const ink = 0;
    void ink;
    if (inMenu) {
      const i0 = Math.floor(f), i1 = Math.min(n - 1, i0 + 1);
      this.rim.color.set(DRINK_RIM[i0]).lerp(this.tmpColor.set(DRINK_RIM[i1]), f - i0);
      (this.mats.coffee as THREE.MeshPhysicalMaterial).color.set(DRINK_LIQ[0]);
    } else if (t > 3.3 && t < 3.46) {
      this.rim.color.set('#ff7a30');
    } else {
      this.rim.color.set('#ff9a4a');
    }

    this.renderer.render(this.scene, this.camera);
  }
  private tmpColor = new THREE.Color();

  private updateBeans(t: number, time: number, e: number, ie: number) {
    const rp = this.rigPosBase;
    const N = this.beans.length;
    const tallK = this.tall ? 0.5 : 1;
    const scatter = smooth(3.0, 3.13, t);
    const fin = t >= 5;
    this.beans.forEach((b, i) => {
      const m = b.mesh;
      let s = 0.085;
      const hx = b.hero.x * tallK, hy = b.hero.y, hz = b.hero.z;
      if (!fin) {
        // hero slots (follow rig position)
        const fy = Math.sin(time * 0.8 + b.phase) * 0.06;
        this.tmpV.set(rp.x * (i === 0 ? 1 : 0.85) + hx, rp.y + hy + fy, rp.z + hz);
        if (i === 0 && t > 1.0 && t < 2.0) this.tmpV.set(hx, hy, hz); // macro bean anchored
        if (e > 0) {
          const ke = smooth(0, 1, clamp01((e - b.delay * 0.5) / 0.8));
          const ang = (i / N) * Math.PI * 2 + (t - 2) * 1.6;
          const rr = 1.55 + (i % 3) * 0.25;
          this.tmpV2.set(rp.x + Math.cos(ang) * rr * tallK, rp.y + 1.25 + Math.sin(i * 1.7) * 0.95, rp.z + Math.sin(ang) * rr * 0.6);
          this.tmpV.lerp(this.tmpV2, ke);
          s = lerp(0.085, 0.07, ke);
        }
        if (scatter > 0) {
          this.tmpV.addScaledVector(b.far, scatter);
          s *= 1 - scatter;
        }
        // intro fly-in
        const ki = clamp01((ie - b.delay) / (1 - b.delay * 0.9));
        const kie = 1 - Math.pow(1 - ki, 3);
        if (kie < 1) {
          this.tmpV2.copy(b.far).multiplyScalar(0.9).add(this.tmpV);
          this.tmpV.lerp(this.tmpV2, 1 - kie);
        }
        m.position.copy(this.tmpV);
        m.rotation.set(b.spin.x * time + b.phase, b.spin.y * time, b.spin.z * time + i);
        if (t > 3.13) s = 0;
      } else {
        const g = smooth(0, 1, clamp01((t - 5.04 - b.delay) / 0.42));
        const k = 1 - g;
        const a = Math.atan2(b.fin.z, b.fin.x) + k * 3.5;
        const r = Math.hypot(b.fin.x, b.fin.z) * (1 + k * 2.8);
        m.position.set(rp.x + Math.cos(a) * r * (this.tall ? 0.6 : 1), rp.y + b.fin.y + k * 2.2 + Math.sin(time * 0.7 + b.phase) * 0.02, rp.z + Math.sin(a) * r);
        const fr = b.finRot;
        m.rotation.set(lerp(fr.x, fr.x + time * b.spin.x, k), fr.y + k * 4, fr.z + (b.fin.y > 0.3 ? time * 0.2 : 0));
        s = 0.085 * Math.min(1, g * 1.4);
      }
      m.scale.setScalar(Math.max(s, 0.00001));
      m.visible = s > 0.0005;
    });
  }

  private updateJourney(t: number, time: number) {
    const ch = this.ch;
    const hb = ch.heroBean(t);
    const active = t > 2.98 && t < 3.95;
    this.heroBean.visible = active && hb > 0.001;
    if (this.heroBean.visible) {
      const k = hb;
      this.heroBean.position.set(0, 2.2 + (1 - k) * 0.6, -(1 - k) * 6);
      this.heroBean.rotation.set(0.5 + (t - 3) * 3.0, -0.6 + (t - 3) * 9.0, 0.3 + Math.sin(time * 0.5) * 0.05);
      const roast = ch.roast(t);
      const crack = t > 3.38 && t < 3.44 ? Math.sin((t - 3.38) / 0.06 * Math.PI) * 0.04 : 0;
      this.heroBean.scale.setScalar(0.38 * Math.min(1, k * 1.0 + 0.0001) * (1 + crack));
      // green -> tan -> cinnamon -> dark roast
      const c = this.heroBeanMat.color;
      if (roast < 0.33) c.set('#8F9467').lerp(this.tmpColor.set('#B49254'), roast / 0.33);
      else if (roast < 0.66) c.set('#B49254').lerp(this.tmpColor.set('#8A4F2A'), (roast - 0.33) / 0.33);
      else c.set('#8A4F2A').lerp(this.tmpColor.set('#3A1E12'), (roast - 0.66) / 0.34);
      this.heroBeanMat.roughness = lerp(0.62, 0.4, roast);
      this.heroBeanMat.clearcoat = lerp(0.2, 0.7, roast);
      this.heroBeanMat.emissiveIntensity = Math.sin(roast * Math.PI) * 0.22 * (0.8 + 0.2 * Math.sin(time * 9));
      this.heroBean.updateMatrixWorld();
    }

    const sp = ch.sparks(t);
    this.sparks.visible = active && sp > 0.01;
    this.sMat.uniforms.uTime.value = time;
    this.sMat.uniforms.uAmt.value = sp;
    this.sMat.uniforms.uCenter.value.set(0, 2.2, 0);

    const pa = ch.particles(t);
    this.points.visible = active && pa > 0.01;
    if (this.points.visible) {
      const u = this.pMat.uniforms;
      u.uMorph.value = ch.morph(t);
      u.uTime.value = time;
      u.uOpacity.value = pa;
      (u.uBean.value as THREE.Matrix4).copy(this.heroBean.matrixWorld);
    }
  }

  /** screen-space anchors for DOM labels */
  getAnchors(ids: string[], out: Anchor[]) {
    out.length = 0;
    for (const id of ids) {
      const o = this.anchors[id];
      if (!o) continue;
      o.getWorldPosition(this.tmpV);
      this.tmpV.project(this.camera);
      out.push({ id, x: (this.tmpV.x * 0.5 + 0.5) * this.w, y: (-this.tmpV.y * 0.5 + 0.5) * this.h, v: this.tmpV.z < 1 ? 1 : 0 });
    }
    return out;
  }

  dispose() {
    this.renderer.dispose();
  }
}
