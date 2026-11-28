import * as THREE from 'three';
import { createToonGradientMap } from './celStyle';

export interface TextureBank {
  toonGradient: THREE.DataTexture;
  concreteFloor: THREE.CanvasTexture;
  industrialWall: THREE.CanvasTexture;
  metalGrate: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  concreteNormal: THREE.CanvasTexture;
  metalBump: THREE.CanvasTexture;
  metalNormal: THREE.CanvasTexture;
  crtScreen: THREE.CanvasTexture;
  serverRackFront: THREE.CanvasTexture;
  serverRackAlarm: THREE.CanvasTexture;
  vendingFront: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  wetAsphalt: THREE.CanvasTexture;
  wetAsphaltRoughness: THREE.CanvasTexture;
  wetAsphaltBump: THREE.CanvasTexture;
  smokePuff: THREE.CanvasTexture;
  rainStreak: THREE.CanvasTexture;
  lightBeamFade: THREE.CanvasTexture;
  cyberBlokSign: THREE.CanvasTexture;
  puddleAlpha: THREE.CanvasTexture;
  billboardNeonA: THREE.CanvasTexture;
  billboardNeonB: THREE.CanvasTexture;
  corridorSign: THREE.CanvasTexture;
  posterCollage: THREE.CanvasTexture;
  inpostFront: THREE.CanvasTexture;
  streetGraffiti: THREE.CanvasTexture;
  alleySign: THREE.CanvasTexture;
  brokenBillboardAlley: THREE.CanvasTexture;
  telemetryScreen: THREE.CanvasTexture;
  alleyTag: THREE.CanvasTexture;
  setFloorRepeat: (isServerRoom: boolean, rx: number, ry: number) => void;
  dispose: () => void;
}

