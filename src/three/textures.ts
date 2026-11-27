import * as THREE from 'three';

const canvas = (w: number, h = w) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
};

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function noiseTexture(size = 256, seed = 7) {
  const [c, ctx] = canvas(size);
  const img = ctx.createImageData(size, size);
  const r = seeded(seed);
  for (let i = 0; i < size * size; i++) {
    const v = 110 + r() * 60;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // soften
  ctx.globalAlpha = 0.5;
  ctx.drawImage(c, 1, 0);
  ctx.drawImage(c, 0, 1);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Vertical gradient maps along lathe v coordinate. stops: [v, css color] */
export function gradientMap(stops: [number, string][], h = 256) {
  const [c, ctx] = canvas(4, h);
  const g = ctx.createLinearGradient(0, h, 0, 0);
  stops.forEach(([v, col]) => g.addColorStop(v, col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function gradientData(stops: [number, string][], h = 256) {
  const t = gradientMap(stops, h);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

export function logoTexture() {
  const [c, ctx] = canvas(1024, 512);
  ctx.clearRect(0, 0, 1024, 512);
  ctx.save();
  ctx.translate(512, 270);
  ctx.rotate(-0.18);
  ctx.fillStyle = '#5B2A22';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '210px "Mr Dafoe", "Brush Script MT", cursive';
  ctx.fillText('Hey, Kofeos', 0, 0);
  ctx.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function shadowTexture() {
  const [c, ctx] = canvas(256);
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(10,5,3,0.85)');
  g.addColorStop(0.35, 'rgba(10,5,3,0.45)');
  g.addColorStop(1, 'rgba(10,5,3,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export function dotTexture() {
  const [c, ctx] = canvas(64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export type ArtKind = 'rosetta' | 'heart' | 'tulip' | 'crema' | 'cocoa' | 'raf';
type Pal = { center: string; mid: string; edge: string; foam: string };

const PALS: Record<ArtKind, Pal> = {
  rosetta: { center: '#C98A55', mid: '#A8673A', edge: '#6E3B1E', foam: '#F7EEE2' },
  heart: { center: '#C58650', mid: '#A1602F', edge: '#653317', foam: '#F8F0E5' },
  tulip: { center: '#9BAE63', mid: '#7F9748', edge: '#5B7033', foam: '#F4F1E4' },
  crema: { center: '#C7864B', mid: '#9B5A2C', edge: '#4A2412', foam: '#E2B583' },
  cocoa: { center: '#6E3D25', mid: '#5A2F1C', edge: '#3A1C10', foam: '#B07A58' },
  raf: { center: '#EADBC6', mid: '#E0CCB2', edge: '#C9A887', foam: '#F7EFE4' },
};

/** Procedural latte surface: crema + microfoam pattern. */
export function latteTexture(kind: ArtKind, size = 1024) {
  const [c, ctx] = canvas(size);
  const s = size;
  const P = PALS[kind];
  const R = s / 2;
  const r = seeded(kind.length * 977 + 13);

  const g = ctx.createRadialGradient(R, R * 0.96, 0, R, R, R);
  g.addColorStop(0, P.center);
  g.addColorStop(0.62, P.mid);
  g.addColorStop(0.92, P.edge);
  g.addColorStop(1, P.edge);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  // crema mottling
  for (let i = 0; i < 2600; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * R;
    const x = R + Math.cos(a) * d;
    const y = R + Math.sin(a) * d;
    const rad = 2 + r() * (kind === 'crema' ? 14 : 8);
    ctx.fillStyle = r() > 0.5 ? 'rgba(255,230,190,0.05)' : 'rgba(60,25,10,0.06)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.fillStyle = P.foam;
  ctx.shadowColor = P.foam;
  ctx.shadowBlur = s * 0.012;

  const heart = (cx: number, cy: number, w: number, h: number) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + h * 0.5);
    ctx.bezierCurveTo(cx - w * 0.62, cy + h * 0.05, cx - w * 0.55, cy - h * 0.62, cx, cy - h * 0.28);
    ctx.bezierCurveTo(cx + w * 0.55, cy - h * 0.62, cx + w * 0.62, cy + h * 0.05, cx, cy + h * 0.5);
    ctx.fill();
  };

  if (kind === 'rosetta' || kind === 'raf') {
    if (kind === 'raf') ctx.fillStyle = ctx.shadowColor = '#FBF6EE';
    const n = 9;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      const w = s * (0.62 - k * 0.42);
      const cy = s * (0.74 - k * 0.5);
      const h = s * (0.11 - k * 0.03);
      ctx.beginPath();
      ctx.ellipse(R, cy, w / 2, h / 2, 0, Math.PI * 0.02, Math.PI * 0.98, false);
      ctx.ellipse(R, cy - h * 0.18, w / 2 - s * 0.02, h / 2 - s * 0.012, 0, Math.PI * 0.98, Math.PI * 0.02, true);
      ctx.fill();
    }
    heart(R, s * 0.2, s * 0.16, s * 0.12);
    ctx.fillStyle = P.foam;
    ctx.fillRect(R - s * 0.006, s * 0.16, s * 0.012, s * 0.66);
    if (kind === 'raf') {
      ctx.shadowBlur = 0;
      for (let i = 0; i < 140; i++) {
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * R * 0.85;
        ctx.fillStyle = r() > 0.5 ? 'rgba(118,96,160,0.75)' : 'rgba(90,70,130,0.6)';
        ctx.beginPath();
        ctx.ellipse(R + Math.cos(a) * d, R + Math.sin(a) * d, 4 + r() * 4, 2 + r() * 2, r() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (kind === 'heart') {
    heart(R, R * 1.02, s * 0.62, s * 0.56);
  } else if (kind === 'tulip') {
    for (let i = 0; i < 3; i++) {
      const w = s * (0.5 - i * 0.12);
      const cy = s * (0.7 - i * 0.14);
      ctx.beginPath();
      ctx.ellipse(R, cy, w / 2, s * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.restore();
    }
    heart(R, s * 0.3, s * 0.22, s * 0.18);
    ctx.fillRect(R - s * 0.005, s * 0.25, s * 0.01, s * 0.52);
  } else if (kind === 'cocoa') {
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(R, R, R * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // microfoam grain
  const img = ctx.getImageData(0, 0, s, s);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * 14;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);

  // dark rim where liquid meets ceramic
  const rim = ctx.createRadialGradient(R, R, R * 0.86, R, R, R);
  rim.addColorStop(0, 'rgba(40,18,8,0)');
  rim.addColorStop(1, 'rgba(40,18,8,0.55)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, s, s);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
