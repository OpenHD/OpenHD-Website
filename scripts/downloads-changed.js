// Exit 0 with "changed" when Igor's download data differs from what a deployed site was built with.
// Usage: node scripts/downloads-changed.js https://openhdfpv.org/downloads-data.json
const {loadDownloads} = require('../plugins/igor-downloads-plugin.js');

async function main() {
  const deployedUrl = process.argv[2];
  if (!deployedUrl) throw new Error('usage: downloads-changed.js <deployed downloads-data.json>');
  const {generated, ...now} = await loadDownloads();
  let deployed = null;
  try {
    const response = await fetch(deployedUrl, {headers: {'User-Agent': 'OpenHD-Website-Build/1.0'}, signal: AbortSignal.timeout(20000)});
    if (response.ok) deployed = await response.json();
  } catch {
    // Not deployed yet: build
  }
  console.log(JSON.stringify(deployed) === JSON.stringify(now) ? 'unchanged' : 'changed');
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
