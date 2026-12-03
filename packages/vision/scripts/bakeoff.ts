/* eslint-disable no-restricted-imports -- Node CLI for the team, never bundled into the browser. */
// Bake-off harness (S-00-2 AC4): score photo readers on the labelled set in
// fixtures/vision/ and record the result in docs/VISION_EVAL.md.
//
//   node packages/vision/scripts/bakeoff.ts --check
//       validate fixtures/vision/*.labels.json and list the photos
//   node packages/vision/scripts/bakeoff.ts --run fake [--write]
//       harness self-test with the fake reader (never written as a real result)
//   node packages/vision/scripts/bakeoff.ts --run on-device --model lfm2.5-vl-450m [--out run.json] [--write]
//       the real on-device reader in headless Chromium (same worker and model
//       files as the phone). Needs @huggingface/transformers installed and
//       huggingface.co reachable — both BLOCKED in the team session (2026-12-03).
//   node packages/vision/scripts/bakeoff.ts --run cloud --live [--max-photos 20] [--out run.json] [--write]
//       Gemini, LIVE calls (GEMINI_API_KEY in the environment). At most once
//       per sprint, never in CI (docs/TESTING.md §4).
//   node packages/vision/scripts/bakeoff.ts --predictions run.json [--write] [--notes "..."]
//       score a saved run
//
// Uses the compiled workspace packages (dist/, built by `npm install`).
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  MAX_PHOTO_EDGE,
  PHOTO_JPEG_QUALITY,
  formatEvalRow,
  insertEvalRow,
  scoreBakeoff,
  validateLabels,
  type BakeoffRun,
  type PhotoLabels,
} from '@lemmecook/core';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const evalPath = join(repoRoot, 'docs/VISION_EVAL.md');
const PHOTO_EXT = /\.(jpe?g|png|webp)$/i;

const { values } = parseArgs({
  options: {
    /** Another labelled folder (harness self-tests). Results from it are never written. */
    fixtures: { type: 'string' },
    check: { type: 'boolean', default: false },
    run: { type: 'string' },
    model: { type: 'string', default: 'lfm2.5-vl-1.6b' },
    live: { type: 'boolean', default: false },
    'max-photos': { type: 'string', default: '20' },
    predictions: { type: 'string' },
    out: { type: 'string' },
    write: { type: 'boolean', default: false },
    notes: { type: 'string', default: '' },
  },
});

const fixturesDir = values.fixtures ?? join(repoRoot, 'fixtures/vision');

function out(line = ''): void {
  process.stdout.write(`${line}\n`);
}

function fail(message: string, code = 1): never {
  process.stderr.write(`${message}\n`);
  process.exit(code);
}

interface LabelledPhoto {
  name: string;
  path: string;
  labels: PhotoLabels;
}

function loadSet(): LabelledPhoto[] {
  if (!existsSync(fixturesDir)) return [];
  const files = readdirSync(fixturesDir);
  const set: LabelledPhoto[] = [];
  const problems: string[] = [];
  for (const file of files.filter((f) => f.endsWith('.labels.json')).sort()) {
    const name = file.replace(/\.labels\.json$/, '');
    const photo = files.find((f) => PHOTO_EXT.test(f) && f.replace(PHOTO_EXT, '') === name);
    if (!photo) {
      problems.push(`${file}: no photo named ${name}.jpg`);
      continue;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(join(fixturesDir, file), 'utf8'));
    } catch {
      problems.push(`${file}: not valid JSON`);
      continue;
    }
    const labels = validateLabels(parsed);
    if (typeof labels === 'string') problems.push(`${file}: ${labels}`);
    else set.push({ name, path: join(fixturesDir, photo), labels });
  }
  if (problems.length > 0) fail(`Labelled set has problems:\n  ${problems.join('\n  ')}`);
  return set;
}

function requireSet(): LabelledPhoto[] {
  const set = loadSet();
  if (set.length === 0) {
    fail(
      'No labelled photos in fixtures/vision/ yet (see fixtures/vision/README.md). ' +
        'The set is pending: nothing scored, nothing written.',
      2,
    );
  }
  return set;
}

