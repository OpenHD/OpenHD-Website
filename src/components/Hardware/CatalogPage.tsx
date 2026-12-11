import type {ReactNode} from 'react';
import {useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import {useHistory, useLocation} from '@docusaurus/router';
import styles from './Hardware.module.css';
import {type Card, type Meta, compareKeys, highlights, issueUrl, sortKey, statusOf} from './model';
import {Media, StatusBadge, LifecycleBadge} from './parts';

type Catalog = Meta & {items: Card[]};

interface Filters {
  kind: string;
  q: string;
  line: string;
  status: 'all' | 'works' | 'recommended';
  role: 'any' | 'air' | 'ground';
  maker: string;
  old: boolean;
}

const DEFAULTS: Filters = {kind: 'board', q: '', line: '2.6', status: 'all', role: 'any', maker: 'all', old: false};

function fromQuery(search: string, catalog: Catalog): Filters {
  const p = new URLSearchParams(search);
  const pick = <T extends string>(key: string, allowed: readonly string[], fallback: T) => (allowed.includes(p.get(key) ?? '') ? (p.get(key) as T) : fallback);
  const kind = pick('kind', catalog.kinds.map((k) => k.slug), DEFAULTS.kind);
  return {
    kind,
    q: (p.get('q') ?? '').slice(0, 80),
    line: pick('line', catalog.lines.map((l) => l.line), DEFAULTS.line),
    status: pick('status', ['all', 'works', 'recommended'], DEFAULTS.status),
    // Only boards have a role; a role in a camera link would hide every camera behind a hidden filter
    role: kind === 'board' ? pick('role', ['any', 'air', 'ground'], DEFAULTS.role) : 'any',
    maker: p.get('maker') && /^[a-z0-9-]+$/.test(p.get('maker')!) ? p.get('maker')! : 'all',
    old: p.get('old') === '1',
  };
}

function toQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.kind !== DEFAULTS.kind) p.set('kind', f.kind);
  if (f.q) p.set('q', f.q);
  if (f.line !== DEFAULTS.line) p.set('line', f.line);
  if (f.status !== 'all') p.set('status', f.status);
  if (f.role !== 'any') p.set('role', f.role);
  if (f.maker !== 'all') p.set('maker', f.maker);
  if (f.old) p.set('old', '1');
  const s = p.toString();
  return s ? `?${s}` : '';
}

const fold = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

