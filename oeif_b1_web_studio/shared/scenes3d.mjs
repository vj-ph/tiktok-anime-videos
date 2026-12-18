import * as THREE from '../three/three.module.js';

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class Studio3DBackground {
  constructor(canvas, width, height) {
    this.width = width;
    this.height = height;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    this.scenes = {
      studio: this._buildStudioScene(),
      exam_studio: this._buildExamStudioScene(),
      cafe: this._buildCafeScene(),
      park: this._buildParkScene(),
      livingroom: this._buildLivingRoomScene(),
    };
  }

  _buildStudioScene() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f4efe6');
    scene.fog = new THREE.Fog('#f4efe6', 12, 30);

    const hemi = new THREE.HemisphereLight('#fff8eb', '#c8d6cc', 1.3);
    scene.add(hemi);
    const key = new THREE.DirectionalLight('#fff2d6', 1.6);
    key.position.set(5, 8, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#7bb3a2', 0.9);
    rim.position.set(-6, 4, -5);
    scene.add(rim);

    // Architectural floating paper-cut panels (inspired by Austrian editorial + Lemo-Opuscar)
    const palette = ['#2c6e5c', '#d86c4f', '#e5b869', '#3a5a58', '#d9e5dc', '#f0d9b5'];
    const cards = [];
    const rand = seededRand(42);
    for (let i = 0; i < 18; i++) {
      const w = 1.1 + rand() * 1.4;
      const h = 0.7 + rand() * 1.0;
      const geo = new THREE.BoxGeometry(w, h, 0.08);
      const mat = new THREE.MeshStandardMaterial({
        color: palette[i % palette.length],
        roughness: 0.42,
        metalness: 0.06,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const angle = (i / 18) * Math.PI * 2;
      const rad = 3.2 + rand() * 3.8;
      mesh.position.set(Math.cos(angle) * rad, (rand() - 0.5) * 3.4, -2.5 - rand() * 5.0);
      mesh.rotation.set((rand() - 0.5) * 0.4, (rand() - 0.5) * 0.6, (rand() - 0.5) * 0.3);
      scene.add(mesh);
      cards.push({
        mesh,
        baseY: mesh.position.y,
        baseRotY: mesh.rotation.y,
        speed: 0.4 + rand() * 0.6,
        phase: rand() * Math.PI * 2,
      });
    }

    // Soft golden dust particles
    const pts = [];
    for (let i = 0; i < 70; i++) {
      pts.push((rand() - 0.5) * 14, (rand() - 0.5) * 8, -1 - rand() * 9);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const pMat = new THREE.PointsMaterial({ color: '#d89b3c', size: 0.09, transparent: true, opacity: 0.55 });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    return {
      scene,
      update: (t, camera) => {
        camera.position.set(Math.sin(t * 0.25) * 0.6, Math.cos(t * 0.2) * 0.25, 6.2);
        camera.lookAt(0, 0, -2);
        for (const c of cards) {
          c.mesh.position.y = c.baseY + Math.sin(t * c.speed + c.phase) * 0.22;
          c.mesh.rotation.y = c.baseRotY + Math.sin(t * c.speed * 0.7 + c.phase) * 0.14;
        }
        particles.rotation.y = t * 0.03;
      },
    };
  }

  /**
   * Warm anime-editorial Austrian Language Studio matched to Prüferin's Live2D palette
   * (ivory plaster, warm oak acoustic slats, sunlit Viennese window + angled light beams,
   * tidy bookshelves, wall clock, potted greenery, and foreground studio desk with mic & teacup).
   */
  _buildExamStudioScene() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f4ede1');
    scene.fog = new THREE.Fog('#f4ede1', 12, 28);

    // Soft warm studio daylight matching Live2D cel shading
    scene.add(new THREE.HemisphereLight('#fffaf0', '#c7baa8', 1.42));
    const sun = new THREE.DirectionalLight('#ffe4b8', 1.75);
    sun.position.set(-4.5, 8.0, 5.5);
    scene.add(sun);
    const fill = new THREE.DirectionalLight('#b7d1cc', 0.65);
    fill.position.set(6.0, 4.0, 4.0);
    scene.add(fill);

    // Soft warm cream plaster back wall + subtle wainscoting
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 13),
      new THREE.MeshStandardMaterial({ color: '#f2eadc', roughness: 0.9 })
    );
    wall.position.set(0, 2.0, -5.6);
    scene.add(wall);

    const wainscot = new THREE.Mesh(
      new THREE.BoxGeometry(26, 2.2, 0.08),
      new THREE.MeshStandardMaterial({ color: '#e3dacb', roughness: 0.85 })
    );
    wainscot.position.set(0, -1.2, -5.52);
    scene.add(wainscot);

    // Warm oak vertical acoustic slats on the right studio backdrop (frames Live2D Prüferin cleanly!)
    const slatMat = new THREE.MeshStandardMaterial({ color: '#c49668', roughness: 0.68 });
    const slatBack = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 7.6, 0.06),
      new THREE.MeshStandardMaterial({ color: '#2b3d4a', roughness: 0.85 })
    );
    slatBack.position.set(3.9, 1.8, -5.52);
    scene.add(slatBack);
    for (let i = 0; i < 16; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.16, 7.5, 0.14), slatMat);
      slat.position.set(1.78 + i * 0.285, 1.8, -5.45);
      scene.add(slat);
    }

    // Tall sunlit Viennese window on left-center with warm golden daylight & subtle foliage outside
    const winGroup = new THREE.Group();
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 5.2),
      new THREE.MeshBasicMaterial({ color: '#fff5d9' })
    );
    winGroup.add(sky);
    const wFrameMat = new THREE.MeshStandardMaterial({ color: '#f8f4ec', roughness: 0.5 });
    const wBars = [
      [4.7, 0.18, 0.18, 0, 2.6],
      [4.7, 0.22, 0.24, 0, -2.6],
      [0.18, 5.3, 0.18, -2.28, 0],
      [0.18, 5.3, 0.18, 2.28, 0],
      [0.11, 5.2, 0.12, 0, 0],
      [4.4, 0.11, 0.12, 0, 0.5],
      [4.4, 0.11, 0.12, 0, -1.0],
    ];
    for (const [w, h, d, x, y] of wBars) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wFrameMat);
      m.position.set(x, y, 0.08);
      winGroup.add(m);
    }
    winGroup.position.set(-2.2, 2.1, -5.4);
    scene.add(winGroup);

    // Soft stylized greenery swaying outside the window
    const rand = seededRand(707);
    const leaves = [];
    const foliageCols = ['#7fa378', '#98b88a', '#648a62'];
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.45 + rand() * 0.35, 1),
        new THREE.MeshStandardMaterial({ color: foliageCols[i % 3], roughness: 0.85 })
      );
      m.position.set(-4.0 + rand() * 3.6, 0.6 + rand() * 3.2, -5.9 - rand() * 1.0);
      scene.add(m);
      leaves.push({ m, x: m.position.x, phase: rand() * 6 });
    }

    // Translucent warm diagonal sunbeam shafts across the studio
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#ffefc7',
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam1 = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 8.5), beamMat);
    beam1.position.set(-1.3, 1.4, -3.5);
    beam1.rotation.z = -0.34;
    scene.add(beam1);
    const beam2 = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 8.2), beamMat);
    beam2.position.set(0.5, 1.1, -3.2);
    beam2.rotation.z = -0.34;
    scene.add(beam2);

    // Minimalist floating oak shelves + neat German course binders & small ceramic vase
    const shelfMat = new THREE.MeshStandardMaterial({ color: '#b8885a', roughness: 0.6 });
    for (const sy of [1.2, 2.45]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.48), shelfMat);
      sh.position.set(-5.6, sy, -5.18);
      scene.add(sh);
    }
    const binderCols = ['#2a3d52', '#3a6b5c', '#c86c49', '#d9b578', '#4d6473'];
    for (let b = 0; b < 8; b++) {
      const bh = 0.56 + (b % 3) * 0.1;
      const bk = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, bh, 0.34),
        new THREE.MeshStandardMaterial({ color: binderCols[b % binderCols.length], roughness: 0.55 })
      );
      bk.position.set(-6.55 + b * 0.25, 1.25 + bh / 2, -5.12);
      scene.add(bk);
    }

    // Clean round wall clock between window and slats (subtle studio realism)
    const clockRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.08, 28),
      new THREE.MeshStandardMaterial({ color: '#2b3d4a', roughness: 0.4 })
    );
    clockRim.rotation.x = Math.PI / 2;
    clockRim.position.set(0.75, 2.85, -5.48);
    scene.add(clockRim);
    const clockFace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.4, 0.09, 28),
      new THREE.MeshBasicMaterial({ color: '#fffcf5' })
    );
    clockFace.rotation.x = Math.PI / 2;
    clockFace.position.set(0.75, 2.85, -5.46);
    scene.add(clockFace);
    const hourHand = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.22, 0.02),
      new THREE.MeshBasicMaterial({ color: '#2b3d4a' })
    );
    hourHand.position.set(0.75, 2.94, -5.4);
    scene.add(hourHand);
    const minHand = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.03, 0.02),
      new THREE.MeshBasicMaterial({ color: '#c86c49' })
    );
    minHand.position.set(0.86, 2.85, -5.39);
    scene.add(minHand);

    // Tall potted sage indoor plant near right edge
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.34, 0.72, 18),
      new THREE.MeshStandardMaterial({ color: '#e5ddd0', roughness: 0.65 })
    );
    pot.position.set(5.6, -1.0, -4.1);
    scene.add(pot);
    for (let i = 0; i < 8; i++) {
      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 10, 8),
        new THREE.MeshStandardMaterial({ color: i % 2 ? '#4d7f63' : '#65967a', roughness: 0.72 })
      );
      leaf.scale.set(0.65, 1.45, 0.45);
      const a = (i / 8) * Math.PI * 2;
      leaf.position.set(5.6 + Math.cos(a) * 0.34, -0.22 + (i % 3) * 0.26, -4.1 + Math.sin(a) * 0.3);
      leaf.rotation.z = Math.cos(a) * 0.32;
      scene.add(leaf);
    }

    // Warm oak foreground examiner studio desk (frames bottom edge cleanly!)
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 0.28, 2.4),
      new THREE.MeshStandardMaterial({ color: '#c4986a', roughness: 0.52 })
    );
    desk.position.set(0, -1.78, -0.7);
    scene.add(desk);

    // Sleek tabletop studio condenser mic + warm ceramic teacup on right side of desk
    const micBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.2, 0.05, 18),
      new THREE.MeshStandardMaterial({ color: '#2b3d4a', metalness: 0.4, roughness: 0.4 })
    );
    micBase.position.set(1.55, -1.62, -0.45);
    scene.add(micBase);
    const micStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.38, 12),
      new THREE.MeshStandardMaterial({ color: '#475966', metalness: 0.5, roughness: 0.35 })
    );
    micStem.position.set(1.55, -1.42, -0.45);
    scene.add(micStem);
    const micHead = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.08, 0.14, 8, 14),
      new THREE.MeshStandardMaterial({ color: '#cfd6dc', metalness: 0.55, roughness: 0.3 })
    );
    micHead.position.set(1.55, -1.16, -0.45);
    micHead.rotation.z = 0.22;
    scene.add(micHead);

    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.12, 0.24, 18),
      new THREE.MeshStandardMaterial({ color: '#f9f5ee', roughness: 0.28 })
    );
    cup.position.set(3.55, -1.52, -0.42);
    scene.add(cup);

    // Soft sunlit floating dust motes
    const motes = [];
    for (let i = 0; i < 48; i++) {
      motes.push((rand() - 0.5) * 11, (rand() - 0.1) * 5.2, -1.2 - rand() * 4.2);
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.Float32BufferAttribute(motes, 3));
    const dust = new THREE.Points(
      mGeo,
      new THREE.PointsMaterial({ color: '#ffdf9e', size: 0.068, transparent: true, opacity: 0.58 })
    );
    scene.add(dust);

    return {
      scene,
      update: (t, camera) => {
        camera.position.set(Math.sin(t * 0.18) * 0.18, 0.34 + Math.cos(t * 0.15) * 0.05, 5.35);
        camera.lookAt(0, 0.16, -2.8);
        for (const l of leaves) {
          l.m.position.x = l.x + Math.sin(t * 0.65 + l.phase) * 0.1;
        }
        beam1.material.opacity = 0.14 + 0.03 * Math.sin(t * 0.45);
        dust.position.y = Math.sin(t * 0.35) * 0.14;
      },
    };
  }

  _buildCafeScene() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f6e7cf');
    scene.fog = new THREE.Fog('#f6e7cf', 10, 26);

    scene.add(new THREE.HemisphereLight('#fff5e0', '#b88b5a', 1.35));
    const sun = new THREE.DirectionalLight('#ffd794', 2.0);
    sun.position.set(4, 7, 4);
    scene.add(sun);

    // Back wall
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 12),
      new THREE.MeshStandardMaterial({ color: '#e9d5b8', roughness: 0.85 })
    );
    wall.position.set(0, 2.2, -5.5);
    scene.add(wall);

    // Warm sunlit café window frame
    const winGroup = new THREE.Group();
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(5.8, 4.4),
      new THREE.MeshBasicMaterial({ color: '#fff2cc' })
    );
    winGroup.add(glass);
    const frameMat = new THREE.MeshStandardMaterial({ color: '#7b4e2d', roughness: 0.65 });
    const bars = [
      [6.1, 0.22, 0.18, 0, 2.2],
      [6.1, 0.22, 0.18, 0, -2.2],
      [0.22, 4.6, 0.18, -2.95, 0],
      [0.22, 4.6, 0.18, 2.95, 0],
      [0.14, 4.4, 0.14, 0, 0],
      [5.8, 0.14, 0.14, 0, 0.3],
    ];
    for (const [w, h, d, x, y] of bars) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
      m.position.set(x, y, 0.08);
      winGroup.add(m);
    }
    winGroup.position.set(0, 2.2, -5.35);
    scene.add(winGroup);

    // Autumn foliage silhouettes outside window
    const leafColors = ['#e08e36', '#c85a32', '#eab74d'];
    const rand = seededRand(101);
    const outsideLeaves = [];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.45 + rand() * 0.45, 1),
        new THREE.MeshStandardMaterial({ color: leafColors[i % 3], roughness: 0.8 })
      );
      m.position.set((rand() - 0.5) * 5.2, 1.0 + rand() * 3.0, -5.8 - rand() * 1.2);
      scene.add(m);
      outsideLeaves.push({ m, x: m.position.x, phase: rand() * 6 });
    }

    // Bookshelf on left wall
    const shelf = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 4.2, 0.5),
      new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.75 })
    );
    shelf.position.set(-5.0, 1.4, -5.1);
    scene.add(shelf);
    const bookColors = ['#2c6e5c', '#c85a32', '#3a5a8c', '#d89b3c', '#7c4d6b'];
    for (let row = 0; row < 3; row++) {
      for (let b = 0; b < 7; b++) {
        const bh = 0.55 + rand() * 0.28;
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, bh, 0.36),
          new THREE.MeshStandardMaterial({ color: bookColors[(row * 7 + b) % bookColors.length], roughness: 0.6 })
        );
        book.position.set(-5.95 + b * 0.31, 0.4 + row * 1.15 + bh / 2, -4.92);
        scene.add(book);
      }
    }

    // Potted plant on right
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.32, 0.7, 16),
      new THREE.MeshStandardMaterial({ color: '#c46a47', roughness: 0.7 })
    );
    pot.position.set(4.8, -0.8, -4.2);
    scene.add(pot);
    for (let i = 0; i < 7; i++) {
      const frond = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 10, 8),
        new THREE.MeshStandardMaterial({ color: i % 2 ? '#3d7a52' : '#4f9164', roughness: 0.7 })
      );
      frond.scale.set(0.7, 1.5, 0.5);
      const a = (i / 7) * Math.PI * 2;
      frond.position.set(4.8 + Math.cos(a) * 0.35, -0.05 + (i % 3) * 0.25, -4.2 + Math.sin(a) * 0.3);
      frond.rotation.z = Math.cos(a) * 0.35;
      scene.add(frond);
    }

    // Warm wooden foreground table with 2 ceramic coffee mugs + notebook
    const table = new THREE.Mesh(
      new THREE.BoxGeometry(9.0, 0.32, 2.8),
      new THREE.MeshStandardMaterial({ color: '#a86b3c', roughness: 0.55 })
    );
    table.position.set(0, -1.65, -0.8);
    scene.add(table);

    const mug1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.16, 0.34, 18),
      new THREE.MeshStandardMaterial({ color: '#f7f3eb', roughness: 0.3 })
    );
    mug1.position.set(-0.9, -1.32, -0.5);
    scene.add(mug1);

    const mug2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.16, 0.34, 18),
      new THREE.MeshStandardMaterial({ color: '#2f6d63', roughness: 0.3 })
    );
    mug2.position.set(0.95, -1.32, -0.45);
    scene.add(mug2);

    const notebook = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.06, 0.62),
      new THREE.MeshStandardMaterial({ color: '#fcf8ef', roughness: 0.7 })
    );
    notebook.position.set(0.02, -1.46, -0.55);
    notebook.rotation.y = 0.14;
    scene.add(notebook);

    // Floating sunlit dust motes
    const motes = [];
    for (let i = 0; i < 55; i++) {
      motes.push((rand() - 0.5) * 10, (rand() - 0.2) * 5, -1 - rand() * 4);
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.Float32BufferAttribute(motes, 3));
    const dust = new THREE.Points(
      mGeo,
      new THREE.PointsMaterial({ color: '#ffe5a3', size: 0.075, transparent: true, opacity: 0.6 })
    );
    scene.add(dust);

    return {
      scene,
      update: (t, camera) => {
        camera.position.set(Math.sin(t * 0.22) * 0.22, 0.35 + Math.cos(t * 0.18) * 0.08, 5.2);
        camera.lookAt(0, 0.1, -2.5);
        for (const l of outsideLeaves) {
          l.m.position.x = l.x + Math.sin(t * 0.7 + l.phase) * 0.12;
        }
        dust.position.y = Math.sin(t * 0.4) * 0.15;
      },
    };
  }

  _buildParkScene() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#dbeaf0');
    scene.fog = new THREE.Fog('#e8dfd1', 9, 28);

    scene.add(new THREE.HemisphereLight('#fff7e6', '#6b7e53', 1.35));
    const sun = new THREE.DirectionalLight('#ffdf9e', 1.9);
    sun.position.set(-5, 9, 5);
    scene.add(sun);

    // Rolling grassy hills
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 26),
      new THREE.MeshStandardMaterial({ color: '#83a167', roughness: 0.9 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -1.8, -6);
    scene.add(ground);

    // Park footpath
    const pathMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 22),
      new THREE.MeshStandardMaterial({ color: '#d8cbb4', roughness: 0.95 })
    );
    pathMesh.rotation.x = -Math.PI / 2;
    pathMesh.position.set(0, -1.78, -6);
    scene.add(pathMesh);

    // Stylized autumn trees
    const rand = seededRand(202);
    const canopyCols = ['#d97b38', '#e5a93c', '#b84f32', '#6d9452'];
    const treePositions = [
      [-5.2, -5.0, 1.2], [-3.0, -7.8, 1.35], [3.6, -7.2, 1.25], [5.4, -4.6, 1.15],
      [-7.2, -8.5, 1.4], [0.4, -10.5, 1.5], [7.0, -8.0, 1.3],
    ];
    for (let i = 0; i < treePositions.length; i++) {
      const [tx, tz, sc] = treePositions[i];
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18 * sc, 0.28 * sc, 2.8 * sc, 8),
        new THREE.MeshStandardMaterial({ color: '#6b472e', roughness: 0.85 })
      );
      trunk.position.set(tx, -1.8 + 1.4 * sc, tz);
      scene.add(trunk);
      const crown = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.35 * sc, 1),
        new THREE.MeshStandardMaterial({ color: canopyCols[i % canopyCols.length], roughness: 0.78 })
      );
      crown.position.set(tx, -1.8 + 3.1 * sc, tz);
      scene.add(crown);
    }

    // Wooden park bench behind the speakers
    const benchMat = new THREE.MeshStandardMaterial({ color: '#8f5932', roughness: 0.7 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, 0.75), benchMat);
    seat.position.set(0, -1.0, -2.5);
    scene.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.7, 0.12), benchMat);
    back.position.set(0, -0.45, -2.85);
    scene.add(back);

    // Gently falling autumn leaves
    const leaves = [];
    for (let i = 0; i < 36; i++) {
      const leaf = new THREE.Mesh(
        new THREE.PlaneGeometry(0.18, 0.12),
        new THREE.MeshBasicMaterial({ color: canopyCols[i % 3], side: THREE.DoubleSide })
      );
      const bx = (rand() - 0.5) * 11;
      const by = rand() * 5.5;
      const bz = -1.5 - rand() * 6;
      leaf.position.set(bx, by, bz);
      scene.add(leaf);
      leaves.push({ mesh: leaf, bx, by, speed: 0.35 + rand() * 0.4, phase: rand() * 6 });
    }

    return {
      scene,
      update: (t, camera) => {
        camera.position.set(Math.sin(t * 0.2) * 0.25, 0.35 + Math.cos(t * 0.15) * 0.06, 5.2);
        camera.lookAt(0, 0.2, -3);
        for (const l of leaves) {
          const y = ((l.by - t * l.speed) % 6 + 6) % 6 - 1.5;
          l.mesh.position.y = y;
          l.mesh.position.x = l.bx + Math.sin(t * 1.2 + l.phase) * 0.35;
          l.mesh.rotation.z = t * 1.4 + l.phase;
          l.mesh.rotation.x = t * 0.9 + l.phase;
        }
      },
    };
  }

  _buildLivingRoomScene() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#28363c');
    scene.fog = new THREE.Fog('#28363c', 11, 26);

    scene.add(new THREE.HemisphereLight('#ffe5ba', '#233138', 1.1));
    const lamp = new THREE.PointLight('#ffbe6b', 18, 16);
    lamp.position.set(-3.4, 2.2, -2.5);
    scene.add(lamp);
    const fill = new THREE.DirectionalLight('#8bb8c8', 0.7);
    fill.position.set(5, 4, 4);
    scene.add(fill);

    // Warm sage evening back wall
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 12),
      new THREE.MeshStandardMaterial({ color: '#394f52', roughness: 0.85 })
    );
    wall.position.set(0, 2.0, -5.5);
    scene.add(wall);

    // Glowing floor lamp on left
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.06, 4.2, 10),
      new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 0.4, roughness: 0.4 })
    );
    pole.position.set(-4.3, 0.2, -4.4);
    scene.add(pole);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.62, 0.7, 16, 1, true),
      new THREE.MeshStandardMaterial({
        color: '#fff0cc',
        emissive: '#ffbe63',
        emissiveIntensity: 0.9,
        side: THREE.DoubleSide,
      })
    );
    shade.position.set(-4.3, 2.35, -4.4);
    scene.add(shade);

    // Warm fairy string lights draped across top
    const bulbs = [];
    for (let i = 0; i < 15; i++) {
      const u = (i / 14) * 2 - 1;
      const x = u * 5.6;
      const y = 3.1 - (1 - u * u) * 0.75;
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 10, 10),
        new THREE.MeshBasicMaterial({ color: '#ffd98a' })
      );
      bulb.position.set(x, y, -4.7);
      scene.add(bulb);
      bulbs.push({ bulb, phase: i * 0.65 });
    }

    // Framed wall art
    const artFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.8, 0.1),
      new THREE.MeshStandardMaterial({ color: '#c89b5e', roughness: 0.5 })
    );
    artFrame.position.set(0.2, 1.7, -5.35);
    scene.add(artFrame);
    const artCanvas = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 1.5),
      new THREE.MeshStandardMaterial({ color: '#e6c89a', roughness: 0.8 })
    );
    artCanvas.position.set(0.2, 1.7, -5.29);
    scene.add(artCanvas);

    // Cozy coffee table
    const table = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 0.28, 2.4),
      new THREE.MeshStandardMaterial({ color: '#6b4730', roughness: 0.6 })
    );
    table.position.set(0, -1.65, -0.9);
    scene.add(table);

    return {
      scene,
      update: (t, camera) => {
        camera.position.set(Math.sin(t * 0.2) * 0.2, 0.35 + Math.cos(t * 0.18) * 0.06, 5.2);
        camera.lookAt(0, 0.15, -2.5);
        for (const b of bulbs) {
          const s = 0.85 + 0.25 * Math.sin(t * 2.2 + b.phase);
          b.bulb.scale.setScalar(s);
        }
      },
    };
  }

  render(theme, t) {
    const entry = this.scenes[theme] || this.scenes.studio;
    entry.update(t, this.camera);
    this.renderer.render(entry.scene, this.camera);
  }
}
