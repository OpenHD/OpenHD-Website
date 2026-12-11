// Download data for /downloads, taken from Igor (the OpenHD release server) when the site is built.
//
// Order: Igor's /api/site/downloads, then the older public Igor feeds put together the same way,
// then the snapshot in src/data/igor-downloads.snapshot.json. The page itself asks Igor again in the
// browser, so a build that fell back to the snapshot is corrected as soon as Igor answers.
//
// Refresh the snapshot: node plugins/igor-downloads-plugin.js --write
// (replaces the file only when Igor answered; without --write the data goes to stdout)
const fs = require('fs');
const path = require('path');

const IGOR_URL = (process.env.IGOR_URL || 'https://igor.openhdfpv.org').replace(/\/+$/, '');
const SNAPSHOT = path.join(__dirname, '..', 'src', 'data', 'igor-downloads.snapshot.json');
// Written next to the built site, so a scheduled job can tell whether a rebuild is needed
const PUBLISHED_FILE = 'downloads-data.json';

async function getJson(url) {
  const response = await fetch(url, {
    // Cloudflare in front of Igor turns away anonymous clients
    headers: {Accept: 'application/json', 'User-Agent': 'OpenHD-Website-Build/1.0'},
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    const error = new Error(`${url}: HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

/** Before Igor had /api/site/downloads: the same answer from its catalog and app feeds */
async function composeFromFeeds(base) {
  const [catalog, apps] = await Promise.all([getJson(`${base}/api/imagewriter/catalog`), getJson(`${base}/api/apps`)]);
  const withFiles = await Promise.all(
    apps.map(async (app) => {
      let feed = null;
      try {
        feed = await getJson(`${base}/api/apps/${encodeURIComponent(app.slug)}`);
      } catch (error) {
        if (error.status !== 404) throw error; // 404: nothing released yet
      }
      const files = new Map((feed?.platforms ?? []).map((p) => [p.slug, p]));
      return {
        slug: app.slug,
        name: app.name,
        description: app.description,
        icon: app.icon,
        repo: app.repo,
        page: `${base}/apps/${app.slug}`,
        latest: feed?.latest ?? null,
        platforms: [...app.platforms]
          .sort((a, b) => a.position - b.position)
          .map((p) => ({slug: p.slug, label: p.label, os: p.os, arch: p.arch, file: files.get(p.slug) ?? null})),
      };
    }),
  );
  return {generated: new Date().toISOString(), source: base, catalog, apps: withFiles};
}

/** Downloads only lead to Igor itself or to OpenHD's GitHub releases, whatever a catalog entry says */
function trustedUrl(url, base = IGOR_URL) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return false;
    if (u.host === new URL(base).host) return true;
    return u.host === 'github.com' && u.pathname.startsWith('/OpenHD/');
  } catch {
    return false;
  }
}

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const listOf = (v, ok = isObject) => Array.isArray(v) && v.every(ok);

/** Same rule as wellFormed() in src/components/Downloads/data.ts: only data the page can render */
function wellFormed(data) {
  const c = data?.catalog;
  return (
    isObject(c) &&
    listOf(c.manufacturers, (m) => isObject(m) && typeof m.slug === 'string' && typeof m.name === 'string') &&
    listOf(c.devices, (d) => isObject(d) && ['slug', 'name', 'manufacturer'].every((k) => typeof d[k] === 'string') && typeof d.position === 'number') &&
    listOf(c.releases) &&
    listOf(c.images, (i) => isObject(i) && ['url', 'version', 'name', 'device'].every((k) => typeof i[k] === 'string')) &&
    listOf(data.apps, (a) => isObject(a) && listOf(a.platforms, (p) => isObject(p) && (p.file === null || (isObject(p.file) && typeof p.file.url === 'string' && typeof p.file.filename === 'string'))))
  );
}

/** Rejects answers the page cannot render, and an empty catalog, so the snapshot is used instead */
function checked(data, base) {
  if (!wellFormed(data)) throw new Error('Igor answered with data the page cannot render');
  const result = publicOnly(data, base);
  if (!result.catalog.images.some((i) => result.catalog.devices.some((d) => d.slug === i.device))) throw new Error('Igor answered without any stable image');
  return result;
}

/** Development builds are for invited testers; the public page never lists them */
function publicOnly(data, base = IGOR_URL) {
  const catalog = data.catalog ?? {};
  return {
    generated: data.generated,
    source: data.source,
    catalog: {
      manufacturers: catalog.manufacturers ?? [],
      devices: catalog.devices ?? [],
      releases: (catalog.releases ?? []).filter((r) => r.channel === 'stable'),
      images: (catalog.images ?? []).filter((i) => i.channel === 'stable' && trustedUrl(i.url, base)),
    },
    apps: (data.apps ?? []).map((app) => ({
      ...app,
      // Only a stable release names the version on the public page
      latest: app.latest && app.latest.channel === 'stable' ? app.latest : null,
      platforms: app.platforms.map((p) => ({
        ...p,
        file: p.file && p.file.channel === 'stable' && trustedUrl(p.file.url, base) ? p.file : null,
      })),
    })),
  };
}

async function loadDownloads(base = IGOR_URL) {
  try {
    return checked(await getJson(`${base}/api/site/downloads`), base);
  } catch (error) {
    // An Igor without this endpoint answers 401 or 404
    if (![401, 403, 404].includes(error.status)) throw error;
  }
  return checked(await composeFromFeeds(base), base);
}

module.exports = function igorDownloadsPlugin() {
  return {
    name: 'igor-downloads',
    async loadContent() {
      try {
        const data = await loadDownloads();
        return {...data, origin: 'build'};
      } catch (error) {
        // Scheduled refreshes must not publish the snapshot over newer live data
        if (process.env.REQUIRE_LIVE_DATA === 'true') throw new Error(`[igor-downloads] Igor did not answer (${error.message}); REQUIRE_LIVE_DATA forbids the snapshot`);
        console.warn(`[igor-downloads] Igor did not answer (${error.message}); using the snapshot`);
        return {...JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8')), origin: 'snapshot'};
      }
    },
    async contentLoaded({content, actions}) {
      actions.setGlobalData({...content, igorUrl: IGOR_URL});
    },
    async postBuild({content, outDir}) {
      const {generated, origin, ...data} = content;
      fs.writeFileSync(path.join(outDir, PUBLISHED_FILE), JSON.stringify(data));
    },
  };
};

module.exports.loadDownloads = loadDownloads;
module.exports.publicOnly = publicOnly;
module.exports.wellFormed = wellFormed;
module.exports.trustedUrl = trustedUrl;

if (require.main === module) {
  loadDownloads()
    .then((data) => {
      const json = JSON.stringify(data, null, 2) + '\n';
      if (!process.argv.includes('--write')) return process.stdout.write(json);
      // Next to the snapshot, then renamed: a failed refresh never leaves a broken file
      const temporary = `${SNAPSHOT}.${process.pid}.tmp`;
      fs.writeFileSync(temporary, json);
      fs.renameSync(temporary, SNAPSHOT);
      console.error(`Snapshot written: ${data.catalog.images.length} images, ${data.apps.length} apps`);
    })
    .catch((error) => {
      console.error(error.message);
      process.exit(1);
    });
}
