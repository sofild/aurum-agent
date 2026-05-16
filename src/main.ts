import { loadConfig } from './config/loader.js';
import { startWebServer } from './web/server.js';

async function main() {
  const args = process.argv.slice(2);
  const mode = args[0] || 'web';

  if (mode === 'web') {
    const config = await loadConfig();
    await startWebServer(config);
  } else if (mode === 'cli') {
    await import('./cli.js');
  } else {
    console.log('Usage: npm start [web|cli]');
    process.exit(1);
  }
}

main().catch(console.error);
