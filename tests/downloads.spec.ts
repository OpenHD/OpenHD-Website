import {test, expect, type Page} from '@playwright/test';
import fs from 'fs';
import path from 'path';

// What the served build was made with (Igor at build time, or the snapshot): the tests expect exactly that,
// so a new release in Igor does not break them
const built = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'build', 'downloads-data.json'), 'utf8'));
const snapshot = built as {catalog: {images: any[]; devices: any[]}; apps: any[]};
const images: any[] = snapshot.catalog.images;
const boardsWith = (n: number) => [...new Set(images.map((i) => i.device))].filter((d) => new Set(images.filter((i) => i.device === d).map((i) => i.version)).size >= n);
/** A literal text inside a RegExp: labels like "Android (ARMv7)" */
const esc = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const newest = (device: string) => images.filter((i) => i.device === device).sort((a, b) => b.version.localeCompare(a.version, undefined, {numeric: true}))[0];

// The Igor the build asked (IGOR_URL), as the page asks the same one
const IGOR_BASE = (process.env.IGOR_URL || 'https://igor.openhdfpv.org').replace(/\/+$/, '');
const IGOR = `${IGOR_BASE}/api/site/downloads`;
const WINDOWS_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';

/** Igor as the browser sees it: a newer answer than the build, including a tester-only build that must not show */
function liveAnswer() {
  const data = structuredClone(snapshot) as any;
  const iw = data.apps.find((a: any) => a.slug === 'imagewriter');
  const windows = iw.platforms.find((p: any) => p.slug === 'imagewriter-windows');
  windows.file = {slug: windows.slug, version: '9.9.9', channel: 'stable', releaseDate: '2026-12-01', filename: 'ImageWriter-9.9.9.exe',
    size: 52_428_800, sha256: 'a'.repeat(64), url: `${IGOR_BASE}/download/file/x/ImageWriter-9.9.9.exe`};
  iw.latest = {version: '9.9.9', channel: 'stable', title: '', notes: '', releaseDate: '2026-12-01'};
  const nightly = {...data.catalog.images[0], id: 'nightly', version: '9.9.9-dev.1', channel: 'development'};
  data.catalog.images.push(nightly);
  return data;
}

async function igor(page: Page, answer: 'live' | 'down') {
  await page.route(IGOR, (route) =>
    answer === 'down' ? route.abort() : route.fulfill({json: liveAnswer(), headers: {'Access-Control-Allow-Origin': '*'}}),
  );
}

