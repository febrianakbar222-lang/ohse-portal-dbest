/**
 * ============================================================================
 * OHSE Portal (D'BEST White-Label) — Google Apps Script JSON API Backend
 * File: backend-gas/Code.gs
 * ============================================================================
 * Berfungsi sebagai backend API murni (JSON) yang dipanggil oleh Frontend Vercel
 * melalui Vercel Serverless Proxy (/api/gas).
 *
 * Cara Deploy di Google Apps Script:
 * 1. Salin appsscript.json, Code.gs, Database.gs, dan Auth.gs ke script.google.com
 * 2. Jalankan fungsi setupDatabase() di Database.gs satu kali
 * 3. Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Salin Web App URL (https://script.google.com/macros/s/.../exec)
 *    ke Environment Variable `GAS_WEBAPP_URL` di Vercel.
 */

const CONTRACTOR_ALLOWED_SHEETS = [
  'MCU', 'Manpower', 'Induksi', 'MinePermit', 'Simper', 'Authority',
  'Hazard', 'SPIP', 'UjiKelayakan', 'PTW'
];

const DOCTOR_ALLOWED_SHEETS = ['MCU', 'Manpower'];
const ADMIN_ONLY_SHEETS = ['AppSettings', 'Users', 'AuditLog'];

/**
 * Helper mengembalikan respons JSON murni
 */
function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * GET endpoint — digunakan untuk health check & mengambil konfigurasi publik
 * Contoh:
 *   GET <GAS_WEBAPP_URL>                -> health check
 *   GET <GAS_WEBAPP_URL>?action=public  -> konfigurasi Landing Page + statistik publik
 */
function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : 'health';
    if (action === 'public' || action === 'publicConfig') {
      return jsonResponse_({ ok: true, data: apiGetPublicConfig() });
    }
    const cfg = getAppSettingsMap();
    return jsonResponse_({
      ok: true,
      service: (cfg.app_name || 'OHSE Portal') + ' GAS JSON API Backend',
      company: cfg.company_name || '',
      version: '3.2 (GAS Backend + Vercel Frontend)',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  }
}

/**
 * POST endpoint — Router utama JSON RPC untuk seluruh aksi Frontend Vercel
 * Body JSON: { "action": "...", "token": "...", "payload": {...}, "apiSecret": "..." }
 */
function doPost(e) {
  try {
    const rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const req = JSON.parse(rawBody);

    // Validasi shared secret opsional (jika GAS_API_SECRET diatur di Script Properties)
    const configuredSecret = PropertiesService.getScriptProperties().getProperty('GAS_API_SECRET');
    if (configuredSecret && String(req.apiSecret || '') !== String(configuredSecret)) {
      return jsonResponse_({
        ok: false,
        code: 'INVALID_API_SECRET',
        error: 'Kunci API backend tidak cocok. Periksa GAS_API_SECRET di Vercel & Apps Script.'
      });
    }

    const action = String(req.action || '');
    const token = String(req.token || '');
    const payload = req.payload || {};
    let result;

    switch (action) {
      case 'publicConfig':
        result = apiGetPublicConfig();
        break;
      case 'verifyCard':
        result = apiVerifyCard(payload);
        break;
      case 'generateCaptcha':
        result = apiGenerateCaptcha();
        break;
      case 'login':
        result = apiLogin(payload);
        break;
      case 'checkSession':
        result = apiCheckSession(token);
        break;
      case 'logout':
        result = apiLogout(token);
        break;
      case 'getDashboard':
        result = apiGetDashboard(token);
        break;
      case 'getModuleData':
        result = apiGetModuleData(token, payload.sheetName, payload.filterOpts || null);
        break;
      case 'saveRecord':
        result = apiSaveRecord(token, payload.sheetName, payload.data || {});
        break;
      case 'deleteRecord':
        result = apiDeleteRecord(token, payload.sheetName, payload.id);
        break;
      case 'updateStatus':
        result = apiUpdateStatus(token, payload.sheetName, payload.id, payload.newStatus, payload.catatan);
        break;
      case 'doctorVerifyMcu':
        result = apiDoctorVerifyMcu(token, payload.id, payload.data || {});
        break;
      case 'submitMcuFollowUp':
        result = apiSubmitMcuFollowUp(token, payload.id, payload.data || {});
        break;
      case 'getFitMcuCertificates':
        result = apiGetFitMcuCertificates(token);
        break;
      case 'getEligibleForMinePermit':
        result = apiGetEligibleForMinePermit(token);
        break;
      case 'getApprovedMinePermits':
        result = apiGetApprovedMinePermits(token);
        break;
      case 'uploadPhoto':
        result = apiUploadPhoto(token, payload.fileName, payload.mimeType, payload.base64Data);
        break;
      case 'toggleUserStatus':
        result = apiToggleUserStatus(token, payload.id, payload.status);
        break;
      case 'syncPermitFromMcu':
        result = apiSyncPermitFromMcu(token);
        break;
      case 'uploadAttachment':
        result = apiUploadAttachment(token, payload.fileName, payload.mimeType, payload.base64Data);
        break;
      case 'saveAppSettings':
        result = apiSaveAppSettings(token, payload);
        break;
      case 'uploadLogo':
        result = apiUploadLogo(token, payload.fileName, payload.mimeType, payload.base64Data);
        break;
      case 'getActivityLogs':
        result = apiGetActivityLogs(token);
        break;
      case 'getSystemInfo':
        result = apiGetSystemInfo(token);
        break;
      case 'runSetupDatabase':
        result = apiRunSetupDatabase(token, !!payload.forceReseed);
        break;
      case 'archiveAuditLogs':
        result = apiArchiveAuditLogs(token, payload);
        break;
      case 'archiveClosedRecords':
        result = apiArchiveClosedRecords(token, payload);
        break;
      case 'updateProfile':
        result = apiUpdateProfile(token, payload);
        break;
      case 'changePassword':
        result = apiChangePassword(token, payload);
        break;
      default:
        return jsonResponse_({
          ok: false,
          code: 'UNKNOWN_ACTION',
          error: 'Action API tidak dikenali: ' + action
        });
    }

    return jsonResponse_({ ok: true, data: result });
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    const code = msg.indexOf('AUTH_EXPIRED') !== -1
      ? 'AUTH_EXPIRED'
      : (msg.indexOf('AKSES DITOLAK') !== -1 ? 'FORBIDDEN' : 'SERVER_ERROR');
    return jsonResponse_({ ok: false, code: code, error: msg });
  }
}

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('OHSE Backend API')
      .addItem('Inisialisasi / Cek Database', 'setupDatabase')
      .addToUi();
  } catch (e) {}
}

/**
 * Konfigurasi publik untuk Landing Page & Login Screen (super cepat dengan CacheService 2 menit)
 */
function apiGetPublicConfig() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get('DBEST_PUBLIC_CFG');
  if (cached) {
    try { return JSON.parse(cached); } catch (e) {}
  }

  const ss = ensureSchema(getSpreadsheet(), false);
  const usersSh = ss.getSheetByName('Users');
  if (!usersSh || usersSh.getLastRow() <= 1) {
    setupDatabase(false);
  }
  const settings = getAppSettingsMap();
  const countRows = function (name) {
    const sh = ss.getSheetByName(name);
    return sh ? Math.max(0, sh.getLastRow() - 1) : 0;
  };
  const result = {
    success: true,
    settings: settings,
    publicStats: {
      perusahaan: countRows('Perusahaan'),
      manpower: countRows('Manpower'),
      permit: countRows('MinePermit'),
      mcu: countRows('MCU'),
      spip: countRows('SPIP')
    }
  };
  cache.put('DBEST_PUBLIC_CFG', JSON.stringify(result), 120);
  return result;
}

/**
 * Verifikasi Publik Kartu Mine Permit / SIMPER / Authority / Sertifikat MCU via QR Code (TANPA LOGIN)
 * Hanya mengembalikan informasi yang aman untuk verifikasi pos keamanan / inspektur lapangan.
 */
