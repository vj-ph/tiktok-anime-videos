import * as THREE from 'three';
import {OutlineEffect} from 'three/addons/effects/OutlineEffect.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {blinkAt, mouthAt, gestureAt} from './scene_logic.mjs';

function makeToonGradient() {
  const data = new Uint8Array([
    86, 86, 86, 255,
    174, 174, 174, 255,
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

function smooth01(x) {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function createLuftbrueckeWorld(canvas) {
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
  const camera = new THREE.PerspectiveCamera(44, 9 / 16, 0.1, 90);
  const gradientMap = makeToonGradient();

  const hemiLight = new THREE.HemisphereLight(0xfff1dc, 0x26324a, 1.45);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffe8c2, 1.9);
  keyLight.position.set(3.5, 6.5, 5.0);
  scene.add(keyLight);

  const candleLight = new THREE.PointLight(0xffa94d, 0, 7.5, 1.6);
  candleLight.position.set(0.0, 1.28, 0.05);
  scene.add(candleLight);

  const lampLight = new THREE.PointLight(0xffe7a8, 0, 12.0, 1.2);
  lampLight.position.set(0.0, 2.75, 0.25);
  scene.add(lampLight);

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

  function basicMat(hex, outline = false, thickness = 0.0044, opacity = 1.0) {
    const k = `basic_${hex}_${outline ? thickness : 'none'}_${opacity}`;
    if (!matCache.has(k)) {
      const mat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: opacity < 1.0,
        opacity,
      });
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
    const m = addMesh(parent, new THREE.SphereGeometry(1, 20, 16), toonMat(color, outline), x, y, z, outline);
    m.scale.set(sx, sy, sz);
    return m;
  }

  function rbox(parent, color, x, y, z, w, h, d, radius = 0.045, outline = true) {
    return addMesh(parent, new RoundedBoxGeometry(w, h, d, 4, radius), toonMat(color, outline), x, y, z, outline);
  }

  function capsule(parent, color, x, y, z, r, len, outline = true) {
    return addMesh(parent, new THREE.CapsuleGeometry(r, len, 8, 16), toonMat(color, outline), x, y, z, outline);
  }

  // Articulated cel-shaded humanoid with expressive eyes, brows, winter gear & mittens
  function createPuppet({
    id,
    skin = 0xe8b994,
    hair = 0x3b2a1f,
    coat = 0x45566c,
    shirt = 0xf2e8d4,
    pants = 0x2a313d,
    seated = false,
    longHair = false,
    bunHair = false,
    beanieColor = null,
    scarfColor = null,
    mittenColor = null,
    scale = 1.0,
    offset = 0,
  }) {
    const root = new THREE.Group();
    root.scale.setScalar(scale);
    const hipsY = seated ? 0.56 : 0.88;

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
        sphere(knee, pants, 0, 0, 0, 0.084, 0.084, 0.084);
        capsule(knee, pants, 0, -0.22, 0, 0.076, 0.30);
        rbox(knee, 0x241d1c, 0, -0.45, 0.06, 0.145, 0.105, 0.25, 0.038);
        return {legGroup, knee, seated: true};
      }
      capsule(legGroup, pants, 0, -0.20, 0, 0.092, 0.26);
      const knee = new THREE.Group();
      knee.position.set(0, -0.41, 0);
      legGroup.add(knee);
      capsule(knee, pants, 0, -0.20, 0, 0.078, 0.27);
      rbox(knee, 0x241d1c, 0, -0.42, 0.055, 0.145, 0.11, 0.26, 0.04);
      rbox(knee, 0x121011, 0, -0.468, 0.055, 0.152, 0.026, 0.266, 0.008, false);
      return {legGroup, knee, seated: false};
    });

    const body = new THREE.Group();
    body.position.set(0, hipsY, 0);
    root.add(body);

    rbox(body, pants, 0, -0.02, 0, 0.43, 0.17, 0.27, 0.065);
    const torsoMesh = rbox(body, coat, 0, 0.36, 0, 0.53, 0.66, 0.32, 0.13);
    torsoMesh.scale.set(1.0, 1.0, 0.96);
    cyl(body, shirt, 0, 0.68, 0.02, 0.132, 0.148, 0.09, 16, false);
    box(body, 0x1b1f28, 0, 0.35, 0.162, 0.020, 0.54, 0.012, false);
    for (const by of [0.22, 0.36, 0.50]) {
      sphere(body, 0x232730, 0.042, by, 0.166, 0.015, 0.015, 0.01, false);
    }

    if (scarfColor) {
      const scarf = addMesh(
        body,
        new THREE.TorusGeometry(0.165, 0.054, 10, 22),
        toonMat(scarfColor),
        0, 0.69, 0.02, true, 0.0038
      );
      scarf.rotation.x = Math.PI / 2 + 0.08;
      rbox(body, scarfColor, 0.095, 0.53, 0.175, 0.088, 0.24, 0.036, 0.015);
    }

    // Neck & Head
    capsule(body, skin, 0, 0.76, 0.01, 0.082, 0.11);
    const head = new THREE.Group();
    head.position.set(0, 1.05, 0.02);
    body.add(head);

    if (longHair) {
      sphere(head, hair, 0, -0.02, -0.13, 0.275, 0.30, 0.19);
      for (const s of [-1, 1]) {
        capsule(head, hair, s * 0.236, -0.06, -0.02, 0.056, 0.17);
      }
    }
    if (bunHair) {
      sphere(head, hair, 0, 0.10, -0.25, 0.135, 0.135, 0.125);
    }

    sphere(head, skin, 0, 0, 0, 0.245, 0.278, 0.235);
    // Hair cap + swept bangs (tucked cleanly beneath beanie when wearing a winter cap!)
    sphere(head, hair, 0, 0.068, -0.03, 0.258, 0.235, 0.248);
    if (!beanieColor) {
      sphere(head, hair, -0.075, 0.195, 0.12, 0.145, 0.082, 0.115, false);
      sphere(head, hair, 0.09, 0.185, 0.12, 0.115, 0.074, 0.105, false);
    } else {
      sphere(head, hair, -0.08, 0.135, 0.14, 0.105, 0.048, 0.082, false);
      sphere(head, hair, 0.085, 0.132, 0.14, 0.095, 0.044, 0.078, false);
      sphere(head, beanieColor, 0, 0.155, -0.02, 0.285, 0.225, 0.275);
      const brim = addMesh(
        head,
        new THREE.TorusGeometry(0.252, 0.046, 10, 24),
        toonMat(beanieColor),
        0, 0.125, -0.01, true, 0.0038
      );
      brim.rotation.x = Math.PI / 2 - 0.12;
      sphere(head, 0xf2ead8, 0, 0.375, -0.03, 0.058, 0.058, 0.058);
    }

    // Ears
    for (const s of [-1, 1]) {
      sphere(head, skin, s * 0.235, -0.01, 0.0, 0.042, 0.062, 0.038);
    }

    // Face decals (strictly outline=false on material.userData!)
    const eyes = [];
    const brows = [];
    for (const side of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.088, 0.028, 0.218);
      head.add(eyeGroup);
      // Sclera
      addMesh(eyeGroup, new THREE.SphereGeometry(0.036, 14, 12), basicMat(0xfdfbf7, false), 0, 0, 0, false).scale.set(1.0, 1.15, 0.52);
      // Pupil
      addMesh(eyeGroup, new THREE.SphereGeometry(0.022, 12, 10), basicMat(0x13161e, false), 0, 0, 0.016, false).scale.set(1.0, 1.15, 0.55);
      // Catchlight
      addMesh(eyeGroup, new THREE.SphereGeometry(0.0085, 10, 8), basicMat(0xffffff, false), 0.008, 0.012, 0.025, false);
      eyes.push(eyeGroup);

      const brow = addMesh(
        head,
        new THREE.BoxGeometry(0.072, 0.017, 0.015),
        basicMat(hair, false),
        side * 0.088, 0.105, 0.224, false
      );
      brows.push({mesh: brow, side});
    }
    // Subtle nose + mouth
    addMesh(head, new THREE.SphereGeometry(0.021, 12, 10), toonMat(0xd6a17c, false), 0, -0.028, 0.235, false).scale.set(0.85, 1.0, 0.72);
    const mouth = addMesh(head, new THREE.SphereGeometry(1, 14, 10), basicMat(0x281316, false), 0, -0.102, 0.222, false);
    mouth.scale.set(0.044, 0.013, 0.016);

    // Breath puff anchor (for winter outdoor scenes)
    const breathGroup = new THREE.Group();
    breathGroup.position.set(0, -0.095, 0.26);
    head.add(breathGroup);
    const breathPuffs = [0, 1, 2].map(i => {
      const m = addMesh(
        breathGroup,
        new THREE.SphereGeometry(0.045 + i * 0.014, 10, 8),
        basicMat(0xeef6ff, false, 0.003, 0.52),
        0, 0, 0, false
      );
      m.visible = false;
      return m;
    });

    // Articulated 2-segment arms with sculpted palm/mittens
    const handColor = mittenColor ?? skin;
    const arms = [-1, 1].map(side => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.30, 0.60, 0);
      body.add(shoulder);
      sphere(shoulder, coat, 0, 0, 0, 0.088, 0.088, 0.088);
      capsule(shoulder, coat, 0, -0.15, 0, 0.068, 0.21);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.30, 0);
      shoulder.add(elbow);
      sphere(elbow, coat, 0, 0, 0, 0.068, 0.068, 0.068);
      capsule(elbow, coat, 0, -0.14, 0, 0.060, 0.20);
      cyl(elbow, shirt, 0, -0.255, 0, 0.062, 0.062, 0.032, 14, false);

      const hand = new THREE.Group();
      hand.position.set(0, -0.305, 0);
      elbow.add(hand);
      rbox(hand, handColor, 0, -0.035, 0.006, 0.082, 0.095, 0.056, 0.024);
      capsule(hand, handColor, -side * 0.046, -0.025, 0.022, 0.020, 0.036, false).rotation.z = side * 0.55;
      if (!mittenColor) {
        for (let fi = -1; fi <= 1; fi++) {
          capsule(hand, handColor, fi * 0.021, -0.088, 0.006, 0.014, 0.032, false);
        }
      }
      return {shoulder, elbow, hand};
    });

    return {
      id,
      root,
      body,
      head,
      eyes,
      brows,
      mouth,
      arms,
      legs,
      breathPuffs,
      baseHipsY: hipsY,
      offset,
    };
  }

  function animatePuppet(
    puppet,
    time,
    turn,
    {
      emotion = 'neutral', // neutral | worried | joyful | moved
      pointUp = false,
      waveBoth = false,
      gripFence = false,
      handsOut = false,
      handsOnTable = false,
      walking = 0,
      lookYaw = 0,
      lookPitch = 0,
      leanForward = 0,
      coldBreath = false,
    } = {}
  ) {
    const speaking = turn?.speaker === puppet.id && turn?.section === 'story';
    const mouthOpen = speaking ? mouthAt(turn, time, 24) : 0;
    const smoothGest = speaking ? gestureAt(turn, time, 24) : 0;

    puppet.mouth.scale.y = speaking
      ? 0.012 + mouthOpen * 0.042
      : (emotion === 'joyful' ? 0.022 : 0.011);
    puppet.mouth.scale.x = speaking
      ? 0.046 + mouthOpen * 0.014
      : (emotion === 'joyful' ? 0.062 : 0.044);

    const blink = blinkAt(time, puppet.offset);
    puppet.eyes.forEach(e => { e.scale.y = blink; });

    puppet.brows.forEach(({mesh, side}) => {
      if (emotion === 'worried' || emotion === 'moved') {
        mesh.rotation.z = side * 0.24;
        mesh.position.y = 0.114;
      } else if (emotion === 'joyful' || speaking) {
        mesh.rotation.z = -side * 0.06;
        mesh.position.y = 0.118 + smoothGest * 0.008;
      } else {
        mesh.rotation.z = side * 0.04;
        mesh.position.y = 0.106;
      }
    });

    // Cold winter breath puffs
    puppet.breathPuffs.forEach((p, idx) => {
      p.visible = coldBreath;
      if (coldBreath) {
        const phase = ((time * 0.55 + puppet.offset * 0.7 + idx * 0.33) % 1.0);
        p.position.set(
          Math.sin(phase * 4 + idx) * 0.03,
          0.02 + phase * 0.20,
          0.04 + phase * 0.32
        );
        const s = 0.5 + phase * 1.1;
        p.scale.setScalar(s);
        p.visible = phase < 0.85;
      }
    });

    // Walking stride
    const strideFreq = 5.6;
    const strideAmp = 0.44 * walking;
    puppet.legs.forEach((legObj, idx) => {
      if (legObj.seated) return;
      const sign = idx === 0 ? 1 : -1;
      const cycle = time * strideFreq + puppet.offset + (sign > 0 ? 0 : Math.PI);
      legObj.legGroup.rotation.x = -strideAmp * Math.sin(cycle);
      legObj.knee.rotation.x = walking > 0.03 ? Math.max(0, Math.cos(cycle)) * 0.55 * walking : 0.04;
    });
    puppet.body.position.y = puppet.baseHipsY + (walking > 0 ? 0.028 * walking * Math.abs(Math.sin(time * strideFreq + puppet.offset)) : 0);

    puppet.body.rotation.x = leanForward + (speaking ? 0.032 * smoothGest : 0);
    puppet.body.rotation.z = 0.016 * Math.sin(time * 1.3 + puppet.offset);
    puppet.head.rotation.x = lookPitch + (speaking ? -0.02 + 0.04 * Math.sin(time * 2.3 + puppet.offset) : 0.02 * Math.sin(time * 1.4 + puppet.offset));
    puppet.head.rotation.y = lookYaw + 0.045 * Math.sin(time * 1.0 + puppet.offset);

    const leftArm = puppet.arms[0];
    const rightArm = puppet.arms[1];
    leftArm.hand.rotation.set(0, 0, 0.08);
    rightArm.hand.rotation.set(0, 0, -0.08);

    if (waveBoth) {
      const w1 = Math.sin(time * 4.2 + puppet.offset);
      const w2 = Math.cos(time * 4.2 + puppet.offset);
      leftArm.shoulder.rotation.set(-2.35 + 0.18 * w1, 0, -0.32 + 0.14 * w1);
      leftArm.elbow.rotation.set(-0.38 + 0.16 * w2, 0, 0);
      rightArm.shoulder.rotation.set(-2.35 + 0.18 * w2, 0, 0.32 - 0.14 * w2);
      rightArm.elbow.rotation.set(-0.38 + 0.16 * w1, 0, 0);
    } else if (pointUp) {
      const w = Math.sin(time * 2.2 + puppet.offset);
      rightArm.shoulder.rotation.set(-2.22 + 0.10 * w, -0.15, 0.18);
      rightArm.elbow.rotation.set(-0.22, 0, 0);
      leftArm.shoulder.rotation.set(-0.35 - 0.12 * smoothGest, 0.10, -0.16);
      leftArm.elbow.rotation.set(-0.65 - 0.15 * smoothGest, 0, 0);
    } else if (gripFence) {
      leftArm.shoulder.rotation.set(-0.88, 0.12, -0.14);
      leftArm.elbow.rotation.set(-0.42, 0, 0);
      rightArm.shoulder.rotation.set(-0.92, -0.12, 0.14);
      rightArm.elbow.rotation.set(-0.38, 0, 0);
    } else if (handsOut) {
      const g = Math.sin(time * 2.0 + puppet.offset) * 0.05;
      leftArm.shoulder.rotation.set(-0.62 + g, 0.18, -0.12);
      leftArm.elbow.rotation.set(-0.78, 0, 0.12);
      rightArm.shoulder.rotation.set(-0.62 - g, -0.18, 0.12);
      rightArm.elbow.rotation.set(-0.78, 0, -0.12);
    } else if (handsOnTable) {
      const gBeat = 0.5 + 0.5 * Math.sin(time * 2.1 + puppet.offset);
      leftArm.shoulder.rotation.set(-0.56 - (speaking ? 0.14 * smoothGest : 0), 0.14, -0.12);
      leftArm.elbow.rotation.set(-0.84 - (speaking ? 0.12 * smoothGest : 0), 0, 0.08);
      rightArm.shoulder.rotation.set(-0.56 - (speaking ? 0.18 * smoothGest * gBeat : 0), -0.14, 0.12);
      rightArm.elbow.rotation.set(-0.84 - (speaking ? 0.16 * smoothGest : 0), 0, -0.08);
    } else if (speaking) {
      const gBeat = 0.5 + 0.5 * Math.sin(time * 2.2 + puppet.offset);
      leftArm.shoulder.rotation.set(-0.28 - 0.16 * smoothGest * gBeat, 0.12, -0.14);
      leftArm.elbow.rotation.set(-0.65 - 0.18 * smoothGest, 0, 0.06);
      rightArm.shoulder.rotation.set(-0.34 - 0.22 * smoothGest * (1 - 0.35 * gBeat), -0.12, 0.14);
      rightArm.elbow.rotation.set(-0.72 - 0.22 * smoothGest, 0, -0.06);
    } else {
      leftArm.shoulder.rotation.set(-0.08, 0, -0.12);
      leftArm.elbow.rotation.set(-0.22, 0, 0);
      rightArm.shoulder.rotation.set(-0.08, 0, 0.12);
      rightArm.elbow.rotation.set(-0.22, 0, 0);
    }
  }

  // =========================================================================
  // SET A: 1948 BERLIN-NEUKÖLLN WINTER KITCHEN
  // =========================================================================
  const kitchenGroup = new THREE.Group();
  scene.add(kitchenGroup);

  // Wooden plank floor (CanvasTexture)
  const plankTex = makeCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#5c402c';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) {
      ctx.fillStyle = y % 128 === 0 ? '#654731' : '#533927';
      ctx.fillRect(0, y, w, 62);
      ctx.fillStyle = '#2d1e14';
      ctx.fillRect(0, y + 62, w, 2);
      ctx.fillRect((y * 3 + 120) % w, y, 2, 62);
    }
  });
  plankTex.wrapS = plankTex.wrapT = THREE.RepeatWrapping;
  plankTex.repeat.set(3, 3);
  const kFloor = addMesh(
    kitchenGroup,
    new THREE.PlaneGeometry(8.5, 8.5),
    new THREE.MeshToonMaterial({map: plankTex, gradientMap}),
    0, 0, 0, false
  );
  kFloor.rotation.x = -Math.PI / 2;

  // Back wall + wood wainscoting + side wall
  box(kitchenGroup, 0xb8a484, 0, 2.2, -2.5, 8.0, 4.5, 0.2, false);
  box(kitchenGroup, 0x6f533a, 0, 0.55, -2.38, 8.0, 1.12, 0.06, true);
  box(kitchenGroup, 0xa89474, -3.5, 2.2, 0.5, 0.2, 4.5, 7.0, false);
  box(kitchenGroup, 0xa89474, 3.5, 2.2, 0.5, 0.2, 4.5, 7.0, false);

  // Classic Berlin Kachelofen (tiled corner stove, cold in winter)
  const stove = new THREE.Group();
  stove.position.set(-2.25, 0, -1.85);
  kitchenGroup.add(stove);
  rbox(stove, 0x5d7a6c, 0, 1.15, 0, 0.95, 2.3, 0.78, 0.05);
  rbox(stove, 0x455e52, 0, 2.34, 0, 1.02, 0.14, 0.85, 0.03);
  box(stove, 0x22262b, 0, 0.68, 0.40, 0.36, 0.38, 0.04, true);

  // Wall shelf with enamel mugs & tin canisters + December 1948 calendar
  box(kitchenGroup, 0x5c3e26, -0.95, 1.95, -2.28, 1.45, 0.07, 0.28);
  cyl(kitchenGroup, 0x3b678c, -1.35, 2.08, -2.26, 0.075, 0.075, 0.16, 14);
  cyl(kitchenGroup, 0xd8d2c4, -1.05, 2.11, -2.26, 0.085, 0.085, 0.22, 14);
  cyl(kitchenGroup, 0xa4463a, -0.68, 2.08, -2.26, 0.075, 0.075, 0.16, 14);

  // Readable Wall Calendar ("DEZEMBER 1948")
  const calTex = makeCanvasTexture(256, 320, (ctx, w, h) => {
    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#8b2626';
    ctx.fillRect(0, 0, w, 76);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DEZEMBER', w / 2, 48);
    ctx.fillStyle = '#1e2430';
    ctx.font = 'bold 74px sans-serif';
    ctx.fillText('1948', w / 2, 180);
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('BERLIN', w / 2, 245);
    ctx.strokeStyle = '#141820';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  });
  const calMat = new THREE.MeshBasicMaterial({map: calTex});
  calMat.userData.outlineParameters = {thickness: 0.004, color: [0.06, 0.06, 0.08], alpha: 1.0, visible: true};
  addMesh(kitchenGroup, new THREE.BoxGeometry(0.42, 0.52, 0.025), calMat, -0.05, 2.02, -2.38, true);

  // Recessed Frosted Kitchen Window (back-right) with Berlin rooftops & distant plane
  // Positioned cleanly in front of back wall (wall front face is z = -2.40) to prevent any z-fighting!
  const windowFrame = new THREE.Group();
  windowFrame.position.set(1.38, 1.85, -2.35);
  kitchenGroup.add(windowFrame);
  // Deep winter night sky backing
  addMesh(windowFrame, new THREE.PlaneGeometry(1.42, 1.56), basicMat(0x111e36, false), 0, 0, 0.004, false);
  // Snowy rooftop silhouettes outside window
  addMesh(windowFrame, new THREE.BoxGeometry(0.55, 0.42, 0.01), basicMat(0x1b2842, false), -0.42, -0.52, 0.014, false);
  addMesh(windowFrame, new THREE.BoxGeometry(0.62, 0.54, 0.01), basicMat(0x18233a, false), 0.35, -0.46, 0.014, false);
  addMesh(windowFrame, new THREE.BoxGeometry(0.56, 0.05, 0.01), basicMat(0xdce8f8, false), -0.42, -0.31, 0.020, false);
  addMesh(windowFrame, new THREE.BoxGeometry(0.64, 0.05, 0.01), basicMat(0xdce8f8, false), 0.35, -0.19, 0.020, false);
  // Distant stars
  for (let i = 0; i < 14; i++) {
    addMesh(
      windowFrame,
      new THREE.CircleGeometry(0.015, 8),
      basicMat(0xf8fafc, false),
      -0.58 + ((i * 29) % 116) / 100,
      0.05 + ((i * 19) % 62) / 100,
      0.012,
      false
    );
  }
  // Animated distant night Rosinenbomber gliding across the kitchen window
  const windowPlane = new THREE.Group();
  windowPlane.position.set(-0.4, 0.34, 0.026);
  windowFrame.add(windowPlane);
  addMesh(windowPlane, new THREE.BoxGeometry(0.24, 0.026, 0.008), basicMat(0x94a3b8, false), 0, 0, 0, false);
  addMesh(windowPlane, new THREE.BoxGeometry(0.06, 0.14, 0.008), basicMat(0xcbd5e1, false), 0.02, 0, 0, false);
  const wpRed = addMesh(windowPlane, new THREE.CircleGeometry(0.022, 10), basicMat(0xf43f5e, false), 0.02, 0.075, 0.006, false);
  const wpGreen = addMesh(windowPlane, new THREE.CircleGeometry(0.022, 10), basicMat(0x4ade80, false), 0.02, -0.075, 0.006, false);
  // Window wood frame & cross muntins
  box(windowFrame, 0xede6d8, 0, 0.80, 0.05, 1.56, 0.09, 0.09);
  box(windowFrame, 0xede6d8, 0, -0.80, 0.05, 1.56, 0.09, 0.09);
  box(windowFrame, 0xede6d8, -0.74, 0, 0.05, 0.09, 1.66, 0.09);
  box(windowFrame, 0xede6d8, 0.74, 0, 0.05, 0.09, 1.66, 0.09);
  box(windowFrame, 0xede6d8, 0, 0, 0.05, 0.05, 1.56, 0.06);
  box(windowFrame, 0xede6d8, 0, 0.06, 0.05, 1.44, 0.05, 0.06);

  // Overhead enamel pendant lamp (switches ON in Act 3!)
  const pendantGroup = new THREE.Group();
  pendantGroup.position.set(0.0, 2.85, 0.15);
  kitchenGroup.add(pendantGroup);
  cyl(pendantGroup, 0x1c1f24, 0, 0.55, 0, 0.015, 0.015, 1.1, 8, false);
  addMesh(pendantGroup, new THREE.ConeGeometry(0.28, 0.18, 20), toonMat(0x2e4a44), 0, 0, 0, true);
  const lampBulbMat = new THREE.MeshBasicMaterial({color: 0x475569});
  lampBulbMat.userData.outlineParameters = {visible: false};
  addMesh(pendantGroup, new THREE.SphereGeometry(0.075, 14, 12), lampBulbMat, 0, -0.09, 0, false);
  const lampHaloMat = new THREE.MeshBasicMaterial({color: 0xffe599, transparent: true, opacity: 0.0});
  lampHaloMat.userData.outlineParameters = {visible: false};
  addMesh(pendantGroup, new THREE.SphereGeometry(0.26, 16, 12), lampHaloMat, 0, -0.09, 0, false);

  // Oak Kitchen Table + Chairs
  const tableTopY = 0.84;
  cyl(kitchenGroup, 0x7c5534, 0, tableTopY, 0.15, 1.08, 1.08, 0.07, 28);
  for (const [lx, lz] of [[-0.62, -0.36], [0.62, -0.36], [-0.62, 0.66], [0.62, 0.66]]) {
    cyl(kitchenGroup, 0x5c3d24, lx, tableTopY * 0.5, lz, 0.045, 0.04, tableTopY, 12);
  }
  // Tablecloth runner
  box(kitchenGroup, 0xe8dcc4, 0, tableTopY + 0.039, 0.15, 0.52, 0.01, 1.98, false);

  // Chair on right with white handkerchief drying on it (Act 3)
  const chairRight = new THREE.Group();
  chairRight.position.set(1.18, 0, 0.25);
  chairRight.rotation.y = -0.55;
  kitchenGroup.add(chairRight);
  rbox(chairRight, 0x6b472b, 0, 0.48, 0, 0.48, 0.06, 0.48, 0.02);
  for (const [cx, cz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) {
    box(chairRight, 0x583a22, cx, 0.24, cz, 0.05, 0.48, 0.05);
  }
  box(chairRight, 0x6b472b, 0, 0.82, -0.21, 0.48, 0.66, 0.05);
  const dryingHandkerchief = rbox(chairRight, 0xf8fafc, 0, 0.92, -0.18, 0.34, 0.38, 0.04, 0.02);
  dryingHandkerchief.visible = false;

  // Candlestick + animated flame on table
  const candleGroup = new THREE.Group();
  candleGroup.position.set(-0.02, tableTopY + 0.04, 0.10);
  kitchenGroup.add(candleGroup);
  cyl(candleGroup, 0xb88b3a, 0, 0.02, 0, 0.11, 0.13, 0.04, 16);
  cyl(candleGroup, 0xf6eedb, 0, 0.14, 0, 0.036, 0.040, 0.22, 14);
  const flameOuter = addMesh(candleGroup, new THREE.SphereGeometry(0.038, 12, 10), basicMat(0xff9f1c, false), 0, 0.295, 0, false);
  flameOuter.scale.set(0.75, 1.55, 0.75);
  const flameInner = addMesh(candleGroup, new THREE.SphereGeometry(0.022, 10, 8), basicMat(0xfff3b0, false), 0, 0.285, 0.01, false);
  flameInner.scale.set(0.65, 1.35, 0.65);

  // Soup pot & steaming bowls (Act 1)
  const soupProps = new THREE.Group();
  kitchenGroup.add(soupProps);
  cyl(soupProps, 0x3b5369, -0.44, tableTopY + 0.14, 0.22, 0.18, 0.16, 0.20, 18);
  cyl(soupProps, 0xd8c390, -0.44, tableTopY + 0.23, 0.22, 0.16, 0.16, 0.02, 16, false);
  // Two soup bowls
  for (const [bx, bz] of [[-0.22, -0.26], [0.34, -0.18]]) {
    cyl(soupProps, 0xefe9db, bx, tableTopY + 0.08, bz, 0.14, 0.09, 0.09, 16);
    cyl(soupProps, 0xd4be85, bx, tableTopY + 0.122, bz, 0.12, 0.12, 0.012, 16, false);
  }
  // Steam puffs above soup
  const steamPuffs = [0, 1, 2, 3].map(i =>
    addMesh(soupProps, new THREE.SphereGeometry(0.045, 10, 8), basicMat(0xf8fafc, false, 0.003, 0.45), -0.44, tableTopY + 0.35 + i * 0.1, 0.22, false)
  );

  // Readable Canvas-Textured Ration Card on Table ("LEBENSMITTELKARTE · BERLIN 1948")
  const rationTex = makeCanvasTexture(512, 340, (ctx, w, h) => {
    ctx.fillStyle = '#ead9b7';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#33291f';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#7c2424';
    ctx.fillRect(20, 20, w - 40, 62);
    ctx.fillStyle = '#fdf8ee';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LEBENSMITTELKARTE', w / 2, 61);
    ctx.fillStyle = '#1f242c';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('BERLIN · DEZEMBER 1948', w / 2, 118);
    // Ration coupon grid
    ctx.strokeStyle = '#4a3d30';
    ctx.lineWidth = 3;
    const labels = ['BROT', 'KOHLE', 'MILCH', 'KARTOFFELN'];
    for (let i = 0; i < 4; i++) {
      const gx = 28 + i * 116;
      ctx.strokeRect(gx, 145, 106, 155);
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(labels[i], gx + 53, 182);
      ctx.fillStyle = '#8b2626';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('200g', gx + 53, 240);
      ctx.fillStyle = '#1f242c';
    }
  });
  const rationMat = new THREE.MeshBasicMaterial({map: rationTex});
  rationMat.userData.outlineParameters = {thickness: 0.004, color: [0.06, 0.06, 0.08], alpha: 1.0, visible: true};
  const rationCard = addMesh(kitchenGroup, new THREE.BoxGeometry(0.46, 0.012, 0.30), rationMat, 0.20, tableTopY + 0.048, 0.44, true);
  rationCard.rotation.y = -0.14;

  // Act 3 Table Props: Teacups + Half Chocolate Bar beside Irma's cup
  const act3TableProps = new THREE.Group();
  kitchenGroup.add(act3TableProps);
  cyl(act3TableProps, 0xf5f0e4, -0.18, tableTopY + 0.09, -0.20, 0.075, 0.065, 0.10, 16);
  cyl(act3TableProps, 0xf5f0e4, -0.18, tableTopY + 0.046, -0.20, 0.12, 0.10, 0.016, 16);
  rbox(act3TableProps, 0xd8dee6, 0.14, tableTopY + 0.06, 0.18, 0.18, 0.028, 0.10, 0.008);
  rbox(act3TableProps, 0x4f2c1b, 0.21, tableTopY + 0.062, 0.18, 0.07, 0.025, 0.085, 0.006);
  act3TableProps.visible = false;

  // Kitchen Characters: Mother Irma + Jonas (wearing winter coats indoors!)
  const irmaK = createPuppet({
    id: 'irma',
    skin: 0xe9bc98,
    hair: 0x3b281c,
    coat: 0x6b3a44,
    shirt: 0xf4ebd8,
    pants: 0x2c303a,
    seated: true,
    bunHair: true,
    scarfColor: 0xd8c39b,
    scale: 0.96,
    offset: 0.4,
  });
  irmaK.root.position.set(-0.34, 0, -0.82);
  irmaK.root.rotation.y = 0.16;
  kitchenGroup.add(irmaK.root);

  const jonasK = createPuppet({
    id: 'jonas',
    skin: 0xebc09c,
    hair: 0x5c3e26,
    coat: 0x38506b,
    shirt: 0xeae0cc,
    pants: 0x2a313d,
    seated: true,
    beanieColor: 0x2a3d52,
    scarfColor: 0xb94a3e,
    scale: 0.80,
    offset: 1.7,
  });
  jonasK.root.position.set(0.46, 0, -0.74);
  jonasK.root.rotation.y = -0.24;
  kitchenGroup.add(jonasK.root);

  // =========================================================================
  // SET B: BERLIN-TEMPELHOF AIRFIELD FENCE & ROSINENBOMBER SKY
  // =========================================================================
  const airfieldGroup = new THREE.Group();
  scene.add(airfieldGroup);

  // Snowy frozen meadow ground
  const snowGround = addMesh(
    airfieldGroup,
    new THREE.PlaneGeometry(50, 50),
    toonMat(0xdce6f2, false),
    0, 0, 0, false
  );
  snowGround.rotation.x = -Math.PI / 2;

  // Darker frozen runway beyond fence
  const runway = addMesh(
    airfieldGroup,
    new THREE.PlaneGeometry(46, 16),
    toonMat(0x4e5968, false),
    0, 0.015, -11.5, false
  );
  runway.rotation.x = -Math.PI / 2;
  // Dashed runway centerline
  for (let rx = -16; rx <= 16; rx += 3.2) {
    const dash = addMesh(airfieldGroup, new THREE.PlaneGeometry(1.7, 0.28), basicMat(0xe2e8f0, false), rx, 0.028, -11.0, false);
    dash.rotation.x = -Math.PI / 2;
  }

  // Historic Tempelhof Hangar & Terminal Silhouette in the distance
  const hangarGroup = new THREE.Group();
  hangarGroup.position.set(0, 0, -21);
  airfieldGroup.add(hangarGroup);
  box(hangarGroup, 0x3b485b, 0, 2.2, 0, 24.0, 4.4, 3.0);
  box(hangarGroup, 0x2b3646, 0, 4.6, 0.8, 25.0, 0.45, 4.2);
  // Warm glowing hangar bay windows
  for (let hx = -9; hx <= 9; hx += 3.0) {
    addMesh(hangarGroup, new THREE.PlaneGeometry(1.8, 1.3), basicMat(0xf5cf7a, false), hx, 1.9, 1.54, false);
  }
  // Control tower silhouette
  box(hangarGroup, 0x45546a, 8.5, 4.8, -0.5, 2.2, 4.6, 2.2);
  addMesh(hangarGroup, new THREE.BoxGeometry(2.3, 0.75, 2.3), basicMat(0xfde68a, false), 8.5, 6.2, -0.5, false);

  // Chain-link Airfield Fence (z = -2.2) with readable warning sign!
  const fenceGroup = new THREE.Group();
  fenceGroup.position.set(0, 0, -2.2);
  airfieldGroup.add(fenceGroup);

  const meshTex = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(34, 42, 54, 0.72)';
    ctx.lineWidth = 4;
    const step = 32;
    for (let i = -h; i < w + h; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i - h, h);
      ctx.stroke();
    }
  });
  meshTex.wrapS = meshTex.wrapT = THREE.RepeatWrapping;
  meshTex.repeat.set(14, 2.5);
  const fenceWireMat = new THREE.MeshBasicMaterial({
    map: meshTex,
    transparent: true,
    side: THREE.DoubleSide,
  });
  fenceWireMat.userData.outlineParameters = {visible: false};
  addMesh(fenceGroup, new THREE.PlaneGeometry(24, 2.35), fenceWireMat, 0, 1.25, 0, false);

  for (let fx = -10; fx <= 10; fx += 2.0) {
    cyl(fenceGroup, 0x475569, fx, 1.25, 0, 0.055, 0.055, 2.55, 10);
    // Angled top arm
    const arm = box(fenceGroup, 0x475569, fx, 2.58, -0.14, 0.04, 0.42, 0.04, false);
    arm.rotation.x = -0.65;
  }
  box(fenceGroup, 0x334155, 0, 2.42, 0, 22, 0.05, 0.05, false);
  box(fenceGroup, 0x334155, 0, 0.12, 0, 22, 0.06, 0.06, false);

  // Readable Fence Sign ("FLUGHAFEN TEMPELHOF · SPERRGEBIET")
  const signTex = makeCanvasTexture(512, 240, (ctx, w, h) => {
    ctx.fillStyle = '#f8f4e8';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FLUGHAFEN TEMPELHOF', w / 2, 95);
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText('SPERRGEBIET', w / 2, 168);
  });
  const signMat = new THREE.MeshBasicMaterial({map: signTex});
  signMat.userData.outlineParameters = {thickness: 0.004, color: [0.06, 0.06, 0.08], alpha: 1.0, visible: true};
  addMesh(fenceGroup, new THREE.BoxGeometry(1.08, 0.50, 0.04), signMat, 1.35, 1.62, 0.06, true);

  // Soft snowbanks along fence base
  for (let sx = -7; sx <= 7; sx += 2.8) {
    sphere(airfieldGroup, 0xeef5fc, sx, 0.05, -2.0, 1.4, 0.24, 0.75, false);
  }

  // Winter Clouds (high stylized cel-shaded cloud puffs)
  const cloudsGroup = new THREE.Group();
  airfieldGroup.add(cloudsGroup);
  for (let i = 0; i < 9; i++) {
    const cg = new THREE.Group();
    cg.position.set(-14 + i * 3.6, 8.8 + (i % 3) * 1.1, -16 - (i % 2) * 5);
    sphere(cg, 0xcbd8e6, 0, 0, 0, 2.2, 0.78, 1.1, false);
    sphere(cg, 0xdce6f0, -1.3, -0.15, 0.1, 1.4, 0.62, 0.9, false);
    sphere(cg, 0xdce6f0, 1.4, -0.1, 0.1, 1.5, 0.65, 0.9, false);
    cloudsGroup.add(cg);
  }

  // =========================================================================
  // HERO 4-ENGINE "ROSINENBOMBER" (Douglas C-54 Skymaster)
  // =========================================================================
  const planeGroup = new THREE.Group();
  airfieldGroup.add(planeGroup);

  // Tapered aluminum fuselage (oriented facing +Z toward the camera/fence!)
  const fuselage = cyl(planeGroup, 0xd4dde8, 0, 0, 0, 0.36, 0.42, 3.6, 20);
  fuselage.rotation.x = Math.PI / 2;
  // Rounded nose cone (+Z)
  sphere(planeGroup, 0xd4dde8, 0, -0.02, 1.85, 0.41, 0.39, 0.62);
  // Dark blue cockpit windshield band
  rbox(planeGroup, 0x1e2d40, 0, 0.18, 1.55, 0.54, 0.22, 0.36, 0.06, false);
  // Olive-drab anti-glare nose stripe
  box(planeGroup, 0x3b4d3e, 0, 0.24, 1.82, 0.26, 0.05, 0.45, false);
  // Tail cone (-Z) + vertical fin + horizontal stabilizers
  const tailCone = cyl(planeGroup, 0xc5d0de, 0, 0.04, -2.25, 0.12, 0.36, 1.15, 16);
  tailCone.rotation.x = Math.PI / 2;
  rbox(planeGroup, 0xd4dde8, 0, 0.65, -2.45, 0.10, 1.18, 0.85, 0.03);
  // Red/yellow airlift tail stripe
  box(planeGroup, 0xc8372d, 0, 0.88, -2.45, 0.12, 0.24, 0.78, false);
  rbox(planeGroup, 0xcfd9e6, 0, 0.16, -2.55, 2.25, 0.09, 0.56, 0.03);

  // Main wings (wide 6.8m span)
  rbox(planeGroup, 0xcad5e3, 0, -0.08, 0.28, 6.8, 0.13, 1.05, 0.04);
  // USAF star stripes on wings
  for (const s of [-1, 1]) {
    box(planeGroup, 0x1d3f72, s * 2.15, -0.15, 0.28, 0.68, 0.02, 0.34, false);
    box(planeGroup, 0xffffff, s * 2.15, -0.155, 0.28, 0.58, 0.02, 0.12, false);
  }
  // Wingtip navigation lights (Red left, Green right)
  addMesh(planeGroup, new THREE.SphereGeometry(0.085, 10, 8), basicMat(0xf43f5e, false), -3.42, -0.06, 0.35, false);
  addMesh(planeGroup, new THREE.SphereGeometry(0.085, 10, 8), basicMat(0x4ade80, false), 3.42, -0.06, 0.35, false);

  // 4 Wing-Mounted Engine Nacelles + Spinning Propellers!
  const propellers = [];
  for (const ex of [-2.15, -1.10, 1.10, 2.15]) {
    const nac = cyl(planeGroup, 0x475569, ex, -0.12, 0.82, 0.16, 0.18, 0.68, 14);
    nac.rotation.x = Math.PI / 2;
    const propGroup = new THREE.Group();
    propGroup.position.set(ex, -0.12, 1.20);
    planeGroup.add(propGroup);
    sphere(propGroup, 0x1e293b, 0, 0, 0.03, 0.065, 0.065, 0.09, false);
    // 3 spinning blades + subtle motion blur ring
    for (let b = 0; b < 3; b++) {
      const blade = addMesh(propGroup, new THREE.BoxGeometry(0.055, 0.52, 0.018), basicMat(0x1e242c, false), 0, 0, 0, false);
      blade.rotation.z = (b * Math.PI * 2) / 3;
      blade.position.set(-Math.sin(blade.rotation.z) * 0.24, Math.cos(blade.rotation.z) * 0.24, 0);
    }
    const blurDisc = addMesh(propGroup, new THREE.CircleGeometry(0.48, 20), basicMat(0x94a3b8, false, 0.002, 0.24), 0, 0, 0.01, false);
    void blurDisc;
    propellers.push(propGroup);
  }

  // =========================================================================
  // 12 FLOATING WHITE HANDKERCHIEF PARACHUTES WITH SILVER CHOCOLATE BARS
  // =========================================================================
  const parachuteGroup = new THREE.Group();
  airfieldGroup.add(parachuteGroup);
  const parachutes = [];
  for (let i = 0; i < 12; i++) {
    const pg = new THREE.Group();
    // Billowing white handkerchief canopy (upper hemisphere)
    const canopy = addMesh(
      pg,
      new THREE.SphereGeometry(0.28, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      toonMat(0xf8fafc, true, 0.004),
      0, 0.26, 0, true
    );
    canopy.scale.set(1.05, 0.72, 1.05);
    // 4 taut strings connecting canopy corners to chocolate bar
    for (const [sx, sz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
      const str = addMesh(pg, new THREE.CylinderGeometry(0.006, 0.006, 0.42, 6), basicMat(0x334155, false), sx * 0.5, 0.08, sz * 0.5, false);
      str.rotation.z = sx > 0 ? 0.36 : -0.36;
      str.rotation.x = sz > 0 ? -0.36 : 0.36;
    }
    // Gleaming silver-foil chocolate bar hanging beneath!
    rbox(pg, 0xdce4ee, 0, -0.13, 0, 0.13, 0.042, 0.22, 0.012);
    box(pg, 0x8b2c2c, 0, -0.13, 0, 0.136, 0.046, 0.065, false);
    parachuteGroup.add(pg);
    parachutes.push({
      mesh: pg,
      seedX: -3.2 + (i % 6) * 1.28 + ((i * 17) % 10) * 0.05,
      seedZ: -3.4 + Math.floor(i / 6) * 2.4 + ((i * 13) % 10) * 0.14,
      seedY: 5.4 + (i % 4) * 1.35,
      speed: 0.72 + (i % 3) * 0.14,
      phase: i * 0.91,
    });
  }

  // Falling Winter Snowflakes (strictly decreasing Y!)
  const snowGroup = new THREE.Group();
  airfieldGroup.add(snowGroup);
  const snowflakes = [];
  for (let i = 0; i < 48; i++) {
    const sf = addMesh(
      snowGroup,
      new THREE.SphereGeometry(0.032 + (i % 3) * 0.012, 8, 6),
      basicMat(0xf8fafc, false),
      0, 0, 0, false
    );
    snowflakes.push({
      mesh: sf,
      baseX: ((i * 37) % 90) / 10 - 4.5,
      baseZ: ((i * 29) % 80) / 10 - 5.5,
      seedY: ((i * 23) % 70) / 10,
      speed: 0.65 + (i % 4) * 0.18,
      phase: i * 0.67,
    });
  }

  // Airfield Characters: Jonas, Lotte (with bright red mittens!), and 3 neighborhood kids
  const jonasA = createPuppet({
    id: 'jonas',
    skin: 0xebc09c,
    hair: 0x5c3e26,
    coat: 0x38506b,
    shirt: 0xeae0cc,
    pants: 0x2a313d,
    beanieColor: 0x2a3d52,
    scarfColor: 0xb94a3e,
    mittenColor: 0x2c3c4f,
    scale: 0.82,
    offset: 0.5,
  });
  airfieldGroup.add(jonasA.root);

  const lotteA = createPuppet({
    id: 'lotte',
    skin: 0xf0c5a4,
    hair: 0x8f5b30,
    coat: 0x8c3b46,
    shirt: 0xf7efe0,
    pants: 0x303645,
    longHair: true,
    beanieColor: 0xc2413b,
    scarfColor: 0xe6c87a,
    mittenColor: 0xd62828, // Iconic bright red mittens from the book!
    scale: 0.76,
    offset: 1.9,
  });
  airfieldGroup.add(lotteA.root);

  const bgKids = [
    {x: -2.15, z: -1.35, coat: 0x4d6b53, beanie: 0x384d3c, scale: 0.76, off: 2.3},
    {x: 1.95, z: -1.45, coat: 0x6b563c, beanie: 0x8b3a2b, scale: 0.79, off: 3.1},
    {x: -1.25, z: -1.65, coat: 0x495370, beanie: 0xd9a13b, scale: 0.74, off: 4.2},
  ].map((k, idx) => {
    const p = createPuppet({
      id: `kid_${idx}`,
      coat: k.coat,
      beanieColor: k.beanie,
      scarfColor: 0xd8d0be,
      scale: k.scale,
      offset: k.off,
    });
    p.root.position.set(k.x, 0, k.z);
    p.root.rotation.y = Math.PI; // facing the airfield fence
    airfieldGroup.add(p.root);
    return {puppet: p, baseX: k.x, baseZ: k.z};
  });

  // =========================================================================
  // SET C: INTIMATE POV FOREGROUND HANDS + READABLE CHOCOLATE BAR (Act 2 End)
  // =========================================================================
  const povGroup = new THREE.Group();
  scene.add(povGroup);

  const chocTex = makeCanvasTexture(512, 256, (ctx, w, h) => {
    // Silver foil wrapper + crimson vintage band
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#eef2f7');
    grad.addColorStop(0.5, '#cbd5e1');
    grad.addColorStop(1, '#e2e8f0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(0, 38, w, 180);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 52, w - 36, 152);
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MILCH-SCHOKOLADE', w / 2, 126);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('BERLIN · 1948 · LUFTBRÜCKE', w / 2, 174);
  });
  const chocMat = new THREE.MeshBasicMaterial({map: chocTex});
  chocMat.userData.outlineParameters = {thickness: 0.004, color: [0.06, 0.06, 0.08], alpha: 1.0, visible: true};

  // Left POV Forearm + Hand + Left Chocolate Half
  const povLeft = new THREE.Group();
  povGroup.add(povLeft);
  const lSleeve = capsule(povLeft, 0x38506b, -0.34, -0.32, 0.14, 0.095, 0.42);
  lSleeve.rotation.set(0.55, 0, -0.58);
  rbox(povLeft, 0xebc09c, -0.16, -0.10, 0.02, 0.14, 0.14, 0.09, 0.04);
  // Left half of chocolate bar (exposed brown squares + silver foil)
  rbox(povLeft, 0x4f2c1b, -0.055, -0.04, -0.04, 0.16, 0.036, 0.18, 0.008);
  addMesh(povLeft, new THREE.BoxGeometry(0.14, 0.040, 0.16), chocMat, -0.10, -0.04, -0.04, true);

  // Right POV Forearm + Hand + Right Chocolate Half + White Handkerchief (offered to Lotte!)
  const povRight = new THREE.Group();
  povGroup.add(povRight);
  const rSleeve = capsule(povRight, 0x38506b, 0.34, -0.32, 0.14, 0.095, 0.42);
  rSleeve.rotation.set(0.55, 0, 0.58);
  rbox(povRight, 0xebc09c, 0.16, -0.10, 0.02, 0.14, 0.14, 0.09, 0.04);
  // Right half of chocolate bar
  rbox(povRight, 0x4f2c1b, 0.055, -0.04, -0.04, 0.16, 0.036, 0.18, 0.008);
  addMesh(povRight, new THREE.BoxGeometry(0.14, 0.040, 0.16), chocMat, 0.10, -0.04, -0.04, true);
  // Folded white handkerchief tucked in right hand
  const povTuch = rbox(povRight, 0xf8fafc, 0.18, -0.15, -0.08, 0.18, 0.22, 0.03, 0.015);
  povTuch.rotation.z = -0.25;

  function resize() {
    const w = canvas.clientWidth || 576;
    const h = canvas.clientHeight || 1024;
    if (canvas.width !== w || canvas.height !== h) {
      renderer.setSize(w, h, false);
      effect.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }

  function computeFadeAlpha(sceneKey, time, shownTurn, timeline) {
    // Crisp 0.20s dip-to-black right across actual act cut boundaries (zero lingering black during pause_after!)
    const turns = timeline?.turns ?? [];
    const idx = shownTurn ? turns.findIndex(t => t.id === shownTurn.id) : -1;
    const nextTurn = idx >= 0 && idx + 1 < turns.length ? turns[idx + 1] : null;
    const localFromStart = Math.max(0, time - (shownTurn?.start ?? 0));

    // Fade IN right as Act 2 (airfield_fence) or Act 3 (kitchen_lamp_on) begins
    if ((sceneKey === 'airfield_fence' || sceneKey === 'kitchen_lamp_on') && localFromStart < 0.24) {
      return (1 - smooth01(localFromStart / 0.24)) * 0.92;
    }
    // Fade OUT only in the final 0.20s right before the next act actually starts
    if (
      nextTurn &&
      (nextTurn.scene === 'airfield_fence' || nextTurn.scene === 'kitchen_lamp_on') &&
      time >= nextTurn.start - 0.20 &&
      time < nextTurn.start
    ) {
      return smooth01((time - (nextTurn.start - 0.20)) / 0.20) * 0.92;
    }
    return 0;
  }

  function draw(time, activeTurn, shownTurn, timeline) {
    resize();
    const sceneKey = shownTurn?.scene ?? 'kitchen_blockade';
    const turnStart = shownTurn?.start ?? 0;
    const turnEnd = shownTurn?.end ?? (turnStart + 4);
    const turnDur = Math.max(0.5, turnEnd - turnStart);
    const local = Math.max(0, time - turnStart);
    const prog = Math.max(0, Math.min(1, local / turnDur));

    const inKitchen = sceneKey === 'kitchen_blockade' || sceneKey === 'kitchen_irma' || sceneKey === 'kitchen_lamp_on' || sceneKey === 'kitchen_window_plane';
    const inPovChoc = sceneKey === 'pov_chocolate';
    const inAirfield = !inKitchen;

    kitchenGroup.visible = inKitchen;
    airfieldGroup.visible = inAirfield;
    povGroup.visible = inPovChoc;

    // Subtle organic handheld camera breathing (calm, cinematic, deterministic)
    const swayX = 0.022 * Math.sin(time * 0.85);
    const swayY = 0.016 * Math.cos(time * 1.15);

    if (inKitchen) {
      const isAct3 = sceneKey === 'kitchen_lamp_on' || sceneKey === 'kitchen_window_plane';
      const lampOn = sceneKey === 'kitchen_lamp_on'
        ? smooth01((local - 0.55) / 0.55)
        : (sceneKey === 'kitchen_window_plane' ? 1.0 : 0.0);

      scene.background = new THREE.Color(isAct3 ? 0x261e1a : 0x16141a);
      scene.fog = null;

      // Candle flicker + Act 3 warm golden kitchen lamp transition!
      const flicker = 0.90 + 0.14 * Math.sin(time * 11.3) + 0.07 * Math.cos(time * 17.7);
      flameOuter.scale.set(0.75 * flicker, 1.50 * flicker, 0.75 * flicker);
      flameInner.scale.set(0.62 * flicker, 1.32 * flicker, 0.62 * flicker);
      candleLight.intensity = lerp(3.4 * flicker, 1.1 * flicker, lampOn);
      lampLight.intensity = lampOn * 4.4;
      hemiLight.intensity = lerp(0.55, 1.52, lampOn);
      keyLight.intensity = lerp(0.45, 1.75, lampOn);
      lampBulbMat.color.setHex(lampOn > 0.3 ? 0xfff8d6 : 0x475569);
      lampHaloMat.opacity = lampOn * 0.34;

      soupProps.visible = !isAct3;
      rationCard.visible = !isAct3;
      act3TableProps.visible = isAct3;
      dryingHandkerchief.visible = isAct3;

      // Rising soup steam
      steamPuffs.forEach((p, idx) => {
        const sp = (time * 0.45 + idx * 0.25) % 1.0;
        p.position.set(-0.44 + Math.sin(sp * 5 + idx) * 0.05, tableTopY + 0.26 + sp * 0.42, 0.22);
        p.scale.setScalar(0.65 + sp * 0.9);
      });

      // Distant airplane gliding across the winter window (in front of sky backing at z=0.026)
      const wpProg = (time * 0.085) % 1.0;
      windowPlane.position.set(lerp(-0.56, 0.58, wpProg), 0.30 + Math.sin(wpProg * Math.PI) * 0.08, 0.026);
      const blinkNav = Math.sin(time * 6.5) > 0;
      wpRed.visible = blinkNav;
      wpGreen.visible = blinkNav;

      animatePuppet(irmaK, time, activeTurn, {
        emotion: isAct3 ? 'moved' : 'worried',
        handsOnTable: true,
        lookYaw: isAct3 ? 0.10 : 0.22,
        leanForward: 0.06,
      });
      animatePuppet(jonasK, time, activeTurn, {
        emotion: isAct3 ? 'joyful' : 'neutral',
        handsOnTable: true,
        lookYaw: -0.26,
        leanForward: 0.08,
      });

      // Dynamic continuous camera arcs inside the kitchen (framed cleanly between top HUD & lower subtitles!)
      if (sceneKey === 'kitchen_blockade') {
        // Start across table -> smooth tilt DOWN + dolly toward readable LEBENSMITTELKARTE -> glide back up!
        const dip = Math.sin(smooth01(prog) * Math.PI);
        camera.position.set(
          lerp(-0.15, 0.12, smooth01(prog)) + swayX,
          lerp(1.78, 1.56, dip) + swayY,
          lerp(3.15, 2.38, dip)
        );
        camera.lookAt(
          lerp(0.02, 0.14, dip),
          lerp(1.42, 1.08, dip),
          lerp(-0.45, 0.25, dip)
        );
      } else if (sceneKey === 'kitchen_irma') {
        // Warm push-in + gentle arc around Irma & Jonas by candlelight
        const p = smooth01(prog);
        camera.position.set(lerp(-0.35, -0.08, p) + swayX, lerp(1.76, 1.66, p) + swayY, lerp(2.85, 2.32, p));
        camera.lookAt(lerp(-0.08, -0.16, p), 1.44, -0.70);
      } else if (sceneKey === 'kitchen_lamp_on') {
        // Emotional dolly-in on Irma as the warm golden lamp switches ON!
        const p = smooth01(prog);
        camera.position.set(lerp(0.14, -0.18, p) + swayX, lerp(1.78, 1.64, p) + swayY, lerp(2.92, 2.25, p));
        camera.lookAt(lerp(-0.06, -0.24, p), lerp(1.42, 1.46, p), -0.74);
      } else {
        // kitchen_window_plane: Gentle pull-back & pan toward the starry frosty window + drying handkerchief
        const p = smooth01(prog);
        camera.position.set(lerp(-0.10, 0.34, p) + swayX, lerp(1.72, 1.78, p) + swayY, lerp(2.45, 3.05, p));
        camera.lookAt(lerp(0.18, 0.98, p), lerp(1.48, 1.72, p), lerp(-0.8, -2.1, p));
      }
    } else {
      // =====================================================================
      // AIRFIELD / TEMPELHOF & POV CHOCOLATE SCENES
      // =====================================================================
      scene.background = new THREE.Color(0x9fb4c8);
      scene.fog = new THREE.Fog(0x9fb4c8, 16, 46);
      candleLight.intensity = 0;
      lampLight.intensity = 0;
      hemiLight.intensity = 1.65;
      keyLight.intensity = 1.95;

      // Spin all 4 propellers continuously
      propellers.forEach((pr, i) => {
        pr.rotation.z = time * (26 + i * 1.5);
      });

      // Falling snow (strictly decreasing Y!; hidden in static cover hero so flakes never land on faces)
      snowGroup.visible = sceneKey !== 'cover_hero';
      snowflakes.forEach(s => {
        const span = 6.8;
        const y = ((s.seedY - time * s.speed) % span + span) % span;
        s.mesh.position.set(
          s.baseX + Math.sin(time * 1.2 + s.phase) * 0.25,
          y,
          s.baseZ + Math.cos(time * 0.9 + s.phase) * 0.18
        );
      });

      // Position Jonas & Lotte
      if (inPovChoc) {
        // Lotte stands warmly right in front of the POV camera, framed cleanly below top HUD!
        jonasA.root.visible = false;
        lotteA.root.visible = true;
        lotteA.root.position.set(0.0, 0, -0.65);
        lotteA.root.rotation.y = 0.0;
        animatePuppet(lotteA, time, activeTurn, {
          emotion: 'joyful',
          handsOut: true,
          lookPitch: -0.04,
          coldBreath: false,
        });

        // Camera frames Lotte's smiling face cleanly in the open middle window + centered POV chocolate hands!
        const snap = smooth01((prog - 0.16) / 0.32);
        const offer = smooth01((prog - 0.42) / 0.42);
        camera.position.set(swayX * 0.5, 1.62 + swayY * 0.5, 1.72);
        camera.lookAt(0.0, lerp(1.28, 1.44, offer), -0.65);

        // Attach POV hands cleanly centered in the open mid-lower zone above subtitles!
        povGroup.position.set(camera.position.x, camera.position.y - 0.24, camera.position.z - 0.98);
        povGroup.scale.setScalar(0.84);
        povLeft.position.set(-0.02 - snap * 0.08, -0.02, 0.02);
        povLeft.rotation.z = snap * 0.14;
        povRight.position.set(0.02 + snap * 0.06, 0.0 + offer * 0.09, -offer * 0.28);
        povRight.rotation.x = -offer * 0.16;
        povRight.rotation.z = -snap * 0.12;
      } else {
        jonasA.root.visible = true;
        lotteA.root.visible = true;
        const isCover = sceneKey === 'cover_hero';
        const isOverview = sceneKey === 'history_overview' || sceneKey === 'vocab_card' || sceneKey === 'cta_celebrate';

        if (isCover) {
          // Instagram-safe cover framing: Jonas & Lotte facing forward with full heads cleanly inside y=[480..758] above the title card!
          jonasA.root.position.set(-0.46, 0.28, 0.35);
          jonasA.root.rotation.y = 0.16;
          lotteA.root.position.set(0.46, 0.32, 0.35);
          lotteA.root.rotation.y = -0.16;
          animatePuppet(jonasA, time, null, {emotion: 'joyful', pointUp: true, lookPitch: -0.06});
          animatePuppet(lotteA, time, null, {emotion: 'joyful', waveBoth: true, lookPitch: -0.06});
        } else if (sceneKey === 'airfield_fence') {
          jonasA.root.position.set(-0.46, 0, -1.62);
          jonasA.root.rotation.y = Math.PI + 0.22;
          lotteA.root.position.set(0.42, 0, -1.66);
          lotteA.root.rotation.y = Math.PI - 0.25;
          animatePuppet(jonasA, time, activeTurn, {emotion: 'neutral', gripFence: true, lookYaw: -0.35, coldBreath: true});
          animatePuppet(lotteA, time, activeTurn, {emotion: 'worried', gripFence: true, lookYaw: 0.35, lookPitch: -0.12, coldBreath: true});
        } else if (sceneKey === 'airfield_plane') {
          jonasA.root.position.set(-0.46, 0, -1.62);
          jonasA.root.rotation.y = Math.PI + 0.12;
          lotteA.root.position.set(0.42, 0, -1.66);
          lotteA.root.rotation.y = Math.PI - 0.15;
          animatePuppet(jonasA, time, activeTurn, {emotion: 'joyful', pointUp: true, lookPitch: -0.38, coldBreath: true});
          animatePuppet(lotteA, time, activeTurn, {emotion: 'joyful', waveBoth: true, lookPitch: -0.38, coldBreath: true});
        } else {
          // airfield_drop & overview: kids running & celebrating on the meadow!
          const runT = sceneKey === 'airfield_drop' ? smooth01(prog) : 0.5;
          jonasA.root.position.set(-0.65 + runT * 0.42, 0, -1.05 + runT * 0.85);
          jonasA.root.rotation.y = 0.25;
          lotteA.root.position.set(0.62 - runT * 0.18, 0, -1.25 + runT * 0.65);
          lotteA.root.rotation.y = -0.22;
          animatePuppet(jonasA, time, activeTurn, {emotion: 'joyful', waveBoth: true, walking: sceneKey === 'airfield_drop' ? 0.8 : 0.0, lookPitch: -0.24, coldBreath: true});
          animatePuppet(lotteA, time, activeTurn, {emotion: 'joyful', waveBoth: true, walking: sceneKey === 'airfield_drop' ? 0.6 : 0.0, lookPitch: -0.24, coldBreath: true});
        }

        // Background kids waving at the sky
        bgKids.forEach(({puppet, baseX, baseZ}, i) => {
          puppet.root.position.set(baseX, 0, baseZ);
          animatePuppet(puppet, time, null, {
            emotion: 'joyful',
            waveBoth: sceneKey !== 'airfield_fence',
            gripFence: sceneKey === 'airfield_fence',
            lookPitch: -0.28,
            coldBreath: true,
          });
        });

        // Position Hero 4-Engine Rosinenbomber + Wing Wiggle!
        if (sceneKey === 'airfield_fence') {
          planeGroup.visible = true;
          planeGroup.position.set(-3.5 + prog * 1.4, 7.6, -26 + prog * 5.0);
          planeGroup.rotation.set(0.08, 0.25, 0.04);
        } else if (sceneKey === 'airfield_plane') {
          planeGroup.visible = true;
          const p = smooth01(prog);
          // Dramatic low pass + iconic wing-wiggle ("Onkel Wackelflügel"!) cleanly above the fence top bar!
          planeGroup.position.set(lerp(-1.8, 0.6, p), lerp(7.2, 5.7, p), lerp(-18.0, -6.2, p));
          const wiggle = Math.sin(prog * Math.PI * 4.0) * 0.36;
          planeGroup.rotation.set(0.10, lerp(0.18, -0.08, p), wiggle);
        } else if (sceneKey === 'airfield_drop') {
          planeGroup.visible = true;
          const p = smooth01(prog);
          planeGroup.position.set(lerp(0.5, 4.2, p), lerp(4.9, 6.2, p), lerp(-5.8, -1.2, p));
          planeGroup.rotation.set(0.05, -0.28, -0.18);
        } else if (isCover) {
          planeGroup.visible = true;
          planeGroup.position.set(0.0, 5.4, -9.2);
          planeGroup.rotation.set(0.10, 0.10, 0.24);
        } else {
          // Gentle scenic circle in background during history/vocab/CTA
          planeGroup.visible = true;
          const ang = time * 0.22;
          planeGroup.position.set(Math.sin(ang) * 5.5, 5.8 + Math.cos(ang * 2) * 0.3, -12.0 + Math.cos(ang) * 2.5);
          planeGroup.rotation.set(0.06, Math.cos(ang) * 0.35, -Math.cos(ang) * 0.22);
        }

        // Parachutes visibility & gentle floating descent (strictly decreasing Y!)
        const showChutes = sceneKey === 'airfield_drop' || isOverview || isCover;
        parachuteGroup.visible = showChutes;
        if (showChutes) {
          parachutes.forEach((ch, idx) => {
            if (isCover) {
              ch.mesh.position.set(-2.6 + (idx % 6) * 1.05, 2.3 + Math.floor(idx / 6) * 1.65, -3.5 + (idx % 3) * 0.9);
              ch.mesh.rotation.z = Math.sin(idx * 1.4) * 0.14;
            } else {
              const span = 6.2;
              const y = 0.45 + (((ch.seedY - time * ch.speed) % span) + span) % span;
              ch.mesh.position.set(
                ch.seedX + Math.sin(time * 1.45 + ch.phase) * 0.36,
                y,
                ch.seedZ + Math.cos(time * 1.1 + ch.phase) * 0.22
              );
              ch.mesh.rotation.z = Math.cos(time * 1.45 + ch.phase) * 0.18;
            }
          });
        }

        // Dynamic Camera Choreography for Airfield Scenes!
        if (isCover) {
          camera.position.set(0, 1.55, 4.35);
          camera.lookAt(0, 1.02, -1.5);
        } else if (sceneKey === 'airfield_fence') {
          // Over-the-shoulder POV behind Jonas & Lotte gripping the fence, looking into misty airfield
          const p = smooth01(prog);
          camera.position.set(lerp(-0.95, 0.22, p) + swayX, lerp(1.42, 1.48, p) + swayY, lerp(0.55, 0.25, p));
          camera.lookAt(lerp(0.25, 0.45, p), lerp(1.36, 1.65, p), -6.5);
        } else if (sceneKey === 'airfield_plane') {
          // Dramatic crane-up & sky-pan tracking the wing-wiggling Rosinenbomber!
          const p = smooth01(prog);
          camera.position.set(lerp(-0.65, 0.35, p) + swayX, lerp(1.22, 1.52, p) + swayY, lerp(0.75, 1.35, p));
          camera.lookAt(
            lerp(-0.2, planeGroup.position.x * 0.55, p),
            lerp(1.75, 4.65, p),
            lerp(-4.0, -9.5, p)
          );
        } else if (sceneKey === 'airfield_drop') {
          // Smooth tracking tilt-down following the floating white handkerchief parachutes to the kids!
          const p = smooth01(prog);
          camera.position.set(lerp(0.55, -0.35, p) + swayX, lerp(2.10, 1.58, p) + swayY, lerp(3.45, 2.85, p));
          camera.lookAt(lerp(0.1, -0.05, p), lerp(3.35, 1.35, p), lerp(-2.6, -0.8, p));
        } else if (sceneKey === 'history_overview' || sceneKey === 'cta_celebrate') {
          // Frame Jonas, Lotte & waving kids cleanly in the OPEN UPPER-MIDDLE band ABOVE the History/CTA cards!
          const orbit = Math.sin(time * 0.28) * 0.85;
          camera.position.set(orbit, 2.15 + Math.cos(time * 0.35) * 0.08, 3.85);
          camera.lookAt(0, 0.65, -1.6);
        } else {
          // vocab_card: Tilt gently skyward so the Rosinenbomber & white parachutes glide cleanly in the open sky above the Vocab card!
          const orbit = Math.sin(time * 0.24) * 0.95;
          camera.position.set(orbit, 1.95 + Math.cos(time * 0.32) * 0.08, 4.45);
          camera.lookAt(0, 2.75, -6.2);
        }
      }
    }

    effect.render(scene, camera);

    return {
      sceneKey,
      fadeAlpha: computeFadeAlpha(sceneKey, time, shownTurn, timeline),
    };
  }

  return {draw};
}
