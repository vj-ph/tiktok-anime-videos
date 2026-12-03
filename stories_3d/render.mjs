import path from 'node:path';
import fs from 'node:fs';
import {readFile, mkdir, writeFile, copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {startServer, root} from './serve.mjs';
import {activeWordIndex, barrierProgressAt, SAFE_ZONE, BOOK_STRIP_ZONE} from './scene_logic.mjs';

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
    '/usr/bin/chromium-browser',
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('Could not find headless Chrome binary; set CHROME_PATH.');
}

const buildName = process.argv.find(a => a.startsWith('--build='))?.split('=')[1] ?? 'berlin_1989_preview_r4';
if (!/^[\w-]+$/.test(buildName)) throw new Error(`Invalid build name: ${buildName}`);
const profile = process.argv.find(a => a.startsWith('--profile='))?.split('=')[1] ?? 'preview';
if (!['preview', 'production'].includes(profile)) {
  throw new Error(`Invalid --profile=${profile}; expected preview or production`);
}
const checkOnly = process.argv.includes('--check-only');
const publishOutput = !process.argv.includes('--no-publish');

const buildDir = path.join(root, 'builds', buildName);
const timeline = JSON.parse(await readFile(path.join(buildDir, 'timeline.json'), 'utf8'));
assert.ok(timeline.duration < 180, `Video duration ${timeline.duration}s must stay strictly below 180s (3 min)`);
const cssWidth = 576;
const cssHeight = 1024;
const scaleFactor = profile === 'production' ? 1.875 : 1; // 576*1.875=1080, 1024*1.875=1920
const outWidth = Math.round(cssWidth * scaleFactor);
const outHeight = Math.round(cssHeight * scaleFactor);
const chrome = resolveChrome();
const sha256 = buf => createHash('sha256').update(buf).digest('hex');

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
      '--disable-background-timer-throttling',
      '--force-color-profile=srgb',
    ],
  });

  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.setViewport({width: cssWidth, height: cssHeight, deviceScaleFactor: scaleFactor});
  await page.goto(`${url}/?capture=1&build=${buildName}`, {waitUntil: 'networkidle0'});
  await page.waitForFunction(() => window.preview?.ready === true, {timeout: 30000});

  // 1. Validate word sync, layout bounds, and zero UI overlap across all turns
  let wordChecks = 0;
  for (const turn of timeline.turns) {
    for (const w of turn.words) {
      const midTime = turn.start + (w.start + w.end) * 0.5;
      const state = await page.evaluate(t => window.preview.seek(t), midTime);
      assert.equal(state.word, activeWordIndex(turn, midTime), `Word mismatch in ${turn.id} at ${midTime}`);
      const boxes = await page.evaluate(() => window.preview.bounds());
      for (const box of boxes) {
        assert.ok(!box.overflow, `Overflow in ${box.selector} during ${turn.id}`);
        if (box.selector === '#book-cta-strip') {
          assert.ok(
            box.x >= BOOK_STRIP_ZONE.leftPx - 1 &&
            box.y >= BOOK_STRIP_ZONE.minY - 1 &&
            box.x + box.width <= BOOK_STRIP_ZONE.rightMaxX + 1 &&
            box.y + box.height <= BOOK_STRIP_ZONE.maxY + 1,
            `Book CTA strip zone violation during ${turn.id}: ${JSON.stringify(box)}`
          );
          continue;
        }
        const maxRight = box.y + box.height > SAFE_ZONE.actionRailSplitY
          ? SAFE_ZONE.lowerRightMaxX
          : SAFE_ZONE.upperRightMaxX;
        assert.ok(
          box.x >= SAFE_ZONE.leftPx - 1 &&
          box.y >= SAFE_ZONE.topPx - 1 &&
          box.x + box.width <= maxRight + 1 &&
          box.y + box.height <= SAFE_ZONE.bottomMaxY + 1,
          `TikTok/Reels safe-zone violation for ${box.selector} during ${turn.id}: ${JSON.stringify(box)}`
        );
      }
      const hud = boxes.find(b => b.selector === '#hud-card');
      const callout = boxes.find(b => b.selector === '#vocab-callout');
      const strip = boxes.find(b => b.selector === '#book-cta-strip');
      const bottom = boxes.find(
        b => b.selector === '#story-subtitle-wrap' || b.selector === '.history-card' || b.selector === '.vocab-panel-card' || b.selector === '.cta-card' || b.selector === '.book-promo-card'
      );
      if (hud && callout) {
        assert.ok(hud.y + hud.height + 24 < callout.y, `HUD crowds vocab callout in ${turn.id}`);
      }
      if (callout && bottom) {
        assert.ok(callout.y + callout.height <= bottom.y + 2, `Merkwort callout overlaps bottom panel in ${turn.id}: callout=${JSON.stringify(callout)} bottom=${JSON.stringify(bottom)}`);
      }
      if (hud && bottom) {
        assert.ok(hud.y + hud.height + 60 < bottom.y, `Top HUD crowds bottom panel in ${turn.id}`);
      }
      if (strip && bottom) {
        assert.ok(bottom.y + bottom.height + 4 <= strip.y, `Bottom panel overlaps book CTA strip in ${turn.id}: bottom=${JSON.stringify(bottom)} strip=${JSON.stringify(strip)}`);
      }
      wordChecks++;
    }
  }

  // 2. Save reference frames for every turn midpoint + barrier opening
  const refDir = path.join(buildDir, profile === 'production' ? 'reference_frames_1080p' : 'reference_frames');
  await mkdir(refDir, {recursive: true});
  const sampleFrames = [];
  for (const turn of timeline.turns) {
    const hasVocab = Boolean(turn.vocab_trigger_time);
    const sampleSec = hasVocab
      ? turn.vocab_trigger_time + 0.16
      : turn.start + (turn.end - turn.start) * 0.55;
    const f = Math.min(timeline.total_frames - 1, Math.max(0, Math.round(sampleSec * timeline.fps)));
    sampleFrames.push({turnId: turn.id, frame: f});
  }
  for (const {turnId, frame} of sampleFrames) {
    await page.evaluate(f => window.preview.setFrame(f), frame);
    await page.screenshot({
      path: path.join(refDir, `${String(frame).padStart(5, '0')}_${turnId}.png`),
      optimizeForSpeed: true,
    });
  }

  // 3. Verify backward-seek pixel determinism
  const detFrames = sampleFrames.slice(0, 5).map(s => s.frame);
  const captureDetFrame = async f => {
    await page.evaluate(
      fr => new Promise(resolve => {
        window.preview.setFrame(fr);
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
      f
    );
    return sha256(await page.screenshot({optimizeForSpeed: true}));
  };
  const forwardHashes = [];
  for (const f of detFrames) {
    forwardHashes.push(await captureDetFrame(f));
  }
  const reverseHashes = [];
  for (const f of [...detFrames].reverse()) {
    reverseHashes.push(await captureDetFrame(f));
  }
  assert.deepEqual(forwardHashes, reverseHashes.reverse(), 'Backward seeking must reproduce identical pixels');
  if (timeline.turns.some(t => t.scene === 'border_open')) {
    assert.equal(barrierProgressAt(timeline, 0), 0, 'Barrier starts closed');
    assert.equal(barrierProgressAt(timeline, timeline.duration - 0.1), 1, 'Barrier finishes open');
  }
  assert.deepEqual(errors, [], `Browser console/page errors: ${errors.join('; ')}`);

  console.log(`Layout & determinism checks passed: ${wordChecks} word checks across ${timeline.turns.length} turns.`);

  if (!checkOnly) {
    const outFileName = profile === 'production' ? 'production_social_1080p.mp4' : 'preview_social.mp4';
    const outMp4 = path.join(buildDir, outFileName);
    const mixWav = path.join(buildDir, 'mix.wav');
    const startTs = performance.now();

    const encoder = spawn(
      'ffmpeg',
      [
        '-nostdin', '-y', '-v', 'error',
        '-f', 'image2pipe', '-framerate', String(timeline.fps), '-vcodec', 'png', '-i', 'pipe:0',
        '-i', mixWav,
        '-map', '0:v:0', '-map', '1:a:0',
        '-c:v', 'libx264',
        '-preset', profile === 'production' ? 'medium' : 'fast',
        '-crf', profile === 'production' ? '18' : '19',
        '-threads', '8', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
        '-frames:v', String(timeline.total_frames),
        '-t', String(timeline.duration),
        '-movflags', '+faststart',
        outMp4,
      ],
      {stdio: ['pipe', 'ignore', 'pipe']}
    );

    let stderr = '';
    encoder.stderr.on('data', d => { stderr += d.toString(); });
    const done = new Promise((resolve, reject) => {
      encoder.on('error', reject);
      encoder.on('exit', code => (code === 0 ? resolve() : reject(new Error(stderr || `ffmpeg exited ${code}`))));
    });

    // Use fast JPEG screenshots at quality 96 -> Wait: ffmpeg input is png above, let's keep lossless PNG screenshots!
    for (let f = 0; f < timeline.total_frames; f++) {
      await page.evaluate(fr => window.preview.setFrame(fr), f);
      const png = await page.screenshot({type: 'png', optimizeForSpeed: true});
      const canContinue = encoder.stdin.write(png);
      if (!canContinue) {
        await new Promise(resolve => encoder.stdin.once('drain', resolve));
      }
      if (f % 180 === 0 || f === timeline.total_frames - 1) {
        console.log(`Rendered ${f + 1}/${timeline.total_frames} frames`);
      }
    }
    encoder.stdin.end();
    await done;

    const renderSec = ((performance.now() - startTs) / 1000).toFixed(1);
    console.log(`Encoded ${outMp4} in ${renderSec}s`);

    // Build decoded contact sheet from the encoded MP4
    const contactPath = path.join(buildDir, profile === 'production' ? 'contact_sheet_1080p.jpg' : 'contact_sheet.jpg');
    const stepSec = Math.max(2, timeline.duration / 20).toFixed(2);
    await new Promise((resolve, reject) => {
      const p = spawn('ffmpeg', [
        '-nostdin', '-y', '-v', 'error', '-i', outMp4,
        '-vf', `fps=1/${stepSec},scale=240:426,tile=5x4`,
        contactPath,
      ]);
      p.on('exit', c => (c === 0 ? resolve() : reject(new Error(`contact sheet exit ${c}`))));
    });

    let publishedPath = null;
    if (publishOutput) {
      const suffix = profile === 'production' ? '1080p' : 'preview';
      publishedPath = path.join(root, `${timeline.id}_${suffix}.mp4`);
      await copyFile(outMp4, publishedPath);
      console.log(`Published ${profile} export to ${publishedPath}`);
    }

    const mp4Buf = await readFile(outMp4);
    await writeFile(
      path.join(buildDir, profile === 'production' ? 'render_receipt_1080p.json' : 'render_receipt.json'),
      JSON.stringify(
        {
          build: buildName,
          profile,
          width: outWidth,
          height: outHeight,
          fps: timeline.fps,
          total_frames: timeline.total_frames,
          duration: timeline.duration,
          word_checks: wordChecks,
          render_seconds: Number(renderSec),
          output_mp4: outMp4,
          published_mp4: publishedPath,
          output_sha256: sha256(mp4Buf),
        },
        null,
        2
      ) + '\n'
    );
  }
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
