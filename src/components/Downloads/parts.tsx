import React, {useEffect, useRef, useState} from 'react';
import clsx from 'clsx';
import useBaseUrl from '@docusaurus/useBaseUrl';
import styles from './Downloads.module.css';
import {COMMUNITY} from './extras';

/** A brand icon from static/img/manufacturers, coloured like the text around it */
export function ManufacturerIcon({icon, className}: {icon: string; className?: string}) {
  const url = useBaseUrl(`/img/manufacturers/${icon || 'more'}-mono.svg`);
  return (
    <span
      aria-hidden="true"
      className={clsx(styles.brandIcon, className)}
      style={{['--icon' as string]: `url(${url})`}}
    />
  );
}

export function CopyButton({value, label}: {value: string; label: string}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      // No clipboard (http, old browser): the value is shown anyway
    }
  };
  return (
    <button type="button" className={styles.copyButton} onClick={copy} aria-label={copied ? 'Copied' : label} title={label}>
      <i className={copied ? 'fas fa-check' : 'far fa-copy'} aria-hidden="true" />
      <span>{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}

/** For platforms nobody builds for yet */
export function HelpWantedDialog({platform, onClose}: {platform: string | null; onClose: () => void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (platform && !d.open) d.showModal();
    if (!platform && d.open) d.close();
  }, [platform]);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
      aria-labelledby="help-wanted-title">
      {platform && (
        <div className={styles.dialogBody}>
          <div className={styles.dialogIcon}>
            <i className="fas fa-hands-helping" aria-hidden="true" />
          </div>
          <h3 id="help-wanted-title">Help wanted: {platform}</h3>
          <p>
            There is no maintained build for <strong>{platform}</strong> yet. OpenHD is made by volunteers. If you know
            this platform and would like to help with builds and testing, we would love to hear from you.
          </p>
          <div className={styles.dialogActions}>
            <a className={styles.buttonPrimary} href={COMMUNITY.telegram} target="_blank" rel="noopener noreferrer">
              <i className="fab fa-telegram" aria-hidden="true" /> Talk to us on Telegram
            </a>
            <a className={styles.buttonGhost} href={COMMUNITY.discord} target="_blank" rel="noopener noreferrer">
              <i className="fab fa-discord" aria-hidden="true" /> Discord
            </a>
          </div>
          <button type="button" className={styles.dialogClose} onClick={onClose} aria-label="Close">
            <i className="fas fa-times" aria-hidden="true" />
          </button>
        </div>
      )}
    </dialog>
  );
}
