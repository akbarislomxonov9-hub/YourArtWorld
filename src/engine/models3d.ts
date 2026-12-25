import * as THREE from 'three';
import { WorldEntity } from '../types/world';
import { getPatternTexture } from './textures3d';

export interface AnimatedRig {
  legs?: THREE.Object3D[];
  wings?: THREE.Object3D[];
  tail?: THREE.Object3D;
  head?: THREE.Object3D;
  trunk?: THREE.Object3D;
  spinners?: THREE.Object3D[];
  wheels?: THREE.Object3D[];
  tentacles?: THREE.Object3D[];
  dome?: THREE.Object3D;
  fan?: THREE.Object3D;
  jaw?: THREE.Object3D;
}

function makeMat(
  color: string,
  opts: {
    roughness?: number;
    metalness?: number;
    emissive?: string;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    clearcoat?: number;
    map?: THREE.Texture;
    side?: THREE.Side;
  } = {}
): THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial {
  if (opts.clearcoat !== undefined) {
    return new THREE.MeshPhysicalMaterial({
      color,
      roughness: opts.roughness ?? 0.35,
      metalness: opts.metalness ?? 0.12,
      clearcoat: opts.clearcoat,
      clearcoatRoughness: 0.14,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      map: opts.map,
      side: opts.side ?? THREE.FrontSide,
    });
  }
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.72,
    metalness: opts.metalness ?? 0.04,
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    map: opts.map,
    side: opts.side ?? THREE.FrontSide,
  });
}

function addEyes(parent: THREE.Object3D, x: number, y: number, z: number, spread: number, r = 0.085, irisColor = '#111827') {
  const scleraMat = makeMat('#F8FAFC', { roughness: 0.15, metalness: 0.0, clearcoat: 0.8 });
  const pupilMat = makeMat(irisColor, { roughness: 0.1, metalness: 0.05 });
  const specMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });

  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), scleraMat);
    eye.position.set(x + side * spread, y, z);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(r * 0.56, 10, 8), pupilMat);
    pupil.position.set(0, 0, r * 0.62);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(r * 0.22, 6, 6), specMat);
    shine.position.set(r * 0.22, r * 0.24, r * 0.96);
    eye.add(pupil, shine);
    parent.add(eye);
  });
}

function setCastShadow(obj: THREE.Object3D, enable: boolean) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = enable;
      child.receiveShadow = true;
    }
  });
}

/** Build a realistic extruded / tubular 3D Mystery Creature from the user's exact drawn stroke! */
function buildMystery3D(e: WorldEntity, maxAniso: number): { group: THREE.Group; rig: AnimatedRig } {
  const group = new THREE.Group();
  const rig: AnimatedRig = { legs: [] };
  const dna = e.mystery;
  if (!dna || dna.points.length < 2) {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), makeMat(e.primary, { roughness: 0.45 }));
    body.position.y = 0.9;
    group.add(body);
    return { group, rig };
  }

  const tex = getPatternTexture(dna.pattern, e.primary, dna.secondary, dna.accent, maxAniso);
  const bodyMat = makeMat('#FFFFFF', { map: tex, roughness: 0.42, clearcoat: 0.35 });
  const accentMat = makeMat(dna.accent, { roughness: 0.35, metalness: 0.18 });
  const hornMat = makeMat(dna.secondary, { roughness: 0.32, metalness: 0.25 });

  const s = 0.032;
  if (dna.closed && dna.points.length >= 4) {
    const shape = new THREE.Shape();
    dna.points.forEach((p, i) => {
      const px = p.x * s;
      const py = -p.y * s;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    });
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.85,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.16,
      bevelThickness: 0.18,
    });
    geo.center();
    const mesh = new THREE.Mesh(geo, bodyMat);
    mesh.position.y = 1.65;
    group.add(mesh);

    // Corner horns / spikes
    for (let i = 0; i < dna.hornCount; i++) {
      const idx = Math.floor(((i + 0.5) / dna.hornCount) * dna.points.length);
      const pt = dna.points[idx];
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.65, 8), i % 2 === 0 ? accentMat : hornMat);
      const vx = pt.x * s;
      const vy = -pt.y * s;
      const ang = Math.atan2(vy, vx);
      horn.position.set(vx * 0.95, 1.65 + vy * 0.95, 0);
      horn.rotation.z = ang - Math.PI / 2;
      group.add(horn);
    }

    // 1–5 quirky 3D eyeballs on both front & back
    const eyeCount = Math.max(1, Math.min(5, dna.eyeCount));
    for (let i = 0; i < eyeCount; i++) {
      const ox = (i - (eyeCount - 1) / 2) * 0.34;
      const oy = 1.75 + Math.sin(i * 2.1) * 0.16;
      const r = 0.13 + (i % 2) * 0.04;
      const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), makeMat('#FFFFFF', { roughness: 0.12 }));
      eyeBall.position.set(ox, oy, 0.62);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(r * 0.55, 8, 8), makeMat(dna.secondary, { roughness: 0.2 }));
      pupil.position.set(0, 0, r * 0.65);
      eyeBall.add(pupil);
      group.add(eyeBall);
    }
  } else {
    // Open tubular 3D ribbon creature
    const curvePts = dna.points.map((p, i) => new THREE.Vector3(p.x * s, 1.2 + -p.y * s * 0.6 + Math.sin(i * 0.6) * 0.18, Math.cos(i * 0.4) * 0.35));
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.28, 12, false), bodyMat);
    group.add(tube);
    const headPt = curvePts[curvePts.length - 1];
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), accentMat);
    head.position.copy(headPt);
    addEyes(head, 0, 0.12, 0.32, 0.18, 0.1);
    group.add(head);
    rig.head = head;
  }

  // Spider or bouncing legs grounded flush at y = 0
  const legCount = dna.locomotion === 'spider' ? 6 : 2;
  for (let i = 0; i < legCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2) - (legCount === 6 ? 1 : 0);
    const legPivot = new THREE.Group();
    legPivot.position.set(row * 0.42, 0.95, side * 0.45);
    const legMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.06, 0.98, 8),
      hornMat
    );
    legMesh.position.y = -0.49;
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), accentMat);
    foot.position.y = -0.95;
    legPivot.add(legMesh, foot);
    group.add(legPivot);
    rig.legs!.push(legPivot);
  }

  return { group, rig };
}