function apiVerifyCard(payload) {
  ensureSchema(getSpreadsheet(), false);
  const rawType = String((payload && payload.type) || '').trim().toLowerCase();
  const code = String((payload && payload.code) || '').trim();
  const settings = getAppSettingsMap();

  if (!code) {
    return {
      success: true,
      found: false,
      valid: false,
      statusCode: 'NOT_FOUND',
      statusLabel: 'KODE KARTU KOSONG',
      message: 'Silakan scan ulang QR Code atau masukkan nomor kartu yang valid.',
      settings: settings
    };
  }

  const codeUpper = code.toUpperCase();
  const tryOrder = [];
  if (rawType === 'permit' || rawType === 'minepermit') tryOrder.push('MinePermit');
  else if (rawType === 'simper') tryOrder.push('Simper');
  else if (rawType === 'authority') tryOrder.push('Authority');
  else if (rawType === 'mcu') tryOrder.push('MCU');
  ['MinePermit', 'Simper', 'Authority', 'MCU'].forEach(function (s) {
    if (tryOrder.indexOf(s) === -1) tryOrder.push(s);
  });

  let matchedSheet = '';
  let rec = null;

  for (let i = 0; i < tryOrder.length; i++) {
    const shName = tryOrder[i];
    const rows = dbReadAll(shName);
    const found = rows.find(function (r) {
      if (shName === 'MCU') {
        return String(r.no_sertifikat || '').trim().toUpperCase() === codeUpper
          || String(r.no_registrasi || '').trim().toUpperCase() === codeUpper
          || String(r.id || '').trim().toUpperCase() === codeUpper;
      }
      return String(r.no_registrasi || '').trim().toUpperCase() === codeUpper
        || String(r.id || '').trim().toUpperCase() === codeUpper;
    });
    if (found) {
      matchedSheet = shName;
      rec = found;
      break;
    }
  }

  if (!rec) {
    return {
      success: true,
      found: false,
      valid: false,
      statusCode: 'NOT_FOUND',
      statusLabel: 'KARTU TIDAK DITEMUKAN',
      message: 'Nomor kartu "' + code + '" tidak terdaftar di database resmi ' + (settings.app_name || 'OHSE Portal') + '.',
      settings: settings
    };
  }

  const expField = matchedSheet === 'MCU' ? 'tanggal_expired' : 'expired_date';
  const expInfo = computeExpiryInfo_(rec[expField]);
  const stLower = String(rec.status || '').toLowerCase();
  const isApproved = matchedSheet === 'MCU'
    ? (stLower.indexOf('sertifikat terbit') !== -1 || String(rec.status_medis || '').toLowerCase() === 'fit')
    : (stLower === 'approve');
  const isRejected = stLower === 'reject' || stLower === 'ditolak' || stLower === 'tidak aktif';
  const isExpired = expInfo.zone === 'expired';

  let valid = false;
  let statusCode = 'PENDING';
  let statusLabel = 'BELUM DISETUJUI';
  if (isRejected) {
    statusCode = 'REJECTED';
    statusLabel = 'TIDAK AKTIF / DITOLAK';
  } else if (!isApproved) {
    statusCode = 'PENDING';
    statusLabel = 'MENUNGGU APPROVAL';
  } else if (isExpired) {
    statusCode = 'EXPIRED';
    statusLabel = 'KEDALUWARSA (EXPIRED)';
  } else {
    valid = true;
    statusCode = 'VALID';
    statusLabel = 'VALID & AKTIF';
  }

  const typeLabelMap = {
    MinePermit: 'MINE PERMIT CARD',
    Simper: 'KARTU SIMPER OPERATOR',
    Authority: 'AUTHORITY CARD',
    MCU: 'SERTIFIKAT KELAYAKAN MEDIS (MCU)'
  };

  return {
    success: true,
    found: true,
    valid: valid,
    statusCode: statusCode,
    statusLabel: statusLabel,
    cardType: typeLabelMap[matchedSheet] || matchedSheet,
    sheetType: matchedSheet,
    verifiedAt: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss'),
    card: {
      no_registrasi: matchedSheet === 'MCU' ? (rec.no_sertifikat || rec.no_registrasi) : rec.no_registrasi,
      nama: rec.nama || rec.nama_karyawan || rec.title || '-',
      noid: rec.noid || '-',
      perusahaan: rec.perusahaan || '-',
      jabatan: rec.jabatan || '-',
      departemen: rec.departemen || '-',
      foto_url: rec.foto_url || '',
      gol_darah: rec.gol_darah || '-',
      type_card: rec.type_card || '',
      jenis_sim: rec.jenis_sim || '',
      simpol: rec.simpol || '',
      unit_authority: rec.unit_authority || rec.sertifikasi || '',
      no_sertifikat_mcu: rec.no_sertifikat_mcu || rec.no_sertifikat || '',
      no_induksi: rec.no_induksi || '',
      no_mine_permit: rec.no_mine_permit || '',
      hasil_mcu: rec.hasil || '',
      expired_date: rec[expField] || '-',
      expired_zone: expInfo.zone,
      expired_label: expInfo.label,
      status: rec.status || '-',
      approved_by: rec.approved_by || rec.dokter_pemeriksa || '-',
      approved_at: rec.approved_at || rec.verified_at || '-'
    },
    settings: settings
  };
}

/**
 * Simpan Pengaturan Branding (Nama Aplikasi, Logo, Slogan, Kontak, FAQ) — KHUSUS ADMIN
 */
function apiSaveAppSettings(token, payload) {
  const actor = requireRoles_(token, ['Admin']);
  const allowedKeys = [
    'app_name', 'company_name', 'app_tagline', 'app_subtitle',
    'hero_badge', 'logo_url', 'primary_color', 'footer_text',
    'contact_email', 'contact_phone', 'contact_address', 'faq_json'
  ];
  const cleanUpdates = {};
  allowedKeys.forEach(function (k) {
    if (payload && payload.hasOwnProperty(k)) {
      cleanUpdates[k] = payload[k];
    }
  });
  const saved = saveAppSettingsMap(cleanUpdates, actor.email);
  writeAuditLog(
    actor.email,
    actor.role,
    'Pengaturan Aplikasi',
    'UPDATE_BRANDING',
    'Memperbarui nama/logo/pengaturan aplikasi: ' + (saved.app_name || '')
  );
  return { success: true, settings: saved };
}

/**
 * Upload Logo Aplikasi ke Google Drive — KHUSUS ADMIN
 */
function apiUploadLogo(token, fileName, mimeType, base64Data) {
  const actor = requireRoles_(token, ['Admin']);
  if (!base64Data) throw new Error('File logo kosong.');
  const folder = getAttachmentFolder();
  const decoded = Utilities.base64Decode(base64Data);
  const safeName = 'LOGO_' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd_HHmmss_') + (fileName || 'logo.png');
  const blob = Utilities.newBlob(decoded, mimeType || 'image/png', safeName);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const imgUrl = 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w600';
  writeAuditLog(actor.email, actor.role, 'Pengaturan Aplikasi', 'UPLOAD_LOGO', 'Mengunggah logo baru: ' + safeName);
  return { success: true, fileId: file.getId(), fileName: safeName, url: imgUrl };
}

function computeExpiryInfo_(dateStr) {
  if (!dateStr || String(dateStr).trim() === '') {
    return { zone: 'kosong', daysLeft: null, label: 'Belum diisi' };
  }
  const parts = String(dateStr).substring(0, 10).split('-');
  if (parts.length !== 3) return { zone: 'kosong', daysLeft: null, label: 'Format tidak valid' };
  const exp = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (isNaN(exp.getTime())) return { zone: 'kosong', daysLeft: null, label: 'Belum diisi' };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return { zone: 'expired', daysLeft: diffDays, label: 'Lewat ' + Math.abs(diffDays) + ' hari' };
  if (diffDays <= 30) return { zone: 'kritis', daysLeft: diffDays, label: diffDays + ' hari lagi' };
  if (diffDays <= 60) return { zone: 'waspada', daysLeft: diffDays, label: diffDays + ' hari lagi' };
  return { zone: 'aman', daysLeft: diffDays, label: diffDays + ' hari lagi' };
}

