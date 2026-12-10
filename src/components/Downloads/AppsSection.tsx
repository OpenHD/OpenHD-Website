import React from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import styles from './Downloads.module.css';
import {DownloadsData, formatDate, formatSize, OS_ICON} from './data';
import {offers} from './ImageWriterHero';
import {STORE_LINKS, THIRD_PARTY_APPS} from './extras';

const APP_ICON: Record<string, string> = {
  qopenhd: 'fas fa-gamepad',
};

export default function AppsSection({data, onHelpWanted}: {data: DownloadsData; onHelpWanted: (platform: string) => void}) {
  // The ImageWriter has its own place at the top
  const apps = data.apps.filter((a) => a.slug !== 'imagewriter');

  return (
    <div className={styles.appsGrid}>
      {apps.map((app) => {
        const list = offers(app);
        const stores = STORE_LINKS[app.slug] ?? [];
        return (
          <article key={app.slug} id={app.slug} className={styles.appCard}>
            <div className={styles.appHead}>
              <span className={styles.appLogo} aria-hidden="true">
                <i className={APP_ICON[app.slug] ?? 'fas fa-cube'} />
              </span>
              <div>
                <h3>{app.name}</h3>
                <p className={styles.muted}>
                  {app.latest ? (
                    <>
                      Version {app.latest.version}
                      {app.latest.releaseDate && ` · ${formatDate(app.latest.releaseDate)}`}
                    </>
                  ) : list.length === 0 ? (
                    'Coming soon'
                  ) : null}
                </p>
              </div>
            </div>
            {app.description && <p className={styles.appDescription}>{app.description}</p>}

            {stores.length > 0 && (
              <div className={styles.storeRow}>
                {stores.map((s) => (
                  <a key={s.url} href={s.url} className={styles.storeButton} target="_blank" rel="noopener noreferrer">
                    <i className={s.icon} aria-hidden="true" />
                    <span>
                      <small>{s.caption}</small>
                      {s.label}
                    </span>
                  </a>
                ))}
              </div>
            )}

            <ul className={styles.platformList} aria-label={`${app.name} downloads`}>
              {list.map(({platform, file}) => (
                <li key={platform.slug}>
                  {file ? (
                    <a href={file.url} className={styles.platformRow}>
                      <i className={OS_ICON[platform.os] ?? 'fas fa-download'} aria-hidden="true" />
                      <span className={styles.platformLabel}>{platform.label}</span>
                      <span className={styles.platformMeta}>
                        {file.filename.split('.').pop()?.toUpperCase()}
                        {file.size ? ` · ${formatSize(file.size)}` : ''}
                      </span>
                      <i className={clsx('fas fa-arrow-down', styles.platformAction)} aria-hidden="true" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      className={clsx(styles.platformRow, styles.platformMissing)}
                      onClick={() => onHelpWanted(`${app.name} for ${platform.label}`)}>
                      <i className={OS_ICON[platform.os] ?? 'fas fa-desktop'} aria-hidden="true" />
                      <span className={styles.platformLabel}>{platform.label}</span>
                      <span className={styles.platformMeta}>help wanted</span>
                      <i className={clsx('fas fa-hands-helping', styles.platformAction)} aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {app.slug === 'qopenhd' && (
              <p className={styles.appFoot}>
                On the ground station QOpenHD is already part of the OpenHD image.{' '}
                <Link to="/ground-station-software/qopenhd-osd-backup">About QOpenHD</Link>
              </p>
            )}
          </article>
        );
      })}

      <article className={clsx(styles.appCard, styles.thirdParty)}>
        <div className={styles.appHead}>
          <span className={styles.appLogo} aria-hidden="true">
            <i className="fas fa-puzzle-piece" />
          </span>
          <div>
            <h3>Third-party apps</h3>
            <p className={styles.muted}>Use the tools you already know</p>
          </div>
        </div>
        <ul className={styles.thirdPartyList}>
          {THIRD_PARTY_APPS.map((a) => (
            <li key={a.name}>
              {a.to ? <Link to={a.to}>{a.name}</Link> : <strong>{a.name}</strong>}
              <span>{a.note}</span>
            </li>
          ))}
        </ul>
      </article>
    </div>
  );
}
