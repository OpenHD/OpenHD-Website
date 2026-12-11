import React, {useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import styles from './Downloads.module.css';
import {compareVersions, Device, DownloadsData, formatDate, formatSize, Image, ImageRelease} from './data';
import {CopyButton, ManufacturerIcon} from './parts';

interface VersionGroup {
  version: string;
  date: string | null;
  release?: ImageRelease;
  files: {image: Image; label: string}[];
}

interface Board {
  device: Device;
  icon: string;
  versions: VersionGroup[];
}

/** "OpenHD-2.6.4-evo Lite" next to "OpenHD-2.6.4-evo Desktop": Lite and Desktop */
function variantLabels(images: Image[]): string[] {
  if (images.length < 2) return images.map(() => '');
  const words = images.map((i) => i.name.split(/\s+/));
  let common = 0;
  while (words.every((w) => w[common] !== undefined && w[common] === words[0][common])) common++;
  return words.map((w, n) => w.slice(common).join(' ') || images[n].url.split('/').pop() || images[n].name);
}

function boardsOf(data: DownloadsData): Board[] {
  const {devices, manufacturers, images, releases} = data.catalog;
  const makers = new Map(manufacturers.map((m) => [m.slug, m]));
  const notes = new Map(releases.map((r) => [r.version, r]));
  const byDevice = new Map<string, Image[]>();
  for (const image of images) byDevice.set(image.device, [...(byDevice.get(image.device) ?? []), image]);

  return devices
    .filter((d) => byDevice.has(d.slug))
    .sort(
      (a, b) =>
        (makers.get(a.manufacturer)?.position ?? 999) - (makers.get(b.manufacturer)?.position ?? 999) ||
        a.position - b.position ||
        a.name.localeCompare(b.name),
    )
    .map((device) => {
      const byVersion = new Map<string, Image[]>();
      for (const image of byDevice.get(device.slug)!) byVersion.set(image.version, [...(byVersion.get(image.version) ?? []), image]);
      const versions = [...byVersion.entries()]
        .sort(([a], [b]) => compareVersions(b, a))
        .map(([version, list]) => {
          const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name));
          const labels = variantLabels(sorted);
          return {
            version,
            date: sorted[0].release_date,
            release: notes.get(version),
            files: sorted.map((image, n) => ({image, label: labels[n]})),
          };
        });
      return {device, icon: device.icon || makers.get(device.manufacturer)?.icon || 'more', versions};
    });
}

