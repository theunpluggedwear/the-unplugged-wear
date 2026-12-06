#!/usr/bin/env node
'use strict';

/**
 * shifts.cjs — layout shift recorder for The Unplugged Wear's two apps.
 *
 *   node .opencode/skills/fix-layout-shift/scripts/shifts.cjs login   <config>
 *   node .opencode/skills/fix-layout-shift/scripts/shifts.cjs run     <config> <label>
 *   node .opencode/skills/fix-layout-shift/scripts/shifts.cjs compare <before-label> <after-label>
 *
 * What `run` does, per route and per width (Hard Rules 1 and 5):
 *   - Slow 4G (150ms RTT, 1.6 Mbps down / 0.75 Mbps up), cache disabled,
 *     4x CPU throttling on phone widths — always, no fast passes.
 *   - Records the Layout Instability API (values, times, and the elements that
 *     moved, from where to where) plus every user interaction in the page, so
 *     shifts within 500ms of an input are flagged `afterInput`.
 *   - Records a video; after each route it paints a red outline over every
 *     rectangle that shifted and holds it in the shot.
 *   - Scrolls the page once (lazy sections and infinite lists only shift when
 *     they come into view) unless the config says `scrollPass: false`.
 *
 * Requirements: Node 18+, `playwright-core` (pnpm add -D playwright-core),
 * and a Chrome-family browser (CHROME_PATH to point at one). `compare` also
 * needs ffmpeg on PATH for the side-by-side videos.
 *
 * Env: CHROME_PATH, HEADED=1, NO_OUTLINES=1, SHIFTS_ROOT=<repo root>.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync, execFileSync } = require('child_process');
const readline = require('readline');

const SCRIPT_DIR = __dirname;
const SKILL_DIR = path.resolve(SCRIPT_DIR, '..');
const REPO_ROOT = process.env.SHIFTS_ROOT
  ? path.resolve(process.env.SHIFTS_ROOT)
  : path.resolve(SKILL_DIR, '..', '..', '..');
const OUT_ROOT = path.join(REPO_ROOT, 'out', 'layout-shift');

const HELP = `shifts.cjs — layout shift recorder

  node .opencode/skills/fix-layout-shift/scripts/shifts.cjs login   <config>
      Open a real browser at the app, let the user sign in, and save the
      session to the config's storageState path (gitignored). No password
      ever passes through this script.

  node .opencode/skills/fix-layout-shift/scripts/shifts.cjs run     <config> <label>
      Record every route and flow in <config> at both widths on a slow,
      cold connection into out/layout-shift/<label>/videos/*.webm and
      out/layout-shift/<label>/report.{md,json}.

  node .opencode/skills/fix-layout-shift/scripts/shifts.cjs compare <before-label> <after-label>
      Build out/layout-shift/compare/<route>-<width>.mp4 (before left,
      after right) and a CLS before/after table. Needs ffmpeg on PATH.

Options: --routes=/only-this-route --width=390 --headed
Env: CHROME_PATH, HEADED=1, NO_OUTLINES=1, SHIFTS_ROOT=<repo root>
`;

// ---------------------------------------------------------------------------
// small helpers
// ---------------------------------------------------------------------------

function fail(message, extra) {
  console.error(`\nshifts: ${message}`);
  if (extra) console.error(extra);
  process.exit(1);
}

function info(message) {
  console.log(message);
}

function exists(p) {
  try {
    fs.accessSync(p);
    return true;
  } catch {
    return false;
  }
}

function slugify(routePath) {
  const cleaned = String(routePath)
    .replace(/[?#].*$/, '')
    .replace(/[\[\]:]/g, '')
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'home';
}

function resolveFrom(input) {
  const candidates = [
    path.resolve(process.cwd(), input),
    path.resolve(REPO_ROOT, input),
    path.resolve(SKILL_DIR, input),
  ];
  for (const candidate of candidates) if (exists(candidate)) return candidate;
  return path.resolve(process.cwd(), input);
}

function loadConfig(configPath) {
  const resolved = resolveFrom(configPath);
  if (!exists(resolved)) {
    fail(`config not found: ${configPath}`, `Looked in: ${candidatesList(configPath)}`);
  }
  let cfg;
  try {
    cfg = require(resolved);
  } catch (err) {
    fail(`could not load config ${configPath}`, err.message);
  }
  if (!cfg || !cfg.baseURL || !Array.isArray(cfg.routes)) {
    fail(`config ${configPath} must export { name, baseURL, routes: [...] }`);
  }
  cfg.__file = resolved;
  cfg.name = cfg.name || path.basename(resolved, '.config.cjs');
  cfg.widths = Array.isArray(cfg.widths) && cfg.widths.length ? cfg.widths : [390, 1440];
  cfg.flows = Array.isArray(cfg.flows) ? cfg.flows : [];
  cfg.network = Object.assign(
    { latencyMs: 150, downMbps: 1.6, upMbps: 0.75 },
    cfg.network || {},
  );
  cfg.quietMs = cfg.quietMs ?? 1200;
  cfg.settleMs = cfg.settleMs ?? 8000;
  cfg.storageState = cfg.storageState
    ? path.resolve(path.dirname(resolved), cfg.storageState)
    : path.join(OUT_ROOT, `storage-${cfg.name}.json`);
  return cfg;
}

function candidatesList(input) {
  return [...new Set([process.cwd(), REPO_ROOT, SKILL_DIR])].join(', ');
}

function loadPlaywright() {
  try {
    return require('playwright-core');
  } catch {
    fail(
      'playwright-core is not installed.',
      "Install it once (it is an optional, harness-only tool):\n" +
        '  pnpm add -D -w playwright-core\n' +
        'No app dependency changes are needed; the apps never import it.',
    );
  }
}

function findChrome() {
  if (process.env.CHROME_PATH && exists(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const home = os.homedir();
  const local = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
  const byPlatform = {
    win32: [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
      path.join(local, 'Google/Chrome/Application/chrome.exe'),
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    ],
    darwin: [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    ],
    linux: ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'],
  };
  for (const candidate of byPlatform[process.platform] || []) {
    if (exists(candidate)) return candidate;
  }
  for (const bin of ['google-chrome', 'chromium', 'chromium-browser']) {
    const probe = spawnSync(bin, ['--version'], { stdio: 'ignore' });
    if (!probe.error && probe.status === 0) return bin;
  }
  fail(
    'no Chrome-family browser found.',
    'Set CHROME_PATH to one, e.g. CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe".',
  );
}

// ---------------------------------------------------------------------------
// in-page collector: Layout Instability API + interaction timeline
// ---------------------------------------------------------------------------

function installShiftCollector() {
  const INPUT_WINDOW_MS = 500;
  const inputs = [];
  const noteInput = () => inputs.push(performance.now());
  window.addEventListener('pointerdown', noteInput, true);
  window.addEventListener('keydown', noteInput, true);
  window.addEventListener('input', noteInput, true);

  const nameOf = (node) => {
    if (!node) return 'unknown (possibly cross-origin)';
    if (node.nodeType === 3) {
      return `text "${String(node.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 48)}"`;
    }
    if (node.nodeType !== 1) return `node#${node.nodeType}`;
    const el = node;
    const tag = el.tagName.toLowerCase();
    const id = el.id ? `#${el.id}` : '';
    const cls =
      typeof el.className === 'string'
        ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 3).join('.')
        : '';
    const text = String(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 48);
    return `${tag}${id}${cls ? `.${cls}` : ''}${text ? ` "${text}"` : ''}`;
  };

  window.__shifts = [];
  // Shifts with hadRecentInput are excluded from the CLS metric by spec, but
  // they are still movement the visitor has to survive: a filter panel landing
  // a second after the tap, a control that vanishes, a scroll that jumps. Keep
  // them in their own list so they can be judged (Hard Rule 3) rather than
  // silently dropped.
  window.__shiftsAfterInput = [];
  try {
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry || !entry.value) continue;
        const at = entry.startTime;
        const lastInput = inputs.length ? inputs[inputs.length - 1] : -1;
        const nearInput = lastInput >= 0 && at >= lastInput && at - lastInput <= INPUT_WINDOW_MS;
        const sources = (entry.sources || []).map((s) => {
          const prev = s.previousRect || {};
          const curr = s.currentRect || {};
          const rect = (r) => ({
            x: Math.round(r.x || 0),
            y: Math.round(r.y || 0),
            w: Math.round(r.width || 0),
            h: Math.round(r.height || 0),
          });
          const p = rect(prev);
          const c = rect(curr);
          return { node: nameOf(s.node), from: p, to: c, dx: c.x - p.x, dy: c.y - p.y };
        });
        if (!sources.length) continue;
        const record = {
          value: Math.round(entry.value * 10000) / 10000,
          at: Math.round(at),
          hadRecentInput: Boolean(entry.hadRecentInput),
          afterInput: Boolean(entry.hadRecentInput) || nearInput,
          sources,
        };
        // CLS counts only entries without recent input.
        if (entry.hadRecentInput) window.__shiftsAfterInput.push(record);
        else window.__shifts.push(record);
      }
    });
    observer.observe({ type: 'layout-shift', buffered: true });
  } catch (err) {
    window.__shifts = [];
    window.__shiftsAfterInput = [];
    window.__shiftCollectorError = String(err);
  }
}

// ---------------------------------------------------------------------------
// browser driving
// ---------------------------------------------------------------------------

async function throttleCPU(cdp, rate) {
  // Chrome renamed this method (setCPUThrottling → setCPUThrottlingRate); try
  // both, and never let throttling kill a measurement.
  for (const method of ['Emulation.setCPUThrottling', 'Emulation.setCPUThrottlingRate']) {
    try {
      await cdp.send(method, { rate });
      return true;
    } catch {
      /* try the next name */
    }
  }
  info('  (note: this Chrome build does not expose CPU throttling)');
  return false;
}

