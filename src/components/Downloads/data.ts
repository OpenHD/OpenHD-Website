import {useEffect, useState} from 'react';
import {usePluginData} from '@docusaurus/useGlobalData';

/** What Igor's /api/site/downloads answers (see plugins/igor-downloads-plugin.js) */
export interface Manufacturer {
  slug: string;
  name: string;
  description: string;
  icon: string;
  position: number;
}

export interface Device {
  slug: string;
  name: string;
  manufacturer: string;
  manufacturer_name: string;
  description: string;
  icon: string;
  position: number;
}

export interface ImageRelease {
  version: string;
  channel: string;
  title: string;
  notes: string;
  release_date: string | null;
}

export interface Image {
  id: string;
  name: string;
  description: string;
  version: string;
  channel: string;
  device: string;
  board_name: string | null;
  manufacturer: string | null;
  url: string;
  extract_size: number;
  extract_sha256: string;
  image_download_size: number;
  release_date: string | null;
}

export interface AppFile {
  slug: string;
  version: string;
  channel: string;
  releaseDate: string | null;
  filename: string;
  size: number;
  sha256: string;
  url: string;
}

export interface AppPlatform {
  slug: string;
  label: string;
  os: string;
  arch: string;
  file: AppFile | null;
}

export interface App {
  slug: string;
  name: string;
  description: string;
  icon: string;
  repo: string;
  page: string;
  latest: {version: string; channel: string; title: string; notes: string; releaseDate: string | null} | null;
  platforms: AppPlatform[];
}

export interface DownloadsData {
  generated: string;
  source: string;
  catalog: {manufacturers: Manufacturer[]; devices: Device[]; releases: ImageRelease[]; images: Image[]};
  apps: App[];
  /** build: asked Igor while building; snapshot: Igor was away while building; live: asked Igor in this browser */
  origin: 'build' | 'snapshot' | 'live';
  igorUrl: string;
}

/** Downloads only lead to Igor itself or to OpenHD's GitHub releases (same rule as the build plugin) */
export function trustedUrl(url: string, igorUrl: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return false;
    if (u.host === new URL(igorUrl).host) return true;
    return u.host === 'github.com' && u.pathname.startsWith('/OpenHD/');
  } catch {
    return false;
  }
}

const isObject = (v: unknown): v is Record<string, any> => typeof v === 'object' && v !== null && !Array.isArray(v);
const listOf = (v: unknown, ok: (item: any) => boolean = isObject) => Array.isArray(v) && v.every(ok);

/** A live answer only replaces the build data if the page can render it */
export function wellFormed(data: any): boolean {
  const c = data?.catalog;
  return (
    isObject(c) &&
    listOf(c.manufacturers, (m) => isObject(m) && typeof m.slug === 'string' && typeof m.name === 'string') &&
    listOf(c.devices, (d) => isObject(d) && ['slug', 'name', 'manufacturer'].every((k) => typeof d[k] === 'string') && typeof d.position === 'number') &&
    listOf(c.releases) &&
    listOf(c.images, (i) => isObject(i) && ['url', 'version', 'name', 'device'].every((k) => typeof i[k] === 'string')) &&
    listOf(data.apps, (a) => isObject(a) && listOf(a.platforms, (p) => isObject(p) && (p.file === null || (isObject(p.file) && typeof p.file.url === 'string' && typeof p.file.filename === 'string'))))
  );
}

/** Development builds are for invited testers; the public page never lists them */
function publicOnly(data: any, igorUrl: string): Omit<DownloadsData, 'origin' | 'igorUrl'> {
  const catalog = data?.catalog ?? {};
  return {
    generated: data.generated,
    source: data.source,
    catalog: {
      manufacturers: catalog.manufacturers ?? [],
      devices: catalog.devices ?? [],
      releases: (catalog.releases ?? []).filter((r: ImageRelease) => r.channel === 'stable'),
      images: (catalog.images ?? []).filter((i: Image) => i.channel === 'stable' && trustedUrl(i.url, igorUrl)),
    },
    apps: (data.apps ?? []).map((app: App) => ({
      ...app,
      // Only a stable release names the version on the public page
      latest: app.latest && app.latest.channel === 'stable' ? app.latest : null,
      platforms: app.platforms.map((p) => ({
        ...p,
        file: p.file && p.file.channel === 'stable' && trustedUrl(p.file.url, igorUrl) ? p.file : null,
      })),
    })),
  };
}

