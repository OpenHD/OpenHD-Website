import type {ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import {useActiveDocContext} from '@docusaurus/plugin-content-docs/client';
import tables from '@generated/hardware-catalog/default/tables.json';
import styles from './Hardware.module.css';
import {STATUS, type Status, statusOf} from './model';

/**
 * A table in the docs, filled from the hardware database (see plugins/hardware-plugin.js).
 * Use it in any docs page without an import:
 *   <HardwareTable kind="wifi" where={{recommended_list: true}} columns={['name', 'bands', 'tx_power', 'chipset', 'antennas', 'status']} />
 * The status column shows the release line of the docs version the page belongs to.
 */

type Row = Record<string, any> & {id: string; name: string; kind: string; path: string; support: Record<string, Status>};
type Where = Record<string, string | number | boolean | (string | number | boolean)[]>;

const DATA = tables as unknown as {lines: {line: string; label: string}[]; items: Row[]};

/** Docs version → release line in the database */
const LINE_OF_VERSION: Record<string, string> = {current: '2.6', '3.0': '3.0'};

const ghz = (v: unknown) => (Array.isArray(v) ? v.join(' / ') : '');
const link = (r: Row, types: string[]) => (r.links ?? []).find((l: any) => types.includes(l.type ?? 'other'));
const ext = (l: any, text?: string) => (l ? <a href={l.url} rel="noopener noreferrer nofollow">{text ?? l.label ?? 'Link'}</a> : null);

const COLUMNS: Record<string, [string, (r: Row, line: string) => ReactNode]> = {
  name: ['Name', (r) => <Link to={r.path}>{r.name}</Link>],
  model: ['Model', (r) => <Link to={r.path}>{r.name}</Link>],
  maker: ['Vendor', (r) => r.maker?.name ?? ''],
  status: ['Status', (r, line) => {
    const s = statusOf(r as any, line);
    return <span className={clsx(styles.badge, styles[`status_${s}`])}>{STATUS[s].label}</span>;
  }],
  roles: ['Roles', (r) => (r.roles ?? []).map((x: string) => (x === 'air' ? 'Air' : 'Ground')).join(', ')],
  soc: ['SoC', (r) => r.soc ?? ''],
  bands: ['Band (GHz)', (r) => ghz(r.bands)],
  tx_power: ['TX power', (r) => r.tx_power ?? ''],
  chipset: ['Chip', (r) => r.chipsetName ?? String(r.chipset ?? '').toUpperCase()],
  antennas: ['Antennas', (r) => (r.antennas ?? []).map((a: any) => `${a.count}x ${a.connector === 'internal' ? 'internal' : a.connector}`).join(' ')],
  interface: ['Interface', (r) => String(r.interface ?? '').toUpperCase()],
  sensor: ['Sensor', (r) => r.sensor ?? ''],
  lens: ['Lens', (r) => r.lens ?? ''],
  resolution: ['Resolution', (r) => r.max_resolution ?? ''],
  fps: ['FPS', (r) => (Array.isArray(r.max_fps) ? r.max_fps.join(' / ') : '')],
  csi_lanes: ['CSI lanes', (r) => r.csi_lanes ?? ''],
  field_of_use: ['Field of use', (r) => r.field_of_use ?? ''],
  price: ['Price', (r) => (r.price?.usd !== undefined ? `$${r.price.usd}` : '')],
  driver: ['Overlay', (r) => r.driver ?? ''],
  type: ['Type', (r) => String(r.type ?? '').replace(/[_-]/g, ' ')],
  polarization: ['Polarization', (r) => [r.type === 'omni' ? 'Omni' : r.type === 'directional' ? 'Directional' : '', r.polarization].filter(Boolean).join(' ')],
  band: ['Frequency (GHz)', (r) => r.band ?? ''],
  gain: ['Gain', (r) => (typeof r.gain_dbi === 'number' ? `${r.gain_dbi} dBi` : '')],
  buy: ['Link', (r) => ext(link(r, ['buy', 'vendor', 'source']))],
  vendor_link: ['Manufacturer page', (r) => ext(link(r, ['vendor', 'buy']), 'Product page')],
  mcu: ['MCU', (r) => r.mcu ?? ''],
  mavlink: ['Bidirectional MAVLink', (r) => (r.bidirectional_mavlink ? 'Yes' : 'No')],
};

function matches(r: Row, where: Where, line: string): boolean {
  return Object.entries(where).every(([key, want]) => {
    const wants = Array.isArray(want) ? want : [want];
    const have =
      key === 'status' ? statusOf(r as any, line)
      : key === 'maker' ? r.maker?.id
      : key === 'role' ? r.roles ?? []
      : r[key];
    // A list field matches when it contains one of the wanted values
    return Array.isArray(have) ? wants.some((w) => have.includes(w)) : wants.includes(have ?? false);
  });
}

export default function HardwareTable({
  kind,
  where = {},
  columns = ['name', 'status'],
  sort,
  caption = true,
}: {
  kind: string;
  where?: Where;
  columns?: string[];
  /** e.g. "ranking.air"; default: the order of the database (by name) */
  sort?: string;
  caption?: boolean;
}): ReactNode {
  const doc = useActiveDocContext(undefined);
  const line = LINE_OF_VERSION[doc.activeVersion?.name ?? 'current'] ?? '2.6';
  const label = DATA.lines.find((l) => l.line === line)?.label ?? line;
  // Discontinued hardware only where a table asks for it
  const filter = 'lifecycle' in where ? where : {...where, lifecycle: ['active', 'legacy']};
  let rows = DATA.items.filter((r) => r.kind === kind && matches(r, filter, line));
  if (sort) {
    const get = (r: Row) => sort.split('.').reduce((v: any, k) => v?.[k], r) ?? Number.MAX_SAFE_INTEGER;
    rows = [...rows].sort((a, b) => get(a) - get(b));
  }
  const cols = columns.filter((c) => COLUMNS[c]);
  if (!rows.length) return <p className={styles.tableEmpty}>No entries in the hardware catalog yet.</p>;
  return (
    <div className={styles.docTable}>
      <table>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c}>{c === 'status' ? `Status (${label})` : COLUMNS[c][0]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              {cols.map((c) => (
                <td key={c}>{COLUMNS[c][1](r, line)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {caption && (
        <p className={styles.tableCaption}>
          From the <Link to={`/hardware?kind=${kind}${line !== '2.6' ? `&line=${line}` : ''}`}>hardware catalog</Link>. Something missing or wrong?{' '}
          <a href="https://github.com/OpenHD/hardware/issues/new?template=hardware.yml">Tell us</a>.
        </p>
      )}
    </div>
  );
}
