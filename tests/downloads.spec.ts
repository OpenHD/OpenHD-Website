import {test, expect, type Page} from '@playwright/test';
import snapshot from '../src/data/igor-downloads.snapshot.json';

const IGOR = 'https://igor.openhdfpv.org/api/site/downloads';
const WINDOWS_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';

/** Igor as the browser sees it: a newer answer than the build, including a tester-only build that must not show */
function liveAnswer() {
  const data = structuredClone(snapshot) as any;
  const iw = data.apps.find((a: any) => a.slug === 'imagewriter');
  const windows = iw.platforms.find((p: any) => p.slug === 'imagewriter-windows');
  windows.file = {slug: windows.slug, version: '9.9.9', channel: 'stable', releaseDate: '2026-12-01', filename: 'ImageWriter-9.9.9.exe',
    size: 52_428_800, sha256: 'a'.repeat(64), url: 'https://igor.openhdfpv.org/download/file/x/ImageWriter-9.9.9.exe'};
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
  await expect(page.getByText('Version 9.9.9 · recommended')).toBeVisible();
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
  // The ImageWriter falls back to the GitHub release while Igor has none
  await expect(page.getByRole('link', {name: /Windows/}).first()).toHaveAttribute('href', /github\.com\/OpenHD\/OpenHD-ImageWriter/);
});

test('boards are filtered, chosen and linked; older versions and checksums are there', async ({page}) => {
  await igor(page, 'down');
  await page.goto('/downloads');
  await page.getByRole('button', {name: /^Radxa/}).click();
  await expect(page.getByRole('list', {name: 'Boards'}).getByRole('button')).toHaveCount(
    new Set(snapshot.catalog.images.filter((i) => i.manufacturer === 'radxa').map((i) => i.device)).size,
  );
  await page.getByRole('button', {name: /ROCK 5B/}).click();
  await expect(page).toHaveURL(/#board-rock5b$/);
  await expect(page.getByRole('heading', {name: 'ROCK 5B', level: 3})).toBeVisible();
  const latest = snapshot.catalog.images.filter((i) => i.device === 'rock5b').sort((a, b) => b.version.localeCompare(a.version))[0];
  await expect(page.getByText(latest.extract_sha256)).toBeVisible();
  await page.getByRole('button', {name: /Older versions/}).click();
  await expect(page.getByRole('link', {name: /Download OpenHD 2\.4\.1/})).toBeVisible();

  // A link to a board opens it
  await page.goto('/downloads#board-x86');
  await expect(page.getByRole('heading', {name: 'Intel / AMD systems', level: 3})).toBeVisible();
  await expect(page.getByText('Lite', {exact: true})).toBeVisible();
  await expect(page.getByText('Desktop', {exact: true})).toBeVisible();
});

test('apps come from Igor; missing platforms ask for help', async ({page}) => {
  await igor(page, 'down');
  await page.goto('/downloads#qopenhd');
  const qopenhd = page.locator('#qopenhd');
  await expect(qopenhd.getByRole('link', {name: /Android \(ARMv8\)/})).toHaveAttribute('href', /igor\.openhdfpv\.org\/download\/file\/.+\.apk$/);
  await qopenhd.getByRole('button', {name: /iOS/}).click();
  const dialog = page.getByRole('dialog', {name: 'Help wanted: QOpenHD for iOS'});
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', {name: 'Close'}).click();
  await expect(dialog).toBeHidden();
});
