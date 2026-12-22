// Just after an update, a visitor can get the previous page, whose files are already gone.
// If one of the page's own files fails to load, load the page again: at most 4 times a minute, a little later each time.
(function () {
  var going = false;
  addEventListener('error', function (e) {
    var t = e.target, url = t && (t.src || t.href);
    if (going || !url || (t.tagName !== 'SCRIPT' && t.tagName !== 'LINK') || url.indexOf(location.origin + '/assets/') !== 0) return;
    try {
      var s = JSON.parse(sessionStorage.getItem('retry') || '{}');
      if (!(Date.now() - s.t < 60000)) s = { n: 0, t: Date.now() };
      if (s.n >= 4) return;
      s.n++; sessionStorage.setItem('retry', JSON.stringify(s));
      going = true; setTimeout(function () { location.reload(); }, s.n * 1200);
    } catch (_) { /* storage is blocked: without a counter, don't risk a loop */ }
  }, true);
})();
