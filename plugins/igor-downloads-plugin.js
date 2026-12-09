// Download data for /downloads, taken from Igor (the OpenHD release server) when the site is built.
//
// Order: Igor's /api/site/downloads, then the older public Igor feeds put together the same way,
// then the snapshot in src/data/igor-downloads.snapshot.json. The page itself asks Igor again in the
// browser, so a build that fell back to the snapshot is corrected as soon as Igor answers.
//
// Refresh the snapshot: node plugins/igor-downloads-plugin.js > src/data/igor-downloads.snapshot.json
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

/** Development builds are for invited testers; the public page never lists them */
function publicOnly(data) {
  const catalog = data.catalog ?? {};
  return {
    generated: data.generated,
    source: data.source,
    catalog: {
      manufacturers: catalog.manufacturers ?? [],
      devices: catalog.devices ?? [],
      releases: (catalog.releases ?? []).filter((r) => r.channel === 'stable'),
      images: (catalog.images ?? []).filter((i) => i.channel === 'stable'),
    },
    apps: (data.apps ?? []).map((app) => ({
      ...app,
      platforms: app.platforms.map((p) => ({...p, file: p.file && p.file.channel === 'stable' ? p.file : null})),
    })),
  };
}

async function loadDownloads(base = IGOR_URL) {
  try {
    return publicOnly(await getJson(`${base}/api/site/downloads`));
  } catch (error) {
    // An Igor without this endpoint answers 401 or 404
    if (![401, 403, 404].includes(error.status)) throw error;
  }
  return publicOnly(await composeFromFeeds(base));
}

module.exports = function igorDownloadsPlugin() {
  return {
    name: 'igor-downloads',
    async loadContent() {
      try {
        const data = await loadDownloads();
        return {...data, origin: 'build'};
      } catch (error) {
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

if (require.main === module) {
  loadDownloads()
    .then((data) => process.stdout.write(JSON.stringify(data, null, 2) + '\n'))
    .catch((error) => {
      console.error(error.message);
      process.exit(1);
    });
}
