/**
 * api.gs - Versi 9.7
 * API Router untuk SIPETA MITRA (Vercel PWA <-> Google Apps Script)
 * Sinkron dengan code_gs(9.6).js & Index_9.6.html
 */

var API_VERSION = '9.7.0';

// Daftar seluruh fungsi di code.gs yang boleh dipanggil oleh frontend Vercel (25 fungsi)
var ALLOWED_API_FUNCTIONS = [
  // Auth & Session
  'loginUser',
  'destroySession',

  // Read Data Utama
  'getAppData',

  // Master Data & Registrasi
  'saveKoordinator',
  'savePetani',
  'saveLahan',
  'toggleStatusEntity',
  'saveUser',
  'saveTrader',
  'savePenugasanPic',
  'saveDeadlineRegistrasi',

  // Verifikasi (Lahan & Admin)
  'saveVerifikasiLahan',
  'saveVerifikasiAdmin',

  // Logistik Benih & GAP
  'saveStokOpname',
  'deleteStokOpname',
  'saveSerahTerima',
  'saveDistribusiBenih',
  'saveSebarBenih',
  'savePembibitan',
  'savePertanaman',

  // Konfigurasi Beranda & Profil Petani (Admin & PIC)
  'saveJadwalTanam',
  'saveInfoTambahan',
  'saveProfilPetani',

  // Profil & Spesimen Tanda Tangan
  'updateUserProfilePhoto',
  'updateUserSignature'
];

/**
 * Endpoint GET: Untuk health-check status API atau fallback GET request
 */
function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};

  // Jika ada parameter ?action=status, kembalikan info versi API
  if (params.action === 'status') {
    return buildJsonResponse({
      status: 'online',
      app: 'SIPETA MITRA API',
      version: API_VERSION,
      timestamp: new Date().toISOString()
    });
  }

  // Jika dipanggil langsung lewat URL Web App GAS tanpa parameter API, tampilkan HTML bawaan
  if (typeof HtmlService !== 'undefined' && !params.fn) {
    var template;
    try {
      template = HtmlService.createTemplateFromFile('Index');
    } catch (err) {
      template = HtmlService.createTemplateFromFile('index');
    }
    template.runtimeMode = 'production';
    return template
      .evaluate()
      .setTitle('SIPETA MITRA - Sistem Pengelolaan Data Mitra')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no');
  }

  // Eksekusi fungsi jika dikirim via query string (?fn=...&args=...)
  if (params.fn) {
    try {
      var args = params.args ? JSON.parse(params.args) : [];
      var result = executeApiFunction(params.fn, args);
      return buildJsonResponse({ success: true, result: result });
    } catch (err) {
      return buildJsonResponse({ success: false, error: err.message || String(err) });
    }
  }

  return buildJsonResponse({ status: 'ok', version: API_VERSION });
}

/**
 * Endpoint POST: Utama untuk jembatan gas-bridge.js dari Vercel
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return buildJsonResponse({
        success: false,
        error: 'Payload POST kosong.'
      });
    }

    var payload = JSON.parse(e.postData.contents);
    var fnName = payload.fn || payload.action || payload.functionName;
    var args = Array.isArray(payload.args) ? payload.args : (payload.params || []);

    var result = executeApiFunction(fnName, args);

    return buildJsonResponse({
      success: true,
      result: result
    });

  } catch (err) {
    return buildJsonResponse({
      success: false,
      error: err.message || String(err)
    });
  }
}

/**
 * Eksekutor fungsi dengan validasi whitelist
 */
function executeApiFunction(fnName, args) {
  if (!fnName) {
    throw new Error('Nama fungsi (fn) tidak disertakan dalam request.');
  }

  if (ALLOWED_API_FUNCTIONS.indexOf(fnName) === -1) {
    throw new Error('Akses ditolak: Fungsi "' + fnName + '" tidak terdaftar di api.gs v' + API_VERSION);
  }

  var globalScope = this;
  if (typeof globalScope[fnName] !== 'function') {
    throw new Error('Fungsi "' + fnName + '" tidak ditemukan di code.gs.');
  }

  return globalScope[fnName].apply(globalScope, args);
}

/**
 * Helper output JSON standar
 */
function buildJsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
