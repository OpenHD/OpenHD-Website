/** Data the hardware plugin (plugins/hardware-plugin.js) hands to the pages */

export type Status = 'recommended' | 'supported' | 'experimental' | 'limited' | 'unsupported';
export type Lifecycle = 'active' | 'legacy' | 'discontinued';

export interface Kind {
  slug: string;
  label: string;
  one: string;
  count: number;
}

export interface Line {
  line: string;
  label: string;
}

export interface Maker {
  id: string;
  name: string;
  website: string | null;
  logo: string | null;
  icon: string | null;
}

export interface Picture {
  file: string;
  url: string;
  alt: string;
  source: string;
  license?: string;
  author?: string;
}

export interface Ref {
  kind: string;
  id: string;
  name: string;
}

export interface Card {
  id: string;
  name: string;
  aliases?: string[];
  kind: string;
  path: string;
  summary?: string;
  lifecycle: Lifecycle;
  support: Record<string, Status>;
  /** Version ranges as written (e.g. "2.6.2", ">=2.6.3 <3.0"); only when a line's status hides detail */
  support_ranges?: Record<string, Status>;
  roles?: string[];
  tags?: string[];
  verified: boolean;
  maker: Maker | null;
  image: Picture | null;
  target: {id: string; name: string; archived: boolean} | null;
  ranking?: {air?: number; ground?: number};
  [field: string]: unknown;
}

export interface Item extends Card {
  kindLabel: string;
  notes?: string;
  warnings?: string[];
  docLinks: {line: string; label: string; to: string}[];
  links: {type?: string; label?: string; url: string}[];
  images: Picture[];
  price?: {usd?: number; range?: string; checked?: string};
  sources?: string[];
  related: {boards: Ref[]; cameras: Ref[]; chipset: Ref | null; adapters: Ref[]; firmware: Ref[]};
  edit: string;
}

export interface Meta {
  commit: string | null;
  generated: string | null;
  license: string | null;
  repo: string;
  kinds: Kind[];
  lines: Line[];
  origin: 'build' | 'snapshot';
}

export const STATUS: Record<Status | 'unknown', {label: string; rank: number}> = {
  recommended: {label: 'Recommended', rank: 0},
  supported: {label: 'Supported', rank: 1},
  experimental: {label: 'Experimental', rank: 2},
  limited: {label: 'Limited', rank: 3},
  unknown: {label: 'Not known yet', rank: 4},
  unsupported: {label: 'Not supported', rank: 5},
};

export const statusOf = (item: Card, line: string): Status | 'unknown' => item.support[line] ?? 'unknown';

export const LIFECYCLE: Record<Lifecycle, string> = {active: 'Available', legacy: 'Legacy', discontinued: 'Discontinued'};

const BANDS = (b: unknown) => (Array.isArray(b) ? b.map((x) => `${x} GHz`).join(' / ') : undefined);
const join = (v: unknown) => (Array.isArray(v) && v.length ? v.join(', ') : undefined);
const antennas = (v: unknown) =>
  Array.isArray(v) && v.length ? v.map((a: any) => `${a.count}× ${a.connector === 'internal' ? 'internal' : a.connector.toUpperCase()}`).join(', ') : undefined;
const words = (v: unknown) => (typeof v === 'string' ? v.replace(/[_-]/g, ' ') : undefined);
const INTERFACES: Record<string, string> = {
  csi: 'CSI', usb2: 'USB 2', usb3: 'USB 3', hdmi_out: 'HDMI out', hdmi_in: 'HDMI in', gpio: 'GPIO', ethernet: 'Ethernet', emmc: 'eMMC', sd: 'SD card',
};
const yesNo = (v: unknown) => (v === true ? 'Yes' : v === false ? 'No' : undefined);

