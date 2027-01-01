import * as THREE from 'three';
import type { EpilogueActId, EpilogueBeat, EpilogueStagingCue } from '../game/epilogue';
import {
  attachRoomEnvironment,
  createStudioRenderer,
  detectSoftwareWebGL,
  disposeObject3DGeometryAndMaterials,
  scheduleAfterDraw,
} from './glUtils';
import { placeCityModel, TIN_SHELTER } from './cityModels';
import { subscribeCustomGlbRegistry } from './customGlbRegistry';
import { BIKE_SCALE, BOARD_TAKES, BOARD_WAITS, EpilogueHero, IRON, RIDE, eveningGoal, stageDay, stageEvening, type HeroId } from './epilogueCast';

function createSoftPuffTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(245, 240, 232, 0.85)');
  grad.addColorStop(0.55, 'rgba(220, 212, 198, 0.35)');
  grad.addColorStop(1, 'rgba(220, 212, 198, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTimberTexture(baseHex = '#5d4633', darkHex = '#3c2b1e'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const plankCount = 8;
  const plankH = 256 / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const y = i * plankH;
    const shade = (i % 3) * 7 - 7;
    ctx.fillStyle = shade >= 0 ? `rgba(255, 226, 185, ${0.04 + shade * 0.005})` : 'rgba(12, 8, 4, 0.08)';
    ctx.fillRect(0, y, 256, plankH);

    // Grain streaks
    ctx.strokeStyle = 'rgba(28, 18, 10, 0.22)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 6; g++) {
      ctx.beginPath();
      const gy = y + 4 + ((g * 5.3 + i * 3.1) % (plankH - 6));
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(85, gy + (g % 2 === 0 ? 2 : -2), 170, gy - 1.5, 256, gy + 1);
      ctx.stroke();
    }

    // Plank seam
    ctx.fillStyle = darkHex;
    ctx.fillRect(0, y, 256, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createSoilTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c553b';
  ctx.fillRect(0, 0, 256, 256);

  // Organic grass/earth speckles
  for (let i = 0; i < 650; i++) {
    const x = (i * 73) % 256;
    const y = (i * 139 + (i % 7) * 19) % 256;
    const r = 2 + (i % 6);
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(72, 88, 48, 0.36)'
        : i % 3 === 1
          ? 'rgba(116, 94, 62, 0.34)'
          : 'rgba(54, 46, 30, 0.32)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

function createFlannelTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7c3424';
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = 'rgba(28, 26, 28, 0.55)';
  for (let i = 0; i < 128; i += 24) {
    ctx.fillRect(i, 0, 10, 128);
    ctx.fillRect(0, i, 128, 10);
  }
  ctx.fillStyle = 'rgba(218, 186, 140, 0.25)';
  for (let i = 12; i < 128; i += 24) {
    ctx.fillRect(i, 0, 3, 128);
    ctx.fillRect(0, i, 128, 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createUndergroundMapTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  // Aged crumpled paper base
  ctx.fillStyle = '#d9ccb2';
  ctx.fillRect(0, 0, 512, 384);

  // Subtle paper vignette & fold creases
  const vig = ctx.createRadialGradient(256, 192, 60, 256, 192, 290);
  vig.addColorStop(0, 'rgba(255, 248, 232, 0.15)');
  vig.addColorStop(1, 'rgba(98, 76, 48, 0.36)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 512, 384);

  // Grid lines
  ctx.strokeStyle = 'rgba(72, 60, 44, 0.22)';
  ctx.lineWidth = 1;
  for (let x = 32; x < 512; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x, 368);
    ctx.stroke();
  }
  for (let y = 32; y < 384; y += 48) {
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(496, y);
    ctx.stroke();
  }

  // Fold creases
  ctx.strokeStyle = 'rgba(60, 44, 26, 0.26)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(252, 384);
  ctx.moveTo(0, 194);
  ctx.lineTo(512, 188);
  ctx.stroke();

  // Vistula river ribbon
  ctx.strokeStyle = 'rgba(78, 108, 128, 0.55)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(355, 0);
  ctx.bezierCurveTo(335, 115, 388, 240, 362, 384);
  ctx.stroke();

  // Underground service tunnels in dark graphite pencil
  ctx.strokeStyle = '#36302a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, 300);
  ctx.lineTo(155, 252);
  ctx.lineTo(248, 198);
  ctx.lineTo(315, 130);
  ctx.lineTo(422, 88);
  ctx.moveTo(120, 96);
  ctx.lineTo(248, 198);
  ctx.lineTo(298, 294);
  ctx.stroke();

  // Secondary dotted conduits
  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = '#4c4237';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(86, 185);
  ctx.lineTo(248, 198);
  ctx.lineTo(432, 224);
  ctx.stroke();
  ctx.setLineDash([]);

  // Sector Alpha red pencil ring & crosshairs
  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(250, 196, 56, 44, -0.18, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(250, 196, 12, 0, Math.PI * 2);
  ctx.moveTo(222, 196);
  ctx.lineTo(278, 196);
  ctx.moveTo(250, 168);
  ctx.lineTo(250, 224);
  ctx.stroke();

  // Handwritten-style map labels
  ctx.fillStyle = '#2d241b';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('PODZIEMIA NOWEJ WARSZAWY // 2036', 24, 38);
  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('SEKTOR ALFA', 194, 140);
  ctx.fillStyle = '#3b3024';
  ctx.font = '13px monospace';
  ctx.fillText('CYBERBLOK 4 (POZ -2)', 48, 326);
  ctx.fillText('HYPERQUANTUM CPU', 284, 254);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPcbTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1f452d';
  ctx.fillRect(0, 0, 128, 128);

  // Copper bus traces
  ctx.strokeStyle = '#d98a3c';
  ctx.lineWidth = 2;
  for (let i = 14; i < 116; i += 10) {
    ctx.beginPath();
    ctx.moveTo(8, i);
    ctx.lineTo(54, i);
    ctx.lineTo(74, i + (i % 20 === 0 ? 5 : -5));
    ctx.lineTo(120, i + (i % 20 === 0 ? 5 : -5));
    ctx.stroke();
  }
  // Solder pads
  ctx.fillStyle = '#cbd5e1';
  for (let i = 14; i < 116; i += 20) {
    ctx.beginPath();
    ctx.arc(22, i, 3, 0, Math.PI * 2);
    ctx.arc(104, i, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createClashStickerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  // Matte-black aluminum 2.5" SATA SSD shell
  ctx.fillStyle = '#181b20';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 120, 120);

  // Corner mounting screw holes
  ctx.fillStyle = '#64748b';
  for (const [sx, sy] of [
    [13, 13],
    [115, 13],
    [13, 115],
    [115, 115],
  ]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Worn royal-blue Clash Royale sticker tilted across the drive top
  ctx.save();
  ctx.translate(64, 62);
  ctx.rotate(-0.14);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(-44, -30, 88, 60);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.strokeRect(-42, -28, 84, 56);

  // Golden crown emblem
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(-22, 6);
  ctx.lineTo(-26, -14);
  ctx.lineTo(-11, -3);
  ctx.lineTo(0, -19);
  ctx.lineTo(11, -3);
  ctx.lineTo(26, -14);
  ctx.lineTo(22, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(-20, 7, 40, 6);

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('FIFI · 2020', 0, 24);
  ctx.restore();

  // Scuffs & scratches from 16 years of wear
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 42);
  ctx.lineTo(92, 68);
  ctx.moveTo(32, 92);
  ctx.lineTo(78, 84);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface HeroActorRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  cigaretteTip?: THREE.Mesh;
  backpack?: THREE.Group;
}

function buildEpilogueHero(
  kind: 'fagatka' | 'flager' | 'kondzio',
  flannelTex: THREE.CanvasTexture
): HeroActorRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skinMat = new THREE.MeshStandardMaterial({
    color: kind === 'flager' ? 0xcba184 : 0xdcb79c,
    roughness: 0.62,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: kind === 'flager' ? 0x3b3835 : kind === 'kondzio' ? 0x3a2618 : 0x1a1512,
    roughness: 0.88,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: kind === 'kondzio' ? 0x4f3a25 : 0x2a2119,
    roughness: 0.78,
    metalness: 0.12,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: kind === 'fagatka' ? 0x49503b : kind === 'flager' ? 0x2b3036 : 0x3c434d,
    roughness: 0.88,
  });
  const jacketMat =
    kind === 'kondzio'
      ? new THREE.MeshStandardMaterial({
          map: flannelTex,
          roughness: 0.88,
          metalness: 0.04,
        })
      : new THREE.MeshStandardMaterial({
          color: kind === 'fagatka' ? 0x4b3525 : 0x242930,
          roughness: kind === 'fagatka' ? 0.68 : 0.76,
          metalness: 0.1,
        });
  const wornPatchMat = new THREE.MeshStandardMaterial({
    color: 0x6f553d,
    roughness: 0.92,
  });

  // Legs
  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.12, 0.62, 0);
    body.add(leg);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.52, 10), pantsMat);
    thigh.position.y = -0.26;
    thigh.castShadow = true;
    leg.add(thigh);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.25), bootMat);
    boot.position.set(0, -0.55, 0.035);
    boot.castShadow = true;
    leg.add(boot);
    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Torso
  const torsoW = kind === 'flager' ? 0.5 : 0.44;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoW, 0.56, 0.27), jacketMat);
  torso.position.set(0, 0.9, 0);
  torso.castShadow = true;
  body.add(torso);

  // Inner shirt stripe
  const innerMat = new THREE.MeshStandardMaterial({
    color: kind === 'fagatka' ? 0x6f767f : kind === 'flager' ? 0x3f434a : 0x5c2c20,
    roughness: 0.88,
  });
  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.28), innerMat);
  innerShirt.position.set(0, 0.9, 0.004);
  body.add(innerShirt);

  // Flager's hood collar (down behind neck)
  if (kind === 'flager') {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.24), jacketMat);
    hood.position.set(0, 1.18, -0.05);
    body.add(hood);
  }

  // Arms
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * (torsoW * 0.5 + 0.065), 1.12, 0);
    body.add(arm);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.054, 0.46, 10), jacketMat);
    sleeve.position.y = -0.22;
    sleeve.castShadow = true;
    arm.add(sleeve);

    // Worn-out leather elbow patches on Fagatka's 2036 jacket
    if (kind === 'fagatka') {
      const patch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.06), wornPatchMat);
      patch.position.set(0, -0.22, -0.045);
      arm.add(patch);
    }

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), skinMat);
    hand.position.set(0, -0.47, 0.01);
    arm.add(hand);

    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.24, 0);
  body.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), skinMat);
  cranium.scale.set(0.92, 1.07, 0.95);
  cranium.position.y = 0.14;
  cranium.castShadow = true;
  head.add(cranium);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hair.position.set(0, 0.165, -0.012);
  head.add(hair);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1b1714 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), eyeMat);
    eye.position.set(s * 0.046, 0.145, 0.125);
    head.add(eye);
  }

  // Fagatka's 2036 signature: rubber plug + black insulating tape over the steel port on his nape
  let cigaretteTip: THREE.Mesh | undefined;
  if (kind === 'fagatka') {
    const plugMat = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.9 });
    const tapeMat = new THREE.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.45, metalness: 0.08 });
    const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 10), plugMat);
    plug.rotation.x = Math.PI / 2;
    plug.position.set(0, 0.055, -0.135);
    head.add(plug);

    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.014), tapeMat);
    tape.position.set(0, 0.055, -0.148);
    tape.rotation.z = 0.14;
    head.add(tape);

    // Crooked real hand-rolled cigarette in right hand
    const cigGroup = new THREE.Group();
    cigGroup.position.set(0, -0.47, 0.055);
    cigGroup.rotation.set(0.35, 0.25, -0.18);
    const paper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.007, 0.085, 6),
      new THREE.MeshStandardMaterial({ color: 0xefe7d6, roughness: 0.9 })
    );
    paper.rotation.x = Math.PI / 2;
    paper.position.z = 0.042;
    cigGroup.add(paper);

    cigaretteTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.01, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xff6a1a })
    );
    cigaretteTip.position.z = 0.086;
    cigGroup.add(cigaretteTip);
    rightArm.add(cigGroup);
  }

  // Flager's 2036 dusty bulging canvas backpack (NO tactical visor!)
  let backpack: THREE.Group | undefined;
  if (kind === 'flager') {
    const stubble = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.06, 0.09),
      new THREE.MeshStandardMaterial({ color: 0x4c3f36, roughness: 0.95 })
    );
    stubble.position.set(0, 0.06, 0.095);
    head.add(stubble);

    backpack = new THREE.Group();
    const packMat = new THREE.MeshStandardMaterial({ color: 0x5c5848, roughness: 0.92 });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x35312a, roughness: 0.85 });
    const mainPack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.22), packMat);
    mainPack.castShadow = true;
    backpack.add(mainPack);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.24), strapMat);
    flap.position.y = 0.18;
    backpack.add(flap);
    const sidePouch = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.14), strapMat);
    sidePouch.position.set(0.2, -0.05, 0);
    backpack.add(sidePouch);
    backpack.position.set(0, 0.92, -0.24);
    body.add(backpack);
  }

  // Kondzio's red pencil prop in hand (subtle, visible in Act 2)
  if (kind === 'kondzio') {
    const pencil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.006, 0.16, 6),
      new THREE.MeshStandardMaterial({ color: 0xc22b2b, roughness: 0.65 })
    );
    pencil.position.set(0, -0.47, 0.06);
    pencil.rotation.x = Math.PI / 2.2;
    rightArm.add(pencil);
  }

  return {
    root,
    body,
    head,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    cigaretteTip,
    backpack,
  };
}

