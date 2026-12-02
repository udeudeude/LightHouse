// No browser automation dependency: verify that an older Safari can select
// recovery links and that the Flutter loader receives the chosen renderer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const graphics = fs.readFileSync('web/graphics_compat.js', 'utf8');
const bootstrap = fs.readFileSync('web/flutter_bootstrap.js', 'utf8')
  .replace('{{flutter_js}}', '')
  .replace('{{flutter_build_config}}', '');

function fakeNode(tag) {
  return {
    tag,
    style: {},
    children: [],
    attributes: {},
    listeners: {},
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
    },
    removeChild(child) {
      this.children.splice(this.children.indexOf(child), 1);
      child.parentNode = null;
    },
    addEventListener(name, handler) { this.listeners[name] = handler; },
    setAttribute(name, value) { this.attributes[name] = value; },
  };
}

function launch({ userAgent, platform = 'iPhone', touch = 5, search = '',
  hash = '', readyState = 'complete' }) {
  const handlers = {};
  const timers = [];
  const body = fakeNode('body');
  const doc = {
    body,
    readyState,
    createElement: fakeNode,
    createTextNode(text) { return { text }; },
    addEventListener(name, handler) { handlers['document:' + name] = handler; },
  };
  const win = {
    navigator: { userAgent, platform, maxTouchPoints: touch },
    location: { pathname: '/LightHouse/', search, hash },
    addEventListener(name, handler) { handlers[name] = handler; },
    setTimeout(handler) { timers.push(handler); },
  };
  vm.runInNewContext(graphics, { window: win, document: doc }, {
    filename: 'graphics_compat.js',
  });
  const used = [];
  const flutter = {
    buildConfig: { builds: [{ mainJsPath: 'main.dart.js' }] },
    loader: { load(opts) { used.push(opts); } },
  };
  vm.runInNewContext(bootstrap, {
    window: win, navigator: win.navigator, _flutter: flutter,
  }, { filename: 'flutter_bootstrap.js' });
  return { win, doc, body, handlers, timers, used, flutter };
}

const ipad15 = 'Mozilla/5.0 (iPad; CPU OS 15_8_6 like Mac OS X) ' +
  'AppleWebKit/605.1.15 Version/15.6 Mobile/15E148 Safari/604.1';
const ipad12 = 'Mozilla/5.0 (iPad; CPU OS 12_5_8 like Mac OS X) ' +
  'AppleWebKit/605.1.15 Version/12.1 Mobile/15E148 Safari/604.1';
const iphone18 = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) ' +
  'AppleWebKit/605.1.15 Version/18.7 Mobile/15E148 Safari/604.1';

const safe = launch({ userAgent: ipad15, platform: 'iPad' });
assert.equal(safe.win.lighthouseGraphicsMode, 'cpu');
assert.equal(safe.used[0].config.canvasKitForceCpuOnly, true);
assert.equal(safe.flutter.buildConfig.builds[0].mainJsPath, 'main.dart.js?v=48');
assert.equal(safe.body.children.length, 0);

safe.timers[0]();
assert.equal(safe.body.children.length, 1);
assert.ok(safe.body.children[0].children.some(
  (node) => node.tag === 'a' && node.href === 'support.html',
));
assert.equal(safe.body.children[0].id, 'lighthouse-graphics-recovery');
safe.handlers['flutter-first-frame']();
assert.equal(safe.body.children.length, 0);

const accelerated = launch({
  userAgent: ipad15, platform: 'iPad', search: '?graphics=gpu',
});
assert.equal(accelerated.win.lighthouseGraphicsMode, 'gpu');
assert.equal('canvasKitForceCpuOnly' in accelerated.used[0].config, false);

const forcedCompatibility = launch({
  userAgent: iphone18, search: '?room=sample&graphics=cpu',
});
assert.equal(forcedCompatibility.win.lighthouseGraphicsMode, 'cpu');
assert.equal(forcedCompatibility.used[0].config.canvasKitForceCpuOnly, true);

const current = launch({ userAgent: iphone18 });
assert.equal(current.win.lighthouseGraphicsMode, 'gpu');
assert.equal('canvasKitForceCpuOnly' in current.used[0].config, false);

const chooser = launch({
  userAgent: ipad12,
  platform: 'iPad',
  search: '?lhRole=controller&graphics=choose',
  hash: '#lhRoom=abcdefghijkl&lhKey=secret',
});
assert.equal(chooser.body.children.length, 1);
const links = chooser.body.children[0].children.filter(
  (element) => element.tag === 'a',
);
assert.equal(links.length, 2);
assert.equal(
  links[0].href,
  '/LightHouse/?lhRole=controller&graphics=gpu#lhRoom=abcdefghijkl&lhKey=secret',
);
assert.equal(
  links[1].href,
  '/LightHouse/?lhRole=controller&graphics=cpu#lhRoom=abcdefghijkl&lhKey=secret',
);
chooser.handlers['flutter-first-frame']();
assert.equal(chooser.body.children.length, 1);
chooser.body.children[0].children.find(
  (element) => element.tag === 'button',
).listeners.click();
assert.equal(chooser.body.children.length, 0);

const index = fs.readFileSync('web/index.html', 'utf8');
assert.ok(
  index.indexOf('graphics_compat.js?v=48') <
  index.indexOf('flutter_bootstrap.js?v=48'),
);
assert.equal(graphics.includes('Abandoned Lighthouse'), false);
assert.ok(fs.readFileSync('web/support.html', 'utf8').includes('Canvas 2D'));
console.log('Lighthouse graphics fallback and URL-preservation tests passed.');
