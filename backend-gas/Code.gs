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
      service: (cfg.app_name || "D'BEST") + ' GAS JSON API Backend',
      company: cfg.company_name || 'PT Cemerlang Asa Mandiri',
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
    const sm = String(r.status_medis || r.status || '').toLowerCase();
    return sm === 'menunggu dokter' || sm === 'open' || sm === '';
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
    fitToWork: mcu.filter(function (m) { return String(m.hasil).toLowerCase() === 'fit to work'; }).length,
    fitWithNote: mcu.filter(function (m) { return String(m.hasil).toLowerCase() === 'fit with note'; }).length,
    unfit: mcu.filter(function (m) { return String(m.hasil).toLowerCase().indexOf('unfit') !== -1; }).length,
    verifiedCount: mcu.filter(function (m) { return String(m.status_medis).toLowerCase() === 'verified medis'; }).length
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

function apiSaveRecord(token, sheetName, payload) {
  const actor = requireSession_(token);
  if (!DB_SCHEMAS[sheetName]) throw new Error('Modul tidak dikenali: ' + sheetName);
  if (ADMIN_ONLY_SHEETS.indexOf(sheetName) !== -1 && actor.role !== 'Admin') throw new Error('AKSES DITOLAK.');
  if (actor.role === 'Dokter') throw new Error('AKSES DITOLAK: Role Dokter menggunakan Verifikasi Medis MCU.');
  if (actor.role === 'Kontraktor' && CONTRACTOR_ALLOWED_SHEETS.indexOf(sheetName) === -1) throw new Error('AKSES DITOLAK.');
  if (sheetName === 'Users' && !payload.id) return apiCreateUser(token, payload);

  const data = Object.assign({}, payload);
  if (DB_SCHEMAS[sheetName].indexOf('creator') !== -1 && !data.creator) data.creator = actor.nama;

  if (actor.role === 'Kontraktor') {
    if (DB_SCHEMAS[sheetName].indexOf('perusahaan') !== -1) data.perusahaan = actor.perusahaan;
    if (sheetName === 'MCU') {
      data.status = 'Menunggu Dokter';
      data.status_medis = 'Menunggu Dokter';
      if (!data.hasil) data.hasil = 'Menunggu Pemeriksaan';
    } else if (sheetName === 'PTW') data.status = 'Diajukan';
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
  } else if (sheetName === 'MCU' && !data.id) {
    if (!data.status_medis) data.status_medis = 'Menunggu Dokter';
    if (!data.status) data.status = 'Menunggu Dokter';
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
  return { success: true, record: saved };
}

function apiDoctorVerifyMcu(token, id, payload) {
  const actor = requireRoles_(token, ['Dokter', 'Admin']);
  if (!id) throw new Error('ID pengajuan MCU wajib diisi.');
  if (!payload || !payload.hasil || !payload.status_medis) throw new Error('Hasil medis dan keputusan verifikasi wajib dipilih.');

  const nowStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  const nextWorkflowStatus = payload.status_medis === 'Verified Medis'
    ? 'Menunggu Approval Owner'
    : 'Rujukan / Perlu Tindak Lanjut';

  const updated = dbUpdate('MCU', id, {
    hasil: payload.hasil,
    tanggal_expired: payload.tanggal_expired || '',
    status_medis: payload.status_medis,
    dokter_pemeriksa: actor.nama,
    catatan_dokter: payload.catatan_dokter || '',
    verified_at: nowStr,
    status: nextWorkflowStatus
  });
  writeAuditLog(actor.email, actor.role, 'MCU', 'DOCTOR_VERIFY', 'Verifikasi medis ' + (updated.no_registrasi || id) + ' -> ' + payload.hasil);
  return { success: true, record: updated };
}

function apiDeleteRecord(token, sheetName, id) {
  const actor = requireSession_(token);
  if (!DB_SCHEMAS[sheetName]) throw new Error('Modul tidak dikenali: ' + sheetName);
  if (actor.role === 'Dokter') throw new Error('AKSES DITOLAK: Role Dokter tidak diizinkan menghapus data.');
  if (ADMIN_ONLY_SHEETS.indexOf(sheetName) !== -1 && actor.role !== 'Admin') throw new Error('AKSES DITOLAK.');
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

function apiGetSystemInfo(token) {
  requireRoles_(token, ['Admin']);
  const ss = getSpreadsheet();
  const counts = {};
  Object.keys(DB_SCHEMAS).forEach(function (name) {
    const sh = ss.getSheetByName(name);
    counts[name] = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
  });
  return {
    success: true,
    settings: getAppSettingsMap(),
    version: 'V3.2 (GAS JSON API + Vercel Frontend)',
    runtime: 'Google Apps Script V8 + Google Sheets',
    timezone: Session.getScriptTimeZone(),
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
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