function buildRustyBicycle(): {
  group: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
} {
  const group = new THREE.Group();
  const rustMat = new THREE.MeshStandardMaterial({
    color: 0x6b3b24,
    roughness: 0.82,
    metalness: 0.42,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x222325, roughness: 0.92 });
  const spokeMat = new THREE.MeshStandardMaterial({
    color: 0x8a837a,
    roughness: 0.55,
    metalness: 0.6,
  });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.85 });

  const buildWheel = (x: number) => {
    const wheel = new THREE.Group();
    wheel.position.set(x, 0.34, 0);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 8, 20), tireMat);
    tire.castShadow = true;
    wheel.add(tire);
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.62, 4), spokeMat);
      spoke.rotation.z = (i * Math.PI) / 4;
      wheel.add(spoke);
    }
    group.add(wheel);
    return wheel;
  };

  const rearWheel = buildWheel(-0.56);
  const frontWheel = buildWheel(0.56);

  const addTube = (p1: [number, number, number], p2: [number, number, number], radius = 0.02) => {
    const v1 = new THREE.Vector3(...p1);
    const v2 = new THREE.Vector3(...p2);
    const len = v1.distanceTo(v2);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 6), rustMat);
    tube.position.copy(v1).add(v2).multiplyScalar(0.5);
    tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.clone().sub(v1).normalize());
    tube.castShadow = true;
    group.add(tube);
  };

  addTube([-0.56, 0.34, 0], [-0.08, 0.36, 0]);
  addTube([-0.56, 0.34, 0], [-0.22, 0.78, 0]);
  addTube([-0.08, 0.36, 0], [-0.22, 0.84, 0]);
  addTube([-0.08, 0.36, 0], [0.42, 0.82, 0]);
  addTube([-0.22, 0.78, 0], [0.42, 0.82, 0]);
  addTube([0.56, 0.34, 0], [0.38, 0.94, 0]);

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 6), rustMat);
  handlebar.rotation.x = Math.PI / 2;
  handlebar.position.set(0.38, 0.95, 0);
  group.add(handlebar);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.13), seatMat);
  saddle.position.set(-0.24, 0.88, 0);
  group.add(saddle);

  return { group, frontWheel, rearWheel };
}

function buildPlasticCrate(colorHex: number): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.72,
    metalness: 0.06,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.44), mat);
  base.position.y = 0.22;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.48), mat);
  rim.position.y = 0.44;
  group.add(rim);
  return group;
}

function buildPolytunnel(length: number, width: number, height: number): THREE.Group {
  const group = new THREE.Group();
  const hoopMat = new THREE.MeshStandardMaterial({
    color: 0x767c80,
    roughness: 0.55,
    metalness: 0.62,
  });
  const foilMat = new THREE.MeshStandardMaterial({
    color: 0xe6e8dc,
    roughness: 0.38,
    metalness: 0.04,
    transparent: true,
    opacity: 0.46,
    side: THREE.DoubleSide,
  });

  // Arched foil shell
  const shellGeo = new THREE.CylinderGeometry(width * 0.5, width * 0.5, length, 16, 1, true, 0, Math.PI);
  shellGeo.rotateZ(Math.PI / 2);
  shellGeo.rotateY(Math.PI / 2);
  shellGeo.scale(1, height / (width * 0.5), 1);
  const shell = new THREE.Mesh(shellGeo, foilMat);
  shell.position.y = 0.02;
  group.add(shell);

  // Steel arched ribs
  const ribCount = 6;
  for (let i = 0; i < ribCount; i++) {
    const z = -length * 0.5 + (i / (ribCount - 1)) * length;
    const ribGeo = new THREE.TorusGeometry(width * 0.5, 0.032, 6, 16, Math.PI);
    ribGeo.scale(1, height / (width * 0.5), 1);
    const rib = new THREE.Mesh(ribGeo, hoopMat);
    rib.position.set(0, 0.02, z);
    group.add(rib);
  }

  return group;
}

export class EpilogueSceneController {
  private container: HTMLElement;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTexture: THREE.Texture;
  private proceduralTextures: THREE.Texture[] = [];

  private dayFarmGroup = new THREE.Group();
  private eveningCabinGroup = new THREE.Group();
  private nightHorizonGroup = new THREE.Group();

  // Dynamic lights
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private cabinLampLight: THREE.PointLight;
  private cabinWindowFill: THREE.PointLight;
  private droneBeaconLight: THREE.PointLight;

