import { chromium } from 'playwright';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const artifactDir = process.env.ARTIFACT_DIR || path.join(root, 'docs/screenshots');
const port = 4175;
const base = `http://127.0.0.1:${port}`;

async function waitForServer(url, ms = 30000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      /* retry */
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error('Preview server did not start');
}

function track(page, label) {
  const logs = [];
  page.on('pageerror', (error) => {
    const line = `${error.name}: ${error.message}`;
    // Chromium reports a transient socket ErrorEvent with this message while Realtime connects.
    if (error.message === 'A network error occurred.') {
      console.warn(label, line);
      return;
    }
    logs.push(line);
    console.error(label, 'pageerror:', error.message, error.stack);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      logs.push(`console ${msg.text()}`);
      console.error(label, 'console:', msg.text());
    }
  });
  page.on('requestfailed', (request) => {
    console.warn(label, 'requestfailed', request.url(), request.failure()?.errorText);
  });
  return logs;
}

async function commission(page, name, customize) {
  await page.goto(`${base}/?netdebug=1`);
  await page.getByLabel('Name').fill(name);
  if (customize) await customize(page);
  await page.getByRole('button', { name: 'Signal the fleet' }).click();
}

const preview = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(port)], {
  cwd: root,
  detached: true,
  stdio: 'ignore',
});

let browser;
try {
  await waitForServer(`${base}/`);
  browser = await chromium.launch({ headless: true });
  const contextA = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const contextB = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();
  const logsA = track(pageA, 'A');
  const logsB = track(pageB, 'B');

  await commission(pageA, 'Ada');
  await pageA.getByRole('button', { name: 'Create room' }).click();
  await pageA.waitForFunction(() => window.__fpv?.status === 'joined' && (window.__fpv.players?.length ?? 0) >= 1, null, {
    timeout: 20000,
  });
  const room = await pageA.locator('#room-code').innerText();
  const channel = await pageA.locator('#channel-name').innerText();
  if (!/^[A-Z0-9]{4}$/.test(room.trim())) throw new Error(`Unexpected room code: ${room}`);
  if (channel.trim() !== `fpv-navy:${room.trim()}`) throw new Error(`Unexpected channel: ${channel}`);

  await commission(pageB, 'Bea', async (page) => {
    const headgear = page.locator('.fpv-option-row', { hasText: 'Headgear' });
    await headgear.locator('button').nth(1).click();
    const complexion = page.locator('.fpv-option-row', { hasText: 'Complexion' });
    await complexion.locator('.fpv-swatch').last().click();
  });
  await pageB.getByLabel('Room code').fill(room.trim());
  await pageB.getByRole('button', { name: 'Join room' }).click();

  const bothAboard = () => {
    const names = (window.__fpv?.players ?? []).map((player) => player.name).sort();
    return window.__fpv?.status === 'joined' && names.includes('Ada') && names.includes('Bea');
  };
  await pageA.waitForFunction(bothAboard, null, { timeout: 20000 });
  await pageB.waitForFunction(bothAboard, null, { timeout: 20000 });
  await pageA.screenshot({ path: path.join(artifactDir, 'multiplayer-lobby.png') });

  await pageA.getByRole('button', { name: 'Mark ready' }).click();
  await pageB.getByRole('button', { name: 'Mark ready' }).click();
  await pageA.waitForFunction(
    () => {
      const start = document.querySelector('#start-match');
      const players = window.__fpv?.players ?? [];
      return start && !start.disabled && players.length >= 2 && players.every((player) => player.ready);
    },
    null,
    { timeout: 15000 },
  );
  await pageA.getByRole('button', { name: 'Weigh anchor', exact: true }).click();

  await pageA.waitForFunction(() => window.__fpv?.phase === 'playing', null, { timeout: 15000 });
  await pageB.waitForFunction(() => window.__fpv?.phase === 'playing', null, { timeout: 15000 });
  await pageA.waitForTimeout(700);
  await pageA.evaluate(() => {
    for (const el of document.querySelectorAll('div')) {
      if (el.querySelector('canvas')) continue;
      if (el.textContent?.includes('Click to man the deck')) el.style.display = 'none';
    }
  });
  await pageA.screenshot({ path: path.join(artifactDir, 'multiplayer-battle.png') });

  const before = await pageB.evaluate(() => window.__fpv?.remotes?.[0] ?? null);
  if (!before) throw new Error(`Bea has no remote captain: ${JSON.stringify(await pageB.evaluate(() => window.__fpv))}`);
  await pageA.bringToFront();
  await pageA.keyboard.down('w');
  await pageA.waitForTimeout(1600);
  await pageA.keyboard.up('w');
  await pageB.waitForFunction(
    (start) => {
      const remote = window.__fpv?.remotes?.[0];
      if (!remote) return false;
      const dx = remote.x - start.x;
      const dz = remote.z - start.z;
      return Math.hypot(dx, dz) > 3;
    },
    before,
    { timeout: 10000 },
  );

  const adaId = await pageA.evaluate(() => window.__fpv?.selfId);
  await pageA.keyboard.press('Space');
  await pageB.waitForFunction((id) => window.__fpv?.lastFireFrom === id, adaId, { timeout: 8000 });

  const solo = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  let sockets = 0;
  solo.on('websocket', () => {
    sockets += 1;
  });
  await solo.goto(`${base}/`);
  await solo.getByRole('button', { name: /Weigh anchor/ }).click();
  await solo.waitForFunction(() => document.body.innerText.includes('Wave'), null, { timeout: 10000 });
  await solo.waitForTimeout(500);
  if (sockets !== 0) throw new Error(`Solo mode opened ${sockets} websocket(s)`);
  const debug = await solo.evaluate(() => window.__fpv);
  if (debug) throw new Error('Solo mode published multiplayer debug state');

  if (logsA.length || logsB.length) {
    throw new Error(`Page errors\nA: ${logsA.join('\n')}\nB: ${logsB.join('\n')}`);
  }
  console.log(`Multiplayer smoke passed for fpv-navy:${room.trim()}`);
} finally {
  if (browser) {
    await Promise.race([
      browser.close(),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]);
  }
  try {
    process.kill(-preview.pid, 'SIGTERM');
  } catch {
    preview.kill('SIGTERM');
  }
}
