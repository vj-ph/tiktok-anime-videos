#!/usr/bin/env node
/**
 * Render December 2026 Live2D Speaking Exam Simulations (oeif_b1, fide, tef)
 * in landscape (1280x720) and/or TikTok/Instagram safe-zone portrait (720x1280),
 * plus an --audit-only mode that exhaustively checks every event for DOM overflow.
 *
 * Usage:
 *   node oeif_b1_web_studio/render_speaking.mjs --exam=oeif_b1|fide|tef|all --layout=landscape|portrait|both [--workers=8] [--audit-only]
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const require = createRequire(path.join(repoRoot, 'stories_3d', 'package.json'));
const puppeteer = require('puppeteer-core');

const ALL_EXAMS = ['oeif_b1', 'fide', 'tef'];
const examArg = process.argv.find(a => a.startsWith('--exam='))?.split('=')[1] || 'all';
const layoutArg = process.argv.find(a => a.startsWith('--layout='))?.split('=')[1] || 'both';
const workersArg = Number(process.argv.find(a => a.startsWith('--workers='))?.split('=')[1] || 8);
const auditOnly = process.argv.includes('--audit-only');

const exams = examArg === 'all' ? ALL_EXAMS : [examArg];
const layouts = layoutArg === 'both' ? ['landscape', 'portrait'] : [layoutArg];

function resolveChrome() {
  const home = process.env.HOME ?? '/home/ronggong';
  for (const c of [
    process.env.CHROME_PATH,
    path.join(home, '.cache/hyperframes/chrome/chrome-headless-shell/linux-152.0.7977.30/chrome-headless-shell-linux64/chrome-headless-shell'),
    '/usr/bin/google-chrome-stable', '/usr/bin/chromium',
  ].filter(Boolean)) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('Headless Chrome not found');
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
};

function startServer() {
  const threeDir = path.join(repoRoot, 'stories_3d', 'node_modules', 'three', 'build');
  const server = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
    const fp = cleanUrl.startsWith('/three/')
      ? path.join(threeDir, cleanUrl.slice(7))
      : path.join(__dirname, cleanUrl.replace(/^\/+/, ''));
    if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end('404'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(fp).pipe(res);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}` })));
}

async function auditExamLayout({ chrome, url, exam, layout }) {
  const width = layout === 'portrait' ? 720 : 1280;
  const height = layout === 'portrait' ? 1280 : 720;
  const browser = await puppeteer.launch({
    executablePath: chrome, headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--force-color-profile=srgb'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto(`${url}/december_speaking.html?exam=${exam}&layout=${layout}`, { waitUntil: 'networkidle0', timeout: 120000 });
  await page.waitForFunction(() => window.__READY === true, { timeout: 60000 });

  const issues = await page.evaluate(async () => {
    const out = [];
    for (const ev of window.VIDEO_EVENTS) {
      const t = (ev.start + ev.speech_end) * 0.5;
      await window.renderAt(t);
      const cardArea = document.getElementById('card-area');
      const mainCard = document.getElementById('main-card');
      const cardBody = document.getElementById('card-body');
      const subBox = document.getElementById('subtitle-box');
      if (cardArea.classList.contains('show')) {
        if (mainCard.scrollHeight > mainCard.clientHeight + 2) out.push(`${ev.id}: mainCard vertical overflow (${mainCard.scrollHeight}>${mainCard.clientHeight})`);
        if (mainCard.scrollWidth > mainCard.clientWidth + 2) out.push(`${ev.id}: mainCard horizontal overflow (${mainCard.scrollWidth}>${mainCard.clientWidth})`);
        if (cardBody.scrollHeight > cardBody.clientHeight + 2) out.push(`${ev.id}: cardBody vertical overflow (${cardBody.scrollHeight}>${cardBody.clientHeight})`);
        if (cardBody.scrollWidth > cardBody.clientWidth + 2) out.push(`${ev.id}: cardBody horizontal overflow (${cardBody.scrollWidth}>${cardBody.clientWidth})`);
      }
      if (subBox.scrollHeight > subBox.clientHeight + 2) out.push(`${ev.id}: subtitle vertical overflow (${subBox.scrollHeight}>${subBox.clientHeight})`);
      if (subBox.scrollWidth > subBox.clientWidth + 2) out.push(`${ev.id}: subtitle horizontal overflow (${subBox.scrollWidth}>${subBox.clientWidth})`);
    }
    return { total: window.VIDEO_EVENTS.length, issues: out };
  });

  // Also grab 4 representative spot-check frames into build/dec_spk_<exam>/audit_<layout>/
  const auditDir = path.join(__dirname, 'build', `dec_spk_${exam}`, `audit_${layout}`);
  fs.mkdirSync(auditDir, { recursive: true });
  const events = JSON.parse(fs.readFileSync(path.join(__dirname, 'build', `dec_spk_${exam}`, 'data.json'), 'utf8')).events;
  const picks = [
    events.find(e => e.mode === 'card'),
    events.find(e => e.mode === 'photo') || events.find(e => e.card_kind === 'annonce'),
    events.find(e => e.mode === 'dialogue' && e.mini_card) || events.find(e => e.mode === 'dialogue'),
    events.find(e => e.mode === 'cta'),
  ].filter(Boolean);
  for (let i = 0; i < picks.length; i++) {
    const ev = picks[i];
    await page.evaluate(async (t) => { await window.renderAt(t); }, (ev.start + ev.speech_end) * 0.5);
    await page.screenshot({ path: path.join(auditDir, `${i}_${ev.id}.jpg`), type: 'jpeg', quality: 88 });
  }

  await browser.close();
  return issues;
}

async function renderChunk({ chrome, url, exam, layout, width, height, startFrame, endFrame, fps, chunkPath }) {
  const browser = await puppeteer.launch({
    executablePath: chrome, headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--force-color-profile=srgb'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto(`${url}/december_speaking.html?exam=${exam}&layout=${layout}`, { waitUntil: 'networkidle0', timeout: 120000 });
  await page.waitForFunction(() => window.__READY === true, { timeout: 60000 });

  const ff = spawn('ffmpeg', [
    '-y', '-loglevel', 'error', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(fps), '-i', '-',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', '-threads', '2', chunkPath,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });

  let lastKey = null;
  let lastBuf = null;
  for (let f = startFrame; f < endFrame; f++) {
    const t = f / fps;
    const key = await page.evaluate(ts => window.stateKey(ts), t);
    let buf;
    if (key === lastKey && lastBuf) {
      buf = lastBuf;
    } else {
      await page.evaluate(async ts => { await window.renderAt(ts); }, t);
      buf = await page.screenshot({ type: 'jpeg', quality: 91 });
      lastKey = key;
      lastBuf = buf;
    }
    if (!ff.stdin.write(buf)) await new Promise(res => ff.stdin.once('drain', res));
  }
  ff.stdin.end();
  await new Promise((res, rej) => ff.on('close', c => (c === 0 ? res() : rej(new Error(`ffmpeg chunk exit ${c}`)))));
  await browser.close();
}

async function runCmd(cmd, args) {
  await new Promise((res, rej) => {
    const p = spawn(cmd, args, { stdio: 'inherit' });
    p.on('close', c => (c === 0 ? res() : rej(new Error(`${cmd} exit ${c}`))));
  });
}

async function renderOne(chrome, url, exam, layout) {
  const width = layout === 'portrait' ? 720 : 1280;
  const height = layout === 'portrait' ? 1280 : 720;
  const buildDir = path.join(__dirname, 'build', `dec_spk_${exam}`);
  const data = JSON.parse(fs.readFileSync(path.join(buildDir, 'data.json'), 'utf8'));
  const fps = data.fps || 24;
  const totalFrames = Math.ceil(data.duration * fps);
  const workers = Math.max(1, Math.min(workersArg, Math.ceil(totalFrames / 120)));
  const chunkDir = path.join(buildDir, `chunks_${layout}`);
  fs.mkdirSync(chunkDir, { recursive: true });

  const t0 = Date.now();
  console.log(`\n=== Rendering ${exam} [${layout} ${width}x${height}] ${totalFrames} frames (${data.duration.toFixed(1)}s) x ${workers} workers ===`);
  const per = Math.ceil(totalFrames / workers);
  const chunkPaths = [];
  const jobs = [];
  for (let w = 0; w < workers; w++) {
    const startFrame = w * per;
    const endFrame = Math.min(totalFrames, (w + 1) * per);
    if (startFrame >= endFrame) break;
    const cp = path.join(chunkDir, `chunk_${String(w).padStart(2, '0')}.mp4`);
    chunkPaths.push(cp);
    jobs.push(renderChunk({ chrome, url, exam, layout, width, height, startFrame, endFrame, fps, chunkPath: cp }));
  }
  await Promise.all(jobs);

  const listPath = path.join(chunkDir, 'concat.txt');
  fs.writeFileSync(listPath, chunkPaths.map(p => `file '${p}'`).join('\n') + '\n');
  const outDir = path.join(__dirname, 'build', 'december_speaking_production');
  fs.mkdirSync(outDir, { recursive: true });
  const outMp4 = path.join(outDir, `${exam}_speaking_${layout}.mp4`);
  await runCmd('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-f', 'concat', '-safe', '0', '-i', listPath,
    '-i', path.join(buildDir, 'audio.wav'),
    '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart',
    outMp4,
  ]);
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  const mb = (fs.statSync(outMp4).size / (1024 * 1024)).toFixed(1);
  console.log(`SAVED ${outMp4} (${mb} MB) in ${elapsed}s`);
}

const chrome = resolveChrome();
const { server, url } = await startServer();
try {
  if (auditOnly) {
    let totalEvents = 0;
    let totalIssues = 0;
    for (const exam of exams) {
      for (const layout of layouts) {
        const res = await auditExamLayout({ chrome, url, exam, layout });
        totalEvents += res.total;
        totalIssues += res.issues.length;
        console.log(`AUDIT ${exam} [${layout}]: ${res.issues.length} / ${res.total} issues`);
        for (const msg of res.issues) console.log(`  ! ${msg}`);
      }
    }
    console.log(`\nTOTAL SPEAKING AUDIT: ${totalIssues} / ${totalEvents} issues`);
    if (totalIssues > 0) process.exitCode = 1;
  } else {
    for (const exam of exams) {
      for (const layout of layouts) {
        await renderOne(chrome, url, exam, layout);
      }
    }
  }
} finally {
  server.close();
}
