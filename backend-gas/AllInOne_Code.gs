// ============================================================================
// OHSE PORTAL V3.6 — ALL-IN-ONE GOOGLE APPS SCRIPT BACKEND (+ QR VERIFY + ARCHIVE)
// Gabungan Database.gs + Auth.gs + Code.gs (Tempel ke Code.gs tunggal)
// ============================================================================

// >>>>>>>>>> Database.gs <<<<<<<<<<

/**
 * ============================================================================
 * D'BEST | PT Owner Utama — Google Sheets Database Engine (V3.1 RBAC)
 * File: Database.gs
 * ============================================================================
 * Mengelola seluruh tabel (25 sheet) termasuk AppSettings (Branding/Logo/FAQ),
 * 4 Role (Admin, Owner, Dokter, Kontraktor), dan AuditLog (Log Aktivitas).
 */

const DB_CONFIG = {
  SPREADSHEET_NAME: 'OHSE Portal Database',
  DRIVE_FOLDER_NAME: 'OHSE Portal Attachments',
  PROP_SS_ID: 'DBEST_SPREADSHEET_ID',
  PROP_FOLDER_ID: 'DBEST_DRIVE_FOLDER_ID',
  PROP_SCHEMA_VER: 'DBEST_SCHEMA_VER',
  CURRENT_SCHEMA_VER: '3.4'
};

var _CACHED_SS_ = null;

/**
 * Default pengaturan branding aplikasi (dapat diubah oleh Admin via UI)
 */
const DEFAULT_APP_SETTINGS = {
  app_name: 'OHSE Portal',
  company_name: 'Perusahaan Anda',
  app_tagline: 'Periksa. Laporkan. Pulang selamat.',
  app_subtitle: 'Platform digital terpadu K3, Kesehatan Kerja & Kelistrikan — kelola MCU Dokter, Induksi, Mine Permit, SIMPER, SPIP, Hazard Report, PTW, dan Audit SMKP dalam satu sistem.',
  hero_badge: 'OHSE Digital Safety Platform • V3.4',
  logo_url: '',
  primary_color: '#0ea5e9',
  footer_text: '© Copyright OHSE Portal · Integrated Safety System',
  contact_email: 'ohse@perusahaan.id',
  contact_phone: '+62 000 0000 0000',
  contact_address: 'Site Operasional',
  faq_json: JSON.stringify([
    {
      q: "Apa itu sistem OHSE ini dan siapa saja penggunanya?",
      a: "Sistem ini adalah portal terpadu OHSE pertambangan dengan 4 peran akses: Admin (pengaturan branding, log aktivitas, sistem & akun), Owner (input operasional & approval pengajuan), Dokter (verifikasi medis MCU), dan Kontraktor (pengelolaan pengajuan perusahaan)."
    },
    {
      q: "Bagaimana alur pengajuan MCU hingga terbit Mine Permit?",
      a: "1) Kontraktor menginput pengajuan MCU. 2) Dokter Perusahaan memverifikasi hasil medis (Fit to Work / Fit with Note / Unfit) beserta tanggal expired. 3) Owner menyetujui (Approve) MCU & Induksi, lalu menerbitkan Mine Permit dan SIMPER."
    },
    {
      q: "Apa arti warna zona pada Monitoring Masa Berlaku?",
      a: "Merah = Lewat masa berlaku (Expired), Oranye = Kritis (<= 30 hari), Kuning = Waspada (31-60 hari), Hijau = Aman (> 60 hari), Abu-abu = Tanggal belum diisi."
    },
    {
      q: "Bagaimana cara mengganti Nama Aplikasi dan Logo?",
      a: "Login menggunakan akun dengan role Admin, lalu buka menu Pengaturan Aplikasi (Branding) untuk mengubah nama aplikasi, nama perusahaan, slogan, kontak, FAQ, serta mengganti logo secara langsung."
    },
    {
      q: "Di mana data dan lampiran file disimpan?",
      a: "Seluruh data tersimpan otomatis di Google Spreadsheet (25 tabel) dan dokumen lampiran disimpan aman pada folder Google Drive 'D'BEST Attachments'."
    }
  ])
};

/**
 * Definisi skema setiap sheet (25 sheet)
 */
const DB_SCHEMAS = {
  AppSettings: ['key', 'value', 'updated_at', 'updated_by'],
  Users: [
    'id', 'nama', 'email', 'password_hash', 'salt', 'role',
    'perusahaan', 'email_pjo', 'departemen', 'jabatan', 'phone',
    'status', 'created_at'
  ],
  Perusahaan: [
    'id', 'nama', 'kode', 'kategori', 'pic', 'status', 'created_at'
  ],
  MasterUnit: [
    'id', 'tipe_master', 'nama_unit', 'kode', 'keterangan', 'created_at'
  ],
  MCU: [
    'id', 'no_registrasi', 'tanggal_mcu', 'title', 'perusahaan',
    'jumlah_manpower', 'tanggal_expired', 'hasil', 'status_medis',
    'dokter_pemeriksa', 'catatan_dokter', 'verified_at',
    'status', 'catatan', 'file_url', 'creator', 'created_at',
    'nama_karyawan', 'nik', 'noid', 'jabatan', 'departemen',
    'klinik_pemeriksa', 'no_sertifikat', 'no_rujukan',
    'catatan_follow_up', 'followup_file_url', 'followup_catatan_kontraktor',
    'followup_count', 'riwayat_json'
  ],
  Manpower: [
    'id', 'no_registrasi', 'nama', 'nik', 'noid', 'perusahaan',
    'subcontractor', 'departemen', 'jabatan', 'tanggal_lahir',
    'gol_darah', 'phone', 'emergency_contact', 'hasil_mcu',
    'status_mcu', 'expired_mcu', 'aktif', 'status_pengajuan',
    'catatan', 'pelanggaran', 'created_at'
  ],
  Induksi: [
    'id', 'no_registrasi', 'tanggal', 'title', 'perusahaan',
    'form_pengajuan', 'jumlah_peserta', 'status', 'catatan',
    'file_url', 'creator', 'created_at',
    'no_sertifikat_mcu', 'mcu_id', 'nama_karyawan', 'nik', 'noid',
    'jabatan', 'departemen', 'sertifikat_induksi_url', 'approved_by', 'approved_at'
  ],
  MinePermit: [
    'id', 'no_registrasi', 'tanggal', 'noid', 'nama', 'nik',
    'jabatan', 'departemen', 'perusahaan', 'subcontractor',
    'type_card', 'gol_darah', 'phone', 'expired_date', 'status',
    'catatan', 'file_url', 'creator', 'created_at',
    'no_sertifikat_mcu', 'mcu_id', 'induksi_id', 'no_induksi',
    'tanggal_lahir', 'emergency_contact', 'foto_url', 'approved_by', 'approved_at'
  ],
  Simper: [
    'id', 'no_registrasi', 'tanggal', 'noid', 'nama', 'nik',
    'jabatan', 'departemen', 'perusahaan', 'jenis_sim', 'simpol',
    'unit_authority', 'expired_date', 'nilai_p2h', 'nilai_praktek',
    'status', 'jenis_pengajuan', 'remarks', 'file_url', 'creator', 'created_at',
    'mine_permit_id', 'no_mine_permit', 'foto_url',
    'bukti_teori_url', 'bukti_praktek_url', 'approved_by', 'approved_at'
  ],
  Authority: [
    'id', 'no_registrasi', 'tanggal', 'noid', 'nama', 'jabatan',
    'perusahaan', 'klasifikasi', 'sertifikasi', 'expired_date',
    'status', 'remarks', 'file_url', 'creator', 'created_at'
  ],
  Hazard: [
    'id', 'no_hazard', 'tanggal', 'kategori_bahaya', 'lokasi',
    'perusahaan', 'pelapor', 'terlapor', 'level_resiko',
    'deskripsi', 'rekomendasi', 'tindakan_perbaikan',
    'next_approve', 'status', 'file_url', 'created_at'
  ],
  Inspeksi: [
    'id', 'no_inspeksi', 'tanggal', 'jenis_inspeksi', 'lokasi',
    'departemen', 'perusahaan', 'inspektur', 'temuan',
    'tindakan_perbaikan', 'batas_waktu', 'pic', 'status',
    'file_url', 'created_at'
  ],
  SPIP: [
    'id', 'no_lambung', 'tanggal', 'unit', 'type_unit', 'perusahaan',
    'expired_date', 'kondisi', 'comm_mhu', 'comm_con', 'aktif',
    'status', 'catatan', 'file_url', 'creator', 'created_at'
  ],
  UjiKelayakan: [
    'id', 'no_registrasi', 'unit', 'type_merk', 'perusahaan',
    'tanggal_inspeksi', 'expired_date', 'pemeriksa', 'status',
    'remarks', 'file_url', 'creator', 'created_at'
  ],
  SafeBehaviour: [
    'id', 'no_kartu', 'waktu_observasi', 'lokasi', 'perusahaan',
    'aktivitas', 'jumlah_orang', 'menit_amati', 'observer',
    'anonim', 'aman_count', 'risiko_count', 'persen_aman', 'iko',
    'perilaku_dipuji', 'diskusi', 'kesepakatan', 'stop_work',
    'status', 'tindakan_judul', 'tindakan_tingkat', 'tindakan_pic',
    'tindakan_batas', 'tindakan_status', 'created_at'
  ],
  KatalogPerilaku: [
    'id', 'kode', 'kategori', 'perilaku_aman', 'contoh_berisiko',
    'keparahan', 'aktivitas', 'golden_rule', 'aktif'
  ],
  PTW: [
    'id', 'nomor_izin', 'kode_jenis', 'nama_jenis', 'perusahaan',
    'nama_pemohon', 'jabatan', 'pengawas', 'lokasi', 'jumlah_pekerja',
    'deskripsi', 'tgl_mulai', 'jam_mulai', 'tgl_selesai', 'jam_selesai',
    'tgl_fit_to_work', 'peralatan_json', 'potensi_bahaya', 'apd',
    'link_sop', 'link_jsea', 'link_fit', 'link_sertifikat',
    'status', 'catatan_approval', 'created_at'
  ],
  CTMS: [
    'id', 'kategori', 'no_dokumen', 'nama_dokumen', 'revisi',
    'tgl_persetujuan', 'tanggal_terbit', 'integrasi', 'kode_dokumen',
    'file_url', 'remarks', 'creator', 'created_at'
  ],
  LegalPermit: [
    'id', 'nomor_izin', 'perihal', 'tipe_permit', 'kategori',
    'instansi_pemberi', 'tgl_sah', 'tgl_exp', 'status',
    'keterangan', 'file_url', 'created_at'
  ],
  Kepatuhan: [
    'id', 'kode_register', 'aspek', 'jenis', 'nomor_peraturan',
    'judul', 'tanggal_terbit', 'instansi', 'perusahaan',
    'tahun_evaluasi', 'ruang_lingkup', 'rangkuman', 'pemenuhan',
    'file_url', 'created_at'
  ],
  Audit: [
    'id', 'modul_audit', 'periode', 'perusahaan', 'judul',
    'tahapan', 'nilai_total', 'peringkat', 'temuan_open',
    'temuan_closed', 'kelengkapan', 'auditor', 'status',
    'catatan', 'created_at'
  ],
  KuisLive: [
    'id', 'judul', 'topik', 'jumlah_soal', 'mode', 'kode_sesi',
    'peserta_count', 'status', 'created_at'
  ],
  Campaign: [
    'id', 'tipe', 'judul', 'penulis', 'deskripsi', 'gambar_url',
    'status', 'tanggal', 'created_at'
  ],
  Aktivitas: [
    'id', 'tipe', 'nama', 'judul', 'tgl_mulai', 'tgl_selesai',
    'jumlah_hari', 'keterangan', 'pelapor', 'status',
    'tindak_lanjut', 'created_at'
  ],
  AuditLog: [
    'id', 'waktu', 'user_email', 'user_role', 'modul', 'aksi', 'ringkasan'
  ]
};

