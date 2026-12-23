// gas-bridge.js - Versi 9.7 (Sinkron dengan Index_9.6.html & code_gs(9.6).js)
(function () {
  'use strict';

  var GAS_FUNCTIONS = [
    'loginUser',
    'destroySession',
    'getAppData',
    'saveKoordinator',
    'savePetani',
    'saveLahan',
    'toggleStatusEntity',
    'saveUser',
    'saveTrader',
    'savePenugasanPic',
    'saveDeadlineRegistrasi',
    'saveVerifikasiLahan',
    'saveVerifikasiAdmin',
    'saveStokOpname',
    'deleteStokOpname',
    'saveSerahTerima',
    'saveDistribusiBenih',
    'saveSebarBenih',
    'savePembibitan',
    'savePertanaman',
    'saveJadwalTanam',
    'saveInfoTambahan',
    'saveProfilPetani',
    'updateUserProfilePhoto',
    'updateUserSignature'
  ];

  // Hanya aktifkan bridge jika berjalan di luar iframe Google Apps Script (misal di Vercel)
  if (window.google && window.google.script && window.google.script.run) {
    return;
  }

  function callGasEndpoint(fnName, args) {
    var gasUrl = (window.PWA && window.PWA.config && window.PWA.config.gasUrl) || '';
    if (!gasUrl || gasUrl.includes('GANTI_DENGAN_DEPLOYMENT_ID')) {
      return Promise.reject(new Error('URL Deployment Google Apps Script belum diatur di pwa-config.js'));
    }

    return fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn: fnName, args: args })
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP Error ' + res.status);
      return res.json();
    }).then(function (json) {
      if (json && json.error) throw new Error(json.error);
      return json && json.result !== undefined ? json.result : json;
    });
  }

  function createRunner(successHandler, failureHandler) {
    var runner = {
      withSuccessHandler: function (cb) {
        return createRunner(cb, failureHandler);
      },
      withFailureHandler: function (cb) {
        return createRunner(successHandler, cb);
      }
    };

    GAS_FUNCTIONS.forEach(function (fnName) {
      runner[fnName] = function () {
        var args = Array.prototype.slice.call(arguments);
        var isWrite = window.PWA && window.PWA.config && window.PWA.config.writeFunctions.indexOf(fnName) !== -1;

        // Jika offline dan fungsi adalah operasi simpan (write), masukkan ke outbox PWA
        if (!navigator.onLine && isWrite && window.PWA && window.PWA.enqueue) {
          window.PWA.enqueue(fnName, args).then(function () {
            if (successHandler) successHandler({ success: true, queued: true, data: args[1] || {} });
          }).catch(function (err) {
            if (failureHandler) failureHandler(err);
          });
          return;
        }

        callGasEndpoint(fnName, args)
          .then(function (result) {
            if (fnName === 'getAppData' && result && result.success && window.PWA && window.PWA.saveCache) {
              window.PWA.saveCache(result);
            }
            if (successHandler) successHandler(result);
          })
          .catch(function (err) {
            // Sinyal putus di tengah jalan (navigator.onLine masih true): masukkan operasi simpan ke antrean
            if (isWrite && err instanceof TypeError && window.PWA && window.PWA.enqueue) {
              window.PWA.enqueue(fnName, args).then(function () {
                if (successHandler) successHandler({ success: true, queued: true, data: args[1] || {} });
              }).catch(function (e2) {
                if (failureHandler) failureHandler(e2);
              });
              return;
            }
            // Fallback offline cache untuk getAppData
            if (fnName === 'getAppData' && window.PWA && window.PWA.loadCache) {
              window.PWA.loadCache().then(function (cached) {
                if (cached) {
                  if (successHandler) successHandler(cached);
                } else if (failureHandler) {
                  failureHandler(err);
                }
              });
              return;
            }
            if (failureHandler) failureHandler(err);
          });
      };
    });

    return runner;
  }

  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = createRunner(null, null);
})();