function ImageFile({image, label, primary}: {image: Image; label: string; primary: boolean}) {
  const filename = image.url.split('/').pop() ?? image.name;
  return (
    <div className={clsx(styles.imageFile, primary && styles.imageFilePrimary)}>
      <div className={styles.imageFileHead}>
        <div className={styles.imageFileName}>
          {label && <strong>{label}</strong>}
          {image.description && <span className={styles.imageDescription}>{image.description}</span>}
          <code title={filename}>{filename}</code>
        </div>
        <a className={primary ? styles.buttonPrimary : styles.buttonGhost} href={image.url}>
          <i className="fas fa-download" aria-hidden="true" /> Download
          <span className={styles.buttonMeta}>{formatSize(image.image_download_size)}</span>
        </a>
      </div>
      <dl className={styles.imageFacts}>
        <div>
          <dt>Unpacked</dt>
          <dd>{formatSize(image.extract_size) || 'n/a'}</dd>
        </div>
        {image.extract_sha256 && (
          <div className={styles.shaFact}>
            <dt>SHA-256 (unpacked)</dt>
            <dd>
              <code title={image.extract_sha256}>{image.extract_sha256}</code>
              <CopyButton value={image.extract_sha256} label="Copy SHA-256" />
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}

export default function ImageBrowser({data}: {data: DownloadsData}) {
  const boards = useMemo(() => boardsOf(data), [data]);
  const makers = useMemo(() => {
    const used = new Set(boards.map((b) => b.device.manufacturer));
    return [...data.catalog.manufacturers].filter((m) => used.has(m.slug)).sort((a, b) => a.position - b.position);
  }, [boards, data]);

  const [maker, setMaker] = useState<string>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [showOlder, setShowOlder] = useState(false);
  // The board ids are anchors other pages link to (the hardware catalog); tell the build's link check about them
  const brokenLinks = useBrokenLinks();
  for (const b of boards) brokenLinks.collectAnchor(`board-${b.device.slug}`);
  // A link to a board without a stable image says so, instead of quietly showing another board
  const [missing, setMissing] = useState<string | null>(null);
  const detail = useRef<HTMLDivElement>(null);

  // Links like /downloads#board-rock5b open that board: once per link, also when the board only comes with Igor's answer
  const handledHash = useRef<string | null>(null);
  useEffect(() => {
    const fromHash = () => {
      const hash = window.location.hash;
      const slug = hash.match(/^#board-(.+)$/)?.[1];
      if (hash === handledHash.current) {
        // Fresher data without the linked board: say so instead of quietly showing another one
        if (slug && !boards.some((b) => b.device.slug === slug)) {
          handledHash.current = null;
          setMissing(slug);
        }
        return;
      }
      if (!slug) {
        handledHash.current = hash;
        setMissing(null);
        return;
      }
      if (!boards.some((b) => b.device.slug === slug)) {
        setMissing(slug); // maybe in fresher data: not marked as handled
        return;
      }
      handledHash.current = hash;
      setMissing(null);
      setMaker('all');
      setSelected(slug);
      document.getElementById('images')?.scrollIntoView({block: 'start'});
    };
    // Back/forward or a new link is a new request, even to a hash handled before
    const onHashChange = () => {
      handledHash.current = null;
      fromHash();
    };
    fromHash();
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [boards]);

  // A filter whose boards are gone after a refresh falls back to all boards
  const activeMaker = maker === 'all' || makers.some((m) => m.slug === maker) ? maker : 'all';
  const visible = boards.filter((b) => activeMaker === 'all' || b.device.manufacturer === activeMaker);
  const current = visible.find((b) => b.device.slug === selected) ?? visible[0] ?? boards[0];

  const choose = (slug: string) => {
    setSelected(slug);
    setShowOlder(false);
    window.history.replaceState(null, '', `#board-${slug}`);
    handledHash.current = `#board-${slug}`;
    setMissing(null);
    // On narrow screens the details are below the list
    if (window.matchMedia('(max-width: 996px)').matches) {
      requestAnimationFrame(() => detail.current?.scrollIntoView({behavior: 'smooth', block: 'start'}));
    }
  };

  if (boards.length === 0) {
    return <p className={styles.empty}>No images are published right now. Please check back soon.</p>;
  }

  const [latest, ...older] = current.versions;

  return (
    <div className={styles.browser}>
      {missing && (
        <p className={styles.missingBoard} role="status">
          There is no stable image for {data.catalog.devices.find((d) => d.slug === missing)?.name ?? `“${missing.slice(0, 60)}”`} right now. Pick your board below, or ask in the community for test builds.
        </p>
      )}
      <div className={styles.makerFilter} role="toolbar" aria-label="Filter by manufacturer">
        <button type="button" aria-pressed={activeMaker === 'all'} className={styles.chip} onClick={() => setMaker('all')}>
          All boards <span className={styles.chipCount}>{boards.length}</span>
        </button>
        {makers.map((m) => (
          <button key={m.slug} type="button" aria-pressed={activeMaker === m.slug} className={styles.chip} onClick={() => setMaker(m.slug)}>
            <ManufacturerIcon icon={m.icon} />
            {m.name}
            <span className={styles.chipCount}>{boards.filter((b) => b.device.manufacturer === m.slug).length}</span>
          </button>
        ))}
      </div>

      <div className={styles.browserGrid}>
        <ul className={styles.boardList} aria-label="Boards">
          {visible.map((b) => (
            // The id makes /downloads#board-<slug> a real anchor (the hardware catalog links to it)
            <li key={b.device.slug} id={`board-${b.device.slug}`}>
              <button
                type="button"
                className={styles.boardButton}
                aria-current={b.device.slug === current.device.slug ? 'true' : undefined}
                onClick={() => choose(b.device.slug)}>
                <ManufacturerIcon icon={b.icon} className={styles.boardIcon} />
                <span className={styles.boardText}>
                  <strong>{b.device.name}</strong>
                  <small>{b.device.manufacturer_name}</small>
                </span>
                <span className={styles.versionBadge}>{b.versions[0].version}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className={styles.boardDetail} ref={detail} aria-live="polite">
          <div className={styles.boardDetailHead}>
            <span className={styles.boardDetailTile}>
              <ManufacturerIcon icon={current.icon} className={styles.boardDetailIcon} />
            </span>
            <div>
              <p className={styles.kicker}>{current.device.manufacturer_name}</p>
              <h3>{current.device.name}</h3>
              {current.device.description && <p className={styles.muted}>{current.device.description}</p>}
            </div>
          </div>

          <div className={styles.versionBlock}>
            <div className={styles.versionHead}>
              <span className={styles.latestBadge}>Latest</span>
              <strong>OpenHD {latest.version}</strong>
              {latest.date && <span className={styles.muted}>{formatDate(latest.date)}</span>}
            </div>
            {latest.release?.title && <p className={styles.releaseTitle}>{latest.release.title}</p>}
            {latest.files.map(({image, label}, n) => (
              <ImageFile key={image.id} image={image} label={label} primary={n === 0} />
            ))}
            {latest.release?.notes && (
              <details className={styles.notes}>
                <summary>What is new in {latest.version}</summary>
                <div className={styles.notesText}>{latest.release.notes}</div>
              </details>
            )}
          </div>

          {older.length > 0 && (
            <div className={styles.olderBlock}>
              <button type="button" className={styles.olderToggle} aria-expanded={showOlder} onClick={() => setShowOlder((v) => !v)}>
                <i className={showOlder ? 'fas fa-chevron-up' : 'fas fa-chevron-down'} aria-hidden="true" />
                Older versions ({older.length})
              </button>
              {showOlder && (
                <ul className={styles.olderList}>
                  {older.map((v) => [
                    (v.release?.title || v.release?.notes) && (
                      <li key={`notes-${v.version}`} className={styles.olderNotesRow}>
                        <details className={styles.olderNotes}>
                          <summary>
                            OpenHD {v.version}
                            {v.release?.title ? `: ${v.release.title}` : ''}
                          </summary>
                          {v.release?.notes && <div className={styles.notesText}>{v.release.notes}</div>}
                        </details>
                      </li>
                    ),
                    ...v.files.map(({image, label}) => (
                      <li key={image.id}>
                        <span className={styles.olderVersion}>{v.version}</span>
                        <span className={styles.olderName}>
                          {label || image.url.split('/').pop()}
                          <small>
                            {formatDate(v.date)}
                            {image.description && ` · ${image.description}`}
                          </small>
                        </span>
                        <a href={image.url} className={styles.olderDownload} aria-label={`Download OpenHD ${v.version} ${label}`}>
                          {formatSize(image.image_download_size)} <i className="fas fa-arrow-down" aria-hidden="true" />
                        </a>
                        {image.extract_sha256 && (
                          <span className={styles.olderSha}>
                            <code title={image.extract_sha256}>SHA-256 {image.extract_sha256}</code>
                            <CopyButton value={image.extract_sha256} label={`Copy SHA-256 of OpenHD ${v.version} ${label}`.trim()} />
                          </span>
                        )}
                      </li>
                    )),
                  ])}
                </ul>
              )}
            </div>
          )}

          <p className={styles.flashHint}>
            <i className="fas fa-info-circle" aria-hidden="true" />
            <span>
              Images are <code>.img.xz</code> files. The ImageWriter downloads and checks them for you; to write one by hand use
              a tool that unpacks <code>.xz</code>, such as balenaEtcher or Raspberry Pi Imager.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