/**
 * Mengambil atau membuat Spreadsheet utama secara otomatis.
 */
function getSpreadsheet() {
  if (_CACHED_SS_) return _CACHED_SS_;

  const props = PropertiesService.getScriptProperties();
  let ssId = props.getProperty(DB_CONFIG.PROP_SS_ID);

  if (ssId) {
    try {
      _CACHED_SS_ = SpreadsheetApp.openById(ssId);
      return _CACHED_SS_;
    } catch (e) {}
  }

  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) {
      props.setProperty(DB_CONFIG.PROP_SS_ID, active.getId());
      _CACHED_SS_ = active;
      return _CACHED_SS_;
    }
  } catch (e) {}

  const ss = SpreadsheetApp.create(DB_CONFIG.SPREADSHEET_NAME);
  props.setProperty(DB_CONFIG.PROP_SS_ID, ss.getId());
  _CACHED_SS_ = ss;
  return _CACHED_SS_;
}

/**
 * Mengambil atau membuat folder Google Drive untuk lampiran dokumen.
 */
function getAttachmentFolder() {
  const props = PropertiesService.getScriptProperties();
  let folderId = props.getProperty(DB_CONFIG.PROP_FOLDER_ID);

  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (e) {}
  }

  const folders = DriveApp.getFoldersByName(DB_CONFIG.DRIVE_FOLDER_NAME);
  const folder = folders.hasNext()
    ? folders.next()
    : DriveApp.createFolder(DB_CONFIG.DRIVE_FOLDER_NAME);
  props.setProperty(DB_CONFIG.PROP_FOLDER_ID, folder.getId());
  return folder;
}

/**
 * Pastikan semua sheet dan header tersedia (hanya berjalan 1x per versi skema agar cepat!).
 */
function ensureSchema(ss, forceCheck) {
  const targetSs = ss || getSpreadsheet();
  const props = PropertiesService.getScriptProperties();
  if (!forceCheck && props.getProperty(DB_CONFIG.PROP_SCHEMA_VER) === DB_CONFIG.CURRENT_SCHEMA_VER) {
    return targetSs;
  }

  const existingSheets = {};
  targetSs.getSheets().forEach(function (sh) { existingSheets[sh.getName()] = sh; });

  Object.keys(DB_SCHEMAS).forEach(function (sheetName) {
    let sheet = existingSheets[sheetName];
    const headers = DB_SCHEMAS[sheetName];
    if (!sheet) {
      sheet = targetSs.insertSheet(sheetName);
      sheet.getRange(1, 1, 1, headers.length).setValues([headers])
        .setBackground('#012970').setFontColor('#ffffff').setFontWeight('bold');
      sheet.setFrozenRows(1);
    } else if (sheet.getLastRow() === 0 || sheet.getLastColumn() < headers.length) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers])
        .setBackground('#012970').setFontColor('#ffffff').setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
  });

  const defaultSheet = existingSheets['Sheet1'];
  if (defaultSheet && targetSs.getSheets().length > 1 && defaultSheet.getLastRow() === 0) {
    targetSs.deleteSheet(defaultSheet);
  }
  props.setProperty(DB_CONFIG.PROP_SCHEMA_VER, DB_CONFIG.CURRENT_SCHEMA_VER);
  return targetSs;
}

/**
 * Membaca pengaturan aplikasi (Branding, Nama, Logo, FAQ, Kontak) dengan cache 2 menit
 */
function getAppSettingsMap() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get('DBEST_APP_SETTINGS');
  if (cached) {
    try { return JSON.parse(cached); } catch (e) {}
  }
  ensureSchema(getSpreadsheet(), false);
  const rows = dbReadAll('AppSettings');
  const map = Object.assign({}, DEFAULT_APP_SETTINGS);
  rows.forEach(function (r) {
    if (r.key) map[r.key] = r.value;
  });
  cache.put('DBEST_APP_SETTINGS', JSON.stringify(map), 120);
  return map;
}

/**
 * Menyimpan satu atau beberapa kunci pengaturan aplikasi ke sheet AppSettings
 */
function saveAppSettingsMap(updates, actorEmail) {
  const ss = ensureSchema(getSpreadsheet(), false);
  const sheet = ss.getSheetByName('AppSettings');
  const nowStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
  const lastRow = sheet.getLastRow();
  const existingMap = {};

  if (lastRow > 1) {
    const data = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
    data.forEach(function (row, idx) {
      existingMap[String(row[0])] = idx + 2;
    });
  }

  Object.keys(updates).forEach(function (key) {
    const val = updates[key] !== undefined && updates[key] !== null ? String(updates[key]) : '';
    if (existingMap[key]) {
      sheet.getRange(existingMap[key], 1, 1, 4).setValues([[key, val, nowStr, actorEmail || 'admin']]);
    } else {
      sheet.appendRow([key, val, nowStr, actorEmail || 'admin']);
    }
  });

  const cache = CacheService.getScriptCache();
  cache.remove('DBEST_APP_SETTINGS');
  cache.remove('DBEST_PUBLIC_CFG');
  return getAppSettingsMap();
}

/**
 * Setup awal database & data contoh 4 Role (Admin, Owner, Dokter, Kontraktor)
 */
function setupDatabase(forceReseed) {
  const ss = ensureSchema(getSpreadsheet(), true);
  const usersSheet = ss.getSheetByName('Users');

  if (forceReseed || usersSheet.getLastRow() <= 1) {
    seedInitialData_(ss, !!forceReseed);
  }

  const setSheet = ss.getSheetByName('AppSettings');
  if (forceReseed || setSheet.getLastRow() <= 1) {
    saveAppSettingsMap(DEFAULT_APP_SETTINGS, 'system');
  }

  const cache = CacheService.getScriptCache();
  cache.remove('DBEST_APP_SETTINGS');
  cache.remove('DBEST_PUBLIC_CFG');

  return {
    success: true,
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
    message: "Database berhasil diinisialisasi (" + Object.keys(DB_SCHEMAS).length + " tabel, 4 role akun demo siap pakai)."
  };
}

function dbReadAll(sheetName) {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    ensureSchema(ss);
    sheet = ss.getSheetByName(sheetName);
  }
  const lastRow = sheet.getLastRow();
  const headers = DB_SCHEMAS[sheetName];
  if (lastRow <= 1) return [];

  const colsToRead = Math.min(sheet.getLastColumn(), headers.length);
  const values = sheet.getRange(2, 1, lastRow - 1, colsToRead).getValues();
  return values.map(function (row) {
    const obj = {};
    headers.forEach(function (h, idx) {
      let val = idx < row.length ? row[idx] : '';
      if (val instanceof Date) {
        val = Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      }
      obj[h] = val !== undefined && val !== null ? String(val) : '';
    });
    return obj;
  });
}

function dbInsert(sheetName, data) {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    ensureSchema(ss);
    sheet = ss.getSheetByName(sheetName);
  }
  const headers = DB_SCHEMAS[sheetName];
  const nowStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
  const record = Object.assign({}, data);

  if (headers[0] === 'id' && !record.id) {
    record.id = sheetName.substring(0, 3).toUpperCase() + '-' + Utilities.getUuid().substring(0, 8).toUpperCase();
  }
  if (headers.indexOf('created_at') !== -1 && !record.created_at) {
    record.created_at = nowStr;
  }

  const row = headers.map(function (h) {
    return record[h] !== undefined && record[h] !== null ? record[h] : '';
  });
  sheet.appendRow(row);
  return record;
}

