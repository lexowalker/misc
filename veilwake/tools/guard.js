// Start-up watch, written into index.html by tools/manifest.mjs. Reloads by itself when a source file fails (twice at most), and speaks up when nothing moves for 20 s.
(function () {
  var h = location.hash.replace(/^#/, ''), n = +(h.match(/try=(\d+)/) || [0, 0])[1], q = function (s) { return document.querySelector(s); }, sig = '', still = 0, gone = false, asked = false;
  h = h.replace(/&?try=\d+/, '');
  function go(k) { if (gone) return; gone = true; var a = '#' + (h ? h + '&' : '') + 'try=' + k; try { history.replaceState(null, '', a); } catch (e) { try { location.hash = a; } catch (x) { /* plain reload */ } } location.reload(); }
  function ask(t) { var m = q('#boot-msg'); if (!m) return; V.slow = true; m.textContent = t; if (asked) return; asked = true; q('#boot').addEventListener('click', function () { if (V.slow) { m.textContent = 'Trying again'; setTimeout(function () { go(1); }, 60); } }); }
  var V = window.__veil = { tries: n, slow: false, main: false, built: false, label: 'Gathering light',
    fail: function (what) { console.warn('[boot] could not load', what, 'try', n); if (V.dead || V.built) return; V.dead = true; if (n < 2) setTimeout(function () { go(n + 1); }, 500); else ask('Part of the way is missing. Touch to try again.'); },
    done: function () { V.over = true; clearInterval(t); if (n) try { history.replaceState(null, '', location.pathname + location.search + (h ? '#' + h : '')); } catch (e) { /* keep it */ } } };
  addEventListener('error', function (e) { if (e.target && e.target.tagName === 'SCRIPT') V.fail(e.target.src); }, true);
  var t = setInterval(function () {
    var b = q('#boot-bar i'), s = (b ? b.style.width : '') + performance.getEntriesByType('resource').length; if (V.built || V.dead || document.hidden) return;
    if (s !== sig) { sig = s; still = 0; if (V.slow) { V.slow = false; q('#boot-msg').textContent = V.label; } } else if (++still === 20) ask('The path is slow. Touch to try again.');
  }, 1000);
})();
