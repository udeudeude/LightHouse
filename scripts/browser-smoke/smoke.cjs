// Launch BOTH web builds in genuine browser engines instead of only checking
// that their compiled files exist. No screenshots or user data are produced.
'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium, webkit } = require('playwright');

const root = path.resolve(process.argv[2] || 'build/web');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.css': 'text/css',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function server() {
  return http.createServer((req, res) => {
    let pathname;
    try {
      pathname = new URL(req.url, 'http://localhost').pathname;
      pathname = decodeURIComponent(pathname);
    } catch (_) {
      res.writeHead(400).end();
      return;
    }
    if (!pathname.startsWith('/LightHouse/')) {
      res.writeHead(404).end();
      return;
    }
    let relative = pathname.substring('/LightHouse/'.length);
    if (!relative || relative.endsWith('/')) relative += 'index.html';
    const target = path.resolve(root, relative);
    if (!target.startsWith(root + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    fs.stat(target, (error, stat) => {
      if (error || !stat.isFile()) {
        res.writeHead(404).end('Not found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': mime[path.extname(target)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(target).pipe(res);
    });
  });
}

async function tryPage(engineName, engine, baseUrl, variant) {
  const entry = {
    browser: engineName,
    edition: variant.name,
    url: variant.url,
    status: 'failed',
    elapsedMs: null,
    errors: [],
  };
  let browser;
  let context;
  try {
    browser = await engine.launch({ headless: true, timeout: 60000 });
    context = await browser.newContext({
      viewport: { width: 414, height: 896 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    page.on('pageerror', error => {
      entry.errors.push(String(error.message).slice(0, 500));
    });
    await page.addInitScript(() => {
      window.__lighthouseFirstFrame = false;
      window.addEventListener('flutter-first-frame', () => {
        window.__lighthouseFirstFrame = true;
      });
    });
    const started = Date.now();
    const response = await page.goto(baseUrl + variant.url, {
      waitUntil: 'domcontentloaded',
      timeout: 45000,
    });
    if (!response || response.status() >= 400) {
      throw Error('Page returned ' + (response ? response.status() : 'no response'));
    }
    await page.waitForFunction(() =>
      window.__lighthouseFirstFrame === true &&
      document.querySelector('flt-glass-pane') !== null,
      undefined,
      { timeout: 60000 },
    );
    entry.elapsedMs = Date.now() - started;
    entry.status = 'first-frame-rendered';
  } catch (error) {
    entry.error = String(error.message).slice(0, 1100);
  } finally {
    if (context) await context.close();
    if (browser) await browser.close();
  }
  return entry;
}

async function main() {
  if (!fs.existsSync(path.join(root, 'main.dart.js'))) {
    throw Error('The modern web build must be assembled before smoke tests.');
  }
  const statusFile = path.join(root, 'compat-status.json');
  const status = JSON.parse(fs.readFileSync(statusFile, 'utf8'));
  const variants = [
    { name: 'current', url: '/LightHouse/' },
    { name: 'current-compatibility-graphics', url: '/LightHouse/?graphics=cpu' },
  ];
  if (status.html_experiment === 'ready') {
    variants.push({ name: 'full-Lighthouse-HTML', url: '/LightHouse/html-experiment/' });
  }

  const appServer = server();
  await new Promise(resolve => appServer.listen(0, '127.0.0.1', resolve));
  const baseUrl = 'http://127.0.0.1:' + appServer.address().port;
  const results = [];
  try {
    for (const [name, browser] of [['Chromium', chromium], ['WebKit', webkit]]) {
      for (const variant of variants) {
        const result = await tryPage(name, browser, baseUrl, variant);
        results.push(result);
        console.log(
          result.browser + ' / ' + result.edition + ': ' +
          result.status + (result.elapsedMs ? ' (' + result.elapsedMs + 'ms)' : '')
        );
        if (result.error) console.error('  ' + result.error);
        if (result.errors.length) {
          console.log('  JavaScript errors: ' + result.errors.join(' | '));
        }
      }
    }
  } finally {
    await new Promise(resolve => appServer.close(resolve));
  }

  fs.writeFileSync(
    'browser-smoke-results.json',
    JSON.stringify({ legacyHtmlPublished: status.html_experiment, results }, null, 2) + '\n'
  );
  if (process.env.GITHUB_STEP_SUMMARY) {
    const rows = results.map(r =>
      '| ' + r.browser + ' | ' + r.edition + ' | ' + r.status + ' | ' +
      (r.elapsedMs === null ? '-' : r.elapsedMs + ' ms') + ' |'
    );
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      '\n### Full Lighthouse browser startup smoke tests\n\n' +
      '| Browser engine | Edition | Result | First frame |\n' +
      '| --- | --- | --- | --- |\n' + rows.join('\n') + '\n');
  }

  const failures = results.filter(result => result.status !== 'first-frame-rendered');
  if (failures.length) {
    console.error(failures.length + ' browser startup smoke tests failed.');
    process.exitCode = 1;
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