/** The data from the build first (also without JavaScript), then what Igor says now */
/** What the build brought, replaced by Igor's live answer once it arrives; `live = false` skips the request */
export function useDownloads(live = true): DownloadsData {
  const built = usePluginData('igor-downloads') as DownloadsData;
  const [data, setData] = useState<DownloadsData>(built);

  useEffect(() => {
    if (!live) return undefined;
    const controller = new AbortController();
    fetch(`${built.igorUrl}/api/site/downloads`, {signal: controller.signal, headers: {Accept: 'application/json'}})
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((fresh) => {
        if (!wellFormed(fresh)) return;
        const shown = publicOnly(fresh, built.igorUrl);
        // An answer without any stable image keeps what the build brought
        if (shown.catalog.images.some((i) => shown.catalog.devices.some((d) => d.slug === i.device))) setData({...shown, origin: 'live', igorUrl: built.igorUrl});
      })
      .catch(() => {
        // Keep what the build brought
      });
    return () => controller.abort();
  }, [built.igorUrl, live]);

  return data;
}

/** 2.6.4 > 2.6 > 2.5.10 > 2.5.9 */
export function compareVersions(a: string, b: string): number {
  const x = a.split(/[.\-_+]/);
  const y = b.split(/[.\-_+]/);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if (x[i] === undefined) return -1;
    if (y[i] === undefined) return 1;
    const m = /^(\d+)(.*)$/.exec(x[i]);
    const n = /^(\d+)(.*)$/.exec(y[i]);
    if (m && n) {
      const d = Number(m[1]) - Number(n[1]);
      if (d !== 0) return d;
      if (m[2] !== n[2]) return m[2] < n[2] ? -1 : 1;
    } else if (x[i] !== y[i]) {
      return m ? 1 : n ? -1 : x[i] < y[i] ? -1 : 1;
    }
  }
  return 0;
}

export function formatSize(bytes: number): string {
  if (!bytes) return '';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** i;
  return `${value >= 100 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

/** Dates come as YYYY-MM-DD; shown the same everywhere, independent of the time zone */
export function formatDate(day: string | null | undefined): string {
  if (!day) return '';
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return day;
  return date.toLocaleDateString('en-US', {year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC'});
}

export type Os = 'windows' | 'macos' | 'linux' | 'android' | 'ios' | 'other';

/** The visitor's system, as far as the browser tells */
export function detectOs(): Os {
  if (typeof navigator === 'undefined') return 'other';
  const nav = navigator as Navigator & {userAgentData?: {platform?: string}};
  const hint = `${nav.userAgentData?.platform ?? ''} ${nav.userAgent}`.toLowerCase();
  if (/android/.test(hint)) return 'android';
  if (/iphone|ipad|ipod/.test(hint)) return 'ios';
  // iPads also call themselves Mac; they have touch
  if (/mac/.test(hint)) return navigator.maxTouchPoints > 1 ? 'ios' : 'macos';
  if (/win/.test(hint)) return 'windows';
  if (/linux|x11|ubuntu|debian/.test(hint)) return 'linux';
  return 'other';
}

export const OS_ICON: Record<string, string> = {
  windows: 'fab fa-windows',
  macos: 'fab fa-apple',
  ios: 'fab fa-apple',
  linux: 'fab fa-ubuntu',
  android: 'fab fa-android',
};

export const OS_NAME: Record<Os, string> = {
  windows: 'Windows',
  macos: 'macOS',
  linux: 'Linux',
  android: 'Android',
  ios: 'iOS',
  other: 'your computer',
};