  // Animated Day Farm actors & props
  private dayFagatka!: HeroActorRig;
  private dayFlager!: HeroActorRig;
  private dayFlagerDroppedBag!: THREE.Group;
  private dayKondzio!: HeroActorRig;
  private dayBike!: { group: THREE.Group; frontWheel: THREE.Group; rearWheel: THREE.Group };
  private generatorGroup!: THREE.Group;
  private smokePuffs: { mesh: THREE.Sprite; age: number; life: number; origin: THREE.Vector3; driftX: number }[] = [];
  private dustPuffs: { mesh: THREE.Sprite; age: number; life: number }[] = [];

  // Animated Evening Cabin actors & props
  private cabinFagatka!: HeroActorRig;
  private cabinFlager!: HeroActorRig;
  private cabinKondzio!: HeroActorRig;
  private cabinLampFlame!: THREE.Mesh;
  private cabinNotebook!: THREE.Group;
  private cabinPcbArtifact!: THREE.Group;
  private cabinSolderingIron!: THREE.Group;
  private cabinSteamPuffs: { mesh: THREE.Sprite; age: number; life: number }[] = [];

  // Animated Night Horizon actors & props
  private nightWindowMat!: THREE.MeshBasicMaterial;
  private nightDroneGroup!: THREE.Group;
  private nightDroneBeam!: THREE.Mesh;
  private nightSilhouettes!: THREE.Group;

  /** The people with their models; the blocks above stand in until all three are loaded. */
  private cast: { day: Record<HeroId, EpilogueHero>; evening: Record<HeroId, EpilogueHero> } | null = null;
  private currentSpeaker: EpilogueBeat['speaker'] = 'system';
  private sitsDown = false;
  private unsubscribeGlb: () => void;

  // Choreography state (zero allocations per frame)
  private currentAct: EpilogueActId = 'day_farm';
  private currentStageCue: EpilogueStagingCue = 'farm_establishing';
  private targetCamPos = new THREE.Vector3(-7.5, 4.1, 10.2);
  private targetCamLook = new THREE.Vector3(0.2, 1.3, -1.5);
  private currentCamLook = new THREE.Vector3(0.2, 1.3, -1.5);
  private targetFov = 44;
  private camDamp = 1.8;
  private stageTime = 0;
  private elapsed = 0;
  private paused = false;

