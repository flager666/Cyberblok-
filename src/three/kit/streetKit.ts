import * as THREE from 'three';
import type { TileMapDef } from '../../game/types';
import { GeometryBatcher, quad } from './batcher';
import { getBrickSet, getPavementSet, getPlinthSet, getPrefabFacadeSet, getRadialFalloff, mulberry32, type PbrSet } from './kitTextures';
import { FIGURES, STREET_WINDOWS } from '../tenants';
import { WindowRooms, wallWithHoles } from './towerWindows';
import { buildFigure } from './windowFigures';
import { Placer, createKitMaterials, signMaterial, worldFrame, type KitMats } from './props';

function repeatTex(t: THREE.Texture, rx: number, ry: number, ox = 0, oy = 0): THREE.Texture {
  const c = t.clone();
  c.repeat.set(rx, ry);
  c.offset.set(ox, oy);
  c.wrapS = THREE.RepeatWrapping;
  c.wrapT = THREE.RepeatWrapping;
  return c;
}

/** PBR material for a wall/ground plane of w × h metres using a texture set. */
export function surfaceMaterial(set: PbrSet, w: number, h: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  const rx = w / set.meters[0];
  const ry = h / set.meters[1];
  return new THREE.MeshStandardMaterial({
    map: repeatTex(set.map, rx, ry),
    normalMap: repeatTex(set.normalMap, rx, ry),
    roughnessMap: repeatTex(set.roughnessMap, rx, ry),
    roughness: 1,
    metalness: 0.02,
    envMapIntensity: 0.25,
    ...extra,
  });
}

function plane(w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.userData.keepStandardPBR = true;
  m.userData.noOutline = true;
  m.userData.celStyled = true;
  return m;
}

/**
 * Upper storeys of a prefab block (TPP): lit window grid, balconies with railings, AC units,
 * satellite dishes, parapet and antennas.
 */
