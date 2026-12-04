import * as THREE from 'three';

export type CelOutlineMode = 'character' | 'prop' | 'architecture';

/**
 * Creates a procedural 3-step cel-shading gradient map (DataTexture with NearestFilter)
 * for crisp neo-noir comic lighting bands: deep shadow, midtone, highlight.
 */
export function createToonGradientMap(): THREE.DataTexture {
  const data = new Uint8Array([
    58, 58, 58, 255,    // deep neo-noir shadow band (preserves grime/crack texture)
    148, 148, 148, 255, // crisp comic midtone band
    228, 228, 228, 255, // clean lit band without blowing out into bloom
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

const tmpColor = new THREE.Color();

function convertStandardToToon(
  mat: THREE.MeshStandardMaterial,
  gradientMap: THREE.DataTexture
): THREE.MeshToonMaterial {
  const hasEmissive =
    mat.emissiveIntensity > 0.05 &&
    (mat.emissive.r > 0.01 || mat.emissive.g > 0.01 || mat.emissive.b > 0.01);

  tmpColor.copy(mat.color);

  // Keep non-emissive albedo luminance well below UnrealBloomPass threshold
  // (especially for textured GLB models whose baseColorFactor is pure white)
  // so only intentional emissive screens, LEDs, neons, embers, and rings glow.
  if (!hasEmissive) {
    const maxLum = mat.map ? 0.68 : 0.74;
    const lum = 0.2126 * tmpColor.r + 0.7152 * tmpColor.g + 0.0722 * tmpColor.b;
    if (lum > maxLum) {
      tmpColor.multiplyScalar(maxLum / lum);
    }
  }

  let emissiveIntensity = mat.emissiveIntensity;
  if (hasEmissive && emissiveIntensity >= 0.85 && emissiveIntensity < 1.35) {
    emissiveIntensity = 1.35;
  }

  const toon = new THREE.MeshToonMaterial({
    color: tmpColor.clone(),
    gradientMap,
    map: mat.map,
    emissive: mat.emissive.clone(),
    emissiveMap: mat.emissiveMap,
    emissiveIntensity,
    bumpMap: mat.bumpMap,
    bumpScale: mat.bumpScale,
    normalMap: mat.normalMap,
    normalScale: mat.normalScale.clone(),
    alphaMap: mat.alphaMap,
    transparent: mat.transparent,
    opacity: mat.opacity,
    side: mat.side,
    depthWrite: mat.depthWrite,
    polygonOffset: mat.polygonOffset,
    polygonOffsetFactor: mat.polygonOffsetFactor,
    polygonOffsetUnits: mat.polygonOffsetUnits,
  });

  mat.dispose();
  return toon;
}

function getGeometryMaxDim(geo: THREE.BufferGeometry): number {
  if (!geo.boundingBox) {
    geo.computeBoundingBox();
  }
  const bb = geo.boundingBox;
  if (!bb) return 0;
  return Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z);
}

function isFlatOrWireGeometry(geo: THREE.BufferGeometry): boolean {
  return (
    geo instanceof THREE.PlaneGeometry ||
    geo instanceof THREE.CircleGeometry ||
    geo instanceof THREE.RingGeometry ||
    geo instanceof THREE.TubeGeometry
  );
}

/**
 * Converts eligible MeshStandardMaterial surfaces in `root` to cel-shaded MeshToonMaterial
 * and adds subtle dark comic outlines:
 * - `'character'`: inverted-normals BackSide ink shells on solid body/limb/head meshes.
 * - `'prop'` / `'architecture'`: crisp EdgesGeometry linework on boxes, furniture & structural forms.
 *
 * Meshes tagged `userData.keepStandardPBR = true` (such as wet asphalt & glossy puddles)
 * keep their MeshStandardMaterial so roughnessMap/bumpMap light reflections remain intact.
 */
export function applyToonAndOutlines(
  root: THREE.Object3D,
  gradientMap: THREE.DataTexture,
  mode: CelOutlineMode
): void {
  const meshesToStyle: Array<{ mesh: THREE.Mesh; effectiveMode: CelOutlineMode }> = [];

  const collect = (obj: THREE.Object3D, inheritedMode: CelOutlineMode) => {
    if (obj.userData?.isOutline || obj.userData?.celStyled) return;
    const nextMode = (obj.userData?.celMode as CelOutlineMode | undefined) ?? inheritedMode;

    if (obj instanceof THREE.Mesh) {
      meshesToStyle.push({ mesh: obj, effectiveMode: nextMode });
    }
    for (const child of obj.children) {
      collect(child, nextMode);
    }
  };
  collect(root, mode);

  let backSideMat: THREE.MeshBasicMaterial | null = null;
  let edgeLineMat: THREE.LineBasicMaterial | null = null;

  const getBackSideMat = () => {
    if (!backSideMat) {
      backSideMat = new THREE.MeshBasicMaterial({
        color: 0x05070d,
        side: THREE.BackSide,
      });
    }
    return backSideMat;
  };

  const getEdgeLineMat = (targetMode: CelOutlineMode) => {
    if (!edgeLineMat) {
      edgeLineMat = new THREE.LineBasicMaterial({
        color: 0x050810,
        transparent: true,
        opacity: targetMode === 'prop' ? 0.58 : 0.46,
        depthWrite: false,
      });
    }
    return edgeLineMat;
  };

  for (const { mesh, effectiveMode } of meshesToStyle) {
    mesh.userData.celStyled = true;
    const keepPBR = Boolean(mesh.userData?.keepStandardPBR);

    const origMat = mesh.material;
    const isArrayMat = Array.isArray(origMat);
    const firstMat = isArrayMat ? origMat[0] : origMat;
    if (!firstMat || !firstMat.visible) continue;

    let isTransparent = false;
    let isStrongEmissive = false;
    let isAdditive = false;

    if (!isArrayMat) {
      isTransparent = origMat.transparent || origMat.opacity < 0.98;
      isAdditive = origMat.blending === THREE.AdditiveBlending;

      if (origMat instanceof THREE.MeshStandardMaterial) {
        const em = origMat.emissive;
        isStrongEmissive =
          origMat.emissiveIntensity >= 1.15 && (em.r > 0.05 || em.g > 0.05 || em.b > 0.05);

        if (!keepPBR && !isAdditive) {
          mesh.material = convertStandardToToon(origMat, gradientMap);
        }
      }
    } else if (!keepPBR) {
      mesh.material = origMat.map((m) =>
        m instanceof THREE.MeshStandardMaterial && m.blending !== THREE.AdditiveBlending
          ? convertStandardToToon(m, gradientMap)
          : m
      );
    }

    // SkinnedMesh instances deform via skeleton bones; never attach static non-skinned
    // BackSide shells or static EdgesGeometry (which would stay frozen in bind pose as a ghost).
    const isSkinned = Boolean((mesh as THREE.SkinnedMesh).isSkinnedMesh);
    if (isSkinned) {
      mesh.frustumCulled = false;
      continue;
    }

    // Skip outline generation on transparent overlays, light cones, decals, PBR roads, or bright emitters
    if (keepPBR || isTransparent || isAdditive || isStrongEmissive) continue;
    if (mesh.userData?.noOutline) continue;

    const geo = mesh.geometry;
    if (!geo || isFlatOrWireGeometry(geo)) continue;

    const maxDim = getGeometryMaxDim(geo);
    if (maxDim < 0.055 || maxDim > 18) continue;

    if (effectiveMode === 'character') {
      // Inverted-normals BackSide comic ink contour for characters & NPCs
      const outlineMesh = new THREE.Mesh(geo, getBackSideMat());
      const scaleFactor = maxDim > 0.32 ? 1.045 : 1.068;
      outlineMesh.scale.set(scaleFactor, scaleFactor, scaleFactor);
      outlineMesh.userData.isOutline = true;
      outlineMesh.raycast = () => {};
      mesh.add(outlineMesh);
    } else {
      // Subtle comic EdgesGeometry linework for furniture, props & brutalist architecture
      if (geo instanceof THREE.SphereGeometry || maxDim < 0.14) continue;
      const edgesGeo = new THREE.EdgesGeometry(geo, 26);
      const posAttr = edgesGeo.getAttribute('position');
      if (!posAttr || posAttr.count === 0) {
        edgesGeo.dispose();
        continue;
      }
      const lineSegs = new THREE.LineSegments(edgesGeo, getEdgeLineMat(effectiveMode));
      lineSegs.scale.setScalar(1.003);
      lineSegs.userData.isOutline = true;
      lineSegs.raycast = () => {};
      mesh.add(lineSegs);
    }
  }

  root.userData.celStyled = true;
}