function apiGetDashboard(token) {
  const user = requireSession_(token);
  ensureSchema(getSpreadsheet());

  const scopeFilter = function (rows) {
    if (user.role === 'Kontraktor' && user.perusahaan) {
      return rows.filter(function (r) {
        return String(r.perusahaan || '').toLowerCase() === String(user.perusahaan).toLowerCase();
      });
    }
    return rows;
  };

  const mcu = scopeFilter(dbReadAll('MCU'));
  const manpower = scopeFilter(dbReadAll('Manpower'));
  const induksi = scopeFilter(dbReadAll('Induksi'));
  const permit = scopeFilter(dbReadAll('MinePermit'));
  const simper = scopeFilter(dbReadAll('Simper'));
  const authority = scopeFilter(dbReadAll('Authority'));
  const hazard = scopeFilter(dbReadAll('Hazard'));
  const inspeksi = scopeFilter(dbReadAll('Inspeksi'));
  const spip = scopeFilter(dbReadAll('SPIP'));
  const uji = scopeFilter(dbReadAll('UjiKelayakan'));
  const ctms = dbReadAll('CTMS');
  const legal = dbReadAll('LegalPermit');
  const kepatuhan = dbReadAll('Kepatuhan');
  const safeBehaviour = scopeFilter(dbReadAll('SafeBehaviour'));
  const ptw = scopeFilter(dbReadAll('PTW'));
  const campaign = dbReadAll('Campaign');
  const aktivitas = dbReadAll('Aktivitas');
  const perusahaan = dbReadAll('Perusahaan');
  const audit = scopeFilter(dbReadAll('Audit'));
  const kuis = dbReadAll('KuisLive');

  const pendingDoctorMcu = mcu.filter(function (r) {
    const st = String(r.status || '').toLowerCase();
    const sm = String(r.status_medis || '').toLowerCase();
    return st === 'menunggu verifikasi dokter' || st === 'menunggu verifikasi follow up' || st === 'menunggu dokter' || st === 'open' || sm === 'menunggu dokter' || sm === 'verifikasi follow up';
  }).length;

  const pendingFollowUpMcu = mcu.filter(function (r) {
    return String(r.status || '').toLowerCase() === 'perlu follow up';
  }).length;

  const pendingOwnerMcu = mcu.filter(function (r) {
    const st = String(r.status || '').toLowerCase();
    return st === 'menunggu approval owner' || st === 'open';
  }).length;

  const pendingInduksi = induksi.filter(function (r) {
    return String(r.status).toLowerCase() === 'open';
  }).length;

  const calcZones = function (items, dateField, modulName, nameField) {
    const counts = { total: items.length, expired: 0, kritis: 0, waspada: 0, aman: 0, kosong: 0 };
    const urgent = [];
    items.forEach(function (it) {
      const info = computeExpiryInfo_(it[dateField]);
      counts[info.zone]++;
      if (info.zone === 'expired' || info.zone === 'kritis') {
        urgent.push({
          id: it.id, modul: modulName,
          nama: it[nameField] || it.no_registrasi || it.no_lambung || '-',
          perusahaan: it.perusahaan || '-', berakhir: it[dateField] || '-',
          daysLeft: info.daysLeft, sisa: info.label, zone: info.zone
        });
      }
    });
    return { counts: counts, urgent: urgent };
  };

  const activeManpower = manpower.filter(function (m) { return String(m.aktif).toLowerCase() !== 'tidak aktif'; });
  const activeSpip = spip.filter(function (s) { return String(s.aktif).toLowerCase() !== 'tidak aktif'; });

  const zMcu = calcZones(activeManpower, 'expired_mcu', 'MCU', 'nama');
  const zPermit = calcZones(permit, 'expired_date', 'Mine Permit', 'nama');
  const zSimper = calcZones(simper, 'expired_date', 'SIMPER', 'nama');
  const zSpip = calcZones(activeSpip, 'expired_date', 'SPIP', 'no_lambung');

  const perluTindakLanjut = []
    .concat(zMcu.urgent, zPermit.urgent, zSimper.urgent, zSpip.urgent)
    .sort(function (a, b) { return (a.daysLeft || 0) - (b.daysLeft || 0); });

  const authBuckets = { aman: 0, perhatian: 0, segera: 0, kritis: 0 };
  const authExpiring = [];
  authority.forEach(function (a) {
    const info = computeExpiryInfo_(a.expired_date);
    const d = info.daysLeft;
    if (d === null || d <= 30) authBuckets.kritis++;
    else if (d <= 90) authBuckets.segera++;
    else if (d <= 180) authBuckets.perhatian++;
    else authBuckets.aman++;
    if (d !== null && d <= 90) {
      authExpiring.push({
        id: a.id, nama: a.nama, klasifikasi: a.klasifikasi,
        sertifikasi: a.sertifikasi, expired: a.expired_date, sisa: info.label, daysLeft: d
      });
    }
  });

  const induksiBulanan = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  induksi.forEach(function (r) {
    if (r.tanggal && r.tanggal.length >= 7) {
      const m = parseInt(r.tanggal.substring(5, 7), 10) - 1;
      if (m >= 0 && m < 12) induksiBulanan[m] += Number(r.jumlah_peserta || 1);
    }
  });

  const spipByCorp = {};
  spip.forEach(function (s) { const c = s.perusahaan || 'Lainnya'; spipByCorp[c] = (spipByCorp[c] || 0) + 1; });

  const ctmsByCat = { SOP: 0, Kebijakan: 0, Manual: 0, WI: 0, Forms: 0, 'Distribusi Doc': 0, Legal: legal.length };
  ctms.forEach(function (c) { if (ctmsByCat.hasOwnProperty(c.kategori)) ctmsByCat[c.kategori]++; });

  const commStatus = { Approve: 0, Proses: 0, Reject: 0 };
  spip.forEach(function (s) {
    const st = String(s.status || '').toLowerCase();
    if (st === 'approve') commStatus.Approve++;
    else if (st === 'reject') commStatus.Reject++;
    else commStatus.Proses++;
  });

  const countStatus = function (arr) {
    const res = { total: arr.length, ditutup: 0, terbuka: 0, ditolak: 0, draft: 0 };
    arr.forEach(function (r) {
      const s = String(r.status || '').toLowerCase();
      if (s === 'ditutup' || s === 'closed' || s === 'selesai') res.ditutup++;
      else if (s === 'ditolak' || s === 'reject') res.ditolak++;
      else if (s === 'draft') res.draft++;
      else res.terbuka++;
    });
    res.persen = res.total ? Math.round((res.ditutup / res.total) * 100) : 0;
    return res;
  };

  const hazardStats = countStatus(hazard);
  const inspeksiStats = countStatus(inspeksi);

  const hazardKat = { Unsafe_Action: 0, Unsafe_Condition: 0 };
  const hazardRisiko = { 'Level Tinggi': 0, 'Level Sedang': 0, 'Level Rendah': 0 };
  const lokasiCount = {};
  hazard.forEach(function (h) {
    if (hazardKat.hasOwnProperty(h.kategori_bahaya)) hazardKat[h.kategori_bahaya]++;
    if (hazardRisiko.hasOwnProperty(h.level_resiko)) hazardRisiko[h.level_resiko]++;
    const lok = h.lokasi || 'Lainnya';
    if (!lokasiCount[lok]) lokasiCount[lok] = { total: 0, open: 0 };
    lokasiCount[lok].total++;
    if (String(h.status).toLowerCase() !== 'ditutup') lokasiCount[lok].open++;
  });

  const jenisInspeksiCount = {};
  inspeksi.forEach(function (i) { const j = i.jenis_inspeksi || 'Lainnya'; jenisInspeksiCount[j] = (jenisInspeksiCount[j] || 0) + 1; });

  const corpMap = {};
  manpower.forEach(function (m) {
    const c = m.perusahaan || 'Lainnya';
    if (!corpMap[c]) corpMap[c] = { perusahaan: c, total: 0, aktif: 0, nonaktif: 0, expired: 0, kritis: 0, waspada: 0, aman: 0, kosong: 0 };
    corpMap[c].total++;
    if (String(m.aktif).toLowerCase() === 'tidak aktif') corpMap[c].nonaktif++;
    else corpMap[c].aktif++;
    const info = computeExpiryInfo_(m.expired_mcu);
    corpMap[c][info.zone]++;
  });

  const mcuMedicalSummary = {
    menungguDokter: pendingDoctorMcu,
    perluFollowUp: pendingFollowUpMcu,
    fitToWork: mcu.filter(function (m) { return String(m.hasil).toLowerCase() === 'fit to work'; }).length,
    fitWithNote: mcu.filter(function (m) { return String(m.hasil).toLowerCase() === 'fit with note'; }).length,
    unfit: mcu.filter(function (m) { return String(m.status).toLowerCase() === 'perlu follow up' || String(m.hasil).toLowerCase().indexOf('unfit') !== -1 || String(m.hasil).toLowerCase() === 'follow up'; }).length,
    verifiedCount: mcu.filter(function (m) { return String(m.status_medis).toLowerCase() === 'fit' || String(m.status).toLowerCase().indexOf('sertifikat terbit') !== -1; }).length
  };

  return {
    user: user,
    settings: getAppSettingsMap(),
    tanggalHariIni: formatIndonesianDate_(new Date()),
    approvals: {
      total: user.role === 'Dokter' ? pendingDoctorMcu : (pendingOwnerMcu + pendingInduksi),
      mcu: pendingOwnerMcu, mcuDokter: pendingDoctorMcu, induksi: pendingInduksi
    },
    mcuMedicalSummary: mcuMedicalSummary,
    monitoring: {
      mcu: zMcu.counts, permit: zPermit.counts, simper: zSimper.counts, spip: zSpip.counts,
      manpowerTotal: manpower.length, manpowerAktif: activeManpower.length,
      manpowerNonAktif: manpower.length - activeManpower.length, spipAktif: activeSpip.length
    },
    perluTindakLanjut: perluTindakLanjut,
    kpis: {
      mcu: mcu.length, induksi: induksi.length, permit: permit.length, simper: simper.length,
      authority: authority.length, uji: uji.length, spip: spip.length, ctms: ctms.length + legal.length,
      content: campaign.filter(function (c) { return c.tipe === 'Content'; }).length,
      article: campaign.filter(function (c) { return c.tipe === 'Article'; }).length,
      fieldBreak: aktivitas.filter(function (a) { return a.tipe === 'Field Break'; }).length,
      cutiPending: aktivitas.filter(function (a) { return a.tipe === 'Cuti Tahunan' && String(a.status).toLowerCase().indexOf('menunggu') !== -1; }).length,
      ptw: ptw.length
    },
    charts: {
      induksiBulanan: induksiBulanan, karyawanAktif: activeManpower.length,
      karyawanNonAktif: manpower.length - activeManpower.length, authBuckets: authBuckets,
      spipByCorp: spipByCorp, ctmsByCat: ctmsByCat,
      manpowerByCorp: Object.keys(corpMap).map(function (k) { return corpMap[k]; })
    },
    authExpiring: authExpiring,
    commStatus: commStatus,
    latestSimper: simper.slice(-5).reverse(),
    hazardStats: hazardStats,
    inspeksiStats: inspeksiStats,
    analisa: {
      kategoriBahaya: hazardKat, tingkatRisiko: hazardRisiko, jenisInspeksi: jenisInspeksiCount,
      topLokasi: Object.keys(lokasiCount).map(function (k) {
        return { lokasi: k, total: lokasiCount[k].total, open: lokasiCount[k].open };
      }).sort(function (a, b) { return b.total - a.total; }).slice(0, 5)
    },
    countsMap: {
      mcu: mcu.length, manpower: manpower.length, induksi: induksi.length, permit: permit.length,
      simper: simper.length, authority: authority.length, hazard: hazard.length, inspeksi: inspeksi.length,
      spip: spip.length, uji: uji.length, safeBehaviour: safeBehaviour.length, ptw: ptw.length,
      ctms: ctms.length, legal: legal.length, kepatuhan: kepatuhan.length, audit: audit.length,
      kuis: kuis.length, perusahaan: perusahaan.length, campaign: campaign.length
    },
    companies: perusahaan.map(function (p) { return p.nama; })
  };
}

