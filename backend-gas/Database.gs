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