function createCanvasTex(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  isColor: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  draw(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function makeHeightAndNormalTextures(
  size: number,
  gridStep: number,
  contrast: number,
  rivetDots: boolean,
  normalStrength: number,
  maxAnisotropy: number
): { bump: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const workCanvas = document.createElement('canvas');
  workCanvas.width = size;
  workCanvas.height = size;
  const wCtx = workCanvas.getContext('2d', { willReadFrequently: true })!;
  wCtx.fillStyle = '#808080';
  wCtx.fillRect(0, 0, size, size);

  const img = wCtx.getImageData(0, 0, size, size);
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.max(0, Math.min(255, 128 + (rand() - 0.5) * contrast));
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  wCtx.putImageData(img, 0, 0);

  for (let p = 0; p < size; p += gridStep) {
    wCtx.fillStyle = '#262626';
    wCtx.fillRect(p, 0, 3, size);
    wCtx.fillRect(0, p, size, 3);
    wCtx.fillStyle = '#b4b4b4';
    wCtx.fillRect(p + 3, 0, 2, size);
    wCtx.fillRect(0, p + 3, size, 2);

    if (rivetDots) {
      wCtx.fillStyle = '#e2e2e2';
      for (let q = 0; q < size; q += gridStep) {
        wCtx.fillRect(p + 7, q + 7, 4, 4);
        wCtx.fillRect(p + gridStep - 9, q + 7, 4, 4);
        wCtx.fillRect(p + 7, q + gridStep - 9, 4, 4);
        wCtx.fillRect(p + gridStep - 9, q + gridStep - 9, 4, 4);
      }
    }
  }

  const heightData = wCtx.getImageData(0, 0, size, size).data;
  const sampleH = (x: number, y: number): number => {
    const wx = (x + size) % size;
    const wy = (y + size) % size;
    return heightData[(wy * size + wx) * 4] / 255;
  };

  const bump = createCanvasTex(
    size,
    size,
    (ctx) => {
      ctx.drawImage(workCanvas, 0, 0);
    },
    false,
    maxAnisotropy
  );

  const normal = createCanvasTex(
    size,
    size,
    (nCtx) => {
      const nImg = nCtx.createImageData(size, size);
      const nData = nImg.data;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = (sampleH(x - 1, y) - sampleH(x + 1, y)) * normalStrength;
          const dy = (sampleH(x, y - 1) - sampleH(x, y + 1)) * normalStrength;
          const dz = 1.0;
          const len = Math.hypot(dx, dy, dz) || 1;
          const idx = (y * size + x) * 4;
          nData[idx] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
          nData[idx + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
          nData[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
          nData[idx + 3] = 255;
        }
      }
      nCtx.putImageData(nImg, 0, 0);
    },
    false,
    maxAnisotropy
  );

  return { bump, normal };
}

function makeCrtScreenTexture(maxAnisotropy: number): THREE.CanvasTexture {
  return createCanvasTex(
    512,
    384,
    (ctx) => {
      ctx.fillStyle = '#031019';
      ctx.fillRect(0, 0, 512, 384);

      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      for (let y = 0; y < 384; y += 4) {
        ctx.fillRect(0, y, 512, 2);
      }

      ctx.fillStyle = '#072436';
      ctx.fillRect(14, 14, 484, 34);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('NEO-VINTED // OS 31.4 · POZIOM -2', 26, 38);

      ctx.fillStyle = '#7dd3fc';
      ctx.font = '16px monospace';
      ctx.fillText('> PING: 20ms [FIBER_OK]', 26, 82);
      ctx.fillText('> NODE: CYBERBLOK_04_CORE', 26, 112);
      ctx.fillText('> DDR4_MEM: 32GB ECC READY', 26, 142);
      ctx.fillStyle = '#f59e0b';
      ctx.fillText('> WITEK_ARCHIVE: LOCKED', 26, 174);
      ctx.fillStyle = '#10b981';
      ctx.fillText('> FIREWALL_V4: PRECOMPILED', 26, 206);

      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2;
      ctx.strokeRect(300, 66, 190, 148);
      ctx.beginPath();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      for (let x = 0; x <= 180; x += 6) {
        const wy = 140 + Math.sin(x * 0.14) * 28 + Math.cos(x * 0.35) * 14;
        if (x === 0) ctx.moveTo(305 + x, wy);
        else ctx.lineTo(305 + x, wy);
      }
      ctx.stroke();

      for (let b = 0; b < 5; b++) {
        const bx = 26 + b * 94;
        ctx.fillStyle = '#0c2334';
        ctx.fillRect(bx, 240, 80, 108);
        const fillH = 42 + ((b * 29) % 58);
        ctx.fillStyle = b === 3 ? '#f59e0b' : '#22d3ee';
        ctx.fillRect(bx + 8, 340 - fillH, 64, fillH);
      }

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.strokeRect(10, 10, 492, 364);
    },
    true,
    maxAnisotropy
  );
}

function makeServerRackTexture(alarm: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  return createCanvasTex(
    256,
    512,
    (ctx) => {
      ctx.fillStyle = '#090d13';
      ctx.fillRect(0, 0, 256, 512);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(6, 0, 10, 512);
      ctx.fillRect(240, 0, 10, 512);

      for (let row = 0; row < 14; row++) {
        const y = 12 + row * 35;
        ctx.fillStyle = '#151d28';
        ctx.fillRect(18, y, 220, 28);
        ctx.strokeStyle = '#283548';
        ctx.strokeRect(18, y, 220, 28);

        ctx.fillStyle = '#05080c';
        for (let vx = 26; vx < 164; vx += 9) {
          ctx.fillRect(vx, y + 5, 5, 18);
        }

        const c1 = alarm
          ? row % 2 === 0
            ? '#ef4444'
            : '#f97316'
          : row % 3 === 0
            ? '#38bdf8'
            : '#10b981';
        const c2 = alarm ? '#fb923c' : '#38bdf8';
        ctx.fillStyle = c1;
        ctx.fillRect(174, y + 8, 14, 10);
        ctx.fillStyle = c2;
        ctx.fillRect(194, y + 8, 14, 10);
        ctx.fillStyle = alarm ? '#ef4444' : '#f59e0b';
        ctx.fillRect(216, y + 8, 12, 10);
      }
    },
    true,
    maxAnisotropy
  );
}

function makeVendingTexture(maxAnisotropy: number): THREE.CanvasTexture {
  return createCanvasTex(
    256,
    384,
    (ctx) => {
      ctx.fillStyle = '#1a0b0e';
      ctx.fillRect(0, 0, 256, 384);

      ctx.fillStyle = '#dc2626';
      ctx.fillRect(14, 14, 228, 54);
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 2;
      ctx.strokeRect(16, 16, 224, 50);
      ctx.fillStyle = '#fef2f2';
      ctx.font = 'bold 21px sans-serif';
      ctx.fillText('NUGGETS 2031', 42, 49);

      ctx.fillStyle = '#0f141c';
      ctx.fillRect(16, 80, 168, 214);
      for (let r = 0; r < 4; r++) {
        const sy = 94 + r * 48;
        ctx.fillStyle = '#475569';
        ctx.fillRect(22, sy + 30, 156, 5);
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#f59e0b' : '#ef4444';
          ctx.fillRect(28 + c * 36, sy + 5, 26, 24);
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(32 + c * 36, sy + 9, 18, 6);
        }
      }

      ctx.fillStyle = '#090d14';
      ctx.fillRect(192, 82, 50, 148);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(200, 94, 34, 20);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(204, 124, 26, 12);
      ctx.fillStyle = '#334155';
      for (let ky = 0; ky < 3; ky++) {
        for (let kx = 0; kx < 3; kx++) {
          ctx.fillRect(200 + kx * 12, 146 + ky * 14, 9, 9);
        }
      }

      ctx.fillStyle = '#05070a';
      ctx.fillRect(22, 310, 212, 56);
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(22, 310, 212, 56);
    },
    true,
    maxAnisotropy
  );
}

function makeContactShadowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  return createCanvasTex(
    128,
    128,
    (ctx) => {
      ctx.clearRect(0, 0, 128, 128);
      const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
      grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.38)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
    },
    true,
    maxAnisotropy
  );
}

function makeHazardStripeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  return createCanvasTex(
    256,
    64,
    (ctx) => {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(0, 0, 256, 64);
      ctx.fillStyle = '#111827';
      for (let x = -64; x < 320; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 16, 0);
        ctx.lineTo(x + 48, 64);
        ctx.lineTo(x + 32, 64);
        ctx.closePath();
        ctx.fill();
      }
    },
    true,
    maxAnisotropy
  );
}

function makeDirtyConcreteFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  return createCanvasTex(
    512,
    512,
    (ctx) => {
      ctx.fillStyle = '#3d4554';
      ctx.fillRect(0, 0, 512, 512);

      let seed = 3191;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      // Coarse mineral aggregate grain
      for (let i = 0; i < 8500; i++) {
        const x = rand() * 512;
        const y = rand() * 512;
        const v = 46 + Math.floor(rand() * 40);
        ctx.fillStyle = `rgb(${v}, ${v + 5}, ${v + 12})`;
        ctx.fillRect(x, y, 2 + Math.floor(rand() * 2), 2);
      }

      // Damp dark oil/moisture blotches & grime patches
      for (let m = 0; m < 16; m++) {
        const mx = rand() * 512;
        const my = rand() * 512;
        const mr = 28 + rand() * 78;
        const g = ctx.createRadialGradient(mx, my, 4, mx, my, mr);
        g.addColorStop(0, m % 3 === 0 ? 'rgba(14, 18, 26, 0.46)' : 'rgba(46, 36, 28, 0.30)');
        g.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
      }

      // Concrete slab expansion seams with damp dark edges
      for (let p = 0; p < 512; p += 128) {
        ctx.fillStyle = 'rgba(8, 11, 16, 0.8)';
        ctx.fillRect(p, 0, 4, 512);
        ctx.fillRect(0, p, 512, 4);
        ctx.fillStyle = 'rgba(165, 180, 200, 0.18)';
        ctx.fillRect(p + 4, 0, 2, 512);
        ctx.fillRect(0, p + 4, 512, 2);
      }

      // Jagged surface cracks
      ctx.strokeStyle = 'rgba(6, 9, 14, 0.74)';
      ctx.lineWidth = 1.6;
      for (let c = 0; c < 12; c++) {
        let cx = rand() * 512;
        let cy = rand() * 512;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let s = 0; s < 6; s++) {
          cx += (rand() - 0.5) * 58;
          cy += (rand() - 0.5) * 58;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
    },
    true,
    maxAnisotropy
  );
}

function makeDirtyConcreteWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  return createCanvasTex(
    512,
    512,
    (ctx) => {
      // Base brutalist poured concrete gradient (darker grime toward bottom & top seam)
      const bg = ctx.createLinearGradient(0, 0, 0, 512);
      bg.addColorStop(0, '#363f4e');
      bg.addColorStop(0.2, '#4a5466');
      bg.addColorStop(0.75, '#414b5c');
      bg.addColorStop(1, '#262d3b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 512);

      let seed = 5527;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      // Rough concrete surface pitting & speckle
      for (let i = 0; i < 9000; i++) {
        const x = rand() * 512;
        const y = rand() * 512;
        const v = 44 + Math.floor(rand() * 48);
        ctx.fillStyle = `rgba(${v}, ${v + 5}, ${v + 12}, 0.7)`;
        ctx.fillRect(x, y, 2, 2);
      }

      // Brutalist formwork panel seams & tie-rod bolt holes
      ctx.fillStyle = 'rgba(10, 14, 20, 0.74)';
      ctx.fillRect(0, 168, 512, 4);
      ctx.fillRect(0, 342, 512, 4);
      ctx.fillRect(254, 0, 4, 512);

      for (const py of [84, 255, 426]) {
        for (const px of [64, 192, 320, 448]) {
          ctx.fillStyle = '#141922';
          ctx.beginPath();
          ctx.arc(px, py, 5, 0, Math.PI * 2);
          ctx.fill();
          // Rust/water runoff streak dripping down from each tie-rod hole
          const dripLen = 36 + rand() * 88;
          const dg = ctx.createLinearGradient(px, py, px, py + dripLen);
          dg.addColorStop(0, 'rgba(32, 22, 16, 0.58)');
          dg.addColorStop(1, 'rgba(32, 22, 16, 0)');
          ctx.fillStyle = dg;
          ctx.fillRect(px - 4, py + 2, 8, dripLen);
        }
      }

      // Heavy vertical water seepage / grime drips (zacieki) from ceiling & joints
      for (let d = 0; d < 46; d++) {
        const dx = rand() * 512;
        const startY = d % 3 === 0 ? 0 : d % 3 === 1 ? 168 : 342;
        const len = 48 + rand() * 190;
        const w = 3 + rand() * 12;
        const dg = ctx.createLinearGradient(dx, startY, dx, startY + len);
        dg.addColorStop(
          0,
          d % 4 === 0 ? 'rgba(68, 34, 18, 0.44)' : 'rgba(10, 14, 22, 0.54)'
        );
        dg.addColorStop(0.65, 'rgba(14, 18, 28, 0.24)');
        dg.addColorStop(1, 'rgba(14, 18, 28, 0)');
        ctx.fillStyle = dg;
        ctx.fillRect(dx, startY, w, len);
      }

      // Wall fractures
      ctx.strokeStyle = 'rgba(8, 10, 16, 0.7)';
      ctx.lineWidth = 1.5;
      for (let c = 0; c < 9; c++) {
        let cx = rand() * 512;
        let cy = rand() * 512;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let s = 0; s < 5; s++) {
          cx += (rand() - 0.5) * 44;
          cy += 16 + rand() * 34;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
    },
    true,
    maxAnisotropy
  );
}

function makeMetalGrateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  return createCanvasTex(
    256,
    256,
    (ctx) => {
      ctx.fillStyle = '#181e28';
      ctx.fillRect(0, 0, 256, 256);

      // Perforated dark grating cutouts & ribs
      for (let y = 0; y < 256; y += 32) {
        for (let x = 0; x < 256; x += 32) {
          ctx.fillStyle = '#090d14';
          ctx.fillRect(x + 4, y + 4, 24, 24);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 2, y + 2, 28, 28);
          // Cross diamond tread rib
          ctx.fillStyle = '#475569';
          ctx.fillRect(x + 12, y + 6, 8, 20);
          ctx.fillRect(x + 6, y + 12, 20, 8);
        }
      }

      // Oil & rust wear patches
      ctx.fillStyle = 'rgba(120, 53, 15, 0.22)';
      ctx.fillRect(28, 44, 68, 52);
      ctx.fillRect(156, 148, 72, 64);
    },
    true,
    maxAnisotropy
  );
}

