// Layout regression: Safari 9-12 lacks flex gap, and older Safari needs
// prefixed flexbox alignment/wrapping for the dice palette.
'use strict';
const assert = require('assert');
const fs = require('fs');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'dilapidated', 'board.html'), 'utf8');
for (const selector of ['#diceFaces', '#remoteDiceFaces']) {
  const match = html.match(new RegExp(selector + '\\{([^}]*)\\}'));
  assert(match, selector + ' exists');
  assert(match[1].includes('display:-webkit-flex'), selector + ' supports historical Safari');
  assert(match[1].includes('-webkit-flex-wrap:wrap'), selector + ' wraps on historical Safari');
  assert(!/(^|;)gap:/.test(match[1]), selector + ' does not depend on unsupported flex gap');
  assert(html.includes(selector + ' .dice-face{margin:3px}'), selector + ' has an explicit spacing fallback');
}
assert(html.includes('-webkit-align-items:center'), 'local dice faces align on historical Safari');
assert(html.includes('-webkit-justify-content:center'), 'local dice faces center on historical Safari');
console.log('Older Safari dice layout checks passed');
