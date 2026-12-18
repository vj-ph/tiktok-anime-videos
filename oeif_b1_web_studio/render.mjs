#!/usr/bin/env node
/**
 * Fast, Blender-free multi-worker headless Chrome renderer for oeif_b1_web_studio.
 * Supports state-key frame caching (renders 18-min listening video in ~30s)
 * and parallel multi-worker chunk rendering for full 24fps 3D+2D speaking videos.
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

const video = process.argv.find(a => a.startsWith('--video='))?.split('=')[1];
if (!['gemeinsam', 'bild', 'hoeren', 'lea_demo', 'samir_demo', 'prueferin_demo', 'hoeren_demo'].includes(video)) {
  console.error('Usage: node render.mjs --video=gemeinsam|bild|hoeren|lea_demo|samir_demo|prueferin_demo|hoeren_demo [--workers=4]');
  process.exit(1);
}
const workersArg = Number(process.argv.find(a => a.startsWith('--workers='))?.split('=')[1] || 4);
const WIDTH = 1280;
const HEIGHT = 720;

function resolveChrome() {
  const home = process.env.HOME ?? '/home/ronggong';
  const candidates = [
    process.env.CHROME_PATH,
    path.join(home, '.cache/hyperframes/chrome/chrome-headless-shell/linux-152.0.7977.30/chrome-headless-shell-linux64/chrome-headless-shell'),
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('Headless Chrome not found');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.css': 'text/css',
};

function startServer() {
  const threeDir = path.join(repoRoot, 'stories_3d', 'node_modules', 'three', 'build');
  const server = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
    let filePath;
    if (cleanUrl.startsWith('/three/')) {
      filePath = path.join(threeDir, cleanUrl.slice('/three/'.length));
    } else {
      filePath = path.join(__dirname, cleanUrl.replace(/^\/+/, ''));
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end('Not found: ' + cleanUrl);
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}` });
    });
  });
}

async function renderChunk({ chrome, url, startFrame, endFrame, fps, chunkPath, workerId }) {
  const browser = await puppeteer.launch({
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
  const pageErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));
  page.on('console', msg => {
    if (msg.type() === 'error') pageErrors.push(msg.text());
  });
  await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });
  const htmlFile =
    video === 'lea_demo' ? 'lea_live2d_demo.html' :
    video === 'samir_demo' ? 'char_live2d_demo.html?char=samir' :
    video === 'prueferin_demo' ? 'char_live2d_demo.html?char=prueferin' :
    video === 'hoeren_demo' ? 'hoeren_live2d_demo.html' :
    `${video}.html`;
  await page.goto(`${url}/${htmlFile}`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.READY === true, { timeout: 30000 });

  const ff = spawn('ffmpeg', [
    '-y', '-v', 'error',
    '-f', 'image2pipe', '-vcodec', 'mjpeg', '-r', String(fps), '-i', 'pipe:0',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
    chunkPath,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });

  let lastKey = null;
  let lastBuf = null;
  let renderedCount = 0;
  const total = endFrame - startFrame;
  const t0 = Date.now();

  for (let f = startFrame; f < endFrame; f++) {
    const t = f / fps;
    const key = await page.evaluate(time => (window.stateKey ? window.stateKey(time) : null), t);
    let buf;
    if (key !== null && key === lastKey && lastBuf) {
      buf = lastBuf;
    } else {
      await page.evaluate(time => window.render(time), t);
      buf = await page.screenshot({ type: 'jpeg', quality: 92 });
      lastKey = key;
      lastBuf = buf;
      renderedCount++;
    }
    if (!ff.stdin.write(buf)) {
      await new Promise(r => ff.stdin.once('drain', r));
    }
    if ((f - startFrame + 1) % 300 === 0 || f === endFrame - 1) {
      const pct = Math.round(((f - startFrame + 1) / total) * 100);
      const sec = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`[${video} w${workerId}] ${pct}% (${f - startFrame + 1}/${total} frames, ${renderedCount} drawn, ${sec}s)`);
    }
  }
  ff.stdin.end();
  await new Promise((resolve, reject) => {
    ff.on('exit', code => (code === 0 ? resolve() : reject(new Error(`ffmpeg chunk exit ${code}`))));
  });
  await browser.close();
  if (pageErrors.length) {
    throw new Error(`Page errors in ${video} w${workerId}: ${pageErrors.slice(0, 3).join(' | ')}`);
  }
}

const chrome = resolveChrome();
const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'build', video, 'data.json'), 'utf8'));
const fps = data.fps || 24;
const totalFrames = Math.ceil(data.duration * fps);
const workers = Math.max(1, Math.min(workersArg, 8));
const outDir = path.join(__dirname, 'build', video);

console.log(`=== Rendering ${video}: ${data.duration.toFixed(2)}s (${totalFrames} frames @ ${fps}fps) with ${workers} workers ===`);
const { server, url } = await startServer();
const tStart = Date.now();

try {
  const chunkSize = Math.ceil(totalFrames / workers);
  const chunks = [];
  const tasks = [];
  for (let w = 0; w < workers; w++) {
    const startFrame = w * chunkSize;
    const endFrame = Math.min(totalFrames, (w + 1) * chunkSize);
    if (startFrame >= endFrame) break;
    const chunkPath = path.join(outDir, `chunk_${w}.mp4`);
    chunks.push(chunkPath);
    tasks.push(renderChunk({ chrome, url, startFrame, endFrame, fps, chunkPath, workerId: w }));
  }
  await Promise.all(tasks);

  const concatList = path.join(outDir, 'chunks.txt');
  fs.writeFileSync(concatList, chunks.map(c => `file '${c}'`).join('\n') + '\n');

  const outNames = {
    hoeren: 'oeif_b1_hoeren_v2.mp4',
    bild: 'oeif_b1_bildbeschreibung.mp4',
    gemeinsam: 'oeif_b1_gemeinsam_planen.mp4',
    lea_demo: 'lea_live2d_demo.mp4',
    samir_demo: 'samir_live2d_demo.mp4',
    prueferin_demo: 'prueferin_live2d_demo.mp4',
    hoeren_demo: 'oeif_b1_hoeren_live2d_demo.mp4',
  };
  const finalMp4 = path.join(__dirname, 'build', outNames[video]);
  const audioWav = path.join(outDir, 'dialogue.wav');

  await new Promise((resolve, reject) => {
    const ff = spawn('ffmpeg', [
      '-y', '-v', 'error',
      '-f', 'concat', '-safe', '0', '-i', concatList,
      '-i', audioWav,
      '-c:v', 'copy',
      '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
      '-shortest', '-movflags', '+faststart',
      finalMp4,
    ], { stdio: 'inherit' });
    ff.on('exit', code => (code === 0 ? resolve() : reject(new Error(`ffmpeg mux exit ${code}`))));
  });

  // Cleanup temp chunks
  for (const c of chunks) fs.unlinkSync(c);
  fs.unlinkSync(concatList);

  const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
  console.log(`DONE ${finalMp4} in ${elapsed}s`);
} finally {
  server.close();
}
