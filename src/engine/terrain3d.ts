import * as THREE from 'three';
import { createGrassGroundTexture, createWaterNormalHint } from './textures3d';

export const WORLD_SIZE = 420; // Huge 420m x 420m landscape!
export const WATER_LEVEL = -1.6;

/** Continuous deterministic terrain height function so every 3D object sits flush! */
export function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);

  // Broad playable sunlit meadow bowl around center
  let h =
    Math.sin(x * 0.022) * Math.cos(z * 0.022) * 2.2 +
    Math.sin(x * 0.055 + 1.4) * Math.sin(z * 0.048) * 0.75 +
    Math.cos((x + z) * 0.015) * 1.1;

  // Scenic turquoise lake bay on the +Z front-right side so aquatic creatures thrive naturally
  const lakeDist = Math.hypot(x - 18, z - 44);
  if (lakeDist < 54) {
    const t = Math.cos((lakeDist / 54) * (Math.PI / 2));
    h -= t * t * 6.8;
  }

  // Gentle winding river channel running across the plain
  const riverZ = 52 + Math.sin(x * 0.028) * 18;
  const rDist = Math.abs(z - riverZ);
  if (rDist < 16) {
    const t = Math.cos((rDist / 16) * (Math.PI / 2));
    h -= t * t * 3.8;
  }

  // Flatten central sanctuary plateau slightly for clean initial showcase
  if (dist < 28) {
    const flat = 1 - dist / 28;
    h = THREE.MathUtils.lerp(h, 0.25, flat * 0.72);
  }

  // Dramatic outer mountain range encircling the vast world horizon (natural outdoor perimeter!)
  if (dist > 95) {
    const rim = (dist - 95) / 115;
    const ridge =
      Math.pow(rim, 1.85) * 44 +
      Math.abs(Math.sin(Math.atan2(z, x) * 9 + 0.5)) * rim * 16 +
      Math.abs(Math.cos(x * 0.06 - z * 0.05)) * rim * 9;
    h += ridge;
  }

  return h;
}

export interface TerrainRig {
  group: THREE.Group;
  waterMesh: THREE.Mesh;
  cloudsGroup: THREE.Group;
  skyDome: THREE.Mesh;
  skyMaterial: THREE.ShaderMaterial;
  sunDisc: THREE.Mesh;
  moonDisc: THREE.Mesh;
  starsPoints: THREE.Points;
  update: (tSec: number, mode: string) => void;
}