function apiGetModuleData(token, sheetName, filterOpts) {
  const actor = requireSession_(token);
  if (!DB_SCHEMAS[sheetName]) throw new Error('Modul/tabel tidak dikenali: ' + sheetName);
  if (ADMIN_ONLY_SHEETS.indexOf(sheetName) !== -1 && actor.role !== 'Admin') {
    throw new Error('AKSES DITOLAK: Modul ' + sheetName + ' hanya untuk role Admin.');
  }
  if (actor.role === 'Dokter' && DOCTOR_ALLOWED_SHEETS.indexOf(sheetName) === -1) {
    throw new Error('AKSES DITOLAK: Role Dokter hanya berwenang mengakses modul MCU dan Data Karyawan.');
  }
  if (actor.role === 'Kontraktor' && CONTRACTOR_ALLOWED_SHEETS.indexOf(sheetName) === -1) {
    throw new Error('AKSES DITOLAK: Role Kontraktor terbatas pada pengelolaan pengajuan.');
  }

  let rows = dbReadAll(sheetName);
  if (actor.role === 'Kontraktor' && actor.perusahaan && DB_SCHEMAS[sheetName].indexOf('perusahaan') !== -1) {
    rows = rows.filter(function (r) {
      return String(r.perusahaan || '').toLowerCase() === String(actor.perusahaan).toLowerCase();
    });
  }

  if (sheetName === 'Users') {
    rows = rows.map(function (u) {
      const clean = Object.assign({}, u);
      delete clean.password_hash;
      delete clean.salt;
      clean.role = normalizeRole_(clean.role);
      return clean;
    });
  }

  const expCol = DB_SCHEMAS[sheetName].indexOf('expired_date') !== -1
    ? 'expired_date'
    : (DB_SCHEMAS[sheetName].indexOf('expired_mcu') !== -1
      ? 'expired_mcu'
      : (DB_SCHEMAS[sheetName].indexOf('tgl_exp') !== -1 ? 'tgl_exp' : (DB_SCHEMAS[sheetName].indexOf('tanggal_expired') !== -1 ? 'tanggal_expired' : null)));

  if (expCol) {
    rows = rows.map(function (r) {
      const info = computeExpiryInfo_(r[expCol]);
      r._zone = info.zone;
      r._daysLeft = info.daysLeft;
      r._sisaLabel = info.label;
      return r;
    });
  }

  if (filterOpts && typeof filterOpts === 'object') {
    Object.keys(filterOpts).forEach(function (k) {
      if (filterOpts[k] !== undefined && filterOpts[k] !== '' && filterOpts[k] !== 'ALL') {
        rows = rows.filter(function (r) {
          return String(r[k] || '').toLowerCase() === String(filterOpts[k]).toLowerCase();
        });
      }
    });
  }

  return {
    success: true,
    sheetName: sheetName,
    rows: rows.reverse(),
    companies: actor.role === 'Kontraktor' ? [actor.perusahaan] : dbReadAll('Perusahaan').map(function (p) { return p.nama; })
  };
}

/**
 * Generator nomor registrasi / sertifikat / surat rujukan otomatis (anti duplikat via LockService)
 * Format: PREFIX/YYYY/MM/0001
 */
function generateAutoNumber_(prefix, sheetName, colName) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ym = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy/MM');
    const fullPrefix = prefix + '/' + ym + '/';
    const rows = dbReadAll(sheetName);
    let maxSeq = 0;
    rows.forEach(function (r) {
      const val = String(r[colName] || '');
      if (val.indexOf(fullPrefix) === 0) {
        const num = parseInt(val.substring(fullPrefix.length), 10);
        if (!isNaN(num) && num > maxSeq) maxSeq = num;
      }
      // Cek juga di riwayat_json agar nomor surat rujukan sebelumnya tidak pernah terpakai ulang
      if (r.riwayat_json && r.riwayat_json.indexOf(fullPrefix) !== -1) {
        try {
          const hist = JSON.parse(r.riwayat_json);
          hist.forEach(function (h) {
            const hv = String(h.nomor || '');
            if (hv.indexOf(fullPrefix) === 0) {
              const hn = parseInt(hv.substring(fullPrefix.length), 10);
              if (!isNaN(hn) && hn > maxSeq) maxSeq = hn;
            }
          });
        } catch (e) {}
      }
    });
    const nextStr = String(maxSeq + 1).padStart(4, '0');
    return fullPrefix + nextStr;
  } finally {
    lock.releaseLock();
  }
}

function appendMcuHistory_(existingJson, entry) {
  let arr = [];
  if (existingJson) {
    try { arr = JSON.parse(existingJson); if (!Array.isArray(arr)) arr = []; } catch (e) { arr = []; }
  }
  arr.push(entry);
  return JSON.stringify(arr);
}

/**
 * Ambil daftar Sertifikat MCU berstatus FIT untuk syarat pengajuan Mine Permit
 */
function apiGetFitMcuCertificates(token) {
  const actor = requireSession_(token);
  let mcus = dbReadAll('MCU');
  if (actor.role === 'Kontraktor' && actor.perusahaan) {
    mcus = mcus.filter(function (m) {
      return String(m.perusahaan || '').toLowerCase() === String(actor.perusahaan).toLowerCase();
    });
  }
  const certs = mcus.filter(function (m) {
    const st = String(m.status || '').toLowerCase();
    const sm = String(m.status_medis || '').toLowerCase();
    return Boolean(m.no_sertifikat) && (st.indexOf('sertifikat terbit') !== -1 || sm === 'fit');
  }).map(function (m) {
    const expInfo = computeExpiryInfo_(m.tanggal_expired);
    return {
      mcu_id: m.id,
      no_sertifikat: m.no_sertifikat,
      no_registrasi: m.no_registrasi,
      nama_karyawan: m.nama_karyawan || m.title,
      nik: m.nik || '',
      noid: m.noid || '',
      jabatan: m.jabatan || '',
      departemen: m.departemen || '',
      perusahaan: m.perusahaan || '',
      hasil: m.hasil || 'Fit to Work',
      tanggal_mcu: m.tanggal_mcu || '',
      tanggal_expired: m.tanggal_expired || '',
      expired_zone: expInfo.zone,
      expired_label: expInfo.label,
      dokter_pemeriksa: m.dokter_pemeriksa || ''
    };
  });
  return { success: true, certificates: certs };
}

/**
 * Ambil daftar pekerja yang sudah COMPLETE syarat Mine Permit:
 * (1) Sertifikat MCU berstatus FIT (belum expired) DAN (2) Induksi berstatus Approve
 */
function apiGetEligibleForMinePermit(token) {
  const actor = requireSession_(token);
  let induksis = dbReadAll('Induksi');
  const mcus = dbReadAll('MCU');
  if (actor.role === 'Kontraktor' && actor.perusahaan) {
    induksis = induksis.filter(function (i) {
      return String(i.perusahaan || '').toLowerCase() === String(actor.perusahaan).toLowerCase();
    });
  }
  const mcuByCert = {};
  mcus.forEach(function (m) {
    if (m.no_sertifikat) mcuByCert[String(m.no_sertifikat).trim().toUpperCase()] = m;
  });

  const eligible = [];
  induksis.forEach(function (ind) {
    if (String(ind.status || '').toLowerCase() !== 'approve') return;
    const certKey = String(ind.no_sertifikat_mcu || '').trim().toUpperCase();
    if (!certKey || !mcuByCert[certKey]) return;
    const m = mcuByCert[certKey];
    const st = String(m.status || '').toLowerCase();
    const sm = String(m.status_medis || '').toLowerCase();
    if (st.indexOf('sertifikat terbit') === -1 && sm !== 'fit') return;
    const expInfo = computeExpiryInfo_(m.tanggal_expired);
    if (expInfo.zone === 'expired') return;

    eligible.push({
      induksi_id: ind.id,
      no_induksi: ind.no_registrasi,
      sertifikat_induksi_url: ind.sertifikat_induksi_url || ind.file_url || '',
      mcu_id: m.id,
      no_sertifikat_mcu: m.no_sertifikat,
      nama: ind.nama_karyawan || m.nama_karyawan || m.title,
      nik: ind.nik || m.nik || '',
      noid: ind.noid || m.noid || '',
      jabatan: ind.jabatan || m.jabatan || '',
      departemen: ind.departemen || m.departemen || '',
      perusahaan: ind.perusahaan || m.perusahaan || '',
      tanggal_expired: m.tanggal_expired || '',
      hasil_mcu: m.hasil || 'Fit to Work'
    });
  });

  return { success: true, eligible: eligible };
}

/**
 * Ambil daftar Mine Permit yang sudah berstatus Approve untuk syarat pengajuan SIMPER
 */
function apiGetApprovedMinePermits(token) {
  const actor = requireSession_(token);
  let permits = dbReadAll('MinePermit');
  if (actor.role === 'Kontraktor' && actor.perusahaan) {
    permits = permits.filter(function (p) {
      return String(p.perusahaan || '').toLowerCase() === String(actor.perusahaan).toLowerCase();
    });
  }
  const approved = permits.filter(function (p) {
    return String(p.status || '').toLowerCase() === 'approve';
  }).map(function (p) {
    const expInfo = computeExpiryInfo_(p.expired_date);
    return {
      mine_permit_id: p.id,
      no_mine_permit: p.no_registrasi,
      nama: p.nama,
      nik: p.nik || '',
      noid: p.noid || '',
      jabatan: p.jabatan || '',
      departemen: p.departemen || '',
      perusahaan: p.perusahaan || '',
      expired_date: p.expired_date || '',
      expired_zone: expInfo.zone,
      foto_url: p.foto_url || ''
    };
  });
  return { success: true, permits: approved };
}

/**
 * Upload pas foto karyawan untuk Kartu Mine Permit / SIMPER ke Google Drive (returns thumbnail URL)
 */
