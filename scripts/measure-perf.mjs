// Measures real frame statistics inside a running RaceOrbit WebView2 window.
//
// 1. Start the app with remote debugging enabled (PowerShell):
//      $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS="--remote-debugging-port=9333"
//      npm run tauri dev
// 2. Keep the window visible and in the foreground, perf overlay on (Ctrl+Shift+P).
// 3. node scripts/measure-perf.mjs [port] [secondsPerQuality]
//
// For each quality level it switches the preset via the overlay, waits for the
// scene to settle, resets the window and samples for N seconds.
const port = Number(process.argv[2] ?? 9333);
const seconds = Number(process.argv[3] ?? 10);

const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = targets.find((t) => t.type === 'page' && t.title === 'RaceOrbit');
if (!page) throw new Error('RaceOrbit page not found on the debug port');

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let nextId = 1;
const pending = new Map();
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
};
function evaluate(expression) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
  return new Promise((res) => pending.set(id, (msg) => res(msg.result?.result?.value)));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const levels = ['low', 'medium', 'high'];
const results = [];
for (const q of levels) {
  const clicked = await evaluate(`(() => {
    const b = [...document.querySelectorAll('[role=radio]')].find(e => e.textContent.trim().toLowerCase() === '${q}');
    if (!b) return false; b.click(); return true; })()`);
  if (!clicked) throw new Error('Perf overlay not visible: press Ctrl+Shift+P in the app');
  await sleep(4000); // texture load / context rebuild / warm-up
  await evaluate('window.__RACEORBIT_PERF__.reset()');
  await sleep(seconds * 1000);
  const s = await evaluate('JSON.stringify(window.__RACEORBIT_PERF__.summarize())');
  results.push({ quality: q, ...JSON.parse(s) });
}
ws.close();

const fmt = (n, d = 1) => Number(n).toFixed(d);
console.log(`GPU: ${results[0].gpu}`);
console.log(`viewport ${results[0].width}x${results[0].height}, ${seconds}s per level`);
console.log('quality  dpr   fps    mean ms  p99 ms  long  render-cpu ms  draws  tris');
for (const r of results) {
  console.log(
    `${r.quality.padEnd(8)} ${fmt(r.dpr, 2)}  ${fmt(r.fps).padStart(5)}  ${fmt(r.frameMs, 2).padStart(7)}  ` +
    `${fmt(r.p99FrameMs).padStart(6)}  ${String(r.longFrames).padStart(4)}  ${fmt(r.renderCpuMs, 2).padStart(13)}  ` +
    `${String(r.drawCalls).padStart(5)}  ${(r.triangles / 1000).toFixed(1)}k`,
  );
}
