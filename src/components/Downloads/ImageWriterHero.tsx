import React, {useEffect, useMemo, useState} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import styles from './Downloads.module.css';
import {App, AppFile, AppPlatform, DownloadsData, detectOs, formatDate, formatSize, Os, OS_ICON, OS_NAME} from './data';
import {FALLBACK_FILES} from './extras';

export interface Offer {
  platform: AppPlatform;
  file: (Omit<AppFile, 'slug'> & {fallback?: boolean}) | null;
}

/** Igor's file for each platform, else the fallback from extras.ts */
export function offers(app: App | undefined): Offer[] {
  return (app?.platforms ?? []).map((platform) => ({
    platform,
    file: platform.file ?? (FALLBACK_FILES[platform.slug] ? {...FALLBACK_FILES[platform.slug], fallback: true} : null),
  }));
}

/** The installer to suggest first for this system */
function recommended(list: Offer[], os: Os): Offer[] {
  const ready = list.filter((o) => o.file);
  if (os === 'macos') return ready.filter((o) => o.platform.os === 'macos');
  if (os === 'windows' || os === 'linux') return ready.filter((o) => o.platform.os === os).slice(0, 1);
  return [];
}

export default function ImageWriterHero({data, onHelpWanted}: {data: DownloadsData; onHelpWanted: (platform: string) => void}) {
  const app = data.apps.find((a) => a.slug === 'imagewriter');
  const list = useMemo(() => offers(app), [app]);
  // The page is prerendered without knowing the visitor; the suggestion follows after loading
  const [os, setOs] = useState<Os | null>(null);
  useEffect(() => setOs(detectOs()), []);

  const latestImages = useMemo(() => {
    const stable = data.catalog.releases[0];
    return stable ? {version: stable.version, date: stable.release_date} : null;
  }, [data]);
  const boards = new Set(data.catalog.images.map((i) => i.device)).size;

  const picks = os ? recommended(list, os) : [];
  // One version in the heading only when all installers have it; otherwise each download names its own
  const versions = new Set(list.filter((o) => o.file).map((o) => o.file!.version));
  const version = versions.size === 1 ? [...versions][0] : undefined;
  const mobile = os === 'android' || os === 'ios';

  return (
    <header className={styles.hero}>
      <div className={styles.heroGlow} aria-hidden="true" />
      <div className={clsx('container', styles.heroGrid)}>
        <div className={styles.heroText}>
          <p className={styles.eyebrow}>
            <i className="fas fa-download" aria-hidden="true" /> Downloads
          </p>
          <h1 className={styles.heroTitle}>
            Get OpenHD <span>in the air</span>
          </h1>
          <p className={styles.heroLead}>
            The OpenHD ImageWriter picks the right image for your board, sets it up and writes it to your SD card. One
            tool for the air unit and the ground station.
          </p>
          <ul className={styles.heroFacts}>
            {latestImages && (
              <li>
                <i className="fas fa-tag" aria-hidden="true" />
                OpenHD <strong>{latestImages.version}</strong>
                {latestImages.date && <span> · {formatDate(latestImages.date)}</span>}
              </li>
            )}
            {boards > 0 && (
              <li>
                <i className="fas fa-microchip" aria-hidden="true" /> <strong>{boards}</strong> boards
              </li>
            )}
            <li>
              <i className="fas fa-code-branch" aria-hidden="true" /> Open source
            </li>
          </ul>
        </div>

        <section className={styles.writerCard} aria-labelledby="imagewriter-title">
          <div className={styles.writerHead}>
            <span className={styles.writerLogo} aria-hidden="true">
              <i className="fas fa-sd-card" />
            </span>
            <div>
              <h2 id="imagewriter-title">OpenHD ImageWriter</h2>
              <p>{version ? `Version ${version}` : 'Installer'} · recommended</p>
            </div>
          </div>

          {picks.length > 0 ? (
            <div className={styles.writerPrimary}>
              {picks.map(({platform, file}) => (
                <a key={platform.slug} className={styles.bigButton} href={file!.url}>
                  <i className={OS_ICON[platform.os] ?? 'fas fa-download'} aria-hidden="true" />
                  <span>
                    <strong>Download for {platform.label}</strong>
                    <small>
                      {version ? '' : `Version ${file!.version} · `}
                      {file!.filename}
                      {file!.size ? ` · ${formatSize(file!.size)}` : ''}
                    </small>
                  </span>
                </a>
              ))}
            </div>
          ) : (
            <p className={styles.writerNote}>
              {mobile ? (
                <>
                  The ImageWriter runs on a computer. On {OS_NAME[os!]}, get the{' '}
                  <a href="#apps">QOpenHD app</a> to watch the video and change settings.
                </>
              ) : (
                <>Choose the installer for your computer:</>
              )}
            </p>
          )}

          <ul className={styles.platformList} aria-label="All ImageWriter installers">
            {list.map(({platform, file}) => (
              <li key={platform.slug}>
                {file ? (
                  <a href={file.url} className={styles.platformRow}>
                    <i className={OS_ICON[platform.os] ?? 'fas fa-desktop'} aria-hidden="true" />
                    <span className={styles.platformLabel}>{platform.label}</span>
                    <span className={styles.platformMeta}>
                      {file.version}
                      {file.size ? ` · ${formatSize(file.size)}` : ''}
                    </span>
                    <i className={clsx('fas fa-arrow-down', styles.platformAction)} aria-hidden="true" />
                  </a>
                ) : (
                  <button type="button" className={clsx(styles.platformRow, styles.platformMissing)} onClick={() => onHelpWanted(`ImageWriter for ${platform.label}`)}>
                    <i className={OS_ICON[platform.os] ?? 'fas fa-desktop'} aria-hidden="true" />
                    <span className={styles.platformLabel}>{platform.label}</span>
                    <span className={styles.platformMeta}>not available yet</span>
                    <i className={clsx('fas fa-hands-helping', styles.platformAction)} aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>

          <div className={styles.writerFooter}>
            <Link to="/installation-guide">
              <i className="fas fa-book-open" aria-hidden="true" /> Installation guide
            </Link>
            <a href="https://github.com/OpenHD/OpenHD-ImageWriter/releases" target="_blank" rel="noopener noreferrer">
              <i className="fab fa-github" aria-hidden="true" /> All releases
            </a>
          </div>
        </section>
      </div>

      <ol className={clsx('container', styles.steps)}>
        <li>
          <span className={styles.stepNumber}>1</span>
          <div>
            <strong>Install the ImageWriter</strong>
            <span>Windows, macOS or Ubuntu</span>
          </div>
        </li>
        <li>
          <span className={styles.stepNumber}>2</span>
          <div>
            <strong>Pick your board</strong>
            <span>Air unit or ground station</span>
          </div>
        </li>
        <li>
          <span className={styles.stepNumber}>3</span>
          <div>
            <strong>Write the card and fly</strong>
            <span>Settings are applied on first boot</span>
          </div>
        </li>
      </ol>
    </header>
  );
}