function apiUploadPhoto(token, fileName, mimeType, base64Data) {
  const actor = requireSession_(token);
  if (!base64Data) throw new Error('File foto kosong.');
  const folder = getAttachmentFolder();
  const decoded = Utilities.base64Decode(base64Data);
  const safeName = 'PHOTO_' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd_HHmmss_') + (fileName || 'foto.jpg');
  const blob = Utilities.newBlob(decoded, mimeType || 'image/jpeg', safeName);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const imgUrl = 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w400';
  writeAuditLog(actor.email, actor.role, 'Drive', 'UPLOAD_PHOTO', 'Unggah pas foto ' + safeName);
  return { success: true, fileId: file.getId(), fileName: safeName, url: imgUrl };
}

/**
 * Aktifkan / Nonaktifkan akun pengguna — KHUSUS ROLE ADMIN
 */
function apiToggleUserStatus(token, id, newStatus) {
  const actor = requireRoles_(token, ['Admin']);
  if (!id) throw new Error('ID akun wajib diisi.');
  if (String(id) === String(actor.id)) {
    throw new Error('Anda tidak dapat menonaktifkan akun Admin Anda sendiri yang sedang login.');
  }
  const st = String(newStatus || 'Tidak aktif');
  const updated = dbUpdate('Users', id, { status: st });
  writeAuditLog(actor.email, actor.role, 'Master Account', 'TOGGLE_STATUS', 'Ubah status akun ' + (updated.email || id) + ' -> ' + st);
  delete updated.password_hash;
  delete updated.salt;
  return { success: true, record: updated };
}

function apiSaveRecord(token, sheetName, payload) {
  const actor = requireSession_(token);
  if (!DB_SCHEMAS[sheetName]) throw new Error('Modul tidak dikenali: ' + sheetName);
  if (ADMIN_ONLY_SHEETS.indexOf(sheetName) !== -1 && actor.role !== 'Admin') throw new Error('AKSES DITOLAK.');
  if (actor.role === 'Dokter') throw new Error('AKSES DITOLAK: Role Dokter menggunakan Verifikasi Medis MCU.');
  if (actor.role === 'Kontraktor' && CONTRACTOR_ALLOWED_SHEETS.indexOf(sheetName) === -1) throw new Error('AKSES DITOLAK.');
  if (sheetName === 'Users' && !payload.id) return apiCreateUser(token, payload);

  const nowStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  const data = Object.assign({}, payload);
  if (DB_SCHEMAS[sheetName].indexOf('creator') !== -1 && !data.creator) data.creator = actor.nama;

  // ATURAN KHUSUS MODUL MCU (Poin 1: Kontraktor & Admin [serta Owner] mengajukan MCU -> selalu masuk verifikasi Dokter)
  if (sheetName === 'MCU') {
    if (actor.role === 'Kontraktor') {
      data.perusahaan = actor.perusahaan;
    }
    if (!data.id) {
      if (!data.no_registrasi || String(data.no_registrasi).trim() === '') {
        data.no_registrasi = generateAutoNumber_('MCU', 'MCU', 'no_registrasi');
      }
      data.status = 'Menunggu Verifikasi Dokter';
      data.status_medis = 'Menunggu Dokter';
      data.hasil = 'Menunggu Pemeriksaan';
      data.no_sertifikat = '';
      data.no_rujukan = '';
      data.followup_count = '0';
      data.riwayat_json = appendMcuHistory_('', {
        waktu: nowStr,
        aktor: actor.nama,
        role: actor.role,
        aksi: 'PENGAJUAN',
        nomor: data.no_registrasi,
        catatan: data.catatan || 'Pengajuan hasil MCU awal'
      });
    } else {
      const oldMcu = dbReadAll('MCU').find(function (r) { return r.id === data.id; });
      if (!oldMcu) throw new Error('Data MCU tidak ditemukan.');
      if (actor.role === 'Kontraktor' && String(oldMcu.perusahaan || '').toLowerCase() !== String(actor.perusahaan || '').toLowerCase()) {
        throw new Error('AKSES DITOLAK: Anda hanya dapat mengubah pengajuan MCU perusahaan Anda.');
      }
      if (String(oldMcu.status || '').toLowerCase().indexOf('sertifikat terbit') !== -1) {
        throw new Error('Pengajuan MCU yang sudah terbit Sertifikat FIT tidak dapat diubah.');
      }
      // Pertahankan field medis yang dikelola dokter
      data.no_sertifikat = oldMcu.no_sertifikat;
      data.no_rujukan = oldMcu.no_rujukan;
      data.status_medis = oldMcu.status_medis;
      data.status = oldMcu.status;
      data.riwayat_json = oldMcu.riwayat_json;
    }
  }

  // ATURAN KHUSUS INDUKSI (Poin 3 & 4: Wajib Sertifikat MCU FIT -> Upload Sertifikat Induksi -> Approval Owner/Admin)
  if (sheetName === 'Induksi') {
    if (actor.role === 'Kontraktor') data.perusahaan = actor.perusahaan;
    const certNo = String(data.no_sertifikat_mcu || '').trim();
    if (!certNo) {
      throw new Error('SYARAT WAJIB INDUKSI: Harap pilih Sertifikat MCU berstatus FIT dari Dokter Perusahaan terlebih dahulu.');
    }
    const mcuMatch = dbReadAll('MCU').find(function (m) {
      return String(m.no_sertifikat || '').trim().toUpperCase() === certNo.toUpperCase();
    });
    if (!mcuMatch || (String(mcuMatch.status_medis || '').toLowerCase() !== 'fit' && String(mcuMatch.status || '').toLowerCase().indexOf('sertifikat terbit') === -1)) {
      throw new Error('Sertifikat MCU "' + certNo + '" tidak valid atau belum berstatus FIT dari Dokter.');
    }
    if (actor.role === 'Kontraktor' && String(mcuMatch.perusahaan || '').toLowerCase() !== String(actor.perusahaan || '').toLowerCase()) {
      throw new Error('Sertifikat MCU "' + certNo + '" bukan milik perusahaan Anda.');
    }
    if (computeExpiryInfo_(mcuMatch.tanggal_expired).zone === 'expired') {
      throw new Error('Sertifikat MCU "' + certNo + '" sudah kedaluwarsa. Ajukan MCU ulang terlebih dahulu.');
    }
    if (!data.id && (!data.no_registrasi || String(data.no_registrasi).trim() === '')) {
      data.no_registrasi = generateAutoNumber_('IND', 'Induksi', 'no_registrasi');
    }
    data.mcu_id = mcuMatch.id;
    data.no_sertifikat_mcu = mcuMatch.no_sertifikat;
    if (!data.nama_karyawan) data.nama_karyawan = mcuMatch.nama_karyawan || mcuMatch.title;
    if (!data.nik) data.nik = mcuMatch.nik || '';
    if (!data.noid) data.noid = mcuMatch.noid || '';
    if (!data.jabatan) data.jabatan = mcuMatch.jabatan || '';
    if (!data.departemen) data.departemen = mcuMatch.departemen || '';
    if (!data.perusahaan) data.perusahaan = mcuMatch.perusahaan || '';
    if (data.sertifikat_induksi_url && !data.file_url) data.file_url = data.sertifikat_induksi_url;
    if (data.file_url && !data.sertifikat_induksi_url) data.sertifikat_induksi_url = data.file_url;
    if (!data.id && !data.status) data.status = 'Open';
  }

  // ATURAN KHUSUS MINE PERMIT (Poin 5: Wajib Sertifikat MCU FIT + Induksi COMPLETE/Approve + Foto Identitas)
  if (sheetName === 'MinePermit') {
    if (actor.role === 'Kontraktor') data.perusahaan = actor.perusahaan;
    const certNo = String(data.no_sertifikat_mcu || '').trim();
    const indNo = String(data.no_induksi || '').trim();
    if (!certNo || !indNo) {
      throw new Error('SYARAT WAJIB MINE PERMIT: Pekerja harus sudah memiliki Sertifikat MCU (FIT) DAN Induksi berstatus Approve (Complete).');
    }
    const mcuMatch = dbReadAll('MCU').find(function (m) {
      return String(m.no_sertifikat || '').trim().toUpperCase() === certNo.toUpperCase();
    });
    if (!mcuMatch || (String(mcuMatch.status_medis || '').toLowerCase() !== 'fit' && String(mcuMatch.status || '').toLowerCase().indexOf('sertifikat terbit') === -1)) {
      throw new Error('Sertifikat MCU "' + certNo + '" belum berstatus FIT dari Dokter Perusahaan.');
    }
    if (computeExpiryInfo_(mcuMatch.tanggal_expired).zone === 'expired') {
      throw new Error('Sertifikat MCU "' + certNo + '" sudah kedaluwarsa (' + mcuMatch.tanggal_expired + ').');
    }
    const indMatch = dbReadAll('Induksi').find(function (ind) {
      return String(ind.no_registrasi || '').trim().toUpperCase() === indNo.toUpperCase()
        && String(ind.status || '').toLowerCase() === 'approve';
    });
    if (!indMatch) {
      throw new Error('Pengajuan Induksi "' + indNo + '" belum berstatus Approve (Complete) dari Owner/Admin.');
    }
    if (actor.role === 'Kontraktor' && String(mcuMatch.perusahaan || '').toLowerCase() !== String(actor.perusahaan || '').toLowerCase()) {
      throw new Error('Sertifikat MCU "' + certNo + '" bukan milik perusahaan Anda.');
    }
    if (!data.id && (!data.no_registrasi || String(data.no_registrasi).trim() === '')) {
      data.no_registrasi = generateAutoNumber_('MP', 'MinePermit', 'no_registrasi');
    }
    data.mcu_id = mcuMatch.id;
    data.no_sertifikat_mcu = mcuMatch.no_sertifikat;
    data.induksi_id = indMatch.id;
    data.no_induksi = indMatch.no_registrasi;
    if (!data.expired_date && mcuMatch.tanggal_expired) data.expired_date = mcuMatch.tanggal_expired;
    if (!data.nama && mcuMatch.nama_karyawan) data.nama = mcuMatch.nama_karyawan;
    if (!data.nik && mcuMatch.nik) data.nik = mcuMatch.nik;
    if (!data.noid && mcuMatch.noid) data.noid = mcuMatch.noid;
    if (!data.id && !data.status) data.status = 'Open';
  }

  // ATURAN KHUSUS SIMPER (Poin 6: Wajib Mine Permit Approve + Upload Bukti Test Teori & Praktek)
  if (sheetName === 'Simper') {
    if (actor.role === 'Kontraktor') data.perusahaan = actor.perusahaan;
    const mpNo = String(data.no_mine_permit || '').trim();
    if (!mpNo) {
      throw new Error('SYARAT WAJIB SIMPER: Karyawan harus sudah memiliki Mine Permit berstatus Approve terlebih dahulu.');
    }
    const mpMatch = dbReadAll('MinePermit').find(function (p) {
      return String(p.no_registrasi || '').trim().toUpperCase() === mpNo.toUpperCase()
        && String(p.status || '').toLowerCase() === 'approve';
    });
    if (!mpMatch) {
      throw new Error('Mine Permit "' + mpNo + '" tidak ditemukan atau belum berstatus Approve.');
    }
    if (actor.role === 'Kontraktor' && String(mpMatch.perusahaan || '').toLowerCase() !== String(actor.perusahaan || '').toLowerCase()) {
      throw new Error('Mine Permit "' + mpNo + '" bukan milik perusahaan Anda.');
    }
    if (!String(data.bukti_teori_url || '').trim() || !String(data.bukti_praktek_url || '').trim()) {
      throw new Error('SYARAT WAJIB SIMPER: Bukti Test Teori DAN Bukti Test Praktek wajib diunggah sesuai unit yang diajukan.');
    }
    if (!data.id && (!data.no_registrasi || String(data.no_registrasi).trim() === '')) {
      data.no_registrasi = generateAutoNumber_('SIMPER', 'Simper', 'no_registrasi');
    }
    data.mine_permit_id = mpMatch.id;
    data.no_mine_permit = mpMatch.no_registrasi;
    if (!data.nama) data.nama = mpMatch.nama;
    if (!data.nik) data.nik = mpMatch.nik;
    if (!data.noid) data.noid = mpMatch.noid;
    if (!data.jabatan) data.jabatan = mpMatch.jabatan;
    if (!data.departemen) data.departemen = mpMatch.departemen;
    if (!data.perusahaan) data.perusahaan = mpMatch.perusahaan;
    if (!data.foto_url && mpMatch.foto_url) data.foto_url = mpMatch.foto_url;
    if (!data.expired_date && mpMatch.expired_date) data.expired_date = mpMatch.expired_date;
    if (!data.id && !data.status) data.status = 'Open';
  }

  if (actor.role === 'Kontraktor' && sheetName !== 'MCU') {
    if (DB_SCHEMAS[sheetName].indexOf('perusahaan') !== -1) data.perusahaan = actor.perusahaan;
    if (sheetName === 'PTW') data.status = 'Diajukan';
    else if (sheetName === 'SPIP') data.status = 'Proses';
    else if (sheetName === 'Hazard') data.status = 'Terbuka';
    else if (DB_SCHEMAS[sheetName].indexOf('status') !== -1) data.status = 'Open';
    if (DB_SCHEMAS[sheetName].indexOf('status_pengajuan') !== -1) data.status_pengajuan = 'Open';

    if (data.id) {
      const oldRec = dbReadAll(sheetName).find(function (r) { return r.id === data.id; });
      if (!oldRec || String(oldRec.perusahaan || '').toLowerCase() !== String(actor.perusahaan || '').toLowerCase()) {
        throw new Error('AKSES DITOLAK: Hanya dapat mengubah pengajuan perusahaan Anda sendiri.');
      }
      const oldSt = String(oldRec.status || '').toLowerCase();
      if (oldSt === 'approve' || oldSt === 'closed' || oldSt === 'disahkan ktt') {
        throw new Error('Pengajuan yang sudah disetujui tidak dapat diubah oleh Kontraktor.');
      }
    }
  }

  if (sheetName === 'SafeBehaviour') {
    const aman = Number(data.aman_count || 0);
    const risiko = Number(data.risiko_count || 0);
    const tot = aman + risiko;
    data.persen_aman = tot > 0 ? String(Math.round((aman / tot) * 100)) : '100';
    data.iko = data.persen_aman;
    if (!data.no_kartu) data.no_kartu = 'BBS/' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy/MM/') + String(Math.floor(100 + Math.random() * 900));
    if (!data.observer) data.observer = actor.nama;
  }

  if (sheetName === 'PTW' && !data.nomor_izin) {
    data.nomor_izin = 'PTW/' + (data.kode_jenis || 'HW') + '/' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy/') + String(Math.floor(100 + Math.random() * 900));
  }

  let saved;
  if (data.id) {
    saved = dbUpdate(sheetName, data.id, data);
    writeAuditLog(actor.email, actor.role, sheetName, 'UPDATE', 'Memperbarui data ID ' + data.id);
  } else {
    saved = dbInsert(sheetName, data);
    writeAuditLog(actor.email, actor.role, sheetName, 'CREATE', 'Menambah pengajuan/data baru ID ' + saved.id);
  }
  CacheService.getScriptCache().remove('DBEST_PUBLIC_CFG');
  return { success: true, record: saved };
}

