// Records measured numbers into receipts.json. Never hand-edit the keys this script owns.
// Run with `npm run receipts`. It serves the production build (./dist) locally, drives it in headless
// Chromium, and merges its result into receipts.json. Other keys in the file are left as they are.
//
// frameBudget (R12.8): the app has one requestAnimationFrame caller (the shared Frame_Loop), so the
// time spent inside each rAF callback is the time all registered Effects take to draw one frame.
// The run turns the Effects on: reveal (Shatter), candle glow, creatures, atmosphere, and Possession.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const receiptsPath = path.join(root, 'receipts.json');
const BUDGET_MS = 8;
const PORT = 4175;
const VIEWPORT = { width: 1280, height: 720 };
const SAMPLE_MS = 6000;

function fail(message) {
  console.error(`receipts: ${message}`);
  process.exit(1);
}

function percentile(sorted, p) {
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

const round = (n) => Math.round(n * 1000) / 1000;

async function waitForServer(url, child) {
  for (let i = 0; i < 100; i += 1) {
    if (child.exitCode !== null) fail('the preview server exited early. Run `npm run build` and check for errors.');
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  fail(`the preview server did not answer at ${url}. Is port ${PORT} free?`);
}

// Collects, per animation frame, how long the page spent in requestAnimationFrame callbacks.
const instrument = () => {
  const samples = [];
  window.__frameSamples = samples;
  const original = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) =>
    original((time) => {
      const start = performance.now();
      try {
        callback(time);
      } finally {
        samples.push(performance.now() - start);
      }
    });
};

async function measureFrameBudget(baseUrl) {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: VIEWPORT });
    await page.addInitScript(instrument);
    await page.goto(baseUrl);
    await page.getByLabel('Pick a demo page').selectOption('bakery');
    await page.getByRole('button', { name: 'Reveal the twin' }).click();
    await page.locator('.mark').first().waitFor({ state: 'visible', timeout: 15_000 });
    const possession = page.getByRole('group', { name: 'Possession' });
    await possession.getByRole('button', { name: 'Hear it', exact: true }).click();
    // Sweep the pointer across the mirror so the glow and creature effects work.
    const steps = 30;
    for (let i = 0; i < steps; i += 1) {
      await page.mouse.move(120 + (i * (VIEWPORT.width - 240)) / steps, 200 + (i % 5) * 60);
      await page.waitForTimeout(SAMPLE_MS / steps);
    }
    const running = await page.evaluate(() => document.documentElement.getAttribute('data-frame-loop'));
    const samples = await page.evaluate(() => window.__frameSamples);
    if (samples.length < 60) {
      fail(`only ${samples.length} frames were drawn, so the number would mean nothing. Check that the Effects are running (data-frame-loop was "${running}").`);
    }
    const sorted = [...samples].sort((a, b) => a - b);
    const mean = samples.reduce((sum, v) => sum + v, 0) / samples.length;
    return {
      method:
        'Headless Chromium, production build. Time inside requestAnimationFrame callbacks per frame (the shared Frame_Loop, so all Effects together) while the bakery demo is revealed, Possession is playing and the pointer sweeps the Mirror.',
      budgetMs: BUDGET_MS,
      viewport: VIEWPORT,
      sampleWindowMs: SAMPLE_MS,
      frames: samples.length,
      meanMs: round(mean),
      p50Ms: round(percentile(sorted, 50)),
      p95Ms: round(percentile(sorted, 95)),
      maxMs: round(sorted[sorted.length - 1]),
      withinBudget: percentile(sorted, 95) <= BUDGET_MS,
      machine: { cpu: os.cpus()[0]?.model ?? 'unknown', cores: os.cpus().length, platform: `${os.platform()} ${os.arch()}` },
      browser: browser.version(),
    };
  } finally {
    await browser.close();
  }
}

async function main() {
  if (!existsSync(path.join(root, 'dist', 'index.html'))) {
    console.log('receipts: no dist/ found, running `npm run build` first.');
    const build = spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' });
    if (build.status !== 0) fail('the build failed. Fix it, then run `npm run receipts` again.');
  }
  const vite = path.join(root, 'node_modules', '.bin', 'vite');
  const server = spawn(vite, ['preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
  const baseUrl = `http://localhost:${PORT}/`;
  try {
    await waitForServer(baseUrl, server);
    const frameBudget = await measureFrameBudget(baseUrl);
    const receipts = existsSync(receiptsPath) ? JSON.parse(readFileSync(receiptsPath, 'utf8')) : {};
    receipts.frameBudget = frameBudget;
    writeFileSync(receiptsPath, `${JSON.stringify(receipts, null, 2)}\n`);
    console.log(
      `receipts: frameBudget p50 ${frameBudget.p50Ms} ms, p95 ${frameBudget.p95Ms} ms, max ${frameBudget.maxMs} ms over ${frameBudget.frames} frames (budget ${BUDGET_MS} ms). Written to receipts.json.`,
    );
  } finally {
    server.kill();
  }
}

main().catch((error) => {
  fail(`${error instanceof Error ? error.message : String(error)}`);
});
