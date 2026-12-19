import type {ReactNode} from 'react';
import {useState} from 'react';
import clsx from 'clsx';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import styles from '../components/Downloads/Downloads.module.css';
import {useDownloads} from '../components/Downloads/data';
import ImageWriterHero from '../components/Downloads/ImageWriterHero';
import ImageBrowser from '../components/Downloads/ImageBrowser';
import AppsSection from '../components/Downloads/AppsSection';
import {HelpWantedDialog} from '../components/Downloads/parts';
import {COMMUNITY} from '../components/Downloads/extras';

function SectionHead({id, kicker, title, children}: {id: string; kicker: string; title: string; children?: ReactNode}) {
  return (
    <div className={styles.sectionHead}>
      <p className={styles.kicker}>{kicker}</p>
      <h2 id={`${id}-title`}>{title}</h2>
      {children && <p className={styles.sectionLead}>{children}</p>}
    </div>
  );
}

export default function Downloads(): ReactNode {
  const data = useDownloads();
  const [helpWanted, setHelpWanted] = useState<string | null>(null);

  return (
    <Layout title="Downloads" description="Download the OpenHD ImageWriter, OpenHD images for your board and the QOpenHD app">
      <main className={styles.page}>
        <ImageWriterHero data={data} onHelpWanted={setHelpWanted} />

        <section id="images" className={styles.section} aria-labelledby="images-title">
          <div className="container">
            <SectionHead id="images" kicker="For manual flashing" title="OpenHD images">
              Every board and version the ImageWriter offers, to download yourself.
            </SectionHead>
            <ImageBrowser data={data} />
          </div>
        </section>

        <section id="apps" className={clsx(styles.section, styles.sectionAlt)} aria-labelledby="apps-title">
          <div className="container">
            <SectionHead id="apps" kicker="On the ground" title="Apps">
              Watch the video, see the OSD and change settings from your phone or computer.
            </SectionHead>
            <AppsSection data={data} onHelpWanted={setHelpWanted} />
            <p className={styles.dataNote}>
              <i className="fab fa-windows" aria-hidden="true" />{' '}
              <a href="https://github.com/OpenHD/OpenHD/blob/dev-release/docs/windows-ground.md">
                Windows ground backend guide
              </a>
              {' · '}
              <a href="https://github.com/OpenHD/OpenHD/blob/dev-release/docs/code-signing.md">
                Code signing policy
              </a>
            </p>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="more-title">
          <div className="container">
            <h2 id="more-title" className={styles.visuallyHidden}>
              More
            </h2>
            <div className={styles.infoGrid}>
              <article className={clsx(styles.infoCard, styles.testerCard)}>
                <i className={clsx('fas fa-flask', styles.infoIcon)} aria-hidden="true" />
                <h3>Development builds</h3>
                <p>
                  New versions are tested by invited testers before they appear here. Testers get the development builds
                  right in the ImageWriter. Want to help? Ask the team.
                </p>
                <div className={styles.infoLinks}>
                  <a href={COMMUNITY.telegram} target="_blank" rel="noopener noreferrer">
                    <i className="fab fa-telegram" aria-hidden="true" /> Telegram
                  </a>
                  <a href={COMMUNITY.discord} target="_blank" rel="noopener noreferrer">
                    <i className="fab fa-discord" aria-hidden="true" /> Discord
                  </a>
                </div>
              </article>

              <article className={styles.infoCard}>
                <i className={clsx('fas fa-clipboard-check', styles.infoIcon)} aria-hidden="true" />
                <h3>What you need</h3>
                <ul>
                  <li>
                    A <Link to="/hardware/raspberry">Raspberry Pi</Link> or another <Link to="/hardware/sbcs">supported board</Link>
                  </li>
                  <li>
                    A <Link to="/hardware/wifi-adapters">compatible WiFi adapter</Link> on both sides
                  </li>
                  <li>
                    A <Link to="/hardware/cameras">camera</Link> for the air unit
                  </li>
                  <li>A microSD card, 32 GB or larger</li>
                </ul>
              </article>

              <article className={styles.infoCard}>
                <i className={clsx('fas fa-life-ring', styles.infoIcon)} aria-hidden="true" />
                <h3>Need help?</h3>
                <p>The installation guide walks you through the first flight step by step.</p>
                <div className={styles.infoLinks}>
                  <Link to="/installation-guide">
                    <i className="fas fa-book-open" aria-hidden="true" /> Installation guide
                  </Link>
                  <Link to="/changelog">
                    <i className="fas fa-list" aria-hidden="true" /> Changelog
                  </Link>
                  <Link to="/bugs">
                    <i className="fas fa-bug" aria-hidden="true" /> Bug tracker
                  </Link>
                </div>
              </article>
            </div>

            <p className={styles.dataNote}>
              <i className="fas fa-server" aria-hidden="true" /> Downloads are served by{' '}
              <a href={data.igorUrl} target="_blank" rel="noopener noreferrer">
                Igor
              </a>
              , the OpenHD release server
              {data.origin === 'snapshot' && ' (saved list, the server was not reachable)'}.
            </p>
          </div>
        </section>
      </main>
      <HelpWantedDialog platform={helpWanted} onClose={() => setHelpWanted(null)} />
    </Layout>
  );
}
