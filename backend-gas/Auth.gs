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
    perusahaan: data.perusahaan || 'PT Cemerlang Asa Mandiri',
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