/** Realistic composite multi-part 3D mammal builder (all 50 species distinct!) */
function buildMammal3D(e: WorldEntity, maxAniso: number): { group: THREE.Group; rig: AnimatedRig } {
  const f = e.form;
  const group = new THREE.Group();
  const rig: AnimatedRig = { legs: [] };

  const tex = getPatternTexture(e.pattern, e.primary, e.secondary, e.accent, maxAniso);
  const bodyMat = makeMat('#FFFFFF', { map: tex, roughness: 0.78, metalness: 0.02 });
  const secMat = makeMat(e.secondary, { roughness: 0.82 });
  const accMat = makeMat(e.accent, { roughness: 0.55, metalness: 0.08 });
  const hoofMat = makeMat('#292524', { roughness: 0.5, metalness: 0.1 });

  const isGiraffe = f === 'giraffe';
  const isHeavy = ['elephant', 'mammoth', 'rhino', 'hippo', 'bear', 'polar_bear', 'panda', 'buffalo', 'yak', 'gorilla'].includes(f);
  const isFast = ['cheetah', 'horse', 'zebra', 'deer', 'gazelle', 'saiga', 'roe_deer', 'wolf', 'fox', 'jackal'].includes(f);

  // Dimensions tuned by real animal anatomy
  const bodyLen = isHeavy ? 2.55 : isFast ? 2.25 : f === 'sheep' ? 1.85 : 1.9;
  const bodyRad = isHeavy ? 0.92 : f === 'sheep' ? 0.82 : isFast ? 0.58 : 0.62;
  const legHeight = isGiraffe ? 2.15 : isFast ? 1.38 : isHeavy ? 1.1 : f === 'mouse' || f === 'hedgehog' || f === 'beaver' ? 0.48 : 0.95;
  const bodyY = legHeight + bodyRad * 0.82;

  // Bat special flying anatomy
  if (f === 'bat') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 12), bodyMat);
    body.scale.set(0.8, 1.25, 0.75);
    body.position.y = 1.6;
    group.add(body);
    addEyes(body, 0, 0.18, 0.36, 0.16, 0.08, e.accent);
    rig.wings = [];
    [-1, 1].forEach((side) => {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(side * 0.35, 1.75, 0);
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0);
      wingShape.quadraticCurveTo(side * 0.9, 0.7, side * 1.9, 0.25);
      wingShape.quadraticCurveTo(side * 1.4, -0.5, side * 0.9, -0.3);
      wingShape.quadraticCurveTo(side * 0.45, -0.6, 0, -0.35);
      const wingMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(wingShape, { depth: 0.04, bevelEnabled: false }), secMat);
      wingPivot.add(wingMesh);
      group.add(wingPivot);
      rig.wings!.push(wingPivot);
    });
    return { group, rig };
  }

  // Primary Torso + chest muscle + rump
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(bodyRad, bodyLen * 0.56, 10, 18), bodyMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.y = bodyY;
  group.add(torso);

  // Camel humps
  if (f === 'camel') {
    const h1 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 12), bodyMat);
    h1.position.set(0, bodyY + bodyRad * 0.9, 0.38);
    h1.scale.set(0.88, 1.2, 0.95);
    const h2 = h1.clone();
    h2.position.z = -0.5;
    h2.scale.set(0.8, 1.0, 0.88);
    group.add(h1, h2);
  }

  // Hedgehog spines
  if (f === 'hedgehog') {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const spine = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.38, 6), secMat);
      spine.position.set(Math.cos(a) * 0.52, bodyY + 0.35 + (i % 3) * 0.14, Math.sin(a) * 0.65);
      spine.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7);
      group.add(spine);
    }
  }

  // Sheep fluffy wool puffs
  if (f === 'sheep') {
    for (let i = 0; i < 9; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), bodyMat);
      puff.position.set(Math.cos(i * 1.3) * 0.44, bodyY + 0.25 + (i % 2) * 0.25, Math.sin(i * 1.7) * 0.65);
      group.add(puff);
    }
  }

  // 4 Articulated Legs with hooves/paws (grounded flush at y = 0)
  const legR = isHeavy ? 0.28 : isGiraffe ? 0.13 : 0.15;
  const legCoords: [number, number][] = [
    [-bodyRad * 0.58, bodyLen * 0.36],
    [bodyRad * 0.58, bodyLen * 0.36],
    [-bodyRad * 0.58, -bodyLen * 0.36],
    [bodyRad * 0.58, -bodyLen * 0.36],
  ];
  legCoords.forEach(([lx, lz]) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, legHeight + bodyRad * 0.2, lz);
    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(legR * 1.15, legR * 0.85, legHeight + bodyRad * 0.1, 10),
      f === 'panda' ? makeMat('#1E293B', { roughness: 0.85 }) : bodyMat
    );
    upper.position.y = -(legHeight + bodyRad * 0.1) / 2;
    const paw = new THREE.Mesh(
      new THREE.CylinderGeometry(legR * 0.92, legR * 1.05, 0.2, 10),
      hoofMat
    );
    paw.position.y = -(legHeight + bodyRad * 0.1);
    pivot.add(upper, paw);
    group.add(pivot);
    rig.legs!.push(pivot);
  });

  // Neck & Head group
  const neckGroup = new THREE.Group();
  let headY = bodyY + bodyRad * 0.55;
  let headZ = bodyLen * 0.6;
  if (isGiraffe) {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 2.75, 12), bodyMat);
    neck.position.set(0, bodyY + 1.45, bodyLen * 0.42);
    neck.rotation.x = 0.22;
    group.add(neck);
    headY = bodyY + 2.85;
    headZ = bodyLen * 0.72;
  } else if (['horse', 'zebra', 'camel', 'deer', 'saiga', 'roe_deer', 'gazelle'].includes(f)) {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.38, 1.15, 12), bodyMat);
    neck.position.set(0, bodyY + 0.6, bodyLen * 0.46);
    neck.rotation.x = 0.5;
    group.add(neck);
    headY = bodyY + 1.15;
    headZ = bodyLen * 0.72;
  }
  neckGroup.position.set(0, headY, headZ);
  rig.head = neckGroup;

  // Lion billowing golden mane!
  if (f === 'lion') {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), secMat);
      tuft.position.set(Math.cos(a) * 0.54, Math.sin(a) * 0.54, -0.05);
      neckGroup.add(tuft);
    }
  }

  // Head + Snout
  const headR = isHeavy ? 0.56 : 0.44;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(headR, 16, 14),
    f === 'sheep' || f === 'badger' ? secMat : bodyMat
  );
  head.scale.set(0.95, 0.92, f === 'horse' || f === 'zebra' || f === 'anteater' ? 1.45 : 1.08);
  neckGroup.add(head);

  // Snout + nose
  const snoutLen = f === 'anteater' ? 0.95 : f === 'hippo' ? 0.55 : f === 'wolf' || f === 'fox' || f === 'dog' ? 0.46 : 0.3;
  const snout = new THREE.Mesh(
    new THREE.CapsuleGeometry(headR * 0.38, snoutLen, 8, 10),
    f === 'panda' || f === 'polar_bear' || f === 'bear' ? makeMat('#E7D6C4', { roughness: 0.75 }) : bodyMat
  );
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -headR * 0.14, headR * 0.92);
  neckGroup.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), hoofMat);
  nose.position.set(0, -headR * 0.05, headR * 0.92 + snoutLen * 0.6);
  neckGroup.add(nose);

  // Panda eye patches
  if (f === 'panda') {
    [-1, 1].forEach((s) => {
      const patch = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), makeMat('#1E293B', { roughness: 0.8 }));
      patch.scale.set(1, 0.85, 0.4);
      patch.position.set(s * 0.22, 0.12, headR * 0.82);
      neckGroup.add(patch);
    });
  }

  addEyes(neckGroup, 0, 0.14, headR * 0.88, headR * 0.45, 0.085, f === 'tiger' || f === 'cat' ? e.accent : '#111827');

  // Elephant swinging trunk + tusks!
  if (f === 'elephant' || f === 'mammoth') {
    const trunkPivot = new THREE.Group();
    trunkPivot.position.set(0, -0.05, headR * 0.95);
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.45, 0.38),
      new THREE.Vector3(0, -0.95, 0.25),
      new THREE.Vector3(0, -1.25, 0.55),
    ]);
    const trunkMesh = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 14, 0.17, 10, false), bodyMat);
    trunkPivot.add(trunkMesh);
    neckGroup.add(trunkPivot);
    rig.trunk = trunkPivot;

    const tuskMat = makeMat('#F8FAFC', { roughness: 0.28, metalness: 0.05 });
    [-1, 1].forEach((s) => {
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.08, f === 'mammoth' ? 1.35 : 0.72, 10), tuskMat);
      tusk.position.set(s * 0.32, -0.25, headR * 1.15);
      tusk.rotation.x = Math.PI * 0.58;
      tusk.rotation.z = -s * 0.18;
      neckGroup.add(tusk);
    });
  }

  // Rhino curved horn
  if (f === 'rhino') {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.78, 10), makeMat('#E7E5E4', { roughness: 0.45 }));
    horn.position.set(0, 0.24, headR * 1.25);
    horn.rotation.x = 0.52;
    neckGroup.add(horn);
  }

  // Ears
  [-1, 1].forEach((s) => {
    if (f === 'elephant' || f === 'mammoth') {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.52, 0.1, 14), bodyMat);
      ear.rotation.z = Math.PI / 2;
      ear.rotation.y = s * -0.45;
      ear.position.set(s * 0.62, 0.08, -0.1);
      neckGroup.add(ear);
    } else if (f === 'rabbit') {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.68, 6, 8), bodyMat);
      ear.position.set(s * 0.18, 0.68, -0.05);
      ear.rotation.z = -s * 0.12;
      neckGroup.add(ear);
    } else if (['wolf', 'fox', 'jackal', 'dog', 'cat', 'lynx', 'donkey'].includes(f)) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.16, f === 'donkey' ? 0.65 : 0.38, 6), bodyMat);
      ear.position.set(s * 0.26, 0.48, -0.05);
      ear.rotation.z = -s * 0.18;
      neckGroup.add(ear);
    } else {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(f === 'mouse' || f === 'koala' ? 0.24 : 0.15, 10, 8), f === 'panda' ? hoofMat : bodyMat);
      ear.position.set(s * 0.34, 0.36, -0.06);
      neckGroup.add(ear);
    }
  });

  // Antlers / Horns
  if (f === 'deer' || f === 'roe_deer') {
    const antlerMat = makeMat('#6B4226', { roughness: 0.72 });
    [-1, 1].forEach((s) => {
      const a1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.85, 6), antlerMat);
      a1.position.set(s * 0.28, 0.65, -0.05);
      a1.rotation.z = -s * 0.42;
      const a2 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.48, 6), antlerMat);
      a2.position.set(s * 0.48, 0.85, 0.05);
      a2.rotation.z = -s * 0.9;
      neckGroup.add(a1, a2);
      if (f === 'deer') {
        const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), accMat);
        blossom.position.set(s * 0.56, 1.0, 0.05);
        neckGroup.add(blossom);
      }
    });
  } else if (['cow', 'goat', 'buffalo', 'yak'].includes(f)) {
    const hMat = makeMat('#E7E5E4', { roughness: 0.4 });
    [-1, 1].forEach((s) => {
      const h = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.48, 8), hMat);
      h.position.set(s * 0.32, 0.46, 0.02);
      h.rotation.z = -s * 0.65;
      neckGroup.add(h);
    });
  }

  group.add(neckGroup);

  // Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, bodyY + 0.12, -bodyLen * 0.52);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, f === 'squirrel' ? 0.55 : -0.18, -0.45),
    new THREE.Vector3(0, f === 'squirrel' ? 1.15 : 0.15, f === 'squirrel' ? -0.25 : -0.82),
  ]);
  const tailMesh = new THREE.Mesh(
    new THREE.TubeGeometry(tailCurve, 12, f === 'squirrel' || f === 'fox' ? 0.22 : 0.07, 8, false),
    bodyMat
  );
  tailPivot.add(tailMesh);
  if (f === 'lion') {
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), secMat);
    tuft.position.set(0, 0.15, -0.84);
    tailPivot.add(tuft);
  }
  group.add(tailPivot);
  rig.tail = tailPivot;

  return { group, rig };
}

