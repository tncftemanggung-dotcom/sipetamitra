// pwa-config.js - Versi 5.5.6 (Sinkron dengan index_5.5.6A.html & code_gs 9.5.6)
window.PWA = window.PWA || {};
window.PWA.config = Object.assign(window.PWA.config || {}, {
  appName: 'SIPETA MITRA',
  appVersion: '5.5.6',
  gasUrl: 'https://script.google.com/macros/s/AKfycbxMt5b-AvFI29amFHmnkQxsC4gZNTxN6IQ3MA5CErOhVNYmS91VCSqaFftDBmU1NLkPVQ/exec', // Pastikan URL deployment GAS terbaru
  dbName: 'sipeta_mitra_offline_db',
  storeName: 'outbox_queue',
  cacheKey: 'sipeta_app_data_cache_v556',

  // Daftar seluruh fungsi mutasi data ke Code.gs (termasuk GAP Pertanaman)
  writeFunctions: [
    'saveKoordinator',
    'savePetani',
    'saveLahan',
    'toggleStatusEntity',
    'saveUser',
    'saveTrader',
    'savePenugasanPic',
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
    'updateUserProfilePhoto',
    'updateUserSignature'
  ],

  // Fungsi read-only yang hasilnya boleh di-cache untuk mode offline
  readFunctions: [
    'getAppData'
  ]
});
