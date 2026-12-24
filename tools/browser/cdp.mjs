// A small browser driver with no packages: the installed Google Chrome, headless,
// with its own temporary profile, spoken to over the DevTools protocol.
//   const s = await serve('games/scent-sort'); const b = await launch({ w: 390, h: 844 });
//   await b.goto(s.url); await b.tap('#btn-home'); await b.shot('x.png'); await b.close(); s.close();
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function serve(dir) {
  const base = resolve(dir);
  const srv = createServer((q, a) => {
    let f = resolve(join(base, decodeURIComponent(q.url.split('?')[0])));
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if ((f !== base && !f.startsWith(base + sep)) || !existsSync(f)) return a.writeHead(404).end();
    a.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(f));
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${srv.address().port}/`, close: () => { srv.closeAllConnections(); srv.close(); } };
}

export async function launch({ w = 390, h = 844, touch = true, reduced = false, dpr = 2 } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'cdp-'));
  const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--mute-audio', '--hide-scrollbars', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const quit = () => { try { proc.kill('SIGKILL'); } catch { /* gone */ } };
  process.on('exit', quit);
  const port = await new Promise((r, no) => {
    let s = '';
    proc.stderr.on('data', (d) => { s += d; const m = s.match(/127\.0\.0\.1:(\d+)/); if (m) r(m[1]); });
    setTimeout(() => no(new Error('Chrome did not start')), 15000).unref();
  });
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const wait = new Map();
  const errors = [];
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const p = wait.get(m.id); wait.delete(m.id); return m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
  };
  const send = (method, params = {}) => new Promise((ok, no) => { wait.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); });
  await send('Page.enable');
  await send('Runtime.enable');
  const size = (W, H) => send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: touch });
  await size(w, h);
  if (touch) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  if (reduced) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const ev = async (code) => {
    const r = await send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const point = async (type, x, y) => (touch
    ? send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x, y }] })
    : send('Input.dispatchMouseEvent', { type: { down: 'mousePressed', move: 'mouseMoved', up: 'mouseReleased' }[type], x, y, button: 'left', clickCount: 1 }));
  const told = new Set();
  const measure = (root) => ev(`const out = []; const W = innerWidth, H = innerHeight; for (const e of document.querySelectorAll(${JSON.stringify(root)} + ' *')) { if (e.closest('svg') && e.tagName !== 'svg') continue; const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let p = e.parentElement, clip = false; while (p) { const o = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(o.overflowX + o.overflowY)) { clip = true; break; } p = p.parentElement; }
      const n = e.id || (typeof e.className === 'string' ? e.className : '') || e.tagName; if (r.right > W + 1 || r.left < -1) { if (!clip) out.push('wide:' + n); }
      if (e.scrollWidth > e.clientWidth + 1 && /(hidden|clip)/.test(s.overflowX) && e.clientWidth && e.innerText) out.push('cut:' + n);
      if (e.matches('button, a, input') && !e.disabled && (r.width < 40 || r.height < 40)) { const cx = r.x + r.width / 2, cy = r.y + r.height / 2; const at = (x, y) => { const t = document.elementFromPoint(x, y); return t && (e === t || e.contains(t)); };
        // a wider invisible touch area counts; something hidden behind a card is not measured
        if (at(cx, cy) && !((r.width >= 40 || (at(cx - 19, cy) && at(cx + 19, cy))) && (r.height >= 40 || (at(cx, cy - 19) && at(cx, cy + 19))))) out.push('small:' + n + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); } } return [...new Set(out)];`);
  const b = {
    send, ev, size, errors, point,
    goto: async (url, ms = 1200) => { await send('Page.navigate', { url }); await sleep(ms); },
    shot: async (f) => writeFileSync(f, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')),
    tapAt: async (x, y) => { await point('down', x, y); await sleep(30); await point('up', x, y); },
    // Taps the middle of an element with a real touch. Fails if something covers it.
    tap: async (sel, ms = 250) => {
      const r = await ev(`const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.offsetParent !== null || x.getClientRects().length); if (!e) return null;
        e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2; const t = document.elementFromPoint(x, y);
        return { x, y, hit: !!t && (e === t || e.contains(t) || t.contains(e)), over: t && (t.id || t.className?.baseVal || t.className || t.tagName) };`);
      if (!r) throw new Error(`tap: ${sel} is not on screen`);
      if (!r.hit) throw new Error(`tap: ${sel} is covered by ${r.over}`);
      await b.tapAt(r.x, r.y); await sleep(ms);
    },
    drag: async (x0, y0, x1, y1, { steps = 8, hold = 0, ms = 14 } = {}) => {
      await point('down', x0, y0); await sleep(hold || 20);
      for (let k = 1; k <= steps; k++) { await point('move', x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps); await sleep(ms); }
      await point('up', x1, y1); await sleep(60);
    },
    until: async (code, ms = 8000) => { const end = Date.now() + ms; for (;;) { const v = await ev(`return ${code}`); if (v) return v; if (Date.now() > end) throw new Error(`timeout: ${code}`); await sleep(80); } },
    // What sticks out of the screen, or is too small to touch. With AUDIT=1 it also prints
    // text that is under 12 px, too pale for its background, or cut off at the bottom.
    fit: async (root = 'body') => {
      if (process.env.AUDIT) for (const line of await ev(READABLE.replace('ROOT', JSON.stringify(root)))) if (!told.has(line)) { told.add(line); console.log('READ', `${w}x${h}`, line); }
      return measure(root);
    },
    close: async () => { try { ws.close(); } catch { /* closed */ } const gone = new Promise((r) => proc.once('exit', r)); quit(); await gone; await sleep(100); rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); },
  };
  return b;
}

// Text of its own, its size, and its contrast against the nearest painted background
// (for a gradient: the stop that is worst for it).
const READABLE = `const out = [];
  const lum = ([r, g, b]) => [r, g, b].map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const cols = (t) => [...t.matchAll(/rgba?\\(([^)]+)\\)/g)].map((m) => m[1].split(/[ ,/]+/).map(Number));
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const e of document.querySelectorAll(ROOT + ' *')) {
    if (e.closest('svg') || e.closest('[aria-hidden=true]') || e.closest('[disabled]') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const text = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).join(' ').trim();
    if (!text || !/[a-z0-9]/i.test(text)) continue;
    const s = getComputedStyle(e); const size = parseFloat(s.fontSize); const n = (e.className || e.tagName) + ' in ' + (e.parentElement.className || e.parentElement.tagName) + ' "' + text.slice(0, 24) + '"';
    if (size < 12) out.push('tiny ' + size + ' ' + n);
    if (e.scrollHeight > e.clientHeight + 2 && /(hidden|clip)/.test(s.overflowY) && e.clientHeight) out.push('cut ' + n);
    let bg = null; for (let p = e; p && !bg; p = p.parentElement) { const q = getComputedStyle(p); const g = cols(q.backgroundImage).filter((c) => (c[3] ?? 1) > 0.6); if (g.length) bg = g; else { const c = cols(q.backgroundColor)[0]; if (c && (c[3] ?? 1) > 0.6) bg = [c]; } }
    if (!bg) continue; const c = cols(s.color)[0]; if (!c) continue; const a = c[3] ?? 1;
    const worst = Math.min(...bg.map((q) => ratio(c.slice(0, 3).map((v, i) => v * a + q[i] * (1 - a)), q)));
    if (worst < (size >= 24 || (size >= 18.6 && +s.fontWeight >= 700) ? 3 : 4.5)) out.push('pale ' + worst.toFixed(1) + ' ' + n);
  }
  return out;`;