/** Specs per kind: label and how to show the value; empty values are left out */
export const SPECS: Record<string, [string, (item: Record<string, unknown>) => string | undefined][]> = {
  board: [
    ['Roles', (i) => join((i.roles as string[] | undefined)?.map((r) => (r === 'air' ? 'Air' : 'Ground')))],
    ['SoC', (i) => i.soc as string],
    ['Form factor', (i) => words(i.form_factor)],
    ['Interfaces', (i) => join((i.interfaces as string[] | undefined)?.map((x) => INTERFACES[x] ?? x))],
    ['Encoding', (i) => join((i.encoding as string[] | undefined)?.map((x) => x.toUpperCase().replace('H26', 'H.26')))],
    ['Decoding', (i) => words(i.decoding)],
    ['Latency', (i) => words(i.latency_tier)],
    ['Power', (i) => {
      const p = i.power as Record<string, string> | undefined;
      return p ? [p.voltage, p.current_max && `max ${p.current_max}`, p.idle && `idle ${p.idle}`].filter(Boolean).join(', ') : undefined;
    }],
    ['OpenHD platform id', (i) => (typeof i.platform_id === 'number' ? String(i.platform_id) : undefined)],
  ],
  camera: [
    ['Interface', (i) => (typeof i.interface === 'string' ? i.interface.toUpperCase() : undefined)],
    ['Type', (i) => words(i.type)],
    ['Sensor', (i) => i.sensor as string],
    ['Max. resolution', (i) => i.max_resolution as string],
    ['Frame rate', (i) => (Array.isArray(i.max_fps) ? `${i.max_fps.join(' / ')} fps` : undefined)],
    ['Lens', (i) => i.lens as string],
    ['CSI lanes', (i) => (i.csi_lanes ? String(i.csi_lanes) : undefined)],
    ['Field of use', (i) => i.field_of_use as string],
    ['Driver / overlay', (i) => i.driver as string],
    ['Features', (i) => join((i.features as string[] | undefined)?.map((f) => f.replace(/_/g, ' ')))],
    ['Part number', (i) => i.part_number as string],
  ],
  wifi: [
    ['Chipset', (i) => (i.related as Item['related'] | undefined)?.chipset?.name ?? (i.chipset as string)],
    ['Bands', (i) => BANDS(i.bands)],
    ['Recommended band', (i) => (i.recommended_band ? `${i.recommended_band} GHz` : undefined)],
    ['TX power', (i) => i.tx_power as string],
    ['Antennas', (i) => antennas(i.antennas)],
    ['STBC / LDPC', (i) => yesNo(i.stbc_ldpc)],
    ['FCC ID', (i) => i.fcc_id as string],
    ['USB ids', (i) => join(i.usb_ids)],
  ],
  chipset: [
    ['Supported since', (i) => (i.since ? Object.values(i.since as Record<string, string>).join(', ') : undefined)],
    ['STBC / LDPC', (i) => yesNo(i.stbc_ldpc)],
    ['Bands', (i) => BANDS(i.bands)],
  ],
  antenna: [
    ['Type', (i) => words(i.type)],
    ['Design', (i) => i.design as string],
    ['Polarization', (i) => i.polarization as string],
    ['Band', (i) => (i.band ? `${i.band} GHz` : undefined)],
    ['Gain', (i) => (typeof i.gain_dbi === 'number' ? `${i.gain_dbi} dBi` : undefined)],
    ['Build it yourself', (i) => (i.diy ? 'Yes' : undefined)],
  ],
  'flight-controller': [['MCU', (i) => i.mcu as string]],
  'fc-firmware': [['Bidirectional MAVLink', (i) => yesNo(i.bidirectional_mavlink)]],
};

/** Two or three facts for a card */
export function highlights(c: Card): string[] {
  const out: (string | undefined)[] = [];
  switch (c.kind) {
    case 'board':
      out.push(join((c.roles ?? []).map((r) => (r === 'air' ? 'Air' : 'Ground'))), c.soc as string);
      break;
    case 'camera':
      out.push(typeof c.interface === 'string' ? c.interface.toUpperCase() : undefined, c.sensor as string, c.max_resolution as string);
      break;
    case 'wifi':
      out.push(typeof c.chipset === 'string' ? c.chipset.toUpperCase() : undefined, BANDS(c.bands), c.tx_power as string);
      break;
    case 'chipset':
      out.push(c.stbc_ldpc === true ? 'STBC / LDPC' : c.stbc_ldpc === false ? 'No STBC / LDPC' : undefined);
      break;
    case 'antenna':
      out.push(words(c.type), c.band ? `${c.band} GHz` : undefined, typeof c.gain_dbi === 'number' ? `${c.gain_dbi} dBi` : undefined);
      break;
    case 'flight-controller':
      out.push(c.mcu as string);
      break;
    case 'fc-firmware':
      out.push(c.bidirectional_mavlink ? 'Bidirectional MAVLink' : 'One-way MAVLink');
      break;
  }
  return out.filter((x): x is string => !!x).slice(0, 3);
}

/** Lower is better: status in the line, then the order of the old recommendation lists */
export function sortKey(c: Card, line: string, role: string): [number, number, string] {
  const rank = role === 'air' || role === 'ground' ? c.ranking?.[role] : Math.min(c.ranking?.air ?? 99, c.ranking?.ground ?? 99);
  const life = c.lifecycle === 'discontinued' ? 10 : c.lifecycle === 'legacy' ? 1 : 0;
  return [STATUS[statusOf(c, line)].rank + life, rank ?? 99, c.name.toLowerCase()];
}

export const compareKeys = (a: [number, number, string], b: [number, number, string]) => a[0] - b[0] || a[1] - b[1] || a[2].localeCompare(b[2]);

export const issueUrl = (repo: string, title: string) => `${repo}/issues/new?template=hardware.yml&title=${encodeURIComponent(title)}`;
