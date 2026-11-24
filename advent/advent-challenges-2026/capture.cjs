const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const puppeteer = require("../node_modules/puppeteer-core");

async function main() {
  const build = path.resolve(process.argv[2]);
  const server = http.createServer((request, response) => {
    const file = path.resolve(build, `.${new URL(request.url, "http://localhost").pathname}`);
    const mime = {".html":"text/html",".js":"text/javascript",".glb":"model/gltf-binary",".wasm":"application/wasm",
      ".jpg":"image/jpeg"};
    if (!file.startsWith(`${build}${path.sep}`) || !mime[path.extname(file)] || !fs.existsSync(file)) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {"Content-Type": mime[path.extname(file)]});
    fs.createReadStream(file).pipe(response);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH,
    args: ["--no-sandbox", "--allow-file-access-from-files", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 756, height: 440 });
    page.on("pageerror", error => console.error(error));
    const stillLunchbox = process.argv.includes("--still-lunchbox");
    const dialogue = process.argv.includes("--dialogue");
    const neutral = process.argv.includes("--neutral");
    const labels = process.argv.find(arg => arg.startsWith("--labels="))?.slice(9);
    const sceneArg = process.argv.find(arg => arg.startsWith("--scene="))?.slice(8);
    const castArg = process.argv.find(arg => arg.startsWith("--cast="))?.slice(7);
    for (const track of (neutral || sceneArg) ? ["tcf"] : stillLunchbox ? ["tcf"] : ["tcf", "tef"]) {
      const out = (neutral || sceneArg) ? path.join(build, "scene") : path.join(build, track, "scene");
      fs.mkdirSync(out, { recursive: true });
      const variant = (process.argv.includes("--redesign") || dialogue) ? "-r4" : "";
      const query = dialogue ? `?dialogue${process.argv.includes("--larger-cast") ? "&larger-cast" : ""}${process.argv.includes("--refined-cast") ? "&refined-cast" : ""}${neutral ? "&neutral" : ""}${sceneArg ? `&scene=${encodeURIComponent(sceneArg)}` : ""}${castArg ? `&cast=${encodeURIComponent(castArg)}` : ""}${labels ? `&labels=${encodeURIComponent(labels)}` : ""}`
        : stillLunchbox ? "?still-lunchbox" : "";
      await page.goto(`http://127.0.0.1:${server.address().port}/scene.html${query}#${track}${variant}`);
      await page.reload();
      if (dialogue) {
        await page.waitForFunction(() => typeof window.drawPose === "function", {timeout: 25000});
        for (let phase=0; phase<16; phase++) {
          for (let who=0; who<3; who++) {
            for(let mouth=0; mouth<(who===0 ? 1 : 5); mouth++) {
              await page.evaluate((p,w,m)=>window.drawPose(p/16,w,m/4),phase,who,mouth);
              await page.screenshot({path:path.join(out,`pose-${phase}-${who}-${mouth}.jpg`),quality:93});
            }
          }
        }
        continue;
      }
      await page.waitForFunction(() => typeof window.drawFrame === "function", { timeout: 25000 });
      for (let i = 0; i < 72; i++) {
        await page.evaluate(phase => window.drawFrame(phase), i / 72);
        await page.screenshot({path: path.join(out, `frame-${String(i).padStart(3,"0")}.png`)});
      }
    }
  } finally { await browser.close(); server.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