async function newSession(browser, cfg, width) {
  const mobile = width <= 500;
  const height = mobile ? 844 : 900;
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
    storageState: !cfg.neverStorage && exists(cfg.storageState) ? cfg.storageState : undefined,
    recordVideo: { dir: OUT_ROOT, size: { width, height } },
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: cfg.network.latencyMs,
    downloadThroughput: (cfg.network.downMbps * 1024 * 1024) / 8,
    uploadThroughput: (cfg.network.upMbps * 1024 * 1024) / 8,
    connectionType: 'cellular3g',
  });
  if (mobile) await throttleCPU(cdp, 4);
  await context.addInitScript(installShiftCollector);
  page.setDefaultTimeout(15000);
  return { context, page, cdp, height };
}

async function readShifts(page) {
  return page.evaluate(() => {
    if (Array.isArray(window.__shifts)) return window.__shifts;
    return [];
  });
}

function sessionWindowCls(shifts) {
  let max = 0;
  let windowStart = null;
  let lastAt = null;
  let sum = 0;
  for (const shift of shifts) {
    if (windowStart === null || shift.at - lastAt > 1000 || shift.at - windowStart >= 5000) {
      windowStart = shift.at;
      sum = 0;
    }
    sum += shift.value;
    lastAt = shift.at;
    if (sum > max) max = sum;
  }
  return Math.round(max * 10000) / 10000;
}

