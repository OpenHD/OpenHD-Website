// Prints "changed" when the hardware database has a newer usable commit than a deployed site was built with.
// Usage: node scripts/hardware-changed.js https://openhdfpv.org/hardware-data.json
// A site without the catalog (404) is "unchanged": there is nothing to refresh there.
// Data the site could not render fails the check (exit 1): a rebuild would only publish the snapshot again.
const {loadHardware} = require('../plugins/hardware-plugin.js');

async function main() {
  const deployedUrl = process.argv[2];
  if (!deployedUrl) throw new Error('usage: hardware-changed.js <deployed hardware-data.json>');
  const deployed = await fetch(deployedUrl, {headers: {Accept: 'application/json', 'User-Agent': 'OpenHD-Website-Build/1.0'}, signal: AbortSignal.timeout(20000)});
  if (deployed.status === 404) return console.log('unchanged');
  if (!deployed.ok) throw new Error(`${deployedUrl}: HTTP ${deployed.status}`);
  const {commit: built, origin} = await deployed.json();
  // Same checks as the build: throws when the database is unreachable or unusable
  const {commit: now} = await loadHardware();
  // A build that fell back to the snapshot is refreshed as soon as the database is usable again
  console.log(origin === 'snapshot' || built !== now ? 'changed' : 'unchanged');
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
