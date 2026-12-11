import type {ReactNode} from 'react';
import clsx from 'clsx';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import {useDownloads} from '../Downloads/data';
import styles from './Hardware.module.css';
import {type Item, type Meta, type Ref, SPECS, issueUrl, statusOf} from './model';
import {LifecycleBadge, Media, Notes, StatusBadge} from './parts';

const LINK_LABEL: Record<string, string> = {buy: 'Where to buy', vendor: 'Manufacturer page', docs: 'Manufacturer docs', fcc: 'FCC filing', datasheet: 'Datasheet', source: 'Build files', other: 'More'};

function RefList({title, refs}: {title: string; refs: Ref[]}): ReactNode {
  if (!refs.length) return null;
  return (
    <section className={styles.related}>
      <h2>{title}</h2>
      <ul>
        {refs.map((r) => (
          <li key={`${r.kind}-${r.id}`}>
            <Link to={`/hardware/${r.kind}/${r.id}`}>{r.name}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function DetailPage({entry}: {entry: Meta & {item: Item}}): ReactNode {
  const {item, lines, kinds, repo} = entry;
  const kind = kinds.find((k) => k.slug === item.kind)!;
  const specs = (SPECS[item.kind] ?? []).map(([label, get]) => [label, get(item as unknown as Record<string, unknown>)] as const).filter(([, v]) => v);
  // Exactly when /downloads lists the board: same data (Igor live in the browser, the build's data before and as fallback),
  // a stable image for the target and a device row for it. Test builds are for invited testers.
  const targetId = item.target?.id;
  // Igor is asked only where its answer shows: the download button or the note (archived targets too, so the note matches /downloads)
  const downloads = useDownloads(!!targetId && item.lifecycle !== 'discontinued');
  const hasImage =
    !!targetId && downloads.catalog.devices.some((d) => d.slug === targetId) && downloads.catalog.images.some((i) => i.device === targetId);
  const canDownload = hasImage && !item.target!.archived && item.lifecycle !== 'discontinued';
  const description = item.summary ?? `${item.name} with OpenHD: status per version, specs and guides.`;
  const price = item.price;

  return (
    <Layout title={`${item.name} – ${kind.one}`} description={description}>
      <main className={styles.page}>
        <div className={clsx('container', styles.detail)}>
          <nav aria-label="Breadcrumb" className={styles.crumbs}>
            <Link to="/hardware">Hardware</Link>
            <span aria-hidden="true">/</span>
            <Link to={`/hardware?kind=${item.kind}`}>{kind.label}</Link>
          </nav>

          <header className={styles.detailHead}>
            <Media item={{...item, image: item.images[0] ?? null}} />
            <div>
              <p className={styles.cardMaker}>
                {item.maker?.website ? <a href={item.maker.website} rel="noopener noreferrer">{item.maker.name}</a> : item.maker?.name}
              </p>
              <h1 className={styles.title}>{item.name}</h1>
              {item.aliases?.length ? <p className={styles.muted}>Also known as {item.aliases.join(', ')}</p> : null}
              <div className={styles.badges}>
                {lines.map((l) => (
                  <StatusBadge key={l.line} status={statusOf(item, l.line)} prefix={l.label} />
                ))}
                {item.lifecycle !== 'active' && <LifecycleBadge lifecycle={item.lifecycle} />}
              </div>
              {item.support_ranges && (
                <div className={styles.versions}>
                  <p className={styles.muted}>By version (the more specific entry wins):</p>
                  <ul className={styles.badges}>
                    {Object.entries(item.support_ranges).map(([range, status]) => (
                      <li key={range}><StatusBadge status={status} prefix={range} /></li>
                    ))}
                  </ul>
                </div>
              )}
              {item.summary && <p className={styles.lead}>{item.summary}</p>}
              <div className={styles.actions}>
                {canDownload && (
                  <Link className={styles.primary} to={`/downloads#board-${item.target!.id}`}>
                    <i className="fas fa-download" aria-hidden="true" /> Download image ({item.target!.name})
                  </Link>
                )}
                {item.target && !hasImage && item.lifecycle !== 'discontinued' && (
                  <p className={styles.noImage}>The downloads page has no stable image for {item.target.name} yet.</p>
                )}
                {item.docLinks.map((d) => (
                  <Link key={d.line} className={styles.secondary} to={d.to}>
                    <i className="fas fa-book" aria-hidden="true" /> Guide for {d.label}
                  </Link>
                ))}
              </div>
            </div>
          </header>

          {item.warnings?.length ? (
            <div className={styles.warning} role="note">
              <i className="fas fa-exclamation-triangle" aria-hidden="true" />
              <ul>
                {item.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className={styles.detailGrid}>
            <div>
              {item.notes && (
                <section className={styles.notes}>
                  <h2>Notes</h2>
                  <Notes text={item.notes} />
                </section>
              )}

              {specs.length > 0 && (
                <section>
                  <h2>Specifications</h2>
                  <dl className={styles.specs}>
                    {specs.map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                    {price && (price.usd !== undefined || price.range) && (
                      <div>
                        <dt>Price</dt>
                        <dd>
                          {price.usd !== undefined ? `about $${price.usd}` : price.range!.replace('_', ' ')}
                          {price.checked ? ` (checked ${price.checked})` : ' (not checked recently)'}
                        </dd>
                      </div>
                    )}
                  </dl>
                </section>
              )}

              {item.images.length > 1 && (
                <section>
                  <h2>Pictures</h2>
                  <div className={styles.gallery}>
                    {item.images.slice(1).map((i) => (
                      <img key={i.file} src={i.url} alt={i.alt} loading="lazy" />
                    ))}
                  </div>
                </section>
              )}
            </div>

            <aside className={styles.side}>
              {item.related.chipset && <RefList title="Chipset" refs={[item.related.chipset]} />}
              <RefList title={item.kind === 'camera' ? 'Known to work with' : 'Same image'} refs={item.related.boards} />
              <RefList title="Cameras for it" refs={item.related.cameras} />
              <RefList title="Adapters with this chipset" refs={item.related.adapters} />
              <RefList title="Firmware" refs={item.related.firmware} />

              {item.links.length > 0 && (
                <section className={styles.related}>
                  <h2>Links</h2>
                  <ul>
                    {item.links.map((l) => (
                      <li key={l.url}>
                        <a href={l.url} rel="noopener noreferrer nofollow">
                          {l.label ?? LINK_LABEL[l.type ?? 'other']}
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className={styles.quality}>
                <h2>About this entry</h2>
                {item.verified ? (
                  <p>Checked by the OpenHD team.</p>
                ) : (
                  <p>Taken over from the earlier hardware pages and not checked again yet. Treat numbers and prices as a guide.</p>
                )}
                {item.images[0] && (
                  <p className={styles.muted}>
                    Picture: {item.images[0].source}
                    {item.images[0].author ? `, ${item.images[0].author}` : ''}
                  </p>
                )}
                <p>
                  <a href={item.edit}>Edit on GitHub</a> · <a href={issueUrl(repo, `Correction: ${item.name}`)}>Report a correction</a>
                </p>
              </section>
            </aside>
          </div>
        </div>
      </main>
    </Layout>
  );
}