function findFfmpeg() {
  if (process.env.FFMPEG_PATH && exists(process.env.FFMPEG_PATH)) return process.env.FFMPEG_PATH;
  const probe = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  if (!probe.error && (probe.status === 0 || probe.status === 1)) return 'ffmpeg';
  const pnpmDir = path.join(REPO_ROOT, 'node_modules', '.pnpm');
  if (exists(pnpmDir)) {
    for (const entry of fs.readdirSync(pnpmDir)) {
      if (!entry.startsWith('ffmpeg-static@')) continue;
      const candidate = path.join(pnpmDir, entry, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');
      if (exists(candidate)) return candidate;
    }
  }
  return null;
}

async function watchForShifts(page, opts) {
  const quietMs = opts.quietMs;
  const maxMs = opts.settleMs;
  const started = Date.now();
  let lastCount = -1;
  let lastChange = Date.now();
  while (Date.now() - started < maxMs) {
    const count = await page.evaluate(() => (window.__shifts || []).length).catch(() => 0);
    if (count !== lastCount) {
      lastCount = count;
      lastChange = Date.now();
    }
    if (Date.now() - lastChange >= quietMs) break;
    await page.waitForTimeout(200).catch(() => {});
  }
  return readShifts(page);
}

async function scrollPass(page) {
  await page
    .evaluate(async () => {
      const step = Math.max(240, Math.round(window.innerHeight * 0.6));
      for (let y = 0; y <= document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 250));
      }
      window.scrollTo(0, 0);
    })
    .catch(() => {});
}