  private rafId: number | null = null;
  private pendingTimer: number | null = null;
  private lastTime = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, initialBeat: EpilogueBeat, hasFifiDrive = false) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = createStudioRenderer(container, this.isSoftwareGl);
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc9b592);
    this.scene.fog = new THREE.FogExp2(0xc4b08e, 0.02);

    const rect = container.getBoundingClientRect();
    const aspect = Math.max(1, rect.width) / Math.max(1, rect.height);
    this.camera = new THREE.PerspectiveCamera(initialBeat.camera.fov ?? 44, aspect, 0.1, 160);
    this.camera.position.set(...initialBeat.camera.pos);
    this.currentCamLook.set(...initialBeat.camera.lookAt);
    this.camera.lookAt(this.currentCamLook);

    this.envTexture = attachRoomEnvironment(this.renderer, this.scene);

    // Core lights switched/tuned per act
    this.hemiLight = new THREE.HemisphereLight(0xe5eff7, 0x6b583e, 1.15);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe1ac, 2.5);
    this.sunLight.position.set(16, 14, 10);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 1;
      this.sunLight.shadow.camera.far = 55;
      this.sunLight.shadow.camera.left = -16;
      this.sunLight.shadow.camera.right = 16;
      this.sunLight.shadow.camera.top = 16;
      this.sunLight.shadow.camera.bottom = -16;
      this.sunLight.shadow.bias = -0.0005;
    }
    this.scene.add(this.sunLight);

    this.cabinLampLight = new THREE.PointLight(0xffa442, 0, 10, 1.45);
    this.cabinLampLight.position.set(-0.34, 1.05, -0.22);
    this.scene.add(this.cabinLampLight);

    this.cabinWindowFill = new THREE.PointLight(0x304970, 0, 8, 1.6);
    this.cabinWindowFill.position.set(0.0, 1.7, -2.1);
    this.scene.add(this.cabinWindowFill);

    this.droneBeaconLight = new THREE.PointLight(0xd9541e, 0, 48, 1.4);
    this.droneBeaconLight.position.set(0, 12, -38);
    this.scene.add(this.droneBeaconLight);

    // Shared procedural textures
    const puffTex = createSoftPuffTexture();
    const timberTex = createTimberTexture();
    const darkTimberTex = createTimberTexture('#463324', '#261a11');
    const soilTex = createSoilTexture();
    const flannelTex = createFlannelTexture();
    const mapTex = createUndergroundMapTexture();
    const pcbTex = createPcbTexture();
    const clashSsdTex = createClashStickerTexture();
    this.proceduralTextures.push(
      puffTex,
      timberTex,
      darkTimberTex,
      soilTex,
      flannelTex,
      mapTex,
      pcbTex,
      clashSsdTex
    );

    this.buildDayFarmScene(timberTex, soilTex, flannelTex, puffTex);
    this.buildEveningCabinScene(
      darkTimberTex,
      flannelTex,
      mapTex,
      pcbTex,
      puffTex,
      clashSsdTex,
      hasFifiDrive
    );
    this.buildNightHorizonScene(darkTimberTex);

    this.scene.add(this.dayFarmGroup);
    this.scene.add(this.eveningCabinGroup);
    this.scene.add(this.nightHorizonGroup);

    this.castHeroes();
    this.unsubscribeGlb = subscribeCustomGlbRegistry(() => this.castHeroes());
    this.applyBeat(initialBeat, true);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.lastTime = performance.now();
    this.tick(this.lastTime);
  }

  private buildDayFarmScene(
    timberTex: THREE.CanvasTexture,
    soilTex: THREE.CanvasTexture,
    flannelTex: THREE.CanvasTexture,
    puffTex: THREE.CanvasTexture
  ): void {
    // Open Dead Zone ground plane with subtle rural undulations (no boxed walls)
    const groundGeo = new THREE.PlaneGeometry(110, 110, 32, 32);
    groundGeo.rotateX(-Math.PI / 2);
    const posAttr = groundGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const distFromYard = Math.hypot(x, z);
      const hillFactor = Math.max(0, (distFromYard - 11) * 0.045);
      const y = (Math.sin(x * 0.11) * Math.cos(z * 0.09) + Math.sin((x + z) * 0.06)) * hillFactor;
      posAttr.setY(i, y);
    }
    groundGeo.computeVertexNormals();
    const ground = new THREE.Mesh(
      groundGeo,
      new THREE.MeshStandardMaterial({ map: soilTex, roughness: 0.96, metalness: 0.02 })
    );
    ground.receiveShadow = true;
    this.dayFarmGroup.add(ground);

    // Sandy dirt road curving from right bend past the shack
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x9c8662,
      roughness: 0.95,
      metalness: 0.02,
    });
    const roadPoints = [
      new THREE.Vector3(-4, 0.025, 6.2),
      new THREE.Vector3(1.4, 0.025, 3.2),
      new THREE.Vector3(6.8, 0.025, 2.4),
      new THREE.Vector3(15.5, 0.04, 5.8),
      new THREE.Vector3(24.0, 0.12, 11.0),
    ];
    for (let i = 0; i < roadPoints.length - 1; i++) {
      const a = roadPoints[i];
      const b = roadPoints[i + 1];
      const len = a.distanceTo(b) + 0.8;
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.4), roadMat);
      seg.rotation.x = -Math.PI / 2;
      seg.rotation.z = -Math.atan2(b.z - a.z, b.x - a.x);
      seg.position.copy(a).add(b).multiplyScalar(0.5);
      seg.receiveShadow = true;
      this.dayFarmGroup.add(seg);
    }

    // Wooden shack (barak) behind Fagatka
    const shack = new THREE.Group();
    shack.position.set(0.2, 0, -2.85);
    const shackBody = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 2.6, 3.4),
      new THREE.MeshStandardMaterial({ map: timberTex, roughness: 0.9 })
    );
    shackBody.position.y = 1.3;
    shackBody.castShadow = true;
    shackBody.receiveShadow = true;
    shack.add(shackBody);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(5.8, 0.16, 4.1),
      new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.72, metalness: 0.35 })
    );
    roof.position.set(0, 2.75, 0.08);
    roof.rotation.x = 0.09;
    roof.castShadow = true;
    shack.add(roof);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 1.95, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x3f2d1e, roughness: 0.92 })
    );
    door.position.set(-0.9, 0.98, 1.68);
    shack.add(door);

    const porch = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.14, 1.05),
      new THREE.MeshStandardMaterial({ color: 0x523f2f, roughness: 0.94 })
    );
    porch.position.set(-0.9, 0.07, 2.15);
    porch.receiveShadow = true;
    shack.add(porch);

    const windowFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.75, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x302318, roughness: 0.88 })
    );
    windowFrame.position.set(1.15, 1.55, 1.68);
    shack.add(windowFrame);

    const windowPane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.78, 0.58),
      new THREE.MeshStandardMaterial({ color: 0x2d353b, roughness: 0.25, metalness: 0.35 })
    );
    windowPane.position.set(1.15, 1.55, 1.75);
    shack.add(windowPane);
    this.dayFarmGroup.add(shack);

    // Tin shelter beside the shack
    const shelter = placeCityModel('tin_shelter', null, TIN_SHELTER);
    if (shelter) this.dayFarmGroup.add(shelter);

    // 3 Gardening Polytunnels (Paulina's lettuce farm)
    const tunnelPositions: [number, number][] = [
      [-6.8, -5.8],
      [-3.2, -7.8],
      [-10.4, -4.4],
    ];
    tunnelPositions.forEach(([tx, tz]) => {
      const tunnel = buildPolytunnel(7.4, 2.7, 2.15);
      tunnel.position.set(tx, 0, tz);
      this.dayFarmGroup.add(tunnel);
    });

    // Instanced rows of green lettuce heads (open garden beds + inside tunnels)
    const lettuceGeo = new THREE.DodecahedronGeometry(0.18, 0);
    const lettuceMat = new THREE.MeshStandardMaterial({ color: 0x558b38, roughness: 0.78 });
    const lettucePositions: [number, number, number][] = [];
    // Open rows in front/left of tunnels
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 10; col++) {
        lettucePositions.push([-8.5 + row * 1.15, 0.13, 0.8 + col * 0.62 - 4.5]);
      }
    }
    // Rows inside tunnels
    tunnelPositions.forEach(([tx, tz]) => {
      for (const offset of [-0.65, 0.65]) {
        for (let i = 0; i < 8; i++) {
          lettucePositions.push([tx + offset, 0.13, tz - 3.0 + i * 0.82]);
        }
      }
    });
    const lettuceInst = new THREE.InstancedMesh(lettuceGeo, lettuceMat, lettucePositions.length);
    const dummy = new THREE.Object3D();
    lettucePositions.forEach(([lx, ly, lz], idx) => {
      dummy.position.set(lx, ly, lz);
      dummy.scale.set(1.1 + (idx % 3) * 0.12, 0.68, 1.1 + ((idx + 1) % 3) * 0.12);
      dummy.rotation.y = idx * 0.7;
      dummy.updateMatrix();
      lettuceInst.setMatrixAt(idx, dummy.matrix);
    });
    lettuceInst.instanceMatrix.needsUpdate = true;
    this.dayFarmGroup.add(lettuceInst);

    // Distant treeline framing the Dead Zone horizon (InstancedMesh trunks + foliage)
    const treePositions: [number, number, number][] = [];
    for (let i = 0; i < 38; i++) {
      const angle = (i / 38) * Math.PI * 1.55 + Math.PI * 0.72;
      const dist = 17 + (i % 5) * 3.4;
      treePositions.push([Math.cos(angle) * dist, 0, Math.sin(angle) * dist - 4]);
    }
    const trunkInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.16, 0.24, 2.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x473524, roughness: 0.94 }),
      treePositions.length
    );
    const crownInst = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1.55, 4.4, 7),
      new THREE.MeshStandardMaterial({ color: 0x3c5431, roughness: 0.88 }),
      treePositions.length
    );
    treePositions.forEach(([tx, , tz], i) => {
      const scale = 0.85 + (i % 4) * 0.24;
      dummy.position.set(tx, 1.0 * scale, tz);
      dummy.scale.setScalar(scale);
      dummy.rotation.y = i * 0.9;
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 3.6 * scale, tz);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    this.dayFarmGroup.add(trunkInst, crownInst);

    // Vintage combustion generator (zero ICs!) beside the shack
    this.generatorGroup = new THREE.Group();
    this.generatorGroup.position.set(-3.45, 0, -1.6);
    const genFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.64, 0.62),
      new THREE.MeshStandardMaterial({ color: 0x48523d, roughness: 0.74, metalness: 0.45 })
    );
    genFrame.position.y = 0.34;
    genFrame.castShadow = true;
    this.generatorGroup.add(genFrame);
    const genTank = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.18, 0.52),
      new THREE.MeshStandardMaterial({ color: 0x7d3221, roughness: 0.65, metalness: 0.35 })
    );
    genTank.position.y = 0.72;
    this.generatorGroup.add(genTank);
    const exhaust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.055, 0.42, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.8, metalness: 0.55 })
    );
    exhaust.position.set(-0.34, 0.75, 0);
    this.generatorGroup.add(exhaust);
    this.dayFarmGroup.add(this.generatorGroup);

    // Two upturned plastic crates in front of the wooden shack
    const crate1 = buildPlasticCrate(0x3a5269);
    crate1.position.set(-0.92, 0, 0.36);
    crate1.rotation.y = 0.24;
    const crate2 = buildPlasticCrate(0x565a52);
    crate2.position.set(0.92, 0, 0.48);
    crate2.rotation.y = -0.32;
    this.dayFarmGroup.add(crate1, crate2);

    // Heroes in Act 1
    this.dayFagatka = buildEpilogueHero('fagatka', flannelTex);
    this.dayFagatka.root.position.set(-0.92, 0, 0.36);
    this.dayFagatka.root.rotation.y = 0.48;
    this.dayFarmGroup.add(this.dayFagatka.root);

    this.dayFlager = buildEpilogueHero('flager', flannelTex);
    this.dayFlager.root.position.set(8.2, 0, 3.0);
    this.dayFlager.root.rotation.y = -1.2;
    this.dayFarmGroup.add(this.dayFlager.root);

    // Flager's dropped backpack on the grass beside crate2
    this.dayFlagerDroppedBag = new THREE.Group();
    const droppedBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.22, 0.46),
      new THREE.MeshStandardMaterial({ color: 0x5c5848, roughness: 0.92 })
    );
    droppedBody.position.y = 0.11;
    droppedBody.rotation.y = 0.45;
    droppedBody.castShadow = true;
    this.dayFlagerDroppedBag.add(droppedBody);
    this.dayFlagerDroppedBag.position.set(1.55, 0, 0.95);
    this.dayFlagerDroppedBag.visible = false;
    this.dayFarmGroup.add(this.dayFlagerDroppedBag);

    this.dayKondzio = buildEpilogueHero('kondzio', flannelTex);
    this.dayKondzio.root.position.set(12.0, 0, 4.4);
    this.dayKondzio.root.visible = false;
    this.dayFarmGroup.add(this.dayKondzio.root);

    this.dayBike = buildRustyBicycle();
    this.dayBike.group.position.set(12.0, 0, 4.4);
    this.dayBike.group.visible = false;
    this.dayFarmGroup.add(this.dayBike.group);

    // Soft cigarette smoke & generator exhaust sprites
    for (let i = 0; i < 6; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: puffTex,
          color: 0xe6e0d4,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        })
      );
      sprite.scale.set(0.14, 0.14, 1);
      this.dayFarmGroup.add(sprite);
      this.smokePuffs.push({
        mesh: sprite,
        age: (i / 6) * 2.4,
        life: 2.4,
        origin: new THREE.Vector3(-0.68, 1.05, 0.62),
        driftX: 0.08,
      });
    }

    // Road dust cloud puffs for Flager's & Kondzio's arrival
    for (let i = 0; i < 8; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: puffTex,
          color: 0xc8b28e,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      sprite.scale.set(0.7, 0.55, 1);
      this.dayFarmGroup.add(sprite);
      this.dustPuffs.push({ mesh: sprite, age: i * 0.25, life: 2.0 });
    }
  }

  private buildEveningCabinScene(
    darkTimberTex: THREE.CanvasTexture,
    flannelTex: THREE.CanvasTexture,
    mapTex: THREE.CanvasTexture,
    pcbTex: THREE.CanvasTexture,
    puffTex: THREE.CanvasTexture,
    clashSsdTex: THREE.CanvasTexture,
    hasFifiDrive: boolean
  ): void {
    const wallMat = new THREE.MeshStandardMaterial({ map: darkTimberTex, roughness: 0.92 });
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x352519,
      roughness: 0.88,
      metalness: 0.04,
    });

    // Floor & warm wooden cabin walls
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 6.4), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.eveningCabinGroup.add(floor);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.2, 0.18), wallMat);
    backWall.position.set(0, 1.6, -2.45);
    this.eveningCabinGroup.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, 6.4), wallMat);
    leftWall.position.set(-3.55, 1.6, 0.6);
    this.eveningCabinGroup.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, 6.4), wallMat);
    rightWall.position.set(3.55, 1.6, 0.6);
    this.eveningCabinGroup.add(rightWall);

    // Back window showing dark twilight polytunnel silhouette outside
    const windowRecess = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 1.05),
      new THREE.MeshBasicMaterial({ color: 0x101c30 })
    );
    windowRecess.position.set(0, 1.72, -2.34);
    this.eveningCabinGroup.add(windowRecess);

    const mullionMat = new THREE.MeshStandardMaterial({ color: 0x261a11, roughness: 0.9 });
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.05, 0.06), mullionMat);
    mullionV.position.set(0, 1.72, -2.31);
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.06, 0.06), mullionMat);
    mullionH.position.set(0, 1.72, -2.31);
    this.eveningCabinGroup.add(mullionV, mullionH);

    // Scratched wooden table
    const tableGroup = new THREE.Group();
    const tableMat = new THREE.MeshStandardMaterial({ map: darkTimberTex, roughness: 0.84 });
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 1.15), tableMat);
    tableTop.position.y = 0.78;
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    tableGroup.add(tableTop);
    for (const lx of [-0.78, 0.78]) {
      for (const lz of [-0.48, 0.48]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.08), tableMat);
        leg.position.set(lx, 0.38, lz);
        tableGroup.add(leg);
      }
    }
    this.eveningCabinGroup.add(tableGroup);

    // Crumpled paper map of underground Nowa Warszawa weighted by two stones
    const mapMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.68, 8, 6),
      new THREE.MeshStandardMaterial({
        map: mapTex,
        roughness: 0.9,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    );
    mapMesh.rotation.x = -Math.PI / 2;
    mapMesh.rotation.z = 0.05;
    mapMesh.position.set(0.0, 0.826, 0.06);
    // Subtle corner lift for realism
    const mapPos = mapMesh.geometry.attributes.position;
    for (let i = 0; i < mapPos.count; i++) {
      const mx = mapPos.getX(i);
      const my = mapPos.getY(i);
      mapPos.setZ(i, Math.sin(mx * 9) * Math.cos(my * 8) * 0.004);
    }
    mapMesh.geometry.computeVertexNormals();
    this.eveningCabinGroup.add(mapMesh);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x67635c, roughness: 0.94 });
    const stone1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.048, 0), stoneMat);
    stone1.scale.set(1.2, 0.65, 0.95);
    stone1.position.set(-0.4, 0.845, 0.34);
    const stone2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.044, 0), stoneMat);
    stone2.scale.set(1.1, 0.6, 1.0);
    stone2.position.set(0.41, 0.842, -0.22);
    this.eveningCabinGroup.add(stone1, stone2);

    // Hero Kerosene Lamp
    const lampGroup = new THREE.Group();
    lampGroup.position.set(-0.34, 0.82, -0.22);
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xa67c37,
      roughness: 0.42,
      metalness: 0.78,
    });
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.09, 14), brassMat);
    lampBase.position.y = 0.045;
    lampGroup.add(lampBase);

    const lampChimney = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.065, 0.24, 14, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xffeacc,
        transparent: true,
        opacity: 0.34,
        roughness: 0.12,
        side: THREE.DoubleSide,
      })
    );
    lampChimney.position.y = 0.21;
    lampGroup.add(lampChimney);

    const lampCap = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.062, 0.03, 12), brassMat);
    lampCap.position.y = 0.34;
    lampGroup.add(lampCap);

    this.cabinLampFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.022, 0.075, 8),
      new THREE.MeshBasicMaterial({ color: 0xffc663 })
    );
    this.cabinLampFlame.position.y = 0.155;
    lampGroup.add(this.cabinLampFlame);
    this.eveningCabinGroup.add(lampGroup);

    // Coffee mug + rising steam
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.042, 0.095, 12),
      new THREE.MeshStandardMaterial({ color: 0xc2bab0, roughness: 0.65 })
    );
    mug.position.set(-0.58, 0.868, 0.24);
    this.eveningCabinGroup.add(mug);

    for (let i = 0; i < 3; i++) {
      const steam = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: puffTex,
          color: 0xefe3d2,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
        })
      );
      steam.scale.set(0.11, 0.11, 1);
      this.eveningCabinGroup.add(steam);
      this.cabinSteamPuffs.push({ mesh: steam, age: i * 0.7, life: 2.1 });
    }

    // Rusty Soldering Iron
    this.cabinSolderingIron = new THREE.Group();
    this.cabinSolderingIron.position.set(IRON[0], 0.836, IRON[1]);
    this.cabinSolderingIron.rotation.y = 1.21;
    const ironHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.017, 0.15, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c3621, roughness: 0.86 })
    );
    ironHandle.rotation.z = Math.PI / 2;
    const ironShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.007, 0.16, 8),
      new THREE.MeshStandardMaterial({ color: 0x6b4532, roughness: 0.68, metalness: 0.58 })
    );
    ironShaft.rotation.z = Math.PI / 2;
    ironShaft.position.x = -0.14;
    const ironTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.009, 0.045, 6),
      new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.5, metalness: 0.72 })
    );
    ironTip.rotation.z = Math.PI / 2;
    ironTip.position.x = -0.235;
    this.cabinSolderingIron.add(ironHandle, ironShaft, ironTip);
    this.eveningCabinGroup.add(this.cabinSolderingIron);

    // Flager's 5-year hand-mapped notebook (appears on beat 14)
    this.cabinNotebook = new THREE.Group();
    this.cabinNotebook.position.set(0.52, 0.84, -0.12);
    this.cabinNotebook.rotation.y = 0.28;
    const nbCover = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.045, 0.31),
      new THREE.MeshStandardMaterial({ color: 0x2a241e, roughness: 0.88 })
    );
    const nbPages = new THREE.Mesh(
      new THREE.BoxGeometry(0.225, 0.036, 0.295),
      new THREE.MeshStandardMaterial({ color: 0xdccfb4, roughness: 0.92 })
    );
    nbPages.position.x = 0.01;
    this.cabinNotebook.add(nbCover, nbPages);
    this.cabinNotebook.visible = false;
    this.eveningCabinGroup.add(this.cabinNotebook);

    // Fagatka's handmade analog PCB with DDR4 chips & thick copper edge connector (appears on beat 15)
    this.cabinPcbArtifact = new THREE.Group();
    this.cabinPcbArtifact.position.set(0.02, 0.838, 0.04);
    this.cabinPcbArtifact.rotation.y = -0.18;
    const pcbBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.016, 0.14),
      new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.52, metalness: 0.25 })
    );
    this.cabinPcbArtifact.add(pcbBoard);
    const chipMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.42, metalness: 0.3 });
    for (const cx of [-0.045, 0.035]) {
      const ddr4 = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.016, 0.075), chipMat);
      ddr4.position.set(cx, 0.014, -0.005);
      this.cabinPcbArtifact.add(ddr4);
    }
    const copperConn = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.024, 0.115),
      new THREE.MeshStandardMaterial({ color: 0xd47d38, roughness: 0.35, metalness: 0.82 })
    );
    copperConn.position.set(0.118, 0.004, 0);
    this.cabinPcbArtifact.add(copperConn);
    this.cabinPcbArtifact.visible = false;
    this.eveningCabinGroup.add(this.cabinPcbArtifact);

    // Easter Egg from Act II Quest „Echa z 2020: Skrytka Fifiego”:
    // Old physical 2.5" SATA SSD with worn Clash Royale sticker beside the Sector Alpha map
    if (hasFifiDrive) {
      const fifiSsdGroup = new THREE.Group();
      fifiSsdGroup.position.set(-0.56, 0.832, -0.02);
      fifiSsdGroup.rotation.y = 0.42;

      const ssdCasing = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.016, 0.155),
        new THREE.MeshStandardMaterial({
          map: clashSsdTex,
          roughness: 0.48,
          metalness: 0.35,
        })
      );
      fifiSsdGroup.add(ssdCasing);

      // Gold SATA connector pins at rear edge
      const sataPins = new THREE.Mesh(
        new THREE.BoxGeometry(0.075, 0.008, 0.014),
        new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.32, metalness: 0.84 })
      );
      sataPins.position.set(0, -0.002, 0.082);
      fifiSsdGroup.add(sataPins);

      this.eveningCabinGroup.add(fifiSsdGroup);
    }

    // Cabin Characters around the table
    this.cabinFagatka = buildEpilogueHero('fagatka', flannelTex);
    this.cabinFagatka.root.position.set(0.0, 0, -1.48);
    this.cabinFagatka.root.rotation.y = 0;
    this.eveningCabinGroup.add(this.cabinFagatka.root);

    this.cabinFlager = buildEpilogueHero('flager', flannelTex);
    this.cabinFlager.root.position.set(1.12, 0, 0.05);
    this.cabinFlager.root.rotation.y = -Math.PI / 2;
    if (this.cabinFlager.backpack) this.cabinFlager.backpack.visible = false;
    this.eveningCabinGroup.add(this.cabinFlager.root);

    this.cabinKondzio = buildEpilogueHero('kondzio', flannelTex);
    this.cabinKondzio.root.position.set(-1.1, 0, 0.12);
    this.cabinKondzio.root.rotation.y = Math.PI / 2;
    this.eveningCabinGroup.add(this.cabinKondzio.root);
  }

  private buildNightHorizonScene(darkTimberTex: THREE.CanvasTexture): void {
    // Dark cool Dead Zone field
    const field = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({ color: 0x161d24, roughness: 0.96 })
    );
    field.rotation.x = -Math.PI / 2;
    this.nightHorizonGroup.add(field);

    // Wooden cabin silhouette in foreground-left with kerosene window that extinguishes!
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 2.5, 3.2),
      new THREE.MeshStandardMaterial({ map: darkTimberTex, color: 0x453b34, roughness: 0.95 })
    );
    cabin.position.set(-4.6, 1.25, 3.2);
    this.nightHorizonGroup.add(cabin);

    this.nightWindowMat = new THREE.MeshBasicMaterial({ color: 0xffa742 });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.62), this.nightWindowMat);
    win.position.set(-2.38, 1.48, 3.2);
    win.rotation.y = Math.PI / 2;
    this.nightHorizonGroup.add(win);

    // Dark sleeping polytunnels along midground
    for (const [tx, tz] of [
      [-6.5, -5.0],
      [-2.2, -6.4],
      [4.5, -5.6],
    ]) {
      const tunnel = buildPolytunnel(7.0, 2.5, 1.9);
      tunnel.position.set(tx, 0, tz);
      this.nightHorizonGroup.add(tunnel);
    }

    // Dark treeline silhouette across horizon
    const treeMat = new THREE.MeshBasicMaterial({ color: 0x0b1118 });
    const treeGeo = new THREE.ConeGeometry(2.2, 6.2, 6);
    const treeInst = new THREE.InstancedMesh(treeGeo, treeMat, 36);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 36; i++) {
      const x = -46 + i * 2.7 + ((i % 3) - 1) * 0.6;
      const z = -19 - (i % 4) * 2.2;
      const s = 0.8 + (i % 5) * 0.16;
      dummy.position.set(x, 2.8 * s, z);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      treeInst.setMatrixAt(i, dummy.matrix);
    }
    treeInst.instanceMatrix.needsUpdate = true;
    this.nightHorizonGroup.add(treeInst);

    // Distant jagged Nowa Warszawa skyline silhouette + cold rusty atmospheric glow
    const skylineGroup = new THREE.Group();
    skylineGroup.position.set(0, 0, -56);
    const towerMat = new THREE.MeshBasicMaterial({ color: 0x090d14 });
    const towerSpecs = [
      [-22, 11, 3.4],
      [-17, 15, 2.8],
      [-12, 9, 4.2],
      [-6, 18, 3.1],
      [-1, 22, 3.8],
      [4.5, 16, 3.0],
      [9.5, 13, 3.6],
      [15, 19, 2.9],
      [21, 10, 4.0],
    ];
    towerSpecs.forEach(([x, h, w]) => {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, 3.0), towerMat);
      tower.position.set(x, h * 0.5, 0);
      skylineGroup.add(tower);
    });

    // Cold rusty glow band behind the distant skyline
    const glowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(78, 18),
      new THREE.MeshBasicMaterial({
        color: 0xa63f16,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );
    glowPlane.position.set(0, 7.5, -4);
    skylineGroup.add(glowPlane);
    this.nightHorizonGroup.add(skylineGroup);

    // Distant solitary scanning drone with rusty beam sweeping over Nowa Warszawa
    this.nightDroneGroup = new THREE.Group();
    this.nightDroneGroup.position.set(0, 15.5, -44);
    const droneCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    this.nightDroneGroup.add(droneCore);

    this.nightDroneBeam = new THREE.Mesh(
      new THREE.ConeGeometry(4.6, 18, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xd9561e,
        transparent: true,
        opacity: 0.17,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.nightDroneBeam.position.set(0, -9.0, 0);
    this.nightDroneGroup.add(this.nightDroneBeam);
    this.nightHorizonGroup.add(this.nightDroneGroup);

    // Three dark silhouettes stepping onto the path facing Nowa Warszawa
    this.nightSilhouettes = new THREE.Group();
    const silMat = new THREE.MeshBasicMaterial({ color: 0x0c1017 });
    [-0.95, 0.0, 0.92].forEach((sx, idx) => {
      const figure = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.18, 0.26), silMat);
      body.position.y = 0.82;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), silMat);
      head.position.y = 1.58;
      figure.add(body, head);
      figure.position.set(sx, 0, idx === 1 ? -0.35 : 0.05);
      this.nightSilhouettes.add(figure);
    });
    this.nightSilhouettes.position.set(0.0, 0, 1.8);
    this.nightHorizonGroup.add(this.nightSilhouettes);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public applyBeat(beat: EpilogueBeat, snapCamera = false): void {
    const actChanged = beat.act !== this.currentAct;
    this.currentAct = beat.act;
    this.sitsDown = beat.stageCue === 'flager_seated' && this.currentStageCue === 'flager_arrived';
    this.currentStageCue = beat.stageCue;
    this.currentSpeaker = beat.speaker;
    this.stageTime = 0;

    this.targetCamPos.set(...beat.camera.pos);
    this.targetCamLook.set(...beat.camera.lookAt);
    this.targetFov = beat.camera.fov ?? 42;
    this.camDamp = beat.camera.damp ?? 2.2;

    if (snapCamera || actChanged) {
      this.camera.position.copy(this.targetCamPos);
      this.currentCamLook.copy(this.targetCamLook);
      this.camera.fov = this.targetFov;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.currentCamLook);
    }

    // Toggle visible act scene group + atmosphere lighting
    this.dayFarmGroup.visible = beat.act === 'day_farm';
    this.eveningCabinGroup.visible = beat.act === 'evening_cabin';
    this.nightHorizonGroup.visible = beat.act === 'night_horizon';

    if (beat.act === 'day_farm') {
      this.scene.background = new THREE.Color(0xc9b592);
      this.scene.fog = new THREE.FogExp2(0xc4b08e, 0.02);
      this.hemiLight.color.setHex(0xe5eff7);
      this.hemiLight.groundColor.setHex(0x6b583e);
      this.hemiLight.intensity = 1.15;
      this.sunLight.intensity = 2.55;
      this.cabinLampLight.intensity = 0;
      this.cabinWindowFill.intensity = 0;
      this.droneBeaconLight.intensity = 0;
      this.renderer.toneMappingExposure = 1.06;
    } else if (beat.act === 'evening_cabin') {
      this.scene.background = new THREE.Color(0x0b0908);
      this.scene.fog = new THREE.FogExp2(0x110c09, 0.085);
      this.hemiLight.color.setHex(0x3a2d24);
      this.hemiLight.groundColor.setHex(0x18110c);
      this.hemiLight.intensity = 0.28;
      this.sunLight.intensity = 0.08;
      this.cabinLampLight.intensity = 4.4;
      this.cabinWindowFill.intensity = 0.65;
      this.droneBeaconLight.intensity = 0;
      this.renderer.toneMappingExposure = 1.12;
    } else {
      this.scene.background = new THREE.Color(0x090e18);
      this.scene.fog = new THREE.FogExp2(0x0b111e, 0.015);
      this.hemiLight.color.setHex(0x283a5c);
      this.hemiLight.groundColor.setHex(0x11151d);
      this.hemiLight.intensity = 0.42;
      this.sunLight.intensity = 0.18;
      this.cabinLampLight.intensity = 0;
      this.cabinWindowFill.intensity = 0;
      this.droneBeaconLight.intensity = 6.5;
      this.renderer.toneMappingExposure = 1.15;
    }

    this.applyStageSnapshots(beat.stageCue);
  }

  private applyStageSnapshots(cue: EpilogueStagingCue): void {
    // Act 1 props & visibility baselines
    const flagerDoneWalking =
      cue === 'flager_arrived' ||
      cue === 'flager_seated' ||
      cue === 'kondzio_arriving' ||
      cue === 'kondzio_parked' ||
      cue === 'fagatka_to_tunnel';
    const flagerSeated =
      cue === 'flager_seated' ||
      cue === 'kondzio_arriving' ||
      cue === 'kondzio_parked' ||
      cue === 'fagatka_to_tunnel';
    const kondzioVisible =
      cue === 'kondzio_arriving' || cue === 'kondzio_parked' || cue === 'fagatka_to_tunnel';

    if (this.dayFlager.backpack) {
      this.dayFlager.backpack.visible = !flagerDoneWalking;
    }
    this.dayFlagerDroppedBag.visible = flagerDoneWalking;
    this.dayKondzio.root.visible = kondzioVisible;
    this.dayBike.group.visible = kondzioVisible;

    if (cue === 'farm_establishing' || cue === 'fagatka_crate') {
      this.dayFlager.root.position.set(11.5, 0, 4.2);
      this.dayFlager.body.position.y = 0;
    } else if (cue === 'flager_approaching') {
      this.dayFlager.root.position.set(6.8, 0, 2.5);
      this.dayFlager.body.position.y = 0;
    } else if (cue === 'flager_arrived') {
      this.dayFlager.root.position.set(1.15, 0, 0.85);
      this.dayFlager.root.rotation.y = -0.82;
      this.dayFlager.body.position.y = 0;
    } else if (flagerSeated) {
      this.dayFlager.root.position.set(0.92, 0, 0.48);
      this.dayFlager.root.rotation.y = -0.55;
    }

    if (cue === 'kondzio_arriving') {
      this.dayBike.group.position.set(8.2, 0, 2.8);
      this.dayBike.group.rotation.set(0, Math.PI * 0.92, 0);
      this.dayKondzio.root.position.set(8.2, 0, 2.8);
      this.dayKondzio.root.rotation.y = -1.3;
    } else if (cue === 'kondzio_parked' || cue === 'fagatka_to_tunnel') {
      this.dayBike.group.position.set(2.45, 0, -0.95);
      this.dayBike.group.rotation.set(0.18, 0.25, 0);
      this.dayKondzio.root.position.set(2.15, 0, 0.12);
      this.dayKondzio.root.rotation.y = -0.95;
    }

    if (cue !== 'fagatka_to_tunnel') {
      this.dayFagatka.root.position.set(-0.92, 0, 0.36);
      this.dayFagatka.root.rotation.y = 0.48;
    }

    // Act 2 props visibility baselines
    const showNotebook =
      cue === 'flager_notebook_slam' ||
      cue === 'fagatka_pcb_reveal' ||
      cue === 'cabin_council' ||
      cue === 'fagatka_iron_tap';
    const showPcb =
      cue === 'fagatka_pcb_reveal' || cue === 'cabin_council' || cue === 'fagatka_iron_tap';

    this.cabinNotebook.visible = showNotebook;
    this.cabinPcbArtifact.visible = showPcb;
  }

  /** Puts the models in for the blocks, once all three are there. */
  private castHeroes(): void {
    if (this.cast || this.disposed) return;
    const make = (evening: boolean) => {
      const [fagatka, flager, kondzio] = (['fagatka', 'flager', 'kondzio'] as const).map((who) => EpilogueHero.create(who, evening));
      return fagatka && flager && kondzio ? { fagatka, flager, kondzio } : null;
    };
    const day = make(false);
    const evening = day && make(true);
    if (!day || !evening) return;
    this.cast = { day, evening };
    for (const rig of [this.dayFagatka, this.dayFlager, this.dayKondzio, this.cabinFagatka, this.cabinFlager, this.cabinKondzio]) rig.root.removeFromParent();
    for (const h of Object.values(day)) this.dayFarmGroup.add(h.root);
    for (const h of Object.values(evening)) this.eveningCabinGroup.add(h.root);
    this.dayBike.group.scale.setScalar(BIKE_SCALE);
    evening.fagatka.root.position.z = this.cabinFagatka.root.position.z;
  }

  /** Where the models stand and what they do now. */
  private moveCast(dt: number): void {
    if (!this.cast) return;
    const { day, evening } = this.cast;
    const cue = this.currentStageCue;
    if (this.currentAct === 'day_farm') {
      const stage = stageDay(cue, this.currentSpeaker, this.stageTime, this.sitsDown);
      for (const who of ['fagatka', 'flager', 'kondzio'] as const) {
        day[who].put(stage[who]);
        day[who].update(dt);
      }
      day.kondzio.root.visible = this.dayBike.group.visible;
      day.flager.pack!.visible = !this.dayFlagerDroppedBag.visible;
      day.flager.root.visible = cue !== 'farm_establishing' && cue !== 'fagatka_crate';
      if (cue === 'kondzio_arriving') this.dayBike.group.rotation.y = RIDE.yaw;
    } else if (this.currentAct === 'evening_cabin') {
      const z = THREE.MathUtils.damp(evening.fagatka.root.position.z, eveningGoal(cue), 2.5, dt);
      const stage = stageEvening(cue, this.currentSpeaker, this.stageTime, z);
      for (const who of ['fagatka', 'flager', 'kondzio'] as const) {
        evening[who].put(stage[who]);
        evening[who].update(dt);
      }
      evening.kondzio.pencil!.visible = cue === 'kondzio_map_trace';
    }
  }

  private setSeatedPose(rig: HeroActorRig, seated: boolean, breathPhase: number): void {
    if (seated) {
      rig.body.position.y = -0.18;
      rig.leftLeg.rotation.x = -1.25;
      rig.rightLeg.rotation.x = -1.18;
      rig.leftArm.rotation.x = -0.45 + Math.sin(breathPhase) * 0.03;
      rig.rightArm.rotation.x = -0.52 + Math.cos(breathPhase * 0.8) * 0.04;
    } else {
      rig.body.position.y = 0;
      rig.leftLeg.rotation.x = 0;
      rig.rightLeg.rotation.x = 0;
    }
  }

  private updateActAnimations(dt: number): void {
    this.stageTime += dt;
    const t = this.elapsed;
    this.moveCast(dt);

    if (this.currentAct === 'day_farm') {
      // Vintage combustion generator gentle vibration
      this.generatorGroup.position.y = Math.sin(t * 42) * 0.008;

      // Fagatka seated on crate or walking toward tunnel #3
      if (this.currentStageCue === 'fagatka_to_tunnel') {
        this.dayFagatka.body.position.y = 0;
        const p = Math.min(1, this.stageTime / 4.8);
        this.dayFagatka.root.position.x = THREE.MathUtils.lerp(-0.92, -3.4, p);
        this.dayFagatka.root.position.z = THREE.MathUtils.lerp(0.36, -2.5, p);
        this.dayFagatka.root.rotation.y = -2.35;
        const walkSwing = p < 1 ? Math.sin(t * 7.5) * 0.45 : 0;
        this.dayFagatka.leftLeg.rotation.x = walkSwing;
        this.dayFagatka.rightLeg.rotation.x = -walkSwing;
        this.dayFagatka.leftArm.rotation.x = -walkSwing * 0.6;
        this.dayFagatka.rightArm.rotation.x = walkSwing * 0.6;
      } else {
        this.setSeatedPose(this.dayFagatka, true, t * 1.3);
        this.dayFagatka.head.rotation.y = Math.sin(t * 0.55) * 0.14;
      }

      // Cigarette ember pulse + smoke puffs
      const ember = this.cast?.day.fagatka.ember ?? this.dayFagatka.cigaretteTip;
      ember?.scale.setScalar(0.88 + Math.sin(t * 4.2) * 0.22);
      for (const puff of this.smokePuffs) {
        puff.age += dt;
        if (puff.age > puff.life) {
          puff.age -= puff.life;
          // Each puff leaves the cigarette where it is just then
          if (this.cast && ember) this.dayFarmGroup.worldToLocal(ember.getWorldPosition(puff.origin));
        }
        const u = puff.age / puff.life;
        puff.mesh.position.set(
          puff.origin.x + u * 0.35 + Math.sin(t * 1.8 + u * 4) * 0.05,
          puff.origin.y + u * 0.95,
          puff.origin.z + u * 0.12
        );
        const s = 0.08 + u * 0.22;
        puff.mesh.scale.set(s, s, 1);
        (puff.mesh.material as THREE.SpriteMaterial).opacity = Math.sin(u * Math.PI) * 0.34;
      }

      // Flager walking in along road OR sitting on crate
      if (this.currentStageCue === 'flager_approaching') {
        const p = Math.min(1, this.stageTime / 5.4);
        this.dayFlager.root.position.x = THREE.MathUtils.lerp(6.8, 1.35, p);
        this.dayFlager.root.position.z = THREE.MathUtils.lerp(2.5, 0.92, p);
        this.dayFlager.root.rotation.y = -1.25;
        const swing = p < 1 ? Math.sin(t * 6.4) * 0.42 : 0;
        this.dayFlager.body.position.y = Math.abs(Math.sin(t * 6.4)) * 0.04 * (p < 1 ? 1 : 0);
        this.dayFlager.leftLeg.rotation.x = swing;
        this.dayFlager.rightLeg.rotation.x = -swing;
        this.dayFlager.leftArm.rotation.x = -swing * 0.5;
        this.dayFlager.rightArm.rotation.x = swing * 0.5;
      } else if (
        this.currentStageCue === 'flager_seated' ||
        this.currentStageCue === 'kondzio_arriving' ||
        this.currentStageCue === 'kondzio_parked' ||
        this.currentStageCue === 'fagatka_to_tunnel'
      ) {
        this.setSeatedPose(this.dayFlager, true, t * 1.1 + 1.2);
        this.dayFlager.head.rotation.y = Math.sin(t * 0.48 + 1) * 0.12;
      } else {
        this.setSeatedPose(this.dayFlager, false, t);
      }

      // Kondzio rolling in on rusty bicycle
      if (this.currentStageCue === 'kondzio_arriving') {
        const p = Math.min(1, this.stageTime / 4.2);
        const bx = THREE.MathUtils.lerp(8.2, 2.55, p);
        const bz = THREE.MathUtils.lerp(2.8, 0.45, p);
        this.dayBike.group.position.set(bx, 0, bz);
        this.dayKondzio.root.position.set(bx, 0.14, bz + 0.08);
        if (p < 1) {
          this.dayBike.frontWheel.rotation.z -= dt * 5.1;
          this.dayBike.rearWheel.rotation.z -= dt * 5.1;
        }
        this.dayKondzio.leftArm.rotation.x = -0.85;
        this.dayKondzio.rightArm.rotation.x = -0.85;
      } else if (this.currentStageCue === 'kondzio_parked' || this.currentStageCue === 'fagatka_to_tunnel') {
        this.setSeatedPose(this.dayKondzio, false, t);
        this.dayKondzio.leftArm.rotation.x = -0.15 + Math.sin(t * 2.1) * 0.08;
        this.dayKondzio.rightArm.rotation.x = -0.25 + Math.cos(t * 2.3) * 0.1;
      }

      // Dust cloud sprites during road arrival
      const dustActive =
        this.currentStageCue === 'flager_approaching' || this.currentStageCue === 'kondzio_arriving';
      const dustOrigin =
        this.currentStageCue === 'kondzio_arriving'
          ? this.dayBike.group.position
          : (this.cast?.day.flager ?? this.dayFlager).root.position;
      for (const dp of this.dustPuffs) {
        dp.age += dt;
        if (dp.age > dp.life) dp.age -= dp.life;
        const u = dp.age / dp.life;
        if (dustActive) {
          dp.mesh.position.set(
            dustOrigin.x + 0.6 + u * 1.4,
            0.22 + u * 0.72,
            dustOrigin.z + 0.35 + u * 0.45
          );
          const s = 0.45 + u * 0.95;
          dp.mesh.scale.set(s, s * 0.75, 1);
          (dp.mesh.material as THREE.SpriteMaterial).opacity = Math.sin(u * Math.PI) * 0.32;
        } else {
          (dp.mesh.material as THREE.SpriteMaterial).opacity = 0;
        }
      }
    } else if (this.currentAct === 'evening_cabin') {
      // Intimate flickering kerosene lamp flame & warm light
      const flicker =
        1 +
        Math.sin(t * 11.3) * 0.07 +
        Math.sin(t * 23.7) * 0.045 +
        Math.cos(t * 5.9) * 0.05;
      this.cabinLampLight.intensity = 4.35 * flicker;
      this.cabinLampFlame.scale.set(
        0.92 + Math.sin(t * 15) * 0.09,
        0.95 + Math.cos(t * 19) * 0.14,
        0.92 + Math.sin(t * 13) * 0.09
      );

      // Subtle coffee steam
      for (const st of this.cabinSteamPuffs) {
        st.age += dt;
        if (st.age > st.life) st.age -= st.life;
        const u = st.age / st.life;
        st.mesh.position.set(-0.58 + Math.sin(t * 2 + u * 3) * 0.025, 0.93 + u * 0.32, 0.24);
        const s = 0.07 + u * 0.11;
        st.mesh.scale.set(s, s, 1);
        (st.mesh.material as THREE.SpriteMaterial).opacity = Math.sin(u * Math.PI) * 0.22;
      }

      // Fagatka stepping out of shadow toward table for PCB reveal & council
      const targetZ =
        this.currentStageCue === 'cabin_establishing' ||
        this.currentStageCue === 'kondzio_map_trace' ||
        this.currentStageCue === 'flager_notebook_slam'
          ? -1.48
          : -0.88;
      this.cabinFagatka.root.position.z = THREE.MathUtils.damp(
        this.cabinFagatka.root.position.z,
        targetZ,
        2.5,
        dt
      );
      this.cabinFagatka.leftArm.rotation.x = -0.35;
      this.cabinFagatka.rightArm.rotation.x = -0.42;

      // Kondzio leaning forward tracing Sector Alpha with red pencil
      this.cabinKondzio.body.rotation.x =
        this.currentStageCue === 'kondzio_map_trace' ? 0.18 : 0.08;
      this.cabinKondzio.rightArm.rotation.x =
        this.currentStageCue === 'kondzio_map_trace'
          ? -0.88 + Math.sin(t * 3.4) * 0.08
          : -0.45;
      this.cabinKondzio.head.rotation.x = 0.22;

      // Flager seated/leaning over notebook
      this.cabinFlager.body.position.y = -0.1;
      this.cabinFlager.leftArm.rotation.x = -0.5;
      this.cabinFlager.rightArm.rotation.x = -0.55;
      this.cabinFlager.head.rotation.x = 0.2;

      // Notebook slam settle animation
      if (this.currentStageCue === 'flager_notebook_slam') {
        const drop = Math.max(0, 1 - this.stageTime * 3.4);
        this.cabinNotebook.position.y = 0.84 + drop * drop * 0.28;
      } else {
        this.cabinNotebook.position.y = 0.84;
      }

      // PCB slide-in onto Sector Alpha center
      if (this.currentStageCue === 'fagatka_pcb_reveal') {
        const slide = THREE.MathUtils.clamp((this.stageTime - BOARD_WAITS) / BOARD_TAKES, 0, 1);
        const eased = 1 - Math.pow(1 - slide, 3);
        this.cabinPcbArtifact.position.z = THREE.MathUtils.lerp(-0.34, 0.04, eased);
        this.cabinPcbArtifact.position.y = 0.838 + (1 - eased) * 0.12;
      } else {
        this.cabinPcbArtifact.position.set(0.02, 0.838, 0.04);
      }

      // Soldering iron crisp tap on table on beat 19
      if (this.currentStageCue === 'fagatka_iron_tap') {
        const tapEnv = Math.max(0, Math.sin(Math.min(1, this.stageTime / 0.55) * Math.PI));
        this.cabinSolderingIron.position.y = 0.836 + tapEnv * 0.075;
        this.cabinSolderingIron.rotation.z = tapEnv * 0.24;
      } else {
        this.cabinSolderingIron.position.y = 0.836;
        this.cabinSolderingIron.rotation.z = 0;
      }
    } else {
      // Act 3: Night horizon — lamp extinguishes, three heroes step out, distant rusty drone sweeps
      const lampFade =
        this.currentStageCue === 'night_lamp_extinguish'
          ? Math.max(0, 1 - this.stageTime / 1.8)
          : 0;
      this.nightWindowMat.color.setRGB(1.0 * lampFade + 0.06, 0.65 * lampFade + 0.08, 0.26 * lampFade + 0.12);

      // Silhouettes gently walking away toward distant city horizon
      const walkProgress =
        this.currentStageCue === 'horizon_finale'
          ? Math.min(1, 0.45 + this.stageTime * 0.045)
          : Math.min(0.45, this.stageTime * 0.065);
      this.nightSilhouettes.position.z = THREE.MathUtils.lerp(3.2, -5.8, walkProgress);

      // Slow distant scanning drone sweeping cold rusty cone over Nowa Warszawa
      const sweepX = Math.sin(t * 0.34) * 16.5;
      this.nightDroneGroup.position.x = sweepX;
      this.nightDroneGroup.position.y = 15.2 + Math.sin(t * 0.9) * 0.7;
      this.nightDroneBeam.rotation.z = Math.sin(t * 0.52) * 0.24;
      this.droneBeaconLight.position.set(sweepX, 13.5, -40);
      this.droneBeaconLight.intensity = 5.5 + Math.sin(t * 3.1) * 2.2;
    }
  }

  private tick = (now: number): void => {
    if (this.disposed) return;

    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const dt = this.paused ? rawDt * 0.18 : rawDt;
    this.elapsed += dt;

    // Frame-rate independent exponential camera damping (zero allocations)
    const damp = this.camDamp;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.targetCamPos.x, damp, rawDt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.targetCamPos.y, damp, rawDt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.targetCamPos.z, damp, rawDt);

    // Subtle organic handheld camera breathing
    const breatheX = Math.sin(this.elapsed * 0.55) * 0.035;
    const breatheY = Math.cos(this.elapsed * 0.42) * 0.025;

    this.currentCamLook.x = THREE.MathUtils.damp(this.currentCamLook.x, this.targetCamLook.x, damp, rawDt);
    this.currentCamLook.y = THREE.MathUtils.damp(this.currentCamLook.y, this.targetCamLook.y, damp, rawDt);
    this.currentCamLook.z = THREE.MathUtils.damp(this.currentCamLook.z, this.targetCamLook.z, damp, rawDt);

    if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.targetFov, damp, rawDt);
      this.camera.updateProjectionMatrix();
    }

    this.camera.lookAt(
      this.currentCamLook.x + breatheX,
      this.currentCamLook.y + breatheY,
      this.currentCamLook.z
    );

    this.updateActAnimations(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      scheduleAfterDraw(
        this.renderer,
        () => {
          if (!this.disposed) {
            this.rafId = window.requestAnimationFrame(this.tick);
          }
        },
        (id) => {
          this.pendingTimer = id;
        }
      );
    } else {
      this.rafId = window.requestAnimationFrame(this.tick);
    }
  };

  private handleResize(): void {
    if (this.disposed) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.pendingTimer !== null) {
      window.clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    this.resizeObserver.disconnect();
    this.unsubscribeGlb();

    disposeObject3DGeometryAndMaterials(this.scene);
    this.proceduralTextures.forEach((tex) => tex.dispose());
    this.proceduralTextures = [];
    this.envTexture.dispose();

    const canvas = this.renderer.domElement;
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