test('the ImageWriter for this system comes first, and the page takes newer data from Igor', async ({browser}, info) => {
  const context = await browser.newContext({userAgent: WINDOWS_UA, viewport: info.project.use.viewport!, colorScheme: info.project.use.colorScheme});
  const page = await context.newPage();
  await igor(page, 'live');
  await page.goto('/downloads');
  const primary = page.getByRole('link', {name: /Download for Windows/});
  await expect(primary).toHaveAttribute('href', /ImageWriter-9\.9\.9\.exe$/);
  // Windows is newer than the other installers: the button names its version, the heading none
  await expect(primary).toContainText('Version 9.9.9');
  await expect(page.getByText('Installer · recommended')).toBeVisible();
  // Development builds are for invited testers only
  await expect(page.getByText('9.9.9-dev.1')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({path: info.outputPath('downloads.png'), fullPage: true});
  await context.close();
});

test('without Igor the page shows what the build brought', async ({page}) => {
  await igor(page, 'down');
  await page.goto('/downloads');
  await expect(page.getByRole('heading', {name: 'OpenHD images'})).toBeVisible();
  const boards = new Set(snapshot.catalog.images.map((i) => i.device)).size;
  await expect(page.getByRole('button', {name: /All boards/})).toContainText(String(boards));
  // Igor's Windows installer, or the GitHub release while Igor has none
  const windows = snapshot.apps.find((a) => a.slug === 'imagewriter')?.platforms.find((p: any) => p.slug === 'imagewriter-windows')?.file;
  await expect(page.getByRole('link', {name: /^Windows/}).first()).toHaveAttribute('href', windows ? windows.url : /github\.com\/OpenHD\/OpenHD-ImageWriter/);
});

test('boards are filtered, chosen and linked; older versions, notes and checksums are there', async ({page}) => {
  const board = boardsWith(2)[0] ?? images[0].device;
  const device = snapshot.catalog.devices.find((d) => d.slug === board);
  const latest = newest(board);
  await igor(page, 'down');
  await page.goto('/downloads');
  const maker = snapshot.catalog.devices.find((d) => d.slug === board).manufacturer_name;
  await page.getByRole('toolbar', {name: 'Filter by manufacturer'}).getByRole('button', {name: new RegExp(`^${esc(maker)}`)}).click();
  await expect(page.getByRole('list', {name: 'Boards'}).getByRole('button')).toHaveCount(
    new Set(images.filter((i) => snapshot.catalog.devices.find((d) => d.slug === i.device)?.manufacturer === device.manufacturer).map((i) => i.device)).size,
  );
  await page.getByRole('list', {name: 'Boards'}).getByRole('button', {name: new RegExp(esc(device.name))}).click();
  await expect(page).toHaveURL(new RegExp(`#board-${esc(board)}$`));
  await expect(page.getByRole('heading', {name: device.name, level: 3})).toBeVisible();
  await expect(page.getByText(latest.extract_sha256)).toBeVisible();
  if (latest.description) await expect(page.getByText(latest.description).first()).toBeVisible();
  if (boardsWith(2).length) {
    await page.getByRole('button', {name: /Older versions/}).click();
    const older = images.find((i) => i.device === board && i.version !== latest.version);
    await expect(page.getByRole('link', {name: new RegExp(`Download OpenHD ${esc(older.version)}`)}).first()).toBeVisible();
    if (older.extract_sha256) await expect(page.getByText(older.extract_sha256)).toBeVisible();
  }

  // A link to a board opens it, and stays chosen when the visitor moves on
  const other = [...new Set(images.map((i) => i.device))].find((d) => d !== board) ?? board;
  const otherName = snapshot.catalog.devices.find((d) => d.slug === other).name;
  await page.goto(`/downloads#board-${other}`);
  await expect(page.getByRole('heading', {name: otherName, level: 3})).toBeVisible();
});

test('apps come from Igor; missing platforms ask for help', async ({page}) => {
  const app = snapshot.apps.find((a) => a.slug !== 'imagewriter' && a.platforms.some((p: any) => p.file));
  test.skip(!app, 'no app with a released installer in this build');
  await igor(page, 'down');
  await page.goto(`/downloads#${app.slug}`);
  const card = page.locator(`#${app.slug}`);
  const ready = app.platforms.find((p: any) => p.file);
  await expect(card.getByRole('link', {name: new RegExp(esc(ready.label))})).toHaveAttribute('href', ready.file.url);
  const missing = app.platforms.find((p: any) => !p.file);
  if (missing) {
    await card.getByRole('button', {name: new RegExp(esc(missing.label))}).click();
    const dialog = page.getByRole('dialog', {name: `Help wanted: ${app.name} for ${missing.label}`});
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', {name: 'Close'}).click();
    await expect(dialog).toBeHidden();
  }
});

test('the hash of a board is applied once, not again when Igor answers later', async ({page}) => {
  const first = images[0].device;
  const devices = Object.fromEntries(snapshot.catalog.devices.map((d) => [d.slug, d]));
  const otherMaker = images.map((i) => devices[i.device]).find((d) => d.manufacturer !== devices[first].manufacturer);
  test.skip(!otherMaker, 'needs boards of two manufacturers');
  // Igor answers only after the visitor filtered for another manufacturer
  let answer: () => void = () => {};
  const answered = new Promise<void>((resolve) => (answer = resolve));
  await page.route(IGOR, async (route) => {
    await answered;
    await route.fulfill({json: structuredClone(built), headers: {'Access-Control-Allow-Origin': '*'}});
  });
  await page.goto(`/downloads#board-${first}`);
  await expect(page.getByRole('heading', {name: devices[first].name, level: 3})).toBeVisible();
  const chip = page.getByRole('toolbar', {name: 'Filter by manufacturer'}).getByRole('button', {name: new RegExp(`^${esc(otherMaker.manufacturer_name)}`)});
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  const response = page.waitForResponse(IGOR);
  answer();
  await response;
  await page.waitForTimeout(300);
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', {name: devices[first].name, level: 3})).toHaveCount(0);
});

test('a manufacturer filter whose boards are gone after a refresh falls back to all boards', async ({page}) => {
  const devices = Object.fromEntries(snapshot.catalog.devices.map((d) => [d.slug, d]));
  const makers = [...new Set(images.map((i) => devices[i.device].manufacturer))];
  test.skip(makers.length < 2, 'needs boards of two manufacturers');
  const gone = makers[makers.length - 1];
  let answer: () => void = () => {};
  const answered = new Promise<void>((resolve) => (answer = resolve));
  await page.route(IGOR, async (route) => {
    await answered;
    const data = structuredClone(built);
    data.catalog.images = data.catalog.images.filter((i: any) => devices[i.device].manufacturer !== gone);
    await route.fulfill({json: data, headers: {'Access-Control-Allow-Origin': '*'}});
  });
  await page.goto('/downloads');
  const toolbar = page.getByRole('toolbar', {name: 'Filter by manufacturer'});
  const goneName = snapshot.catalog.devices.find((d) => d.manufacturer === gone).manufacturer_name;
  await toolbar.getByRole('button', {name: new RegExp(`^${esc(goneName)}`)}).click();
  const response = page.waitForResponse(IGOR);
  answer();
  await response;
  await expect(toolbar.getByRole('button', {name: /All boards/})).toHaveAttribute('aria-pressed', 'true');
  await expect(toolbar.getByRole('button', {name: new RegExp(`^${esc(goneName)}`)})).toHaveCount(0);
  const shown = await page.getByRole('heading', {level: 3}).first().textContent();
  expect(images.some((i) => devices[i.device].name === shown && devices[i.device].manufacturer !== gone)).toBe(true);
});

test('older versions show their release title and notes once', async ({page}) => {
  const board = boardsWith(2)[0];
  test.skip(!board, 'needs a board with two versions');
  const latest = newest(board);
  const older = images.find((i) => i.device === board && i.version !== latest.version);
  await page.route(IGOR, async (route) => {
    const data = structuredClone(built);
    data.catalog.releases = [
      ...data.catalog.releases.filter((r: any) => r.version !== older.version),
      {version: older.version, channel: 'stable', title: 'Older one', notes: 'Fixed the video\nNew radio settings', branch: null, release_date: older.release_date},
    ];
    await route.fulfill({json: data, headers: {'Access-Control-Allow-Origin': '*'}});
  });
  const response = page.waitForResponse(IGOR);
  await page.goto(`/downloads#board-${board}`);
  await response;
  await page.getByRole('button', {name: /Older versions/}).click();
  const summary = page.getByText(`OpenHD ${older.version}: Older one`);
  await expect(summary).toHaveCount(1);
  await summary.click();
  await expect(page.getByText('New radio settings')).toBeVisible();
});

test('a live answer the page cannot render keeps the build data', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(IGOR, async (route) => {
    const data = structuredClone(built);
    data.catalog.manufacturers = {broken: true};
    await route.fulfill({json: data, headers: {'Access-Control-Allow-Origin': '*'}});
  });
  const response = page.waitForResponse(IGOR);
  await page.goto('/downloads');
  await response;
  await expect(page.getByRole('heading', {name: 'OpenHD images'})).toBeVisible();
  await expect(page.getByRole('toolbar', {name: 'Filter by manufacturer'})).toBeVisible();
  expect(errors).toEqual([]);
});

