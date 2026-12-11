import {test, expect, type Page} from '@playwright/test';
import fs from 'fs';
import path from 'path';
import {createRequire} from 'module';

const plugin = createRequire(__filename)('../plugins/hardware-plugin.js');

// What the served build was made with (the hardware database at build time, or the snapshot)
const built = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'build', 'hardware-data.json'), 'utf8'));
const items: any[] = built.items;
const boards = items.filter((i) => i.kind === 'board');
const IGOR = `${(process.env.IGOR_URL || 'https://igor.openhdfpv.org').replace(/\/+$/, '')}/api/site/downloads`;

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test('the catalog lists every board still supported, discontinued ones on request', async ({page}) => {
  await page.goto('/hardware');
  const active = boards.filter((b) => b.lifecycle !== 'discontinued');
  const cards = page.locator('main ul li a h2');
  await expect(cards).toHaveCount(active.length);
  for (const b of active) await expect(page.getByRole('heading', {name: b.name, exact: true})).toBeVisible();
  await expect(page.getByText(`${active.length} boards`)).toBeVisible();

  await page.getByLabel(/Show discontinued/).check();
  await expect(cards).toHaveCount(boards.length);
  await expect(page).toHaveURL(/old=1/);
  await noOverflow(page);
});

test('search and kind live in the address, so links and reloads keep the view', async ({page}) => {
  await page.goto('/hardware?kind=wifi');
  await expect(page.getByRole('button', {name: /WiFi adapters/})).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel(/Search WiFi adapters/).fill('8812bu');
  const expected = items.filter((i) => i.kind === 'wifi' && i.chipset === 'rtl8812bu');
  await expect(page.locator('main ul li a h2')).toHaveCount(expected.length);
  await expect(page).toHaveURL(/kind=wifi&q=8812bu/);
  await page.reload();
  await expect(page.getByLabel(/Search WiFi adapters/)).toHaveValue('8812bu');
  await expect(page.locator('main ul li a h2')).toHaveCount(expected.length);

  await page.getByLabel(/Search WiFi adapters/).fill('no such thing 123');
  await expect(page.getByText('Nothing matches')).toBeVisible();
  await expect(page.getByRole('link', {name: 'Tell us about it'})).toHaveAttribute('href', /github\.com\/OpenHD\/hardware\/issues\/new\?template=hardware\.yml/);
});

test('ground stations only, the documented first choice on top', async ({page}) => {
  await page.goto('/hardware?role=ground');
  const ground = boards.filter((b) => b.lifecycle !== 'discontinued' && (b.roles ?? []).includes('ground'));
  const cards = page.locator('main ul li a h2');
  // The filter applies once the page has read the address
  await expect(cards).toHaveCount(ground.length);
  expect((await cards.allTextContents()).sort()).toEqual(ground.map((b) => b.name).sort());
  const first = [...ground].filter((b) => b.support?.['2.6'] === 'recommended').sort((a, b) => (a.ranking?.ground ?? 99) - (b.ranking?.ground ?? 99))[0];
  await expect(cards.first()).toHaveText(first.name);
});

test('every entry has its own page', async ({request}) => {
  for (const i of items) {
    const r = await request.get(i.path);
    expect(r.status(), i.path).toBe(200);
  }
});

test('a board page shows status per version, guides and the cameras for it', async ({page, request}) => {
  const cm4 = items.find((i) => i.id === 'raspberry-pi-cm4');
  await page.goto(cm4.path);
  await expect(page.getByRole('heading', {level: 1, name: cm4.name})).toBeVisible();
  await expect(page.locator('header').getByText(/^Evo 2\.6\s*Recommended$/)).toBeVisible();
  await expect(page.locator('header').getByText(/^Albatross 3\.0\s*Not known yet$/)).toBeVisible();
  for (const d of cm4.docLinks) {
    const link = page.getByRole('link', {name: `Guide for ${d.label}`});
    await expect(link).toBeVisible();
    expect((await request.get((await link.getAttribute('href'))!)).status()).toBe(200);
  }
  for (const c of cm4.related.cameras.slice(0, 3)) await expect(page.getByRole('link', {name: c.name, exact: true})).toBeVisible();
  await expect(page.getByText(/not checked again yet/)).toBeVisible();
  await expect(page.getByRole('link', {name: 'Edit on GitHub'})).toHaveAttribute('href', 'https://github.com/OpenHD/hardware/edit/main/data/boards/raspberry-pi-cm4.yaml');
  await noOverflow(page);
});

