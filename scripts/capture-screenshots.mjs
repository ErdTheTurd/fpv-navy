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
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(outDir, '01-character-creator.png'), fullPage: false });

await page.getByRole('button', { name: /Weigh anchor/i }).click();
await page.waitForFunction(() => {
  const c = document.querySelector('canvas');
  return c && c.width >= 100 && c.height >= 100;
});
const diag = await page.evaluate(() => {
  const canvas = document.querySelector('canvas');
  const gl = canvas?.getContext('webgl2') || canvas?.getContext('webgl');
  return { w: canvas?.width, h: canvas?.height, gl: !!gl };
});
console.log('canvas diag', diag);
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(outDir, '02-battle-click-to-play.png'), fullPage: false });

await page.locator('div').filter({ hasText: 'Click to man the deck' }).first().click({ force: true });
await page.waitForTimeout(400);

// Fire and sail briefly for a more interesting battle frame
await page.keyboard.down('KeyW');
await page.waitForTimeout(1500);
await page.keyboard.up('KeyW');
await page.keyboard.press('Space');
await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(outDir, '03-battle-in-game.png'), fullPage: false });

await browser.close();
preview.kill('SIGTERM');
console.log('Screenshots saved to docs/screenshots/');