/**
 * Verifikasi Medis MCU oleh Dokter Perusahaan (Awal & Verifikasi Ulang Follow Up)
 * - Keputusan FIT: Terbitkan Nomor Sertifikat MCU otomatis (CERT-MCU/YYYY/MM/XXXX) -> Sertifikat langsung keluar!
 * - Keputusan FOLLOW_UP: Terbitkan Nomor Surat Rujukan otomatis (RUJ-MCU/YYYY/MM/XXXX) -> Kembali ke Kontraktor dengan catatan follow up!
 */
function apiDoctorVerifyMcu(token, id, payload) {
  const actor = requireRoles_(token, ['Dokter', 'Admin']);
  if (!id) throw new Error('ID pengajuan MCU wajib diisi.');
  const keputusan = String((payload && payload.keputusan) || '').toUpperCase();
  if (keputusan !== 'FIT' && keputusan !== 'FOLLOW_UP') {
    throw new Error('Pilih keputusan dokter: FIT (Terbitkan Sertifikat) atau FOLLOW_UP (Keluarkan Surat Rujukan).');
  }

  const oldRec = dbReadAll('MCU').find(function (r) { return r.id === id; });
  if (!oldRec) throw new Error('Data MCU tidak ditemukan.');

  const nowStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  const isReverify = String(oldRec.status || '').toLowerCase().indexOf('follow up') !== -1;
  let updates = {};

  if (keputusan === 'FIT') {
    const certNo = oldRec.no_sertifikat || generateAutoNumber_('CERT-MCU', 'MCU', 'no_sertifikat');
    const hasilFit = payload.hasil || 'Fit to Work';
    let expDate = payload.tanggal_expired || oldRec.tanggal_expired || '';
    if (!expDate) {
      const baseDate = oldRec.tanggal_mcu ? new Date(oldRec.tanggal_mcu) : new Date();
      baseDate.setFullYear(baseDate.getFullYear() + 1);
      expDate = Utilities.formatDate(baseDate, Session.getScriptTimeZone(), 'yyyy-MM-dd');
    }
    updates = {
      hasil: hasilFit,
      tanggal_expired: expDate,
      status_medis: 'FIT',
      dokter_pemeriksa: actor.nama,
      catatan_dokter: payload.catatan_dokter || 'Memenuhi syarat kesehatan kerja.',
      verified_at: nowStr,
      no_sertifikat: certNo,
      status: 'Sertifikat Terbit (FIT)',
      riwayat_json: appendMcuHistory_(oldRec.riwayat_json, {
        waktu: nowStr,
        aktor: actor.nama,
        role: actor.role,
        aksi: isReverify ? 'FOLLOW_UP_DITERIMA_FIT' : 'VERIFIKASI_FIT',
        nomor: certNo,
        catatan: (hasilFit + ' — ' + (payload.catatan_dokter || 'Sertifikat MCU diterbitkan.')).trim()
      })
    };

    // Sinkronkan juga ke tabel Manpower jika Noid cocok
    if (oldRec.noid) {
      const mp = dbReadAll('Manpower').find(function (m) {
        return String(m.noid || '').trim().toUpperCase() === String(oldRec.noid).trim().toUpperCase();
      });
      if (mp) {
        dbUpdate('Manpower', mp.id, { hasil_mcu: hasilFit, status_mcu: 'Valid', expired_mcu: expDate });
      }
    }

    const updated = dbUpdate('MCU', id, updates);
    writeAuditLog(actor.email, actor.role, 'MCU', 'RELEASE_CERTIFICATE', 'Sertifikat ' + certNo + ' diterbitkan untuk ' + (oldRec.nama_karyawan || oldRec.no_registrasi));
    CacheService.getScriptCache().remove('DBEST_PUBLIC_CFG');
    return { success: true, record: updated, generatedNumber: certNo, type: 'CERTIFICATE' };
  }

  // Keputusan FOLLOW_UP (awal atau tolak follow up -> selalu keluarkan Nomor Surat Rujukan baru!)
  const catatanFu = String(payload.catatan_follow_up || payload.catatan_dokter || '').trim();
  if (!catatanFu) {
    throw new Error('Catatan instruksi Follow Up / Rujukan wajib diisi oleh Dokter.');
  }
  const refNo = generateAutoNumber_('RUJ-MCU', 'MCU', 'no_rujukan');
  updates = {
    hasil: 'Follow Up',
    status_medis: 'Follow Up',
    dokter_pemeriksa: actor.nama,
    catatan_dokter: catatanFu,
    catatan_follow_up: catatanFu,
    verified_at: nowStr,
    no_rujukan: refNo,
    status: 'Perlu Follow Up',
    riwayat_json: appendMcuHistory_(oldRec.riwayat_json, {
      waktu: nowStr,
      aktor: actor.nama,
      role: actor.role,
      aksi: isReverify ? 'FOLLOW_UP_DITOLAK_RUJUKAN_BARU' : 'SURAT_RUJUKAN_FOLLOW_UP',
      nomor: refNo,
      catatan: catatanFu
    })
  };

  const updated = dbUpdate('MCU', id, updates);
  writeAuditLog(actor.email, actor.role, 'MCU', 'ISSUE_REFERRAL', 'Surat Rujukan ' + refNo + ' dikeluarkan untuk ' + (oldRec.nama_karyawan || oldRec.no_registrasi));
  return { success: true, record: updated, generatedNumber: refNo, type: 'REFERRAL' };
}