test('a board with a stable image links to it on the downloads page', async ({page}) => {
  const downloads = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'build', 'downloads-data.json'), 'utf8'));
  const withImage = new Set(downloads.catalog.images.map((i: any) => i.device));
  const board = boards.find((b) => b.target && withImage.has(b.target.id) && b.lifecycle !== 'discontinued');
  const without = boards.find((b) => b.target && !withImage.has(b.target.id) && b.lifecycle !== 'discontinued');
  await page.route(IGOR, (route) => route.abort());
  if (without) {
    await page.goto(without.path);
    await expect(page.getByText(`The downloads page has no stable image for ${without.target.name} yet.`)).toBeVisible();
    await expect(page.getByRole('link', {name: /Download image/})).toHaveCount(0);
  }
  await page.goto(board.path);
  await page.getByRole('link', {name: `Download image (${board.target.name})`}).click();
  await expect(page).toHaveURL(new RegExp(`/downloads#board-${board.target.id}$`));
  await expect(page.locator(`#board-${board.target.id} button`)).toHaveAttribute('aria-current', 'true');
});

test('warnings stand out, and pictures are credited', async ({page}) => {
  const blm = items.find((i) => i.id === 'blm8812eu');
  await page.goto(blm.path);
  await expect(page.getByRole('note')).toContainText('No FCC or CE certification');
  await expect(page.getByRole('img', {name: blm.images[0].alt})).toBeVisible();
  await expect(page.getByText(/Picture: OpenHD website/)).toBeVisible();
  await expect(page.getByRole('link', {name: blm.related.chipset.name})).toHaveAttribute('href', /\/hardware\/chipset\/rtl8812eu$/);
});

test('the docs sidebar and the navbar lead to the catalog', async ({page}, info) => {
  await page.goto('/hardware/wifi-adapters');
  if (info.project.name === 'desktop') {
    await expect(page.getByRole('link', {name: 'Hardware', exact: true}).first()).toHaveAttribute('href', /\/hardware$/);
    await expect(page.locator('.theme-doc-sidebar-container').getByRole('link', {name: 'Hardware catalog'})).toHaveAttribute('href', /\/hardware$/);
  }
});

test('a role in a link does not hide other kinds', async ({page}) => {
  await page.goto('/hardware?kind=camera&role=air');
  const cameras = items.filter((i) => i.kind === 'camera' && i.lifecycle !== 'discontinued');
  await expect(page.locator('main ul li a h2')).toHaveCount(cameras.length);
});

test('the download button follows the data /downloads shows, also Igor\'s live answer', async ({page}) => {
  const downloads = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'build', 'downloads-data.json'), 'utf8'));
  const withImage = new Set(downloads.catalog.images.map((i: any) => i.device));
  const board = boards.find((b) => b.target && !withImage.has(b.target.id) && b.lifecycle !== 'discontinued' && downloads.catalog.devices.some((d: any) => d.slug === b.target.id));
  test.skip(!board, 'every board has an image');
  const live = structuredClone(downloads);
  live.catalog.images.push({...live.catalog.images[0], id: 'live-new', device: board.target.id, name: `${board.target.name} image`});
  await page.route(IGOR, (route) => route.fulfill({json: live, headers: {'Access-Control-Allow-Origin': '*'}}));
  await page.goto(board.path);
  await page.getByRole('link', {name: `Download image (${board.target.name})`}).click();
  await expect(page.locator(`#board-${board.target.id} button`)).toHaveAttribute('aria-current', 'true');
});