/** Realistic composite multi-part 3D bird builder (all 50 species distinct!) */
function buildBird3D(e: WorldEntity, maxAniso: number): { group: THREE.Group; rig: AnimatedRig } {
  const f = e.form;
  const group = new THREE.Group();
  const rig: AnimatedRig = { wings: [] };

  const tex = getPatternTexture(e.pattern, e.primary, e.secondary, e.accent, maxAniso);
  const bodyMat = makeMat('#FFFFFF', { map: tex, roughness: 0.72 });
  const secMat = makeMat(e.secondary, { roughness: 0.68 });
  const accMat = makeMat(e.accent, { roughness: 0.35, metalness: 0.12 });

  const isTall = ['flamingo', 'stork', 'crane', 'ostrich', 'secretary_bird'].includes(f);
  const bodyY = isTall ? 2.15 : f === 'penguin' ? 0.95 : 1.35;

  // Slender legs
  if (f !== 'hummingbird') {
    const legH = isTall ? 1.95 : 0.62;
    [-1, 1].forEach((s, idx) => {
      if (f === 'flamingo' && idx === 1) return;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, legH, 8), accMat);
      leg.position.set(s * 0.18, legH / 2, 0);
      group.add(leg);
    });
  }

  // Streamlined Body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 12), bodyMat);
  body.scale.set(0.85, f === 'penguin' || f === 'owl' ? 1.45 : 0.85, f === 'penguin' ? 0.85 : 1.25);
  body.position.y = bodyY;
  group.add(body);

  if (f === 'penguin') {
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 12), makeMat('#FFFFFF', { roughness: 0.7 }));
    belly.scale.set(0.85, 1.35, 0.5);
    belly.position.set(0, bodyY - 0.05, 0.35);
    group.add(belly);
  }

  // Head + Beak
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), bodyMat);
  const headY = isTall ? bodyY + 1.08 : bodyY + (f === 'penguin' || f === 'owl' ? 0.88 : 0.42);
  const headZ = f === 'penguin' || f === 'owl' ? 0.12 : 0.58;
  head.position.set(0, headY, headZ);
  if (isTall) {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.05, 10), bodyMat);
    neck.position.set(0, bodyY + 0.56, 0.38);
    neck.rotation.x = 0.25;
    group.add(neck);
  }
  const beakLen = f === 'toucan' || f === 'hornbill' ? 0.85 : f === 'pelican' || f === 'hummingbird' || f === 'kiwi' ? 0.72 : 0.38;
  const beak = new THREE.Mesh(new THREE.ConeGeometry(f === 'toucan' ? 0.19 : 0.1, beakLen, 8), accMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, -0.02, 0.36 + beakLen * 0.4);
  head.add(beak);
  addEyes(head, 0, 0.1, 0.28, 0.18, f === 'owl' ? 0.11 : 0.065, f === 'owl' ? e.accent : '#111827');
  group.add(head);
  rig.head = head;

  // Articulated flapping wings
  const wingSpan = ['eagle', 'falcon', 'albatross', 'condor', 'vulture', 'stork', 'seagull'].includes(f) ? 1.85 : 1.05;
  [-1, 1].forEach((s) => {
    const wp = new THREE.Group();
    wp.position.set(s * 0.42, bodyY + 0.14, 0.05);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(wingSpan, 0.09, 0.65), secMat);
    wing.position.x = s * (wingSpan / 2);
    wp.add(wing);
    group.add(wp);
    rig.wings!.push(wp);
  });

  // Peacock giant emerald eyespot fan tail!
  if (f === 'peacock') {
    const fan = new THREE.Group();
    fan.position.set(0, bodyY + 0.15, -0.58);
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.2;
      const feather = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.02, 2.2, 6), makeMat('#0F766E', { roughness: 0.4, metalness: 0.2 }));
      feather.position.set(Math.sin(a) * 1.1, Math.cos(a) * 1.1, -0.05);
      feather.rotation.z = -a;
      const eyeSpot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), makeMat(e.accent, { roughness: 0.2, metalness: 0.4 }));
      eyeSpot.position.set(Math.sin(a) * 2.1, Math.cos(a) * 2.1, 0);
      fan.add(feather, eyeSpot);
    }
    group.add(fan);
    rig.fan = fan;
  } else {
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 6), secMat);
    tail.rotation.x = -Math.PI * 0.42;
    tail.position.set(0, bodyY + 0.05, -0.82);
    group.add(tail);
  }

  return { group, rig };
}

/** Realistic composite multi-part 3D aquatic creatures (all 50 species!) */
function buildAquatic3D(e: WorldEntity, maxAniso: number): { group: THREE.Group; rig: AnimatedRig } {
  const f = e.form;
  const group = new THREE.Group();
  const rig: AnimatedRig = { tentacles: [] };
  const tex = getPatternTexture(e.pattern, e.primary, e.secondary, e.accent, maxAniso);
  const bodyMat = makeMat('#FFFFFF', { map: tex, roughness: 0.25, clearcoat: 0.65 });
  const secMat = makeMat(e.secondary, { roughness: 0.3 });

  if (f === 'jellyfish') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      makeMat(e.primary, { roughness: 0.15, transparent: true, opacity: 0.72, emissive: e.accent, emissiveIntensity: 0.25 })
    );
    dome.position.y = 1.65;
    group.add(dome);
    rig.dome = dome;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.015, 1.5, 6), secMat);
      tMesh.position.set(Math.cos(a) * 0.42, 0.82, Math.sin(a) * 0.42);
      group.add(tMesh);
      rig.tentacles!.push(tMesh);
    }
    return { group, rig };
  }

  if (f === 'octopus' || f === 'kraken') {
    const head = new THREE.Mesh(new THREE.SphereGeometry(f === 'kraken' ? 1.1 : 0.78, 18, 14), bodyMat);
    head.position.y = 1.45;
    head.scale.set(1, 1.15, 1);
    addEyes(head, 0, -0.05, 0.68, 0.32, 0.12);
    group.add(head);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tp = new THREE.Group();
      tp.position.set(Math.cos(a) * 0.55, 0.85, Math.sin(a) * 0.55);
      const tMesh = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.45, 8), bodyMat);
      tMesh.rotation.z = -Math.cos(a) * 0.55;
      tMesh.rotation.x = Math.sin(a) * 0.55;
      tMesh.position.set(Math.cos(a) * 0.38, -0.45, Math.sin(a) * 0.38);
      tp.add(tMesh);
      group.add(tp);
      rig.tentacles!.push(tp);
    }
    return { group, rig };
  }

  if (f === 'starfish') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const arm = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.25, 8), bodyMat);
      arm.rotation.z = -a;
      arm.position.set(Math.sin(a) * 0.52, 0.4 + Math.cos(a) * 0.52, 0);
      group.add(arm);
    }
    return { group, rig };
  }

  // Whales, Sharks, Dolphins, Fish
  const isWhale = ['blue_whale', 'orca', 'cloud_whale', 'leviathan'].includes(f);
  const scale = isWhale ? 2.1 : f === 'shark' || f === 'hammerhead' ? 1.5 : 0.95;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.52 * scale, 1.2 * scale, 10, 18), bodyMat);
  body.rotation.x = Math.PI / 2;
  body.position.y = 0.95;
  group.add(body);
  addEyes(group, 0, 1.05, 0.85 * scale, 0.36 * scale, 0.08 * scale);

  // Dorsal & Tail Fins
  const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.22 * scale, 0.65 * scale, 6), secMat);
  dorsal.position.set(0, 0.95 + 0.56 * scale, -0.1 * scale);
  dorsal.rotation.x = -0.35;
  group.add(dorsal);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.82 * scale, 0.08 * scale, 0.62 * scale), secMat);
  tail.position.set(0, 0.95, -1.15 * scale);
  group.add(tail);
  rig.tail = tail;

  if (f === 'narwhal' || f === 'swordfish') {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 1.65, 8), makeMat(e.accent, { metalness: 0.35, roughness: 0.25 }));
    horn.rotation.x = Math.PI / 2;
    horn.position.set(0, 0.95, 1.65 * scale);
    group.add(horn);
  }
  return { group, rig };
}

/** Realistic multi-part 3D plants & trees (all 50 species!) */
function buildPlant3D(e: WorldEntity, maxAniso: number): { group: THREE.Group; rig: AnimatedRig } {
  const f = e.form;
  const group = new THREE.Group();
  const rig: AnimatedRig = {};

  if (['tulip', 'rose', 'sunflower', 'daisy', 'snowdrop', 'violet', 'daffodil', 'lotus', 'dandelion', 'mushroom'].includes(f)) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.35, 8), makeMat(f === 'mushroom' ? '#FEF3C7' : '#16A34A', { roughness: 0.8 }));
    stem.position.y = 0.675;
    group.add(stem);
    if (f === 'mushroom') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), makeMat(e.primary, { roughness: 0.45 }));
      cap.position.y = 1.25;
      group.add(cap);
    } else {
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), makeMat(f === 'sunflower' ? '#78350F' : e.accent, { roughness: 0.7 }));
      center.position.y = 1.45;
      group.add(center);
      const petalMat = makeMat(e.primary, { roughness: 0.52 });
      const count = f === 'sunflower' || f === 'daisy' ? 12 : 6;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), petalMat);
        p.scale.set(0.65, 0.3, 1.45);
        p.position.set(Math.sin(a) * 0.45, 1.48, Math.cos(a) * 0.45);
        p.rotation.y = a;
        group.add(p);
      }
    }
    return { group, rig };
  }

  if (f === 'cactus') {
    const mat = makeMat(e.primary, { roughness: 0.76 });
    const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 2.1, 8, 12), mat);
    trunk.position.y = 1.35;
    const arm1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.8, 8, 10), mat);
    arm1.position.set(0.55, 1.65, 0);
    const arm2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.7, 8, 10), mat);
    arm2.position.set(-0.55, 1.35, 0);
    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), makeMat(e.accent, { roughness: 0.45 }));
    flower.position.y = 2.65;
    group.add(trunk, arm1, arm2, flower);
    return { group, rig };
  }

  // Trees (composite trunk + branches + multi-sphere/tier canopy)
  const barkTex = getPatternTexture('wood', f === 'birch' ? '#F1F5F9' : e.secondary, '#292524', '#5C4033', maxAniso);
  const trunkH = f === 'poplar' ? 3.8 : f === 'palm' ? 3.6 : 2.5;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(f === 'baobab' ? 0.52 : 0.24, f === 'baobab' ? 0.78 : 0.38, trunkH, 10),
    makeMat('#FFFFFF', { map: barkTex, roughness: 0.92 })
  );
  trunk.position.y = trunkH / 2;
  group.add(trunk);

  const leafMat = makeMat(e.primary, { roughness: 0.78 });
  if (f === 'spruce' || f === 'pine') {
    for (let i = 0; i < 4; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.75 - i * 0.32, 1.7, 8), leafMat);
      cone.position.y = 1.8 + i * 1.05;
      group.add(cone);
    }
  } else if (f === 'poplar') {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 10), leafMat);
    crown.scale.set(0.85, 2.9, 0.85);
    crown.position.y = 4.2;
    group.add(crown);
  } else if (f === 'palm') {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 2.4), leafMat);
      frond.position.set(Math.sin(a) * 1.15, trunkH - 0.1, Math.cos(a) * 1.15);
      frond.rotation.y = a;
      frond.rotation.x = 0.42;
      group.add(frond);
    }
  } else {
    const puffs: [number, number, number, number][] = [
      [0, trunkH + 0.85, 0, 1.35],
      [-0.85, trunkH + 0.45, 0.35, 0.95],
      [0.85, trunkH + 0.5, -0.3, 0.98],
      [0.2, trunkH + 0.55, 0.8, 0.88],
      [-0.3, trunkH + 0.65, -0.75, 0.9],
    ];
    puffs.forEach(([px, py, pz, r]) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat);
      m.position.set(px, py, pz);
      group.add(m);
    });
    if (['apple_tree', 'apricot_tree', 'pomegranate', 'cherry_tree', 'sakura', 'pear_tree', 'peach_tree'].includes(f)) {
      const fruitMat = makeMat(e.accent, { roughness: 0.35 });
      for (let i = 0; i < 8; i++) {
        const fr = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), fruitMat);
        fr.position.set(Math.cos(i * 1.5) * 1.15, trunkH + 0.45 + (i % 3) * 0.45, Math.sin(i * 1.5) * 1.15);
        group.add(fr);
      }
    }
  }

  return { group, rig };
}

