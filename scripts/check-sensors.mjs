import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const ratchetPath = path.join(root, 'sensor-ratchet.json');
const workspaces = [
  { dir: 'tuw-website', src: 'src' },
  { dir: 'tuw-admin', src: 'src' },
  { dir: 'packages/heart', src: 'src' },
];
const sensorRules = [
  'complexity',
  'max-depth',
  'max-lines-per-function',
  'no-nested-ternary',
  'sonarjs/cognitive-complexity',
  '@typescript-eslint/no-unnecessary-condition',
  '@typescript-eslint/no-floating-promises',
  '@typescript-eslint/switch-exhaustiveness-check',
  'sonarjs/no-duplicated-branches',
  'sonarjs/no-identical-expressions',
];
const newFileLocCap = 250;

const args = process.argv.slice(2);
const update = args.includes('--update');
const fileArgs = args.filter((arg) => !arg.startsWith('--'));

function eslintBin(wsDir) {
  return path.join(root, wsDir, 'node_modules', 'eslint', 'bin', 'eslint.js');
}

function runEslint(wsDir, targets) {
  const bin = eslintBin(wsDir);
  if (!fs.existsSync(bin)) {
    console.error(`eslint not installed for ${wsDir}; run pnpm install`);
    process.exit(1);
  }
  const result = spawnSync(process.execPath, [bin, '--format', 'json', ...targets], {
    cwd: path.join(root, wsDir),
    encoding: 'utf8',
    maxBuffer: 128 * 1024 * 1024,
  });
  const stdout = result.stdout || '';
  try {
    return JSON.parse(stdout);
  } catch {
    console.error(`eslint produced no JSON for ${wsDir}`);
    if (result.stderr) console.error(result.stderr.slice(0, 4000));
    process.exit(1);
  }
}

function workspaceFor(file) {
  const normalized = file.replace(/\\/g, '/');
  for (const ws of workspaces) {
    const prefix = `${ws.dir}/${ws.src}/`;
    if (normalized.startsWith(prefix)) return ws;
  }
  return null;
}

function countWorkspace(ws, targets) {
  const results = runEslint(ws.dir, targets);
  const files = {};
  for (const entry of results) {
    const rel = path.relative(root, entry.filePath).replace(/\\/g, '/');
    if (rel.includes('/generated/')) continue;
    const counts = {};
    for (const rule of sensorRules) counts[rule] = 0;
    for (const message of entry.messages) {
      if (message.ruleId && sensorRules.includes(message.ruleId)) counts[message.ruleId] += 1;
    }
    counts.loc = fs.readFileSync(entry.filePath, 'utf8').split(/\r?\n/).length;
    files[rel] = counts;
  }
  return files;
}

function collect() {
  const files = {};
  if (fileArgs.length) {
    const byWorkspace = new Map();
    for (const file of fileArgs) {
      const ws = workspaceFor(file);
      if (!ws) {
        console.error(`outside sensor scope: ${file}`);
        process.exit(1);
      }
      if (!byWorkspace.has(ws.dir)) byWorkspace.set(ws.dir, { ws, targets: [] });
      byWorkspace.get(ws.dir).targets.push(path.relative(path.join(root, ws.dir), path.join(root, file)).replace(/\\/g, '/'));
    }
    for (const { ws, targets } of byWorkspace.values()) Object.assign(files, countWorkspace(ws, targets));
    return files;
  }
  for (const ws of workspaces) Object.assign(files, countWorkspace(ws, [ws.src]));
  return files;
}

function totals(files) {
  const result = {};
  for (const rule of sensorRules) result[rule] = 0;
  result.loc = 0;
  for (const counts of Object.values(files)) {
    for (const key of Object.keys(result)) result[key] += counts[key] || 0;
  }
  return result;
}

const files = collect();
const sortedFiles = Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));

if (update) {
  const payload = { generatedAt: new Date().toISOString(), totals: totals(sortedFiles), files: sortedFiles };
  fs.writeFileSync(ratchetPath, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(`sensor ratchet updated: ${JSON.stringify(payload.totals)}`);
  process.exit(0);
}

if (!fs.existsSync(ratchetPath)) {
  console.error('missing sensor-ratchet.json; run node scripts/check-sensors.mjs --update');
  process.exit(1);
}

const ratchet = JSON.parse(fs.readFileSync(ratchetPath, 'utf8'));
const failures = [];
for (const [file, counts] of Object.entries(sortedFiles)) {
  const allowed = ratchet.files[file];
  for (const rule of sensorRules) {
    const cap = allowed ? allowed[rule] || 0 : 0;
    if ((counts[rule] || 0) > cap) failures.push(`${file} ${rule}: ${counts[rule]} > ${cap}`);
  }
  const locCap = allowed ? allowed.loc || 0 : newFileLocCap;
  if (counts.loc > locCap) failures.push(`${file} loc: ${counts.loc} > ${locCap}`);
}
const currentTotals = totals(sortedFiles);
for (const rule of sensorRules) {
  if (currentTotals[rule] > (ratchet.totals[rule] || 0)) {
    failures.push(`total ${rule}: ${currentTotals[rule]} > ${ratchet.totals[rule] || 0}`);
  }
}

if (failures.length) {
  console.error(`sensor ratchet failed:\n${failures.join('\n')}`);
  process.exit(1);
}
console.log(`sensor ratchet ok: ${JSON.stringify(currentTotals)}`);
