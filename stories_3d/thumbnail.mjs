import path from 'node:path';
import fs from 'node:fs';
import {mkdir, writeFile, readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {startServer, root} from './serve.mjs';

function resolveChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const home = process.env.HOME ?? '/home/ronggong';
  const candidates = [
    path.join(home, '.cache/hyperframes/chrome/chrome-headless-shell/linux-152.0.7977.30/chrome-headless-shell-linux64/chrome-headless-shell'),
    '/usr/bin/google-chrome-stable',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('Could not find headless Chrome binary; set CHROME_PATH.');
}

const buildName = process.argv.find(a => a.startsWith('--build='))?.split('=')[1] ?? 'berlin_1989_preview_r4';
if (!/^[\w-]+$/.test(buildName)) throw new Error(`Invalid build name: ${buildName}`);
const buildDir = path.join(root, 'builds', buildName);
const timeline = JSON.parse(await readFile(path.join(buildDir, 'timeline.json'), 'utf8'));

const outArg = process.argv.find(a => a.startsWith('--out='))?.split('=')[1];
const outDir = outArg ? path.resolve(outArg) : path.resolve(root, '..', 'posts', timeline.id);
await mkdir(outDir, {recursive: true});

const CHECKED_CROPS = {
  shared_cover_safe: [190, 680, 890, 1235],
  square: [0, 420, 1080, 1500],
  zoomed_square: [54, 474, 1026, 1446],
  '4:5': [0, 285, 1080, 1635],
  '3:4': [0, 240, 1080, 1680],
  reels_safe: [65, 269, 1015, 1248],
};

function contains(outer, inner) {
  return (
    outer[0] <= inner[0] &&
    outer[1] <= inner[1] &&
    inner[2] <= outer[2] &&
    inner[3] <= outer[3]
  );
}

const sha256 = buf => createHash('sha256').update(buf).digest('hex');
const chrome = resolveChrome();
const {server, url} = await startServer();
let browser;

try {
  browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--hide-scrollbars',
      '--force-color-profile=srgb',
    ],
  });

  const page = await browser.newPage();
  await page.setViewport({width: 576, height: 1024, deviceScaleFactor: 1.875}); // Native 1080x1920!
  await page.goto(`${url}/?cover=1&build=${buildName}`, {waitUntil: 'networkidle0'});
  await page.waitForFunction(() => window.preview?.ready === true, {timeout: 30000});
  await page.evaluate(() => window.preview.renderCoverHero(42.5));

  // Inject centered graphic-novel Cover Card (`cx = 540` on 1080x1920, i.e. `cx = 288` on 576x1024 CSS)
  const coverSpec = timeline.cover ?? {
    kicker: 'DEUTSCHE GESCHICHTE · 3D',
    date_badge: '9. NOVEMBER 1989',
    headline_line1: 'ALS DIE',
    headline_line2: 'MAUER FIEL',
    subline: 'Geschichte + 9 Wörter über B1',
    pills: ['A2–B2 Wortschatz', 'Deutsch Kompass'],
  };

  const fgBox = await page.evaluate(spec => {
    const stage = document.querySelector('#stage');
    const wrap = document.createElement('div');
    wrap.id = 'cover-card';
    Object.assign(wrap.style, {
      position: 'absolute',
      left: '112px',     // 112 * 1.875 = 210px on 1080px
      width: '352px',    // 352 * 1.875 = 660px -> right = 870px, exact center cx = 540px!
      top: '404px',      // 404 * 1.875 = 758px on 1920px (leaves y=[474..758] open so full character heads show in 1:1 & zoomed_square!)
      background: 'rgba(15, 23, 42, 0.94)',
      border: '3.5px solid #fde047',
      borderRadius: '20px',
      padding: '16px 16px 15px',
      boxShadow: '0 10px 0 #090c12',
      textAlign: 'center',
      color: '#ffffff',
      zIndex: '50',
    });

    wrap.innerHTML = `
      <div style="display:flex;justify-content:center;margin-bottom:8px;">
        <svg width="46" height="28" viewBox="0 0 46 28" style="border-radius:5px;border:2px solid #090c12;overflow:hidden;">
          <rect width="46" height="9.4" y="0" fill="#111827"/>
          <rect width="46" height="9.4" y="9.3" fill="#dc2626"/>
          <rect width="46" height="9.4" y="18.6" fill="#facc15"/>
        </svg>
      </div>
      <div style="font-size:10.5px;font-weight:900;letter-spacing:0.08em;color:#fde68a;margin-bottom:5px;">
        ${spec.kicker}
      </div>
      <div style="display:inline-block;background:#dc2626;color:#ffffff;font-size:12px;font-weight:900;letter-spacing:0.06em;padding:3px 10px;border-radius:7px;border:2px solid #090c12;margin-bottom:7px;">
        ${spec.date_badge}
      </div>
      <div style="font-size:31px;font-weight:900;line-height:1.06;letter-spacing:0.01em;color:#ffffff;text-shadow:0 3px 0 #090c12;">
        ${spec.headline_line1}<br/>
        <span style="color:#fde047;">${spec.headline_line2}</span>
      </div>
      <div style="font-size:13.5px;font-weight:800;color:#e2e8f0;margin-top:8px;margin-bottom:10px;">
        ${spec.subline}
      </div>
      <div style="display:flex;justify-content:center;gap:7px;flex-wrap:wrap;">
        ${spec.pills
          .map(
            (p, idx) => `<span style="padding:4px 9px;border-radius:999px;font-size:11px;font-weight:900;border:2px solid #090c12;background:${idx === 0 ? '#f59e0b' : '#1e293b'};color:${idx === 0 ? '#111827' : '#fde68a'};">${p}</span>`
          )
          .join('')}
      </div>
    `;
    stage.appendChild(wrap);
    const r = wrap.getBoundingClientRect();
    const s = 1.875;
    return [
      Math.round(r.x * s),
      Math.round(r.y * s),
      Math.round((r.x + r.width) * s),
      Math.round((r.y + r.height) * s),
    ];
  }, coverSpec);

  // Verify exact horizontal centering (cx = 540) and containment inside ALL Instagram/TikTok/Shorts crop bounds!
  const centerX = (fgBox[0] + fgBox[2]) / 2;
  assert.ok(Math.abs(centerX - 540) <= 2, `Cover foreground must be centered at cx=540, got ${centerX}`);
  for (const [cropName, bounds] of Object.entries(CHECKED_CROPS)) {
    assert.ok(
      contains(bounds, fgBox),
      `Cover foreground ${JSON.stringify(fgBox)} exceeds ${cropName} ${JSON.stringify(bounds)}`
    );
  }

  const rawPngPath = path.join(buildDir, 'cover_1080x1920.png');
  await page.screenshot({path: rawPngPath, type: 'png'});

  // Export high-quality subsampling=0 JPEGs + visual crop-proof sheet via Python Pillow
  const pyProof = `
import json, hashlib, pathlib
from PIL import Image, ImageDraw, ImageFont

raw_png = pathlib.Path(${JSON.stringify(rawPngPath)})
out_dir = pathlib.Path(${JSON.stringify(outDir)})
fg = ${JSON.stringify(fgBox)}
crops = ${JSON.stringify(CHECKED_CROPS)}

img = Image.open(raw_png).convert("RGB")
assert img.size == (1080, 1920), f"Expected 1080x1920, got {img.size}"

covers_meta = {}
for name in ("instagram-cover.jpg", "tiktok-cover.jpg", "youtube-shorts-cover.jpg"):
    dest = out_dir / name
    img.save(dest, format="JPEG", quality=95, subsampling=0)
    data = dest.read_bytes()
    covers_meta[name] = {
        "sha256": hashlib.sha256(data).hexdigest(),
        "dimensions": [1080, 1920],
        "bytes": len(data),
    }

# Build visual cover-crop-proof.jpg (matching repo's Advent/fide proof standard)
proof = Image.new("RGB", (1640, 1220), "#11131a")
draw = ImageDraw.Draw(proof)
font_b = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 24)
font_s = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18)

# Left: full 9:16 annotated with crop boxes
annotated = img.copy()
adraw = ImageDraw.Draw(annotated)
palette = {
    "3:4": "#f472b6",
    "4:5": "#38bdf8",
    "square": "#a3e635",
    "zoomed_square": "#fb923c",
    "reels_safe": "#c084fc",
    "shared_cover_safe": "#fde047",
}
for label, box in crops.items():
    adraw.rectangle(box, outline=palette.get(label, "#ffffff"), width=4)
adraw.rectangle(fg, outline="#22c55e", width=5)
annotated.thumbnail((600, 1066), Image.Resampling.LANCZOS)
proof.paste(annotated, (36, 72))
draw.text((36, 28), "9:16 Cover + Safe/Crop Bounds (cx=540)", fill="#fde68a", font=font_b)

# Right: actual crops decoded from exported instagram-cover.jpg
exported = Image.open(out_dir / "instagram-cover.jpg")
crop_Slots = [
    ("Instagram 1:1 Grid (square)", crops["square"], (680, 72), (430, 430)),
    ("Zoomed 1:1 Grid (zoomed_square)", crops["zoomed_square"], (1160, 72), (430, 430)),
    ("Instagram 4:5 Feed (4:5)", crops["4:5"], (680, 580), (430, 538)),
    ("Profile 3:4 Grid (3:4)", crops["3:4"], (1160, 580), (420, 560)),
]
for title, box, xy, max_sz in crop_Slots:
    c = exported.crop(box)
    c.thumbnail(max_sz, Image.Resampling.LANCZOS)
    proof.paste(c, xy)
    draw.text((xy[0], xy[1] - 32), title, fill="#f8fafc", font=font_s)

proof_path = out_dir / "cover-crop-proof.jpg"
proof.save(proof_path, format="JPEG", quality=93)
print(json.dumps({
    "covers": covers_meta,
    "crop_proof": {
        "path": "cover-crop-proof.jpg",
        "sha256": hashlib.sha256(proof_path.read_bytes()).hexdigest(),
    }
}))
`;

  const pyBin = '/home/ronggong/lang/german/.venvs/qwen-tts-test/bin/python';
  const res = spawnSync(pyBin, ['-c', pyProof], {encoding: 'utf8'});
  if (res.status !== 0) {
    throw new Error(`Cover Pillow step failed:\n${res.stderr}`);
  }
  const pyOut = JSON.parse(res.stdout.trim());

  const postCopyHashes = {};
  for (const fname of ['tiktok.txt', 'instagram.txt', 'youtube-shorts.txt']) {
    const p = path.join(outDir, fname);
    if (fs.existsSync(p)) {
      postCopyHashes[fname] = sha256(await readFile(p));
    }
  }

  // Pick a clean in-video fallback frame (opening of Wortschatz Slide 1)
  const vocabTurn = timeline.turns.find(t => t.section === 'vocab') ?? timeline.turns[0];
  const manifest = {
    episode_id: timeline.id,
    build: buildName,
    cover_foreground: fgBox,
    cover_foreground_center_x: centerX,
    checked_crop_bounds: CHECKED_CROPS,
    covers: pyOut.covers,
    crop_proof: pyOut.crop_proof,
    post_copy: postCopyHashes,
    in_video_cover_fallback: {
      frame: vocabTurn.start_frame + 12,
      seconds: Number(((vocabTurn.start_frame + 12) / timeline.fps).toFixed(3)),
      scene: vocabTurn.id,
    },
    uploaded: false,
  };
  await writeFile(path.join(outDir, 'publication_manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Generated 1080x1920 covers & crop proof in ${outDir} (foreground=${JSON.stringify(fgBox)}, cx=${centerX})`);
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