/** Realistic architectural multi-part 3D buildings (Uzbek Madrasa, Minora, O‘tov, Castle, Ferris wheel!) */
function buildBuilding3D(e: WorldEntity, maxAniso: number): { group: THREE.Group; rig: AnimatedRig } {
  const f = e.form;
  const group = new THREE.Group();
  const rig: AnimatedRig = { spinners: [] };
  const tex = getPatternTexture(e.pattern, e.primary, e.secondary, e.accent, maxAniso);
  const wallMat = makeMat('#FFFFFF', { map: tex, roughness: 0.82 });
  const roofMat = makeMat(e.secondary, { roughness: 0.42, metalness: 0.16, clearcoat: 0.45 });
  const goldMat = makeMat(e.accent, { roughness: 0.25, metalness: 0.82 });

  if (f === 'yurt') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, 1.5, 20), wallMat);
    base.position.y = 0.75;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.15, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.48), makeMat('#F8FAFC', { roughness: 0.88 }));
    dome.position.y = 1.48;
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.3, 0.22), makeMat('#78350F', { roughness: 0.85 }));
    door.position.set(0, 0.65, 2.15);
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.1, 8, 18), roofMat);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 3.55;
    group.add(base, dome, door, crown);
    return { group, rig };
  }

  if (f === 'minaret' || f === 'lighthouse' || f === 'skyscraper') {
    const h = 7.2;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.05, h, 16), wallMat);
    tower.position.y = h / 2;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.75, 0.9, 16), roofMat);
    top.position.y = h + 0.35;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.1, 14), goldMat);
    finial.position.y = h + 1.2;
    group.add(tower, top, finial);
    return { group, rig };
  }

  if (f === 'madrasa' || f === 'dome' || f === 'portal_arch' || f === 'teahouse') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.6, 3.2), wallMat);
    base.position.y = 1.3;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), roofMat);
    dome.position.y = 2.6;
    const arch = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.1, 0.4), makeMat('#0F172A', { roughness: 0.9 }));
    arch.position.set(0, 1.05, 1.5);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 10), goldMat);
    spire.position.y = 4.5;
    group.add(base, dome, arch, spire);
    [-1, 1].forEach((s) => {
      const mini = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 4.2, 12), wallMat);
      mini.position.set(s * 2.1, 2.1, 1.3);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), roofMat);
      cap.position.set(s * 2.1, 4.25, 1.3);
      group.add(mini, cap);
    });
    return { group, rig };
  }

  if (f === 'ferris_wheel' || f === 'waterwheel' || f === 'windmill') {
    const stand = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.2, 4), makeMat('#78716C', { roughness: 0.88 }));
    stand.position.y = 1.6;
    group.add(stand);
    const wheel = new THREE.Group();
    wheel.position.set(0, 3.2, 0.45);
    if (f === 'windmill') {
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.9, 0.12), roofMat);
        blade.rotation.z = (i * Math.PI) / 2;
        blade.position.set(Math.sin((i * Math.PI) / 2) * 1.45, Math.cos((i * Math.PI) / 2) * 1.45, 0);
        wheel.add(blade);
      }
    } else {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.14, 10, 28), wallMat);
      wheel.add(rim);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.4, 6), goldMat);
        spoke.rotation.z = a;
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), i % 2 === 0 ? roofMat : goldMat);
        pod.position.set(Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0);
        wheel.add(spoke, pod);
      }
    }
    group.add(wheel);
    rig.spinners!.push(wheel);
    return { group, rig };
  }

  if (f === 'pyramid') {
    const p = new THREE.Mesh(new THREE.ConeGeometry(2.9, 3.8, 4), wallMat);
    p.position.y = 1.9;
    p.rotation.y = Math.PI / 4;
    group.add(p);
    return { group, rig };
  }

  // Standard detailed house / castle / circus tent
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 2.6), wallMat);
  body.position.y = 1.1;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.55, 1.55, 4), roofMat);
  roof.position.y = 2.95;
  roof.rotation.y = Math.PI / 4;
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.2, 0.16), makeMat('#78350F', { roughness: 0.85 }));
  door.position.set(0, 0.6, 1.32);
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.14), makeMat('#FEF08A', { emissive: '#FACC15', emissiveIntensity: 0.5, roughness: 0.15 }));
  win.position.set(-0.95, 1.3, 1.31);
  group.add(body, roof, door, win);
  return { group, rig };
}

/** Realistic multi-part 3D transport (cars, buses, planes, ships, balloons, rockets, magic carpet!) */
function buildTransport3D(e: WorldEntity, maxAniso: number): { group: THREE.Group; rig: AnimatedRig } {
  const f = e.form;
  const group = new THREE.Group();
  const rig: AnimatedRig = { wheels: [], spinners: [] };
  const tex = getPatternTexture(e.pattern, e.primary, e.secondary, e.accent, maxAniso);
  const bodyMat = makeMat('#FFFFFF', { map: tex, roughness: 0.28, metalness: 0.42, clearcoat: 0.9 });
  const glassMat = makeMat('#BAE6FD', { roughness: 0.08, metalness: 0.2, clearcoat: 1.0, transparent: true, opacity: 0.82 });
  const tireMat = makeMat('#1C1917', { roughness: 0.9 });
  const rimMat = makeMat('#E2E8F0', { roughness: 0.22, metalness: 0.88 });

  if (f === 'hot_air_balloon' || f === 'parachute') {
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), makeMat('#92400E', { roughness: 0.88 }));
    basket.position.y = 0.6;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.75, 22, 18), makeMat('#FFFFFF', { map: tex, roughness: 0.65 }));
    orb.position.y = 3.6;
    group.add(basket, orb);
    return { group, rig };
  }

  if (f === 'airplane' || f === 'glider') {
    const fuse = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 3.2, 10, 16), bodyMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.position.y = 1.6;
    const wings = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.12, 1.05), makeMat(e.secondary, { roughness: 0.3, metalness: 0.35 }));
    wings.position.set(0, 1.55, 0.2);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.75), makeMat(e.accent, { roughness: 0.35 }));
    tail.position.set(0, 2.25, -1.7);
    group.add(fuse, wings, tail);
    return { group, rig };
  }

  if (f === 'rocket' || f === 'spaceship') {
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.65, 3.2, 16), bodyMat);
    hull.position.y = 2.0;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.15, 16), makeMat(e.secondary, { roughness: 0.3, metalness: 0.5 }));
    nose.position.y = 4.15;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.2, 12), makeMat('#F97316', { emissive: '#FACC15', emissiveIntensity: 0.9 }));
    flame.rotation.x = Math.PI;
    flame.position.y = -0.1;
    group.add(hull, nose, flame);
    return { group, rig };
  }

  if (f === 'magic_carpet') {
    const carpet = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 4.0), makeMat('#FFFFFF', { map: tex, roughness: 0.85 }));
    carpet.position.y = 1.2;
    group.add(carpet);
    return { group, rig };
  }

  if (['boat', 'sailboat', 'steamboat', 'liner', 'submarine', 'gondola', 'speedboat'].includes(f)) {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 4.2), bodyMat);
    hull.position.y = 0.6;
    group.add(hull);
    if (f === 'sailboat') {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.6, 8), makeMat('#78350F', { roughness: 0.85 }));
      mast.position.y = 2.6;
      const sail = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.8, 3), makeMat('#FFFFFF', { roughness: 0.72 }));
      sail.position.set(0, 2.8, 0.45);
      group.add(mast, sail);
    }
    return { group, rig };
  }

  // Realistic multi-part wheeled vehicle (Car, Bus, Taxi, Train, Truck, Fire Truck!)
  const len = ['bus', 'train', 'steam_train', 'truck', 'fire_truck'].includes(f) ? 4.4 : 3.2;
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.82, len), bodyMat);
  chassis.position.y = 0.82;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.72, len * 0.56), glassMat);
  cabin.position.set(0, 1.52, -0.15);
  group.add(chassis, cabin);

  // Glowing headlights
  [-0.58, 0.58].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), makeMat('#FEF08A', { emissive: '#FDE047', emissiveIntensity: 0.9 }));
    hl.position.set(hx, 0.88, len / 2 + 0.02);
    group.add(hl);
  });

  // 4 Rotating tires + metallic rims grounded flush at y = 0
  [
    [-0.96, len * 0.3],
    [0.96, len * 0.3],
    [-0.96, -len * 0.3],
    [0.96, -len * 0.3],
  ].forEach(([wx, wz]) => {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.44, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.28, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.31, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);
    group.add(wg);
    rig.wheels!.push(wg);
  });

  return { group, rig };
}

