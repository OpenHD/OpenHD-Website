import type {ReactNode} from 'react';
import clsx from 'clsx';
import useBaseUrl from '@docusaurus/useBaseUrl';
import styles from './Hardware.module.css';
import {type Card, type Lifecycle, type Status, LIFECYCLE, STATUS} from './model';

const KIND_ICON: Record<string, string> = {
  board: 'fa-microchip',
  camera: 'fa-video',
  wifi: 'fa-wifi',
  chipset: 'fa-memory',
  antenna: 'fa-broadcast-tower',
  'flight-controller': 'fa-plane',
  'fc-firmware': 'fa-code-branch',
};

/** Photo if there is one, else the manufacturer's logo, else an icon for the kind */
export function Media({item, small, tile}: {item: Pick<Card, 'kind' | 'image' | 'maker' | 'name'>; small?: boolean; tile?: boolean}): ReactNode {
  const icon = useBaseUrl(`/img/manufacturers/${item.maker?.icon ?? 'more'}-mono.svg`);
  const photo = item.image;
  return (
    <div className={clsx(styles.media, small && styles.mediaSmall, tile && styles.mediaTile, (photo || (item.maker?.logo && !item.maker.logo.endsWith('.svg'))) && styles.mediaPhoto)}>
      {photo ? (
        <img src={photo.url} alt={small || tile ? '' : photo.alt} loading="lazy" decoding="async" />
      ) : item.maker?.logo && !item.maker.logo.endsWith('.svg') ? (
        <img className={styles.logo} src={item.maker.logo} alt="" loading="lazy" decoding="async" />
      ) : item.maker?.logo || item.maker?.icon ? (
        // One-colour logos take the text colour, so they show in light and dark mode
        <span className={styles.mono} style={{['--icon' as string]: `url("${item.maker.logo ?? icon}")`}} aria-hidden="true" />
      ) : (
        <i className={clsx('fas', KIND_ICON[item.kind] ?? 'fa-cube', styles.kindIcon)} aria-hidden="true" />
      )}
    </div>
  );
}

export function StatusBadge({status, prefix}: {status: Status | 'unknown'; prefix?: string}): ReactNode {
  return (
    <span className={clsx(styles.badge, styles[`status_${status}`])}>
      {prefix && <span className={styles.badgePrefix}>{prefix}</span>}
      {STATUS[status].label}
    </span>
  );
}

export function LifecycleBadge({lifecycle}: {lifecycle: Lifecycle}): ReactNode {
  return <span className={clsx(styles.badge, styles[`life_${lifecycle}`])}>{LIFECYCLE[lifecycle]}</span>;
}

/** Notes are short Markdown: paragraphs, **bold**, `code` and [links](https://…) */
export function Notes({text}: {text: string}): ReactNode {
  return (
    <>
      {text.split(/\n{2,}/).map((para, i) => (
        <p key={i}>{inline(para)}</p>
      ))}
    </>
  );
}

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`/g;
  let last = 0;
  for (let m; (m = re.exec(text)); ) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<a key={m.index} href={m[2]} rel="noopener noreferrer">{m[1]}</a>);
    else if (m[3]) out.push(<strong key={m.index}>{m[3]}</strong>);
    else out.push(<code key={m.index}>{m[4]}</code>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