test('a link to a board without a stable image says so on /downloads', async ({page}) => {
  const downloads = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'build', 'downloads-data.json'), 'utf8'));
  const withImage = new Set(downloads.catalog.images.map((i: any) => i.device));
  const device = downloads.catalog.devices.find((d: any) => !withImage.has(d.slug));
  test.skip(!device, 'every device has an image');
  await page.route(IGOR, (route) => route.abort());
  await page.goto(`/downloads#board-${device.slug}`);
  await expect(page.getByRole('status').filter({hasText: 'no stable image'})).toContainText(device.name);
  await page.locator('[aria-label="Boards"] button').first().click();
  await expect(page.getByRole('status').filter({hasText: 'no stable image'})).toHaveCount(0);
});

test('remote data the pages cannot render is refused, so the build uses the snapshot', () => {
  const hw = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'hardware.snapshot.json'), 'utf8'));
  expect(plugin.wellFormed(hw)).toBe(true);
  const ranged = structuredClone(hw);
  ranged.boards[0].support_ranges = {'2.6': 'supported', '2.6.2': 'unsupported', '>=3.0.0-rc1 <3.0.2': 'experimental'};
  expect(plugin.wellFormed(ranged), 'version ranges are accepted').toBe(true);
  expect(plugin.prepare(ranged).items.find((i: any) => i.id === ranged.boards[0].id).support_ranges).toEqual(ranged.boards[0].support_ranges);
  const broken = [
    (h: any) => (h.boards[0].support_ranges = {'2.6.2': 'great'}),
    (h: any) => (h.boards[0].links = {}),
    (h: any) => (h.boards[0].support = {'2.6': 'great'}),
    (h: any) => (h.boards[0].images = [{file: 'x'}]),
    (h: any) => (h.wifi[0].antennas = [{count: '2'}]),
    (h: any) => (h.cameras[0].sensor = {name: 'x'}),
    (h: any) => (h.schema_version = 2),
    (h: any) => (h.boards = []),
  ];
  for (const breakIt of broken) {
    const h = structuredClone(hw);
    breakIt(h);
    expect(plugin.wellFormed(h), breakIt.toString()).toBe(false);
  }
  expect(plugin.safeUrl('javascript:alert(1)')).toBeNull();
});

test('a manufacturer icon from the feed is only a local file key', () => {
  const hw = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'hardware.snapshot.json'), 'utf8'));
  const m = hw.manufacturers.find((x: any) => x.imagewriter?.icon);
  m.imagewriter.icon = 'x") , url("https://example.com/track';
  const item = plugin.prepare(hw).items.find((i: any) => i.maker?.id === m.id);
  expect(item.maker.icon).toBeNull();
});

test('going back to a board link after a missing one selects it again', async ({page}) => {
  const downloads = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'build', 'downloads-data.json'), 'utf8'));
  const withImage = new Set(downloads.catalog.images.map((i: any) => i.device));
  const missing = downloads.catalog.devices.find((d: any) => !withImage.has(d.slug));
  test.skip(!missing, 'every device has an image');
  await page.route(IGOR, (route) => route.abort());
  await page.goto('/downloads');
  const buttons = page.locator('[aria-label="Boards"] li');
  const second = await buttons.nth((await buttons.count()) > 1 ? 1 : 0).getAttribute('id');
  await page.goto(`/downloads#${second}`);
  await expect(page.locator(`#${second} button`)).toHaveAttribute('aria-current', 'true');
  await page.evaluate((slug) => (window.location.hash = `board-${slug}`), missing.slug);
  await expect(page.getByRole('status').filter({hasText: 'no stable image'})).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('status').filter({hasText: 'no stable image'})).toHaveCount(0);
  await expect(page.locator(`#${second} button`)).toHaveAttribute('aria-current', 'true');
});