/** Anatomically distinct 3D insects, arachnids, amphibians, reptiles & dinosaurs (151–200) */
function buildInsectOrReptile3D(e: WorldEntity, maxAniso: number): { group: THREE.Group; rig: AnimatedRig } {
  const f = e.form;
  const group = new THREE.Group();
  const rig: AnimatedRig = { legs: [], wings: [] };
  const tex = getPatternTexture(e.pattern, e.primary, e.secondary, e.accent, maxAniso);
  const bodyMat = makeMat('#FFFFFF', { map: tex, roughness: 0.56, metalness: 0.08, clearcoat: 0.28 });
  const secMat = makeMat(e.secondary, { roughness: 0.62, metalness: 0.08 });
  const accMat = makeMat(e.accent, { roughness: 0.34, metalness: 0.22 });
  const hornMat = makeMat('#F5F0E1', { roughness: 0.32, metalness: 0.06 });
  const glassWingMat = makeMat(e.accent, {
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
  });

  // --- Dinosaurs ---
  if (f === 'trex') {
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 1.5, 10, 16), bodyMat);
    torso.rotation.x = Math.PI * 0.34;
    torso.position.set(0, 2.55, 0);
    group.add(torso);

    // Muscular counterbalance tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 2.15, -1.05);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.1, -1.1),
      new THREE.Vector3(0, 0.32, -2.4),
    ]);
    tailPivot.add(new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.36, 10, false), bodyMat));
    group.add(tailPivot);
    rig.tail = tailPivot;

    // Big sculpted skull + jaw with teeth
    const head = new THREE.Group();
    head.position.set(0, 3.85, 1.35);
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 1.48), bodyMat);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.28, 1.28), secMat);
    jaw.position.set(0, -0.44, 0.1);
    for (let i = 0; i < 4; i++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 5), hornMat);
      tooth.rotation.x = Math.PI;
      tooth.position.set(-0.32, -0.34, -0.15 + i * 0.28);
      const t2 = tooth.clone();
      t2.position.x = 0.32;
      head.add(tooth, t2);
    }
    addEyes(head, 0, 0.18, 0.45, 0.44, 0.1, '#FACC15');
    head.add(cranium, jaw);
    group.add(head);
    rig.head = head;
    rig.jaw = jaw;

    // Tiny arms
    [-1, 1].forEach((s) => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.55, 8), secMat);
      arm.position.set(s * 0.65, 2.75, 0.85);
      arm.rotation.x = 0.9;
      group.add(arm);
    });

    // Heavy bipedal legs grounded at y = 0
    [-1, 1].forEach((s) => {
      const legP = new THREE.Group();
      legP.position.set(s * 0.62, 1.9, -0.15);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.72, 8, 10), bodyMat);
      thigh.position.y = -0.5;
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 1.05, 10), bodyMat);
      shin.position.set(0, -1.35, -0.08);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.85), secMat);
      foot.position.set(0, -1.8, 0.22);
      legP.add(thigh, shin, foot);
      group.add(legP);
      rig.legs!.push(legP);
    });
    return { group, rig };
  }

  if (f === 'triceratops' || f === 'stegosaurus' || f === 'brachiosaurus') {
    const isLong = f === 'brachiosaurus';
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(isLong ? 1.05 : 0.95, isLong ? 2.4 : 2.0, 10, 16), bodyMat);
    body.rotation.x = Math.PI / 2;
    body.position.y = isLong ? 2.65 : 1.85;
    group.add(body);

    const legH = isLong ? 2.2 : 1.35;
    [
      [-0.75, 1.0],
      [0.75, 1.0],
      [-0.75, -1.0],
      [0.75, -1.0],
    ].forEach(([lx, lz]) => {
      const lp = new THREE.Group();
      lp.position.set(lx, legH, lz);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, legH, 10), bodyMat);
      col.position.y = -legH / 2;
      lp.add(col);
      group.add(lp);
      rig.legs!.push(lp);
    });

    const tailP = new THREE.Group();
    tailP.position.set(0, isLong ? 2.3 : 1.7, -1.45);
    const tailC = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.25, -1.25),
      new THREE.Vector3(0, -0.3, -2.55),
    ]);
    tailP.add(new THREE.Mesh(new THREE.TubeGeometry(tailC, 12, 0.3, 8, false), bodyMat));
    if (f === 'stegosaurus') {
      [-1, 1].forEach((s) => {
        for (let k = 0; k < 2; k++) {
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.65, 6), accMat);
          sp.position.set(s * 0.25, -0.1, -1.85 - k * 0.45);
          sp.rotation.z = -s * 0.85;
          tailP.add(sp);
        }
      });
    }
    group.add(tailP);
    rig.tail = tailP;

    const head = new THREE.Group();
    if (isLong) {
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.56, 3.8, 12), bodyMat);
      neck.position.set(0, 4.35, 1.55);
      neck.rotation.x = 0.28;
      group.add(neck);
      head.position.set(0, 6.1, 2.2);
    } else {
      head.position.set(0, 2.1, 1.75);
    }
    const skull = new THREE.Mesh(new THREE.SphereGeometry(isLong ? 0.5 : 0.65, 14, 12), bodyMat);
    skull.scale.set(0.9, 0.8, 1.35);
    addEyes(head, 0, 0.16, 0.48, 0.34, 0.09);
    head.add(skull);

    if (f === 'triceratops') {
      // Iconic neck frill + 3 horns
      const frill = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.9, 0.16, 14), secMat);
      frill.rotation.x = Math.PI * 0.42;
      frill.position.set(0, 0.45, -0.35);
      head.add(frill);
      [-0.36, 0.36].forEach((hx) => {
        const h = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.05, 8), hornMat);
        h.rotation.x = Math.PI * 0.42;
        h.position.set(hx, 0.34, 0.68);
        head.add(h);
      });
      const noseH = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.52, 8), hornMat);
      noseH.rotation.x = Math.PI * 0.3;
      noseH.position.set(0, 0.12, 0.88);
      head.add(noseH);
    }
    if (f === 'stegosaurus') {
      // Twin dorsal diamond plates
      for (let i = 0; i < 6; i++) {
        const plate = new THREE.Mesh(new THREE.OctahedronGeometry(0.45 - Math.abs(i - 2.5) * 0.05, 0), i % 2 === 0 ? secMat : accMat);
        plate.scale.set(0.28, 1.35, 0.95);
        plate.position.set(i % 2 === 0 ? -0.18 : 0.18, 2.95, 1.0 - i * 0.52);
        group.add(plate);
      }
    }
    group.add(head);
    rig.head = head;
    return { group, rig };
  }

  if (f === 'pterodactyl') {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.95, 8, 12), bodyMat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 1.9;
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.85, 6), secMat);
    crest.rotation.x = -Math.PI * 0.42;
    crest.position.set(0, 2.2, 0.3);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.25, 6), accMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 2.02, 1.25);
    addEyes(group, 0, 2.12, 0.68, 0.18, 0.07);
    group.add(body, crest, beak);
    [-1, 1].forEach((s) => {
      const wp = new THREE.Group();
      wp.position.set(s * 0.28, 2.05, 0);
      const wing = new THREE.Shape();
      wing.moveTo(0, 0);
      wing.quadraticCurveTo(s * 1.1, 0.55, s * 2.5, 0.1);
      wing.lineTo(s * 1.2, -0.55);
      wing.lineTo(0, -0.45);
      wp.add(new THREE.Mesh(new THREE.ExtrudeGeometry(wing, { depth: 0.05, bevelEnabled: false }), secMat));
      group.add(wp);
      rig.wings!.push(wp);
    });
    return { group, rig };
  }

  // --- Reptiles & Amphibians ---
  if (f === 'tortoise' || f === 'sea_turtle') {
    const isSea = f === 'sea_turtle';
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1.15, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), bodyMat);
    shell.scale.set(0.98, 0.72, 1.18);
    shell.position.y = 0.58;
    const belly = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 0.95, 0.24, 14), secMat);
    belly.scale.set(0.95, 1, 1.15);
    belly.position.y = 0.52;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), secMat);
    head.position.set(0, 0.72, 1.38);
    addEyes(head, 0, 0.08, 0.26, 0.16, 0.065);
    group.add(shell, belly, head);
    rig.head = head;
    [
      [-0.85, 0.68],
      [0.85, 0.68],
      [-0.78, -0.68],
      [0.78, -0.68],
    ].forEach(([lx, lz]) => {
      const lp = new THREE.Group();
      lp.position.set(lx, 0.45, lz);
      const limb = isSea
        ? new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.12, 0.36), secMat)
        : new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.52, 8), secMat);
      limb.position.set(isSea ? Math.sign(lx) * 0.25 : 0, isSea ? 0 : -0.2, 0);
      lp.add(limb);
      group.add(lp);
      rig.legs!.push(lp);
    });
    return { group, rig };
  }

  if (['crocodile', 'gharial', 'komodo', 'monitor_lizard', 'iguana', 'agama', 'toadhead_agama', 'gecko', 'chameleon', 'salamander', 'newt'].includes(f)) {
    const isCroc = f === 'crocodile' || f === 'gharial';
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(isCroc ? 0.46 : 0.34, isCroc ? 2.2 : 1.35, 8, 14), bodyMat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.52;
    const snoutLen = f === 'gharial' ? 1.55 : isCroc ? 1.15 : 0.52;
    const snout = new THREE.Mesh(new THREE.BoxGeometry(isCroc ? 0.46 : 0.32, 0.24, snoutLen), bodyMat);
    snout.position.set(0, 0.54, (isCroc ? 1.4 : 0.9) + snoutLen / 2);
    addEyes(group, 0, 0.78, isCroc ? 1.25 : 0.85, 0.24, 0.08, accMat.color.getStyle());
    const tailP = new THREE.Group();
    tailP.position.set(0, 0.48, isCroc ? -1.35 : -0.85);
    const tc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.22, -0.05, -0.95),
      new THREE.Vector3(-0.18, -0.08, -1.9),
    ]);
    tailP.add(new THREE.Mesh(new THREE.TubeGeometry(tc, 14, isCroc ? 0.24 : 0.16, 8, false), bodyMat));
    group.add(body, snout, tailP);
    rig.tail = tailP;

    if (f === 'iguana' || isCroc) {
      for (let i = 0; i < 6; i++) {
        const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 5), secMat);
        ridge.position.set(0, 0.92, 0.85 - i * 0.36);
        group.add(ridge);
      }
    }
    if (f === 'chameleon') {
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.48, 6), accMat);
      crest.position.set(0, 0.92, 0.78);
      group.add(crest);
    }

    [
      [-0.48, 0.7],
      [0.48, 0.7],
      [-0.48, -0.7],
      [0.48, -0.7],
    ].forEach(([lx, lz]) => {
      const lp = new THREE.Group();
      lp.position.set(lx, 0.45, lz);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.56, 8), secMat);
      leg.rotation.z = -Math.sign(lx) * 0.52;
      leg.position.set(Math.sign(lx) * 0.14, -0.18, 0);
      lp.add(leg);
      group.add(lp);
      rig.legs!.push(lp);
    });
    return { group, rig };
  }

  if (['cobra', 'boa', 'grass_snake', 'earthworm', 'centipede', 'silkworm'].includes(f)) {
    const isCobra = f === 'cobra';
    const pts = isCobra
      ? [
          new THREE.Vector3(-0.7, 0.2, -0.7),
          new THREE.Vector3(0.65, 0.22, -0.35),
          new THREE.Vector3(0.0, 0.28, 0.45),
          new THREE.Vector3(0, 1.05, 0.65),
          new THREE.Vector3(0, 1.75, 0.45),
        ]
      : [
          new THREE.Vector3(-1.35, 0.2, 0.2),
          new THREE.Vector3(-0.5, 0.22, -0.55),
          new THREE.Vector3(0.35, 0.22, 0.55),
          new THREE.Vector3(1.15, 0.25, -0.2),
          new THREE.Vector3(1.5, 0.48, 0.25),
        ];
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, f === 'earthworm' ? 0.14 : 0.22, 10, false), bodyMat);
    group.add(tube);
    const tip = pts[pts.length - 1];
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), bodyMat);
    head.position.copy(tip);
    addEyes(head, 0, 0.08, 0.22, 0.14, 0.06, '#EF4444');
    if (isCobra) {
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), secMat);
      hood.scale.set(1.25, 1.1, 0.22);
      hood.position.set(0, 1.45, 0.32);
      group.add(hood);
    }
    if (f === 'centipede') {
      for (let i = 0; i < 10; i++) {
        const lx = -1.1 + i * 0.24;
        [-1, 1].forEach((s) => {
          const l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.35, 5), accMat);
          l.rotation.x = s * 0.9;
          l.position.set(lx, 0.12, s * 0.28);
          group.add(l);
        });
      }
    }
    group.add(head);
    rig.head = head;
    return { group, rig };
  }

  if (f === 'frog' || f === 'tree_frog' || f === 'toad') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), bodyMat);
    body.scale.set(1.05, 0.72, 1.15);
    body.position.y = 0.48;
    addEyes(group, 0, 0.9, 0.46, 0.34, 0.15, '#FACC15');
    [-1, 1].forEach((s) => {
      const thigh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), secMat);
      thigh.scale.set(0.7, 0.9, 1.35);
      thigh.position.set(s * 0.56, 0.32, -0.25);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.55), secMat);
      foot.position.set(s * 0.58, 0.08, 0.1);
      group.add(thigh, foot);
    });
    group.add(body);
    return { group, rig };
  }

  if (f === 'snail') {
    const slug = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.3, 8, 12), secMat);
    slug.rotation.x = Math.PI / 2;
    slug.position.y = 0.22;
    const shell = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.26, 12, 22), bodyMat);
    shell.rotation.y = Math.PI / 2;
    shell.position.set(0, 0.68, -0.15);
    [-1, 1].forEach((s) => {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 6), secMat);
      stalk.position.set(s * 0.14, 0.45, 0.72);
      stalk.rotation.x = 0.35;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), makeMat('#111827'));
      eye.position.set(s * 0.14, 0.68, 0.8);
      group.add(stalk, eye);
    });
    group.add(slug, shell);
    return { group, rig };
  }

  if (f === 'spider' || f === 'scorpion') {
    const ceph = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), bodyMat);
    ceph.position.set(0, 0.58, 0.32);
    const abd = new THREE.Mesh(new THREE.SphereGeometry(f === 'spider' ? 0.56 : 0.4, 14, 12), bodyMat);
    abd.scale.set(1, 0.9, f === 'scorpion' ? 1.55 : 1.15);
    abd.position.set(0, 0.62, -0.45);
    addEyes(ceph, 0, 0.12, 0.32, 0.16, 0.06, '#EF4444');
    group.add(ceph, abd);
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? -1 : 1;
      const row = (i % 4) - 1.5;
      const lp = new THREE.Group();
      lp.position.set(side * 0.35, 0.58, row * 0.24);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.025, 0.95, 6), secMat);
      leg.rotation.z = -side * 0.88;
      leg.position.set(side * 0.36, -0.25, 0);
      lp.add(leg);
      group.add(lp);
      rig.legs!.push(lp);
    }
    if (f === 'scorpion') {
      const tailC = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.65, -0.95),
        new THREE.Vector3(0, 1.35, -1.25),
        new THREE.Vector3(0, 1.85, -0.65),
        new THREE.Vector3(0, 1.72, -0.25),
      ]);
      const stTail = new THREE.Mesh(new THREE.TubeGeometry(tailC, 16, 0.14, 8, false), bodyMat);
      const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.32, 6), accMat);
      stinger.position.set(0, 1.62, -0.18);
      stinger.rotation.x = Math.PI * 0.72;
      group.add(stTail, stinger);
    }
    return { group, rig };
  }

  // --- Insects (Butterfly, Dragonfly, Bee, Ladybug, Beetle, Ant, Grasshopper, Firefly...) ---
  const hasWings = ['butterfly', 'moth', 'dragonfly', 'bee', 'bumblebee', 'wasp', 'firefly', 'cicada'].includes(f);
  const isButterfly = f === 'butterfly' || f === 'moth';
  const isBeetle = ['ladybug', 'jewel_beetle', 'stag_beetle'].includes(f);

  const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), secMat);
  thorax.position.set(0, hasWings ? 1.5 : 0.45, 0.15);
  const abdomen = new THREE.Mesh(
    new THREE.CapsuleGeometry(isBeetle ? 0.56 : 0.28, f === 'dragonfly' ? 1.6 : 0.65, 10, 14),
    bodyMat
  );
  abdomen.rotation.x = Math.PI / 2;
  abdomen.position.set(0, hasWings ? 1.48 : 0.52, f === 'dragonfly' ? -1.0 : -0.42);
  if (f === 'firefly') {
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), makeMat('#FEF08A', { emissive: '#FACC15', emissiveIntensity: 1.4 }));
    glow.position.set(0, 1.45, -0.82);
    group.add(glow);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), secMat);
  head.position.set(0, hasWings ? 1.56 : 0.54, 0.56);
  addEyes(head, 0, 0.08, 0.18, 0.15, f === 'dragonfly' ? 0.1 : 0.055, '#111827');
  [-1, 1].forEach((s) => {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.48, 5), secMat);
    ant.position.set(s * 0.12, 0.28, 0.12);
    ant.rotation.set(0.45, 0, -s * 0.35);
    head.add(ant);
    if (f === 'stag_beetle') {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.65, 6), accMat);
      horn.rotation.x = Math.PI * 0.42;
      horn.position.set(s * 0.18, 0.04, 0.42);
      head.add(horn);
    }
  });
  group.add(thorax, abdomen, head);
  rig.head = head;

  if (hasWings) {
    [-1, 1].forEach((s) => {
      const wp = new THREE.Group();
      wp.position.set(s * 0.24, 1.65, 0.12);
      if (isButterfly) {
        const ws = new THREE.Shape();
        ws.moveTo(0, 0);
        ws.quadraticCurveTo(s * 0.85, 0.95, s * 1.45, 0.42);
        ws.quadraticCurveTo(s * 1.1, -0.35, s * 0.72, -0.15);
        ws.quadraticCurveTo(s * 1.0, -0.85, s * 0.2, -0.92);
        ws.lineTo(0, 0);
        wp.add(new THREE.Mesh(new THREE.ExtrudeGeometry(ws, { depth: 0.03, bevelEnabled: false }), bodyMat));
      } else {
        const w = new THREE.Mesh(
          new THREE.BoxGeometry(f === 'dragonfly' ? 1.65 : 0.95, 0.03, 0.42),
          glassWingMat
        );
        w.position.x = s * (f === 'dragonfly' ? 0.82 : 0.48);
        wp.add(w);
      }
      group.add(wp);
      rig.wings!.push(wp);
    });
  }

  // 6 articulated insect legs
  for (let i = 0; i < 6; i++) {
    const s = i < 3 ? -1 : 1;
    const row = (i % 3) - 1;
    const lp = new THREE.Group();
    lp.position.set(s * 0.24, hasWings ? 1.32 : 0.42, 0.15 + row * 0.26);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, hasWings ? 0.38 : 0.56, 5), secMat);
    l.rotation.z = -s * 0.65;
    l.position.set(s * 0.16, -0.18, 0);
    lp.add(l);
    group.add(lp);
    rig.legs!.push(lp);
  }
  return { group, rig };
}