async function outlineShifts(page, shifts) {
  if (!shifts.length || process.env.NO_OUTLINES) return;
  await page
    .evaluate((list) => {
      const color = '#ff1f1f';
      let z = 2147483000;
      for (const shift of list) {
        for (const source of shift.sources) {
          const r = source.to;
          if (!r || (r.w <= 0 && r.h <= 0)) continue;
          const box = document.createElement('div');
          box.setAttribute('data-tuw-shift-outline', '');
          box.style.cssText =
            `position:absolute;left:${r.x + window.scrollX}px;top:${r.y + window.scrollY}px;` +
            `width:${r.w}px;height:${r.h}px;outline:3px solid ${color};` +
            `outline-offset:-1px;border-radius:2px;z-index:${z--};pointer-events:none;`;
          document.body.appendChild(box);
        }
      }
    }, shifts.map((s) => ({ sources: s.sources })))
    .catch(() => {});
}

async function runSteps(page, steps) {
  const notes = [];
  for (const step of steps || []) {
    const [first, second] = Object.entries(step)[0] || [];
    try {
      if (first === 'click') {
        const target = second;
        let done = false;
        const roleBtn = page.getByRole('button', { name: target }).first();
        if (await roleBtn.count().catch(() => 0)) {
          await roleBtn.click({ timeout: 5000 });
          done = true;
        }
        if (!done) {
          const link = page.getByRole('link', { name: target }).first();
          if (await link.count().catch(() => 0)) {
            await link.click({ timeout: 5000 });
            done = true;
          }
        }
        if (!done) {
          await page.getByText(target, { exact: false }).first().click({ timeout: 5000 });
        }
        notes.push(`click: ${target}`);
      } else if (first === 'fill') {
        const [selector, value] = Array.isArray(second) ? second : [second, ''];
        await page.locator(selector).first().fill(value, { timeout: 5000 });
        notes.push(`fill: ${selector}`);
      } else if (first === 'press') {
        const [selector, key] = Array.isArray(second) ? second : [null, second];
        if (selector) await page.locator(selector).first().press(key, { timeout: 5000 });
        else await page.keyboard.press(key);
        notes.push(`press: ${key}`);
      } else if (first === 'scroll') {
        const amount = Number(second) || 800;
        await page.evaluate((y) => window.scrollBy(0, y), amount);
        notes.push(`scroll: ${amount}`);
      } else if (first === 'wait') {
        await page.waitForTimeout(Number(second) || 800);
        notes.push(`wait: ${second}ms`);
      } else {
        notes.push(`skipped unknown step: ${first}`);
      }
    } catch (err) {
      notes.push(`MISS ${first}: ${String(err.message || err).split('\n')[0]}`);
    }
    await page.waitForTimeout(step.wait ?? 600).catch(() => {});
  }
  return notes;
}

