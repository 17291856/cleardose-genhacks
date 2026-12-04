import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createStaticServer } from '../server.mjs';

const execFileAsync = promisify(execFile);

const CHROME_PATHS = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];

function findBrowser() {
  for (const p of CHROME_PATHS) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function capture(browser, url, outPath) {
  await execFileAsync(browser, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1440,1180',
    '--virtual-time-budget=3000',
    `--screenshot=${outPath}`,
    url,
  ]);
}

async function main() {
  const browser = findBrowser();
  if (!browser) {
    console.log('No local Chrome/Edge found; skipping screenshots.');
    return;
  }
  const outDir = path.resolve(process.cwd(), 'docs', 'screenshots');
  fs.mkdirSync(outDir, { recursive: true });

  const server = createStaticServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    await capture(browser, `${base}/?preset=grandpa`, path.join(outDir, '01-grandpa-overdose.png'));
    await capture(browser, `${base}/?preset=finals`, path.join(outDir, '02-finals-serotonin.png'));
    await capture(browser, `${base}/?preset=chronic`, path.join(outDir, '03-chronic-schedule.png'));
    console.log('ClearDose screenshots saved to', outDir);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((err) => {
  console.error('Screenshot failed:', err);
  process.exit(1);
});