/**
 * Upload Bukti Follow Up MCU oleh Kontraktor / Admin -> dikembalikan ke Dokter untuk verifikasi ulang
 */
function apiSubmitMcuFollowUp(token, id, payload) {
  const actor = requireRoles_(token, ['Kontraktor', 'Admin', 'Owner']);
  if (!id) throw new Error('ID pengajuan MCU wajib diisi.');
  const oldRec = dbReadAll('MCU').find(function (r) { return r.id === id; });
  if (!oldRec) throw new Error('Data MCU tidak ditemukan.');
  if (actor.role === 'Kontraktor' && String(oldRec.perusahaan || '').toLowerCase() !== String(actor.perusahaan || '').toLowerCase()) {
    throw new Error('AKSES DITOLAK: Anda hanya dapat mengunggah follow up perusahaan Anda sendiri.');
  }
  if (String(oldRec.status || '').toLowerCase() !== 'perlu follow up') {
    throw new Error('Status MCU saat ini bukan "Perlu Follow Up".');
  }

  const fileUrl = String((payload && payload.followup_file_url) || '').trim();
  const note = String((payload && payload.followup_catatan_kontraktor) || '').trim();
  if (!fileUrl) {
    throw new Error('Bukti hasil Follow Up (file/URL lampiran) wajib diunggah.');
  }

  const nowStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  const nextCount = Number(oldRec.followup_count || 0) + 1;
  const updated = dbUpdate('MCU', id, {
    followup_file_url: fileUrl,
    followup_catatan_kontraktor: note,
    followup_count: String(nextCount),
    status_medis: 'Verifikasi Follow Up',
    status: 'Menunggu Verifikasi Follow Up',
    riwayat_json: appendMcuHistory_(oldRec.riwayat_json, {
      waktu: nowStr,
      aktor: actor.nama,
      role: actor.role,
      aksi: 'UPLOAD_BUKTI_FOLLOW_UP_' + nextCount,
      nomor: oldRec.no_rujukan || '',
      catatan: (note || 'Bukti follow up diunggah') + ' [Lampiran terlampir]'
    })
  });
  writeAuditLog(actor.email, actor.role, 'MCU', 'SUBMIT_FOLLOW_UP', 'Upload bukti follow up ke-' + nextCount + ' untuk ' + (oldRec.no_registrasi || id));
  return { success: true, record: updated };
}

function apiDeleteRecord(token, sheetName, id) {
  const actor = requireSession_(token);
  if (!DB_SCHEMAS[sheetName]) throw new Error('Modul tidak dikenali: ' + sheetName);
  if (actor.role === 'Dokter') throw new Error('AKSES DITOLAK: Role Dokter tidak diizinkan menghapus data.');
  if (ADMIN_ONLY_SHEETS.indexOf(sheetName) !== -1 && actor.role !== 'Admin') throw new Error('AKSES DITOLAK.');
  if (sheetName === 'Users' && String(id) === String(actor.id)) {
    throw new Error('Anda tidak dapat menghapus akun Admin Anda sendiri yang sedang aktif.');
  }
  if (actor.role === 'Kontraktor') {
    if (CONTRACTOR_ALLOWED_SHEETS.indexOf(sheetName) === -1) throw new Error('AKSES DITOLAK.');
    const oldRec = dbReadAll(sheetName).find(function (r) { return r.id === id; });
    if (!oldRec || String(oldRec.perusahaan || '').toLowerCase() !== String(actor.perusahaan || '').toLowerCase()) {
      throw new Error('AKSES DITOLAK.');
    }
    const st = String(oldRec.status || '').toLowerCase();
    if (st === 'approve' || st === 'closed' || st === 'disahkan ktt') {
      throw new Error('Pengajuan yang sudah disetujui tidak dapat dihapus.');
    }
  }
  const ok = dbDelete(sheetName, id);
  writeAuditLog(actor.email, actor.role, sheetName, 'DELETE', 'Menghapus record ID ' + id);
  return { success: ok };
}

function apiUpdateStatus(token, sheetName, id, newStatus, catatan) {
  const actor = requireRoles_(token, ['Owner', 'Admin']);
  if (!DB_SCHEMAS[sheetName]) throw new Error('Modul tidak dikenali: ' + sheetName);
  if (sheetName === 'MCU' && String(newStatus).toLowerCase() === 'approve') {
    const rec = dbReadAll('MCU').find(function (r) { return r.id === id; });
    if (rec && String(rec.status_medis || '').toLowerCase() !== 'verified medis') {
      throw new Error('Pengajuan MCU belum diverifikasi oleh Dokter Perusahaan. Tunggu status "Verified Medis".');
    }
  }
  const updates = { status: newStatus };
  const nowStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  if (DB_SCHEMAS[sheetName].indexOf('approved_by') !== -1) {
    updates.approved_by = actor.nama;
    updates.approved_at = nowStr;
  }
  if (catatan !== undefined && catatan !== '') {
    if (DB_SCHEMAS[sheetName].indexOf('catatan_approval') !== -1) updates.catatan_approval = catatan;
    else if (DB_SCHEMAS[sheetName].indexOf('catatan') !== -1) updates.catatan = catatan;
    else if (DB_SCHEMAS[sheetName].indexOf('remarks') !== -1) updates.remarks = catatan;
  }
  const updated = dbUpdate(sheetName, id, updates);
  writeAuditLog(actor.email, actor.role, sheetName, 'STATUS_' + String(newStatus).toUpperCase(), 'ID ' + id + ' -> ' + newStatus);
  return { success: true, record: updated };
}

function apiSyncPermitFromMcu(token) {
  const actor = requireRoles_(token, ['Owner', 'Admin']);
  const manpower = dbReadAll('Manpower');
  const permits = dbReadAll('MinePermit');
  const mpByNoid = {};
  manpower.forEach(function (m) { if (m.noid) mpByNoid[String(m.noid).trim().toUpperCase()] = m; });
  let updatedCount = 0;
  permits.forEach(function (p) {
    const key = String(p.noid || '').trim().toUpperCase();
    if (key && mpByNoid[key] && mpByNoid[key].expired_mcu && mpByNoid[key].expired_mcu !== p.expired_date) {
      dbUpdate('MinePermit', p.id, { expired_date: mpByNoid[key].expired_mcu });
      updatedCount++;
    }
  });
  writeAuditLog(actor.email, actor.role, 'MinePermit', 'SYNC_MCU', 'Sinkronisasi ' + updatedCount + ' Mine Permit dari MCU');
  return { success: true, updatedCount: updatedCount };
}

function apiUploadAttachment(token, fileName, mimeType, base64Data) {
  const actor = requireSession_(token);
  if (!base64Data) throw new Error('File kosong.');
  const folder = getAttachmentFolder();
  const decoded = Utilities.base64Decode(base64Data);
  const safeName = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd_HHmmss_') + (fileName || 'lampiran.pdf');
  const blob = Utilities.newBlob(decoded, mimeType || 'application/octet-stream', safeName);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  writeAuditLog(actor.email, actor.role, 'Drive', 'UPLOAD', 'Unggah file ' + safeName);
  return { success: true, fileId: file.getId(), fileName: safeName, url: file.getUrl() };
}

function apiGetActivityLogs(token) {
  requireRoles_(token, ['Admin']);
  return { success: true, logs: dbReadAll('AuditLog').reverse() };
}

function getOrCreateArchiveSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty('OHSE_ARCHIVE_SS_ID');
  if (savedId) {
    try {
      return SpreadsheetApp.openById(savedId);
    } catch (e) {
      // Jika file arsip terhapus manual, buat baru
    }
  }
  const archSs = SpreadsheetApp.create('OHSE_Portal_Archive_Database');
  props.setProperty('OHSE_ARCHIVE_SS_ID', archSs.getId());
  try {
    const folder = getAttachmentFolder();
    const file = DriveApp.getFileById(archSs.getId());
    file.moveTo(folder);
  } catch (e) {}
  return archSs;
}