async function recordPage(cfg, label, entry, width) {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ executablePath: findChrome(), headless: !process.env.HEADED });
  let record;
  try {
    const { context, page } = await newSession(browser, cfg, width);
    const url = new URL(entry.path, cfg.baseURL).toString();
    const startedLabel = entry.name ? `${entry.path} [flow: ${entry.name}]` : entry.path;
    info(`  ▶ ${startedLabel} @ ${width}px`);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: cfg.maxLoadMs ?? 45000 });
    const title = await page.title().catch(() => '');
    const notes = [];
    let shifts = await watchForShifts(page, { quietMs: cfg.quietMs, settleMs: cfg.settleMs });
    if (cfg.scrollPass !== false && !entry.steps) {
      await scrollPass(page);
      shifts = await watchForShifts(page, { quietMs: cfg.quietMs, settleMs: cfg.settleMs });
    }
    if (entry.steps) {
      notes.push(...(await runSteps(page, entry.steps)));
      shifts = await readShifts(page);
      await page.waitForTimeout(cfg.flowHoldMs ?? 2200);
    }
    await outlineShifts(page, shifts);
    await page.waitForTimeout(1200);
    const cls = sessionWindowCls(shifts);
    // movement that carried `hadRecentInput`: excluded from CLS by spec, but
    // still movement the visitor had to survive
    const shiftsAfterInput = await page
      .evaluate(() => (Array.isArray(window.__shiftsAfterInput) ? window.__shiftsAfterInput : []))
      .catch(() => []);
    record = {
      path: entry.path,
      flow: entry.name || null,
      width,
      title,
      cls: Math.round(cls * 10000) / 10000,
      shifts,
      shiftsAfterInput,
      notes,
    };
    const video = page.video();
    await page.close();
    const videoDir = path.join(OUT_ROOT, label, 'videos');
    fs.mkdirSync(videoDir, { recursive: true });
    const file = `${slugify(entry.path)}${entry.name ? `-${slugify(entry.name)}` : ''}-${width}.webm`;
    if (video) await video.saveAs(path.join(videoDir, file));
    record.video = `videos/${file}`;
    await context.close();
  } finally {
    await browser.close().catch(() => {});
  }
  return record;
}

// ---------------------------------------------------------------------------
// reports
// ---------------------------------------------------------------------------

function shiftRows(shifts) {
  const rows = [];
  for (const shift of shifts) {
    for (const source of shift.sources) {
      rows.push(
        `| ${(shift.at / 1000).toFixed(2)}s | ${shift.value.toFixed(4)} | ${source.node.replace(/\|/g, '\\|')} | ` +
          `(${source.from.x},${source.from.y} ${source.from.w}×${source.from.h}) → ` +
          `(${source.to.x},${source.to.y} ${source.to.w}×${source.to.h}) Δ${source.dx},${source.dy}` +
          `${shift.afterInput ? ' | yes' : ''} |`,
      );
    }
  }
  return rows;
}