export function prefabTower(
  group: THREE.Group,
  batch: GeometryBatcher,
  k: KitMats,
  x0: number,
  x1: number,
  zFace: number,
  y0: number,
  floors: number,
  seed: number
): void {
  const W = x1 - x0;
  const storey = 3;
  const Hh = floors * storey;
  const set = getPrefabFacadeSet(true);
  const facade = new THREE.MeshStandardMaterial({
    map: repeatTex(set.map, W / set.meters[0], floors),
    normalMap: repeatTex(set.normalMap, W / set.meters[0], floors),
    roughnessMap: repeatTex(set.roughnessMap, W / set.meters[0], floors),
    emissiveMap: repeatTex(set.emissiveMap, W / set.meters[0], floors),
    emissive: 0xffffff,
    emissiveIntensity: 1.25,
    color: 0x9a9a9a,
    roughness: 1,
    metalness: 0.02,
    envMapIntensity: 0.2,
  });
  group.add(plane(W, Hh, facade, (x0 + x1) / 2, y0 + Hh / 2, zFace));
  // building mass behind the facade (dark, unlit sides)
  const mass = new THREE.Mesh(
    new THREE.BoxGeometry(W, Hh, 12),
    new THREE.MeshStandardMaterial({ color: 0x23272c, roughness: 0.95, metalness: 0.02, envMapIntensity: 0.1 })
  );
  mass.position.set((x0 + x1) / 2, y0 + Hh / 2, zFace - 6.02);
  group.add(mass);

  const p = new Placer(batch, worldFrame(0, 0, 0));
  const r = mulberry32(seed);
  const panel = 3;
  for (let f = 0; f < floors; f++) {
    const fy = y0 + f * storey;
    // storey band
    p.box(W, 0.12, 0.08, k.concrete, (x0 + x1) / 2, fy + 0.03, zFace + 0.04);
    for (let bx = x0 + panel / 2; bx < x1; bx += panel) {
      const variant = r();
      if (variant < 0.45) {
        // loggia balcony: slab, perforated railing panel, side walls
        p.box(2.6, 0.14, 1.15, k.concrete, bx, fy + 0.07, zFace + 0.58);
        p.box(2.6, 0.95, 0.05, variant < 0.2 ? k.galvanized : k.paintedSteel, bx, fy + 0.62, zFace + 1.13);
        p.box(2.66, 0.05, 0.08, k.darkSteel, bx, fy + 1.12, zFace + 1.13);
        p.box(0.1, 2.6, 1.15, k.concrete, bx - 1.35, fy + 1.3, zFace + 0.58);
        // clutter: laundry line, boxes, a plant, a bike
        if (r() < 0.5) {
          p.pipeX(bx - 1.2, bx + 1.2, fy + 1.9, zFace + 0.9, 0.005, k.plasticWhite, 4);
          for (let c = 0; c < 4; c++) {
            if (r() < 0.6) p.box(0.32, 0.42 + r() * 0.2, 0.01, [k.fabricRed, k.fabricOlive, k.plasticWhite, k.bluePaint][c], bx - 0.9 + c * 0.55, fy + 1.65, zFace + 0.9);
          }
        }
        if (r() < 0.5) p.box(0.5, 0.4, 0.4, k.cardboard, bx + 0.8, fy + 0.34, zFace + 0.4);
        if (r() < 0.35) {
          p.cyl(0.32, 0.32, 0.03, k.plasticGrey, bx - 0.6, fy + 1.2, zFace + 1.1, Math.PI / 2.6, 0, 0, 14);
          p.cyl(0.02, 0.02, 0.4, k.steel, bx - 0.6, fy + 1.2, zFace + 1.25, Math.PI / 2);
        }
      } else if (variant < 0.75) {
        // AC condenser on a bracket under the window + condensate stain handled by texture
        p.box(0.8, 0.55, 0.3, k.plasticWhite, bx + 0.6, fy + 0.5, zFace + 0.2);
        p.cyl(0.2, 0.2, 0.02, k.darkSteel, bx + 0.45, fy + 0.5, zFace + 0.36, Math.PI / 2, 0, 0, 14);
        p.box(0.9, 0.04, 0.35, k.darkSteel, bx + 0.6, fy + 0.2, zFace + 0.2);
      } else if (variant < 0.9) {
        // satellite dish on the wall
        p.cyl(0.3, 0.3, 0.03, k.plasticWhite, bx - 0.9, fy + 2.4, zFace + 0.35, Math.PI / 2.3, 0.4, 0, 14);
        p.cyl(0.015, 0.015, 0.35, k.steel, bx - 0.9, fy + 2.4, zFace + 0.17, Math.PI / 2);
      }
    }
  }
  // drain pipes
  for (const dx of [x0 + 0.3, x1 - 0.3]) p.cyl(0.06, 0.06, Hh, k.galvanized, dx, y0 + Hh / 2, zFace + 0.1);
  // roof parapet + mechanical + antennas
  const roofY = y0 + Hh;
  p.box(W, 0.6, 0.25, k.concrete, (x0 + x1) / 2, roofY + 0.3, zFace - 0.1);
  p.box(3.2, 2.2, 3.0, k.concrete, x0 + W * 0.3, roofY + 1.1, zFace - 3);
  for (let i = 0; i < 4; i++) {
    const ax = x0 + 1 + r() * (W - 2);
    const h = 2 + r() * 4;
    p.cyl(0.04, 0.05, h, k.steel, ax, roofY + h / 2, zFace - 1.2 - r() * 4);
    p.box(0.9, 0.03, 0.03, k.steel, ax, roofY + h * 0.8, zFace - 1.2);
  }
  p.part(new THREE.SphereGeometry(0.12, 8, 6), k.ledRed, x0 + W * 0.3, roofY + 2.5, zFace - 3);
}

/**
 * Street (TPP + both views): CyberBlok 4 facade skin (mosaic plinth + prefab panels), upper
 * storeys, pavement slabs, granite curb, traffic signal and street furniture.
 */