export function buildVastTerrain(maxAniso: number, isSoftwareGl: boolean): TerrainRig {
  const group = new THREE.Group();

  // 1. Displaced high-resolution terrain mesh with natural biome vertex colors
  const segs = isSoftwareGl ? 96 : 152;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cSand = new THREE.Color('#D8C39A');
  const cGrass = new THREE.Color('#5C8D4F');
  const cMeadow = new THREE.Color('#77A85E');
  const cRock = new THREE.Color('#7A7872');
  const cSnow = new THREE.Color('#F1F5F9');
  const cBed = new THREE.Color('#3B6D7A');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundHeightAt(x, z);
    pos.setY(i, y);

    if (y < WATER_LEVEL - 0.8) {
      tmp.copy(cBed);
    } else if (y < WATER_LEVEL + 0.9) {
      const f = (y - (WATER_LEVEL - 0.8)) / 1.7;
      tmp.copy(cBed).lerp(cSand, f);
    } else if (y < 7.5) {
      const f = Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.5 + 0.5;
      tmp.copy(cGrass).lerp(cMeadow, f);
    } else if (y < 19) {
      const f = (y - 7.5) / 11.5;
      tmp.copy(cGrass).lerp(cRock, f);
    } else {
      const f = Math.min(1, (y - 19) / 12);
      tmp.copy(cRock).lerp(cSnow, f);
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const { map, bumpMap } = createGrassGroundTexture(maxAniso);
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map,
    bumpMap,
    bumpScale: 0.25,
    roughness: 0.88,
    metalness: 0.02,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Shimmering translucent 3D lake & river surface
  const waterGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, 64, 64);
  waterGeo.rotateX(-Math.PI / 2);
  const waterBump = createWaterNormalHint(maxAniso);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: '#1E8FB5',
    roughness: 0.14,
    metalness: 0.08,
    transparent: true,
    opacity: 0.82,
    bumpMap: waterBump,
    bumpScale: 0.18,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // 3. Instanced natural groves of pine & broadleaf trees + scenic boulders on outer hills
  const treeCount = 130;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 3.2, 7);
  trunkGeo.translate(0, 1.6, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6B4A32', roughness: 0.92 });
  const crownGeo = new THREE.ConeGeometry(1.9, 5.2, 7);
  crownGeo.translate(0, 4.4, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: '#3F7A3E', roughness: 0.85 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  trunks.castShadow = !isSoftwareGl;
  crowns.castShadow = !isSoftwareGl;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let placed = 0;
  for (let i = 0; i < 420 && placed < treeCount; i++) {
    const ang = i * 2.39996;
    const rad = 36 + ((i * 31.7) % 108);
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;
    const ty = groundHeightAt(tx, tz);
    if (ty < WATER_LEVEL + 1.0 || ty > 15) continue;

    const sc = 0.82 + ((i * 17) % 36) / 100;
    dummy.position.set(tx, ty - 0.1, tz);
    dummy.rotation.set(0, (i * 1.1) % (Math.PI * 2), 0);
    dummy.scale.set(sc, sc * (0.9 + (i % 5) * 0.08), sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    crowns.setMatrixAt(placed, dummy.matrix);

    tint.setHSL(0.28 + ((i % 7) - 3) * 0.015, 0.42, 0.34 + (i % 4) * 0.04);
    crowns.setColorAt(placed, tint);
    placed++;
  }
  trunks.count = placed;
  crowns.count = placed;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  group.add(trunks, crowns);

  // Scenic instanced boulders along shores and ridges
  const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: '#7D7A74', roughness: 0.9, metalness: 0.04 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 60);
  let rPlaced = 0;
  for (let i = 0; i < 160 && rPlaced < 60; i++) {
    const ang = i * 1.618 * Math.PI * 2;
    const rad = 26 + ((i * 43.3) % 115);
    const rx = Math.cos(ang) * rad;
    const rz = Math.sin(ang) * rad;
    const ry = groundHeightAt(rx, rz);
    if (ry < WATER_LEVEL - 0.4 || ry > 22) continue;
    const sc = 0.6 + (i % 5) * 0.32;
    dummy.position.set(rx, ry + sc * 0.2, rz);
    dummy.rotation.set(i * 0.4, i * 0.9, i * 0.2);
    dummy.scale.set(sc * 1.2, sc * 0.72, sc);
    dummy.updateMatrix();
    rocks.setMatrixAt(rPlaced, dummy.matrix);
    rPlaced++;
  }
  rocks.count = rPlaced;
  rocks.computeBoundingSphere();
  group.add(rocks);

  // 4. Atmospheric gradient sky dome
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#3B82D6') },
      horizonColor: { value: new THREE.Color('#DCEEFF') },
      groundColor: { value: new THREE.Color('#BFD9EB') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 groundColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = h >= 0.0
          ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.58))
          : mix(horizonColor, groundColor, clamp(-h * 3.0, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 20), skyMaterial);
  group.add(skyDome);

  // 5. Realistic volumetric drifting 3D cloud clusters high above the world
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.96,
    metalness: 0.0,
    emissive: '#E0F2FE',
    emissiveIntensity: 0.14,
  });
  for (let i = 0; i < 18; i++) {
    const cg = new THREE.Group();
    const ang = (i / 18) * Math.PI * 2;
    const rad = 45 + (i % 4) * 32;
    cg.position.set(Math.cos(ang) * rad, 42 + (i % 5) * 6, Math.sin(ang) * rad);
    const puffs = 4 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(4 + (p % 2) * 2.2, 12, 10), cloudMat);
      m.position.set((p - puffs / 2) * 4.5, (p % 2) * 1.4, Math.sin(p) * 2);
      m.scale.set(1.35, 0.62, 1.0);
      cg.add(m);
    }
    cloudsGroup.add(cg);
  }
  group.add(cloudsGroup);

  // 6. Sun & Moon orbs + night stars
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(9, 20, 20),
    new THREE.MeshBasicMaterial({ color: '#FFF4B8' })
  );
  sunDisc.position.set(110, 95, -140);
  group.add(sunDisc);

  const moonDisc = new THREE.Mesh(
    new THREE.SphereGeometry(6.5, 20, 20),
    new THREE.MeshBasicMaterial({ color: '#E2E8F0' })
  );
  moonDisc.position.set(-100, -40, 120);
  group.add(moonDisc);

  const starCount = 600;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.46;
    const r = 240;
    starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPos[i * 3 + 1] = Math.cos(phi) * r + 15;
    starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starsMat = new THREE.PointsMaterial({
    color: '#FEFCE8',
    size: 1.6,
    transparent: true,
    opacity: 0,
  });
  const starsPoints = new THREE.Points(starGeo, starsMat);
  group.add(starsPoints);

  const update = (tSec: number, mode: string) => {
    // Gentle rolling water UV shimmer
    waterBump.offset.set(tSec * 0.03, tSec * 0.02);
    waterMesh.position.y = WATER_LEVEL + Math.sin(tSec * 1.1) * 0.09;

    // Drifting clouds
    cloudsGroup.rotation.y = tSec * 0.008;

    // Smooth sky palette transitions for weather/time events
    let topHex = '#3B82D6';
    let horHex = '#DCEEFF';
    let starOpacity = 0;

    if (mode === 'dawn') {
      topHex = '#4F46E5';
      horHex = '#FDBA74';
      starOpacity = 0.25;
    } else if (mode === 'dusk') {
      topHex = '#5B21B6';
      horHex = '#FB7185';
      starOpacity = 0.45;
    } else if (['night', 'stars', 'aurora', 'lunar_eclipse', 'meteor_shower', 'star_name', 'lanterns', 'moon_sea'].includes(mode)) {
      topHex = '#090F24';
      horHex = '#1E293B';
      starOpacity = 0.95;
    } else if (mode === 'solar_eclipse') {
      topHex = '#1E1B4B';
      horHex = '#312E81';
      starOpacity = 0.8;
    } else if (['rain', 'heavy_rain', 'thunder', 'storm'].includes(mode)) {
      topHex = '#475569';
      horHex = '#94A3B8';
    } else if (mode === 'autumn') {
      topHex = '#60A5FA';
      horHex = '#FDE68A';
    } else if (mode === 'winter' || mode === 'snow') {
      topHex = '#94A3B8';
      horHex = '#E2E8F0';
    } else if (mode === 'sandstorm') {
      topHex = '#D97706';
      horHex = '#FDE68A';
    } else if (mode === 'celebration') {
      topHex = '#7C3AED';
      horHex = '#FBCFE8';
      starOpacity = 0.7;
    }

    skyMaterial.uniforms.topColor.value.lerp(new THREE.Color(topHex), 0.04);
    skyMaterial.uniforms.horizonColor.value.lerp(new THREE.Color(horHex), 0.04);
    starsMat.opacity = THREE.MathUtils.lerp(starsMat.opacity, starOpacity, 0.04);

    if (starOpacity > 0.5) {
      moonDisc.position.lerp(new THREE.Vector3(-85, 86, -135), 0.04);
      sunDisc.position.lerp(new THREE.Vector3(110, -45, -140), 0.04);
    } else {
      moonDisc.position.lerp(new THREE.Vector3(-100, -45, 120), 0.04);
      sunDisc.position.lerp(new THREE.Vector3(110, 95, -140), 0.04);
    }
  };

  return { group, waterMesh, cloudsGroup, skyDome, skyMaterial, sunDisc, moonDisc, starsPoints, update };
}
