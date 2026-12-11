// Prints "changed" when the hardware database has a newer commit than a deployed site was built with.
// Usage: node scripts/hardware-changed.js https://openhdfpv.org/hardware-data.json
// A site without the catalog (404) is "unchanged": there is nothing to refresh there.
const HARDWARE_URL = (process.env.HARDWARE_URL || 'https://openhd.github.io/hardware').replace(/\/+$/, '');

async function getJson(url) {
  const response = await fetch(url, {headers: {Accept: 'application/json', 'User-Agent': 'OpenHD-Website-Build/1.0'}, signal: AbortSignal.timeout(20000)});
  return response;
}

async function main() {
  const deployedUrl = process.argv[2];
  if (!deployedUrl) throw new Error('usage: hardware-changed.js <deployed hardware-data.json>');
  const deployed = await getJson(deployedUrl);
  if (deployed.status === 404) return console.log('unchanged');
  if (!deployed.ok) throw new Error(`${deployedUrl}: HTTP ${deployed.status}`);
  const current = await getJson(`${HARDWARE_URL}/hardware.json`);
  if (!current.ok) throw new Error(`${HARDWARE_URL}/hardware.json: HTTP ${current.status}`);
  const [{commit: built, origin}, {commit: now}] = await Promise.all([deployed.json(), current.json()]);
  // A build that fell back to the snapshot is refreshed as soon as the database answers again
  console.log(origin === 'snapshot' || built !== now ? 'changed' : 'unchanged');
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
