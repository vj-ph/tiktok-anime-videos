import * as THREE from 'three';
import {OutlineEffect} from 'three/addons/effects/OutlineEffect.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {blinkAt, mouthAt, gestureAt, barrierProgressAt} from './scene_logic.mjs';

function makeToonGradient() {
  const data = new Uint8Array([
    88, 88, 88, 255,
    172, 172, 172, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvasTexture(width, height, drawFn) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;

  const effect = new OutlineEffect(renderer, {
    defaultThickness: 0.0044,
    defaultColor: [0.06, 0.06, 0.08],
    defaultAlpha: 1.0,
  });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 9 / 16, 0.1, 60);
  const gradientMap = makeToonGradient();

  const hemiLight = new THREE.HemisphereLight(0xfff5e4, 0x2a3550, 1.55);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff0d4, 2.1);
  keyLight.position.set(3.5, 6.5, 5.5);
  scene.add(keyLight);

  const matCache = new Map();
  function toonMat(hex, outline = true, thickness = 0.0044) {
    const k = `toon_${hex}_${outline ? thickness : 'none'}`;
    if (!matCache.has(k)) {
      const mat = new THREE.MeshToonMaterial({color: hex, gradientMap});
      mat.userData.outlineParameters = outline
        ? {thickness, color: [0.06, 0.06, 0.08], alpha: 1.0, visible: true}
        : {visible: false};
      matCache.set(k, mat);
    }
    return matCache.get(k);
  }

  function basicMat(hex, outline = false, thickness = 0.0044) {
    const k = `basic_${hex}_${outline ? thickness : 'none'}`;
    if (!matCache.has(k)) {
      const mat = new THREE.MeshBasicMaterial({color: hex});
      mat.userData.outlineParameters = outline
        ? {thickness, color: [0.06, 0.06, 0.08], alpha: 1.0, visible: true}
        : {visible: false};
      matCache.set(k, mat);
    }
    return matCache.get(k);
  }

  function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, outline = true, thickness = 0.0044) {
    if (!mat.userData.outlineParameters) {
      mat.userData.outlineParameters = outline
        ? {thickness, color: [0.06, 0.06, 0.08], alpha: 1.0, visible: true}
        : {visible: false};
    }
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  function box(parent, color, x, y, z, w, h, d, outline = true) {
    return addMesh(parent, new THREE.BoxGeometry(w, h, d), toonMat(color, outline), x, y, z, outline);
  }

  function cyl(parent, color, x, y, z, rt, rb, h, seg = 18, outline = true) {
    return addMesh(parent, new THREE.CylinderGeometry(rt, rb, h, seg), toonMat(color, outline), x, y, z, outline);
  }

  function sphere(parent, color, x, y, z, sx, sy, sz, outline = true) {
    const m = addMesh(parent, new THREE.SphereGeometry(1, 22, 16), toonMat(color, outline), x, y, z, outline);
    m.scale.set(sx, sy, sz);
    return m;
  }

  function rbox(parent, color, x, y, z, w, h, d, radius = 0.045, outline = true) {
    return addMesh(parent, new RoundedBoxGeometry(w, h, d, 4, radius), toonMat(color, outline), x, y, z, outline);
  }

  function capsule(parent, color, x, y, z, r, len, outline = true) {
    return addMesh(parent, new THREE.CapsuleGeometry(r, len, 8, 16), toonMat(color, outline), x, y, z, outline);
  }

  // Refined cel-shaded humanoid character builder (articulated shoulders, elbows, hands/fingers, hips, knees & boots)
  function createPuppet({
    id,
    skin = 0xe6b48e,
    hair = 0x3f2d22,
    coat = 0x8b2f39,
    shirt = 0xf4ead5,
    pants = 0x2b3340,
    seated = false,
    longHair = false,
    capColor = null,
    mustache = false,
    scarfColor = null,
    holdsAusweis = false,
    offset = 0,
  }) {
    const root = new THREE.Group();
    const hipsY = seated ? 0.56 : 0.88;

    // Articulated 2-segment legs (hip -> thigh -> knee -> shin -> ankle/boot)
    const legs = [-1, 1].map(side => {
      const legGroup = new THREE.Group();
      legGroup.position.set(side * 0.145, hipsY, 0);
      root.add(legGroup);

      if (seated) {
        const thigh = capsule(legGroup, pants, 0, -0.02, 0.17, 0.088, 0.26);
        thigh.rotation.x = Math.PI / 2 - 0.05;
        const knee = new THREE.Group();
        knee.position.set(0, -0.04, 0.34);
        legGroup.add(knee);
        sphere(knee, pants, 0, 0.0, 0.0, 0.084, 0.084, 0.084);
        const shin = capsule(knee, pants, 0, -0.22, 0, 0.076, 0.30);
        const boot = rbox(knee, 0x221e1f, 0, -0.45, 0.06, 0.145, 0.105, 0.25, 0.038);
        rbox(knee, 0x121011, 0, -0.495, 0.06, 0.15, 0.025, 0.255, 0.008, false);
        void shin;
        return {legGroup, knee, seated: true, boot};
      }

      // Standing articulated thigh + knee + shin + laced boot
      const thigh = capsule(legGroup, pants, 0, -0.20, 0, 0.092, 0.26);
      const knee = new THREE.Group();
      knee.position.set(0, -0.41, 0);
      legGroup.add(knee);
      const shin = capsule(knee, pants, 0, -0.20, 0, 0.078, 0.27);
      const boot = rbox(knee, 0x221e1f, 0, -0.42, 0.055, 0.145, 0.11, 0.26, 0.04);
      rbox(knee, 0x121011, 0, -0.468, 0.055, 0.152, 0.026, 0.266, 0.008, false);
      void thigh;
      void shin;
      return {legGroup, knee, seated: false, boot};
    });

    // Pelvis + Upper body group
    const body = new THREE.Group();
    body.position.set(0, hipsY, 0);
    root.add(body);

    // Pelvis / coat hem + single smooth rounded torso (wider at chest, zero mid-torso seam)
    rbox(body, pants, 0, -0.02, 0, 0.43, 0.17, 0.27, 0.065);
    const torsoMesh = rbox(body, coat, 0, 0.36, 0, 0.53, 0.66, 0.32, 0.13);
    torsoMesh.scale.set(1.0, 1.0, 0.96);
    // Inner shirt V-neck / sweater collar
    cyl(body, shirt, 0, 0.68, 0.02, 0.132, 0.148, 0.09, 16, false);
    // Subtle front coat seam & buttons (offset cleanly outside chest surface z=0.165 so zero z-fighting)
    box(body, 0x1b1f28, 0, 0.35, 0.162, 0.020, 0.54, 0.012, false);
    for (const by of [0.22, 0.36, 0.50]) {
      sphere(body, capColor ? 0xd4af37 : 0x232730, 0.04, by, 0.166, 0.015, 0.015, 0.01, false);
    }

    if (scarfColor) {
      const scarf = addMesh(
        body,
        new THREE.TorusGeometry(0.165, 0.052, 10, 22),
        toonMat(scarfColor),
        0, 0.69, 0.02, true, 0.0038
      );
      scarf.rotation.x = Math.PI / 2 + 0.08;
      // Scarf tail hanging on front chest
      rbox(body, scarfColor, 0.09, 0.54, 0.175, 0.085, 0.24, 0.035, 0.015);
    }
    if (capColor) {
      // Uniform belt & brass buckle + shoulder epaulets
      rbox(body, 0x1c1e22, 0, 0.12, 0.0, 0.51, 0.075, 0.33, 0.02);
      box(body, 0xd4af37, 0, 0.12, 0.172, 0.085, 0.078, 0.025, false);
      for (const s of [-1, 1]) {
        rbox(body, 0x3b4940, s * 0.22, 0.685, 0, 0.13, 0.03, 0.11, 0.01, false);
      }
    }

    // Neck & Head
    capsule(body, skin, 0, 0.76, 0.01, 0.082, 0.11);
    const head = new THREE.Group();
    head.position.set(0, 1.05, 0.02);
    body.add(head);

    if (longHair) {
      // Layered bob/shoulder hair framing back and sides cleanly (never crossing under the chin!)
      sphere(head, hair, 0, -0.02, -0.13, 0.275, 0.31, 0.19);
      for (const s of [-1, 1]) {
        capsule(head, hair, s * 0.238, -0.06, -0.02, 0.056, 0.18);
      }
    }
    // Smooth oval head with subtle jaw taper
    sphere(head, skin, 0, 0.01, 0, 0.248, 0.288, 0.238);

    // Hair / Officer Cap
    if (capColor) {
      sphere(head, hair, 0, 0.06, -0.04, 0.254, 0.23, 0.24);
      cyl(head, capColor, 0, 0.24, -0.01, 0.285, 0.245, 0.14, 22);
      cyl(head, 0x2b332e, 0, 0.18, -0.01, 0.248, 0.248, 0.045, 22, false);
      const visor = cyl(head, 0x181a1e, 0, 0.165, 0.16, 0.215, 0.215, 0.028, 18);
      visor.scale.set(1.04, 1, 0.66);
      sphere(head, 0xd4af37, 0, 0.235, 0.255, 0.032, 0.032, 0.015, false);
    } else {
      sphere(head, hair, 0, 0.155, -0.025, 0.265, 0.185, 0.252);
      // Soft side-swept bangs
      const bangL = sphere(head, hair, -0.095, 0.175, 0.135, 0.155, 0.078, 0.115, false);
      bangL.rotation.z = 0.18;
      const bangR = sphere(head, hair, 0.105, 0.175, 0.125, 0.135, 0.072, 0.108, false);
      bangR.rotation.z = -0.16;
    }

    // Ears & subtle nose (no 3D cheek spheres on the face!)
    for (const side of [-1, 1]) {
      sphere(head, skin, side * 0.246, -0.015, 0, 0.044, 0.066, 0.038);
    }
    sphere(head, 0xd9a17c, 0, -0.022, 0.238, 0.024, 0.032, 0.024, false);

    // Expressive Eyes (sclera + dark iris + white catchlight) + Eyebrows
    const eyes = [];
    const brows = [];
    for (const side of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.092, 0.036, 0.216);
      head.add(eyeGroup);
      addMesh(eyeGroup, new THREE.SphereGeometry(1, 14, 12), basicMat(0xfaf6f0), 0, 0, -0.004, false).scale.set(0.044, 0.048, 0.016);
      addMesh(eyeGroup, new THREE.SphereGeometry(1, 14, 12), basicMat(0x1b1918), 0, 0, 0.005, false).scale.set(0.029, 0.037, 0.016);
      addMesh(eyeGroup, new THREE.SphereGeometry(1, 10, 10), basicMat(0xffffff), side * 0.009, 0.012, 0.018, false).scale.set(0.010, 0.010, 0.008);
      eyes.push(eyeGroup);

      const brow = addMesh(
        head,
        new RoundedBoxGeometry(0.082, 0.020, 0.020, 2, 0.006),
        basicMat(hair),
        side * 0.094, 0.108, 0.224,
        false
      );
      brows.push({mesh: brow, side});
    }

    if (mustache) {
      const m1 = sphere(head, hair, -0.040, -0.082, 0.232, 0.054, 0.020, 0.018, false);
      m1.rotation.z = 0.22;
      const m2 = sphere(head, hair, 0.040, -0.082, 0.232, 0.054, 0.020, 0.018, false);
      m2.rotation.z = -0.22;
    }

    const mouth = addMesh(
      head,
      new THREE.SphereGeometry(1, 14, 12),
      basicMat(0x522522),
      0, mustache ? -0.132 : -0.122, 0.222,
      false
    );
    mouth.scale.set(0.046, 0.013, 0.016);

    // DDR Ausweis prop texture
    const ausweisTex = holdsAusweis
      ? makeCanvasTexture(128, 180, (ctx, w, h) => {
          ctx.fillStyle = '#1e4d7b';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#0b1929';
          ctx.lineWidth = 8;
          ctx.strokeRect(4, 4, w - 8, h - 8);
          ctx.fillStyle = '#f3d27a';
          ctx.beginPath();
          ctx.arc(w / 2, 68, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 18px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('DDR', w / 2, 34);
          ctx.font = 'bold 14px sans-serif';
          ctx.fillText('AUSWEIS', w / 2, 128);
        })
      : null;

    // Articulated 2-segment Arms (Shoulder -> Upper Arm -> Elbow -> Forearm + Sleeve Cuff -> Sculpted Hand with Palm + Thumb + Fingers)
    const arms = [-1, 1].map(side => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.305, 0.60, 0.0);
      body.add(shoulder);

      // Rounded shoulder cap + upper arm
      sphere(shoulder, coat, 0, 0.0, 0, 0.082, 0.082, 0.082);
      capsule(shoulder, coat, 0, -0.13, 0, 0.068, 0.18);

      // Elbow joint
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.25, 0);
      shoulder.add(elbow);

      capsule(elbow, coat, 0, -0.11, 0, 0.060, 0.16);
      // Neat coat cuff
      cyl(elbow, 0x1e242e, 0, -0.20, 0, 0.063, 0.060, 0.032, 14, false);

      // Sculpted Hand (wrist + palm + thumb + curled finger silhouette)
      const hand = new THREE.Group();
      hand.position.set(0, -0.255, 0.01);
      elbow.add(hand);
      rbox(hand, skin, 0, -0.025, 0.005, 0.072, 0.082, 0.042, 0.018); // palm
      const thumb = capsule(hand, skin, -side * 0.042, -0.012, 0.022, 0.016, 0.032, false);
      thumb.rotation.z = side * 0.55;
      thumb.rotation.x = -0.35;
      rbox(hand, skin, 0, -0.072, 0.008, 0.066, 0.046, 0.036, 0.014); // fingers

      let prop = null;
      if (holdsAusweis && side === 1) {
        prop = addMesh(
          hand,
          new BoxGeometryProps(),
          new THREE.MeshBasicMaterial({map: ausweisTex}),
          0.01, -0.06, 0.055,
          true,
          0.0035
        );
        prop.rotation.x = 0.35;
      }
      return {shoulder, elbow, hand, side, prop};
    });

    return {id, root, body, head, eyes, brows, mouth, arms, legs, offset, baseHipsY: hipsY};
  }

  function BoxGeometryProps() {
    return new THREE.BoxGeometry(0.16, 0.22, 0.02);
  }

  // =========================================================================
  // SET 1: 1989 East Berlin Living Room (living_wide, living_closeup)
  // =========================================================================
  const livingSet = new THREE.Group();
  scene.add(livingSet);

  // Floor, warm ochre walls, wood wainscoting
  box(livingSet, 0x7b563d, 0, -0.08, 0, 10, 0.16, 9, false);
  box(livingSet, 0x9e3b33, -0.3, 0.01, 0.3, 4.2, 0.03, 3.0); // patterned warm rug
  box(livingSet, 0xd8be94, 0, 2.4, -2.2, 10, 5.0, 0.2, false);
  box(livingSet, 0x6e4c36, 0, 0.55, -2.08, 10, 1.1, 0.06);
  box(livingSet, 0xcab086, -3.6, 2.4, 0.5, 0.2, 5.0, 6.5, false);

  // Framed wall picture & bookshelf
  box(livingSet, 0x4b3324, -0.55, 2.45, -2.04, 1.35, 0.92, 0.06);
  const wallArtTex = makeCanvasTexture(256, 172, (ctx, w, h) => {
    ctx.fillStyle = '#f5ebd6';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d97742';
    ctx.beginPath();
    ctx.arc(82, 72, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d6b66';
    ctx.fillRect(30, 108, 196, 36);
    ctx.fillStyle = '#2b3442';
    ctx.fillRect(148, 48, 22, 96); // Fernsehturm silhouette
    ctx.beginPath();
    ctx.arc(159, 76, 18, 0, Math.PI * 2);
    ctx.fill();
  });
  addMesh(livingSet, new THREE.PlaneGeometry(1.20, 0.78), new THREE.MeshBasicMaterial({map: wallArtTex}), -0.55, 2.45, -2.00, false);

  // Warm floor lamp on left
  cyl(livingSet, 0x3e2b1f, -2.15, 0.85, -1.25, 0.04, 0.05, 1.7, 12);
  cyl(livingSet, 0x3e2b1f, -2.15, 0.04, -1.25, 0.24, 0.26, 0.08, 16);
  cyl(livingSet, 0xf6d48f, -2.15, 1.78, -1.25, 0.22, 0.34, 0.42, 18);

  // Sofa
  box(livingSet, 0x4b6455, -0.45, 0.36, -0.75, 2.25, 0.42, 0.88);
  box(livingSet, 0x42594b, -0.45, 0.88, -1.12, 2.25, 0.78, 0.22);
  box(livingSet, 0x42594b, -1.52, 0.62, -0.75, 0.20, 0.52, 0.88);
  box(livingSet, 0x42594b, 0.62, 0.62, -0.75, 0.20, 0.52, 0.88);

  // Coffee table + teacups (nod to @duwarstdabei.pov)
  box(livingSet, 0x8c5e3c, -0.25, 0.52, 0.48, 1.55, 0.09, 0.72);
  for (const lx of [-0.90, 0.40]) {
    for (const lz of [0.22, 0.74]) {
      box(livingSet, 0x593a24, lx, 0.25, lz, 0.07, 0.50, 0.07);
    }
  }
  for (const cx of [-0.55, 0.02]) {
    cyl(livingSet, 0xf7f1e3, cx, 0.58, 0.46, 0.11, 0.09, 0.025, 16);
    cyl(livingSet, 0xfdfaf2, cx, 0.65, 0.46, 0.068, 0.058, 0.12, 16);
  }

  // Vintage CRT TV on cabinet (right foreground/midground)
  const tvGroup = new THREE.Group();
  tvGroup.position.set(1.18, 0, 0.65);
  tvGroup.rotation.y = -0.72;
  livingSet.add(tvGroup);
  box(tvGroup, 0x6b442a, 0, 0.42, 0, 0.92, 0.84, 0.56);
  box(tvGroup, 0x4a2f1d, 0, 1.14, 0, 0.86, 0.62, 0.52);
  const tvTex = makeCanvasTexture(320, 220, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(w / 2, 82, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.fillRect(w / 2 - 48, 112, 96, 56);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(14, 164, w - 28, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('REISEFREIHEIT AB SOFORT', w / 2, 190);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('LIVE · 18:57 UHR', w / 2, 26);
  });
  const tvScreen = addMesh(
    tvGroup,
    new THREE.PlaneGeometry(0.68, 0.46),
    new THREE.MeshBasicMaterial({map: tvTex}),
    -0.05, 1.15, 0.265,
    false
  );
  // Antennas
  const ant1 = cyl(tvGroup, 0x94a3b8, -0.1, 1.62, 0, 0.01, 0.012, 0.42, 8, false);
  ant1.rotation.z = 0.35;
  const ant2 = cyl(tvGroup, 0x94a3b8, 0.1, 1.62, 0, 0.01, 0.012, 0.42, 8, false);
  ant2.rotation.z = -0.35;

  const tvGlow = new THREE.PointLight(0x60a5fa, 1.4, 4.5);
  tvGlow.position.set(0.85, 1.25, 0.45);
  livingSet.add(tvGlow);

  const hannaLiving = createPuppet({
    id: 'hanna',
    skin: 0xeab896,
    hair: 0x4a2c20,
    coat: 0x9b2c3b,
    shirt: 0xf7eedc,
    pants: 0x2a3342,
    seated: true,
    longHair: true,
    offset: 0.4,
  });
  hannaLiving.root.position.set(-0.88, 0.14, -0.68);
  hannaLiving.root.rotation.y = 0.24;
  livingSet.add(hannaLiving.root);

  const lukasLiving = createPuppet({
    id: 'lukas',
    skin: 0xe2ae89,
    hair: 0x2f241d,
    coat: 0xc28538,
    shirt: 0x273244,
    pants: 0x242c38,
    seated: true,
    longHair: false,
    offset: 1.7,
  });
  lukasLiving.root.position.set(-0.02, 0.14, -0.68);
  lukasLiving.root.rotation.y = 0.10;
  livingSet.add(lukasLiving.root);

  // =========================================================================
  // SET 2: Grenzübergang Bornholmer Straße, Nov 9, 1989 (border_*, vocab_card)
  // =========================================================================
  const borderSet = new THREE.Group();
  scene.add(borderSet);

  // Asphalt road & cobblestones
  box(borderSet, 0x252b36, 0, -0.09, 0, 16, 0.18, 16, false);
  // White road markings
  for (let i = -3; i <= 3; i++) {
    box(borderSet, 0xcbd5e1, 0, 0.008, i * 1.35, 0.16, 0.01, 0.68, false);
  }

  // Starfield sky backdrop
  const starGroup = new THREE.Group();
  borderSet.add(starGroup);
  for (let i = 0; i < 68; i++) {
    const sx = ((i * 73) % 140) / 10 - 7.0;
    const sy = 2.6 + ((i * 47) % 55) / 10;
    const sz = -6.5 - ((i * 29) % 30) / 10;
    const r = i % 5 === 0 ? 0.045 : 0.028;
    addMesh(starGroup, new THREE.SphereGeometry(r, 8, 8), basicMat(0xfef9c3), sx, sy, sz, false);
  }

  // Iconic Berlin Wall segments (left & right of the checkpoint opening) with rounded top pipe & mural art
  const wallMuralLeft = makeCanvasTexture(360, 240, (ctx, w, h) => {
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(0, 0, w, h);
    // Stylized colorful peace stripes & 1989 art
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(16, 48, 328, 42);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(16, 90, 328, 38);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(16, 128, 328, 34);
    ctx.fillStyle = '#111827';
    ctx.font = '900 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FREIHEIT 89', w / 2, 118);
  });

  for (const side of [-1, 1]) {
    const wallX = side * 2.95;
    const wallSeg = box(borderSet, 0x949ba6, wallX, 1.32, -1.35, 3.1, 2.64, 0.34);
    const topPipe = cyl(borderSet, 0xb0b7c3, wallX, 2.70, -1.35, 0.20, 0.20, 3.12, 16);
    topPipe.rotation.z = Math.PI / 2;
    box(borderSet, 0x7c8490, wallX, 0.14, -1.25, 3.14, 0.28, 0.68);
    addMesh(
      borderSet,
      new THREE.PlaneGeometry(2.7, 1.55),
      new THREE.MeshBasicMaterial({map: wallMuralLeft}),
      wallX, 1.30, -1.16,
      false
    );
    void wallSeg;
  }

  // DDR Watchtower (Wachturm) + Rotating Searchlight Cone in background
  const tower = new THREE.Group();
  tower.position.set(-2.35, 0, -4.4);
  borderSet.add(tower);
  cyl(tower, 0x7a828e, 0, 2.2, 0, 0.42, 0.48, 4.4, 16);
  cyl(tower, 0x5d6570, 0, 4.55, 0, 0.78, 0.72, 0.68, 16);
  cyl(tower, 0x93c5fd, 0, 4.95, 0, 0.72, 0.72, 0.42, 16);
  cyl(tower, 0x475569, 0, 5.26, 0, 0.84, 0.84, 0.16, 16);

  const searchBeamMat = new THREE.MeshBasicMaterial({color: 0xfef08a, transparent: true, opacity: 0.13, side: THREE.DoubleSide});
  searchBeamMat.userData.outlineParameters = {visible: false};
  const searchBeam = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 5.8, 18, 1, true),
    searchBeamMat
  );
  searchBeam.position.set(1.4, 3.6, 1.2);
  searchBeam.rotation.z = -1.05;
  searchBeam.rotation.x = 0.32;
  tower.add(searchBeam);

  // Street Sign: "Bornholmer Straße" + "WEST-BERLIN ->"
  const signPost = new THREE.Group();
  signPost.position.set(1.58, 0, -0.62);
  borderSet.add(signPost);
  cyl(signPost, 0x475569, 0, 1.45, 0, 0.045, 0.05, 2.9, 12);
  const signTex = makeCanvasTexture(340, 96, (ctx, w, h) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 31px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Bornholmer Str.', w / 2, 60);
  });
  addMesh(signPost, new THREE.BoxGeometry(1.05, 0.30, 0.05), new THREE.MeshBasicMaterial({map: signTex}), -0.22, 2.62, 0, true, 0.0035);

  const westTex = makeCanvasTexture(300, 88, (ctx, w, h) => {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = '#111827';
    ctx.font = '900 29px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('← WEST-BERLIN', w / 2, 56);
  });
  addMesh(signPost, new THREE.BoxGeometry(0.92, 0.27, 0.05), new THREE.MeshBasicMaterial({map: westTex}), -0.22, 2.24, 0.02, true, 0.0035);

  // Warm Golden West Berlin Streetlamps beyond the Wall
  const westGlowLights = [];
  for (const lx of [-1.25, 1.25]) {
    cyl(borderSet, 0x334155, lx, 1.85, -2.75, 0.045, 0.055, 3.7, 12);
    const bulb = sphere(borderSet, 0xfde68a, lx, 3.75, -2.75, 0.18, 0.16, 0.18, true);
    const gl = new THREE.PointLight(0xfbbf24, 0.5, 7.5);
    gl.position.set(lx, 3.5, -2.4);
    borderSet.add(gl);
    westGlowLights.push({bulb, light: gl});
  }

  // Red-and-White Border Barrier ("der Schlagbaum") with animated pivot!
  const barrierBase = new THREE.Group();
  barrierBase.position.set(-1.32, 0, -0.55);
  borderSet.add(barrierBase);
  box(barrierBase, 0x475569, 0, 0.52, 0, 0.26, 1.04, 0.26);
  sphere(barrierBase, 0xef4444, 0, 1.12, 0, 0.09, 0.09, 0.09);

  const barrierPivot = new THREE.Group();
  barrierPivot.position.set(0, 0.94, 0);
  barrierBase.add(barrierPivot);

  // Counterweight on left + striped red/white pole extending right across road
  box(barrierPivot, 0x334155, -0.24, 0, 0, 0.36, 0.18, 0.18);
  const stripeColors = [0xdc2626, 0xf8fafc, 0xdc2626, 0xf8fafc, 0xdc2626, 0xf8fafc, 0xdc2626];
  stripeColors.forEach((col, idx) => {
    const segLen = 0.40;
    const armSeg = cyl(barrierPivot, col, 0.22 + idx * segLen, 0, 0, 0.055, 0.055, segLen, 14);
    armSeg.rotation.z = Math.PI / 2;
  });

  // Border Cast
  const guardActor = createPuppet({
    id: 'guard',
    skin: 0xdfb08c,
    hair: 0x3a322d,
    coat: 0x4d5d53,
    shirt: 0xdbe4dc,
    pants: 0x333e38,
    seated: false,
    capColor: 0x4d5d53,
    mustache: true,
    offset: 2.3,
  });
  borderSet.add(guardActor.root);

  const hannaBorder = createPuppet({
    id: 'hanna',
    skin: 0xeab896,
    hair: 0x4a2c20,
    coat: 0x9b2c3b,
    shirt: 0xf7eedc,
    pants: 0x2a3342,
    seated: false,
    longHair: true,
    scarfColor: 0xf59e0b,
    holdsAusweis: true,
    offset: 0.4,
  });
  borderSet.add(hannaBorder.root);

  const lukasBorder = createPuppet({
    id: 'lukas',
    skin: 0xe2ae89,
    hair: 0x2f241d,
    coat: 0xc28538,
    shirt: 0x273244,
    pants: 0x242c38,
    seated: false,
    scarfColor: 0x0ea5e9,
    holdsAusweis: true,
    offset: 1.7,
  });
  borderSet.add(lukasBorder.root);

  const crowdExtras = [
    createPuppet({id: 'extra1', skin: 0xd8a07a, hair: 0x241c18, coat: 0x2b5b6c, shirt: 0xe2e8f0, pants: 0x1e293b, offset: 3.1}),
    createPuppet({id: 'extra2', skin: 0xe8b998, hair: 0x6b4423, coat: 0x6d4c7d, shirt: 0xfef3c7, pants: 0x1f2937, longHair: true, offset: 4.2}),
    createPuppet({id: 'extra3', skin: 0xcf946e, hair: 0x3b2f2f, coat: 0x3f624d, shirt: 0xf1f5f9, pants: 0x1e293b, offset: 5.0}),
  ];
  crowdExtras.forEach(ex => borderSet.add(ex.root));

  // Celebratory confetti ribbons falling downward from the sky!
  const confettiGroup = new THREE.Group();
  borderSet.add(confettiGroup);
  const confettiMeshes = [];
  const confettiPalette = [0xfde047, 0xf97316, 0x38bdf8, 0xf43f5e, 0xa7f3d0];
  for (let i = 0; i < 42; i++) {
    const baseX = ((i * 37) % 52) / 10 - 2.6;
    const baseZ = -2.2 + ((i * 23) % 36) / 10;
    const cm = addMesh(
      confettiGroup,
      new THREE.BoxGeometry(0.068, 0.042, 0.012),
      basicMat(confettiPalette[i % confettiPalette.length]),
      baseX,
      0.5 + ((i * 19) % 38) / 10,
      baseZ,
      false
    );
    confettiMeshes.push({
      mesh: cm,
      baseX,
      seedY: ((i * 29) % 38) / 10,
      speed: 0.72 + (i % 5) * 0.16,
      swayAmp: 0.10 + (i % 3) * 0.04,
      phase: i * 0.73,
    });
  }

  function smooth01(x) {
    const c = Math.max(0, Math.min(1, x));
    return c * c * (3 - 2 * c);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function animatePuppet(
    puppet,
    time,
    turn,
    {
      excited = false,
      stern = false,
      waveBoth = false,
      raiseRight = false,
      pointRight = false,
      showAusweis = false,
      walking = 0,
      lookYaw = 0,
      leanForward = 0,
    } = {}
  ) {
    const speaking = turn?.speaker === puppet.id && turn?.section === 'story';
    const mouthOpen = speaking ? mouthAt(turn, time, 24) : 0;
    const smoothGest = speaking ? gestureAt(turn, time, 24) : 0;

    puppet.mouth.scale.y = speaking ? (0.012 + mouthOpen * 0.042) : (excited ? 0.018 : 0.011);
    puppet.mouth.scale.x = speaking ? (0.046 + mouthOpen * 0.014) : (excited ? 0.060 : 0.044);

    const blink = blinkAt(time, puppet.offset);
    puppet.eyes.forEach(e => { e.scale.y = blink; });

    puppet.brows.forEach(({mesh, side}) => {
      if (stern) {
        mesh.rotation.z = -side * 0.22;
        mesh.position.y = 0.102;
      } else if (excited || speaking) {
        mesh.rotation.z = side * 0.11;
        mesh.position.y = 0.115 + smoothGest * 0.009;
      } else {
        mesh.rotation.z = side * 0.04;
        mesh.position.y = 0.108;
      }
    });

    // Articulated walking stride (hip swing + natural knee bend during forward swing!)
    const strideFreq = 5.8;
    const strideAmp = 0.46 * walking;
    puppet.legs.forEach((legObj, idx) => {
      if (legObj.seated) return;
      const sign = idx === 0 ? 1 : -1;
      const cycle = time * strideFreq + puppet.offset + (sign > 0 ? 0 : Math.PI);
      const hipPitch = -strideAmp * Math.sin(cycle);
      const kneeBend = walking > 0.03 ? Math.max(0, Math.cos(cycle)) * 0.58 * walking : 0.04;
      legObj.legGroup.rotation.x = hipPitch;
      legObj.knee.rotation.x = kneeBend;
    });
    puppet.body.position.y = puppet.baseHipsY + (walking > 0 ? 0.030 * walking * Math.abs(Math.sin(time * strideFreq + puppet.offset)) : 0);

    // Calm, grounded torso & head motion (low-frequency conversational cadence, zero tremor!)
    puppet.body.rotation.x = leanForward + (speaking ? 0.035 * smoothGest : 0);
    puppet.body.rotation.z = 0.018 * Math.sin(time * 1.35 + puppet.offset) + (walking > 0 ? 0.032 * walking * Math.cos(time * strideFreq + puppet.offset) : 0);
    puppet.head.rotation.x = speaking
      ? -0.02 + 0.045 * Math.sin(time * 2.4 + puppet.offset)
      : 0.022 * Math.sin(time * 1.5 + puppet.offset);
    puppet.head.rotation.y = lookYaw + 0.06 * Math.sin(time * 1.05 + puppet.offset);

    const leftArm = puppet.arms[0];
    const rightArm = puppet.arms[1];
    if (rightArm.prop) rightArm.prop.visible = showAusweis;

    // Reset hand neutral wrist pose
    leftArm.hand.rotation.set(0, 0, 0.08);
    rightArm.hand.rotation.set(0, 0, -0.08);

    if (waveBoth) {
      const w1 = Math.sin(time * 3.8 + puppet.offset);
      const w2 = Math.cos(time * 3.8 + puppet.offset);
      leftArm.shoulder.rotation.set(-2.28 + 0.16 * w1, 0, -0.32 + 0.14 * w1);
      leftArm.elbow.rotation.set(-0.42 + 0.18 * w2, 0, 0);
      rightArm.shoulder.rotation.set(-2.28 + 0.16 * w2, 0, 0.32 - 0.14 * w2);
      rightArm.elbow.rotation.set(-0.42 + 0.18 * w1, 0, 0);
    } else if (pointRight) {
      const pWave = Math.sin(time * 2.1 + puppet.offset);
      rightArm.shoulder.rotation.set(-1.18 + 0.08 * pWave, -0.22, -0.28);
      rightArm.elbow.rotation.set(-0.38, 0, 0);
      if (speaking) {
        leftArm.shoulder.rotation.set(-0.32 - 0.14 * smoothGest, 0.10, -0.16);
        leftArm.elbow.rotation.set(-0.68 - 0.18 * smoothGest, 0, 0);
      } else {
        leftArm.shoulder.rotation.set(-0.10, 0, -0.12);
        leftArm.elbow.rotation.set(-0.26, 0, 0);
      }
    } else if (raiseRight) {
      const rWave = Math.sin(time * 2.2 + puppet.offset);
      rightArm.shoulder.rotation.set(-1.95 + 0.10 * rWave, 0, 0.22);
      rightArm.elbow.rotation.set(-0.36 + 0.08 * rWave, 0, 0);
      if (speaking) {
        leftArm.shoulder.rotation.set(-0.30 - 0.14 * smoothGest, 0.12, -0.15);
        leftArm.elbow.rotation.set(-0.62 - 0.16 * smoothGest, 0, 0);
      } else {
        leftArm.shoulder.rotation.set(-0.10, 0, -0.12);
        leftArm.elbow.rotation.set(-0.24, 0, 0);
      }
    } else if (showAusweis) {
      // Right forearm bends naturally up at the elbow to hold the DDR Ausweis steady!
      const holdSway = Math.sin(time * 1.8 + puppet.offset);
      rightArm.shoulder.rotation.set(-0.58 + 0.05 * holdSway, -0.14, 0.12);
      rightArm.elbow.rotation.set(-1.02 + 0.05 * holdSway, 0, 0);
      rightArm.hand.rotation.set(-0.15, -0.20, 0);
      if (speaking) {
        const gBeat = 0.5 + 0.5 * Math.sin(time * 2.2 + puppet.offset);
        leftArm.shoulder.rotation.set(-0.36 - 0.16 * smoothGest * gBeat, 0.15, -0.16);
        leftArm.elbow.rotation.set(-0.78 - 0.20 * smoothGest, 0, 0.12);
        leftArm.hand.rotation.set(-0.12, 0.25, 0);
      } else {
        const walkSwing = 0.30 * walking * Math.sin(time * strideFreq + puppet.offset);
        leftArm.shoulder.rotation.set(-0.12 + walkSwing, 0, -0.13);
        leftArm.elbow.rotation.set(-0.32 - 0.15 * walking, 0, 0);
      }
    } else if (speaking) {
      // Natural, smooth conversational hand gestures (~0.35 Hz phrase cadence + 13-frame smoothed envelope, zero shaking!)
      const phraseA = 0.5 + 0.5 * Math.sin(time * 2.15 + puppet.offset);
      const phraseB = 0.5 + 0.5 * Math.cos(time * 1.75 + puppet.offset);
      leftArm.shoulder.rotation.set(-0.32 - 0.16 * smoothGest * phraseA, 0.16, -0.16);
      leftArm.elbow.rotation.set(-0.76 - 0.22 * smoothGest * phraseA, 0, 0.14);
      leftArm.hand.rotation.set(-0.10, 0.28, 0.08);

      rightArm.shoulder.rotation.set(-0.28 - 0.14 * smoothGest * phraseB, -0.14, 0.16);
      rightArm.elbow.rotation.set(-0.68 - 0.20 * smoothGest * phraseB, 0, -0.14);
      rightArm.hand.rotation.set(-0.10, -0.28, -0.08);
    } else if (walking > 0.05) {
      const swing = 0.38 * walking * Math.sin(time * strideFreq + puppet.offset);
      leftArm.shoulder.rotation.set(-0.08 - swing, 0, -0.12);
      leftArm.elbow.rotation.set(-0.34 - 0.18 * Math.max(0, swing), 0, 0);
      rightArm.shoulder.rotation.set(-0.08 + swing, 0, 0.12);
      rightArm.elbow.rotation.set(-0.34 - 0.18 * Math.max(0, -swing), 0, 0);
    } else {
      const breath = Math.sin(time * 1.45 + puppet.offset);
      leftArm.shoulder.rotation.set(-0.08 + 0.025 * breath, 0, -0.11);
      leftArm.elbow.rotation.set(-0.24, 0, 0.04);
      rightArm.shoulder.rotation.set(-0.08 - 0.025 * breath, 0, 0.11);
      rightArm.elbow.rotation.set(-0.24, 0, -0.04);
    }
  }

  function draw(time, activeTurn, shownTurn, timeline) {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const cssW = Math.max(1, Math.round(rect.width));
    const cssH = Math.max(1, Math.round(rect.height));
    const pixelW = Math.max(1, Math.round(rect.width * dpr));
    const pixelH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(cssW, cssH, false);
      effect.setSize(cssW, cssH);
      camera.aspect = cssW / cssH;
      camera.updateProjectionMatrix();
    }

    const sceneKey = shownTurn?.scene ?? 'living_wide';
    const turnId = shownTurn?.id ?? 't01_intro';
    const turnStart = shownTurn?.start ?? 0;
    const turnEnd = shownTurn?.end ?? (turnStart + 5);
    const turnProgress = smooth01((time - turnStart) / Math.max(1.2, turnEnd - turnStart));
    const inLiving = sceneKey.startsWith('living');
    livingSet.visible = inLiving;
    borderSet.visible = !inLiving;

    if (inLiving) {
      renderer.setClearColor(0x2a1f1a);
      scene.fog = null;
      hemiLight.color.setHex(0xfff3db);
      hemiLight.groundColor.setHex(0x4a3326);
      hemiLight.intensity = 1.65;
      keyLight.color.setHex(0xffdfad);
      keyLight.intensity = 2.0;
      tvGlow.intensity = 1.25 + 0.35 * Math.sin(time * 14.0);
      void tvScreen;

      if (sceneKey === 'living_wide') {
        // Hanna & Lukas look toward the TV on the right, leaning in with growing surprise
        hannaLiving.root.position.set(-0.88, 0.14, -0.68);
        lukasLiving.root.position.set(-0.02, 0.14, -0.68);
        hannaLiving.root.rotation.y = lerp(0.18, 0.44, turnProgress);
        lukasLiving.root.rotation.y = lerp(0.08, 0.34, turnProgress);
        animatePuppet(hannaLiving, time, activeTurn, {
          lookYaw: lerp(0.10, 0.26, turnProgress),
          leanForward: lerp(0.0, 0.08, turnProgress),
          pointRight: turnProgress > 0.68,
        });
        animatePuppet(lukasLiving, time, activeTurn, {
          lookYaw: lerp(0.08, 0.22, turnProgress),
          leanForward: lerp(0.0, 0.06, turnProgress),
        });

        // Noticeable dolly-in + lateral pan from TV wide shot toward the sofa
        camera.position.set(
          lerp(0.62, 0.12, turnProgress),
          lerp(2.06, 1.84, turnProgress),
          lerp(5.38, 4.42, turnProgress)
        );
        camera.lookAt(lerp(0.18, -0.18, turnProgress), 1.18, -0.32);
      } else {
        // living_closeup: Hanna turns to Lukas (t02), then Lukas rises excitedly to leave for the border (t03)
        const isLukasTurn = turnId === 't03_lukas_go';
        const standUp = isLukasTurn ? smooth01((time - turnStart - 0.35) / 1.4) : 0;

        hannaLiving.root.position.set(-0.88, 0.14 + 0.06 * standUp, -0.68 + 0.08 * standUp);
        lukasLiving.root.position.set(-0.02 + 0.05 * standUp, 0.14 + 0.18 * standUp, -0.68 + 0.18 * standUp);
        hannaLiving.root.rotation.y = isLukasTurn ? lerp(0.52, 0.30, turnProgress) : lerp(0.32, 0.56, turnProgress);
        lukasLiving.root.rotation.y = isLukasTurn ? lerp(-0.42, -0.12, turnProgress) : lerp(0.18, -0.44, turnProgress);

        animatePuppet(hannaLiving, time, activeTurn, {
          excited: true,
          lookYaw: isLukasTurn ? 0.16 : 0.24,
          leanForward: 0.07,
        });
        animatePuppet(lukasLiving, time, activeTurn, {
          excited: true,
          pointRight: isLukasTurn && turnProgress > 0.35,
          lookYaw: isLukasTurn ? 0.05 : -0.22,
          leanForward: 0.06,
        });

        // Camera pans from Hanna over to Lukas and pushes in dynamically
        const camX = isLukasTurn ? lerp(-0.56, -0.22, turnProgress) : lerp(-0.24, -0.58, turnProgress);
        const camZ = isLukasTurn ? lerp(3.05, 3.35, turnProgress) : lerp(3.45, 2.98, turnProgress);
        camera.position.set(camX, 1.62 + 0.06 * standUp, camZ);
        camera.lookAt(lerp(-0.48, -0.34, isLukasTurn ? turnProgress : 0), 1.28 + 0.05 * standUp, -0.64);
      }
    } else {
      renderer.setClearColor(0x0d172a);
      scene.fog = new THREE.Fog(0x0d172a, 10, 22);
      const barrierOpen = barrierProgressAt(timeline, time);
      barrierPivot.rotation.z = barrierOpen * (Math.PI * 0.40); // 0 -> 72 deg

      // Warm golden light grows as the border opens!
      hemiLight.color.setHex(barrierOpen > 0.4 ? 0xffe8b8 : 0xcbd5e1);
      hemiLight.groundColor.setHex(0x1b2436);
      hemiLight.intensity = 1.35 + 0.45 * barrierOpen;
      keyLight.color.setHex(barrierOpen > 0.4 ? 0xffd896 : 0xdbeafe);
      keyLight.intensity = 1.85 + 0.45 * barrierOpen;
      westGlowLights.forEach(({light}) => {
        light.intensity = 0.5 + 1.8 * barrierOpen;
      });
      searchBeam.rotation.y = 0.72 * Math.sin(time * 0.75);

      const celebrating =
        sceneKey === 'border_open_celebrate' ||
        sceneKey === 'history_overview' ||
        sceneKey === 'vocab_card' ||
        sceneKey === 'cta_celebrate' ||
        sceneKey === 'cover_hero';
      confettiGroup.visible = celebrating;
      if (celebrating) {
        const spanY = 3.8;
        confettiMeshes.forEach(c => {
          // Fall downward cleanly from y=4.1 -> y=0.3 with gentle horizontal flutter!
          const fallen = (((c.seedY - time * c.speed) % spanY) + spanY) % spanY;
          c.mesh.position.y = 0.30 + fallen;
          c.mesh.position.x = c.baseX + c.swayAmp * Math.sin(time * 2.1 + c.phase);
          c.mesh.rotation.x = time * 2.3 + c.phase;
          c.mesh.rotation.y = time * 1.8 + c.phase;
          c.mesh.rotation.z = 0.45 * Math.sin(time * 2.7 + c.phase);
        });
      }

      if (sceneKey === 'border_wide') {
        // Crowd actively walks forward toward the checkpoint while the guard steps out raising his hand!
        const walkAmt = 1 - turnProgress * 0.65;
        guardActor.root.position.set(lerp(-0.18, 0.08, turnProgress), 0, lerp(-0.55, -0.24, turnProgress));
        guardActor.root.rotation.y = lerp(0.18, -0.05, turnProgress);

        hannaBorder.root.position.set(-0.86, 0, lerp(2.15, 1.32, turnProgress));
        hannaBorder.root.rotation.y = -2.62;
        lukasBorder.root.position.set(0.86, 0, lerp(2.28, 1.38, turnProgress));
        lukasBorder.root.rotation.y = 2.62;

        crowdExtras[0].root.position.set(-1.50, 0, lerp(2.75, 1.82, turnProgress));
        crowdExtras[0].root.rotation.y = -2.48;
        crowdExtras[1].root.position.set(1.50, 0, lerp(2.70, 1.80, turnProgress));
        crowdExtras[1].root.rotation.y = 2.48;
        crowdExtras[2].root.position.set(-1.22, 0, lerp(3.25, 2.42, turnProgress));
        crowdExtras[2].root.rotation.y = -2.62;

        animatePuppet(guardActor, time, activeTurn, {stern: true, raiseRight: true, walking: walkAmt * 0.4});
        animatePuppet(hannaBorder, time, activeTurn, {showAusweis: true, walking: walkAmt});
        animatePuppet(lukasBorder, time, activeTurn, {showAusweis: true, walking: walkAmt});
        crowdExtras.forEach(ex => animatePuppet(ex, time, null, {walking: walkAmt * 0.85}));

        // Dramatic crane descent + push-in toward the barrier
        camera.position.set(
          lerp(-0.48, 0.34, turnProgress),
          lerp(3.05, 2.32, turnProgress),
          lerp(6.55, 5.45, turnProgress)
        );
        camera.lookAt(0, lerp(1.55, 1.38, turnProgress), -0.65);
      } else if (sceneKey === 'border_guard') {
        // Hanna & Lukas step closer holding up DDR Ausweise, pleading peacefully with the officer
        const stepIn = smooth01((time - turnStart) / 2.6);
        guardActor.root.position.set(0.58, 0, -0.18);
        guardActor.root.rotation.y = lerp(-0.42, -0.68, turnProgress);

        hannaBorder.root.position.set(lerp(-0.62, -0.38, stepIn), 0, lerp(0.68, 0.28, stepIn));
        hannaBorder.root.rotation.y = 0.52;
        lukasBorder.root.position.set(lerp(-1.18, -0.96, stepIn), 0, lerp(0.92, 0.52, stepIn));
        lukasBorder.root.rotation.y = 0.54;

        crowdExtras[0].root.position.set(-1.55, 0, lerp(1.45, 1.18, turnProgress));
        crowdExtras[0].root.rotation.y = 0.4;
        crowdExtras[1].root.position.set(1.45, 0, lerp(1.35, 1.10, turnProgress));
        crowdExtras[1].root.rotation.y = -0.4;
        crowdExtras[2].root.position.set(-1.35, 0, 2.05);
        crowdExtras[2].root.rotation.y = 0.3;

        const walkSmall = Math.max(0, 1 - stepIn);
        animatePuppet(guardActor, time, activeTurn, {stern: turnProgress < 0.7, lookYaw: -0.15});
        animatePuppet(hannaBorder, time, activeTurn, {showAusweis: true, walking: walkSmall, leanForward: 0.06});
        animatePuppet(lukasBorder, time, activeTurn, {showAusweis: true, walking: walkSmall});
        crowdExtras.forEach(ex => animatePuppet(ex, time, null, {walking: walkSmall * 0.5}));

        // Lateral camera orbit across the dialogue axis
        camera.position.set(
          lerp(-0.28, 0.32, turnProgress),
          lerp(1.86, 1.72, turnProgress),
          lerp(3.68, 3.25, turnProgress)
        );
        camera.lookAt(lerp(-0.12, 0.06, turnProgress), 1.36, -0.08);
      } else if (sceneKey === 'border_open') {
        // Officer walks to the barrier mechanism and signals it open; crowd leans in and cheers!
        const walkGuard = Math.max(0, 1 - turnProgress * 1.8);
        guardActor.root.position.set(lerp(0.62, 0.25, turnProgress), 0, -0.25);
        guardActor.root.rotation.y = lerp(-0.15, -0.52, turnProgress);

        hannaBorder.root.position.set(-0.82, 0, lerp(0.95, 0.62, barrierOpen));
        hannaBorder.root.rotation.y = 0.32;
        lukasBorder.root.position.set(0.92, 0, lerp(1.02, 0.68, barrierOpen));
        lukasBorder.root.rotation.y = -0.32;
        crowdExtras[0].root.position.set(-1.42, 0, lerp(1.45, 1.12, barrierOpen));
        crowdExtras[0].root.rotation.y = 0.35;
        crowdExtras[1].root.position.set(1.45, 0, lerp(1.42, 1.10, barrierOpen));
        crowdExtras[1].root.rotation.y = -0.35;
        crowdExtras[2].root.position.set(-1.25, 0, 1.85);
        crowdExtras[2].root.rotation.y = 0.25;

        animatePuppet(guardActor, time, activeTurn, {raiseRight: true, walking: walkGuard});
        animatePuppet(hannaBorder, time, activeTurn, {excited: barrierOpen > 0.25, waveBoth: barrierOpen > 0.75, walking: barrierOpen * 0.5});
        animatePuppet(lukasBorder, time, activeTurn, {excited: barrierOpen > 0.25, waveBoth: barrierOpen > 0.8, walking: barrierOpen * 0.5});
        crowdExtras.forEach(ex => animatePuppet(ex, time, null, {excited: barrierOpen > 0.4, waveBoth: barrierOpen > 0.85}));

        // Camera pulls back and tilts up as the red-and-white Schlagbaum rises into the night sky
        camera.position.set(
          lerp(-0.22, 0.26, turnProgress),
          lerp(1.88, 2.24, barrierOpen),
          lerp(4.35, 5.15, barrierOpen)
        );
        camera.lookAt(0.0, lerp(1.38, 1.68, barrierOpen), -0.45);
      } else if (sceneKey === 'border_open_celebrate') {
        // Citizens walk briskly through the open Berlin Wall gap waving both arms!
        const localT = Math.max(0, time - turnStart);
        const walkZ = 1.05 - Math.min(2.35, localT * 0.38);
        const stillWalking = localT < 5.8 ? 0.9 : 0.25;

        guardActor.root.position.set(1.22, 0, -0.35);
        guardActor.root.rotation.y = -0.58;
        hannaBorder.root.position.set(-0.42, 0, walkZ);
        hannaBorder.root.rotation.y = 0.14 + 0.12 * Math.sin(time * 2.2);
        lukasBorder.root.position.set(0.38, 0, walkZ + 0.12);
        lukasBorder.root.rotation.y = -0.14 - 0.12 * Math.cos(time * 2.2);
        crowdExtras[0].root.position.set(-1.12, 0, walkZ + 0.52);
        crowdExtras[0].root.rotation.y = 0.22;
        crowdExtras[1].root.position.set(1.05, 0, walkZ + 0.58);
        crowdExtras[1].root.rotation.y = -0.22;
        crowdExtras[2].root.position.set(0.0, 0, walkZ - 0.48);
        crowdExtras[2].root.rotation.y = 0.0;

        animatePuppet(guardActor, time, null, {raiseRight: true});
        animatePuppet(hannaBorder, time, null, {excited: true, waveBoth: true, walking: stillWalking});
        animatePuppet(lukasBorder, time, null, {excited: true, waveBoth: true, walking: stillWalking});
        crowdExtras.forEach(ex => animatePuppet(ex, time, null, {excited: true, waveBoth: true, walking: stillWalking * 0.85}));

        // Sweeping tracking shot following the crowd toward West Berlin
        camera.position.set(
          lerp(-0.55, 0.55, turnProgress),
          lerp(2.42, 2.08, turnProgress),
          lerp(5.65, 4.65, turnProgress)
        );
        camera.lookAt(0, 1.46, lerp(-0.35, -1.05, turnProgress));
      } else if (sceneKey === 'cover_hero') {
        // Dedicated 9:16 Thumbnail Cover composition:
        // Characters' heads framed cleanly inside y=[480..760] on 1080x1920 so even 1:1 square & zoomed_square crops show full faces above the title card!
        barrierPivot.rotation.z = Math.PI * 0.40;
        guardActor.root.position.set(1.18, 0, -0.42);
        guardActor.root.rotation.y = -0.34;
        hannaBorder.root.position.set(-0.48, 0, -0.45);
        hannaBorder.root.rotation.y = 0.16;
        lukasBorder.root.position.set(0.42, 0, -0.40);
        lukasBorder.root.rotation.y = -0.16;
        crowdExtras[0].root.position.set(-1.24, 0, -0.72);
        crowdExtras[0].root.rotation.y = 0.24;
        crowdExtras[1].root.position.set(1.38, 0, -0.82);
        crowdExtras[1].root.rotation.y = -0.24;
        crowdExtras[2].root.position.set(-0.02, 0, -1.18);
        crowdExtras[2].root.rotation.y = 0.0;

        animatePuppet(guardActor, time, null, {excited: true, raiseRight: true});
        animatePuppet(hannaBorder, time, null, {excited: true, waveBoth: true});
        animatePuppet(lukasBorder, time, null, {excited: true, waveBoth: true});
        crowdExtras.forEach(ex => animatePuppet(ex, time, null, {excited: true, waveBoth: true}));

        camera.position.set(0.0, 2.38, 6.45);
        camera.lookAt(0.0, 1.05, -0.80);
      } else if (sceneKey === 'history_overview') {
        // Panoramic historical arc shot showcasing the Berlin Wall ("FREIHEIT 89"), Wachturm, Bornholmer Str. sign & celebrating East/West crowd
        const orbit = Math.sin(time * 0.38);
        guardActor.root.position.set(1.25, 0, -0.45);
        guardActor.root.rotation.y = -0.48;

        // Hanna and Lukas turn toward each other & celebrate in front of the opened Wall
        hannaBorder.root.position.set(-0.46 + 0.06 * Math.sin(time * 0.9), 0, -0.62);
        hannaBorder.root.rotation.y = 0.35 + 0.15 * Math.sin(time * 1.3);
        lukasBorder.root.position.set(0.44 - 0.06 * Math.sin(time * 0.9), 0, -0.58);
        lukasBorder.root.rotation.y = -0.35 - 0.15 * Math.sin(time * 1.3);

        crowdExtras[0].root.position.set(-1.22, 0, -0.28 + 0.18 * Math.sin(time * 0.7));
        crowdExtras[0].root.rotation.y = 0.28;
        crowdExtras[1].root.position.set(1.12, 0, -0.22 + 0.18 * Math.cos(time * 0.7));
        crowdExtras[1].root.rotation.y = -0.28;
        crowdExtras[2].root.position.set(0.0, 0, -1.25);
        crowdExtras[2].root.rotation.y = 0.15 * Math.sin(time * 1.1);

        animatePuppet(guardActor, time, null, {raiseRight: true});
        animatePuppet(hannaBorder, time, null, {excited: true, waveBoth: true, walking: 0.25});
        animatePuppet(lukasBorder, time, null, {excited: true, waveBoth: true, walking: 0.25});
        crowdExtras.forEach((ex, i) => animatePuppet(ex, time, null, {excited: true, waveBoth: i % 2 === 0, walking: 0.2}));

        // Wide elevated panoramic orbit keeping the Wall & characters framed in the middle window above the history card
        camera.position.set(1.15 * orbit, 2.48 + 0.12 * Math.cos(time * 0.4), 6.55 - 0.35 * Math.abs(orbit));
        camera.lookAt(0.0, 0.78, -1.05);
      } else if (sceneKey === 'cta_celebrate') {
        // Warm hero farewell shot: Hanna, Lukas & the officer wave directly at the viewer in front of the open Berlin Wall!
        guardActor.root.position.set(1.12, 0, -0.45);
        guardActor.root.rotation.y = -0.32;
        hannaBorder.root.position.set(-0.46, 0, -0.35);
        hannaBorder.root.rotation.y = 0.14;
        lukasBorder.root.position.set(0.40, 0, -0.32);
        lukasBorder.root.rotation.y = -0.14;
        crowdExtras[0].root.position.set(-1.18, 0, -0.65);
        crowdExtras[0].root.rotation.y = 0.22;
        crowdExtras[1].root.position.set(1.38, 0, -0.85);
        crowdExtras[1].root.rotation.y = -0.25;
        crowdExtras[2].root.position.set(0.0, 0, -1.15);
        crowdExtras[2].root.rotation.y = 0.0;

        animatePuppet(guardActor, time, null, {excited: true, raiseRight: true});
        animatePuppet(hannaBorder, time, null, {excited: true, waveBoth: true});
        animatePuppet(lukasBorder, time, null, {excited: true, raiseRight: true});
        crowdExtras.forEach(ex => animatePuppet(ex, time, null, {excited: true, waveBoth: true}));

        camera.position.set(lerp(-0.32, 0.32, turnProgress), lerp(2.15, 2.02, turnProgress), lerp(5.85, 5.15, turnProgress));
        camera.lookAt(0, 0.72, -0.65);
      } else {
        // vocab_card: smooth gentle orbit keeping the open Wall & celebrating characters visible in the upper-middle safe window
        const orbit = Math.sin(time * 0.34);
        guardActor.root.position.set(1.22, 0, -0.55);
        guardActor.root.rotation.y = -0.45;
        hannaBorder.root.position.set(-0.44, 0, -0.75);
        hannaBorder.root.rotation.y = 0.18 + 0.10 * Math.sin(time * 1.2);
        lukasBorder.root.position.set(0.42, 0, -0.70);
        lukasBorder.root.rotation.y = -0.18 - 0.10 * Math.sin(time * 1.2);
        crowdExtras[0].root.position.set(-1.18, 0, -0.45);
        crowdExtras[0].root.rotation.y = 0.25;
        crowdExtras[1].root.position.set(1.12, 0, -0.35);
        crowdExtras[1].root.rotation.y = -0.25;
        crowdExtras[2].root.position.set(0.0, 0, -1.15);
        crowdExtras[2].root.rotation.y = 0.0;

        animatePuppet(guardActor, time, null, {raiseRight: true});
        animatePuppet(hannaBorder, time, null, {excited: true, waveBoth: true});
        animatePuppet(lukasBorder, time, null, {excited: true});
        crowdExtras.forEach(ex => animatePuppet(ex, time, null, {excited: true}));

        camera.position.set(0.85 * orbit, 2.25, 6.45);
        camera.lookAt(0, 0.42, -0.85);
      }
    }

    renderer.autoClear = true;
    renderer.clear(true, true, true);
    effect.render(scene, camera);

    return {
      sceneKey,
      barrierOpen: Number(barrierPivot.rotation.z.toFixed(4)),
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
    };
  }

  return {draw};
}