/** Headless Chromium on a Vite dev server, so readers run exactly as in the app. */
async function withBrowser<T>(fn: (page: import('@playwright/test').Page) => Promise<T>): Promise<T> {
  const { createServer, defaultClientConditions } = await import('vite');
  const { chromium } = await import('@playwright/test');
  const server = await createServer({
    root: join(repoRoot, 'packages/vision'),
    configFile: false,
    logLevel: 'error',
    resolve: { conditions: ['source', ...defaultClientConditions] },
    server: { port: 0, fs: { allow: [repoRoot] } },
    plugins: [
      {
        name: 'bakeoff-page',
        configureServer(s) {
          s.middlewares.use((req, res, next) => {
            if (req.url !== '/') return next();
            res.setHeader('content-type', 'text/html');
            res.end('<!doctype html><meta charset="utf-8"><title>LemmeCook bake-off</title>');
          });
        },
      },
    ],
  });
  await server.listen();
  const url = server.resolvedUrls?.local[0];
  if (!url) fail('Could not start the bake-off page.');
  const browser = await chromium.launch({ args: ['--enable-unsafe-webgpu'] });
  try {
    const page = await browser.newPage();
    await page.goto(url);
    return await fn(page);
  } finally {
    await browser.close();
    await server.close();
  }
}

/** Resize like the app does (longest edge 1600 px, JPEG q0.85). */
async function resizeInPage(page: import('@playwright/test').Page, bytes: Buffer): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ([b64, maxEdge, quality]) => {
      const blob = await (await fetch(`data:application/octet-stream;base64,${b64}`)).blob();
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
      const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const out = await canvas.convertToBlob({ type: 'image/jpeg', quality });
      const buf = new Uint8Array(await out.arrayBuffer());
      let s = '';
      for (const byte of buf) s += String.fromCharCode(byte);
      return btoa(s);
    },
    [bytes.toString('base64'), MAX_PHOTO_EDGE, PHOTO_JPEG_QUALITY] as const,
  );
  return Buffer.from(base64, 'base64');
}

async function runInBrowser(kind: 'fake' | 'on-device', modelId: string, set: LabelledPhoto[]): Promise<BakeoffRun> {
  return withBrowser(async (page) => {
    const run: BakeoffRun = { reader: kind, model: modelId, photos: {} };
    let maxTotalBytes = 0;
    for (const photo of set) {
      const jpeg = await resizeInPage(page, readFileSync(photo.path));
      const result = await page.evaluate(
        async ([b64, kindArg, model]) => {
          const vision = await import('/src/index.ts');
          const w = window as unknown as { __reader?: unknown };
          w.__reader ??= kindArg === 'fake' ? vision.createFakeOnDeviceReader({ stepMs: 0 }) : vision.createOnDeviceReader({ model });
          const reader = w.__reader as ReturnType<typeof vision.createFakeOnDeviceReader>;
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          let totalBytes = 0;
          const r = await reader.read(
            { bytes, mimeType: 'image/jpeg', width: 0, height: 0 },
            { onProgress: (p: { totalBytes?: number }) => { totalBytes = Math.max(totalBytes, p.totalBytes ?? 0); } },
          );
          return { items: r.items.map((i: { name: string }) => i.name), ms: r.ms, model: r.model, totalBytes };
        },
        [jpeg.toString('base64'), kind, modelId] as const,
      );
      run.model = result.model;
      maxTotalBytes = Math.max(maxTotalBytes, result.totalBytes);
      run.photos[photo.name] = { items: result.items, ms: result.ms };
      out(`  ${photo.name}: ${result.items.length} items in ${(result.ms / 1000).toFixed(1)} s`);
    }
    run.device = /\((\w+)\)$/.exec(run.model)?.[1] ?? kind;
    if (maxTotalBytes > 0) run.downloadMb = Math.round(maxTotalBytes / (1024 * 1024));
    return run;
  });
}

