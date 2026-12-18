import * as THREE from 'three';

let cachedRoadTex: THREE.CanvasTexture | null = null;
let cachedDayBldgTex: THREE.CanvasTexture | null = null;
let cachedNightBldgTex: THREE.CanvasTexture | null = null;
let cachedShadowTex: THREE.CanvasTexture | null = null;
let cachedShowroomTex: THREE.CanvasTexture | null = null;

export function getRoadTexture(): THREE.CanvasTexture {
  if (cachedRoadTex) return cachedRoadTex;
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Dark asphalt base
  ctx.fillStyle = '#252932';
  ctx.fillRect(0, 0, w, h);

  // Fine asphalt grain
  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % w;
    const y = (i * 137) % h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear tracks in the 4 lanes
  [0.18, 0.39, 0.61, 0.82].forEach((lane) => {
    const cx = lane * w;
    const grad = ctx.createLinearGradient(cx - 24, 0, cx + 24, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.16)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 24, 0, 48, h);
  });

  // Curb rumble strips on left & right shoulders
  const segs = 8;
  const segH = h / segs;
  for (let i = 0; i < segs; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#f1f5f9';
    ctx.fillRect(0, i * segH, 16, segH);
    ctx.fillRect(w - 16, i * segH, 16, segH);
  }

  // Solid amber shoulder lines
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(22, 0, 6, h);
  ctx.fillRect(w - 28, 0, 6, h);

  // Dashed lane dividers (between 4 lanes at 25%, 50%, 75% of road inner width)
  ctx.fillStyle = '#e2e8f0';
  [w * 0.29, w * 0.5, w * 0.71].forEach((lx) => {
    for (let y = 16; y < h; y += 96) {
      ctx.fillRect(lx - 3, y, 6, 48);
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.anisotropy = 8;
  cachedRoadTex = tex;
  return tex;
}

export function getBuildingTexture(isNight: boolean): THREE.CanvasTexture {
  if (isNight && cachedNightBldgTex) return cachedNightBldgTex;
  if (!isNight && cachedDayBldgTex) return cachedDayBldgTex;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isNight ? '#111622' : '#475569';
  ctx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 12;
  const cw = size / cols;
  const ch = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = ((r * 7 + c * 13) % 5) !== 0;
      if (isNight) {
        ctx.fillStyle = lit
          ? (r + c) % 4 === 0
            ? '#38bdf8'
            : '#fde68a'
          : '#1e293b';
      } else {
        ctx.fillStyle = lit ? '#93c5fd' : '#64748b';
      }
      ctx.fillRect(c * cw + 5, r * ch + 4, cw - 10, ch - 8);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (isNight) cachedNightBldgTex = tex;
  else cachedDayBldgTex = tex;
  return tex;
}

export function getCarShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(1, 1.9);
  const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, 58);
  grad.addColorStop(0, 'rgba(0,0,0,0.75)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.35)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(-64, -64, 128, 128);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  cachedShadowTex = tex;
  return tex;
}

export function getShowroomFloorTexture(): THREE.CanvasTexture {
  if (cachedShowroomTex) return cachedShowroomTex;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  grad.addColorStop(0, '#272c3a');
  grad.addColorStop(0.6, '#141720');
  grad.addColorStop(1, '#090b10');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(256, 256, 175, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(256, 256, 215, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedShowroomTex = tex;
  return tex;
}