function dbUpdate(sheetName, id, updates) {
  const ss = getSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error('Sheet tidak ditemukan: ' + sheetName);

  const headers = DB_SCHEMAS[sheetName];
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) throw new Error('Data tidak ditemukan: ' + id);

  const values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]) === String(id)) {
      const updatedObj = {};
      const newRow = headers.map(function (h, idx) {
        let val = updates.hasOwnProperty(h) ? updates[h] : values[i][idx];
        if (val instanceof Date) {
          val = Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
        }
        updatedObj[h] = val !== undefined && val !== null ? String(val) : '';
        return val !== undefined && val !== null ? val : '';
      });
      sheet.getRange(i + 2, 1, 1, headers.length).setValues([newRow]);
      return updatedObj;
    }
  }
  throw new Error('Record dengan ID ' + id + ' tidak ditemukan di ' + sheetName);
}

function dbDelete(sheetName, id) {
  const ss = getSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error('Sheet tidak ditemukan: ' + sheetName);

  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return false;

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      sheet.deleteRow(i + 2);
      return true;
    }
  }
  return false;
}

function writeAuditLog(userEmail, userRole, modul, aksi, ringkasan) {
  try {
    dbInsert('AuditLog', {
      waktu: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss'),
      user_email: userEmail || 'system',
      user_role: userRole || 'System',
      modul: modul || '-',
      aksi: aksi || '-',
      ringkasan: ringkasan || ''
    });
  } catch (e) {}
}

