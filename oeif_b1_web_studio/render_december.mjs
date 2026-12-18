#!/usr/bin/env node
/**
 * Render December 2026 listening Live2D videos in landscape (1280x720) and/or portrait (720x1280).
 * Usage: node render_december.mjs --exam=oeif_a2|oeif_b1|oeif_b2|fide|tef|all --layout=landscape|portrait|both [--workers=6]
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

const ALL_EXAMS = ['oeif_a2', 'oeif_b1', 'oeif_b2', 'fide', 'tef'];
const examArg = process.argv.find(a => a.startsWith('--exam='))?.split('=')[1] || 'all';
const layoutArg = process.argv.find(a => a.startsWith('--layout='))?.split('=')[1] || 'both';
const modeArg = process.argv.find(a => a.startsWith('--mode='))?.split('=')[1] || 'preview';
const workersArg = Number(process.argv.find(a => a.startsWith('--workers='))?.split('=')[1] || 6);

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

async function renderChunk({ chrome, url, exam, layout, width, height, startFrame, endFrame, fps, chunkPath }) {
  const browser = await puppeteer.launch({
    executablePath: chrome, headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--force-color-profile=srgb'],
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto(`${url}/december_listening.html?exam=${exam}&layout=${layout}&mode=${modeArg}`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.READY === true, { timeout: 30000 });

  const ff = spawn('ffmpeg', [
    '-y', '-v', 'error', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-r', String(fps), '-i', 'pipe:0',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', chunkPath,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });

  let lastKey = null, lastBuf = null;
  for (let f = startFrame; f < endFrame; f++) {
    const t = f / fps;
    const key = await page.evaluate(time => (window.stateKey ? window.stateKey(time) : null), t);
    let buf;
    if (key !== null && key === lastKey && lastBuf) {
      buf = lastBuf;
    } else {
      await page.evaluate(time => window.render(time), t);
      buf = await page.screenshot({ type: 'jpeg', quality: 92 });
      lastKey = key; lastBuf = buf;
    }
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await new Promise((res, rej) => ff.on('exit', c => (c === 0 ? res() : rej(new Error(`chunk exit ${c}`)))));
  await browser.close();
  if (errs.length) throw new Error(`Errors in ${exam}/${layout}: ${errs.slice(0, 3).join(' | ')}`);
}

const chrome = resolveChrome();
const { server, url } = await startServer();
const outRoot = path.join(__dirname, 'build', modeArg === 'full' ? 'december_production' : 'december_previews');
fs.mkdirSync(outRoot, { recursive: true });

try {
  for (const exam of exams) {
    const dataDir = path.join(__dirname, 'build', modeArg === 'full' ? `dec_full_${exam}` : `dec_${exam}`);
    const data = JSON.parse(fs.readFileSync(path.join(dataDir, 'data.json'), 'utf8'));
    const fps = data.fps || 24;
    const totalFrames = Math.ceil(data.duration * fps);
    const workers = Math.max(1, Math.min(workersArg, 8));

    for (const layout of layouts) {
      const width = layout === 'portrait' ? 720 : 1280;
      const height = layout === 'portrait' ? 1280 : 720;
      const t0 = Date.now();
      console.log(`=== Rendering [${modeArg}] ${exam} (${layout} ${width}x${height}, ${data.duration.toFixed(1)}s / ${totalFrames}f) ===`);
      const chunkSize = Math.ceil(totalFrames / workers);
      const chunks = [];
      const tasks = [];
      for (let w = 0; w < workers; w++) {
        const s = w * chunkSize;
        const e = Math.min(totalFrames, (w + 1) * chunkSize);
        if (s >= e) break;
        const cp = path.join(dataDir, `tmp_${layout}_${w}.mp4`);
        chunks.push(cp);
        tasks.push(renderChunk({ chrome, url, exam, layout, width, height, startFrame: s, endFrame: e, fps, chunkPath: cp }));
      }
      await Promise.all(tasks);

      const listPath = path.join(dataDir, `tmp_${layout}.txt`);
      fs.writeFileSync(listPath, chunks.map(c => `file '${c}'`).join('\n') + '\n');
      const suffix = modeArg === 'full' ? '' : '_preview';
      const finalMp4 = path.join(outRoot, `${exam}_${layout}${suffix}.mp4`);
      await new Promise((res, rej) => {
        const ff = spawn('ffmpeg', [
          '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listPath,
          '-i', path.join(dataDir, 'dialogue.wav'),
          '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
          '-shortest', '-movflags', '+faststart', finalMp4,
        ], { stdio: 'inherit' });
        ff.on('exit', c => (c === 0 ? res() : rej(new Error(`mux exit ${c}`))));
      });
      for (const c of chunks) fs.unlinkSync(c);
      fs.unlinkSync(listPath);
      console.log(`DONE ${finalMp4} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    }
  }
} finally {
  server.close();
}