async function runCloud(set: LabelledPhoto[], maxPhotos: number): Promise<BakeoffRun> {
  if (!values.live) fail('Cloud scoring makes LIVE Gemini calls. Re-run with --live to confirm (at most once per sprint).');
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) fail('GEMINI_API_KEY is not set in the environment.');
  if (set.length > maxPhotos) fail(`The set has ${set.length} photos; --max-photos is ${maxPhotos}. Raise it deliberately.`);
  const ai = await import('@lemmecook/ai');
  const transport = ai.createRestTransport({ apiKey });
  const model = process.env.GEMINI_MODEL || ai.DEFAULT_GEMINI_MODEL;
  const resized = await withBrowser(async (page) => {
    const list: { name: string; jpeg: Buffer }[] = [];
    for (const photo of set) list.push({ name: photo.name, jpeg: await resizeInPage(page, readFileSync(photo.path)) });
    return list;
  });
  const run: BakeoffRun = { reader: 'cloud', model, device: 'cloud', photos: {} };
  for (const { name, jpeg } of resized) {
    const res = await ai.scanPhoto(transport, { image: { mimeType: 'image/jpeg', base64: jpeg.toString('base64') } }, { model });
    run.photos[name] = { items: res.items.map((i) => i.name), ms: res.ms };
    out(`  ${name}: ${res.items.length} items in ${(res.ms / 1000).toFixed(1)} s`);
  }
  return run;
}

function report(set: LabelledPhoto[], run: BakeoffRun): void {
  const labels = Object.fromEntries(set.map((p) => [p.name, p.labels]));
  const result = scoreBakeoff(labels, run);
  out();
  out(`Reader: ${run.reader} — ${run.model}`);
  for (const p of result.perPhoto) {
    out(`  ${p.name}: found ${Math.round(p.score.found * 100)}%, wrong ${Math.round(p.score.wrong * 100)}%, ${p.seconds.toFixed(1)} s`);
  }
  out(`Total over ${result.photos} photos: found ${Math.round(result.score.found * 100)}%, wrong ${Math.round(result.score.wrong * 100)}%, median ${result.medianSeconds.toFixed(1)} s`);
  if (result.missing.length) out(`Unanswered: ${result.missing.join(', ')}`);
  if (values.out) {
    writeFileSync(values.out, `${JSON.stringify(run, null, 2)}\n`);
    out(`Saved run to ${values.out}`);
  }
  if (values.write) {
    if (run.reader === 'fake' || values.fixtures) {
      out('Not writing: fake reader or a non-standard photo folder is a harness self-test, not a result.');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const notes = [values.notes, 'speed measured on the harness machine, not a phone'].filter(Boolean).join('; ');
    const row = formatEvalRow(today, run, result, notes);
    writeFileSync(evalPath, insertEvalRow(readFileSync(evalPath, 'utf8'), row));
    out(`Wrote to docs/VISION_EVAL.md:\n${row}`);
  }
}

async function main(): Promise<void> {
  if (values.check) {
    const set = loadSet();
    out(set.length === 0 ? 'No labelled photos yet (set pending).' : `${set.length} labelled photos:`);
    for (const p of set) out(`  ${p.name} (${basename(p.path)}): ${p.labels.items.length} items, ${p.labels.licence}`);
    return;
  }
  if (values.predictions) {
    const set = requireSet();
    report(set, JSON.parse(readFileSync(values.predictions, 'utf8')) as BakeoffRun);
    return;
  }
  const set = requireSet();
  if (values.run === 'fake' || values.run === 'on-device') {
    report(set, await runInBrowser(values.run, values.model ?? 'lfm2.5-vl-1.6b', set));
  } else if (values.run === 'cloud') {
    report(set, await runCloud(set, Number(values['max-photos'])));
  } else {
    fail('Use --check, --run fake|on-device|cloud, or --predictions <file>. See the top of this file.');
  }
}

try {
  await main();
} catch (err) {
  fail(`Bake-off stopped: ${err instanceof Error ? err.message.split('\n')[0] : String(err)}`);
}
