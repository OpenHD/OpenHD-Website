// Hardware catalog (/hardware and /hardware/<kind>/<id>), built from the OpenHD hardware database
// (https://github.com/OpenHD/hardware, published on GitHub Pages).
//
// Order: HARDWARE_URL/hardware.json, then the snapshot in src/data/hardware.snapshot.json.
// Each page gets only its own data (createData), nothing lands in the global data of every page.
//
// Refresh the snapshot: node plugins/hardware-plugin.js --write
const fs = require('fs');
const path = require('path');

const HARDWARE_URL = (process.env.HARDWARE_URL || 'https://openhd.github.io/hardware').replace(/\/+$/, '');
const REPO = 'https://github.com/OpenHD/hardware';
const SNAPSHOT = path.join(__dirname, '..', 'src', 'data', 'hardware.snapshot.json');
const SITE = path.join(__dirname, '..');
// Written next to the built site, so a scheduled job can tell whether a rebuild is needed
const PUBLISHED_FILE = 'hardware-data.json';
const SCHEMA_VERSION = 1;

/** Kinds shown in the catalog: key in hardware.json, path segment, labels */
const KINDS = [
  {key: 'boards', slug: 'board', dir: 'boards', label: 'Boards', one: 'Board'},
  {key: 'cameras', slug: 'camera', dir: 'cameras', label: 'Cameras', one: 'Camera'},
  {key: 'wifi', slug: 'wifi', dir: 'wifi', label: 'WiFi adapters', one: 'WiFi adapter'},
  {key: 'chipsets', slug: 'chipset', dir: 'chipsets', label: 'WiFi chipsets', one: 'WiFi chipset'},
  {key: 'antennas', slug: 'antenna', dir: 'antennas', label: 'Antennas', one: 'Antenna'},
  {key: 'flight_controllers', slug: 'flight-controller', dir: 'flight-controllers', label: 'Flight controllers', one: 'Flight controller'},
  {key: 'fc_firmware', slug: 'fc-firmware', dir: 'fc-firmware', label: 'FC firmware', one: 'Flight controller firmware'},
];

/** Docs versions of the site: release line in the database → docs folder and URL prefix */
const DOC_VERSIONS = [
  {line: '2.6', label: 'Evo 2.6', dir: 'docs', prefix: ''},
  {line: '3.0', label: 'Albatross 3.0', dir: 'versioned_docs/version-3.0', prefix: '/albatross'},
];