function writeReport(cfg, label, records) {
  const dir = path.join(OUT_ROOT, label);
  fs.mkdirSync(dir, { recursive: true });
  const json = {
    label,
    app: cfg.name,
    baseURL: cfg.baseURL,
    generatedAt: new Date().toISOString(),
    network: `Slow 4G (${cfg.network.latencyMs}ms, ${cfg.network.downMbps}/${cfg.network.upMbps} Mbps), cache disabled, 4x CPU under 500px`,
    pages: records,
  };
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(json, null, 2));

  const lines = [];
  lines.push(`# Layout shift report — ${cfg.name} — ${label}`);
  lines.push('');
  lines.push(`Run ${json.generatedAt} against ${cfg.baseURL} · ${json.network}`);
  lines.push('');
  lines.push('| page | width | shifts | CLS | video |');
  lines.push('| --- | --- | --- | --- | --- |');
  for (const r of records) {
    const worst = r.shifts.reduce((max, s) => Math.max(max, s.value), 0);
    lines.push(
      `| ${r.flow ? `${r.path} [${r.flow}]` : r.path} | ${r.width} | ${r.shifts.length} | ` +
        `${r.cls.toFixed(4)} | ${r.video}${r.error ? ' ⚠ failed' : ''} |`,
    );
  }
  const afterInputRows = records.filter((r) => (r.shiftsAfterInput || []).length);
  if (afterInputRows.length) {
    lines.push('');
    lines.push('## Movement excluded from CLS (`hadRecentInput`)');
    lines.push('');
    lines.push('Per the CLS spec these entries do not count toward the score. They are');
    lines.push('listed separately because a delayed filter update, a control that vanishes or');
    lines.push('a scroll that jumps is still something the visitor has to survive. Judge each');
    lines.push('one: did the user ask for this movement, right now?');
    lines.push('');
    lines.push('| page | width | excluded entries | worst | what moved |');
    lines.push('| --- | --- | --- | --- | --- |');
    for (const r of afterInputRows) {
      const worst = r.shiftsAfterInput.reduce((max, s) => Math.max(max, s.value), 0);
      const first = r.shiftsAfterInput[0].sources[0] || {};
      lines.push(
        `| ${r.path}${r.flow ? ` [${r.flow}]` : ''} | ${r.width} | ${r.shiftsAfterInput.length} | ` +
          `${worst.toFixed(4)} | ${first.node || '—'} |`,
      );
    }
  }
  lines.push('');
  lines.push('## Shifts, page by page');
  for (const r of records) {
    lines.push('');
    lines.push(`### ${r.path}${r.flow ? ` [${r.flow}]` : ''} — ${r.width}px (CLS ${r.cls.toFixed(4)})`);
    if (r.title) lines.push(``);
    lines.push(`<title>: ${r.title || '—'}`);
    if (r.notes && r.notes.length) {
      lines.push('');
      lines.push(`Flow notes: ${r.notes.join(' · ')}`);
    }
    if (!r.shifts.length) {
      lines.push('');
      lines.push('No layout shifts recorded.');
      continue;
    }
    lines.push('');
    lines.push('| at | value | element | moved (x,y w×h) | afterInput |');
    lines.push('| --- | --- | --- | --- | --- |');
    lines.push(...(shiftRows(r.shifts).length ? shiftRows(r.shifts) : ['| — | — | (sources unavailable) | — | — |']));
  }
  lines.push('');
  lines.push('Watch every video before reading these numbers twice (Hard Rule 5).');
  fs.writeFileSync(path.join(dir, 'report.md'), lines.join('\n'));
  return dir;
}

// ---------------------------------------------------------------------------
// commands
// ---------------------------------------------------------------------------

function parseFlags(argv) {
  const flags = {};
  const rest = [];
  for (const arg of argv) {
    const match = /^--([a-z-]+)(?:=(.*))?$/i.exec(arg);
    if (match) flags[match[1]] = match[2] === undefined ? true : match[2];
    else rest.push(arg);
  }
  return { flags, rest };
}

/**
 * Which (route|flow, width) passes a run should record.
 *
 * The filter is EXACT path matching. The original implementation was
 * `p === flags.routes || p.includes(flags.routes)`, so `--routes=/` matched
 * every path in the config (every path contains a slash) and ran the whole
 * matrix. `--routes=/shop` also pulled in nothing else by luck, which is why
 * the bug was only visible on the homepage filter. No filter supplied means
 * every route, which is the full-audit default.
 *
 * Returns [] when a filter matches nothing, so the caller can fail loudly
 * instead of silently running everything.
 */
function selectEntries(cfg, flags) {
  const widths = flags && flags.width ? [Number(flags.width)] : cfg.widths;
  const raw = flags && typeof flags.routes === 'string' ? flags.routes : null;
  const wantedList = raw ? raw.split(',').map((s) => s.trim()).filter(Boolean) : null;
  const wanted = (p) => !wantedList || wantedList.includes(p);
  const entries = [];
  for (const route of cfg.routes || []) {
    if (!wanted(route.path)) continue;
    for (const width of widths) entries.push({ entry: route, width });
  }
  for (const flow of cfg.flows || []) {
    // normalise: flows declare `route:` in the configs; everything downstream uses `path:`
    const entry = { path: flow.route || flow.path, name: flow.name, steps: flow.steps };
    if (!wanted(entry.path) && !(entry.name && wanted(entry.name))) continue;
    for (const width of widths) entries.push({ entry, width });
  }
  return entries;
}