test('the help dialog has a filled primary button', async ({page}) => {
  // Platforms with a pinned GitHub installer (FALLBACK_FILES in extras.ts) always offer a download
  const pinned = ['imagewriter-windows', 'imagewriter-ubuntu-noble', 'imagewriter-ubuntu-jammy'];
  const missing = built.apps.find((a: any) => a.slug === 'imagewriter').platforms.find((p: any) => !pinned.includes(p.slug));
  test.skip(!missing, 'needs an ImageWriter platform without a pinned installer');
  await page.route(IGOR, async (route) => {
    const data = structuredClone(built);
    // A platform without a pinned GitHub installer, so it really has no download
    data.apps.find((a: any) => a.slug === 'imagewriter').platforms.find((p: any) => p.slug === missing.slug).file = null;
    await route.fulfill({json: data, headers: {'Access-Control-Allow-Origin': '*'}});
  });
  const response = page.waitForResponse(IGOR);
  await page.goto('/downloads');
  await response;
  await page.getByRole('button', {name: new RegExp(`${esc(missing.label)}.*not available yet`)}).first().click();
  const telegram = page.getByRole('dialog').getByRole('link', {name: /Telegram/});
  await expect(telegram).toBeVisible();
  const background = await telegram.evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(background).toContain('gradient');
});

test('the build rejects Igor answers the page cannot render', async () => {
  const {wellFormed, loadDownloads} = require('../plugins/igor-downloads-plugin.js');
  expect(wellFormed(built)).toBe(true);
  const noFilename = structuredClone(built);
  const platform = noFilename.apps.flatMap((a: any) => a.platforms).find((p: any) => p.file);
  test.skip(!platform, 'needs an app file');
  delete platform.file.filename;
  expect(wellFormed(noFilename)).toBe(false);
  expect(wellFormed({generated: 'x'})).toBe(false);
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response(JSON.stringify({generated: 'x', source: 'y'}), {status: 200})) as typeof fetch;
  try {
    await expect(loadDownloads('https://igor.example')).rejects.toThrow(/cannot render/);
  } finally {
    globalThis.fetch = realFetch;
  }
});