function dateOffsetStr_(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function seedInitialData_(ss, clearExisting) {
  if (clearExisting) {
    Object.keys(DB_SCHEMAS).forEach(function (name) {
      const sh = ss.getSheetByName(name);
      if (sh && sh.getLastRow() > 1) {
        sh.deleteRows(2, sh.getLastRow() - 1);
      }
    });
  }

  const nowStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
  const seedBulk = function (sheetName, rows) {
    const sh = ss.getSheetByName(sheetName);
    if (!sh || !rows.length) return;
    const headers = DB_SCHEMAS[sheetName];
    const matrix = rows.map(function (r) {
      return headers.map(function (h) {
        if (h === 'created_at' && !r[h]) return nowStr;
        return r[h] !== undefined && r[h] !== null ? r[h] : '';
      });
    });
    sh.getRange(sh.getLastRow() + 1, 1, matrix.length, headers.length).setValues(matrix);
  };

  // 1. 4 Role Akun Demo General (Admin, Owner, Dokter, Kontraktor)
  seedBulk('Users', [
    {
      id: 'USR-001',
      nama: 'Admin Sistem OHSE',
      email: 'admin@ohseportal.id',
      password_hash: hashPassword_('Admin2026!', 'salt_adm_01'),
      salt: 'salt_adm_01',
      role: 'Admin',
      perusahaan: 'PT Owner Utama',
      email_pjo: 'pjo@ohseportal.id',
      departemen: 'ICT & OHSE',
      jabatan: 'System Administrator',
      phone: '0812-0000-0001',
      status: 'Aktif'
    },
    {
      id: 'USR-002',
      nama: 'OHSE Owner',
      email: 'owner@ohseportal.id',
      password_hash: hashPassword_('Owner2026!', 'salt_own_02'),
      salt: 'salt_own_02',
      role: 'Owner',
      perusahaan: 'PT Owner Utama',
      email_pjo: 'ktt@ohseportal.id',
      departemen: 'OHSE',
      jabatan: 'OHSE Coordinator / Approver',
      phone: '0812-0000-0002',
      status: 'Aktif'
    },
    {
      id: 'USR-003',
      nama: 'dr. Hendra Wijaya',
      email: 'dokter@ohseportal.id',
      password_hash: hashPassword_('Dokter2026!', 'salt_doc_03'),
      salt: 'salt_doc_03',
      role: 'Dokter',
      perusahaan: 'PT Owner Utama',
      email_pjo: 'ohse@ohseportal.id',
      departemen: 'Klinik & Kesehatan Kerja',
      jabatan: 'Dokter Perusahaan (HIPERKES)',
      phone: '0812-0000-0003',
      status: 'Aktif'
    },
    {
      id: 'USR-004',
      nama: 'Admin HSE Mitra Kontraktor A',
      email: 'kontraktor@ohseportal.id',
      password_hash: hashPassword_('Kontraktor2026!', 'salt_kon_04'),
      salt: 'salt_kon_04',
      role: 'Kontraktor',
      perusahaan: 'PT Mitra Kontraktor A',
      email_pjo: 'pjo.mka@ohseportal.id',
      departemen: 'HSE Kontraktor',
      jabatan: 'HSE Admin Pengajuan',
      phone: '0812-0000-0004',
      status: 'Aktif'
    }
  ]);

  // 2. Perusahaan (General - dapat ditambah/dihapus Admin)
  seedBulk('Perusahaan', [
    { id: 'CORP-01', nama: 'PT Owner Utama', kode: 'OWN', kategori: 'Owner / Pemegang IUP', pic: 'OHSE Owner', status: 'Aktif' },
    { id: 'CORP-02', nama: 'PT Mitra Kontraktor A', kode: 'MKA', kategori: 'Kontraktor Mining', pic: 'Budi Santoso', status: 'Aktif' },
    { id: 'CORP-03', nama: 'PT Mitra Kontraktor B', kode: 'MKB', kategori: 'Kontraktor Hauling', pic: 'Rudi Hartono', status: 'Aktif' },
    { id: 'CORP-04', nama: 'PT Mitra Support C', kode: 'MSC', kategori: 'Subkontraktor Support', pic: 'Siti Rahma', status: 'Aktif' }
  ]);

  // 3. Master Unit
  seedBulk('MasterUnit', [
    { id: 'UNT-01', tipe_master: 'Unit Simper', nama_unit: 'Dump Truck (DT) 10 Roda', kode: 'DT-10', keterangan: 'Hauling Batubara' },
    { id: 'UNT-02', tipe_master: 'Unit Simper', nama_unit: 'Excavator PC 200 / 300', kode: 'EX-300', keterangan: 'Loading & Pit' },
    { id: 'UNT-03', tipe_master: 'Unit Simper', nama_unit: 'Light Vehicle (LV) 4x4', kode: 'LV-4X4', keterangan: 'Operasional Tambang' },
    { id: 'UNT-04', tipe_master: 'Type Unit Simper', nama_unit: 'Hino 500 FM 260 JD', kode: 'HINO-500', keterangan: 'Tipe DT' },
    { id: 'UNT-05', tipe_master: 'Type Unit Simper', nama_unit: 'Toyota Hilux Double Cabin 4x4', kode: 'HILUX-4X4', keterangan: 'Tipe LV' },
    { id: 'UNT-06', tipe_master: 'Unit Commissioning', nama_unit: 'Dump Truck Hauling', kode: 'COMM-DT', keterangan: 'Wajib SPIP' },
    { id: 'UNT-07', tipe_master: 'Unit Commissioning', nama_unit: 'Excavator Hydraulic', kode: 'COMM-EX', keterangan: 'Wajib SPIP' }
  ]);

  // 4. MCU (Alur Lengkap: Pengajuan -> Dokter [FIT/Follow Up] -> Sertifikat / Rujukan -> Mine Permit)
  seedBulk('MCU', [
    {
      id: 'MCU-001', no_registrasi: 'MCU/2026/12/0001', tanggal_mcu: dateOffsetStr_(-20),
      title: 'MCU Berkala Tahunan', perusahaan: 'PT Owner Utama',
      jumlah_manpower: '1', tanggal_expired: dateOffsetStr_(345), hasil: 'Fit to Work',
      status_medis: 'FIT', dokter_pemeriksa: 'dr. Hendra Wijaya',
      catatan_dokter: 'Hasil lab, EKG, & audiometri normal. Layak kerja penuh.',
      verified_at: dateOffsetStr_(-19), status: 'Sertifikat Terbit (FIT)',
      catatan: 'Pengajuan MCU berkala', creator: 'Admin Sistem OHSE',
      nama_karyawan: 'Ahmad Fauzi', nik: '6402011205910001', noid: 'OWN-0101',
      jabatan: 'Safety Inspector', departemen: 'OHSE', klinik_pemeriksa: 'RS Siloam Balikpapan',
      no_sertifikat: 'CERT-MCU/2026/12/0001', no_rujukan: '',
      catatan_follow_up: '', followup_file_url: '', followup_catatan_kontraktor: '',
      followup_count: '0',
      riwayat_json: JSON.stringify([
        { waktu: dateOffsetStr_(-20), aktor: 'Admin Sistem OHSE', role: 'Admin', aksi: 'PENGAJUAN', catatan: 'Pengajuan hasil MCU awal' },
        { waktu: dateOffsetStr_(-19), aktor: 'dr. Hendra Wijaya', role: 'Dokter', aksi: 'FIT', nomor: 'CERT-MCU/2026/12/0001', catatan: 'Layak kerja penuh (Fit to Work).' }
      ])
    },
    {
      id: 'MCU-002', no_registrasi: 'MCU/2026/12/0002', tanggal_mcu: dateOffsetStr_(-4),
      title: 'MCU Berkala Operator', perusahaan: 'PT Mitra Kontraktor A',
      jumlah_manpower: '1', tanggal_expired: dateOffsetStr_(360), hasil: 'Fit to Work',
      status_medis: 'FIT', dokter_pemeriksa: 'dr. Hendra Wijaya',
      catatan_dokter: 'Kondisi kesehatan baik, sertifikat MCU diterbitkan.',
      verified_at: dateOffsetStr_(-3), status: 'Sertifikat Terbit (FIT)',
      catatan: 'Siap digunakan untuk pengajuan Mine Permit', creator: 'Admin HSE Mitra Kontraktor A',
      nama_karyawan: 'Dedi Kurniawan', nik: '6402011508880002', noid: 'MKA-0214',
      jabatan: 'Operator Excavator', departemen: 'Produksi', klinik_pemeriksa: 'Klinik Medika Utama',
      no_sertifikat: 'CERT-MCU/2026/12/0002', no_rujukan: '',
      catatan_follow_up: '', followup_file_url: '', followup_catatan_kontraktor: '',
      followup_count: '0',
      riwayat_json: JSON.stringify([
        { waktu: dateOffsetStr_(-4), aktor: 'Admin HSE Mitra Kontraktor A', role: 'Kontraktor', aksi: 'PENGAJUAN', catatan: 'Pengajuan MCU Operator Excavator' },
        { waktu: dateOffsetStr_(-3), aktor: 'dr. Hendra Wijaya', role: 'Dokter', aksi: 'FIT', nomor: 'CERT-MCU/2026/12/0002', catatan: 'Fit to Work.' }
      ])
    },
    {
      id: 'MCU-003', no_registrasi: 'MCU/2026/12/0003', tanggal_mcu: dateOffsetStr_(-3),
      title: 'MCU Karyawan Baru', perusahaan: 'PT Mitra Kontraktor A',
      jumlah_manpower: '1', tanggal_expired: '', hasil: 'Follow Up',
      status_medis: 'Follow Up', dokter_pemeriksa: 'dr. Hendra Wijaya',
      catatan_dokter: 'Tekanan darah 160/100 mmHg. Wajib konsul penyakit dalam & cek ulang TD.',
      verified_at: dateOffsetStr_(-2), status: 'Perlu Follow Up',
      catatan: 'Pengajuan MCU karyawan baru', creator: 'Admin HSE Mitra Kontraktor A',
      nama_karyawan: 'Slamet Riyadi', nik: '6402012203930099', noid: 'MKA-0318',
      jabatan: 'Helper Produksi', departemen: 'Produksi', klinik_pemeriksa: 'Klinik Medika Utama',
      no_sertifikat: '', no_rujukan: 'RUJ-MCU/2026/12/0001',
      catatan_follow_up: 'Tekanan darah tinggi (160/100). Lampirkan surat keterangan dokter spesialis penyakit dalam & hasil kontrol tekanan darah terbaru.',
      followup_file_url: '', followup_catatan_kontraktor: '',
      followup_count: '0',
      riwayat_json: JSON.stringify([
        { waktu: dateOffsetStr_(-3), aktor: 'Admin HSE Mitra Kontraktor A', role: 'Kontraktor', aksi: 'PENGAJUAN', catatan: 'Pengajuan MCU awal' },
        { waktu: dateOffsetStr_(-2), aktor: 'dr. Hendra Wijaya', role: 'Dokter', aksi: 'FOLLOW_UP', nomor: 'RUJ-MCU/2026/12/0001', catatan: 'Tekanan darah tinggi, wajib follow up spesialis.' }
      ])
    },
    {
      id: 'MCU-004', no_registrasi: 'MCU/2026/12/0004', tanggal_mcu: dateOffsetStr_(-1),
      title: 'MCU Pra-Kerja Driver DT', perusahaan: 'PT Mitra Kontraktor A',
      jumlah_manpower: '1', tanggal_expired: '', hasil: 'Menunggu Pemeriksaan',
      status_medis: 'Menunggu Dokter', dokter_pemeriksa: '', catatan_dokter: '', verified_at: '',
      status: 'Menunggu Verifikasi Dokter', catatan: 'Lampiran hasil lab klinik rekanan terlampir',
      creator: 'Admin HSE Mitra Kontraktor A',
      nama_karyawan: 'Bambang Susilo', nik: '6402011109920045', noid: 'MKA-0412',
      jabatan: 'Driver DT', departemen: 'Hauling', klinik_pemeriksa: 'Prodia Samarinda',
      no_sertifikat: '', no_rujukan: '',
      catatan_follow_up: '', followup_file_url: '', followup_catatan_kontraktor: '',
      followup_count: '0',
      riwayat_json: JSON.stringify([
        { waktu: dateOffsetStr_(-1), aktor: 'Admin HSE Mitra Kontraktor A', role: 'Kontraktor', aksi: 'PENGAJUAN', catatan: 'Pengajuan MCU awal untuk diverifikasi dokter' }
      ])
    }
  ]);

  // 5. Manpower
  seedBulk('Manpower', [
    { id: 'MP-001', no_registrasi: 'REG-2026-001', nama: 'Ahmad Fauzi', nik: '6402011205910001', noid: 'OWN-0101', perusahaan: 'PT Owner Utama', subcontractor: '-', departemen: 'OHSE', jabatan: 'Safety Inspector', tanggal_lahir: '1991-05-12', gol_darah: 'O', phone: '0812-5555-0101', emergency_contact: '0813-5555-0101', hasil_mcu: 'Fit to Work', status_mcu: 'Valid', expired_mcu: dateOffsetStr_(150), aktif: 'Aktif', status_pengajuan: 'Approve', catatan: 'Aktif site operasional', pelanggaran: '0' },
    { id: 'MP-002', no_registrasi: 'REG-2026-002', nama: 'Dedi Kurniawan', nik: '6402011508880002', noid: 'MKA-0214', perusahaan: 'PT Mitra Kontraktor A', subcontractor: '-', departemen: 'Produksi', jabatan: 'Operator Excavator', tanggal_lahir: '1988-08-15', gol_darah: 'A', phone: '0812-5555-0102', emergency_contact: '0813-5555-0102', hasil_mcu: 'Fit with Note', status_mcu: 'Kritis', expired_mcu: dateOffsetStr_(18), aktif: 'Aktif', status_pengajuan: 'Approve', catatan: 'Kontrol tekanan darah rutin', pelanggaran: '0' },
    { id: 'MP-003', no_registrasi: 'REG-2026-003', nama: 'Hendra Saputra', nik: '6402012203930003', noid: 'MKB-0311', perusahaan: 'PT Mitra Kontraktor B', subcontractor: '-', departemen: 'Hauling', jabatan: 'Driver DT', tanggal_lahir: '1993-03-22', gol_darah: 'B', phone: '0812-5555-0103', emergency_contact: '0813-5555-0103', hasil_mcu: 'Fit to Work', status_mcu: 'Expired', expired_mcu: dateOffsetStr_(-10), aktif: 'Aktif', status_pengajuan: 'Approve', catatan: 'Wajib MCU ulang sebelum operasi', pelanggaran: '1' },
    { id: 'MP-004', no_registrasi: 'REG-2026-004', nama: 'Rina Marlina', nik: '6402010511950004', noid: 'OWN-0108', perusahaan: 'PT Owner Utama', subcontractor: '-', departemen: 'Environment', jabatan: 'Enviro Officer', tanggal_lahir: '1995-11-05', gol_darah: 'AB', phone: '0812-5555-0104', emergency_contact: '0813-5555-0104', hasil_mcu: 'Fit to Work', status_mcu: 'Waspada', expired_mcu: dateOffsetStr_(45), aktif: 'Aktif', status_pengajuan: 'Approve', catatan: 'Monitoring kualitas air & limbah B3', pelanggaran: '0' },
    { id: 'MP-005', no_registrasi: 'REG-2025-119', nama: 'Wahyu Pratama', nik: '6402011801900005', noid: 'MKA-0402', perusahaan: 'PT Mitra Kontraktor A', subcontractor: '-', departemen: 'Maintenance', jabatan: 'Mekanik', tanggal_lahir: '1990-01-18', gol_darah: 'O', phone: '0812-5555-0105', emergency_contact: '0813-5555-0105', hasil_mcu: 'Unfit Temporary', status_mcu: 'Nonaktif', expired_mcu: '', aktif: 'Tidak aktif', status_pengajuan: 'Nonaktif', catatan: 'Resign per Q4', pelanggaran: '0' }
  ]);

  // 6. Induksi (Terhubung dengan Sertifikat MCU FIT -> syarat Mine Permit)
  seedBulk('Induksi', [
    {
      id: 'IND-001', no_registrasi: 'IND/2026/12/0001', tanggal: dateOffsetStr_(-18),
      title: 'Induksi Karyawan Baru & Keselamatan Area Kerja', perusahaan: 'PT Owner Utama',
      form_pengajuan: 'Induksi Umum', jumlah_peserta: '1', status: 'Approve',
      catatan: 'Lulus ujian induksi K3 & kelistrikan', file_url: 'https://drive.google.com/file/d/sample-ind-1/view',
      creator: 'Admin Sistem OHSE', no_sertifikat_mcu: 'CERT-MCU/2026/12/0001', mcu_id: 'MCU-001',
      nama_karyawan: 'Ahmad Fauzi', nik: '6402011205910001', noid: 'OWN-0101',
      jabatan: 'Safety Inspector', departemen: 'OHSE',
      sertifikat_induksi_url: 'https://drive.google.com/file/d/sample-ind-1/view',
      approved_by: 'OHSE Owner', approved_at: dateOffsetStr_(-18)
    },
    {
      id: 'IND-002', no_registrasi: 'IND/2026/12/0002', tanggal: dateOffsetStr_(-2),
      title: 'Induksi Umum Operator Kontraktor', perusahaan: 'PT Mitra Kontraktor A',
      form_pengajuan: 'Induksi Umum', jumlah_peserta: '1', status: 'Approve',
      catatan: 'Sertifikat induksi terlampir & disetujui', file_url: 'https://drive.google.com/file/d/sample-ind-2/view',
      creator: 'Admin HSE Mitra Kontraktor A', no_sertifikat_mcu: 'CERT-MCU/2026/12/0002', mcu_id: 'MCU-002',
      nama_karyawan: 'Dedi Kurniawan', nik: '6402011508880002', noid: 'MKA-0214',
      jabatan: 'Operator Excavator', departemen: 'Produksi',
      sertifikat_induksi_url: 'https://drive.google.com/file/d/sample-ind-2/view',
      approved_by: 'OHSE Owner', approved_at: dateOffsetStr_(-2)
    }
  ]);

  // 7. Mine Permit (Wajib MCU FIT + Induksi Approve + Pas Foto)
  seedBulk('MinePermit', [
    {
      id: 'MPM-001', no_registrasi: 'MP/2026/12/0001', tanggal: dateOffsetStr_(-17),
      noid: 'OWN-0101', nama: 'Ahmad Fauzi', nik: '6402011205910001',
      jabatan: 'Safety Inspector', departemen: 'OHSE', perusahaan: 'PT Owner Utama',
      subcontractor: '-', type_card: 'Full Access', gol_darah: 'O', phone: '0812-5555-0101',
      expired_date: dateOffsetStr_(345), status: 'Approve', catatan: 'Terbit berdasarkan MCU FIT & Induksi Approve',
      file_url: '', creator: 'OHSE Owner', no_sertifikat_mcu: 'CERT-MCU/2026/12/0001', mcu_id: 'MCU-001',
      induksi_id: 'IND-001', no_induksi: 'IND/2026/12/0001', tanggal_lahir: '1991-05-12',
      emergency_contact: '0813-5555-0101', foto_url: '', approved_by: 'OHSE Owner', approved_at: dateOffsetStr_(-17)
    },
    {
      id: 'MPM-002', no_registrasi: 'MP/2026/12/0002', tanggal: dateOffsetStr_(-1),
      noid: 'MKA-0214', nama: 'Dedi Kurniawan', nik: '6402011508880002',
      jabatan: 'Operator Excavator', departemen: 'Produksi', perusahaan: 'PT Mitra Kontraktor A',
      subcontractor: '-', type_card: 'Mining Area', gol_darah: 'A', phone: '0812-5555-0102',
      expired_date: dateOffsetStr_(360), status: 'Approve', catatan: 'Mine Permit aktif, siap pengajuan SIMPER',
      file_url: '', creator: 'Admin HSE Mitra Kontraktor A', no_sertifikat_mcu: 'CERT-MCU/2026/12/0002', mcu_id: 'MCU-002',
      induksi_id: 'IND-002', no_induksi: 'IND/2026/12/0002', tanggal_lahir: '1988-08-15',
      emergency_contact: '0813-5555-0102', foto_url: '', approved_by: 'OHSE Owner', approved_at: dateOffsetStr_(-1)
    }
  ]);

  // 8. SIMPER (Wajib Mine Permit Approve + Bukti Test Teori & Praktek)
  seedBulk('Simper', [
    {
      id: 'SMP-001', no_registrasi: 'SIMPER/2026/12/0001', tanggal: dateOffsetStr_(-15),
      noid: 'OWN-0101', nama: 'Ahmad Fauzi', nik: '6402011205910001',
      jabatan: 'Safety Inspector', departemen: 'OHSE', perusahaan: 'PT Owner Utama',
      jenis_sim: 'SIM A', simpol: '9105-6402-001122', unit_authority: 'LV 4x4 (Full)',
      expired_date: dateOffsetStr_(345), nilai_p2h: '92', nilai_praktek: '90',
      status: 'Approve', jenis_pengajuan: 'Baru', remarks: 'Lulus test teori & praktek LV 4x4',
      file_url: '', creator: 'OHSE Owner', mine_permit_id: 'MPM-001', no_mine_permit: 'MP/2026/12/0001',
      foto_url: '', bukti_teori_url: 'https://drive.google.com/file/d/sample-teori-1/view',
      bukti_praktek_url: 'https://drive.google.com/file/d/sample-praktek-1/view',
      approved_by: 'OHSE Owner', approved_at: dateOffsetStr_(-15)
    }
  ]);

  // 9. Authority
  seedBulk('Authority', [
    { id: 'AUT-001', no_registrasi: 'AUTH/OWN/2026/001', tanggal: dateOffsetStr_(-100), noid: 'OWN-0101', nama: 'Ahmad Fauzi', jabatan: 'Safety Inspector', perusahaan: 'PT Owner Utama', klasifikasi: 'Pengawas Operasional Pertama (POP)', sertifikasi: 'Sertifikat POP BNSP', expired_date: dateOffsetStr_(210), status: 'Approve', remarks: 'Berlaku nasional', creator: 'OHSE Owner' },
    { id: 'AUT-002', no_registrasi: 'AUTH/MKA/2026/004', tanggal: dateOffsetStr_(-200), noid: 'MKA-0214', nama: 'Dedi Kurniawan', jabatan: 'Operator Excavator', perusahaan: 'PT Mitra Kontraktor A', klasifikasi: 'LOTO & Working at Height', sertifikasi: 'Sertifikat LOTO Internal', expired_date: dateOffsetStr_(20), status: 'Approve', remarks: 'Jadwalkan refreshment', creator: 'Admin HSE Mitra Kontraktor A' },
    { id: 'AUT-003', no_registrasi: 'AUTH/BEP/2025/012', tanggal: dateOffsetStr_(-360), noid: 'MSC-0402', nama: 'Wahyu Pratama', jabatan: 'Mekanik', perusahaan: 'PT Mitra Support C', klasifikasi: 'Welder / Hot Work', sertifikasi: 'Sertifikat Welder 3G', expired_date: dateOffsetStr_(-8), status: 'Open', remarks: 'Expired - perlu re-sertifikasi', creator: 'OHSE Owner' }
  ]);

  // 10. Hazard Report
  seedBulk('Hazard', [
    { id: 'HZD-001', no_hazard: 'HZD/2026/12/001', tanggal: dateOffsetStr_(-5), kategori_bahaya: 'Unsafe_Condition', lokasi: 'Hauling Road KM 4', perusahaan: 'PT Mitra Kontraktor B', pelapor: 'Ahmad Fauzi', terlapor: 'Divisi Road Maintenance', level_resiko: 'Level Tinggi', deskripsi: 'Tanggul pengaman (bund wall) sisi kanan jalan hauling tergerus hujan sepanjang 15 meter.', rekomendasi: 'Perbaikan segera bund wall sesuai standar tinggi >= 1/2 diameter ban terbesar.', tindakan_perbaikan: 'Sedang pengerjaan dozer & pemasangan barricade cone.', next_approve: 'OHSE Owner', status: 'Terbuka' },
    { id: 'HZD-002', no_hazard: 'HZD/2026/12/002', tanggal: dateOffsetStr_(-10), kategori_bahaya: 'Unsafe_Action', lokasi: 'Workshop MTS', perusahaan: 'PT Mitra Kontraktor A', pelapor: 'Admin HSE Mitra Kontraktor A', terlapor: 'Tim Mekanik Shift 1', level_resiko: 'Level Sedang', deskripsi: 'Pekerja menggerinda tanpa face shield lengkap.', rekomendasi: 'Hentikan sementara, coaching APD wajib, sediakan face shield cadangan.', tindakan_perbaikan: 'Coaching selesai & APD lengkap sudah digunakan.', next_approve: 'Closed', status: 'Ditutup' },
    { id: 'HZD-003', no_hazard: 'HZD/2026/12/003', tanggal: dateOffsetStr_(-2), kategori_bahaya: 'Unsafe_Condition', lokasi: 'Stock Rom', perusahaan: 'PT Owner Utama', pelapor: 'Dedi Kurniawan', terlapor: 'Produksi ROM', level_resiko: 'Level Rendah', deskripsi: 'Rambu batas kecepatan 20 km/jam pudar terkena debu.', rekomendasi: 'Bersihkan atau ganti stiker reflektif rambu.', tindakan_perbaikan: 'Rambu baru sudah dipasang.', next_approve: 'Closed', status: 'Ditutup' }
  ]);

  // 11. Inspeksi
  seedBulk('Inspeksi', [
    { id: 'INS-001', no_inspeksi: 'INSP/2026/12/01', tanggal: dateOffsetStr_(-7), jenis_inspeksi: 'Inspeksi Tambang', lokasi: 'Pit Utara Blok B', departemen: 'Produksi', perusahaan: 'PT Mitra Kontraktor A', inspektur: 'Ahmad Fauzi', temuan: 'Terdapat genangan air di front loading yang mengurangi jarak pandang.', tindakan_perbaikan: 'Pemasangan pompa dewatering tambahan.', batas_waktu: dateOffsetStr_(3), pic: 'Budi Santoso', status: 'Terbuka' },
    { id: 'INS-002', no_inspeksi: 'INSP/2026/12/02', tanggal: dateOffsetStr_(-15), jenis_inspeksi: 'Hauling Road', lokasi: 'KM 2 - KM 8', departemen: 'Hauling', perusahaan: 'PT Mitra Kontraktor B', inspektur: 'OHSE Owner', temuan: 'Beberapa lampu penerangan simpang KM 5 redup.', tindakan_perbaikan: 'Penggantian 3 unit lampu LED solar cell selesai.', batas_waktu: dateOffsetStr_(-2), pic: 'Rudi Hartono', status: 'Ditutup' },
    { id: 'INS-003', no_inspeksi: 'INSP/2026/12/03', tanggal: dateOffsetStr_(-12), jenis_inspeksi: 'Setling Pond', lokasi: 'SP-02 Outlet', departemen: 'Environment', perusahaan: 'PT Owner Utama', inspektur: 'Rina Marlina', temuan: 'Sedimen kompartemen 1 mendekati batas pengerukan.', tindakan_perbaikan: 'Jadwalkan excavator long arm.', batas_waktu: dateOffsetStr_(-3), pic: 'Enviro Team', status: 'Terbuka' }
  ]);

  // 12. SPIP
  seedBulk('SPIP', [
    { id: 'SPP-001', no_lambung: 'DT-MKB-012', tanggal: dateOffsetStr_(-40), unit: 'Dump Truck Hauling', type_unit: 'Hino 500 FM 260 JD', perusahaan: 'PT Mitra Kontraktor B', expired_date: dateOffsetStr_(110), kondisi: 'Layak Operasi', comm_mhu: 'Lulus', comm_con: 'Lulus', aktif: 'Aktif', status: 'Approve', catatan: 'Stiker commissioning terpasang', creator: 'OHSE Owner' },
    { id: 'SPP-002', no_lambung: 'EX-MKA-005', tanggal: dateOffsetStr_(-15), unit: 'Excavator Hydraulic', type_unit: 'Komatsu PC300-8', perusahaan: 'PT Mitra Kontraktor A', expired_date: dateOffsetStr_(21), kondisi: 'Layak dengan Catatan', comm_mhu: 'Proses', comm_con: 'Lulus', aktif: 'Aktif', status: 'Proses', catatan: 'Perbaikan alarm mundur', creator: 'Admin HSE Mitra Kontraktor A' },
    { id: 'SPP-003', no_lambung: 'LV-OWN-003', tanggal: dateOffsetStr_(-200), unit: 'Light Vehicle 4x4', type_unit: 'Toyota Hilux DC', perusahaan: 'PT Owner Utama', expired_date: dateOffsetStr_(-4), kondisi: 'Perlu Re-Commissioning', comm_mhu: 'Expired', comm_con: 'Expired', aktif: 'Aktif', status: 'Approve', catatan: 'Jadwal inspeksi ulang', creator: 'OHSE Owner' }
  ]);

  // 13. Uji Kelayakan
  seedBulk('UjiKelayakan', [
    { id: 'UJI-001', no_registrasi: 'UJI/OWN/2026/001', unit: 'Mobile Crane 25T', type_merk: 'Tadano GR-250N', perusahaan: 'PT Mitra Kontraktor A', tanggal_inspeksi: dateOffsetStr_(-35), expired_date: dateOffsetStr_(330), pemeriksa: 'PJK3 Independen', status: 'Approve', remarks: 'Sertifikat layak operasi terbit', creator: 'Admin HSE Mitra Kontraktor A' },
    { id: 'UJI-002', no_registrasi: 'UJI/BEP/2026/004', unit: 'Fuel Truck 10KL', type_merk: 'Mitsubishi Fuso', perusahaan: 'PT Mitra Support C', tanggal_inspeksi: dateOffsetStr_(-10), expired_date: dateOffsetStr_(28), pemeriksa: 'Tim Teknis OHSE', status: 'Open', remarks: 'Verifikasi grounding cable', creator: 'OHSE Owner' }
  ]);

  // 14. Katalog Perilaku
  seedBulk('KatalogPerilaku', [
    { id: 'KP-01', kode: 'BBS-01', kategori: 'APD & Kesiapan Kerja', perilaku_aman: 'Menggunakan APD wajib sesuai area (helm, sepatu safety, rompi reflektif, kacamata)', contoh_berisiko: 'Tidak memakai kacamata safety saat berdebu atau menggerinda', keparahan: 'Sedang', aktivitas: 'Workshop / Perawatan', golden_rule: 'Ya', aktif: 'Aktif' },
    { id: 'KP-02', kode: 'BBS-02', kategori: 'Pengoperasian Kendaraan', perilaku_aman: 'Mematuhi batas kecepatan, sabuk pengaman terpasang, lampu menyala', contoh_berisiko: 'Overspeed di jalan hauling atau tidak memakai seatbelt', keparahan: 'Ekstrem', aktivitas: 'Hauling', golden_rule: 'Ya', aktif: 'Aktif' },
    { id: 'KP-03', kode: 'BBS-03', kategori: 'Isolasi Energi (LOTO)', perilaku_aman: 'Memasang gembok & tag LOTO pribadi sebelum perawatan unit', contoh_berisiko: 'Memperbaiki unit tanpa isolasi sumber energi', keparahan: 'Ekstrem', aktivitas: 'Workshop / Perawatan', golden_rule: 'Ya', aktif: 'Aktif' },
    { id: 'KP-04', kode: 'BBS-04', kategori: 'Pengangkatan (Lifting)', perilaku_aman: 'Tidak berada di bawah beban menggantung & menggunakan tag line', contoh_berisiko: 'Berdiri di line of fire saat lifting', keparahan: 'Tinggi', aktivitas: 'Pengangkatan', golden_rule: 'Ya', aktif: 'Aktif' }
  ]);

  // 15. Safe Behaviour
  seedBulk('SafeBehaviour', [
    { id: 'BBS-001', no_kartu: 'BBS/2026/12/001', waktu_observasi: dateOffsetStr_(-4) + ' 09:30', lokasi: 'Hauling Road KM 3', perusahaan: 'PT Mitra Kontraktor B', aktivitas: 'Hauling', jumlah_orang: '4', menit_amati: '20', observer: 'Ahmad Fauzi', anonim: 'Anonim', aman_count: '5', risiko_count: '1', persen_aman: '83', iko: '83', perilaku_dipuji: 'Driver melakukan P2H lengkap dan jaga jarak aman.', diskusi: 'Pengingat komunikasi radio channel hauling saat tikungan.', kesepakatan: 'Konsisten panggil radio di titik blind spot.', stop_work: 'Tidak', status: 'Divalidasi', tindakan_judul: 'Refreshment komunikasi radio blind spot', tindakan_tingkat: 'Sedang', tindakan_pic: 'Rudi Hartono', tindakan_batas: dateOffsetStr_(10), tindakan_status: 'Terbuka' },
    { id: 'BBS-002', no_kartu: 'BBS/2026/12/002', waktu_observasi: dateOffsetStr_(-1) + ' 14:15', lokasi: 'Pit Utara Front 2', perusahaan: 'PT Mitra Kontraktor A', aktivitas: 'Loading', jumlah_orang: '3', menit_amati: '15', observer: 'OHSE Owner', anonim: 'Dengan nama', aman_count: '6', risiko_count: '0', persen_aman: '100', iko: '100', perilaku_dipuji: 'Koordinasi klakson excavator dan DT sangat disiplin.', diskusi: 'Pertahankan komunikasi 2 arah dan posisi parkir aman.', kesepakatan: 'Dijadikan best practice P5M shift berikutnya.', stop_work: 'Tidak', status: 'Menunggu validasi', tindakan_judul: '', tindakan_tingkat: 'Rendah', tindakan_pic: '', tindakan_batas: '', tindakan_status: 'Selesai' }
  ]);

  // 16. PTW
  seedBulk('PTW', [
    { id: 'PTW-001', nomor_izin: 'PTW/HW/2026/001', kode_jenis: 'HW', nama_jenis: 'Hot Work (Pekerjaan Panas)', perusahaan: 'PT Mitra Kontraktor A', nama_pemohon: 'Budi Santoso', jabatan: 'Workshop Supervisor', pengawas: 'Dedi Kurniawan', lokasi: 'Bay 2 Workshop MTS', jumlah_pekerja: '3', deskripsi: 'Pengelasan bucket excavator PC 300.', tgl_mulai: dateOffsetStr_(0), jam_mulai: '08:00', tgl_selesai: dateOffsetStr_(1), jam_selesai: '17:00', tgl_fit_to_work: dateOffsetStr_(0), peralatan_json: '[{"nama":"Mesin Las Inverter 400A","bukti":"Layak"}]', potensi_bahaya: 'Percikan api, kebakaran, asap pengelasan.', apd: 'Welding helmet, apron kulit, sarung tangan las, sepatu safety.', link_sop: '', link_jsea: '', link_fit: '', link_sertifikat: '', status: 'Berlangsung', catatan_approval: 'Disahkan KTT' },
    { id: 'PTW-002', nomor_izin: 'PTW/WH/2026/002', kode_jenis: 'WH', nama_jenis: 'Working at Height (>1.8 m)', perusahaan: 'PT Mitra Kontraktor A', nama_pemohon: 'Admin HSE Mitra Kontraktor A', jabatan: 'HSE Admin', pengawas: 'Budi Santoso', lokasi: 'Crusher Conveyor Tower', jumlah_pekerja: '4', deskripsi: 'Penggantian roller conveyor elevasi 6 meter.', tgl_mulai: dateOffsetStr_(2), jam_mulai: '08:00', tgl_selesai: dateOffsetStr_(2), jam_selesai: '16:00', tgl_fit_to_work: dateOffsetStr_(1), peralatan_json: '[{"nama":"Full Body Harness Double Lanyard","bukti":"Terinspeksi"}]', potensi_bahaya: 'Jatuh dari ketinggian, benda jatuh.', apd: 'Full body harness, helm chinstrap, barikade area bawah.', link_sop: '', link_jsea: '', link_fit: '', link_sertifikat: '', status: 'Diajukan', catatan_approval: 'Menunggu verifikasi Owner OHSE' }
  ]);

  // 17. CTMS
  seedBulk('CTMS', [
    { id: 'CTM-001', kategori: 'SOP', no_dokumen: 'OWN-OHSE-SOP-001', nama_dokumen: 'SOP Pengelolaan Mine Permit & SIMPER', revisi: '3', tgl_persetujuan: '2026-01-15', tanggal_terbit: '2026-01-20', integrasi: 'OHS', kode_dokumen: 'Controlled Document', file_url: '', remarks: 'Berlaku untuk seluruh site', creator: 'OHSE Owner' },
    { id: 'CTM-002', kategori: 'Kebijakan', no_dokumen: 'OWN-POL-001', nama_dokumen: 'Kebijakan K3 & Lingkungan Hidup', revisi: '2', tgl_persetujuan: '2026-01-05', tanggal_terbit: '2026-01-10', integrasi: 'OHS & EMC', kode_dokumen: 'Controlled Document', file_url: '', remarks: 'Ditandatangani Direktur Utama & KTT', creator: 'OHSE Owner' },
    { id: 'CTM-003', kategori: 'Manual', no_dokumen: 'OWN-SMKP-MAN-01', nama_dokumen: 'Manual Sistem Manajemen Keselamatan Pertambangan', revisi: '1', tgl_persetujuan: '2026-02-01', tanggal_terbit: '2026-02-05', integrasi: 'OHS & EMC', kode_dokumen: 'Controlled Document', file_url: '', remarks: 'Acuan Kepdirjen 185.K/2019', creator: 'OHSE Owner' },
    { id: 'CTM-004', kategori: 'WI', no_dokumen: 'OWN-OHSE-WI-012', nama_dokumen: 'Instruksi Kerja Isolasi & LOTO', revisi: '2', tgl_persetujuan: '2026-03-10', tanggal_terbit: '2026-03-15', integrasi: 'OHS', kode_dokumen: 'Controlled Document', file_url: '', remarks: 'Wajib saat perawatan alat berat', creator: 'OHSE Owner' },
    { id: 'CTM-005', kategori: 'Forms', no_dokumen: 'OWN-OHSE-FRM-008', nama_dokumen: 'Formulir Inspeksi P2H Harian', revisi: '4', tgl_persetujuan: '2026-04-01', tanggal_terbit: '2026-04-02', integrasi: 'OHS', kode_dokumen: 'Controlled Document', file_url: '', remarks: 'Versi digital tersedia', creator: 'OHSE Owner' },
    { id: 'CTM-006', kategori: 'Distribusi Doc', no_dokumen: 'OWN-DIST-2026-01', nama_dokumen: 'Distribusi Prosedur Tanggap Darurat', revisi: '1', tgl_persetujuan: '2026-05-01', tanggal_terbit: '2026-05-03', integrasi: 'OHS & EMC', kode_dokumen: 'Controlled Document', file_url: '', remarks: 'Didistribusikan ke semua PJO', creator: 'OHSE Owner' }
  ]);

  // 18. Legal Permit
  seedBulk('LegalPermit', [
    { id: 'LEG-001', nomor_izin: '503/IUP-OP/2021/OWN', perihal: 'Izin Usaha Pertambangan Operasi Produksi', tipe_permit: 'PERIZINAN DASAR', kategori: 'Data Pokok Perusahaan', instansi_pemberi: 'Kementerian ESDM / BKPM', tgl_sah: '2021-06-10', tgl_exp: '2031-06-10', status: 'Aktif', keterangan: 'Berlaku 10 tahun', file_url: '' },
    { id: 'LEG-002', nomor_izin: '660/TPS-LB3/2024/018', perihal: 'Rincian Teknis Penyimpanan Limbah B3', tipe_permit: 'IZIN LINGKUNGAN', kategori: 'LB3', instansi_pemberi: 'DLH Kutai Kartanegara', tgl_sah: '2024-02-12', tgl_exp: dateOffsetStr_(40), status: 'Waspada', keterangan: 'Siapkan evaluasi perpanjangan', file_url: '' }
  ]);

  // 19. Kepatuhan
  seedBulk('Kepatuhan', [
    { id: 'KEP-001', kode_register: 'REG-S-001', aspek: 'Safety', jenis: 'Keputusan Dirjen', nomor_peraturan: 'Kepdirjen Minerba 185.K/37.04/DJB/2019', judul: 'Petunjuk Teknis Pelaksanaan Keselamatan Pertambangan dan Pelaksanaan, Penilaian, dan Pelaporan SMKP Minerba', tanggal_terbit: '2019-07-11', instansi: 'Ditjen Minerba ESDM', perusahaan: 'Berlaku umum', tahun_evaluasi: '2026', ruang_lingkup: 'Seluruh operasi pertambangan & kontraktor', rangkuman: 'Mengatur teknis KP, KO, serta 7 elemen SMKP Minerba.', pemenuhan: 'Comply' },
    { id: 'KEP-002', kode_register: 'REG-E-004', aspek: 'Enviro', jenis: 'Peraturan Pemerintah', nomor_peraturan: 'PP No. 22 Tahun 2021', judul: 'Penyelenggaraan Perlindungan dan Pengelolaan Lingkungan Hidup', tanggal_terbit: '2021-02-02', instansi: 'Pemerintah RI', perusahaan: 'Berlaku umum', tahun_evaluasi: '2026', ruang_lingkup: 'Air limbah, emisi udara, pengelolaan LB3', rangkuman: 'Baku mutu lingkungan dan persetujuan teknis.', pemenuhan: 'Pemenuhan tipis' }
  ]);

  // 20. Audit
  seedBulk('Audit', [
    { id: 'AUD-001', modul_audit: 'Audit Lingkungan', periode: '2026', perusahaan: 'PT Owner Utama', judul: 'Audit Ketaatan Lingkungan Semester II', tahapan: 'Evaluasi', nilai_total: '92', peringkat: 'HIJAU', temuan_open: '1', temuan_closed: '11', kelengkapan: '95%', auditor: 'Tim Audit Enviro', status: 'Selesai', catatan: 'Memenuhi baku mutu air limbah & LB3' },
    { id: 'AUD-002', modul_audit: 'Audit SMKP', periode: '2026', perusahaan: 'PT Owner Utama', judul: 'Audit Internal SMKP Minerba 7 Elemen', tahapan: 'Pelaporan', nilai_total: '84.5%', peringkat: 'Perak', temuan_open: '3', temuan_closed: '14', kelengkapan: '92%', auditor: 'Auditor SMKP Internal', status: 'Tindak Lanjut', catatan: 'Tindak lanjut minor pada Elemen 4' },
    { id: 'AUD-003', modul_audit: 'PTPKKP', periode: '2026', perusahaan: 'PT Mitra Kontraktor A', judul: 'Penilaian Tingkat Penerapan KKP', tahapan: 'Verifikasi', nilai_total: '78.2%', peringkat: 'Proaktif', temuan_open: '2', temuan_closed: '9', kelengkapan: '88%', auditor: 'OHSE Owner', status: 'Selesai', catatan: '4 indikator & 24 parameter dinilai' }
  ]);

  // 21. Kuis Live
  seedBulk('KuisLive', [
    { id: 'KUI-001', judul: 'Kuis Golden Rules & Keselamatan Hauling', topik: 'Safety Campaign Q4', jumlah_soal: '10', mode: 'Lomba 3 Babak', kode_sesi: 'OWN-8821', peserta_count: '42', status: 'Aktif' },
    { id: 'KUI-002', judul: 'Kuis Dasar SMKP Minerba', topik: 'Induksi & Refreshment', jumlah_soal: '15', mode: 'Kuis Demo', kode_sesi: 'OWN-4410', peserta_count: '28', status: 'Draft' }
  ]);

  // 22. Campaign
  seedBulk('Campaign', [
    { id: 'CMP-001', tipe: 'Content', judul: 'Kampanye Anti Fatigue & Jam Tidur Cukup', penulis: 'OHSE Owner', deskripsi: 'Pastikan tidur minimal 6-7 jam sebelum shift hauling dan laporkan jika mengantuk.', gambar_url: '', status: 'Publish', tanggal: dateOffsetStr_(-6) },
    { id: 'CMP-002', tipe: 'Article', judul: 'Pentingnya P2H Sebelum Mengoperasikan Unit Tambang', penulis: 'Tim OHSE', deskripsi: 'Pemeriksaan Perawatan Harian (P2H) mendeteksi dini potensi kerusakan rem, ban, dan sistem kemudi sebelum masuk jalan tambang.', gambar_url: '', status: 'Publish', tanggal: dateOffsetStr_(-3) }
  ]);

  // 23. Aktivitas
  seedBulk('Aktivitas', [
    { id: 'AKT-001', tipe: 'Field Break', nama: 'OHSE Owner', judul: 'Update Kondisi Jalan Hauling Pasca Hujan', tgl_mulai: dateOffsetStr_(0), tgl_selesai: dateOffsetStr_(0), jumlah_hari: '1', keterangan: 'Slippery di KM 4-6, seluruh unit harap kurangi kecepatan maksimal 30 km/jam.', pelapor: 'Ahmad Fauzi', status: 'Belum Dibaca', tindak_lanjut: 'Penebaran agregat oleh Road Maintenance' },
    { id: 'AKT-002', tipe: 'Cuti Tahunan', nama: 'Dedi Kurniawan', judul: 'Pengajuan Cuti Roster Reguler', tgl_mulai: dateOffsetStr_(7), tgl_selesai: dateOffsetStr_(14), jumlah_hari: '7', keterangan: 'Cuti lapangan periode Q4', pelapor: 'Dedi Kurniawan', status: 'Menunggu Approval', tindak_lanjut: 'Review PJO & OHSE' }
  ]);

  // 24. Audit Log
  seedBulk('AuditLog', [
    { id: 'LOG-001', waktu: nowStr, user_email: 'system', user_role: 'System', modul: 'Administrasi Sistem', aksi: 'INIT_DB', ringkasan: "Inisialisasi database 25 tabel & 4 role akun (Admin, Owner, Dokter, Kontraktor)" },
    { id: 'LOG-002', waktu: nowStr, user_email: 'kontraktor@ohseportal.id', user_role: 'Kontraktor', modul: 'MCU', aksi: 'CREATE', ringkasan: 'Pengajuan MCU/MKA/2026/014 menunggu verifikasi dokter' },
    { id: 'LOG-003', waktu: nowStr, user_email: 'dokter@ohseportal.id', user_role: 'Dokter', modul: 'MCU', aksi: 'DOCTOR_VERIFY', ringkasan: 'Verifikasi medis MCU/MKA/2026/018 -> Fit with Note (Verified Medis)' }
  ]);
}


// >>>>>>>>>> Auth.gs <<<<<<<<<<

/**
 * ============================================================================
 * D'BEST — Autentikasi, Captcha, Session & 4-Role RBAC Guard
 * File: Auth.gs
 * ============================================================================
 * Role yang didukung:
 *  - Admin      : Pengaturan Nama & Logo, Log Aktivitas, Administrasi Sistem,
 *                 Manajemen Akun, Edit Profile, F.A.Q, Contact, + akses penuh.
 *  - Owner      : Input data operasional OHSE & Approval pengajuan semua perusahaan.
 *  - Dokter     : Verifikasi hasil Medical Check Up (MCU) & status medis Manpower.
 *  - Kontraktor : Terbatas hanya pada pengelolaan pengajuan milik perusahaannya.
 */

const AUTH_SESSION_TTL_SEC = 21600; // 6 jam

/**
 * Normalisasi role agar kompatibel dengan data lama ("Administrator" -> "Admin", "User" -> "Kontraktor")
 */
function normalizeRole_(role) {
  const r = String(role || '').trim().toLowerCase();
  if (r === 'admin' || r === 'administrator') return 'Admin';
  if (r === 'owner' || r === 'ohse') return 'Owner';
  if (r === 'dokter' || r === 'doctor') return 'Dokter';
  return 'Kontraktor';
}

function hashPassword_(plainText, salt) {
  const raw = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(salt || '') + '::' + String(plainText || ''),
    Utilities.Charset.UTF_8
  );
  return raw.map(function (b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function apiGenerateCaptcha() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  const captchaId = Utilities.getUuid();
  CacheService.getScriptCache().put('CAP_' + captchaId, code, 300);
  return { captchaId: captchaId, code: code };
}

function apiLogin(payload) {
  ensureSchema(getSpreadsheet());
  const usersCheck = dbReadAll('Users');
  if (usersCheck.length === 0) {
    setupDatabase(false);
  }

  const email = String((payload && payload.email) || '').trim().toLowerCase();
  const password = String((payload && payload.password) || '');
  const captchaId = String((payload && payload.captchaId) || '');
  const captchaInput = String((payload && payload.captchaCode) || '').trim().toUpperCase();

  if (!email || !password) {
    return { success: false, message: 'Email dan kata sandi wajib diisi.' };
  }

  const cache = CacheService.getScriptCache();
  const expectedCaptcha = cache.get('CAP_' + captchaId);
  cache.remove('CAP_' + captchaId);
  if (!expectedCaptcha || expectedCaptcha !== captchaInput) {
    return { success: false, message: 'Kode captcha tidak sesuai atau sudah kedaluwarsa.' };
  }

  const users = dbReadAll('Users');
  const found = users.find(function (u) {
    return String(u.email).trim().toLowerCase() === email;
  });

  if (!found) {
    return { success: false, message: 'Akun email tidak terdaftar di sistem.' };
  }
  if (String(found.status).toLowerCase() !== 'aktif') {
    return { success: false, message: 'Akun Anda belum aktif. Hubungi Administrator.' };
  }

  const computedHash = hashPassword_(password, found.salt);
  if (computedHash !== found.password_hash) {
    return { success: false, message: 'Kata sandi salah. Silakan periksa kembali.' };
  }

  const role = normalizeRole_(found.role);
  const token = Utilities.getUuid();
  const sessionUser = {
    id: found.id,
    nama: found.nama,
    email: found.email,
    role: role,
    perusahaan: found.perusahaan,
    departemen: found.departemen,
    jabatan: found.jabatan,
    phone: found.phone,
    email_pjo: found.email_pjo
  };
  cache.put('SES_' + token, JSON.stringify(sessionUser), AUTH_SESSION_TTL_SEC);
  writeAuditLog(found.email, role, 'Auth', 'LOGIN', 'Login berhasil (' + role + ')');

  return {
    success: true,
    token: token,
    user: sessionUser
  };
}

function requireSession_(token) {
  if (!token) {
    throw new Error('AUTH_EXPIRED: Sesi tidak ditemukan. Silakan login kembali.');
  }
  const raw = CacheService.getScriptCache().get('SES_' + token);
  if (!raw) {
    throw new Error('AUTH_EXPIRED: Sesi Anda telah berakhir. Silakan login kembali.');
  }
  const user = JSON.parse(raw);
  user.role = normalizeRole_(user.role);
  return user;
}

function requireRoles_(token, allowedRoles) {
  const user = requireSession_(token);
  if (allowedRoles.indexOf(user.role) === -1) {
    throw new Error('AKSES DITOLAK: Fitur ini hanya dapat diakses oleh role ' + allowedRoles.join(' / ') + '.');
  }
  return user;
}

function apiCheckSession(token) {
  if (!token) return { authenticated: false };
  const raw = CacheService.getScriptCache().get('SES_' + token);
  if (!raw) return { authenticated: false };
  const u = JSON.parse(raw);
  u.role = normalizeRole_(u.role);
  return { authenticated: true, user: u };
}

function apiLogout(token) {
  if (token) {
    const cache = CacheService.getScriptCache();
    const raw = cache.get('SES_' + token);
    if (raw) {
      try {
        const u = JSON.parse(raw);
        writeAuditLog(u.email, u.role, 'Auth', 'LOGOUT', 'Pengguna keluar dari sistem');
      } catch (e) {}
    }
    cache.remove('SES_' + token);
  }
  return { success: true };
}

/**
 * Tambah akun pengguna baru (KHUSUS ROLE ADMIN)
 */
function apiCreateUser(token, data) {
  const actor = requireRoles_(token, ['Admin']);
  const users = dbReadAll('Users');
  const email = String(data.email || '').trim().toLowerCase();
  if (!email || !data.nama) {
    throw new Error('Nama akun dan email wajib diisi.');
  }
  if (users.some(function (u) { return String(u.email).toLowerCase() === email; })) {
    throw new Error('Email sudah terdaftar: ' + email);
  }
  const salt = Utilities.getUuid().substring(0, 12);
  const plainPass = String(data.password || 'Dbest2026!');
  const cleanRole = normalizeRole_(data.role || 'Kontraktor');
  const rec = dbInsert('Users', {
    nama: data.nama,
    email: email,
    password_hash: hashPassword_(plainPass, salt),
    salt: salt,
    role: cleanRole,
    perusahaan: data.perusahaan || 'PT Owner Utama',
    email_pjo: data.email_pjo || '',
    departemen: data.departemen || 'OHSE',
    jabatan: data.jabatan || '',
    phone: data.phone || '',
    status: data.status || 'Aktif'
  });
  writeAuditLog(actor.email, actor.role, 'Master Account', 'CREATE', 'Menambah akun ' + email + ' (' + cleanRole + ')');
  delete rec.password_hash;
  delete rec.salt;
  return { success: true, record: rec };
}

/**
 * Update profil (KHUSUS ROLE ADMIN sesuai aturan akses)
 */
function apiUpdateProfile(token, payload) {
  const actor = requireRoles_(token, ['Admin']);
  const updates = {
    nama: payload.nama || actor.nama,
    departemen: payload.departemen || actor.departemen,
    jabatan: payload.jabatan || actor.jabatan,
    phone: payload.phone || actor.phone,
    email_pjo: payload.email_pjo || actor.email_pjo
  };
  const updated = dbUpdate('Users', actor.id, updates);
  const sessionUser = Object.assign({}, actor, updates);
  CacheService.getScriptCache().put('SES_' + token, JSON.stringify(sessionUser), AUTH_SESSION_TTL_SEC);
  writeAuditLog(actor.email, actor.role, 'Profile', 'UPDATE', 'Memperbarui profil Admin');
  return { success: true, user: sessionUser, updatedId: updated.id };
}

/**
 * Ubah password (KHUSUS ROLE ADMIN di halaman Profile)
 */
function apiChangePassword(token, payload) {
  const actor = requireRoles_(token, ['Admin']);
  const users = dbReadAll('Users');
  const me = users.find(function (u) { return u.id === actor.id; });
  if (!me) throw new Error('Akun tidak ditemukan.');

  const oldHash = hashPassword_(payload.oldPassword, me.salt);
  if (oldHash !== me.password_hash) {
    return { success: false, message: 'Kata sandi lama tidak sesuai.' };
  }
  if (!payload.newPassword || String(payload.newPassword).length < 6) {
    return { success: false, message: 'Kata sandi baru minimal 6 karakter.' };
  }
  const newSalt = Utilities.getUuid().substring(0, 12);
  dbUpdate('Users', actor.id, {
    salt: newSalt,
    password_hash: hashPassword_(payload.newPassword, newSalt)
  });
  writeAuditLog(actor.email, actor.role, 'Profile', 'CHANGE_PASSWORD', 'Kata sandi Admin diperbarui');
  return { success: true, message: 'Kata sandi berhasil diubah.' };
}


// >>>>>>>>>> Code.gs <<<<<<<<<<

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