async function cmdLogin(configPath) {
  const cfg = loadConfig(configPath);
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ executablePath: findChrome(), headless: false });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const target = new URL(cfg.loginPath || '/', cfg.baseURL).toString();
  info(`Opening ${target}. Sign in there yourself — this script never sees a password.`);
  await page.goto(target).catch((err) => fail(`could not open ${target}`, err.message));
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  await new Promise((resolve) => rl.question('Press Enter here once you are signed in: ', resolve));
  rl.close();
  fs.mkdirSync(path.dirname(cfg.storageState), { recursive: true });
  await context.storageState({ path: cfg.storageState });
  info(`Saved session → ${path.relative(REPO_ROOT, cfg.storageState) || cfg.storageState}`);
  if (!cfg.storageState.startsWith(OUT_ROOT)) {
    info('Add that path to .gitignore before committing.');
  } else {
    info('It sits under out/, which is already gitignored.');
  }
  await browser.close();
}

async function cmdRun(configPath, label, flags) {
  const cfg = loadConfig(configPath);
  if (!label) fail('`run` needs a label, e.g. "before" or "after".');
  loadPlaywright(); // fail early with install instructions, not after the first route
  const entries = selectEntries(cfg, flags || {});
  if (!entries.length) fail(`no routes matched (config: ${configPath}).`);

  info(`Recording ${cfg.name} → ${path.relative(REPO_ROOT, path.join(OUT_ROOT, label))} (${entries.length} passes)`);
  const records = [];
  for (const { entry, width } of entries) {
    try {
      records.push(await recordPage(cfg, label, entry, width));
    } catch (err) {
      info(`  ✗ ${entry.path} @ ${width}px failed: ${String(err.message || err).split('\n')[0]}`);
      records.push({ path: entry.path, flow: entry.name || null, width, title: '', cls: 0, shifts: [], notes: [`ERROR ${err.message}`], video: null, error: String(err.message || err) });
    }
  }
  const dir = writeReport(cfg, label, records);
  info(`Report: ${path.relative(REPO_ROOT, dir)}/report.md (+ report.json)`);
  info(`Videos: ${path.relative(REPO_ROOT, path.join(dir, 'videos'))}`);
  const failed = records.filter((r) => r.error).length;
  const withShifts = records.filter((r) => !r.error && r.shifts.length).length;
  info(
    `${records.length - failed - withShifts}/${records.length} pages clean, ` +
      `${withShifts} with shifts, ${failed} failed.`,
  );
  return records;
}

