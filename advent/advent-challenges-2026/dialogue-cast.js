import * as T from "three";

const PRESETS = {
  "examiner-m": { palette: [0xbd825e, 0x29202a, 0x245475, 0x9ac4d6], gender: "m", glasses: true, hairStyle: "short" },
  "candidate-f": { palette: [0xe0aa80, 0x54382a, 0xa4463d, 0xf2ba82], gender: "f", glasses: false, hairStyle: "bun" },
  "accueil-tools": { palette: [0xc98e6b, 0x231d1b, 0x2d604b, 0xd9e6dc], gender: "m", glasses: false, hairStyle: "short" },
  "candidate-ochre": { palette: [0xe5b48d, 0x4a2e20, 0xb86b2b, 0xf7dfbe], gender: "f", glasses: false, hairStyle: "bob" },
  "ami-m": { palette: [0xd49b78, 0x3b281e, 0x7c3238, 0xf0d2c2], gender: "m", glasses: false, hairStyle: "parted" },
  "candidate-blue": { palette: [0xe0aa80, 0x2a1f1d, 0x355c7d, 0xdbe9f4], gender: "f", glasses: true, hairStyle: "bun" },
  "partnerin-f": { palette: [0xe6b694, 0x5c3828, 0x7b3b5e, 0xf5d6e6], gender: "f", glasses: true, hairStyle: "bob" },
  "du-f": { palette: [0xdba37c, 0x261e24, 0x2c6b63, 0xccebe4], gender: "f", glasses: false, hairStyle: "bun" },
  "accueil-chalet": { palette: [0xc58c68, 0x2b211e, 0x295668, 0xbadce8], gender: "m", glasses: false, hairStyle: "parted" },
  "candidate-winter": { palette: [0xe2ae86, 0x4f3324, 0xa4413c, 0xf5cbb0], gender: "f", glasses: false, hairStyle: "bob" },
};

export function resolvePreset(spec, fallback) {
  if (typeof spec === "string" && PRESETS[spec]) return PRESETS[spec];
  if (Array.isArray(spec)) return { ...PRESETS[fallback], palette: spec };
  return PRESETS[fallback];
}

export function person(scene, x, spec, direction, {depth = -.54, scale = 1, refined = false} = {}) {
  const cfg = resolvePreset(spec, direction === 1 ? "examiner-m" : "candidate-f");
  const root = new T.Group();
  scene.add(root);
  root.position.set(x, 0, depth);
  root.scale.setScalar(scale);
  root.rotation.y = direction * .22;
  const head = new T.Group();
  head.position.y = 1.99;
  root.add(head);
  const mat = color => new T.MeshStandardMaterial({color, roughness: .8});
  const sphere = new T.SphereGeometry(1, 24, 16);
  function ell(parent, x, y, z, w, h, d, color) {
    const obj = new T.Mesh(sphere, mat(color));
    obj.position.set(x,y,z);
    obj.scale.set(w,h,d);
    parent.add(obj);
    return obj;
  }
  const [skin, hair, shirt, collar] = cfg.palette;
  if (scale > 1) {
    ell(root,0,.72,0,.29,.43,.20,shirt);
    for (const sign of [-1,1]) ell(root,sign*.15,.35,0,.14,.42,.16,0x293941);
  }
  ell(root,0,1.18,0,.37,.56,.24,shirt);
  ell(root,0,1.66,0,.12,.17,.13,skin);
  if (!refined) ell(root,0,1.61,.045,.23,.087,.20,collar);
  else {
    for (const sign of [-1,1]) {
      const lapel = ell(root,sign*.096,1.53,.174,.059,.14,.048,collar);
      lapel.rotation.z = sign*.39;
      ell(root,sign*.29,1.44,.015,.11,.14,.14,shirt);
    }
    for (const y of [1.33,1.19,1.05]) ell(root,0,y,.242,.017,.017,.011,collar);
  }
  ell(head,0,0,0,.276,.331,.24,skin);
  ell(head,0,.17,-.05,.284,.205,.239,hair);
  ell(head,-direction*.092,.183,.127,.178,.081,.128,hair).rotation.z = direction * .26;
  if (refined) {
    if (cfg.gender === "f") {
      if (cfg.hairStyle === "bob") {
        for (const sign of [-1,1]) ell(head,sign*.245,-.03,-.02,.082,.22,.16,hair);
        ell(head,0,.04,-.17,.25,.24,.12,hair);
      } else {
        for (const sign of [-1,1]) ell(head,sign*.222,.045,-.045,.070,.17,.14,hair);
        ell(head,-.083,.251,-.16,.19,.115,.13,hair);
      }
    } else if (cfg.hairStyle === "parted") {
      ell(head,direction*.09,.21,.08,.19,.075,.14,hair).rotation.z = -direction * .18;
    }
    if (cfg.glasses) {
      const bridge = new T.Mesh(new T.CapsuleGeometry(.008,.075,4,8),mat(0x342f3d));
      bridge.rotation.z=Math.PI/2; bridge.position.set(0,.046,.258); head.add(bridge);
      for (const sign of [-1,1]) {
        const rim = new T.Mesh(new T.TorusGeometry(.070,.009,8,26),mat(0x342f3d));
        rim.position.set(sign*.104,.045,.247); rim.scale.y=.74; head.add(rim);
      }
    }
  }
  for (const sign of [-1,1]) {
    ell(head,sign*.258,-.015,.002,.058,.079,.049,skin);
    ell(head,sign*.10,.046,.224,.057,refined ? .025 : .036,.022,0xfff8ef);
    ell(head,sign*.099+direction*.012,.044,.243,.027,refined ? .022 : .028,.012,0x272032);
    ell(head,sign*.101,.106,.219,.054,.014,.017,hair).rotation.z = sign*.13;
  }
  ell(head,0,-.013,.231,.044,.068,.064,skin);
  const mouth = ell(head,0,-.12,.223,.078,.014,.026,0x572a36);
  const teeth = ell(head,0,-.114,.246,.059,.009,.009,0xffeee0);
  const arm = new T.Group();
  arm.position.set(direction*.30,1.45,.02);
  root.add(arm);
  ell(arm,0,-.17,.063,.112,.23,.12,shirt);
  ell(arm,0,-.30,.17,.092,.13,.105,skin);
  ell(root,-direction*.32,1.20,.04,.10,.26,.12,shirt);
  return (phase, opening, active) => {
    const a=phase*2*Math.PI;
    root.position.y=(scale > 1 ? -.22 : 0)+.015*Math.sin(a+direction);
    head.rotation.z=direction*(.037+(refined ? .027 : .042)*Math.sin(a));
    head.rotation.y=direction*(active ? .08 : .20);
    head.rotation.x=(active ? .065 : .033)*Math.cos(a);
    arm.rotation.x=active ? -.25-.29*(1+Math.sin(a)) : -.20;
    mouth.scale.y=.010+opening*.041;
    mouth.scale.x=.078-opening*.017;
    teeth.visible=opening>.23;
  };
}
