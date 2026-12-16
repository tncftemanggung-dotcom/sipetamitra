// pwa.js - Antrean offline (outbox) untuk SIPETA MITRA
// Dimuat SETELAH pwa-config.js dan SEBELUM gas-bridge.js
(function () {
  'use strict';

  window.PWA = window.PWA || {};
  var PWA = window.PWA;
  var C = function () { return PWA.config || {}; };

  var db = null;
  var flushing = false;
  var lastBlocked = '';

  // ---------- IndexedDB ----------
  function openDb() {
    if (db) return Promise.resolve(db);
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('IndexedDB tidak tersedia')); return; }
      var req = indexedDB.open(C().dbName || 'sipeta_mitra_offline_db', 1);
      req.onupgradeneeded = function () {
        var d = req.result;
        var name = C().storeName || 'outbox_queue';
        if (!d.objectStoreNames.contains(name)) d.createObjectStore(name, { keyPath: 'id' });
      };
      req.onsuccess = function () { db = req.result; resolve(db); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function store(mode) {
    return openDb().then(function (d) {
      var name = C().storeName || 'outbox_queue';
      return d.transaction(name, mode).objectStore(name);
    });
  }

  function reqP(r) {
    return new Promise(function (resolve, reject) {
      r.onsuccess = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
    });
  }

  function uid() {
    return 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function putItem(it) { return store('readwrite').then(function (s) { return reqP(s.put(it)); }); }
  function delItem(id) { return store('readwrite').then(function (s) { return reqP(s.delete(id)); }); }

  // ---------- API ----------
  PWA.getOutbox = function () {
    return store('readonly').then(function (s) { return reqP(s.getAll()); })
      .then(function (items) {
        return (items || []).sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); });
      })
      .catch(function () { return []; });
  };

  PWA.enqueue = function (fn, args) {
    var owner = '';
    try { owner = typeof C().owner === 'function' ? C().owner() : ''; } catch (e) {}
    var it = {
      id: uid(),
      fn: fn,
      args: JSON.parse(JSON.stringify(args || [])),
      createdAt: Date.now(),
      status: 'pending',
      owner: owner,
      error: ''
    };
    return putItem(it).then(function () { renderBadge(); return it; });
  };

  PWA.discard = function (id) {
    return delItem(id).then(renderBadge);
  };

  PWA.retryFailed = function () {
    return PWA.getOutbox().then(function (items) {
      return Promise.all(items.filter(function (i) { return i.status === 'failed'; }).map(function (i) {
        i.status = 'pending'; i.error = '';
        return putItem(i);
      }));
    }).then(function () { return PWA.flush(); });
  };

  // Data aplikasi tidak lagi dicache di sini (sudah disimpan index.html di IndexedDB).
  PWA.saveCache = function () { return Promise.resolve(); };
  PWA.loadCache = function () { return Promise.resolve(null); };
  PWA.clearCache = function () { return Promise.resolve(); };

  function fire(name, detail) {
    try { window.dispatchEvent(new CustomEvent(name, { detail: detail || {} })); } catch (e) {}
  }

  function sendOne(it) {
    var url = C().gasUrl;
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn: it.fn, args: it.args })
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });
  }

  PWA.flush = function () {
    if (flushing) return Promise.resolve();
    if (!navigator.onLine) return Promise.resolve();
    var url = C().gasUrl;
    if (!url || url.indexOf('GANTI_DENGAN_DEPLOYMENT_ID') !== -1) return Promise.resolve();
    flushing = true;

    var done = 0, failed = 0;

    function next(items, idx) {
      if (idx >= items.length) return Promise.resolve();
      var it = items[idx];
      if (it.status === 'failed') return next(items, idx + 1);

      var pre = null;
      try { pre = C().beforeReplay ? C().beforeReplay(it) : null; } catch (e) { pre = null; }
      if (pre && pre.action === 'stop') {
        var key = (pre.reason || '') + '|' + (pre.owner || '');
        if (key !== lastBlocked) { lastBlocked = key; fire('pwa:sync-blocked', pre); }
        return Promise.resolve();
      }
      lastBlocked = '';
      if (pre && pre.action === 'fail') {
        it.status = 'failed'; it.error = pre.message || 'Gagal';
        failed++;
        return putItem(it).then(function () { return next(items, idx + 1); });
      }

      return sendOne(it).then(function (j) {
        if (j && j.error) {
          it.status = 'failed'; it.error = String(j.error);
          failed++;
          return putItem(it).then(function () { return next(items, idx + 1); });
        }
        var post = null;
        try { post = C().afterReplay ? C().afterReplay(it, j) : { action: 'done' }; } catch (e) { post = { action: 'done' }; }
        post = post || { action: 'done' };
        if (post.action === 'stop') { fire('pwa:sync-blocked', post); return; }
        if (post.action === 'fail') {
          it.status = 'failed'; it.error = post.message || 'Ditolak server.';
          failed++;
          return putItem(it).then(function () { return next(items, idx + 1); });
        }
        done++;
        return delItem(it.id).then(function () { return next(items, idx + 1); });
      }, function () {
        // Gagal jaringan: biarkan antrean tetap, coba lagi nanti
        return;
      });
    }

    return PWA.getOutbox().then(function (items) { return next(items, 0); })
      .catch(function () {})
      .then(function () {
        flushing = false;
        renderBadge();
        if (done) fire('pwa:synced', { count: done });
        if (failed) fire('pwa:sync-failed', { count: failed });
      });
  };

  // ---------- Indikator antrean ----------
  function renderBadge() {
    PWA.getOutbox().then(function (items) {
      var el = document.getElementById('pwaOutboxBadge');
      if (!document.body) return;
      if (!items.length) { if (el) el.style.display = 'none'; return; }
      var nFail = items.filter(function (i) { return i.status === 'failed'; }).length;
      if (!el) {
        el = document.createElement('button');
        el.id = 'pwaOutboxBadge';
        el.type = 'button';
        el.style.cssText = 'position:fixed;left:12px;bottom:72px;z-index:2147483000;padding:6px 12px;border-radius:999px;font-size:11px;font-weight:700;box-shadow:0 4px 12px rgba(0,0,0,.25);border:0;cursor:pointer';
        el.addEventListener('click', function () {
          if (typeof C().onBadgeClick === 'function') C().onBadgeClick();
        });
        document.body.appendChild(el);
      }
      el.style.display = 'block';
      el.style.background = nFail ? '#b3261e' : '#f59e0b';
      el.style.color = '#fff';
      el.textContent = nFail
        ? (nFail + ' data gagal sinkron')
        : ((navigator.onLine ? 'Menyinkronkan ' : 'Offline: ') + items.length + ' data antre');
    });
  }

  // ---------- Pemicu sinkronisasi ----------
  window.addEventListener('online', function () { setTimeout(PWA.flush, 500); renderBadge(); });
  window.addEventListener('offline', renderBadge);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') PWA.flush();
  });
  setInterval(function () { PWA.flush(); }, 30000);
  window.addEventListener('load', function () { renderBadge(); });
})();