/** Realistic 3D Sky/Nature, Mythical, and Uzbek Heritage Objects */
function buildSpecialOrObject3D(e: WorldEntity, maxAniso: number): { group: THREE.Group; rig: AnimatedRig } {
  const group = new THREE.Group();
  const rig: AnimatedRig = { spinners: [], wings: [], legs: [] };
  const f = e.form;
  const tex = getPatternTexture(e.pattern, e.primary, e.secondary, e.accent, maxAniso);
  const mat = makeMat('#FFFFFF', { map: tex, roughness: 0.42, metalness: 0.15, clearcoat: 0.35 });
  const secMat = makeMat(e.secondary, { roughness: 0.38, metalness: 0.22 });
  const accMat = makeMat(e.accent, { roughness: 0.25, metalness: 0.72 });

  if (e.category === 'mythical') {
    if (['simurgh', 'humo', 'anqa', 'phoenix', 'garuda', 'roc', 'fairy', 'glass_butterfly'].includes(f)) {
      const bird = buildBird3D(e, maxAniso);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), makeMat(e.accent, { emissive: e.accent, emissiveIntensity: 0.9 }));
      glow.position.set(0, 2.25, 0.75);
      bird.group.add(glow);
      return bird;
    }
    if (['mermaid', 'naga', 'selkie'].includes(f)) {
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.75, 8, 12), secMat);
      torso.position.y = 1.65;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), secMat);
      head.position.y = 2.42;
      addEyes(head, 0, 0.06, 0.24, 0.12, 0.055);
      const tailC = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.1, 0),
        new THREE.Vector3(0, 0.45, -0.45),
        new THREE.Vector3(0, 0.32, -1.25),
      ]);
      const tail = new THREE.Mesh(new THREE.TubeGeometry(tailC, 16, 0.28, 10, false), mat);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.52), accMat);
      fin.position.set(0, 0.32, -1.45);
      group.add(torso, head, tail, fin);
      return { group, rig };
    }
    if (['golem', 'ent', 'giant', 'yeti', 'troll', 'cyclops', 'minotaur', 'gnome', 'elf', 'satyr'].includes(f)) {
      const h = f === 'gnome' ? 0.65 : 1.0;
      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.35 * h, 1.55 * h, 0.92 * h), mat);
      torso.position.y = 1.75 * h;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.48 * h, 14, 12), mat);
      head.position.y = 2.85 * h;
      if (f === 'cyclops') {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.18 * h, 12, 10), makeMat('#FFFFFF'));
        eye.position.set(0, 0.06, 0.42 * h);
        head.add(eye);
      } else {
        addEyes(head, 0, 0.08, 0.4 * h, 0.18 * h, 0.08 * h, e.accent);
      }
      group.add(torso, head);
      [-1, 1].forEach((s) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * h, 0.2 * h, 1.05 * h, 8), secMat);
        leg.position.set(s * 0.38 * h, 0.52 * h, 0);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * h, 0.16 * h, 1.25 * h, 8), secMat);
        arm.position.set(s * 0.92 * h, 1.65 * h, 0);
        group.add(leg, arm);
      });
      return { group, rig };
    }
    // Dragon, Unicorn, Pegasus, Tulpor, Griffin, Qilin, Sphinx...
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.65, 1.6, 10, 16), mat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 1.55;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.25, 10), mat);
    neck.position.set(0, 2.25, 0.85);
    neck.rotation.x = 0.42;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), mat);
    head.position.set(0, 2.8, 1.25);
    addEyes(head, 0, 0.12, 0.38, 0.2, 0.085, e.accent);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.95, 10), accMat);
    horn.position.set(0, 3.35, 1.42);
    horn.rotation.x = 0.42;
    group.add(body, neck, head, horn);

    [
      [-0.48, 0.6],
      [0.48, 0.6],
      [-0.48, -0.6],
      [0.48, -0.6],
    ].forEach(([lx, lz]) => {
      const lp = new THREE.Group();
      lp.position.set(lx, 1.15, lz);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 1.15, 8), secMat);
      leg.position.y = -0.57;
      lp.add(leg);
      group.add(lp);
      rig.legs!.push(lp);
    });

    [-1, 1].forEach((s) => {
      const wp = new THREE.Group();
      wp.position.set(s * 0.52, 2.0, 0.1);
      const ws = new THREE.Shape();
      ws.moveTo(0, 0);
      ws.quadraticCurveTo(s * 1.1, 0.85, s * 2.35, 0.3);
      ws.lineTo(s * 1.2, -0.55);
      ws.lineTo(0, -0.35);
      wp.add(new THREE.Mesh(new THREE.ExtrudeGeometry(ws, { depth: 0.06, bevelEnabled: false }), secMat));
      group.add(wp);
      rig.wings!.push(wp);
    });
    return { group, rig };
  }

  if (e.category === 'sky_nature') {
    if (f === 'mountain' || f === 'snow_peak' || f === 'volcano') {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(4.2, 6.2, 7), makeMat(e.primary, { roughness: 0.92 }));
      cone.position.y = 3.1;
      group.add(cone);
      if (f === 'snow_peak') {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.75, 2.5, 7), makeMat('#F8FAFC', { roughness: 0.85 }));
        cap.position.y = 5.0;
        group.add(cap);
      } else if (f === 'volcano') {
        const lava = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 10), makeMat('#F97316', { emissive: '#EF4444', emissiveIntensity: 0.9 }));
        lava.position.y = 6.1;
        group.add(lava);
      }
      return { group, rig };
    }
    if (f === 'ringed_planet') {
      const planet = new THREE.Mesh(new THREE.SphereGeometry(1.3, 22, 18), mat);
      planet.position.y = 2.0;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.22, 8, 36), secMat);
      ring.rotation.x = Math.PI * 0.42;
      ring.position.y = 2.0;
      group.add(planet, ring);
      rig.spinners!.push(planet);
      return { group, rig };
    }
    if (f === 'rainbow') {
      const cols = ['#EF4444', '#F97316', '#FACC15', '#22C55E', '#3B82F6', '#8B5CF6'];
      cols.forEach((c, i) => {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(4.8 - i * 0.35, 0.18, 8, 32, Math.PI), makeMat(c, { emissive: c, emissiveIntensity: 0.25 }));
        arch.position.y = 0.2;
        group.add(arch);
      });
      return { group, rig };
    }
    if (f === 'cloud' || f === 'rain_cloud') {
      const cm = makeMat(e.primary, { roughness: 0.95 });
      for (let i = 0; i < 5; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.95 + (i % 2) * 0.35, 14, 12), cm);
        p.position.set((i - 2) * 0.85, 2.2 + (i % 2) * 0.35, Math.sin(i) * 0.3);
        group.add(p);
      }
      return { group, rig };
    }
    if (f === 'star' || f === 'snowflake' || f === 'crystal_gem') {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), mat);
      star.scale.set(1, 1.35, 0.65);
      star.position.y = 1.65;
      group.add(star);
      rig.spinners!.push(star);
      return { group, rig };
    }
    const orb = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, f === 'sun' || f === 'full_moon' ? 2 : 0), mat);
    orb.position.y = 1.65;
    group.add(orb);
    rig.spinners!.push(orb);
    return { group, rig };
  }

  // --- Rich Uzbek Heritage & Classic Objects (451–500) ---
  if (f === 'teapot') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.85, 20, 16), mat);
    body.position.y = 0.9;
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.9, 10), secMat);
    spout.position.set(0.85, 1.15, 0);
    spout.rotation.z = -0.75;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 8, 18), secMat);
    handle.position.set(-0.8, 0.95, 0);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), accMat);
    lid.position.y = 1.8;
    group.add(body, spout, handle, lid);
    return { group, rig };
  }

  if (f === 'piyola' || f === 'kazan') {
    const bowl = new THREE.Mesh(
      new THREE.SphereGeometry(f === 'kazan' ? 1.1 : 0.72, 20, 12, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58),
      makeMat(e.primary, { side: THREE.DoubleSide, roughness: f === 'kazan' ? 0.65 : 0.25, clearcoat: f === 'piyola' ? 0.8 : 0 })
    );
    bowl.position.y = f === 'kazan' ? 1.15 : 0.76;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(f === 'kazan' ? 1.05 : 0.68, 0.07, 8, 24), accMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = f === 'kazan' ? 1.42 : 0.94;
    group.add(bowl, rim);
    return { group, rig };
  }

  if (f === 'lagan' || f === 'non_bread' || f === 'doira') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.02, f === 'non_bread' ? 0.28 : 0.16, 28), mat);
    disc.position.y = f === 'doira' ? 1.15 : 0.2;
    if (f === 'doira') disc.rotation.x = Math.PI / 2;
    const trim = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.08, 8, 28), secMat);
    trim.position.copy(disc.position);
    trim.rotation.x = f === 'doira' ? 0 : Math.PI / 2;
    group.add(disc, trim);
    return { group, rig };
  }

  if (f === 'doppi') {
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.72, 4), mat);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 0.38;
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 6, 4), secMat);
    trim.rotation.x = Math.PI / 2;
    trim.rotation.z = Math.PI / 4;
    trim.position.y = 0.08;
    group.add(cap, trim);
    return { group, rig };
  }

  if (f === 'crown') {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.85, 0.42, 16), accMat);
    band.position.y = 0.32;
    group.add(band);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.62, 6), accMat);
      spike.position.set(Math.sin(a) * 0.86, 0.82, Math.cos(a) * 0.86);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), i % 2 === 0 ? makeMat('#DC2626') : makeMat('#38BDF8'));
      gem.position.set(Math.sin(a) * 0.92, 0.36, Math.cos(a) * 0.92);
      group.add(spike, gem);
    }
    return { group, rig };
  }

  if (['dutor', 'tanbur', 'rubob', 'guitar', 'violin'].includes(f)) {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), mat);
    body.scale.set(0.82, 1.15, 0.42);
    body.position.y = 0.72;
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.85, 0.12), secMat);
    neck.position.set(0, 2.0, 0);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), makeMat('#1C1917'));
    hole.rotation.x = Math.PI / 2;
    hole.position.set(0, 0.82, 0.25);
    group.add(body, neck, hole);
    return { group, rig };
  }

  if (['chest', 'gift_box', 'book', 'suzani', 'carpet', 'map'].includes(f)) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(f === 'book' ? 1.15 : 1.75, f === 'suzani' || f === 'carpet' || f === 'map' ? 0.14 : 1.15, 1.25),
      mat
    );
    box.position.y = f === 'suzani' || f === 'carpet' || f === 'map' ? 0.12 : 0.62;
    if (f === 'chest' || f === 'gift_box') {
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.22, 1.32), accMat);
      ribbon.position.y = 0.64;
      group.add(ribbon);
    }
    group.add(box);
    return { group, rig };
  }

  if (f === 'lantern' || f === 'candle') {
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.34, f === 'candle' ? 1.35 : 0.88, 14),
      makeMat('#FEF08A', { emissive: '#F59E0B', emissiveIntensity: 0.95 })
    );
    glow.position.y = f === 'candle' ? 0.68 : 1.1;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.45, 8), secMat);
    cap.position.y = f === 'candle' ? 1.55 : 1.75;
    group.add(glow, cap);
    return { group, rig };
  }

  if (f === 'umbrella') {
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(1.35, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
      makeMat(e.primary, { side: THREE.DoubleSide, roughness: 0.55 })
    );
    canopy.position.y = 1.65;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.85, 8), secMat);
    shaft.position.y = 0.92;
    group.add(canopy, shaft);
    return { group, rig };
  }

  if (f === 'sword' || f === 'magic_wand' || f === 'pencil' || f === 'brush') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.3, 10), mat);
    shaft.position.y = 1.25;
    const tip = new THREE.Mesh(
      f === 'magic_wand' ? new THREE.OctahedronGeometry(0.36, 0) : new THREE.ConeGeometry(0.14, 0.55, 8),
      accMat
    );
    tip.position.y = 2.55;
    group.add(shaft, tip);
    if (f === 'sword') {
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.16), accMat);
      guard.position.y = 0.72;
      group.add(guard);
    }
    return { group, rig };
  }

  if (f === 'shield' || f === 'clock' || f === 'compass') {
    const face = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.22, 24), mat);
    face.rotation.x = Math.PI / 2;
    face.position.y = 1.15;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.1, 8, 24), accMat);
    rim.position.y = 1.15;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 0.12), secMat);
    hand.position.set(0, 1.4, 0.16);
    group.add(face, rim, hand);
    rig.spinners!.push(hand);
    return { group, rig };
  }

  if (f === 'balloon' || f === 'ball') {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(f === 'ball' ? 0.78 : 0.92, 20, 16), mat);
    orb.position.y = f === 'ball' ? 0.78 : 2.1;
    group.add(orb);
    if (f === 'balloon') {
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.2, 5), makeMat('#CBD5E1'));
      str.position.y = 0.6;
      group.add(str);
    }
    return { group, rig };
  }

  if (f === 'kite') {
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(1.05, 0), mat);
    diamond.scale.set(0.85, 1.25, 0.14);
    diamond.position.y = 2.05;
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.02, 1.5, 6), accMat);
    tail.position.y = 0.65;
    group.add(diamond, tail);
    return { group, rig };
  }

  if (f === 'key' || f === 'ring_jewel') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.12, 10, 20), accMat);
    ring.position.y = f === 'key' ? 1.55 : 0.95;
    group.add(ring);
    if (f === 'key') {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.15, 8), accMat);
      stem.position.y = 0.62;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 0.12), accMat);
      tooth.position.set(0.22, 0.28, 0);
      group.add(stem, tooth);
    } else {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), makeMat(e.secondary, { roughness: 0.1, metalness: 0.4 }));
      gem.position.y = 1.62;
      group.add(gem);
    }
    return { group, rig };
  }

  if (f === 'robot') {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.35, 0.85), mat);
    torso.position.y = 1.45;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.78, 0.78), secMat);
    head.position.y = 2.6;
    addEyes(head, 0, 0.06, 0.41, 0.22, 0.1, '#22D3EE');
    group.add(torso, head);
    [-1, 1].forEach((s) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.85, 8), accMat);
      leg.position.set(s * 0.32, 0.42, 0);
      group.add(leg);
    });
    return { group, rig };
  }

  // Fallback sculpted pedestal object
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, 0.32, 16), secMat);
  base.position.y = 0.16;
  const hero = new THREE.Mesh(new THREE.DodecahedronGeometry(0.88, 1), mat);
  hero.position.y = 1.15;
  group.add(base, hero);
  rig.spinners!.push(hero);
  return { group, rig };
}

