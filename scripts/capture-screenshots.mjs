import { chromium } from 'playwright';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const outDir = path.join(root, 'docs/screenshots');

async function waitForServer(url, ms = 30000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error('Server did not start');
}

const preview = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '4173'], {
  cwd: root,
  stdio: 'pipe',
});

await waitForServer('http://127.0.0.1:4173/');

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader-webgl', '--enable-webgl'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

page.on('pageerror', (e) => console.error('page error:', e.message));

await page.goto('http://127.0.0.1:4173/');
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(outDir, '01-character-creator.png') });

await page.getByRole('button', { name: /Weigh anchor/i }).click();
await page.waitForFunction(() => {
  const c = document.querySelector('canvas');
  return c && c.width >= 100;
});

await page.goto('http://127.0.0.1:4173/?screenshot=1');
await page.getByRole('button', { name: /Weigh anchor/i }).click();
await page.waitForFunction(() => {
  const c = document.querySelector('canvas');
  return c && c.width >= 100;
});
await page.waitForTimeout(500);

for (let i = 0; i < 3; i++) {
  await page.keyboard.press('Space');
  await page.waitForTimeout(700);
}
await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(outDir, '03-battle-in-game.png') });

await browser.close();
preview.kill('SIGTERM');
console.log('Screenshots saved to docs/screenshots/');
process.exit(0);