test('only pages that can show a download or the note ask Igor', async ({page}) => {
  let asked = 0;
  await page.route(IGOR, (route) => {
    asked++;
    return route.abort();
  });
  const quiet = [items.find((i) => i.kind === 'camera'), boards.find((b) => b.target && b.lifecycle === 'discontinued')].filter(Boolean);
  for (const entry of quiet) {
    await page.goto(entry.path);
    await expect(page.locator('main h1')).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(asked, entry.id).toBe(0);
  }
  for (const board of [boards.find((b) => b.target && !b.target.archived && b.lifecycle !== 'discontinued'), boards.find((b) => b.target?.archived && b.lifecycle !== 'discontinued')].filter(Boolean)) {
    asked = 0;
    await page.goto(board.path);
    await expect.poll(() => asked, board.id).toBeGreaterThan(0);
  }
});

test('REQUIRE_LIVE_DATA turns the snapshot fallback into a failed build', async () => {
  const run = (mod: string) =>
    require('child_process').spawnSync(process.execPath, ['-e', `require('./plugins/${mod}')({baseUrl: '/'}).loadContent().then(() => process.exit(0), (e) => { console.error(e.message); process.exit(3); })`], {
      cwd: path.join(__dirname, '..'),
      env: {...process.env, REQUIRE_LIVE_DATA: 'true', IGOR_URL: 'http://127.0.0.1:9', HARDWARE_URL: 'http://127.0.0.1:9'},
      encoding: 'utf8',
    });
  for (const mod of ['igor-downloads-plugin.js', 'hardware-plugin.js']) {
    const r = run(mod);
    expect(r.status, `${mod}: ${r.stderr}`).toBe(3);
    expect(r.stderr).toContain('REQUIRE_LIVE_DATA');
  }
});

test('guide links follow slug and id front matter to pages the build has', () => {
  const root = path.join(__dirname, '..');
  const docs = new Set<string>();
  for (const dir of ['docs', 'versioned_docs/version-3.0']) {
    const walk = (d: string): void => {
      for (const f of fs.readdirSync(path.join(root, dir, d), {withFileTypes: true})) {
        if (f.isDirectory()) walk(`${d}/${f.name}`);
        else if (/\.mdx?$/.test(f.name)) docs.add(`${d}/${f.name.replace(/\.mdx?$/, '')}`);
      }
    };
    walk('/hardware');
  }
  expect(plugin.docLinks('/hardware/first-time-setup').find((l: any) => l.line === '3.0')?.to).toBe('/albatross/first-link');
  for (const doc of docs) {
    for (const link of plugin.docLinks(doc)) {
      expect(fs.existsSync(path.join(root, 'build', link.to, 'index.html')) || fs.existsSync(path.join(root, 'build', `${link.to}.html`)), `${doc} -> ${link.to}`).toBe(true);
    }
  }
});

test('a linked board that Igor\'s live answer no longer has is shown as missing, not swapped', async ({page}) => {
  const downloads = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'build', 'downloads-data.json'), 'utf8'));
  const withImage = [...new Set(downloads.catalog.images.map((i: any) => i.device))].filter((s) => downloads.catalog.devices.some((d: any) => d.slug === s));
  test.skip(withImage.length < 2, 'needs two boards with images');
  const gone = withImage[0] as string;
  const live = structuredClone(downloads);
  live.catalog.images = live.catalog.images.filter((i: any) => i.device !== gone);
  let release!: () => void;
  const answered = new Promise<void>((r) => (release = r));
  await page.route(IGOR, async (route) => {
    await answered;
    await route.fulfill({json: live, headers: {'Access-Control-Allow-Origin': '*'}});
  });
  await page.goto(`/downloads#board-${gone}`);
  await expect(page.locator(`#board-${gone} button`)).toHaveAttribute('aria-current', 'true');
  release();
  await expect(page.getByRole('status').filter({hasText: 'no stable image'})).toBeVisible();
});
// Every row of the hand-written tables the docs had before they read the catalog.
const OLD_ROWS: Record<string, string[]> = {
  'wifi-adapters': ['AWUS036ACH', 'BLM8812EU', 'USB-AC56', 'Taobao', 'AWUS1900', 'U12', 'Cudy', 'Aigital', 'COMFAST', 'DWA-182', 'T3U Plus', 'T3U', 'A6100'],
  cameras: ['IMX708', 'SkyVision', 'IMX477M', 'OV5647', 'IMX219', 'HQ', 'IMX477 Mini', 'IMX462', 'IMX519', 'IMX290', 'IMX327', '327E', 'IMX307',
    'Hti-201', 'Hti-301', 'T2', 'Boson 320', 'Boson 640', 'HC100F', 'C779', 'C790'],
  'cameras/radxa-cameras': ['IMX219', 'IMX415', 'IMX462', 'IMX708'],
  antennas: ['Maple', 'FY-05A', 'Planar', 'Interline', 'uuustore', 'Biquad', 'Yagi', 'patch'],
  flightControllers: ['F405 Wing', 'F405 Mini', 'F405-WTE', 'H743'],
  discontinued: ['Pi 1', 'Compute Module 1', 'Zero', 'Zero W', 'Nano 2GB', 'Nano 4GB'],
  jetson: ['Nano 2GB', 'Nano 4GB'],
};
const NO_STATUS = ['antennas', 'flightControllers', 'discontinued', 'jetson'];
const EVO_ONLY: Record<string, string[]> = {
  raspberry: ['Compute Module 4', '4B', '3B+', '3B', '3B mini', '3A', 'Compute Module 3+', '2B v1.2', '3A+', 'Zero 2'],
  radxa: ['Rock 5B', 'Rock 5A', 'CM3', 'Core3566', 'Zero 3W'],
};

