// Browser-facing Lighthouse graphics selection and startup recovery.
// ES5 syntax deliberately keeps the recovery controls usable even when
// the Flutter runtime cannot start on an older Safari installation.
(function (win, doc) {
  'use strict';

  var agent = (win.navigator && win.navigator.userAgent) || '';
  var isIPad = /iPad/.test(agent) ||
      (win.navigator.platform === 'MacIntel' && win.navigator.maxTouchPoints > 1);
  var isSafari15 = /Version\/15\./.test(agent) || /OS 15_/.test(agent);
  var defaultMode = isIPad && isSafari15 ? 'cpu' : 'gpu';
  var match = /(?:\?|&)graphics=(cpu|gpu|choose)(?:&|$)/.exec(win.location.search || '');
  var request = match ? match[1] : null;
  var mode = request === 'cpu' || request === 'gpu' ? request : defaultMode;
  var firstFrame = false;
  var recovery = null;

  // The Flutter loader uses this before constructing CanvasKit.
  win.lighthouseGraphicsMode = mode;

  function modeUrl(nextMode) {
    // Preserve all other query parameters and the complete Remote pairing
    // fragment, rather than silently losing the current session.
    var query = (win.location.search || '').replace(/^\?/, '').split('&');
    var remaining = [];
    for (var i = 0; i < query.length; i += 1) {
      if (query[i] && !/^graphics=/.test(query[i])) remaining.push(query[i]);
    }
    remaining.push('graphics=' + nextMode);
    return win.location.pathname + '?' + remaining.join('&') +
        (win.location.hash || '');
  }

  function makeElement(tag, text) {
    var node = doc.createElement(tag);
    if (text) node.appendChild(doc.createTextNode(text));
    return node;
  }

  function addLink(parent, modeName, label) {
    var link = makeElement('a', label);
    link.href = modeUrl(modeName);
    link.style.cssText = 'display:inline-block;margin:8px 8px 0 0;' +
        'padding:9px 11px;border:1px solid #999;border-radius:5px;' +
        'color:#fff;text-decoration:none;font:14px -apple-system,Arial,sans-serif';
    if (modeName === mode) {
      link.style.borderColor = '#fff';
      link.setAttribute('aria-label', label + ' (current mode)');
    }
    parent.appendChild(link);
  }

  function hideRecovery() {
    if (recovery && recovery.parentNode) recovery.parentNode.removeChild(recovery);
    recovery = null;
  }

  function showRecovery() {
    if (recovery || !doc.body || (firstFrame && request !== 'choose')) return;
    recovery = makeElement('section');
    recovery.id = 'lighthouse-graphics-recovery';
    recovery.setAttribute('role', 'region');
    recovery.setAttribute('aria-label', 'Lighthouse graphics recovery');
    recovery.style.cssText = 'position:fixed;z-index:2147483647;' +
        'left:12px;right:12px;bottom:20px;max-width:500px;margin:0 auto;' +
        'background:#171717;color:white;border:1px solid #666;' +
        'border-radius:9px;padding:14px;box-sizing:border-box;' +
        'box-shadow:0 2px 12px rgba(0,0,0,.7);' +
        'font:14px/1.4 -apple-system,Arial,sans-serif';

    var heading = makeElement('strong',
        request === 'choose' ? 'Lighthouse graphics' : 'Lighthouse is taking longer to start');
    heading.style.fontSize = '16px';
    recovery.appendChild(heading);
    var details = makeElement('p',
        'Switch graphics modes without losing saved boards. ' +
        'Accelerated is usually faster; compatibility avoids WebGL.');
    details.style.cssText = 'margin:8px 0 4px;color:#ccc';
    recovery.appendChild(details);
    addLink(recovery, 'gpu', 'Try accelerated');
    addLink(recovery, 'cpu', 'Try compatibility');

    if (request !== 'choose') {
      var note = makeElement('p',
          'Some older browsers cannot run the current Flutter engine in either mode.');
      note.style.cssText = 'margin:10px 0 0;color:#aaa;font-size:12px';
      recovery.appendChild(note);
      var check = makeElement('a', 'Check this browser');
      check.href = 'support.html';
      check.style.cssText = 'display:inline-block;margin-top:5px;color:#c6dfff;' +
          'font:13px -apple-system,Arial,sans-serif';
      recovery.appendChild(check);
    }

    var close = makeElement('button', 'Dismiss');
    close.type = 'button';
    close.style.cssText = 'margin:8px 0 0 8px;background:transparent;color:#ccc;' +
        'border:0;padding:8px;font:14px -apple-system,Arial,sans-serif';
    close.addEventListener('click', hideRecovery);
    recovery.appendChild(close);
    doc.body.appendChild(recovery);
  }

  win.addEventListener('flutter-first-frame', function () {
    firstFrame = true;
    if (request !== 'choose') hideRecovery();
  });

  if (request === 'choose') {
    if (doc.readyState === 'loading') {
      doc.addEventListener('DOMContentLoaded', showRecovery);
    } else {
      showRecovery();
    }
  } else {
    win.setTimeout(showRecovery, 18000);
  }

  // An explicit URL opens this dialog even after successful Flutter startup.
  // Example: /LightHouse/?graphics=choose
})(window, document);