export function buildEntity3D(
  e: WorldEntity,
  maxAniso: number,
  isSoftwareGl: boolean
): THREE.Group {
  let built: { group: THREE.Group; rig: AnimatedRig };
  switch (e.category) {
    case 'mystery':
      built = buildMystery3D(e, maxAniso);
      break;
    case 'mammals':
      built = buildMammal3D(e, maxAniso);
      break;
    case 'birds':
      built = buildBird3D(e, maxAniso);
      break;
    case 'aquatic':
      built = buildAquatic3D(e, maxAniso);
      break;
    case 'plants':
      built = buildPlant3D(e, maxAniso);
      break;
    case 'buildings':
      built = buildBuilding3D(e, maxAniso);
      break;
    case 'transport':
      built = buildTransport3D(e, maxAniso);
      break;
    case 'insects_reptiles':
      built =
        fIsMammalPrehistoric(e.form)
          ? buildMammal3D(e, maxAniso)
          : buildInsectOrReptile3D(e, maxAniso);
      break;
    default:
      built = buildSpecialOrObject3D(e, maxAniso);
      break;
  }

  const root = built.group;
  // Apply custom 3D face details (eyes, mouth, blush) when edited by the user
  if (e.face) {
    const faceGroup = new THREE.Group();
    const headPos = new THREE.Vector3(0, 1.95, 1.05);
    if (built.rig.head) {
      built.rig.head.add(faceGroup);
      faceGroup.position.set(0, 0.04, 0.42);
    } else {
      faceGroup.position.copy(headPos);
      root.add(faceGroup);
    }
    const cnt = Math.max(1, Math.min(5, e.face.eyeCount));
    for (let i = 0; i < cnt; i++) {
      const ox = cnt === 1 ? 0 : (i - (cnt - 1) / 2) * 0.24;
      const eyeMesh = new THREE.Mesh(
        new THREE.SphereGeometry(e.face.eyeStyle === 'star' ? 0.12 : 0.1, 10, 8),
        makeMat('#FFFFFF', { roughness: 0.12 })
      );
      eyeMesh.position.set(ox, 0.14, 0.06);
      const pupil = new THREE.Mesh(
        new THREE.SphereGeometry(0.058, 8, 8),
        makeMat(e.face.eyeStyle === 'star' ? '#FACC15' : e.face.eyeColor, { roughness: 0.15 })
      );
      pupil.position.set(0, 0, 0.075);
      eyeMesh.add(pupil);
      if (e.face.eyeStyle === 'glasses') {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 6, 16), makeMat('#0F172A'));
        rim.position.set(0, 0, 0.06);
        eyeMesh.add(rim);
      }
      faceGroup.add(eyeMesh);
    }
    const mouth = new THREE.Mesh(
      e.face.mouthStyle === 'ooh'
        ? new THREE.SphereGeometry(0.08, 8, 8)
        : new THREE.BoxGeometry(e.face.mouthStyle === 'teeth' ? 0.34 : 0.26, e.face.mouthStyle === 'open' ? 0.12 : 0.06, 0.08),
      makeMat(e.face.mouthColor, { roughness: 0.35 })
    );
    mouth.position.set(0, -0.14, 0.08);
    faceGroup.add(mouth);
    if (e.face.blush) {
      [-0.3, 0.3].forEach((bx) => {
        const bl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), makeMat('#F472B6', { roughness: 0.7 }));
        bl.scale.set(1.2, 0.7, 0.3);
        bl.position.set(bx, -0.02, 0.05);
        faceGroup.add(bl);
      });
    }
  }

  // Render any saved 3D surface paint brushstrokes
  if (e.surfaceMarks && e.surfaceMarks.length > 0) {
    e.surfaceMarks.forEach((mark) => {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(0.08, mark.size * 0.085), 8, 6),
        makeMat(mark.color, { roughness: 0.45 })
      );
      dot.position.set(
        Math.sin(mark.theta) * 0.92,
        0.65 + mark.ny * 1.9,
        Math.cos(mark.theta) * 0.92
      );
      root.add(dot);
    });
  }

  root.userData.entityUid = e.uid;
  root.userData.rig = built.rig;
  root.userData.entity = e;
  setCastShadow(root, !isSoftwareGl);
  return root;
}

function fIsMammalPrehistoric(form: string): boolean {
  return form === 'mammoth' || form === 'sabertooth';
}
