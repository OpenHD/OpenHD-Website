import type {AppFile} from './data';

/**
 * What Igor does not know (yet). Everything else on /downloads comes from Igor.
 */

/**
 * ImageWriter installers used while Igor has no stable ImageWriter release.
 * Keyed by Igor's platform slug; as soon as Igor offers a platform, Igor's file wins.
 */
const IMAGEWRITER_RELEASE = 'https://github.com/OpenHD/OpenHD-ImageWriter/releases/download/v2.0.4';
export const FALLBACK_FILES: Record<string, Omit<AppFile, 'slug'>> = {
  'imagewriter-windows': {
    version: '2.0.4', channel: 'stable', releaseDate: null, size: 0, sha256: '',
    filename: 'OpenHD-ImageWriter-2.0.4.exe', url: `${IMAGEWRITER_RELEASE}/OpenHD-ImageWriter-2.0.4.exe`,
  },
  'imagewriter-ubuntu-noble': {
    version: '2.0.4', channel: 'stable', releaseDate: null, size: 0, sha256: '',
    filename: 'openhdimagewriter_2.0.4_amd64_noble.deb', url: `${IMAGEWRITER_RELEASE}/openhdimagewriter_2.0.4_amd64_noble.deb`,
  },
  'imagewriter-ubuntu-jammy': {
    version: '2.0.4', channel: 'stable', releaseDate: null, size: 0, sha256: '',
    filename: 'openhdimagewriter_2.0.4_amd64_jammy.deb', url: `${IMAGEWRITER_RELEASE}/openhdimagewriter_2.0.4_amd64_jammy.deb`,
  },
};

/** Store pages shown next to an app's own downloads */
export const STORE_LINKS: Record<string, {label: string; caption: string; icon: string; url: string}[]> = {
  qopenhd: [
    {
      label: 'Google Play',
      caption: 'Get it on',
      icon: 'fab fa-google-play',
      url: 'https://play.google.com/store/apps/details?id=com.openhd.qopenhd',
    },
  ],
};

export const COMMUNITY = {
  telegram: 'https://t.me/OpenHD_User',
  discord: 'https://discord.gg/P9kXs9N2RP',
};

export const THIRD_PARTY_APPS: {name: string; to?: string; note: string}[] = [
  {name: 'QGroundControl', to: '/ground-station-software/qgroundcontrol', note: 'Video and telemetry on desktop and mobile'},
  {name: 'Mission Planner', to: '/ground-station-software/mission-planner', note: 'ArduPilot ground station for Windows'},
  {name: 'GStreamer', to: '/ground-station-software/gstreamer', note: 'Raw video stream for your own tools'},
  {name: 'Tower, FPV_VR_OS', note: 'Supported over the MAVLink and video outputs'},
];
