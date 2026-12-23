// pwa-config.js - Versi 9.7 (Sinkron dengan Index_9.6.html & code_gs(9.6).js)
window.PWA = window.PWA || {};
window.PWA.config = Object.assign(window.PWA.config || {}, {
  appName: 'SIPETA MITRA',
  appVersion: '9.7.0',
  gasUrl: 'https://script.google.com/macros/s/AKfycbxMt5b-AvFI29amFHmnkQxsC4gZNTxN6IQ3MA5CErOhVNYmS91VCSqaFftDBmU1NLkPVQ/exec', // Pastikan URL deployment GAS terbaru
  dbName: 'sipeta_mitra_offline_db',
  storeName: 'outbox_queue',
  cacheKey: 'sipeta_app_data_cache_v960',

  // Daftar seluruh fungsi mutasi data ke Code.gs (termasuk Profil Petani)
  writeFunctions: [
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
  ],

  // Fungsi read-only yang hasilnya boleh di-cache untuk mode offline
  readFunctions: [
    'getAppData'
  ]
});