function makeWetAsphaltMaps(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  let seed = 8191;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Precompute organic irregular multi-harmonic polygon puddles (zero circular ring artifacts!)
  interface OrganicPuddle {
    pts: Array<[number, number]>;
    tint: string;
  }
  const puddles: OrganicPuddle[] = [];
  for (let p = 0; p < 7; p++) {
    const cx = 64 + rand() * (size - 128);
    const cy = 64 + rand() * (size - 128);
    const rx = 44 + rand() * 58;
    const ry = 28 + rand() * 42;
    const rot = rand() * Math.PI;
    const ph1 = rand() * Math.PI * 2;
    const ph2 = rand() * Math.PI * 2;
    const ph3 = rand() * Math.PI * 2;
    const pts: Array<[number, number]> = [];
    const steps = 28;
    for (let s = 0; s < steps; s++) {
      const a = (s / steps) * Math.PI * 2;
      const wobble =
        1 +
        0.24 * Math.sin(a * 2 + ph1) +
        0.16 * Math.cos(a * 3 + ph2) +
        0.1 * Math.sin(a * 5 + ph3);
      const lx = Math.cos(a) * rx * wobble;
      const ly = Math.sin(a) * ry * wobble;
      const wx = cx + lx * Math.cos(rot) - ly * Math.sin(rot);
      const wy = cy + lx * Math.sin(rot) + ly * Math.cos(rot);
      pts.push([wx, wy]);
    }
    const tint = p % 2 === 0 ? 'rgba(99, 102, 241, 0.08)' : 'rgba(14, 165, 233, 0.08)';
    puddles.push({ pts, tint });
  }

  const tracePuddle = (ctx: CanvasRenderingContext2D, pts: Array<[number, number]>) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
  };

  // Precompute jagged cracks shared between albedo and bumpMap
  const cracks: Array<Array<[number, number]>> = [];
  for (let c = 0; c < 13; c++) {
    let cx = rand() * size;
    let cy = rand() * size;
    const pts: Array<[number, number]> = [[cx, cy]];
    for (let seg = 0; seg < 7; seg++) {
      cx += (rand() - 0.5) * 66;
      cy += (rand() - 0.5) * 66;
      pts.push([cx, cy]);
    }
    cracks.push(pts);
  }

  const grains: Array<[number, number, number]> = [];
  for (let i = 0; i < 9000; i++) {
    grains.push([rand() * size, rand() * size, rand()]);
  }

  // 1. Albedo (dark rain-soaked asphalt + glossy dark organic puddles + fissures)
  const map = createCanvasTex(
    size,
    size,
    (ctx) => {
      ctx.fillStyle = '#141a24';
      ctx.fillRect(0, 0, size, size);

      for (const [x, y, r] of grains) {
        const shade = 16 + Math.floor(r * 24);
        ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
        ctx.fillRect(x, y, 2, 2);
      }

      ctx.strokeStyle = 'rgba(4, 6, 10, 0.85)';
      ctx.lineWidth = 2;
      for (const pts of cracks) {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      }

      ctx.save();
      ctx.filter = 'blur(8px)';
      for (const p of puddles) {
        tracePuddle(ctx, p.pts);
        ctx.fillStyle = 'rgba(7, 11, 20, 0.78)';
        ctx.fill();
        ctx.fillStyle = p.tint;
        ctx.fill();
      }
      ctx.restore();
    },
    true,
    maxAnisotropy
  );

  // 2. RoughnessMap (high brightness = rough matte asphalt ~0.78; dark organic shapes = smooth puddles ~0.10)
  const roughnessMap = createCanvasTex(
    size,
    size,
    (ctx) => {
      ctx.fillStyle = '#c8c8c8';
      ctx.fillRect(0, 0, size, size);

      for (const [x, y, r] of grains) {
        const v = 176 + Math.floor(r * 54);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }

      // Soft-feathered irregular glossy puddles with ZERO concentric ring transitions
      ctx.save();
      ctx.filter = 'blur(10px)';
      for (const p of puddles) {
        tracePuddle(ctx, p.pts);
        ctx.fillStyle = 'rgb(24, 24, 24)';
        ctx.fill();
      }
      ctx.restore();
    },
    false,
    maxAnisotropy
  );

  // 3. BumpMap (gritty aggregate & deep cracks outside puddles; smooth calm surface inside puddles)
  const bumpMap = createCanvasTex(
    size,
    size,
    (ctx) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);

      for (const [x, y, r] of grains) {
        const v = 74 + Math.floor(r * 108);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }

      ctx.strokeStyle = '#181818';
      ctx.lineWidth = 2.4;
      for (const pts of cracks) {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      }

      ctx.save();
      ctx.filter = 'blur(9px)';
      for (const p of puddles) {
        tracePuddle(ctx, p.pts);
        ctx.fillStyle = 'rgba(128, 128, 128, 0.92)';
        ctx.fill();
      }
      ctx.restore();
    },
    false,
    maxAnisotropy
  );

  return { map, roughnessMap, bumpMap };
}

function makeSmokePuffTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const tex = createCanvasTex(
    64,
    64,
    (ctx) => {
      ctx.clearRect(0, 0, 64, 64);
      const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(226, 232, 240, 0.95)');
      grad.addColorStop(0.45, 'rgba(148, 163, 184, 0.45)');
      grad.addColorStop(1, 'rgba(148, 163, 184, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
    },
    true,
    maxAnisotropy
  );
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function makeRainStreakTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const tex = createCanvasTex(
    16,
    64,
    (ctx) => {
      ctx.clearRect(0, 0, 16, 64);
      const grad = ctx.createLinearGradient(8, 0, 8, 64);
      grad.addColorStop(0, 'rgba(186, 230, 253, 0)');
      grad.addColorStop(0.35, 'rgba(186, 230, 253, 0.65)');
      grad.addColorStop(0.85, 'rgba(224, 242, 254, 0.95)');
      grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(6, 2, 4, 60);
    },
    true,
    maxAnisotropy
  );
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function makeLightBeamFadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const tex = createCanvasTex(
    32,
    128,
    (ctx) => {
      // Top of ConeGeometry is UV v=1 (y=0 in canvas), bottom open rim is UV v=0 (y=128 in canvas)
      const grad = ctx.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0, 'rgb(255, 255, 255)');
      grad.addColorStop(0.28, 'rgb(210, 210, 210)');
      grad.addColorStop(0.68, 'rgb(88, 88, 88)');
      grad.addColorStop(1, 'rgb(0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 32, 128);
    },
    false,
    maxAnisotropy
  );
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function makeCyberBlokSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  return createCanvasTex(
    512,
    128,
    (ctx) => {
      ctx.fillStyle = '#090c14';
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.strokeRect(6, 6, 500, 116);
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 14, 484, 100);

      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 42px sans-serif';
      ctx.fillText('CYBERBLOK 4', 102, 66);
      ctx.fillStyle = '#c084fc';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('NOWA WARSZAWA 2031 · WEJŚCIE POZIOM 0', 44, 100);
    },
    true,
    maxAnisotropy
  );
}

function makePuddleAlphaTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const tex = createCanvasTex(
    128,
    128,
    (ctx) => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 128, 128);
      // Layered offset soft radial blobs for organic rain puddle silhouette
      const blobs: Array<[number, number, number, number]> = [
        [64, 64, 52, 0.92],
        [44, 56, 32, 0.72],
        [84, 70, 30, 0.68],
        [62, 82, 26, 0.58],
      ];
      ctx.globalCompositeOperation = 'lighter';
      for (const [bx, by, br, alpha] of blobs) {
        const g = ctx.createRadialGradient(bx, by, br * 0.12, bx, by, br);
        g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
        g.addColorStop(0.55, `rgba(210, 210, 210, ${alpha * 0.45})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
      }
      ctx.globalCompositeOperation = 'source-over';
    },
    false,
    maxAnisotropy
  );
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function makeBillboardNeonATexture(maxAnisotropy: number): THREE.CanvasTexture {
  const tex = createCanvasTex(
    256,
    512,
    (ctx) => {
      ctx.fillStyle = '#0d0614';
      ctx.fillRect(0, 0, 256, 512);

      // Horizontal scanlines
      ctx.fillStyle = 'rgba(217, 70, 239, 0.1)';
      for (let y = 0; y < 512; y += 6) {
        ctx.fillRect(0, y, 256, 2);
      }

      // Outer neon frame
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, 236, 492);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.strokeRect(20, 20, 216, 472);

      // Top badge
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(28, 32, 200, 44);
      ctx.fillStyle = '#09090b';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('24H // POZIOM 0', 38, 62);

      // Vertical stacked bold branding
      ctx.fillStyle = '#fdf4ff';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('NEO-', 82, 134);
      ctx.fillStyle = '#f472b6';
      ctx.font = 'bold 38px sans-serif';
      ctx.fillText('NUGGET', 44, 182);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 32px monospace';
      ctx.fillText('2031', 86, 224);

      // Graphic stylized synthetic nugget box icon
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 3;
      ctx.strokeRect(56, 252, 144, 108);
      ctx.fillStyle = '#701a75';
      ctx.fillRect(62, 258, 132, 96);
      ctx.fillStyle = '#f59e0b';
      for (let i = 0; i < 6; i++) {
        const bx = 76 + (i % 3) * 38;
        const by = 276 + Math.floor(i / 3) * 36;
        ctx.fillRect(bx, by, 26, 22);
      }

      // Bottom tagline
      ctx.fillStyle = '#f0abfc';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('98% BIAŁKO SYNT.', 38, 404);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 22px monospace';
      ctx.fillText('TYLKO 10 K!', 56, 442);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '13px monospace';
      ctx.fillText('WITEK FOOD CORP.', 60, 474);
    },
    true,
    maxAnisotropy
  );
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function makeBillboardNeonBTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const tex = createCanvasTex(
    512,
    256,
    (ctx) => {
      ctx.fillStyle = '#06111c';
      ctx.fillRect(0, 0, 512, 256);

      ctx.fillStyle = 'rgba(56, 189, 248, 0.09)';
      for (let y = 0; y < 256; y += 5) {
        ctx.fillRect(0, y, 512, 2);
      }

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 496, 240);

      // Left red live indicator bar
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(24, 26, 128, 36);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('LIVE 20:00', 32, 51);

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('WITEK-NET // SEKTOR ALFA', 172, 50);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 46px sans-serif';
      ctx.fillText('PIONIZACJA', 28, 128);

      ctx.fillStyle = '#7dd3fc';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('15 000 000 WIDZÓW · PODŁĄCZ IMPLANT', 28, 174);

      // Signal bars on right
      for (let b = 0; b < 6; b++) {
        ctx.fillStyle = b > 3 ? '#f59e0b' : '#22d3ee';
        const bh = 16 + b * 11;
        ctx.fillRect(380 + b * 18, 134 - bh, 12, bh);
      }

      ctx.fillStyle = '#0f2940';
      ctx.fillRect(24, 198, 464, 34);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '15px monospace';
      ctx.fillText('>> HYPERQUANTUM STREAMING · ZERO OPÓŹNIEŃ <<', 44, 220);
    },
    true,
    maxAnisotropy
  );
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function makeCorridorSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const tex = createCanvasTex(
    512,
    128,
    (ctx) => {
      ctx.fillStyle = '#141a22';
      ctx.fillRect(0, 0, 512, 128);

      // Hazard yellow top/bottom stripe
      ctx.fillStyle = '#d97706';
      ctx.fillRect(0, 0, 512, 10);
      ctx.fillRect(0, 118, 512, 10);

      // Corner rivets
      ctx.fillStyle = '#64748b';
      for (const [rx, ry] of [
        [14, 20],
        [498, 20],
        [14, 108],
        [498, 108],
      ]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 38px monospace';
      ctx.fillText('POZIOM -2 // BLOK 4', 34, 62);

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('CELE 4A–4F   |   PIWNICA   |   WYJŚCIE ->', 34, 98);
    },
    true,
    maxAnisotropy
  );
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function makePosterCollageTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const tex = createCanvasTex(
    512,
    384,
    (ctx) => {
      // Pegboard dark steel backing
      ctx.fillStyle = '#18202c';
      ctx.fillRect(0, 0, 512, 384);
      ctx.fillStyle = '#090d14';
      for (let y = 14; y < 372; y += 20) {
        for (let x = 14; x < 500; x += 20) {
          ctx.fillRect(x, y, 5, 5);
        }
      }

      // Left poster: GTX 1080 Ti 2017 legend blueprint
      ctx.fillStyle = '#0f281e';
      ctx.fillRect(20, 24, 210, 290);
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 3;
      ctx.strokeRect(20, 24, 210, 290);
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 22px monospace';
      ctx.fillText('GTX 1080 Ti', 46, 62);
      ctx.fillStyle = '#86efac';
      ctx.font = '14px monospace';
      ctx.fillText('PASCAL 2017 · 11GB', 44, 86);
      // Blueprint card drawing
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2;
      ctx.strokeRect(38, 108, 174, 84);
      for (const fx of [72, 125, 178]) {
        ctx.beginPath();
        ctx.arc(fx, 150, 20, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#22c55e';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('ZERO DRM · CZYSTA MOC', 34, 228);
      ctx.fillStyle = '#bbf7d0';
      ctx.font = '12px monospace';
      ctx.fillText('SCHEMAT LUTOWANIA VRM', 40, 260);
      ctx.fillText('>> NIE SPRZEDAWAĆ <<', 44, 286);

      // Top-right poster: PUBG Erangel tactical map
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(256, 26, 232, 162);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(256, 26, 232, 162);
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(264, 34, 216, 120);
      ctx.fillStyle = '#3f6212';
      ctx.beginPath();
      ctx.arc(365, 96, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(372, 92, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 15px monospace';
      ctx.fillText('POCHINKI DROP // 20:00', 274, 178);

      // Bottom-right sticky notes & circuit sketch
      ctx.fillStyle = '#facc15';
      ctx.fillRect(262, 212, 96, 94);
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('PING 20ms', 270, 244);
      ctx.fillText('PIWNICA!', 272, 268);
      ctx.fillText('DDR4->$$', 270, 292);

      ctx.fillStyle = '#f97316';
      ctx.fillRect(376, 224, 108, 102);
      ctx.fillStyle = '#09090b';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('HASŁO WIFI', 384, 254);
      ctx.fillText('BIGOS_2031', 384, 280);
      ctx.fillText('NIE ZGUB!', 386, 306);

      // Duct tape strips on corners
      ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
      ctx.fillRect(14, 18, 34, 12);
      ctx.fillRect(202, 18, 34, 12);
      ctx.fillRect(250, 20, 34, 12);
    },
    true,
    maxAnisotropy
  );
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function makeInpostFrontTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const tex = createCanvasTex(
    256,
    384,
    (ctx) => {
      ctx.fillStyle = '#181c24';
      ctx.fillRect(0, 0, 256, 384);

      // Acid-rain yellowed header band
      ctx.fillStyle = '#ca9a1c';
      ctx.fillRect(0, 0, 256, 56);
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('InPost-2026', 44, 38);

      // Locker grid dividers
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      for (let r = 0; r < 5; r++) {
        const y = 66 + r * 62;
        ctx.strokeRect(12, y, 76, 54);
        ctx.strokeRect(96, y, 72, 54);
        ctx.strokeRect(176, y, 68, 54);
      }

      // Highlighted bottom Locker 404 stencil
      ctx.fillStyle = '#b88f1c';
      ctx.fillRect(96, 314, 148, 56);
      ctx.fillStyle = '#090d14';
      ctx.font = 'bold 26px monospace';
      ctx.fillText('#404', 136, 350);

      // Grime & violet spray paint slash
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.78)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(22, 148);
      ctx.lineTo(132, 108);
      ctx.lineTo(94, 184);
      ctx.stroke();

      // Rust drip streaks
      ctx.fillStyle = 'rgba(124, 45, 18, 0.45)';
      ctx.fillRect(18, 56, 12, 110);
      ctx.fillRect(220, 56, 14, 140);
    },
    true,
    maxAnisotropy
  );
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function makeStreetGraffitiTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const tex = createCanvasTex(
    512,
    192,
    (ctx) => {
      ctx.clearRect(0, 0, 512, 192);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
      ctx.fillRect(10, 14, 492, 164);

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.strokeRect(18, 22, 476, 148);

      ctx.fillStyle = '#e879f9';
      ctx.font = 'bold 46px sans-serif';
      ctx.fillText('ZERO ZASIĘGU', 64, 90);

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 24px monospace';
      ctx.fillText('#PIONIZACJA  //  WYŁĄCZ IMPLANT', 38, 140);
    },
    true,
    maxAnisotropy
  );
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createTextureBank(renderer: THREE.WebGLRenderer): TextureBank {
  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  const toonGradient = createToonGradientMap();

  const concreteFloor = makeDirtyConcreteFloorTexture(maxAnisotropy);
  concreteFloor.repeat.set(3, 3);
  const industrialWall = makeDirtyConcreteWallTexture(maxAnisotropy);
  industrialWall.repeat.set(1, 1);
  const metalGrate = makeMetalGrateTexture(maxAnisotropy);
  metalGrate.repeat.set(4, 4);

  const concreteMaps = makeHeightAndNormalTextures(256, 64, 78, false, 3.2, maxAnisotropy);
  concreteMaps.bump.repeat.set(3, 3);
  concreteMaps.normal.repeat.set(3, 3);

  const metalMaps = makeHeightAndNormalTextures(256, 32, 52, true, 3.8, maxAnisotropy);
  metalMaps.bump.repeat.set(4, 4);
  metalMaps.normal.repeat.set(4, 4);

  const crtScreen = makeCrtScreenTexture(maxAnisotropy);
  const serverRackFront = makeServerRackTexture(false, maxAnisotropy);
  const serverRackAlarm = makeServerRackTexture(true, maxAnisotropy);
  const vendingFront = makeVendingTexture(maxAnisotropy);
  const contactShadow = makeContactShadowTexture(maxAnisotropy);
  const hazardStripe = makeHazardStripeTexture(maxAnisotropy);

  const wetAsphaltMaps = makeWetAsphaltMaps(maxAnisotropy);
  wetAsphaltMaps.map.repeat.set(6, 5);
  wetAsphaltMaps.roughnessMap.repeat.set(6, 5);
  wetAsphaltMaps.bumpMap.repeat.set(6, 5);
  const wetAsphalt = wetAsphaltMaps.map;
  const wetAsphaltRoughness = wetAsphaltMaps.roughnessMap;
  const wetAsphaltBump = wetAsphaltMaps.bumpMap;

  const smokePuff = makeSmokePuffTexture(maxAnisotropy);
  const rainStreak = makeRainStreakTexture(maxAnisotropy);
  const lightBeamFade = makeLightBeamFadeTexture(maxAnisotropy);
  const cyberBlokSign = makeCyberBlokSignTexture(maxAnisotropy);
  cyberBlokSign.wrapS = THREE.ClampToEdgeWrapping;
  cyberBlokSign.wrapT = THREE.ClampToEdgeWrapping;
  const puddleAlpha = makePuddleAlphaTexture(maxAnisotropy);
  const billboardNeonA = makeBillboardNeonATexture(maxAnisotropy);
  const billboardNeonB = makeBillboardNeonBTexture(maxAnisotropy);
  const corridorSign = makeCorridorSignTexture(maxAnisotropy);
  const posterCollage = makePosterCollageTexture(maxAnisotropy);
  const inpostFront = makeInpostFrontTexture(maxAnisotropy);
  const streetGraffiti = makeStreetGraffitiTexture(maxAnisotropy);

  const alleySign = createCanvasTex(
    512,
    160,
    (ctx) => {
      ctx.fillStyle = '#090714';
      ctx.fillRect(0, 0, 512, 160);
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, 496, 144);
      ctx.fillStyle = '#1b1130';
      ctx.fillRect(16, 16, 480, 128);
      ctx.fillStyle = '#e879f9';
      ctx.font = 'bold 46px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ZAUŁEK  >>', 256, 72);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 24px monospace';
      ctx.fillText('KRAM „BGA” · SKRYTKA 404 · E-ODPADY', 256, 118);
    },
    true,
    maxAnisotropy
  );
  alleySign.wrapS = THREE.ClampToEdgeWrapping;
  alleySign.wrapT = THREE.ClampToEdgeWrapping;

  const brokenBillboardAlley = createCanvasTex(
    512,
    256,
    (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 512, 256);
      grad.addColorStop(0, '#1e0b38');
      grad.addColorStop(0.55, '#3b0764');
      grad.addColorStop(1, '#140822');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 256);

      // Horizontal dead scanline bands simulating damaged sector billboard
      ctx.fillStyle = 'rgba(8, 5, 14, 0.72)';
      ctx.fillRect(0, 58, 512, 16);
      ctx.fillRect(0, 148, 512, 24);
      ctx.fillRect(0, 212, 512, 12);

      // Cracked glass diagonal lines
      ctx.strokeStyle = '#090612';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(320, 0);
      ctx.lineTo(270, 120);
      ctx.lineTo(350, 256);
      ctx.stroke();

      ctx.strokeStyle = '#d946ef';
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, 492, 236);

      ctx.fillStyle = '#f0abfc';
      ctx.font = 'bold 44px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SEKTOR 5 // PROMO', 256, 98);
      ctx.fillStyle = '#c084fc';
      ctx.font = 'bold 28px monospace';
      ctx.fillText('SYNTH-KREDYT · 0% MARŻY*', 256, 198);
    },
    true,
    maxAnisotropy
  );
  brokenBillboardAlley.wrapS = THREE.ClampToEdgeWrapping;
  brokenBillboardAlley.wrapT = THREE.ClampToEdgeWrapping;

  const telemetryScreen = createCanvasTex(
    384,
    256,
    (ctx) => {
      ctx.fillStyle = '#04080e';
      ctx.fillRect(0, 0, 384, 256);

      // Scanlines
      ctx.fillStyle = 'rgba(239, 68, 68, 0.08)';
      for (let y = 0; y < 256; y += 4) {
        ctx.fillRect(0, y, 384, 2);
      }

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.strokeRect(8, 8, 368, 240);

      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(16, 16, 352, 34);
      ctx.fillStyle = '#fecaca';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('WITEK-NET // KOMORNIK POZIOM -2', 24, 39);

      ctx.fillStyle = '#f87171';
      ctx.font = 'bold 15px monospace';
      ctx.fillText('> CELA 4A: ZALEGŁOŚĆ 420 K [OSTRZEŻENIE]', 22, 76);
      ctx.fillText('> CELA 4B: BRAK SYGNAŁU / ODCZYT 0W', 22, 102);
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('> WĘZEŁ PIWNICA: ANOMALIA POBORU +38%', 22, 128);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('> PIONIZACJA 20:00 — OBOWIĄZKOWY STREAM', 22, 154);

      // Waveform & bar meters
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(22, 170, 340, 62);
      for (let i = 0; i < 16; i++) {
        const bh = 12 + ((i * 19 + 7) % 44);
        ctx.fillStyle = i > 11 ? '#ef4444' : i > 7 ? '#f59e0b' : '#22d3ee';
        ctx.fillRect(30 + i * 20, 226 - bh, 14, bh);
      }
    },
    true,
    maxAnisotropy
  );
  telemetryScreen.wrapS = THREE.ClampToEdgeWrapping;
  telemetryScreen.wrapT = THREE.ClampToEdgeWrapping;

  const alleyTag = createCanvasTex(
    512,
    256,
    (ctx) => {
      ctx.clearRect(0, 0, 512, 256);
      ctx.fillStyle = 'rgba(7, 5, 14, 0.76)';
      ctx.fillRect(12, 12, 488, 232);

      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 4;
      ctx.strokeRect(18, 18, 476, 220);

      // Gritty hazard corner ticks
      ctx.fillStyle = '#facc15';
      ctx.fillRect(18, 18, 48, 10);
      ctx.fillRect(446, 228, 48, 10);

      ctx.fillStyle = '#e879f9';
      ctx.font = 'bold 40px monospace';
      ctx.fillText('STREFA E-ODPADÓW', 42, 74);

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 24px monospace';
      ctx.fillText('ZERO TELEMETRII // MARTWY PUNKT', 36, 122);

      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 22px monospace';
      ctx.fillText('<< SKRYTKA 404     KRAM „BGA” >>', 44, 174);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '16px monospace';
      ctx.fillText('DRONY SKUPU WITEK-CORP: ZAKAZ WLOTU', 68, 214);
    },
    true,
    maxAnisotropy
  );
  alleyTag.wrapS = THREE.ClampToEdgeWrapping;
  alleyTag.wrapT = THREE.ClampToEdgeWrapping;

  return {
    toonGradient,
    concreteFloor,
    industrialWall,
    metalGrate,
    concreteBump: concreteMaps.bump,
    concreteNormal: concreteMaps.normal,
    metalBump: metalMaps.bump,
    metalNormal: metalMaps.normal,
    crtScreen,
    serverRackFront,
    serverRackAlarm,
    vendingFront,
    contactShadow,
    hazardStripe,
    wetAsphalt,
    wetAsphaltRoughness,
    wetAsphaltBump,
    smokePuff,
    rainStreak,
    lightBeamFade,
    cyberBlokSign,
    puddleAlpha,
    billboardNeonA,
    billboardNeonB,
    corridorSign,
    posterCollage,
    inpostFront,
    streetGraffiti,
    alleySign,
    brokenBillboardAlley,
    telemetryScreen,
    alleyTag,
    setFloorRepeat(isServerRoom: boolean, rx: number, ry: number) {
      if (isServerRoom) {
        metalGrate.repeat.set(rx, ry);
        metalMaps.bump.repeat.set(rx, ry);
        metalMaps.normal.repeat.set(rx, ry);
      } else {
        concreteFloor.repeat.set(rx, ry);
        concreteMaps.bump.repeat.set(rx, ry);
        concreteMaps.normal.repeat.set(rx, ry);
      }
    },
    dispose() {
      toonGradient.dispose();
      concreteFloor.dispose();
      industrialWall.dispose();
      metalGrate.dispose();
      concreteMaps.bump.dispose();
      concreteMaps.normal.dispose();
      metalMaps.bump.dispose();
      metalMaps.normal.dispose();
      crtScreen.dispose();
      serverRackFront.dispose();
      serverRackAlarm.dispose();
      vendingFront.dispose();
      contactShadow.dispose();
      hazardStripe.dispose();
      wetAsphalt.dispose();
      wetAsphaltRoughness.dispose();
      wetAsphaltBump.dispose();
      smokePuff.dispose();
      rainStreak.dispose();
      lightBeamFade.dispose();
      cyberBlokSign.dispose();
      puddleAlpha.dispose();
      billboardNeonA.dispose();
      billboardNeonB.dispose();
      corridorSign.dispose();
      posterCollage.dispose();
      inpostFront.dispose();
      streetGraffiti.dispose();
      alleySign.dispose();
      brokenBillboardAlley.dispose();
      telemetryScreen.dispose();
      alleyTag.dispose();
    },
  };
}