function matches(c: Card, q: string): boolean {
  if (!q) return true;
  const hay = fold([c.name, ...(c.aliases ?? []), c.maker?.name ?? '', c.summary ?? '', c.sensor, c.chipset, c.soc, c.mcu, ...(c.tags ?? [])].filter((x) => typeof x === 'string').join(' '));
  return fold(q).split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

/** "Boards" → "boards", but "WiFi adapters" and "FC firmware" keep their capitals */
const lower = (s: string) => s.replace(/^[A-Z][a-z]*(?=\s|$)/, (m) => m.toLowerCase());

const WORKS = new Set(['recommended', 'supported', 'experimental', 'limited']);

export default function CatalogPage({catalog}: {catalog: Catalog}): ReactNode {
  const location = useLocation();
  const history = useHistory();
  const [f, setF] = useState<Filters>(DEFAULTS);
  const ready = useRef(false);

  // The address is the state: links like /hardware?kind=wifi open that view, Back restores the previous one
  useEffect(() => {
    setF(fromQuery(location.search, catalog));
    ready.current = true;
  }, [location.search, catalog]);
  const set = (patch: Partial<Filters>) => {
    const next = {...f, ...patch};
    if (patch.kind && patch.kind !== f.kind) {
      next.maker = 'all';
      next.role = 'any';
    }
    setF(next);
    if (ready.current) history.replace({search: toQuery(next), hash: location.hash});
  };

  const ofKind = useMemo(() => catalog.items.filter((c) => c.kind === f.kind), [catalog, f.kind]);
  const makers = useMemo(() => {
    const m = new Map<string, {id: string; name: string; n: number}>();
    for (const c of ofKind) if (c.maker) m.set(c.maker.id, {id: c.maker.id, name: c.maker.name, n: (m.get(c.maker.id)?.n ?? 0) + 1});
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [ofKind]);
  const hiddenOld = ofKind.filter((c) => c.lifecycle === 'discontinued').length;

  const shown = useMemo(() => {
    const list = ofKind.filter((c) => {
      const s = statusOf(c, f.line);
      if (!f.old && c.lifecycle === 'discontinued' && !f.q) return false;
      if (f.status === 'recommended' && s !== 'recommended') return false;
      if (f.status === 'works' && !WORKS.has(s)) return false;
      if (f.kind === 'board' && f.role !== 'any' && !(c.roles ?? []).includes(f.role)) return false;
      if (f.maker !== 'all' && c.maker?.id !== f.maker) return false;
      return matches(c, f.q);
    });
    return list.sort((a, b) => compareKeys(sortKey(a, f.line, f.role), sortKey(b, f.line, f.role)));
  }, [ofKind, f]);

  const kind = catalog.kinds.find((k) => k.slug === f.kind)!;
  const lineLabel = catalog.lines.find((l) => l.line === f.line)?.label ?? f.line;
  const total = catalog.kinds.filter((k) => ['board', 'camera', 'wifi'].includes(k.slug));

  return (
    <Layout title="Hardware catalog" description="Boards, cameras, WiFi adapters, antennas and flight controllers that work with OpenHD">
      <main className={styles.page}>
        <header className={styles.hero}>
          <div className="container">
            <p className={styles.kicker}>Hardware catalog</p>
            <h1 className={styles.title}>What works with OpenHD</h1>
            <p className={styles.lead}>
              {total.map((k, i) => (
                <span key={k.slug}>
                  {i > 0 && ' · '}
                  {k.count} {lower(k.label)}
                </span>
              ))}{' '}
              – with their status in each OpenHD version, guides and image downloads.
            </p>
            <div className={styles.search}>
              <i className="fas fa-search" aria-hidden="true" />
              <label htmlFor="hw-search" className={styles.visuallyHidden}>
                Search {lower(kind.label)}
              </label>
              <input
                id="hw-search"
                type="search"
                value={f.q}
                placeholder={`Search ${lower(kind.label)}, e.g. ${f.kind === 'wifi' ? 'RTL8812AU' : f.kind === 'camera' ? 'IMX462' : 'Rock 5'}`}
                autoComplete="off"
                maxLength={80}
                onChange={(e) => set({q: e.target.value})}
              />
            </div>
          </div>
        </header>

        <div className="container">
          <nav className={styles.kinds} aria-label="Kind of hardware">
            {catalog.kinds.map((k) => (
              <button key={k.slug} type="button" aria-pressed={k.slug === f.kind} className={clsx(styles.kindButton, k.slug === f.kind && styles.kindActive)} onClick={() => set({kind: k.slug})}>
                {k.label}
                <span className={styles.count}>{k.count}</span>
              </button>
            ))}
          </nav>

          <div className={styles.filters} role="group" aria-label="Filters">
            <label>
              <span>OpenHD version</span>
              <select value={f.line} onChange={(e) => set({line: e.target.value})}>
                {catalog.lines.map((l) => (
                  <option key={l.line} value={l.line}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Status</span>
              <select value={f.status} onChange={(e) => set({status: e.target.value as Filters['status']})}>
                <option value="all">Any</option>
                <option value="works">Works</option>
                <option value="recommended">Recommended only</option>
              </select>
            </label>
            {f.kind === 'board' && (
              <label>
                <span>Role</span>
                <select value={f.role} onChange={(e) => set({role: e.target.value as Filters['role']})}>
                  <option value="any">Air or Ground</option>
                  <option value="air">Air unit</option>
                  <option value="ground">Ground station</option>
                </select>
              </label>
            )}
            {makers.length > 1 && (
              <label>
                <span>Manufacturer</span>
                <select value={f.maker} onChange={(e) => set({maker: e.target.value})}>
                  <option value="all">All</option>
                  {makers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.n})
                    </option>
                  ))}
                </select>
              </label>
            )}
            {hiddenOld > 0 && (
              <label className={styles.check}>
                <input type="checkbox" checked={f.old} onChange={(e) => set({old: e.target.checked})} />
                <span>Show discontinued ({hiddenOld})</span>
              </label>
            )}
          </div>

          <p className={styles.resultLine} aria-live="polite">
            {shown.length} {lower(shown.length === 1 ? kind.one : kind.label)}
            {f.q && <> for “{f.q}”</>} · status for <strong>{lineLabel}</strong>
          </p>

          {shown.length ? (
            <ul className={styles.grid}>
              {shown.map((c) => (
                <li key={c.id}>
                  <Link to={c.path} className={styles.card}>
                    <div className={styles.cardBody}>
                      <div className={styles.cardHead}>
                        <Media item={c} tile />
                        <div>
                          <p className={styles.cardMaker}>{c.maker?.name}</p>
                          <h2 className={styles.cardTitle}>{c.name}</h2>
                        </div>
                      </div>
                      <div className={styles.badges}>
                        <StatusBadge status={statusOf(c, f.line)} />
                        {c.lifecycle !== 'active' && <LifecycleBadge lifecycle={c.lifecycle} />}
                        {c.tags?.includes('top-pick') && <span className={clsx(styles.badge, styles.badgePick)}>Top pick</span>}
                      </div>
                      {highlights(c).length > 0 && (
                        <ul className={styles.facts}>
                          {highlights(c).map((h) => (
                            <li key={h}>{h}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className={styles.empty}>
              <p>Nothing matches. Try another spelling or fewer filters.</p>
              <p>
                Know hardware that works? <a href={issueUrl(catalog.repo, f.q ? `Hardware: ${f.q}` : 'Hardware: ')}>Tell us about it</a>.
              </p>
            </div>
          )}

          <section className={styles.legend} aria-labelledby="legend-title">
            <h2 id="legend-title">How to read the status</h2>
            <dl>
              <div>
                <dt><StatusBadge status="recommended" /></dt>
                <dd>Our first choice for new builds.</dd>
              </div>
              <div>
                <dt><StatusBadge status="supported" /></dt>
                <dd>Works and is maintained.</dd>
              </div>
              <div>
                <dt><StatusBadge status="experimental" /></dt>
                <dd>Being worked on; expect rough edges.</dd>
              </div>
              <div>
                <dt><StatusBadge status="limited" /></dt>
                <dd>Works with real restrictions – read the notes.</dd>
              </div>
              <div>
                <dt><StatusBadge status="unknown" /></dt>
                <dd>Nobody has reported on this version yet.</dd>
              </div>
            </dl>
          </section>

          <footer className={styles.sourceNote}>
            <p>
              From the <a href={catalog.repo}>OpenHD hardware database</a>
              {catalog.license === 'CC-BY-SA-4.0' && (
                <>
                  {' '}
                  (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>)
                </>
              )}
              . Something missing or wrong? <a href={issueUrl(catalog.repo, 'Hardware: ')}>Suggest hardware or a correction</a> or edit it on GitHub.
            </p>
          </footer>
        </div>
      </main>
    </Layout>
  );
}