async function getJson(url) {
  const response = await fetch(url, {headers: {Accept: 'application/json', 'User-Agent': 'OpenHD-Website-Build/1.0'}, signal: AbortSignal.timeout(20000)});
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const STATUSES = ['recommended', 'supported', 'experimental', 'limited', 'unsupported'];
const str = (v) => typeof v === 'string';
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const listOf = (ok) => (v) => Array.isArray(v) && v.every(ok);
const strings = listOf(str);
const shape = (fields, required = []) => (v) =>
  isObject(v) && required.every((k) => k in v) && Object.entries(fields).every(([k, ok]) => v[k] === undefined || ok(v[k]));
const scalar = (v) => str(v) || num(v) || typeof v === 'boolean';

/** Every field the catalog pages read, with the shape they expect. Any other field must be a plain value. */
const FIELDS = {
  id: (v) => str(v) && ID.test(v),
  name: str,
  aliases: strings,
  summary: str,
  notes: str,
  warnings: strings,
  lifecycle: (v) => ['active', 'legacy', 'discontinued'].includes(v),
  support: (v) => isObject(v) && Object.values(v).every((s) => STATUSES.includes(s)),
  // Version ranges as written in the database ("2.6.2", ">=2.6.3 <3.0"); support holds one status per line
  support_ranges: (v) => isObject(v) && Object.values(v).every((s) => STATUSES.includes(s)),
  roles: listOf((r) => r === 'air' || r === 'ground'),
  tags: strings,
  sources: strings,
  docs: str,
  links: listOf(shape({url: str, label: str, type: str}, ['url'])),
  images: listOf(shape({file: str, alt: str, source: str, license: str, author: str}, ['file', 'alt', 'source'])),
  price: shape({usd: num, range: str, checked: str}),
  verified: (v) => typeof v === 'boolean',
  manufacturer: str,
  target: str,
  chipset: str,
  boards: strings,
  cameras: strings,
  adapters: strings,
  firmware: strings,
  interfaces: strings,
  encoding: strings,
  features: strings,
  bands: strings,
  usb_ids: strings,
  max_fps: listOf(num),
  antennas: listOf(shape({count: num, connector: str}, ['count', 'connector'])),
  ranking: shape({air: num, ground: num}),
  power: shape({voltage: str, current_max: str, idle: str}),
  since: (v) => isObject(v) && Object.values(v).every(str),
};
const entryOk = (e) => isObject(e) && str(e.id) && str(e.name) && Object.entries(e).every(([k, v]) => (FIELDS[k] ? FIELDS[k](v) : scalar(v)));
// Manufacturer icons name a local file (static/img/manufacturers/<key>-mono.svg); anything else is dropped
const iconKey = (v) => (typeof v === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(v) ? v : null);
const MAKER = shape({id: FIELDS.id, name: str, website: str, description: str, logo: shape({file: str}), imagewriter: shape({icon: str})}, ['id', 'name']);
const TARGET = shape({id: FIELDS.id, name: str, boards: strings, archived: (v) => typeof v === 'boolean'}, ['id', 'name']);

/** Only data the pages can render: known schema version and every entry in the shape the pages read */
function wellFormed(hw) {
  if (!isObject(hw) || hw.schema_version !== SCHEMA_VERSION) return false;
  return (
    listOf(MAKER)(hw.manufacturers) &&
    listOf(TARGET)(hw.targets) &&
    KINDS.every((k) => listOf(entryOk)(hw[k.key])) &&
    hw.boards.length > 0
  );
}

/** Links leave only to https (or http for old vendor pages) – never javascript: or data: */
function safeUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

/** Which docs versions have the guide an entry points to */
// The public route of a doc: the file path, unless its front matter sets slug or id (Docusaurus rules for both)
function docRoute(file, docPath) {
  const front = fs.readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  const field = (name) => front.match(new RegExp(`^${name}:\\s*['"]?([^'"\\r\\n]+?)['"]?\\s*$`, 'm'))?.[1];
  const dir = path.posix.dirname(docPath);
  const slug = field('slug');
  if (slug) return slug.startsWith('/') ? slug : path.posix.join(dir, slug);
  const id = field('id');
  return id ? path.posix.join(dir, id) : docPath;
}

function docLinks(docPath) {
  if (typeof docPath !== 'string' || !/^\/[A-Za-z0-9/_.-]+$/.test(docPath) || docPath.includes('..')) return [];
  return DOC_VERSIONS.flatMap((v) => {
    const file = ['.md', '.mdx'].map((ext) => path.join(SITE, v.dir, docPath + ext)).find((f) => fs.existsSync(f));
    return file ? [{line: v.line, label: v.label, to: (v.prefix + docRoute(file, docPath)).replace(/\/+$/, '') || '/'}] : [];
  });
}

const imageUrl = (file, base) => (typeof file === 'string' && /^images\/[a-z0-9-]+\/[A-Za-z0-9._-]+$/.test(file) ? `${base}/${file}` : null);

/** Everything the pages show, with links resolved and references turned into {kind, id, name} */
function prepare(hw, base = HARDWARE_URL) {
  const makers = new Map(hw.manufacturers.map((m) => [m.id, m]));
  const targets = new Map(hw.targets.map((t) => [t.id, t]));
  const byKind = Object.fromEntries(KINDS.map((k) => [k.key, new Map(hw[k.key].map((e) => [e.id, e]))]));
  const ref = (kindKey, id) => {
    const kind = KINDS.find((k) => k.key === kindKey);
    const e = byKind[kindKey].get(id);
    return e ? {kind: kind.slug, id, name: e.name} : null;
  };
  const refs = (kindKey, ids) => (Array.isArray(ids) ? ids.map((id) => ref(kindKey, id)).filter(Boolean) : []);
  const maker = (id) => {
    const m = makers.get(id);
    return m ? {id: m.id, name: m.name, website: safeUrl(m.website), logo: imageUrl(m.logo?.file, base), icon: iconKey(m.imagewriter?.icon)} : null;
  };

  const items = [];
  for (const kind of KINDS) {
    for (const e of hw[kind.key]) {
      const target = e.target ? targets.get(e.target) : null;
      items.push({
        ...e,
        kind: kind.slug,
        kindLabel: kind.one,
        path: `/hardware/${kind.slug}/${e.id}`,
        maker: maker(e.manufacturer),
        lifecycle: e.lifecycle ?? 'active',
        support: isObject(e.support) ? e.support : {},
        verified: e.verified === true,
        docLinks: docLinks(e.docs),
        links: (e.links ?? []).map((l) => ({...l, url: safeUrl(l.url)})).filter((l) => l.url),
        images: (e.images ?? []).map((i) => ({...i, url: imageUrl(i.file, base)})).filter((i) => i.url),
        target: target ? {id: target.id, name: target.name, archived: target.archived === true} : null,
        related: {
          boards: refs('boards', kind.key === 'cameras' ? e.boards : kind.key === 'boards' && target ? target.boards?.filter((b) => b !== e.id) : []),
          cameras: kind.key === 'boards' ? refs('cameras', e.cameras) : [],
          chipset: kind.key === 'wifi' ? ref('chipsets', e.chipset) : null,
          adapters: kind.key === 'chipsets' ? refs('wifi', e.adapters) : [],
          firmware: kind.key === 'flight_controllers' ? refs('fc_firmware', e.firmware) : [],
        },
        edit: `${REPO}/edit/main/data/${kind.dir}/${e.id}.yaml`,
      });
    }
  }
  return {
    commit: typeof hw.commit === 'string' ? hw.commit : null,
    generated: typeof hw.generated === 'string' ? hw.generated : null,
    license: typeof hw.license === 'string' ? hw.license : null,
    repo: REPO,
    kinds: KINDS.map((k) => ({slug: k.slug, label: k.label, one: k.one, count: hw[k.key].length})),
    lines: DOC_VERSIONS.map(({line, label}) => ({line, label})),
    items,
  };
}

/** What a catalog card needs; the detail page gets the full entry */
function cardOf(item) {
  const pick = ['id', 'name', 'aliases', 'kind', 'path', 'summary', 'lifecycle', 'support', 'roles', 'tags', 'verified',
    'interface', 'type', 'sensor', 'max_resolution', 'chipset', 'bands', 'tx_power', 'tx_power_mw', 'antennas', 'soc', 'form_factor', 'ranking',
    'gain_dbi', 'band', 'design', 'mcu', 'bidirectional_mavlink', 'field_of_use', 'diy', 'stbc_ldpc', 'recommended_list'];
  const card = Object.fromEntries(pick.filter((k) => item[k] !== undefined).map((k) => [k, item[k]]));
  return {...card, maker: item.maker, image: item.images[0] ?? null, target: item.target};
}

/** What the docs tables can show: everything but long texts and the detail-page extras */
function tableRowOf(item) {
  const {notes, sources, images, related, edit, docLinks, kindLabel, aliases, summary, warnings, ...row} = item;
  return {...row, chipsetName: related.chipset?.name ?? null};
}

async function loadHardware(base = HARDWARE_URL) {
  const hw = await getJson(`${base}/hardware.json`);
  if (!wellFormed(hw)) throw new Error('the hardware database answered with data this site cannot render');
  prepare(hw, base); // anything prepare() trips over counts as unusable too
  return hw;
}

module.exports = function hardwarePlugin(context) {
  // Routes include the baseUrl (/staging/ on the staging site); links in the pages do not, <Link> adds it
  const route = (p) => `${context.baseUrl.replace(/\/+$/, '')}${p}`;
  return {
    name: 'hardware-catalog',
    async loadContent() {
      // Remote data is checked and prepared here, so whatever is wrong with it ends in the snapshot, not in a failed build
      try {
        const hw = await loadHardware();
        return {data: prepare(hw), commit: hw.commit ?? null, origin: 'build'};
      } catch (error) {
        // Scheduled refreshes must not publish the snapshot over newer live data
        if (process.env.REQUIRE_LIVE_DATA === 'true') throw new Error(`[hardware-catalog] ${error.message}; REQUIRE_LIVE_DATA forbids the snapshot`);
        console.warn(`[hardware-catalog] ${error.message}; using the snapshot`);
        const hw = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'));
        return {data: prepare(hw), commit: hw.commit ?? null, origin: 'snapshot'};
      }
    },
    async contentLoaded({content, actions}) {
      const {data} = content;
      const meta = {commit: data.commit, generated: data.generated, license: data.license, repo: data.repo, kinds: data.kinds, lines: data.lines, origin: content.origin};
      const catalog = await actions.createData('catalog.json', JSON.stringify({...meta, items: data.items.map(cardOf)}));
      // For <HardwareTable> in the docs (imported as @generated/hardware-catalog/default/tables.json)
      await actions.createData('tables.json', JSON.stringify({lines: data.lines, items: data.items.map(tableRowOf)}));
      actions.addRoute({path: route('/hardware'), component: '@site/src/components/Hardware/CatalogPage.tsx', modules: {catalog}, exact: true});
      for (const item of data.items) {
        const entry = await actions.createData(`${item.kind}-${item.id}.json`, JSON.stringify({...meta, item}));
        actions.addRoute({path: route(item.path), component: '@site/src/components/Hardware/DetailPage.tsx', modules: {entry}, exact: true});
      }
    },
    async postBuild({content, outDir}) {
      fs.writeFileSync(path.join(outDir, PUBLISHED_FILE), JSON.stringify({...content.data, commit: content.commit, origin: content.origin}));
    },
  };
};

module.exports.prepare = prepare;
module.exports.wellFormed = wellFormed;
module.exports.loadHardware = loadHardware;
module.exports.HARDWARE_URL = HARDWARE_URL;
module.exports.safeUrl = safeUrl;
module.exports.KINDS = KINDS;
module.exports.docLinks = docLinks;

if (require.main === module) {
  loadHardware()
    .then((hw) => {
      const json = JSON.stringify(hw, null, 2) + '\n';
      if (!process.argv.includes('--write')) return process.stdout.write(json);
      const temporary = `${SNAPSHOT}.${process.pid}.tmp`;
      fs.writeFileSync(temporary, json);
      fs.renameSync(temporary, SNAPSHOT);
      console.error(`Snapshot written: ${hw.boards.length} boards, commit ${hw.commit}`);
    })
    .catch((error) => {
      console.error(error.message);
      process.exit(1);
    });
}