/**
 * Arsipkan baris lama AuditLog ke Spreadsheet Arsip terpisah (OHSE_Portal_Archive_Database)
 * agar Spreadsheet utama tetap ringan & cepat — KHUSUS ADMIN
 */
function apiArchiveAuditLogs(token, payload) {
  const actor = requireRoles_(token, ['Admin']);
  const keepLatest = Math.max(20, Math.min(2000, Number((payload && payload.keepLatest) || 200)));
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = getSpreadsheet();
    const sh = ss.getSheetByName('AuditLog');
    if (!sh) throw new Error('Sheet AuditLog tidak ditemukan.');
    const lastRow = sh.getLastRow();
    const totalData = Math.max(0, lastRow - 1);
    if (totalData <= keepLatest) {
      return {
        success: true,
        archivedCount: 0,
        remainingCount: totalData,
        message: 'Jumlah log saat ini (' + totalData + ' baris) masih di bawah batas simpan (' + keepLatest + ' baris). Belum perlu diarsipkan.'
      };
    }

    const toArchiveCount = totalData - keepLatest;
    const headers = DB_SCHEMAS.AuditLog;
    const oldValues = sh.getRange(2, 1, toArchiveCount, headers.length).getValues();

    const archSs = getOrCreateArchiveSpreadsheet_();
    const yearStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy');
    const archSheetName = 'AuditLog_' + yearStr;
    let archSh = archSs.getSheetByName(archSheetName);
    if (!archSh) {
      archSh = archSs.insertSheet(archSheetName);
      archSh.getRange(1, 1, 1, headers.length).setValues([headers]);
      archSh.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#0f2957').setFontColor('#ffffff');
      archSh.setFrozenRows(1);
    }

    // Salin terlebih dahulu ke Spreadsheet Arsip, baru hapus dari Spreadsheet utama
    const startRow = archSh.getLastRow() + 1;
    archSh.getRange(startRow, 1, oldValues.length, headers.length).setValues(oldValues);
    SpreadsheetApp.flush();

    sh.deleteRows(2, toArchiveCount);
    writeAuditLog(
      actor.email,
      actor.role,
      'Administrasi Sistem',
      'ARCHIVE_LOGS',
      'Mengarsipkan ' + toArchiveCount + ' baris AuditLog lama ke ' + archSheetName + ' (menyisakan ' + keepLatest + ' log terbaru)'
    );

    return {
      success: true,
      archivedCount: toArchiveCount,
      remainingCount: keepLatest + 1,
      archiveSheetName: archSheetName,
      archiveUrl: archSs.getUrl(),
      message: 'Berhasil mengarsipkan ' + toArchiveCount + ' baris Log Aktivitas ke tab "' + archSheetName + '" di Spreadsheet Arsip.'
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Arsipkan transaksi operasional berstatus final (Closed/Ditutup/Selesai/Reject) sebelum tahun cutoff
 * dari sheet bervolume tinggi (Hazard, Inspeksi, SafeBehaviour, PTW, Aktivitas) ke Spreadsheet Arsip — KHUSUS ADMIN
 */
function apiArchiveClosedRecords(token, payload) {
  const actor = requireRoles_(token, ['Admin']);
  const curYear = Number(Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy'));
  const beforeYear = Number((payload && payload.beforeYear) || curYear);
  const targetSheets = ['Hazard', 'Inspeksi', 'SafeBehaviour', 'PTW', 'Aktivitas'];
  const terminalStatuses = ['closed', 'ditutup', 'selesai', 'reject', 'ditolak', 'sudah dibaca', 'dibatalkan'];

  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const ss = getSpreadsheet();
    const bySheet = {};
    let totalArchived = 0;
    let archSs = null;

    targetSheets.forEach(function (sheetName) {
      const sh = ss.getSheetByName(sheetName);
      if (!sh || sh.getLastRow() <= 1) { bySheet[sheetName] = 0; return; }
      const headers = DB_SCHEMAS[sheetName];
      const allVals = sh.getRange(2, 1, sh.getLastRow() - 1, headers.length).getValues();
      const statusIdx = headers.indexOf('status');
      const dateIdx = headers.indexOf('tanggal') !== -1
        ? headers.indexOf('tanggal')
        : (headers.indexOf('tgl_mulai') !== -1
          ? headers.indexOf('tgl_mulai')
          : (headers.indexOf('waktu_observasi') !== -1 ? headers.indexOf('waktu_observasi') : headers.indexOf('created_at')));

      const rowsToMove = [];
      const rowNumsToDelete = [];

      allVals.forEach(function (row, idx) {
        const stVal = statusIdx !== -1 ? String(row[statusIdx] || '').trim().toLowerCase() : '';
        const dtRaw = dateIdx !== -1 ? String(row[dateIdx] || '').trim() : '';
        const yrMatch = dtRaw.match(/^(\d{4})/);
        const recYear = yrMatch ? Number(yrMatch[1]) : 9999;

        if (terminalStatuses.indexOf(stVal) !== -1 && recYear < beforeYear) {
          rowsToMove.push(row);
          rowNumsToDelete.push(idx + 2);
        }
      });

      if (!rowsToMove.length) { bySheet[sheetName] = 0; return; }

      if (!archSs) archSs = getOrCreateArchiveSpreadsheet_();
      const archTab = sheetName + '_Before_' + beforeYear;
      let archSh = archSs.getSheetByName(archTab);
      if (!archSh) {
        archSh = archSs.insertSheet(archTab);
        archSh.getRange(1, 1, 1, headers.length).setValues([headers]);
        archSh.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#0f2957').setFontColor('#ffffff');
        archSh.setFrozenRows(1);
      }
      archSh.getRange(archSh.getLastRow() + 1, 1, rowsToMove.length, headers.length).setValues(rowsToMove);
      SpreadsheetApp.flush();

      for (let i = rowNumsToDelete.length - 1; i >= 0; i--) {
        sh.deleteRow(rowNumsToDelete[i]);
      }
      bySheet[sheetName] = rowsToMove.length;
      totalArchived += rowsToMove.length;
    });

    if (totalArchived > 0) {
      writeAuditLog(
        actor.email,
        actor.role,
        'Administrasi Sistem',
        'ARCHIVE_RECORDS',
        'Mengarsipkan ' + totalArchived + ' transaksi final (< tahun ' + beforeYear + ') ke Spreadsheet Arsip'
      );
      CacheService.getScriptCache().remove('DBEST_PUBLIC_CFG');
    }

    return {
      success: true,
      archivedCount: totalArchived,
      bySheet: bySheet,
      archiveUrl: archSs ? archSs.getUrl() : '',
      message: totalArchived > 0
        ? ('Berhasil mengarsipkan ' + totalArchived + ' data transaksi selesai (sebelum tahun ' + beforeYear + ') ke Spreadsheet Arsip.')
        : ('Tidak ditemukan transaksi berstatus selesai/ditutup sebelum tahun ' + beforeYear + '. Database utama sudah bersih.')
    };
  } finally {
    lock.releaseLock();
  }
}

function apiGetSystemInfo(token) {
  requireRoles_(token, ['Admin']);
  const ss = getSpreadsheet();
  const counts = {};
  let totalRows = 0;
  let totalCells = 0;
  Object.keys(DB_SCHEMAS).forEach(function (name) {
    const sh = ss.getSheetByName(name);
    const r = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
    counts[name] = r;
    totalRows += r;
    totalCells += (r + 1) * DB_SCHEMAS[name].length;
  });

  const capacityPct = Math.min(100, Number(((totalCells / 10000000) * 100).toFixed(3)));
  const auditLogCount = counts.AuditLog || 0;
  const healthStatus = (capacityPct > 40 || auditLogCount > 3000)
    ? 'Disarankan Arsip'
    : (capacityPct > 15 || auditLogCount > 1000 ? 'Cukup Sibuk' : 'Optimal');

  let archiveSpreadsheetUrl = '';
  const archId = PropertiesService.getScriptProperties().getProperty('OHSE_ARCHIVE_SS_ID');
  if (archId) {
    try { archiveSpreadsheetUrl = SpreadsheetApp.openById(archId).getUrl(); } catch (e) {}
  }

  return {
    success: true,
    settings: getAppSettingsMap(),
    version: 'V3.6 (GAS JSON API + Vercel Frontend + QR Verify + Archive)',
    runtime: 'Google Apps Script V8 + Google Sheets',
    timezone: Session.getScriptTimeZone(),
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
    archiveSpreadsheetUrl: archiveSpreadsheetUrl,
    totalRows: totalRows,
    totalCells: totalCells,
    capacityPct: capacityPct,
    auditLogCount: auditLogCount,
    healthStatus: healthStatus,
    sheetCounts: counts,
    recentLogs: dbReadAll('AuditLog').slice(-30).reverse()
  };
}

function apiRunSetupDatabase(token, forceReseed) {
  const actor = requireRoles_(token, ['Admin']);
  const res = setupDatabase(!!forceReseed);
  writeAuditLog(actor.email, actor.role, 'Administrasi Sistem', forceReseed ? 'RESET_DEMO' : 'CHECK_SCHEMA', res.message);
  return res;
}

function formatIndonesianDate_(dateObj) {
  const hari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const bulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  return hari[dateObj.getDay()] + ', ' + dateObj.getDate() + ' ' + bulan[dateObj.getMonth()] + ' ' + dateObj.getFullYear();
}