async function cmdCompare(beforeLabel, afterLabel) {
  if (!beforeLabel || !afterLabel) fail('`compare` needs two labels, e.g. `compare before after`.');
  const beforeDir = path.join(OUT_ROOT, beforeLabel);
  const afterDir = path.join(OUT_ROOT, afterLabel);
  for (const [label, dir] of [[beforeLabel, beforeDir], [afterLabel, afterDir]]) {
    if (!exists(path.join(dir, 'report.json'))) fail(`no report for "${label}": ${dir}/report.json missing`);
  }
  const before = JSON.parse(fs.readFileSync(path.join(beforeDir, 'report.json'), 'utf8'));
  const after = JSON.parse(fs.readFileSync(path.join(afterDir, 'report.json'), 'utf8'));
  const compareDir = path.join(OUT_ROOT, 'compare');
  fs.rmSync(compareDir, { recursive: true, force: true }); // drop stale videos from older pairs
  fs.mkdirSync(compareDir, { recursive: true });

  const ffmpegBin = findFfmpeg();
  const hasFfmpeg = Boolean(ffmpegBin);
  const made = [];
  const skipped = [];
  const key = (r) => `${r.path}${r.flow ? ` [${r.flow}]` : ''} @ ${r.width}px`;
  const beforePages = new Map(before.pages.map((r) => [key(r), r]));
  const afterPages = new Map(after.pages.map((r) => [key(r), r]));

  if (hasFfmpeg) {
    for (const [k, b] of beforePages) {
      const a = afterPages.get(k);
      const bVideo = b.video && path.join(beforeDir, b.video);
      const aVideo = a && a.video && path.join(afterDir, a.video);
      if (!a || !exists(bVideo) || !exists(aVideo)) {
        skipped.push(`${k} (video missing)`);
        continue;
      }
      const out = path.join(compareDir, `${slugify(b.path)}${b.flow ? `-${slugify(b.flow)}` : ''}-${b.width}.mp4`);
      try {
        execFileSync(
          ffmpegBin,
          [
            '-y', '-v', 'error',
            '-i', bVideo,
            '-i', aVideo,
            '-filter_complex',
            '[0:v]scale=720:-2:flags=fast_bilinear[l];[1:v]scale=720:-2:flags=fast_bilinear[r];[l][r]hstack=inputs=2,format=yuv420p',
            '-shortest', out,
          ],
          { stdio: 'ignore' },
        );
        made.push(out);
      } catch {
        skipped.push(`${k} (ffmpeg failed)`);
      }
    }
  } else {
    info('ffmpeg not found on PATH or in node_modules/.pnpm/ffmpeg-static — writing the CLS table only.');
  }

  const lines = [];
  lines.push(`# Layout shift, before → after (${before.label} → ${after.label})`);
  lines.push('');
  lines.push(`Run ${new Date().toISOString()} · ${before.network || ''}`);
  lines.push('');
  lines.push('| page | before CLS | after CLS | before shifts | after shifts | video |');
  lines.push('| --- | --- | --- | --- | --- | --- |');
  for (const [k, b] of beforePages) {
    const a = afterPages.get(k);
    const videoName = `${slugify(b.path)}${b.flow ? `-${slugify(b.flow)}` : ''}-${b.width}.mp4`;
    const has = a ? a.shifts.length === 0 && b.shifts.length > 0 : null;
    lines.push(
      `| ${k} | ${b.cls.toFixed(4)} | ${a ? a.cls.toFixed(4) : '—'} | ${b.shifts.length} | ${a ? a.shifts.length : '—'} | ` +
        `${hasFfmpeg && exists(path.join(compareDir, videoName)) ? `${videoName}` : '—'}${has ? ' ✅' : ''} |`,
    );
  }
  lines.push('');
  if (made.length) lines.push(`Side-by-side videos written to ${path.relative(REPO_ROOT, compareDir)} — watch every one.`);
  if (skipped.length) lines.push(`Skipped: ${skipped.join('; ')}`);
  lines.push('');
  lines.push('A red outline still flashing on the right side means that fix did not land — go back to Phase 4.');
  fs.writeFileSync(path.join(compareDir, 'summary.md'), lines.join('\n'));
  info(`Summary: ${path.relative(REPO_ROOT, path.join(compareDir, 'summary.md'))}`);
  if (made.length) info(`Videos: ${path.relative(REPO_ROOT, compareDir)} (${made.length})`);
}

// ---------------------------------------------------------------------------
// entry
// ---------------------------------------------------------------------------

async function main() {
  const argv = process.argv.slice(2);
  const command = argv[0];
  const { flags, rest } = parseFlags(argv.slice(1));
  if (!command || command === 'help' || command === '--help' || command === '-h') {
    info(HELP);
    return;
  }
  if (command === 'login') return cmdLogin(rest[0]);
  if (command === 'run') return cmdRun(rest[0], rest[1], flags);
  if (command === 'compare') return cmdCompare(rest[0], rest[1]);
  fail(`unknown command "${command}".`, HELP);
}

// Exported for the regression checks that pin the route filter and the
// session-window CLS rule. Running the file directly stays the CLI.
module.exports = {
  parseFlags,
  selectEntries,
  sessionWindowCls,
  findFfmpeg,
  slugify,
};

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}