export function buildStreetKit(root: THREE.Group, map: TileMapDef, isSoftwareGl: boolean): { tppOnly: THREE.Object3D[] } {
  const k = createKitMaterials();
  const both = new THREE.Group();
  both.name = 'street_kit_both';
  const tpp = new THREE.Group();
  tpp.name = 'street_kit_tpp';
  const bothBatch = new GeometryBatcher();
  const tppBatch = new GeometryBatcher();
  const pb = new Placer(bothBatch, worldFrame(0, 0, 0));

  // --- CyberBlok 4 facade skin on the north wall (face z = 2), door recess at x = 2..3 -----
  const faceZ = 2.006;
  const plinthH = 2.75;
  const facadeH = 6.2;
  const plinth = getPlinthSet();
  const panels = getPrefabFacadeSet(false);
  const segments: Array<[number, number]> = [
    [0, 2],
    [3, map.cols],
  ];
  for (const [a, b] of segments) {
    const w = b - a;
    wallWithHoles(bothBatch, surfaceMaterial(plinth, w, plinthH, { color: 0xb0b0b0, envMapIntensity: 0.35 }), [a, 0, b, plinthH], faceZ, STREET_WINDOWS, (x, y) => [(x - a) / w, y / plinthH]);
    // plinth cap + kerb at the foot of the wall
    pb.box(w, 0.08, 0.1, k.concrete, (a + b) / 2, plinthH, faceZ + 0.05);
    pb.box(w, 0.22, 0.06, k.darkSteel, (a + b) / 2, 0.17, faceZ + 0.03);
  }
  const upperH = facadeH - plinthH;
  wallWithHoles(bothBatch, surfaceMaterial(panels, map.cols, upperH * 2, { color: 0x9a9a9a }), [0, plinthH, map.cols, facadeH], faceZ, STREET_WINDOWS, (x, y) => [x / map.cols, (y - plinthH) / upperH]);
  // door recess (tile 2,1): side walls + back wall in plinth tiles, lintel band
  const recessMat = surfaceMaterial(plinth, 1, plinthH, { color: 0x9a9a9a });
  both.add(plane(1, plinthH, recessMat, 2.006, plinthH / 2, 1.5, Math.PI / 2));
  both.add(plane(1, plinthH, recessMat, 2.994, plinthH / 2, 1.5, -Math.PI / 2));
  both.add(plane(1, plinthH, recessMat, 2.5, plinthH / 2, 1.006));
  pb.box(1.1, 0.3, 0.12, k.concrete, 2.5, plinthH - 0.1, 2.06);
  // house number plate + street name sign next to the entrance
  const numberMat = signMaterial('4', '#ffffff', '#1e3a8a', 0, 128, 128, 'bold 96px sans-serif');
  const streetMat = signMaterial('ul. Pionierów\nCyfrowych', '#ffffff', '#1e3a8a', 0, 512, 192, 'bold 56px sans-serif');
  pb.plane(0.26, 0.26, numberMat, 1.62, 2.25, faceZ + 0.012);
  pb.plane(0.9, 0.34, streetMat, 4.0, 2.95, faceZ + 0.012);
  // The block behind that skin: windows with rooms in them, and who lives there
  pb.box(map.cols, 0.06, 2, k.concrete, map.cols / 2, facadeH - 0.03, 1);
  for (const x of [0.03, map.cols - 0.03]) pb.box(0.06, facadeH, 2, k.concrete, x, facadeH / 2, 1);
  const rooms = new WindowRooms(bothBatch, k);
  for (const o of STREET_WINDOWS) rooms.open(o);
  rooms.flush(both);
  for (const f of FIGURES) {
    if (f.place !== 'street') continue;
    const figure = buildFigure(f);
    figure.position.set(...f.at);
    both.add(figure);
  }

  // --- pavement & curb -------------------------------------------------------------------
  const pave = getPavementSet();
  const sidewalkW = map.cols + 18;
  const sidewalk = new THREE.Mesh(
    new THREE.BoxGeometry(sidewalkW, 0.09, 1.95),
    surfaceMaterial(pave, sidewalkW, 1.95, { color: 0x9a9a9a, envMapIntensity: 0.3 })
  );
  sidewalk.position.set(map.cols / 2, 0.025, 2.97);
  sidewalk.receiveShadow = !isSoftwareGl;
  sidewalk.userData.keepStandardPBR = true;
  sidewalk.userData.noOutline = true;
  sidewalk.userData.celStyled = true;
  both.add(sidewalk);
  // granite curb stones (0.15 m reveal) with joints
  for (let x = -9; x < map.cols + 9; x += 1) {
    pb.box(0.98, 0.14, 0.16, k.concrete, x + 0.5, 0.07, 3.98);
  }
  // street drain inlets in the gutter
  for (const gx of [1.2, 6.6, 11.8]) {
    pb.box(0.55, 0.012, 0.32, k.darkSteel, gx, 0.008, 4.25);
    for (let i = 0; i < 6; i++) pb.box(0.5, 0.014, 0.018, k.rubber, gx, 0.012, 4.12 + i * 0.05);
  }
  // fading road markings: edge line + bus stop "BUS" lettering
  const lineMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.8, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const edge = new THREE.Mesh(new THREE.PlaneGeometry(map.cols + 20, 0.1), lineMat);
  edge.rotation.x = -Math.PI / 2;
  edge.position.set(map.cols / 2, 0.011, 4.45);
  both.add(edge);

  // --- traffic signal at the zebra crossing (south end, outside the walkable rows) ---------
  const pt = new Placer(bothBatch, worldFrame(1.55, 0, 9.35, Math.PI));
  pt.cyl(0.06, 0.07, 3.2, k.paintedSteel, 0, 1.6, 0);
  pt.box(0.3, 0.85, 0.22, k.plasticBlack, 0, 2.75, 0.12);
  for (const [i, m] of [k.ledRed, k.lampDead, k.lampDead].entries()) pt.cyl(0.08, 0.08, 0.03, m, 0, 3.02 - i * 0.26, 0.24, Math.PI / 2, 0, 0, 12);
  pt.box(0.22, 0.4, 0.16, k.plasticBlack, 0, 1.95, 0.1);
  pt.box(0.12, 0.12, 0.01, k.ledRed, 0, 2.05, 0.185);
  pt.box(0.12, 0.12, 0.01, k.lampDead, 0, 1.85, 0.185);
  pt.box(0.12, 0.18, 0.08, k.yellowPaint, 0, 1.15, 0.08); // push button box

  // --- TPP: upper storeys of CyberBlok 4 and neighbour gables -----------------------------
  prefabTower(tpp, tppBatch, k, -0.05, map.cols + 0.05, 2.0, facadeH, 5, 404);
  // brick fire wall of the corner building, seen when looking along the road
  const brick = getBrickSet();
  const gable = plane(12, 9, surfaceMaterial(brick, 12, 9, { color: 0x8a8a8a }), -5.6, 4.5, -4, Math.PI / 2);
  tpp.add(gable);
  // red glow of the traffic light on the wet asphalt
  const glowMat = new THREE.MeshBasicMaterial({ map: getRadialFalloff(), color: 0x661010, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(1.55, 0.02, 9.0);
  both.add(glow);

  bothBatch.flush(both, { receiveShadow: !isSoftwareGl });
  tppBatch.flush(tpp);
  root.add(both);
  root.add(tpp);
  return { tppOnly: [tpp] };
}

/** Shared alley skin: brick end wall, prefab rear wall with upper storeys (TPP). */
export function buildAlleyKit(root: THREE.Group, map: TileMapDef): { tppOnly: THREE.Object3D[] } {
  const k = createKitMaterials();
  const both = new THREE.Group();
  const tpp = new THREE.Group();
  const bothBatch = new GeometryBatcher();
  const tppBatch = new GeometryBatcher();
  // rear wall of CyberBlok 4 (face z = 2, height 5.5)
  const panels = getPrefabFacadeSet(false);
  const plinth = getPlinthSet();
  const w = map.cols - 1;
  both.add(plane(w, 2.2, surfaceMaterial(plinth, w, 2.2, { color: 0x8c8c8c }), map.cols / 2 - 0.5, 1.1, 2.006));
  both.add(plane(w, 3.3, surfaceMaterial(panels, w, 3.3 * 2, { color: 0x8c8c8c }), map.cols / 2 - 0.5, 2.2 + 1.65, 2.006));
  // east dead-end wall (face x = cols - 1, z 2..5): brick
  const brick = getBrickSet();
  both.add(plane(3, 4.4, surfaceMaterial(brick, 3, 4.4, { color: 0x9a9a9a }), map.cols - 1 - 0.006, 2.2, 3.5, -Math.PI / 2));
  // TPP: upper storeys + across-the-fence building
  prefabTower(tpp, tppBatch, k, -0.5, map.cols, 2.0, 5.5, 4, 909);
  const across = plane(map.cols + 8, 7, surfaceMaterial(brick, map.cols + 8, 7, { color: 0x6a6a6a }), map.cols / 2, 3.5, map.rows + 2.5, Math.PI);
  tpp.add(across);
  bothBatch.flush(both);
  tppBatch.flush(tpp);
  root.add(both);
  root.add(tpp);
  void quad;
  return { tppOnly: [tpp] };
}