for (const [prefix, line, pages] of [['', 'Evo 2.6', {...OLD_ROWS, ...EVO_ONLY}], ['/albatross', 'Albatross 3.0', OLD_ROWS]] as const) {
  test(`docs tables ${prefix || '/'} keep every old row and show the ${line} status`, async ({page}, info) => {
    test.skip(info.project.name !== 'desktop', 'content check, once is enough');
    for (const [doc, names] of Object.entries(pages)) {
      await page.goto(`${prefix}/hardware/${doc}`);
      const tables = page.locator('article table');
      await expect(tables.first(), doc).toBeVisible();
      const text = (await tables.allInnerTexts()).join('\n').toLowerCase();
      for (const name of names) expect(text, `${doc}: ${name}`).toContain(name.toLowerCase());
      if (!NO_STATUS.includes(doc)) await expect(page.getByRole('columnheader', {name: `Status (${line})`}).first(), doc).toBeVisible();
    }
  });
}

test('the camera docs keep the overlays and the Radxa adapter note', async ({page}, info) => {
  test.skip(info.project.name !== 'desktop', 'content check, once is enough');
  // Each camera's own row must show its overlay (the old table's Overlay column)
  const overlays: Record<string, string> = {
    'SkyMaster HDR': 'libcamera_imx708', 'SkyVision Pro': 'libcamera_imx519', 'IMX477M Mini': 'libcamera_imx477', 'Arducam IMX477 Mini': 'libcamera_imx477',
    'IMX519 MINI': 'libcamera_imx519', 'STARVIS IMX290': 'libcamera_imx290', 'STARVIS IMX327': 'libcamera_imx327', 'STARVIS IMX462': 'libcamera_imx462',
    'VEYE IMX 327E': 'veye_cam2m', 'Camera V1': 'MMAL', 'Camera V2': 'MMAL', 'Camera HQ': 'MMAL',
  };
  for (const prefix of ['', '/albatross']) {
    await page.goto(`${prefix}/hardware/cameras`);
    for (const [name, overlay] of Object.entries(overlays)) {
      const row = page.locator('article table').first().locator('tbody tr').filter({hasText: name});
      await expect(row, `${prefix} ${name}`).toHaveCount(1);
      await expect(row, `${prefix} ${name}`).toContainText(overlay);
    }
    await page.goto(`${prefix}/hardware/cameras/radxa-cameras`);
    for (const camera of ['IMX219', 'IMX462 B0333', 'IMX708 B0310']) await expect(page.locator('article blockquote'), `${prefix} ${camera}`).toContainText(camera);
  }
});
