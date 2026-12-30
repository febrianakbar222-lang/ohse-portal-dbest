/* ============================================================================
 * D'BEST — SPA Frontend Controller (Landing + Branding + 4-Role RBAC + MCU Dokter)
 * File: Scripts.html
 * ============================================================================ */

const DEFAULT_SVG_LOGO = `<svg width="32" height="32" viewBox="0 0 40 40" fill="none" aria-label="Logo Aplikasi">
  <path d="M20 4C23.5 4 27 8.5 32.5 18.5C36 25 35.5 31 30.5 33.5C25.5 36 14.5 36 9.5 33.5C4.5 31 4 25 7.5 18.5C13 8.5 16.5 4 20 4Z" fill="#0f2957"/>
  <path d="M20 7.5C22.8 7.5 25.5 11.2 29.8 19.2C32.4 24 31.8 28.4 27.8 30.4C24.5 32 18.5 32.2 15.5 30.5L26 24.5L18.5 11.5L20 7.5Z" fill="#dc2626"/>
  <path d="M18.2 12.2L10.4 25.8C9.2 28 10.6 30.4 13.5 31.3L24.5 25L18.2 12.2Z" fill="#f97316"/>
  <circle cx="20" cy="23" r="4.5" fill="#ffffff"/>
</svg>`;

const APP = {
  token: sessionStorage.getItem('dbest_token') || '',
  user: null,
  settings: {
    app_name: 'OHSE Portal',
    company_name: '',
    app_tagline: 'Periksa. Laporkan. Pulang selamat.',
    app_subtitle: 'Platform digital terpadu OHSE pertambangan untuk mengelola MCU, verifikasi medis dokter, Induksi, Mine Permit, SIMPER, SPIP, Hazard Report, Safe Behaviour, PTW, dan Audit SMKP.',
    hero_badge: 'OHSE Digital Platform • V3.2',
    logo_url: '',
    footer_text: '© Copyright OHSE Portal',
    contact_email: 'ohse@perusahaan.co.id',
    contact_phone: '+62 541 000 0000',
    contact_address: 'Site Operasional',
    faq_json: '[]'
  },
  captchaId: '',
  captchaCode: '',
  currentRoute: 'dashboard',
  currentParams: {},
  dashboardCache: null,
  moduleDataCache: [],
  logsCache: [],
  companiesCache: [],
  charts: [],
  editingSheet: null,
  editingId: null,
  editingRoute: null,
  verifyingMcuId: null,
  activeFilters: { q: '', company: '', zone: 'all', status: '', startDate: '', endDate: '', role: '', modul: '' }
};

/* ============================================================================
 * 1. CORE HELPERS, BRANDING & RBAC
 * ============================================================================ */
function esc(v) {
  return String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getRole() {
  return (APP.user && APP.user.role) ? APP.user.role : 'Kontraktor';
}

function isRole(...roles) {
  return roles.includes(getRole());
}

const ADMIN_ONLY_ROUTES = ['app_settings', 'log_aktivitas', 'admin_sistem', 'accounts', 'aturan_audit', 'myprofile', 'faq', 'contact'];
const DOCTOR_ALLOWED_ROUTES = ['dashboard', 'verifikasi_mcu', 'mcu', 'manpower', 'monitoring'];
const CONTRACTOR_ALLOWED_ROUTES = [
  'dashboard', 'mcu', 'manpower', 'induksi', 'permit', 'simper', 'authority',
  'hazard', 'spip', 'uji', 'penambahan_simper', 'perpanjangan_permit',
  'perpanjangan_simper', 'monitoring', 'ptw'
];

function canAccessRoute(route) {
  const role = getRole();
  if (role === 'Admin') return true;
  if (ADMIN_ONLY_ROUTES.includes(route)) return false;
  if (role === 'Dokter') return DOCTOR_ALLOWED_ROUTES.includes(route);
  if (role === 'Kontraktor') return CONTRACTOR_ALLOWED_ROUTES.includes(route);
  if (role === 'Owner') return route !== 'verifikasi_mcu';
  return false;
}

function applyAppBranding(settings) {
  if (settings) APP.settings = Object.assign({}, APP.settings, settings);
  const s = APP.settings;
  const appName = (s.app_name || 'OHSE Portal').trim();
  const compName = (s.company_name || '').trim();
  document.title = compName ? (appName + ' | ' + compName) : appName;

  const logoHtml = (s.logo_url && s.logo_url.trim())
    ? `<img src="${esc(s.logo_url.trim())}" alt="${esc(appName)}" class="brand-logo-img" onerror="this.outerHTML=DEFAULT_SVG_LOGO">`
    : DEFAULT_SVG_LOGO;

  document.querySelectorAll('.dyn-brand-logo').forEach(el => { el.innerHTML = logoHtml; });
  document.querySelectorAll('.dyn-app-name').forEach(el => { el.textContent = appName; });
  document.querySelectorAll('.dyn-company-name').forEach(el => { el.textContent = compName; });
  document.querySelectorAll('.dyn-company-sep').forEach(el => { el.style.display = compName ? '' : 'none'; });
  document.querySelectorAll('.dyn-app-tagline').forEach(el => { el.textContent = s.app_tagline || 'Periksa. Laporkan. Pulang selamat.'; });
  document.querySelectorAll('.dyn-app-subtitle').forEach(el => { el.textContent = s.app_subtitle || ''; });
  document.querySelectorAll('.dyn-hero-badge').forEach(el => { el.textContent = s.hero_badge || 'OHSE Digital Platform'; });
  document.querySelectorAll('.dyn-footer-text').forEach(el => {
    el.textContent = (s.footer_text && s.footer_text.trim())
      ? s.footer_text
      : ('© Copyright ' + appName + (compName ? (' · ' + compName) : ''));
  });
  document.querySelectorAll('.dyn-contact-email').forEach(el => { el.textContent = s.contact_email || ''; });
  document.querySelectorAll('.dyn-contact-phone').forEach(el => { el.textContent = s.contact_phone || ''; });
  document.querySelectorAll('.dyn-contact-address').forEach(el => { el.textContent = s.contact_address || ''; });
}

function applyRoleUI() {
  const role = getRole();
  document.querySelectorAll('[data-roles]').forEach(el => {
    const allowed = String(el.getAttribute('data-roles') || '').split(',').map(x => x.trim());
    if (allowed.includes(role)) {
      el.classList.remove('d-none-strict');
    } else {
      el.classList.add('d-none-strict');
    }
  });

  const histLabel = document.getElementById('lbl-nav-history');
  if (histLabel) {
    histLabel.textContent = role === 'Kontraktor' ? 'PENGAJUAN SAYA' : (role === 'Dokter' ? 'DATA MEDIS & MCU' : 'HISTORY & PENGAJUAN');
  }

  const sbBadge = document.getElementById('sb-role-badge');
  if (sbBadge) {
    sbBadge.textContent = role;
    sbBadge.className = 'badge rounded-pill role-pill-' + role;
  }
  const ddRole = document.getElementById('dd-user-role');
  if (ddRole) {
    ddRole.textContent = role;
    ddRole.className = 'badge rounded-pill px-3 role-pill-' + role;
  }
}

function showLoader(msg) {
  const el = document.getElementById('global-loader');
  document.getElementById('loader-text').textContent = msg || 'Memuat data...';
  el.classList.remove('d-none-strict');
}

function hideLoader() {
  document.getElementById('global-loader').classList.add('d-none-strict');
}

async function gasCall(fnName, ...args) {
  let action = '';
  let token = '';
  let payload = {};

  switch (fnName) {
    case 'apiGetPublicConfig':
      action = 'publicConfig'; break;
    case 'apiGenerateCaptcha':
      action = 'generateCaptcha'; break;
    case 'apiLogin':
      action = 'login'; payload = args[0] || {}; break;
    case 'apiCheckSession':
      action = 'checkSession'; token = args[0] || ''; break;
    case 'apiLogout':
      action = 'logout'; token = args[0] || ''; break;
    case 'apiGetDashboard':
      action = 'getDashboard'; token = args[0] || ''; break;
    case 'apiGetModuleData':
      action = 'getModuleData'; token = args[0] || '';
      payload = { sheetName: args[1], filterOpts: args[2] || null }; break;
    case 'apiSaveRecord':
      action = 'saveRecord'; token = args[0] || '';
      payload = { sheetName: args[1], data: args[2] || {} }; break;
    case 'apiDeleteRecord':
      action = 'deleteRecord'; token = args[0] || '';
      payload = { sheetName: args[1], id: args[2] }; break;
    case 'apiUpdateStatus':
      action = 'updateStatus'; token = args[0] || '';
      payload = { sheetName: args[1], id: args[2], newStatus: args[3], catatan: args[4] }; break;
    case 'apiDoctorVerifyMcu':
      action = 'doctorVerifyMcu'; token = args[0] || '';
      payload = { id: args[1], data: args[2] || {} }; break;
    case 'apiSyncPermitFromMcu':
      action = 'syncPermitFromMcu'; token = args[0] || ''; break;
    case 'apiUploadAttachment':
      action = 'uploadAttachment'; token = args[0] || '';
      payload = { fileName: args[1], mimeType: args[2], base64Data: args[3] }; break;
    case 'apiSaveAppSettings':
      action = 'saveAppSettings'; token = args[0] || '';
      payload = args[1] || {}; break;
    case 'apiUploadLogo':
      action = 'uploadLogo'; token = args[0] || '';
      payload = { fileName: args[1], mimeType: args[2], base64Data: args[3] }; break;
    case 'apiGetActivityLogs':
      action = 'getActivityLogs'; token = args[0] || ''; break;
    case 'apiGetSystemInfo':
      action = 'getSystemInfo'; token = args[0] || ''; break;
    case 'apiRunSetupDatabase':
      action = 'runSetupDatabase'; token = args[0] || '';
      payload = { forceReseed: !!args[1] }; break;
    case 'apiUpdateProfile':
      action = 'updateProfile'; token = args[0] || '';
      payload = args[1] || {}; break;
    case 'apiChangePassword':
      action = 'changePassword'; token = args[0] || '';
      payload = args[1] || {}; break;
    default:
      throw new Error('Fungsi API tidak dikenali: ' + fnName);
  }

  const cfg = window.APP_CONFIG || {};
  const useDirect = Boolean(cfg.DIRECT_GAS_URL && cfg.DIRECT_GAS_URL.trim());
  const endpoint = useDirect ? cfg.DIRECT_GAS_URL.trim() : (cfg.API_ENDPOINT || '/api/gas');

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': useDirect ? 'text/plain;charset=utf-8' : 'application/json' },
    body: JSON.stringify({ action, token, payload })
  });

  const json = await resp.json().catch(() => null);
  if (!json) {
    throw new Error('Server mengembalikan respons tidak valid (HTTP ' + resp.status + ').');
  }
  if (!json.ok) {
    const msg = json.error || 'Terjadi kesalahan pada backend Google Apps Script.';
    if (json.code === 'AUTH_EXPIRED' || msg.indexOf('AUTH_EXPIRED') !== -1) {
      APP.token = '';
      sessionStorage.removeItem('dbest_token');
      showLoginScreen();
    }
    throw new Error(msg);
  }
  return json.data;
}

function destroyCharts() {
  APP.charts.forEach(c => { try { c.destroy(); } catch (e) {} });
  APP.charts = [];
}

function toggleSidebar() { document.body.classList.toggle('toggle-sidebar'); }

function statusBadge(status) {
  const s = String(status || '-');
  const l = s.toLowerCase();
  let cls = 'bg-secondary-subtle text-secondary';
  if (['approve', 'aktif', 'ditutup', 'closed', 'selesai', 'divalidasi', 'publish', 'comply', 'emas', 'hijau', 'proaktif', 'resilient', 'disahkan ktt', 'verified medis', 'fit to work'].includes(l)) {
    cls = 'bg-success-subtle text-success';
  } else if (['open', 'proses', 'menunggu validasi', 'menunggu approval', 'menunggu approval owner', 'diajukan', 'disetujui ohse', 'berlangsung', 'biru', 'terencana', 'tindak lanjut'].includes(l)) {
    cls = 'bg-primary-subtle text-primary';
  } else if (['menunggu dokter', 'menunggu pemeriksaan', 'waspada', 'pemenuhan tipis', 'draft', 'dikembalikan', 'perak', 'reaktif', 'belum dibaca', 'fit with note'].includes(l)) {
    cls = 'bg-warning-subtle text-dark';
  } else if (['reject', 'ditolak', 'expired', 'tidak aktif', 'nonaktif', 'not comply', 'merah', 'hitam', 'terbuka', 'dibatalkan', 'dasar', 'rujukan / perlu tindak lanjut', 'perlu rujukan / unfit', 'unfit temporary', 'unfit permanent'].includes(l)) {
    cls = 'bg-danger-subtle text-danger';
  }
  return `<span class="badge rounded-pill ${cls} px-2 py-1 fw-semibold">${esc(s)}</span>`;
}

function zoneBadge(zone, label) {
  const map = {
    expired: 'bg-danger text-white',
    kritis: 'bg-orange text-white',
    waspada: 'bg-warning text-dark',
    aman: 'bg-success text-white',
    kosong: 'bg-secondary-subtle text-secondary'
  };
  return `<span class="badge rounded-pill ${map[zone] || map.kosong}">${esc(label || zone || '-')}</span>`;
}

function aspectBadge(aspek) {
  const map = { Umum: 'U', Safety: 'S', Health: 'H', Enviro: 'E' };
  return `<span class="badge bg-light text-dark border fw-bold">${map[aspek] || '?'}</span> <span class="small text-muted">${esc(aspek)}</span>`;
}

function riskBadge(risk) {
  const l = String(risk || '').toLowerCase();
  if (l.includes('ekstrem') || l.includes('tinggi')) return `<span class="badge bg-danger">${esc(risk)}</span>`;
  if (l.includes('sedang')) return `<span class="badge bg-warning text-dark">${esc(risk)}</span>`;
  return `<span class="badge bg-info text-dark">${esc(risk || '-')}</span>`;
}

/* ============================================================================
 * 2. SCREEN SWITCHING (LANDING <-> LOGIN <-> APP SHELL) & AUTH
 * ============================================================================ */
function showLandingScreen() {
  destroyCharts();
  document.getElementById('app-shell').classList.add('d-none-strict');
  document.getElementById('login-screen').classList.add('d-none-strict');
  document.getElementById('landing-screen').classList.remove('d-none-strict');
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function showLoginScreen() {
  destroyCharts();
  document.getElementById('landing-screen').classList.add('d-none-strict');
  document.getElementById('app-shell').classList.add('d-none-strict');
  document.getElementById('login-screen').classList.remove('d-none-strict');
  document.getElementById('login-password').value = '';
  document.getElementById('login-captcha').value = '';
  refreshCaptcha();
}

function showAppShell() {
  document.getElementById('landing-screen').classList.add('d-none-strict');
  document.getElementById('login-screen').classList.add('d-none-strict');
  document.getElementById('app-shell').classList.remove('d-none-strict');
  if (APP.user) {
    const initials = (APP.user.nama || 'US').split(' ').map(s => s[0]).join('').substring(0, 2).toUpperCase();
    document.getElementById('hdr-avatar-initials').textContent = initials;
    document.getElementById('hdr-user-name').textContent = APP.user.nama;
    document.getElementById('dd-user-name').textContent = APP.user.nama;
    document.getElementById('dd-user-company').textContent = APP.user.perusahaan || '';
    applyRoleUI();
  }
}

function drawCaptcha(code) {
  const canvas = document.getElementById('captcha-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#e8eef9';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = 'rgba(15,41,87,0.22)';
    ctx.beginPath();
    ctx.moveTo(Math.random() * canvas.width, Math.random() * canvas.height);
    ctx.lineTo(Math.random() * canvas.width, Math.random() * canvas.height);
    ctx.stroke();
  }
  ctx.font = '700 20px "IBM Plex Sans", monospace';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < code.length; i++) {
    ctx.save();
    ctx.translate(14 + i * 20, 19);
    ctx.rotate((Math.random() - 0.5) * 0.35);
    ctx.fillStyle = i % 2 === 0 ? '#0f2957' : '#1d4ed8';
    ctx.fillText(code[i], 0, 0);
    ctx.restore();
  }
}

async function refreshCaptcha() {
  try {
    const res = await gasCall('apiGenerateCaptcha');
    APP.captchaId = res.captchaId;
    APP.captchaCode = res.code;
    drawCaptcha(res.code);
  } catch (e) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let c = '';
    for (let i = 0; i < 4; i++) c += chars[Math.floor(Math.random() * chars.length)];
    APP.captchaCode = c;
    drawCaptcha(c);
  }
}

function toggleLoginPassword() {
  const inp = document.getElementById('login-password');
  const ic = document.getElementById('toggle-pass-icon');
  if (inp.type === 'password') { inp.type = 'text'; ic.className = 'bi bi-eye-slash'; }
  else { inp.type = 'password'; ic.className = 'bi bi-eye'; }
}

function showForgotPasswordInfo() {
  Swal.fire({
    icon: 'info',
    title: 'Reset Kata Sandi',
    text: 'Silakan hubungi Administrator sistem (' + (APP.settings.contact_email || 'Admin') + ') untuk reset kata sandi akun Anda.'
  });
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const captchaCode = document.getElementById('login-captcha').value.trim().toUpperCase();

  showLoader('Memverifikasi akun...');
  try {
    const res = await gasCall('apiLogin', { email, password, captchaId: APP.captchaId, captchaCode });
    hideLoader();
    if (!res.success) {
      Swal.fire({ icon: 'error', title: 'Gagal Masuk', text: res.message });
      document.getElementById('login-captcha').value = '';
      refreshCaptcha();
      return;
    }
    APP.token = res.token;
    APP.user = res.user;
    sessionStorage.setItem('dbest_token', res.token);
    showAppShell();
    navigate('dashboard');
  } catch (err) {
    hideLoader();
    Swal.fire({ icon: 'error', title: 'Kesalahan Koneksi', text: err.message });
    refreshCaptcha();
  }
}

async function handleLogout() {
  const confirm = await Swal.fire({
    icon: 'question', title: 'Keluar dari Aplikasi?', text: 'Anda akan kembali ke Landing Page.',
    showCancelButton: true, confirmButtonText: 'Ya, Keluar', cancelButtonText: 'Batal'
  });
  if (!confirm.isConfirmed) return;
  try { await gasCall('apiLogout', APP.token); } catch (e) {}
  APP.token = '';
  APP.user = null;
  sessionStorage.removeItem('dbest_token');
  showLandingScreen();
}

/* ============================================================================
 * 3. MODULE CONFIGURATIONS
 * ============================================================================ */
const COMPANIES_DEFAULT = [
  'PT Cemerlang Asa Mandiri', 'PT Mitra Tambang Sejahtera',
  'PT Kalimantan Hauling Mandiri', 'PT Borneo Energi Perkasa', 'PT Nusantara Geoteknik Solusi'
];

function getCompanyOptions() {
  if (isRole('Kontraktor') && APP.user && APP.user.perusahaan) return [APP.user.perusahaan];
  return APP.companiesCache.length ? APP.companiesCache : COMPANIES_DEFAULT;
}

const MODULE_CONFIGS = {
  mcu: {
    title: 'Medical Check Up (MCU)', breadcrumb: 'History / MCU', sheet: 'MCU',
    hasApproval: true, hasCompanyFilter: true, hasDateFilter: true, dateCol: 'tanggal_mcu', hasDoctorAction: true,
    columns: [
      { key: 'tanggal_mcu', label: 'Date MCU' },
      { key: 'no_registrasi', label: 'Registrasi' },
      { key: 'title', label: 'Title' },
      { key: 'perusahaan', label: 'Perusahaan' },
      { key: 'hasil', label: 'Hasil Medis', type: 'status' },
      { key: 'status_medis', label: 'Verifikasi Dokter', type: 'status' },
      { key: 'status', label: 'Status Final', type: 'status' }
    ],
    fields: [
      { key: 'no_registrasi', label: 'No Registrasi MCU', required: true, placeholder: 'MCU/MTS/2026/020' },
      { key: 'tanggal_mcu', label: 'Tanggal MCU', type: 'date', required: true },
      { key: 'title', label: 'Judul Pengajuan MCU', required: true },
      { key: 'perusahaan', label: 'Perusahaan', type: 'company', required: true },
      { key: 'jumlah_manpower', label: 'Jumlah Manpower', type: 'number', defaultValue: '1' },
      { key: 'tanggal_expired', label: 'Estimasi Expired MCU', type: 'date' },
      { key: 'catatan', label: 'Catatan Pengajuan', type: 'textarea' },
      { key: 'file_url', label: 'Lampiran Hasil Lab / MCU (PDF/Foto)', type: 'file' }
    ]
  },

  manpower: {
    title: 'Data Karyawan (Manpower)', breadcrumb: 'History / Data Karyawan', sheet: 'Manpower',
    hasZoneCards: true, hasCompanyFilter: true,
    columns: [
      { key: 'no_registrasi', label: 'No Registrasi' },
      { key: 'nama', label: 'Nama Employee' },
      { key: 'noid', label: 'Noid' },
      { key: 'perusahaan', label: 'Perusahaan' },
      { key: 'departemen', label: 'Departemen' },
      { key: 'hasil_mcu', label: 'Hasil MCU', type: 'status' },
      { key: 'expired_mcu', label: 'Masa Berlaku MCU', type: 'expiry' },
      { key: 'aktif', label: 'Karyawan', type: 'status' }
    ],
    fields: [
      { key: 'no_registrasi', label: 'No Registrasi', required: true },
      { key: 'nama', label: 'Nama Lengkap', required: true },
      { key: 'nik', label: 'NIK (KTP)' },
      { key: 'noid', label: 'Nomor ID (Noid)', required: true },
      { key: 'perusahaan', label: 'Perusahaan', type: 'company', required: true },
      { key: 'subcontractor', label: 'Subcontractor' },
      { key: 'departemen', label: 'Departemen' },
      { key: 'jabatan', label: 'Jabatan' },
      { key: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date' },
      { key: 'gol_darah', label: 'Golongan Darah', type: 'select', options: ['A', 'B', 'AB', 'O', '-'] },
      { key: 'phone', label: 'No HP' },
      { key: 'emergency_contact', label: 'Kontak Darurat' },
      { key: 'hasil_mcu', label: 'Hasil MCU', type: 'select', options: ['Fit to Work', 'Fit with Note', 'Unfit Temporary'] },
      { key: 'expired_mcu', label: 'Expired MCU', type: 'date' },
      { key: 'aktif', label: 'Status Karyawan', type: 'select', options: ['Aktif', 'Tidak aktif'], defaultValue: 'Aktif' },
      { key: 'catatan', label: 'Catatan', type: 'textarea' }
    ]
  },

  induksi: {
    title: 'Induction', breadcrumb: 'History / Induction', sheet: 'Induksi',
    hasApproval: true, hasCompanyFilter: true, hasDateFilter: true, dateCol: 'tanggal',
    columns: [
      { key: 'tanggal', label: 'Tanggal' },
      { key: 'no_registrasi', label: 'No Registrasi' },
      { key: 'title', label: 'Title' },
      { key: 'perusahaan', label: 'Perusahaan' },
      { key: 'form_pengajuan', label: 'Form Pengajuan' },
      { key: 'jumlah_peserta', label: 'Peserta' },
      { key: 'status', label: 'Status', type: 'status' },
      { key: 'creator', label: 'Creator' }
    ],
    fields: [
      { key: 'no_registrasi', label: 'No Registrasi Induksi', required: true },
      { key: 'tanggal', label: 'Tanggal Induksi', type: 'date', required: true },
      { key: 'title', label: 'Judul Induksi', required: true },
      { key: 'perusahaan', label: 'Perusahaan', type: 'company', required: true },
      { key: 'form_pengajuan', label: 'Jenis Pengajuan', type: 'select', options: ['Induksi Umum', 'Re-Induction', 'Induksi Visitor', 'Induksi Khusus'] },
      { key: 'jumlah_peserta', label: 'Jumlah Peserta', type: 'number', defaultValue: '1' },
      { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Approve', 'Reject'], defaultValue: 'Open', ownerOnly: true },
      { key: 'catatan', label: 'Catatan', type: 'textarea' },
      { key: 'file_url', label: 'Lampiran Daftar Hadir', type: 'file' }
    ]
  },

  permit: {
    title: 'Mine Permit', breadcrumb: 'History / Mine Permit', sheet: 'MinePermit',
    hasZoneCards: true, hasApproval: true, hasCompanyFilter: true, hasSyncMcu: true, printableType: 'MINE PERMIT CARD',
    columns: [
      { key: 'no_registrasi', label: 'No Registrasi' },
      { key: 'tanggal', label: 'Tanggal' },
      { key: 'noid', label: 'Noid' },
      { key: 'nama', label: 'Nama Employee' },
      { key: 'jabatan', label: 'Jabatan' },
      { key: 'perusahaan', label: 'Perusahaan' },
      { key: 'expired_date', label: 'Masa Berlaku', type: 'expiry' },
      { key: 'status', label: 'Status', type: 'status' }
    ],
    fields: [
      { key: 'no_registrasi', label: 'No Register Permit', required: true },
      { key: 'tanggal', label: 'Tanggal Pengajuan', type: 'date', required: true },
      { key: 'noid', label: 'Noid', required: true },
      { key: 'nama', label: 'Nama Lengkap', required: true },
      { key: 'nik', label: 'NIK' },
      { key: 'jabatan', label: 'Jabatan' },
      { key: 'departemen', label: 'Departemen' },
      { key: 'perusahaan', label: 'Perusahaan', type: 'company', required: true },
      { key: 'subcontractor', label: 'Subcontractor' },
      { key: 'type_card', label: 'Type Card', type: 'select', options: ['Full Access', 'Mining Area', 'Hauling Road', 'Office & Workshop', 'Visitor'] },
      { key: 'gol_darah', label: 'Golongan Darah', type: 'select', options: ['A', 'B', 'AB', 'O', '-'] },
      { key: 'phone', label: 'No Telepon' },
      { key: 'expired_date', label: 'Expired MCU / Permit', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Approve', 'Reject'], defaultValue: 'Open', ownerOnly: true },
      { key: 'catatan', label: 'Catatan', type: 'textarea' },
      { key: 'file_url', label: 'Berkas Permit (MCU/KTP/SPDK)', type: 'file' }
    ]
  },

  simper: {
    title: 'SIMPER', breadcrumb: 'History / SIMPER', sheet: 'Simper',
    hasZoneCards: true, hasApproval: true, hasCompanyFilter: true, printableType: 'KARTU SIMPER',
    columns: [
      { key: 'no_registrasi', label: 'No Register' },
      { key: 'tanggal', label: 'Tanggal' },
      { key: 'nama', label: 'Nama' },
      { key: 'noid', label: 'Noid' },
      { key: 'perusahaan', label: 'Perusahaan' },
      { key: 'jenis_sim', label: 'Jenis SIM' },
      { key: 'unit_authority', label: 'Unit / Authority' },
      { key: 'expired_date', label: 'Expired SIM', type: 'expiry' },
      { key: 'status', label: 'Status', type: 'status' }
    ],
    fields: [
      { key: 'no_registrasi', label: 'No Register SIMPER', required: true },
      { key: 'tanggal', label: 'Tanggal Pengajuan', type: 'date', required: true },
      { key: 'noid', label: 'Noid', required: true },
      { key: 'nama', label: 'Nama Employee', required: true },
      { key: 'nik', label: 'NIK' },
      { key: 'jabatan', label: 'Jabatan' },
      { key: 'departemen', label: 'Departemen' },
      { key: 'perusahaan', label: 'Perusahaan', type: 'company', required: true },
      { key: 'jenis_sim', label: 'Jenis SIM', type: 'select', options: ['SIM A', 'SIM BI', 'SIM BI Umum', 'SIM BII', 'SIM BII Umum', 'SIO'] },
      { key: 'simpol', label: 'Nomor SIMPOL' },
      { key: 'unit_authority', label: 'Unit & Authority' },
      { key: 'expired_date', label: 'Tanggal Expired SIM', type: 'date' },
      { key: 'nilai_p2h', label: 'Nilai P2H', type: 'number' },
      { key: 'nilai_praktek', label: 'Nilai Praktek', type: 'number' },
      { key: 'jenis_pengajuan', label: 'Jenis Pengajuan', type: 'select', options: ['Baru', 'Perpanjangan', 'Penambahan'], defaultValue: 'Baru' },
      { key: 'status', label: 'Status', type: 'select', options: ['Draft', 'Open', 'Approve', 'Reject'], defaultValue: 'Open', ownerOnly: true },
      { key: 'remarks', label: 'Remarks', type: 'textarea' },
      { key: 'file_url', label: 'Berkas DDT / SIM / Teori', type: 'file' }
    ]
  },

  authority: {
    title: 'Authority & Sertifikasi', breadcrumb: 'History / Authority', sheet: 'Authority',
    hasZoneCards: true, hasApproval: true, hasCompanyFilter: true, printableType: 'AUTHORITY CARD',
    columns: [
      { key: 'tanggal', label: 'Tanggal' }, { key: 'no_registrasi', label: 'Nomor Register' },
      { key: 'nama', label: 'Nama Employee' }, { key: 'perusahaan', label: 'Perusahaan' },
      { key: 'klasifikasi', label: 'Klasifikasi' }, { key: 'sertifikasi', label: 'Sertifikasi' },
      { key: 'expired_date', label: 'Expired', type: 'expiry' }, { key: 'status', label: 'Status', type: 'status' }
    ],
    fields: [
      { key: 'no_registrasi', label: 'Nomor Register', required: true },
      { key: 'tanggal', label: 'Tanggal', type: 'date', required: true },
      { key: 'noid', label: 'Noid' },
      { key: 'nama', label: 'Nama Employee', required: true },
      { key: 'jabatan', label: 'Jabatan' },
      { key: 'perusahaan', label: 'Perusahaan', type: 'company', required: true },
      { key: 'klasifikasi', label: 'Klasifikasi', required: true },
      { key: 'sertifikasi', label: 'Nama Sertifikasi', required: true },
      { key: 'expired_date', label: 'Tanggal Expired', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Approve', 'Reject'], defaultValue: 'Open', ownerOnly: true },
      { key: 'remarks', label: 'Remarks', type: 'textarea' },
      { key: 'file_url', label: 'File Sertifikasi', type: 'file' }
    ]
  },

  hazard: {
    title: 'Hazard Report', breadcrumb: 'History / Hazard', sheet: 'Hazard',
    hasApproval: true, approvalOptions: ['Terbuka', 'Ditutup', 'Ditolak'], hasCompanyFilter: true, hasDateFilter: true, dateCol: 'tanggal',
    columns: [
      { key: 'tanggal', label: 'Tanggal' }, { key: 'no_hazard', label: 'No Hazard' },
      { key: 'kategori_bahaya', label: 'Kategori' }, { key: 'lokasi', label: 'Lokasi' },
      { key: 'pelapor', label: 'Pelapor' }, { key: 'terlapor', label: 'Terlapor' },
      { key: 'level_resiko', label: 'Level Risiko', type: 'risk' }, { key: 'status', label: 'Status', type: 'status' }
    ],
    fields: [
      { key: 'no_hazard', label: 'No Hazard', required: true },
      { key: 'tanggal', label: 'Tanggal Hazard', type: 'date', required: true },
      { key: 'kategori_bahaya', label: 'Kategori Bahaya', type: 'select', options: ['Unsafe_Condition', 'Unsafe_Action'], required: true },
      { key: 'lokasi', label: 'Lokasi Temuan', required: true },
      { key: 'perusahaan', label: 'Perusahaan', type: 'company', required: true },
      { key: 'pelapor', label: 'Pelapor', required: true },
      { key: 'terlapor', label: 'Terlapor / PIC' },
      { key: 'level_resiko', label: 'Level Risiko', type: 'select', options: ['Level Tinggi', 'Level Sedang', 'Level Rendah'], required: true },
      { key: 'deskripsi', label: 'Deskripsi Bahaya', type: 'textarea', required: true },
      { key: 'rekomendasi', label: 'Rekomendasi', type: 'textarea' },
      { key: 'tindakan_perbaikan', label: 'Tindakan Perbaikan', type: 'textarea' },
      { key: 'status', label: 'Status', type: 'select', options: ['Terbuka', 'Ditutup', 'Ditolak', 'Draft'], defaultValue: 'Terbuka', ownerOnly: true },
      { key: 'file_url', label: 'Foto / Lampiran Temuan', type: 'file' }
    ]
  },

  inspeksi: {
    title: 'Inspeksi Keselamatan', breadcrumb: 'History / Inspeksi', sheet: 'Inspeksi',
    hasApproval: true, approvalOptions: ['Terbuka', 'Ditutup'], hasCompanyFilter: true, hasDateFilter: true, dateCol: 'tanggal',
    columns: [
      { key: 'tanggal', label: 'Tanggal' }, { key: 'no_inspeksi', label: 'No Inspeksi' },
      { key: 'jenis_inspeksi', label: 'Jenis Inspeksi' }, { key: 'lokasi', label: 'Lokasi' },
      { key: 'perusahaan', label: 'Perusahaan' }, { key: 'pic', label: 'PIC' },
      { key: 'batas_waktu', label: 'Batas Waktu' }, { key: 'status', label: 'Status', type: 'status' }
    ],
    fields: [
      { key: 'no_inspeksi', label: 'No Inspeksi', required: true },
      { key: 'tanggal', label: 'Tanggal Inspeksi', type: 'date', required: true },
      { key: 'jenis_inspeksi', label: 'Jenis Inspeksi', type: 'select', options: ['Inspeksi Tambang', 'Stock Rom', 'Barge', 'Hauling Road', 'Setling Pond', 'Geologi Teknik', 'Workshop'], required: true },
      { key: 'lokasi', label: 'Lokasi Inspeksi', required: true },
      { key: 'departemen', label: 'Departemen' },
      { key: 'perusahaan', label: 'Perusahaan', type: 'company', required: true },
      { key: 'inspektur', label: 'Tim Inspektur' },
      { key: 'temuan', label: 'Temuan Inspeksi', type: 'textarea', required: true },
      { key: 'tindakan_perbaikan', label: 'Perbaikan Temuan', type: 'textarea' },
      { key: 'batas_waktu', label: 'Batas Waktu', type: 'date' },
      { key: 'pic', label: 'PIC Tindak Lanjut' },
      { key: 'status', label: 'Status', type: 'select', options: ['Terbuka', 'Ditutup'], defaultValue: 'Terbuka' },
      { key: 'file_url', label: 'Foto / Lembar Inspeksi', type: 'file' }
    ]
  },

  spip: {
    title: 'SPIP / Commissioning', breadcrumb: 'History / SPIP', sheet: 'SPIP',
    hasZoneCards: true, hasApproval: true, approvalOptions: ['Approve', 'Proses', 'Reject'], hasCompanyFilter: true,
    columns: [
      { key: 'no_lambung', label: 'No Lambung' }, { key: 'tanggal', label: 'Tanggal' },
      { key: 'unit', label: 'Unit' }, { key: 'type_unit', label: 'Type Unit' },
      { key: 'perusahaan', label: 'Perusahaan' }, { key: 'expired_date', label: 'Masa Berlaku', type: 'expiry' },
      { key: 'kondisi', label: 'Kondisi' }, { key: 'status', label: 'Status', type: 'status' }
    ],
    fields: [
      { key: 'no_lambung', label: 'Nomor Lambung', required: true },
      { key: 'tanggal', label: 'Tanggal Commissioning', type: 'date', required: true },
      { key: 'unit', label: 'Nama Unit', required: true },
      { key: 'type_unit', label: 'Type / Merk Unit' },
      { key: 'perusahaan', label: 'Perusahaan', type: 'company', required: true },
      { key: 'expired_date', label: 'Masa Berlaku SPIP', type: 'date' },
      { key: 'kondisi', label: 'Kondisi Unit', type: 'select', options: ['Layak Operasi', 'Layak dengan Catatan', 'Perlu Re-Commissioning', 'Tidak Layak'] },
      { key: 'aktif', label: 'Status Unit', type: 'select', options: ['Aktif', 'Tidak aktif'], defaultValue: 'Aktif' },
      { key: 'status', label: 'Status Approval', type: 'select', options: ['Proses', 'Approve', 'Reject'], defaultValue: 'Proses', ownerOnly: true },
      { key: 'catatan', label: 'Catatan', type: 'textarea' },
      { key: 'file_url', label: 'Dokumen Commissioning', type: 'file' }
    ]
  },

  uji: {
    title: 'Uji Kelayakan', breadcrumb: 'History / Uji Kelayakan', sheet: 'UjiKelayakan',
    hasZoneCards: true, hasApproval: true, hasCompanyFilter: true, printableType: 'STIKER UJI KELAYAKAN',
    columns: [
      { key: 'no_registrasi', label: 'No Registrasi' }, { key: 'unit', label: 'Unit' },
      { key: 'type_merk', label: 'Type / Merk' }, { key: 'perusahaan', label: 'Perusahaan' },
      { key: 'tanggal_inspeksi', label: 'Tgl Inspeksi' }, { key: 'expired_date', label: 'Expired', type: 'expiry' },
      { key: 'pemeriksa', label: 'Pemeriksa' }, { key: 'status', label: 'Status', type: 'status' }
    ],
    fields: [
      { key: 'no_registrasi', label: 'No Register', required: true },
      { key: 'unit', label: 'Unit / Peralatan', required: true },
      { key: 'type_merk', label: 'Type / Merk' },
      { key: 'perusahaan', label: 'Perusahaan', type: 'company', required: true },
      { key: 'tanggal_inspeksi', label: 'Tanggal Inspeksi', type: 'date', required: true },
      { key: 'expired_date', label: 'Tanggal Expired', type: 'date', required: true },
      { key: 'pemeriksa', label: 'Pemeriksa / PJK3' },
      { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Approve', 'Reject'], defaultValue: 'Open', ownerOnly: true },
      { key: 'remarks', label: 'Remarks', type: 'textarea' },
      { key: 'file_url', label: 'File Uji Kelayakan', type: 'file' }
    ]
  },

  ctms_sop: buildCtmsConfig('SOP'),
  ctms_kebijakan: buildCtmsConfig('Kebijakan'),
  ctms_manual: buildCtmsConfig('Manual'),
  ctms_wi: buildCtmsConfig('WI'),
  ctms_forms: buildCtmsConfig('Forms'),
  ctms_distribusi: buildCtmsConfig('Distribusi Doc'),

  legal_permit: {
    title: 'Perizinan (Legal & Compliance)', breadcrumb: 'CTMS / Perizinan', sheet: 'LegalPermit',
    hasZoneCards: true,
    columns: [
      { key: 'nomor_izin', label: 'No Perizinan' }, { key: 'perihal', label: 'Perihal' },
      { key: 'tipe_permit', label: 'Tipe Permit' }, { key: 'kategori', label: 'Kategori' },
      { key: 'instansi_pemberi', label: 'Instansi' }, { key: 'tgl_sah', label: 'Tgl Disahkan' },
      { key: 'tgl_exp', label: 'Berakhir', type: 'expiry' }, { key: 'status', label: 'Status', type: 'status' }
    ],
    fields: [
      { key: 'nomor_izin', label: 'Nomor Izin', required: true },
      { key: 'tipe_permit', label: 'Tipe Permit', type: 'select', options: ['PERIZINAN DASAR', 'IZIN LINGKUNGAN', 'KEHUTANAN', 'TEKNIS PERTAMBANGAN', 'PERHUBUNGAN', 'COMMUNITY'], required: true },
      { key: 'kategori', label: 'Kategori', type: 'select', options: ['Data Pokok Perusahaan', 'Persetujuan RKAB', 'Amdal dan Turunan', 'LB3', 'IPPKH', 'Gudang Handak', 'Tersus', 'Air Limbah', 'Lainnya'] },
      { key: 'perihal', label: 'Perihal', type: 'textarea', required: true },
      { key: 'instansi_pemberi', label: 'Instansi Pemberi Izin', required: true },
      { key: 'tgl_sah', label: 'Tanggal Disahkan', type: 'date', required: true },
      { key: 'tgl_exp', label: 'Tanggal Berakhir', type: 'date', required: true },
      { key: 'status', label: 'Status', type: 'select', options: ['Aktif', 'Waspada', 'Expired'], defaultValue: 'Aktif' },
      { key: 'keterangan', label: 'Keterangan', type: 'textarea' },
      { key: 'file_url', label: 'Dokumen Izin', type: 'file' }
    ]
  },

  kepatuhan: {
    title: 'Kepatuhan & Register Peraturan', breadcrumb: 'CTMS / Kepatuhan Peraturan', sheet: 'Kepatuhan',
    columns: [
      { key: 'kode_register', label: 'Kode' }, { key: 'aspek', label: 'Aspek', type: 'aspect' },
      { key: 'nomor_peraturan', label: 'Nomor Peraturan' }, { key: 'judul', label: 'Judul' },
      { key: 'jenis', label: 'Jenis' }, { key: 'instansi', label: 'Instansi' },
      { key: 'tanggal_terbit', label: 'Terbit' }, { key: 'pemenuhan', label: 'Pemenuhan', type: 'status' }
    ],
    fields: [
      { key: 'jenis', label: 'Jenis Peraturan', type: 'select', options: ['Undang-Undang', 'Peraturan Pemerintah', 'Peraturan Presiden', 'Peraturan Menteri', 'Keputusan Menteri', 'Peraturan Daerah', 'Keputusan Dirjen', 'Surat Edaran', 'Standar / SNI', 'Lainnya'], required: true },
      { key: 'nomor_peraturan', label: 'Nomor Peraturan', required: true },
      { key: 'kode_register', label: 'Kode Register' },
      { key: 'judul', label: 'Judul Peraturan', type: 'textarea', required: true },
      { key: 'tanggal_terbit', label: 'Tanggal Terbit', type: 'date' },
      { key: 'instansi', label: 'Instansi Penerbit' },
      { key: 'aspek', label: 'Aspek', type: 'select', options: ['Umum', 'Safety', 'Health', 'Enviro'], required: true },
      { key: 'perusahaan', label: 'Perusahaan', type: 'company' },
      { key: 'tahun_evaluasi', label: 'Tahun Evaluasi', type: 'number', defaultValue: '2026' },
      { key: 'ruang_lingkup', label: 'Ruang Lingkup', type: 'textarea' },
      { key: 'rangkuman', label: 'Rangkuman Peraturan', type: 'textarea' },
      { key: 'pemenuhan', label: 'Status Pemenuhan', type: 'select', options: ['Comply', 'Pemenuhan tipis', 'Not Comply', 'N/A'], defaultValue: 'Comply' },
      { key: 'file_url', label: 'Berkas Peraturan', type: 'file' }
    ]
  },

  audit_lingkungan: buildAuditConfig('Audit Lingkungan', 'Lingkungan / Audit Lingkungan', ['EMAS', 'HIJAU', 'BIRU', 'MERAH', 'HITAM']),
  peserta_audit: {
    title: 'Peserta Audit Lingkungan', breadcrumb: 'Lingkungan / Peserta Audit', sheet: 'Perusahaan',
    columns: [
      { key: 'nama', label: 'Perusahaan' }, { key: 'kode', label: 'Kode' },
      { key: 'kategori', label: 'Kategori Peserta' }, { key: 'pic', label: 'PIC' },
      { key: 'status', label: 'Status Audit', type: 'status' }
    ],
    fields: [
      { key: 'nama', label: 'Nama Perusahaan', required: true }, { key: 'kode', label: 'Kode Singkat', required: true },
      { key: 'kategori', label: 'Kategori', defaultValue: 'Kontraktor Mining' }, { key: 'pic', label: 'PIC / Admin' },
      { key: 'status', label: 'Status', type: 'select', options: ['Aktif', 'Tidak aktif'], defaultValue: 'Aktif' }
    ]
  },
  audit_smkp: buildAuditConfig('Audit SMKP', 'SMKP / Audit SMKP Minerba', ['Emas', 'Perak', 'Perunggu', 'Belum Memenuhi']),
  ptpkkp: buildAuditConfig('PTPKKP', 'SMKP / PTPKKP', ['Resilient', 'Proaktif', 'Terencana', 'Reaktif', 'Dasar', 'Belum dinilai']),
  aturan_audit: {
    title: 'Aturan Akses Audit', breadcrumb: 'SMKP / Aturan Akses Audit', sheet: 'Users',
    columns: [
      { key: 'nama', label: 'Nama Pengguna' }, { key: 'email', label: 'Email' },
      { key: 'perusahaan', label: 'Perusahaan' }, { key: 'role', label: 'Role', type: 'status' },
      { key: 'status', label: 'Status', type: 'status' }
    ],
    fields: []
  },

  kuis_live: {
    title: 'Bank Kuis Live', breadcrumb: 'Kuis Live / Bank Kuis', sheet: 'KuisLive',
    columns: [
      { key: 'judul', label: 'Judul Kuis' }, { key: 'topik', label: 'Topik' }, { key: 'mode', label: 'Mode' },
      { key: 'jumlah_soal', label: 'Soal' }, { key: 'kode_sesi', label: 'Kode Sesi' },
      { key: 'peserta_count', label: 'Peserta' }, { key: 'status', label: 'Status', type: 'status' }
    ],
    fields: [
      { key: 'judul', label: 'Judul Kuis', required: true }, { key: 'topik', label: 'Topik (opsional)' },
      { key: 'mode', label: 'Mode Kuis', type: 'select', options: ['Kuis Reguler', 'Kuis Demo', 'Lomba 3 Babak'] },
      { key: 'jumlah_soal', label: 'Jumlah Soal', type: 'number', defaultValue: '10' },
      { key: 'kode_sesi', label: 'Kode Sesi', defaultValue: 'CAM-2026' },
      { key: 'status', label: 'Status', type: 'select', options: ['Aktif', 'Draft', 'Arsip'], defaultValue: 'Aktif' }
    ]
  },
  kuis_sesi: { title: 'Laporan Sesi Kuis Live', breadcrumb: 'Kuis Live / Laporan Sesi', sheet: 'KuisLive', columns: [{ key: 'kode_sesi', label: 'Kode Sesi' }, { key: 'judul', label: 'Judul' }, { key: 'mode', label: 'Mode' }, { key: 'peserta_count', label: 'Peserta' }, { key: 'status', label: 'Status', type: 'status' }], fields: [] },
  kuis_doorprize: { title: 'Door Prize Kuis Live', breadcrumb: 'Kuis Live / Door Prize', sheet: 'KuisLive', columns: [{ key: 'judul', label: 'Event' }, { key: 'kode_sesi', label: 'Kode Sesi' }, { key: 'peserta_count', label: 'Eligible' }, { key: 'status', label: 'Status', type: 'status' }], fields: [] },

  perusahaan: {
    title: 'Master Perusahaan', breadcrumb: 'Master Data / Perusahaan', sheet: 'Perusahaan',
    columns: [{ key: 'nama', label: 'Perusahaan' }, { key: 'kode', label: 'Kode' }, { key: 'kategori', label: 'Kategori' }, { key: 'pic', label: 'PIC' }, { key: 'status', label: 'Status', type: 'status' }],
    fields: [
      { key: 'nama', label: 'Nama Perusahaan', required: true }, { key: 'kode', label: 'Kode Perusahaan', required: true },
      { key: 'kategori', label: 'Kategori', type: 'select', options: ['Owner / Pemegang IUP', 'Kontraktor Mining', 'Kontraktor Hauling', 'Subkontraktor', 'Konsultan / Vendor'] },
      { key: 'pic', label: 'PIC' }, { key: 'status', label: 'Status', type: 'select', options: ['Aktif', 'Tidak aktif'], defaultValue: 'Aktif' }
    ]
  },
  unit_simper: buildMasterUnitConfig('Unit Simper', 'Master Data / Unit'),
  type_unit: buildMasterUnitConfig('Type Unit Simper', 'Master Data / Type Unit Simper'),
  unit_comm: buildMasterUnitConfig('Unit Commissioning', 'Master Data / Unit Commissioning'),

  accounts: {
    title: 'Manajemen Akun Pengguna (4 Role)', breadcrumb: 'Master Data / Add Account', sheet: 'Users',
    columns: [
      { key: 'nama', label: 'Nama Account' }, { key: 'email', label: 'Email' },
      { key: 'perusahaan', label: 'Perusahaan' }, { key: 'role', label: 'Role', type: 'status' },
      { key: 'status', label: 'Aktivasi', type: 'status' }, { key: 'created_at', label: 'Dibuat' }
    ],
    fields: [
      { key: 'nama', label: 'Nama Account', required: true },
      { key: 'email', label: 'Email Login', type: 'email', required: true },
      { key: 'password', label: 'Kata Sandi Awal (Akun Baru)', type: 'password', placeholder: 'Minimal 6 karakter' },
      { key: 'email_pjo', label: 'Email PJO', type: 'email' },
      { key: 'perusahaan', label: 'Perusahaan', type: 'company', required: true },
      { key: 'departemen', label: 'Departemen' },
      { key: 'jabatan', label: 'Jabatan' },
      { key: 'phone', label: 'No Telepon' },
      { key: 'role', label: 'Role Akses', type: 'select', options: ['Admin', 'Owner', 'Dokter', 'Kontraktor'], defaultValue: 'Kontraktor', required: true },
      { key: 'status', label: 'Status Aktivasi', type: 'select', options: ['Aktif', 'Belum aktivasi'], defaultValue: 'Aktif' }
    ]
  },

  penambahan_simper: { title: 'Penambahan SIMPER', breadcrumb: 'Penambahan / SIMPER', sheet: 'Simper', fixedFilter: { jenis_pengajuan: 'Penambahan' }, hasApproval: true, inheritFrom: 'simper' },
  perpanjangan_permit: { title: 'Perpanjangan Mine Permit', breadcrumb: 'Penambahan / Perpanjangan Permit', sheet: 'MinePermit', hasApproval: true, hasZoneCards: true, inheritFrom: 'permit' },
  perpanjangan_simper: { title: 'Perpanjangan SIMPER', breadcrumb: 'Penambahan / Perpanjangan SIMPER', sheet: 'Simper', fixedFilter: { jenis_pengajuan: 'Perpanjangan' }, hasApproval: true, inheritFrom: 'simper' },

  out_mcu: { title: 'MCU Menunggu Approval Owner', breadcrumb: 'Outstanding / MCU', sheet: 'MCU', fixedFilter: { status: 'Menunggu Approval Owner' }, hasApproval: true, inheritFrom: 'mcu' },
  out_induksi: { title: 'Induction Outstanding', breadcrumb: 'Outstanding / Induction', sheet: 'Induksi', fixedFilter: { status: 'Open' }, hasApproval: true, inheritFrom: 'induksi' },
  out_spip: { title: 'SPIP Outstanding', breadcrumb: 'Outstanding / SPIP', sheet: 'SPIP', fixedFilter: { status: 'Proses' }, hasApproval: true, inheritFrom: 'spip' },
  out_simper: { title: 'SIMPER Outstanding', breadcrumb: 'Outstanding / SIMPER', sheet: 'Simper', fixedFilter: { status: 'Open' }, hasApproval: true, inheritFrom: 'simper' },

  campaign_content: buildCampaignConfig('Content', 'Campaign / Content'),
  campaign_article: buildCampaignConfig('Article', 'Campaign / Article'),

  fieldbreak: {
    title: 'Field Break Update', breadcrumb: 'Aktivitas / Field Break', sheet: 'Aktivitas',
    fixedFilter: { tipe: 'Field Break' }, hasApproval: true, approvalOptions: ['Sudah Dibaca', 'Belum Dibaca'],
    columns: [{ key: 'judul', label: 'Judul' }, { key: 'keterangan', label: 'Keterangan' }, { key: 'tgl_mulai', label: 'Tanggal' }, { key: 'pelapor', label: 'Pelapor' }, { key: 'status', label: 'Status', type: 'status' }],
    fields: [
      { key: 'tipe', label: 'Tipe', type: 'hidden', defaultValue: 'Field Break' },
      { key: 'judul', label: 'Judul Update', required: true }, { key: 'tgl_mulai', label: 'Tanggal', type: 'date', required: true },
      { key: 'pelapor', label: 'Pelapor', required: true }, { key: 'keterangan', label: 'Keterangan', type: 'textarea', required: true },
      { key: 'tindak_lanjut', label: 'Tindak Lanjut', type: 'textarea' },
      { key: 'status', label: 'Status', type: 'select', options: ['Belum Dibaca', 'Sudah Dibaca'], defaultValue: 'Belum Dibaca' }
    ]
  },
  cuti: {
    title: 'Cuti Tahunan', breadcrumb: 'Aktivitas / Cuti Tahunan', sheet: 'Aktivitas',
    fixedFilter: { tipe: 'Cuti Tahunan' }, hasApproval: true, approvalOptions: ['Approve', 'Menunggu Approval', 'Reject'],
    columns: [{ key: 'nama', label: 'Nama Karyawan' }, { key: 'tgl_mulai', label: 'Mulai' }, { key: 'tgl_selesai', label: 'Selesai' }, { key: 'jumlah_hari', label: 'Hari' }, { key: 'keterangan', label: 'Keterangan' }, { key: 'status', label: 'Status', type: 'status' }],
    fields: [
      { key: 'tipe', label: 'Tipe', type: 'hidden', defaultValue: 'Cuti Tahunan' },
      { key: 'nama', label: 'Nama Karyawan', required: true }, { key: 'judul', label: 'Jenis Cuti', defaultValue: 'Cuti Tahunan' },
      { key: 'tgl_mulai', label: 'Tanggal Mulai', type: 'date', required: true }, { key: 'tgl_selesai', label: 'Tanggal Selesai', type: 'date', required: true },
      { key: 'jumlah_hari', label: 'Jumlah Hari', type: 'number', defaultValue: '5' }, { key: 'keterangan', label: 'Keterangan', type: 'textarea' },
      { key: 'status', label: 'Status', type: 'select', options: ['Menunggu Approval', 'Approve', 'Reject'], defaultValue: 'Menunggu Approval' }
    ]
  },

  bbs_katalog: {
    title: 'Katalog Perilaku (Safe Behaviour)', breadcrumb: 'Safe Behaviour / Katalog Perilaku', sheet: 'KatalogPerilaku',
    columns: [{ key: 'kode', label: 'Kode' }, { key: 'kategori', label: 'Kategori' }, { key: 'perilaku_aman', label: 'Perilaku Aman' }, { key: 'contoh_berisiko', label: 'Contoh Berisiko' }, { key: 'keparahan', label: 'Keparahan', type: 'risk' }, { key: 'aktivitas', label: 'Aktivitas' }, { key: 'aktif', label: 'Status', type: 'status' }],
    fields: [
      { key: 'kode', label: 'Kode', required: true }, { key: 'kategori', label: 'Kategori', required: true },
      { key: 'perilaku_aman', label: 'Perilaku Aman', type: 'textarea', required: true }, { key: 'contoh_berisiko', label: 'Contoh Berisiko', type: 'textarea' },
      { key: 'keparahan', label: 'Keparahan', type: 'select', options: ['Ekstrem', 'Tinggi', 'Sedang', 'Rendah'] },
      { key: 'aktivitas', label: 'Aktivitas', type: 'select', options: ['Loading', 'Hauling', 'Dumping', 'Drilling', 'Blasting', 'Workshop / Perawatan', 'Penanganan Ban', 'Refuelling', 'Survei', 'Dewatering / Sump', 'Pengangkatan', 'Kantor / Umum'] },
      { key: 'aktif', label: 'Status', type: 'select', options: ['Aktif', 'Tidak aktif'], defaultValue: 'Aktif' }
    ]
  }
};

function buildCtmsConfig(kategori) {
  return {
    title: 'CTMS - ' + kategori, breadcrumb: 'CTMS / ' + kategori, sheet: 'CTMS', fixedFilter: { kategori },
    columns: [{ key: 'no_dokumen', label: 'No Doc' }, { key: 'nama_dokumen', label: 'Dokumen' }, { key: 'revisi', label: 'Rev' }, { key: 'tgl_persetujuan', label: 'Persetujuan' }, { key: 'tanggal_terbit', label: 'Penerbitan' }, { key: 'integrasi', label: 'Integrasi' }, { key: 'kode_dokumen', label: 'Kode Doc', type: 'status' }],
    fields: [
      { key: 'kategori', label: 'Kategori', type: 'hidden', defaultValue: kategori },
      { key: 'no_dokumen', label: 'Nomor Dokumen', required: true }, { key: 'nama_dokumen', label: 'Nama Dokumen', required: true },
      { key: 'revisi', label: 'Revisi', type: 'number', defaultValue: '0' }, { key: 'tgl_persetujuan', label: 'Tgl Persetujuan', type: 'date' },
      { key: 'tanggal_terbit', label: 'Tgl Terbit', type: 'date' }, { key: 'integrasi', label: 'Integrasi', type: 'select', options: ['OHS', 'OHS & EMC'], defaultValue: 'OHS' },
      { key: 'kode_dokumen', label: 'Kode Dokumen', type: 'select', options: ['Controlled Document', 'Uncontrolled Document', 'Tidak Berlaku'], defaultValue: 'Controlled Document' },
      { key: 'file_url', label: 'File Dokumen (PDF)', type: 'file' }, { key: 'remarks', label: 'Remarks', type: 'textarea' }
    ]
  };
}

function buildAuditConfig(modulName, breadcrumb, ratings) {
  return {
    title: modulName, breadcrumb, sheet: 'Audit', fixedFilter: { modul_audit: modulName }, hasCompanyFilter: true,
    columns: [{ key: 'periode', label: 'Periode' }, { key: 'perusahaan', label: 'Perusahaan' }, { key: 'judul', label: 'Judul' }, { key: 'tahapan', label: 'Tahapan' }, { key: 'nilai_total', label: 'Nilai' }, { key: 'peringkat', label: 'Peringkat', type: 'status' }, { key: 'status', label: 'Status', type: 'status' }],
    fields: [
      { key: 'modul_audit', label: 'Modul', type: 'hidden', defaultValue: modulName },
      { key: 'periode', label: 'Periode Tahun', type: 'number', defaultValue: '2026', required: true },
      { key: 'perusahaan', label: 'Perusahaan', type: 'company', required: true }, { key: 'judul', label: 'Judul Audit', required: true },
      { key: 'tahapan', label: 'Tahapan', type: 'select', options: ['Tahap I', 'Rencana Audit', 'Audit Lapangan', 'Verifikasi', 'Evaluasi', 'Pelaporan'] },
      { key: 'nilai_total', label: 'Nilai Total' }, { key: 'peringkat', label: 'Peringkat', type: 'select', options: ratings },
      { key: 'temuan_open', label: 'Temuan Open', type: 'number', defaultValue: '0' }, { key: 'auditor', label: 'Auditor' },
      { key: 'status', label: 'Status', type: 'select', options: ['Proses', 'Tindak Lanjut', 'Selesai'], defaultValue: 'Proses' },
      { key: 'catatan', label: 'Catatan / RTP', type: 'textarea' }
    ]
  };
}

function buildMasterUnitConfig(tipeMaster, breadcrumb) {
  return {
    title: tipeMaster, breadcrumb, sheet: 'MasterUnit', fixedFilter: { tipe_master: tipeMaster },
    columns: [{ key: 'nama_unit', label: 'Nama Unit' }, { key: 'kode', label: 'Kode' }, { key: 'keterangan', label: 'Keterangan' }, { key: 'created_at', label: 'Dibuat' }],
    fields: [
      { key: 'tipe_master', label: 'Tipe Master', type: 'hidden', defaultValue: tipeMaster },
      { key: 'nama_unit', label: 'Nama Unit', required: true }, { key: 'kode', label: 'Kode Unit', required: true },
      { key: 'keterangan', label: 'Keterangan', type: 'textarea' }
    ]
  };
}

function buildCampaignConfig(tipe, breadcrumb) {
  return {
    title: 'Campaign - ' + tipe, breadcrumb, sheet: 'Campaign', fixedFilter: { tipe },
    columns: [{ key: 'tanggal', label: 'Tanggal' }, { key: 'judul', label: 'Judul' }, { key: 'penulis', label: 'Penulis' }, { key: 'deskripsi', label: 'Ringkasan' }, { key: 'status', label: 'Status', type: 'status' }],
    fields: [
      { key: 'tipe', label: 'Tipe', type: 'hidden', defaultValue: tipe },
      { key: 'judul', label: 'Judul ' + tipe, required: true }, { key: 'penulis', label: 'Penulis' },
      { key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'deskripsi', label: 'Isi / Deskripsi', type: 'textarea', required: true },
      { key: 'gambar_url', label: 'Gambar', type: 'file' }, { key: 'status', label: 'Status', type: 'select', options: ['Publish', 'Draft'], defaultValue: 'Publish' }
    ]
  };
}

function resolveConfig(route) {
  const cfg = MODULE_CONFIGS[route];
  if (!cfg) return null;
  if (cfg.inheritFrom && MODULE_CONFIGS[cfg.inheritFrom]) {
    const base = MODULE_CONFIGS[cfg.inheritFrom];
    return Object.assign({}, base, cfg, { columns: cfg.columns || base.columns, fields: cfg.fields || base.fields });
  }
  return cfg;
}

/* ============================================================================
 * 4. ROUTER WITH RBAC ENFORCEMENT
 * ============================================================================ */
function setActiveNav(route) {
  document.querySelectorAll('#sidebar-nav .active-link').forEach(el => el.classList.remove('active-link'));
  const link = document.querySelector(`#sidebar-nav [data-route="${route}"]`);
  if (link) {
    link.classList.add('active-link');
    const parentUl = link.closest('ul.nav-content');
    if (parentUl && !parentUl.classList.contains('show')) {
      new bootstrap.Collapse(parentUl, { toggle: true });
    }
  }
  if (window.innerWidth < 1200) document.body.classList.remove('toggle-sidebar');
}

async function navigate(route, params = {}) {
  if (!canAccessRoute(route)) {
    Swal.fire({
      icon: 'warning',
      title: 'Akses Terbatas',
      text: 'Menu ini tidak tersedia untuk role ' + getRole() + '.'
    });
    return;
  }

  APP.currentRoute = route;
  APP.currentParams = params || {};
  APP.activeFilters = { q: '', company: params.company || '', zone: params.zone || 'all', status: params.status || '', startDate: '', endDate: '', role: '', modul: '' };
  destroyCharts();
  setActiveNav(route);
  document.getElementById('page-actions').innerHTML = '';

  if (route === 'dashboard') return renderDashboard();
  if (route === 'verifikasi_mcu') return renderDoctorMcuPage();
  if (route === 'app_settings') return renderAppSettingsPage();
  if (route === 'log_aktivitas') return renderActivityLogPage();
  if (route === 'monitoring') return renderMonitoringPage();
  if (route === 'bbs_dashboard' || route === 'bbs_observasi' || route === 'bbs_baru' || route === 'bbs_tindakan') return renderSafeBehaviourPage(route);
  if (route === 'ptw') return renderPtwPage();
  if (route === 'riwayat_karyawan') return renderRiwayatKaryawan();
  if (route === 'admin_sistem') return renderAdminSistem();
  if (route === 'myprofile') return renderMyProfile();
  if (route === 'faq') return renderFaqPage();
  if (route === 'contact') return renderContactPage();

  const cfg = resolveConfig(route);
  if (cfg) return renderGenericModule(route, cfg);
  document.getElementById('view-container').innerHTML = `<div class="alert alert-warning">Halaman tidak ditemukan: ${esc(route)}</div>`;
}

/* ============================================================================
 * 5. ROLE-ADAPTIVE DASHBOARD (Admin/Owner vs Dokter vs Kontraktor)
 * ============================================================================ */
async function renderDashboard() {
  const role = getRole();
  document.getElementById('page-title').textContent = role === 'Dokter' ? 'Dashboard Medis & MCU' : (role === 'Kontraktor' ? 'Dashboard Pengajuan Kontraktor' : 'Dashboard');
  document.getElementById('page-breadcrumb').textContent = 'Dashboard';
  showLoader('Memuat ringkasan...');

  try {
    const d = await gasCall('apiGetDashboard', APP.token);
    APP.dashboardCache = d;
    APP.companiesCache = d.companies || COMPANIES_DEFAULT;
    if (d.settings) applyAppBranding(d.settings);
    hideLoader();

    // Update topbar badges
    const notifTotal = document.getElementById('hdr-notif-count');
    if (notifTotal) notifTotal.textContent = d.approvals.total;
    const nDoc = document.getElementById('hdr-notif-mcu-dokter');
    if (nDoc) nDoc.textContent = d.approvals.mcuDokter;
    const nMcu = document.getElementById('hdr-notif-mcu');
    if (nMcu) nMcu.textContent = d.approvals.mcu;
    const nInd = document.getElementById('hdr-notif-induksi');
    if (nInd) nInd.textContent = d.approvals.induksi;

    // A. TAMPILAN KHUSUS ROLE DOKTER
    if (role === 'Dokter') {
      const ms = d.mcuMedicalSummary;
      document.getElementById('view-container').innerHTML = `
        <div class="dbest-hero hero-doctor">
          <div class="dbest-hero-content">
            <div class="small opacity-90">Portal Dokter Perusahaan (HIPERKES)</div>
            <h2>${esc(d.user.nama)}</h2>
            <p>Verifikasi hasil Medical Check Up (MCU) karyawan &amp; kontraktor sebelum persetujuan final Owner OHSE.</p>
            <div class="d-flex flex-wrap gap-2">
              <span class="hero-pill"><i class="bi bi-calendar3"></i>${esc(d.tanggalHariIni)}</span>
              <button type="button" class="hero-pill" onclick="navigate('verifikasi_mcu')"><i class="bi bi-heart-pulse"></i>Antrean Verifikasi MCU (${ms.menungguDokter})</button>
              <button type="button" class="hero-pill" onclick="navigate('manpower')"><i class="bi bi-people"></i>Data Karyawan</button>
            </div>
          </div>
        </div>
        <div class="row g-3 mb-4">
          <div class="col-6 col-lg-3"><div class="kpi-grad-card g-uji" onclick="navigate('verifikasi_mcu')"><i class="bi bi-hourglass-split kpi-bg-icon"></i><div class="kpi-lbl">Menunggu Verifikasi Dokter</div><div class="kpi-val">${ms.menungguDokter}</div><div class="kpi-link">Buka Antrean <i class="bi bi-arrow-right"></i></div></div></div>
          <div class="col-6 col-lg-3"><div class="kpi-grad-card g-ind" onclick="navigate('mcu')"><i class="bi bi-check2-circle kpi-bg-icon"></i><div class="kpi-lbl">Fit to Work</div><div class="kpi-val">${ms.fitToWork}</div><div class="kpi-link">Lihat History <i class="bi bi-arrow-right"></i></div></div></div>
          <div class="col-6 col-lg-3"><div class="kpi-grad-card g-mpm" onclick="navigate('mcu')"><i class="bi bi-clipboard-plus kpi-bg-icon"></i><div class="kpi-lbl">Fit with Note</div><div class="kpi-val">${ms.fitWithNote}</div><div class="kpi-link">Lihat History <i class="bi bi-arrow-right"></i></div></div></div>
          <div class="col-6 col-lg-3"><div class="kpi-grad-card g-auth" onclick="navigate('mcu')"><i class="bi bi-shield-exclamation kpi-bg-icon"></i><div class="kpi-lbl">Unfit / Rujukan</div><div class="kpi-val">${ms.unfit}</div><div class="kpi-link">Lihat History <i class="bi bi-arrow-right"></i></div></div></div>
        </div>
        <div class="card"><div class="card-body">
          <div class="d-flex justify-content-between align-items-center">
            <h5 class="card-title">Status Masa Berlaku MCU Karyawan Aktif</h5>
            <a href="javascript:void(0)" class="small fw-semibold" onclick="navigate('manpower')">Lihat Data Manpower &raquo;</a>
          </div>
          <div class="row g-2 mt-1">
            <div class="col-6 col-md-3"><div class="p-3 rounded-3 bg-danger-subtle text-center"><div class="fs-3 fw-bold text-danger">${d.monitoring.mcu.expired}</div><div class="small fw-semibold text-danger">Expired</div></div></div>
            <div class="col-6 col-md-3"><div class="p-3 rounded-3 bg-warning-subtle text-center"><div class="fs-3 fw-bold text-orange">${d.monitoring.mcu.kritis}</div><div class="small fw-semibold text-dark">&le; 30 Hari (Kritis)</div></div></div>
            <div class="col-6 col-md-3"><div class="p-3 rounded-3 bg-light border text-center"><div class="fs-3 fw-bold text-warning">${d.monitoring.mcu.waspada}</div><div class="small fw-semibold text-muted">31 - 60 Hari</div></div></div>
            <div class="col-6 col-md-3"><div class="p-3 rounded-3 bg-success-subtle text-center"><div class="fs-3 fw-bold text-success">${d.monitoring.mcu.aman}</div><div class="small fw-semibold text-success">&gt; 60 Hari (Aman)</div></div></div>
          </div>
        </div></div>`;
      return;
    }

    // B. TAMPILAN KHUSUS ROLE KONTRAKTOR (Fokus Pengajuan Perusahaan Sendiri)
    if (role === 'Kontraktor') {
      const urgentRows = d.perluTindakLanjut.slice(0, 6).map(u => `
        <tr><td><span class="badge bg-primary-subtle text-primary">${esc(u.modul)}</span></td><td class="fw-semibold">${esc(u.nama)}</td><td>${esc(u.berakhir)}</td><td>${zoneBadge(u.zone, u.sisa)}</td></tr>`).join('') || '<tr><td colspan="4" class="text-center text-muted py-3">Seluruh dokumen perusahaan Anda aman.</td></tr>';

      document.getElementById('view-container').innerHTML = `
        <div class="dbest-hero hero-contractor">
          <div class="dbest-hero-content">
            <div class="small opacity-90">Portal Pengajuan Kontraktor &middot; ${esc(d.user.perusahaan)}</div>
            <h2>${esc(d.user.nama)}</h2>
            <p>Kelola pengajuan MCU, Induksi, Mine Permit, SIMPER, SPIP, Uji Kelayakan, PTW, dan Hazard Report milik <strong>${esc(d.user.perusahaan)}</strong>. Persetujuan diproses oleh Dokter &amp; Owner OHSE.</p>
            <div class="d-flex flex-wrap gap-2">
              <span class="hero-pill"><i class="bi bi-calendar3"></i>${esc(d.tanggalHariIni)}</span>
              <button type="button" class="hero-pill" onclick="navigate('mcu')"><i class="bi bi-plus-circle"></i>Ajukan MCU</button>
              <button type="button" class="hero-pill" onclick="navigate('permit')"><i class="bi bi-person-badge"></i>Ajukan Permit</button>
              <button type="button" class="hero-pill" onclick="navigate('ptw')"><i class="bi bi-file-earmark-check"></i>Ajukan PTW</button>
            </div>
          </div>
        </div>
        <div class="row g-3 mb-4">
          <div class="col-6 col-lg-3"><div class="kpi-grad-card g-mcu" onclick="navigate('mcu')"><i class="bi bi-heart-pulse kpi-bg-icon"></i><div class="kpi-lbl">Pengajuan MCU</div><div class="kpi-val">${d.kpis.mcu}</div><div class="kpi-link">Kelola Pengajuan <i class="bi bi-arrow-right"></i></div></div></div>
          <div class="col-6 col-lg-3"><div class="kpi-grad-card g-ind" onclick="navigate('induksi')"><i class="bi bi-person-video3 kpi-bg-icon"></i><div class="kpi-lbl">Pengajuan Induksi</div><div class="kpi-val">${d.kpis.induksi}</div><div class="kpi-link">Kelola Pengajuan <i class="bi bi-arrow-right"></i></div></div></div>
          <div class="col-6 col-lg-3"><div class="kpi-grad-card g-mpm" onclick="navigate('permit')"><i class="bi bi-person-badge kpi-bg-icon"></i><div class="kpi-lbl">Mine Permit</div><div class="kpi-val">${d.kpis.permit}</div><div class="kpi-link">Kelola Pengajuan <i class="bi bi-arrow-right"></i></div></div></div>
          <div class="col-6 col-lg-3"><div class="kpi-grad-card g-smp" onclick="navigate('simper')"><i class="bi bi-card-checklist kpi-bg-icon"></i><div class="kpi-lbl">SIMPER</div><div class="kpi-val">${d.kpis.simper}</div><div class="kpi-link">Kelola Pengajuan <i class="bi bi-arrow-right"></i></div></div></div>
          <div class="col-6 col-lg-3"><div class="kpi-grad-card g-spip" onclick="navigate('spip')"><i class="bi bi-truck-flatbed kpi-bg-icon"></i><div class="kpi-lbl">SPIP / Unit</div><div class="kpi-val">${d.kpis.spip}</div><div class="kpi-link">Kelola Pengajuan <i class="bi bi-arrow-right"></i></div></div></div>
          <div class="col-6 col-lg-3"><div class="kpi-grad-card g-auth" onclick="navigate('authority')"><i class="bi bi-award kpi-bg-icon"></i><div class="kpi-lbl">Authority</div><div class="kpi-val">${d.kpis.authority}</div><div class="kpi-link">Kelola Pengajuan <i class="bi bi-arrow-right"></i></div></div></div>
          <div class="col-6 col-lg-3"><div class="kpi-grad-card g-uji" onclick="navigate('uji')"><i class="bi bi-tools kpi-bg-icon"></i><div class="kpi-lbl">Uji Kelayakan</div><div class="kpi-val">${d.kpis.uji}</div><div class="kpi-link">Kelola Pengajuan <i class="bi bi-arrow-right"></i></div></div></div>
          <div class="col-6 col-lg-3"><div class="kpi-grad-card g-ctms" onclick="navigate('ptw')"><i class="bi bi-file-earmark-check kpi-bg-icon"></i><div class="kpi-lbl">Izin Kerja (PTW)</div><div class="kpi-val">${d.kpis.ptw}</div><div class="kpi-link">Kelola Pengajuan <i class="bi bi-arrow-right"></i></div></div></div>
        </div>
        <div class="card"><div class="card-body">
          <h5 class="card-title">Dokumen Perusahaan Anda yang Perlu Segera Diperpanjang</h5>
          <div class="table-responsive"><table class="table table-hover table-dbest mb-0">
            <thead><tr><th>Modul</th><th>Nama / Unit</th><th>Berakhir</th><th>Sisa</th></tr></thead>
            <tbody>${urgentRows}</tbody>
          </table></div>
        </div></div>`;
      return;
    }

    // C. TAMPILAN LENGKAP ADMIN & OWNER
    const monCard = (title, route, sub, counts) => `
      <div class="col-md-6 col-xl-3">
        <div class="mb-subcard">
          <div class="d-flex justify-content-between align-items-baseline mb-2">
            <h6 class="fw-bold mb-0">${esc(title)}</h6>
            <span class="small text-muted">${counts.total} dok &middot; ${esc(sub)}</span>
          </div>
          <div class="mb-zone-row" onclick="navigate('${route}', {zone:'expired'})"><span><span class="mb-dot" style="background:var(--mb-expired)"></span>Lewat masa berlaku</span><strong class="text-danger">${counts.expired}</strong></div>
          <div class="mb-zone-row" onclick="navigate('${route}', {zone:'kritis'})"><span><span class="mb-dot" style="background:var(--mb-kritis)"></span>Kurang dari 30 hari</span><strong class="text-orange">${counts.kritis}</strong></div>
          <div class="mb-zone-row" onclick="navigate('${route}', {zone:'waspada'})"><span><span class="mb-dot" style="background:var(--mb-waspada)"></span>31 - 60 hari lagi</span><strong class="text-warning">${counts.waspada}</strong></div>
          <div class="mb-zone-row" onclick="navigate('${route}', {zone:'aman'})"><span><span class="mb-dot" style="background:var(--mb-aman)"></span>Lebih dari 60 hari</span><strong class="text-success">${counts.aman}</strong></div>
          <div class="mb-zone-row" onclick="navigate('${route}', {zone:'kosong'})"><span><span class="mb-dot" style="background:var(--mb-kosong)"></span>Tanggal belum diisi</span><strong class="text-secondary">${counts.kosong}</strong></div>
        </div>
      </div>`;

    const urgentRows = d.perluTindakLanjut.slice(0, 8).map(u => `
      <tr><td><span class="badge bg-primary-subtle text-primary">${esc(u.modul)}</span></td><td class="fw-semibold">${esc(u.nama)}</td><td>${esc(u.perusahaan)}</td><td>${esc(u.berakhir)}</td><td>${zoneBadge(u.zone, u.sisa)}</td></tr>`).join('') || `<tr><td colspan="5" class="text-center text-muted py-3">Tidak ada dokumen kritis / expired saat ini.</td></tr>`;

    const authRows = d.authExpiring.slice(0, 6).map(a => `
      <tr><td class="fw-semibold">${esc(a.nama)}</td><td>${esc(a.klasifikasi)}</td><td>${esc(a.sertifikasi)}</td><td>${esc(a.expired)}</td><td>${zoneBadge(a.daysLeft < 0 ? 'expired' : (a.daysLeft <= 30 ? 'kritis' : 'waspada'), a.sisa)}</td></tr>`).join('') || `<tr><td colspan="5" class="text-center text-muted py-3">Seluruh sertifikat Authority aman (&gt; 90 hari).</td></tr>`;

    const simperLatestHtml = d.latestSimper.map(s => `
      <div class="d-flex justify-content-between align-items-center py-2 border-bottom">
        <div><div class="fw-semibold small text-primary">${esc(s.nama)} <span class="text-muted fw-normal">(${esc(s.jenis_sim)})</span></div><div class="text-muted" style="font-size:12px;">${esc(s.no_registrasi)} &middot; ${esc(s.perusahaan)}</div></div>
        <div class="text-end">${statusBadge(s.status)}<div class="text-muted" style="font-size:11px;">${esc(s.tanggal)}</div></div>
      </div>`).join('') || '<div class="text-muted small py-3 text-center">Belum ada data SIMPER.</div>';

    const topLokasiHtml = d.analisa.topLokasi.map(l => `<span class="badge rounded-pill bg-light text-dark border me-1 mb-1 px-3 py-2">${esc(l.lokasi)} <strong class="text-primary">${l.total}</strong> <span class="text-danger">(${l.open} open)</span></span>`).join('') || '<span class="text-muted small">Belum ada temuan.</span>';
    const jenisInspeksiHtml = Object.keys(d.analisa.jenisInspeksi).map(k => `<div class="d-flex justify-content-between small py-1 border-bottom"><span>${esc(k)}</span><strong>${d.analisa.jenisInspeksi[k]}</strong></div>`).join('') || '<div class="text-muted small">Belum ada data inspeksi.</div>';

    document.getElementById('view-container').innerHTML = `
      <div class="dbest-hero">
        <div class="dbest-hero-content">
          <div class="small opacity-90">Selamat datang kembali &#128075; &middot; Mode <strong>${esc(role)}</strong></div>
          <h2>${esc(d.user.nama)}</h2>
          <p>Pantau ringkasan MCU, Verifikasi Dokter, Induksi, Mine Permit, dan SIMPER ${esc(APP.settings.company_name)} dalam satu layar.</p>
          <div class="d-flex flex-wrap gap-2">
            <span class="hero-pill"><i class="bi bi-calendar3"></i>${esc(d.tanggalHariIni)}</span>
            <button type="button" class="hero-pill" onclick="navigate('hazard')"><i class="bi bi-exclamation-triangle"></i>Hazard Report</button>
            <button type="button" class="hero-pill" onclick="navigate('inspeksi')"><i class="bi bi-clipboard-check"></i>Inspeksi</button>
            <button type="button" class="hero-pill" onclick="navigate('spip')"><i class="bi bi-truck"></i>SPIP</button>
            ${role === 'Admin' ? `<button type="button" class="hero-pill" onclick="navigate('app_settings')"><i class="bi bi-palette"></i>Edit Nama &amp; Logo</button>` : ''}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-body">
          <h5 class="card-title">Menunggu Persetujuan &amp; Verifikasi</h5>
          <div class="row g-3 mt-1">
            <div class="col-md-4"><div class="approval-tile" onclick="navigate('out_mcu')"><div class="approval-icon green"><i class="bi bi-activity"></i></div><div><div class="fs-3 fw-bold lh-1 text-dark">${d.approvals.mcu}</div><div class="text-muted small mt-1">MCU Siap Approval Owner</div></div></div></div>
            <div class="col-md-4"><div class="approval-tile" onclick="navigate('out_induksi')"><div class="approval-icon blue"><i class="bi bi-person-check"></i></div><div><div class="fs-3 fw-bold lh-1 text-dark">${d.approvals.induksi}</div><div class="text-muted small mt-1">Approval Induksi</div></div></div></div>
            <div class="col-md-4"><div class="approval-tile" onclick="navigate('${role === 'Admin' ? 'verifikasi_mcu' : 'mcu'}')"><div class="approval-icon amber"><i class="bi bi-heart-pulse"></i></div><div><div class="fs-3 fw-bold lh-1 text-dark">${d.approvals.mcuDokter}</div><div class="text-muted small mt-1">MCU di Antrean Dokter</div></div></div></div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-body">
          <div class="d-flex flex-wrap justify-content-between align-items-center">
            <h5 class="card-title">Monitoring Masa Berlaku <span>| MCU &middot; Mine Permit &middot; SIMPER &middot; SPIP</span></h5>
            <a href="javascript:void(0)" class="fw-semibold small" onclick="navigate('monitoring')">Lihat semua &raquo;</a>
          </div>
          <div class="row g-3 mt-1">
            ${monCard('MCU', 'manpower', 'karyawan aktif', d.monitoring.mcu)}
            ${monCard('Mine Permit', 'permit', 'mengikuti MCU', d.monitoring.permit)}
            ${monCard('SIMPER', 'simper', 'izin operator', d.monitoring.simper)}
            ${monCard('SPIP', 'spip', 'unit aktif', d.monitoring.spip)}
          </div>
        </div>
      </div>

      <div class="card"><div class="card-body">
        <div class="d-flex justify-content-between align-items-center"><h5 class="card-title">Perlu Tindak Lanjut <span>| sudah lewat atau &le; 30 hari</span></h5><a href="javascript:void(0)" class="fw-semibold small" onclick="navigate('monitoring')">Lihat semua &raquo;</a></div>
        <div class="table-responsive mt-2"><table class="table table-hover table-dbest mb-0"><thead><tr><th>Modul</th><th>Nama / Unit</th><th>Perusahaan</th><th>Berakhir</th><th>Sisa</th></tr></thead><tbody>${urgentRows}</tbody></table></div>
      </div></div>

      <div class="row g-3 mb-3">
        <div class="col-6 col-lg-3"><div class="kpi-grad-card g-mcu" onclick="navigate('mcu')"><i class="bi bi-heart-pulse kpi-bg-icon"></i><div class="kpi-lbl">Total MCU</div><div class="kpi-val">${d.kpis.mcu}</div><div class="kpi-link">Lihat data <i class="bi bi-arrow-right"></i></div></div></div>
        <div class="col-6 col-lg-3"><div class="kpi-grad-card g-ind" onclick="navigate('induksi')"><i class="bi bi-person-video3 kpi-bg-icon"></i><div class="kpi-lbl">Total Induksi</div><div class="kpi-val">${d.kpis.induksi}</div><div class="kpi-link">Lihat data <i class="bi bi-arrow-right"></i></div></div></div>
        <div class="col-6 col-lg-3"><div class="kpi-grad-card g-mpm" onclick="navigate('permit')"><i class="bi bi-person-badge kpi-bg-icon"></i><div class="kpi-lbl">Total Mine Permit</div><div class="kpi-val">${d.kpis.permit}</div><div class="kpi-link">Lihat data <i class="bi bi-arrow-right"></i></div></div></div>
        <div class="col-6 col-lg-3"><div class="kpi-grad-card g-smp" onclick="navigate('simper')"><i class="bi bi-card-checklist kpi-bg-icon"></i><div class="kpi-lbl">Total SIMPER</div><div class="kpi-val">${d.kpis.simper}</div><div class="kpi-link">Lihat data <i class="bi bi-arrow-right"></i></div></div></div>
        <div class="col-6 col-lg-3"><div class="kpi-grad-card g-auth" onclick="navigate('authority')"><i class="bi bi-award kpi-bg-icon"></i><div class="kpi-lbl">Total Authority</div><div class="kpi-val">${d.kpis.authority}</div><div class="kpi-link">Lihat data <i class="bi bi-arrow-right"></i></div></div></div>
        <div class="col-6 col-lg-3"><div class="kpi-grad-card g-uji" onclick="navigate('uji')"><i class="bi bi-tools kpi-bg-icon"></i><div class="kpi-lbl">Uji Kelayakan</div><div class="kpi-val">${d.kpis.uji}</div><div class="kpi-link">Lihat data <i class="bi bi-arrow-right"></i></div></div></div>
        <div class="col-6 col-lg-3"><div class="kpi-grad-card g-spip" onclick="navigate('spip')"><i class="bi bi-truck-flatbed kpi-bg-icon"></i><div class="kpi-lbl">Total SPIP</div><div class="kpi-val">${d.kpis.spip}</div><div class="kpi-link">Lihat data <i class="bi bi-arrow-right"></i></div></div></div>
        <div class="col-6 col-lg-3"><div class="kpi-grad-card g-ctms" onclick="navigate('ctms_sop')"><i class="bi bi-folder2-open kpi-bg-icon"></i><div class="kpi-lbl">Dokumen CTMS</div><div class="kpi-val">${d.kpis.ctms}</div><div class="kpi-link">Lihat data <i class="bi bi-arrow-right"></i></div></div></div>
      </div>

      <div class="row g-3 mb-4">
        <div class="col-6 col-md-4 col-xl"><div class="mini-card" onclick="navigate('campaign_content')"><div class="mini-card-icon bg-primary-subtle text-primary"><i class="bi bi-megaphone"></i></div><div><div class="fw-bold fs-5 lh-1">${d.kpis.content}</div><div class="small text-muted">Content Campaign</div></div></div></div>
        <div class="col-6 col-md-4 col-xl"><div class="mini-card" onclick="navigate('campaign_article')"><div class="mini-card-icon bg-info-subtle text-info"><i class="bi bi-journal-text"></i></div><div><div class="fw-bold fs-5 lh-1">${d.kpis.article}</div><div class="small text-muted">Article</div></div></div></div>
        <div class="col-6 col-md-4 col-xl"><div class="mini-card" onclick="navigate('fieldbreak')"><div class="mini-card-icon bg-warning-subtle text-warning"><i class="bi bi-broadcast"></i></div><div><div class="fw-bold fs-5 lh-1">${d.kpis.fieldBreak}</div><div class="small text-muted">Field Break</div></div></div></div>
        <div class="col-6 col-md-6 col-xl"><div class="mini-card" onclick="navigate('cuti')"><div class="mini-card-icon bg-danger-subtle text-danger"><i class="bi bi-calendar-check"></i></div><div><div class="fw-bold fs-5 lh-1">${d.kpis.cutiPending}</div><div class="small text-muted">Cuti Pending</div></div></div></div>
        <div class="col-12 col-md-6 col-xl"><div class="mini-card" onclick="navigate('ptw')"><div class="mini-card-icon bg-success-subtle text-success"><i class="bi bi-file-earmark-check"></i></div><div><div class="fw-bold fs-5 lh-1">${d.kpis.ptw}</div><div class="small text-muted">Perizinan Kerja</div></div></div></div>
      </div>

      <div class="row g-3">
        <div class="col-lg-8"><div class="card"><div class="card-body"><h5 class="card-title">Tren Induksi <span>| Tahun 2026</span></h5><div id="chart-induksi"></div></div></div></div>
        <div class="col-lg-4"><div class="card"><div class="card-body"><h5 class="card-title">Status Karyawan</h5><div id="chart-karyawan"></div></div></div></div>
      </div>

      <div class="row g-3">
        <div class="col-lg-5"><div class="card"><div class="card-body"><h5 class="card-title">Reminder Sertifikat Authority</h5><div id="chart-authority"></div></div></div></div>
        <div class="col-lg-7"><div class="card"><div class="card-body"><h5 class="card-title">Segera Diperpanjang <span>| &le; 90 hari</span></h5><div class="table-responsive"><table class="table table-sm table-hover table-dbest mb-0"><thead><tr><th>Nama</th><th>Klasifikasi</th><th>Sertifikasi</th><th>Expired</th><th>Sisa</th></tr></thead><tbody>${authRows}</tbody></table></div></div></div></div>
      </div>

      <div class="row g-3">
        <div class="col-lg-6"><div class="card"><div class="card-body"><h5 class="card-title">SPIP per Perusahaan</h5><div id="chart-spip"></div></div></div></div>
        <div class="col-lg-6"><div class="card"><div class="card-body"><h5 class="card-title">Dokumen CTMS per Kategori</h5><div id="chart-ctms"></div></div></div></div>
      </div>

      <div class="row g-3">
        <div class="col-lg-6"><div class="card"><div class="card-body"><h5 class="card-title">Commissioning <span>| Ringkasan Status</span></h5>
          <div class="row g-2 mt-2">
            <div class="col-4"><div class="p-3 rounded-3 bg-success-subtle text-center" style="cursor:pointer" onclick="navigate('spip')"><div class="fs-3 fw-bold text-success">${d.commStatus.Approve}</div><div class="small fw-semibold text-success">Approve</div></div></div>
            <div class="col-4"><div class="p-3 rounded-3 bg-warning-subtle text-center" style="cursor:pointer" onclick="navigate('out_spip')"><div class="fs-3 fw-bold text-dark">${d.commStatus.Proses}</div><div class="small fw-semibold text-dark">Proses</div></div></div>
            <div class="col-4"><div class="p-3 rounded-3 bg-danger-subtle text-center" style="cursor:pointer" onclick="navigate('spip')"><div class="fs-3 fw-bold text-danger">${d.commStatus.Reject}</div><div class="small fw-semibold text-danger">Reject</div></div></div>
          </div>
        </div></div></div>
        <div class="col-lg-6"><div class="card"><div class="card-body"><h5 class="card-title">SIMPER Terbaru <span>| 5 terakhir</span></h5>${simperLatestHtml}</div></div></div>
      </div>

      <div class="row g-3">
        <div class="col-lg-6"><div class="card"><div class="card-body"><h5 class="card-title">Hazard Report &amp; Inspeksi</h5>
          <div class="mb-3"><div class="d-flex justify-content-between small fw-semibold mb-1"><span>Hazard (${d.hazardStats.persen}% ditutup)</span><span>Ditutup ${d.hazardStats.ditutup} &middot; Terbuka ${d.hazardStats.terbuka}</span></div><div class="progress" style="height:10px;"><div class="progress-bar bg-success" style="width:${d.hazardStats.persen}%"></div></div></div>
          <div class="mb-3"><div class="d-flex justify-content-between small fw-semibold mb-1"><span>Inspeksi (${d.inspeksiStats.persen}% ditutup)</span><span>Ditutup ${d.inspeksiStats.ditutup} &middot; Terbuka ${d.inspeksiStats.terbuka}</span></div><div class="progress" style="height:10px;"><div class="progress-bar bg-primary" style="width:${d.inspeksiStats.persen}%"></div></div></div>
          <div class="small fw-semibold text-muted mb-2">Lokasi temuan terbanyak</div><div>${topLokasiHtml}</div>
        </div></div></div>
        <div class="col-lg-6"><div class="card"><div class="card-body"><h5 class="card-title">Analisa Temuan</h5>
          <div class="row g-3">
            <div class="col-sm-6">
              <div class="small fw-bold text-primary mb-1">Kategori Bahaya</div>
              <div class="d-flex justify-content-between small py-1 border-bottom"><span>Unsafe Action</span><strong>${d.analisa.kategoriBahaya.Unsafe_Action}</strong></div>
              <div class="d-flex justify-content-between small py-1 border-bottom mb-2"><span>Unsafe Condition</span><strong>${d.analisa.kategoriBahaya.Unsafe_Condition}</strong></div>
              <div class="small fw-bold text-primary mb-1">Tingkat Risiko</div>
              <div class="d-flex justify-content-between small py-1 border-bottom"><span class="text-danger fw-semibold">Level Tinggi</span><strong>${d.analisa.tingkatRisiko['Level Tinggi']}</strong></div>
              <div class="d-flex justify-content-between small py-1 border-bottom"><span class="text-warning fw-semibold">Level Sedang</span><strong>${d.analisa.tingkatRisiko['Level Sedang']}</strong></div>
              <div class="d-flex justify-content-between small py-1"><span class="text-info fw-semibold">Level Rendah</span><strong>${d.analisa.tingkatRisiko['Level Rendah']}</strong></div>
            </div>
            <div class="col-sm-6"><div class="small fw-bold text-primary mb-1">Jenis Inspeksi</div>${jenisInspeksiHtml}</div>
          </div>
        </div></div></div>
      </div>

      <div class="card"><div class="card-body"><h5 class="card-title">Manpower per Perusahaan</h5><div id="chart-manpower-corp"></div></div></div>`;

    renderDashboardCharts(d);
  } catch (err) {
    hideLoader();
    document.getElementById('view-container').innerHTML = `<div class="alert alert-danger">${esc(err.message)}</div>`;
  }
}

function renderDashboardCharts(d) {
  const c1 = new ApexCharts(document.querySelector('#chart-induksi'), {
    chart: { type: 'bar', height: 250, toolbar: { show: false } },
    series: [{ name: 'Peserta Induksi', data: d.charts.induksiBulanan }],
    xaxis: { categories: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'] },
    colors: ['#4154f1'], plotOptions: { bar: { borderRadius: 6, columnWidth: '50%' } }, dataLabels: { enabled: false }
  }); c1.render(); APP.charts.push(c1);

  const c2 = new ApexCharts(document.querySelector('#chart-karyawan'), {
    chart: { type: 'donut', height: 250 },
    series: [d.charts.karyawanAktif, d.charts.karyawanNonAktif],
    labels: ['Aktif', 'Non-Aktif'], colors: ['#198754', '#dc3545'], legend: { position: 'bottom' }
  }); c2.render(); APP.charts.push(c2);

  const c3 = new ApexCharts(document.querySelector('#chart-authority'), {
    chart: { type: 'bar', height: 230, toolbar: { show: false } },
    series: [{ name: 'Sertifikat', data: [d.charts.authBuckets.aman, d.charts.authBuckets.perhatian, d.charts.authBuckets.segera, d.charts.authBuckets.kritis] }],
    xaxis: { categories: ['Aman (>180)', 'Perhatian (91-180)', 'Segera (31-90)', 'Kritis (<=30)'] },
    colors: ['#198754', '#0dcaf0', '#ffc107', '#dc3545'], plotOptions: { bar: { distributed: true, borderRadius: 6, horizontal: true } }, legend: { show: false }
  }); c3.render(); APP.charts.push(c3);

  const spipKeys = Object.keys(d.charts.spipByCorp);
  const c4 = new ApexCharts(document.querySelector('#chart-spip'), {
    chart: { type: 'bar', height: 230, toolbar: { show: false } },
    series: [{ name: 'Unit SPIP', data: spipKeys.map(k => d.charts.spipByCorp[k]) }],
    xaxis: { categories: spipKeys.map(k => k.replace('PT ', '')) }, colors: ['#6366f1'], plotOptions: { bar: { borderRadius: 6, horizontal: true } }
  }); c4.render(); APP.charts.push(c4);

  const ctmsKeys = Object.keys(d.charts.ctmsByCat);
  const c5 = new ApexCharts(document.querySelector('#chart-ctms'), {
    chart: { type: 'bar', height: 230, toolbar: { show: false } },
    series: [{ name: 'Dokumen', data: ctmsKeys.map(k => d.charts.ctmsByCat[k]) }],
    xaxis: { categories: ctmsKeys }, colors: ['#134e5e'], plotOptions: { bar: { borderRadius: 6 } }
  }); c5.render(); APP.charts.push(c5);

  const corps = d.charts.manpowerByCorp;
  const c6 = new ApexCharts(document.querySelector('#chart-manpower-corp'), {
    chart: { type: 'bar', height: 260, stacked: true, toolbar: { show: false } },
    series: [
      { name: 'Expired', data: corps.map(c => c.expired) },
      { name: '<= 30 hari', data: corps.map(c => c.kritis) },
      { name: '31-60 hari', data: corps.map(c => c.waspada) },
      { name: '> 60 hari', data: corps.map(c => c.aman) }
    ],
    xaxis: { categories: corps.map(c => c.perusahaan.replace('PT ', '')) },
    colors: ['#dc3545', '#fd7e14', '#ffc107', '#198754'], legend: { position: 'top' }
  }); c6.render(); APP.charts.push(c6);
}

/* ============================================================================
 * 6. HALAMAN KHUSUS ROLE DOKTER: VERIFIKASI MCU (/verifikasi_mcu)
 * ============================================================================ */
async function renderDoctorMcuPage() {
  document.getElementById('page-title').textContent = 'Verifikasi Hasil Medical Check Up (Dokter)';
  document.getElementById('page-breadcrumb').textContent = 'Klinik & Medis / Verifikasi MCU';
  showLoader('Memuat antrean MCU...');

  try {
    const res = await gasCall('apiGetModuleData', APP.token, 'MCU', null);
    APP.moduleDataCache = res.rows || [];
    hideLoader();
    drawDoctorMcuView();
  } catch (err) {
    hideLoader();
    document.getElementById('view-container').innerHTML = `<div class="alert alert-danger">${esc(err.message)}</div>`;
  }
}

function drawDoctorMcuView() {
  const rows = APP.moduleDataCache;
  const pending = rows.filter(r => ['menunggu dokter', 'open', ''].includes(String(r.status_medis || r.status || '').toLowerCase()));
  const verified = rows.filter(r => String(r.status_medis || '').toLowerCase() === 'verified medis');
  const rujukan = rows.filter(r => String(r.status_medis || '').toLowerCase().includes('rujukan'));

  const trs = rows.map((r, i) => `
    <tr>
      <td>${i + 1}</td>
      <td class="fw-semibold text-primary">${esc(r.no_registrasi)}</td>
      <td>${esc(r.tanggal_mcu)}</td>
      <td><div class="fw-semibold">${esc(r.title)}</div><div class="small text-muted">${esc(r.perusahaan)} &middot; ${esc(r.jumlah_manpower || '1')} orang</div></td>
      <td>${statusBadge(r.hasil || 'Menunggu Pemeriksaan')}</td>
      <td>${statusBadge(r.status_medis || 'Menunggu Dokter')}</td>
      <td class="small">${esc(r.dokter_pemeriksa || '-')}<div class="text-muted">${esc(r.verified_at || '')}</div></td>
      <td>${statusBadge(r.status)}</td>
      <td class="text-nowrap">
        <button class="btn btn-success btn-sm rounded-pill px-3" onclick="openDoctorVerifyModal('${esc(r.id)}')">
          <i class="bi bi-heart-pulse me-1"></i>Verifikasi
        </button>
      </td>
    </tr>`).join('') || '<tr><td colspan="9" class="text-center text-muted py-4">Belum ada data MCU.</td></tr>';

  document.getElementById('view-container').innerHTML = `
    <div class="row g-3 mb-3">
      <div class="col-md-4"><div class="card mb-0"><div class="card-body"><div class="small text-muted">Antrean Menunggu Dokter</div><div class="fs-2 fw-bold text-warning">${pending.length}</div></div></div></div>
      <div class="col-md-4"><div class="card mb-0"><div class="card-body"><div class="small text-muted">Sudah Verified Medis</div><div class="fs-2 fw-bold text-success">${verified.length}</div></div></div></div>
      <div class="col-md-4"><div class="card mb-0"><div class="card-body"><div class="small text-muted">Perlu Rujukan / Unfit</div><div class="fs-2 fw-bold text-danger">${rujukan.length}</div></div></div></div>
    </div>
    <div class="card"><div class="card-body">
      <h5 class="card-title">Daftar Pengajuan MCU untuk Verifikasi Dokter</h5>
      <div class="table-responsive"><table class="table table-hover table-dbest mb-0">
        <thead><tr><th>No</th><th>No Registrasi</th><th>Tgl MCU</th><th>Pengajuan &amp; Perusahaan</th><th>Hasil Medis</th><th>Status Dokter</th><th>Dokter Pemeriksa</th><th>Status Final</th><th>Aksi</th></tr></thead>
        <tbody>${trs}</tbody>
      </table></div>
    </div></div>`;
}

function openDoctorVerifyModal(id) {
  const rec = APP.moduleDataCache.find(r => r.id === id);
  if (!rec) return;
  APP.verifyingMcuId = id;
  const fileBtn = (rec.file_url && String(rec.file_url).startsWith('http'))
    ? `<a href="${esc(rec.file_url)}" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill"><i class="bi bi-file-earmark-medical me-1"></i>Buka Lampiran Hasil Lab / MCU</a>`
    : '<span class="small text-muted">Tidak ada lampiran berkas.</span>';

  document.getElementById('doctorVerifyBody').innerHTML = `
    <div class="p-3 bg-light rounded-3 mb-3 small">
      <div class="fw-bold text-primary">${esc(rec.no_registrasi)} &mdash; ${esc(rec.title)}</div>
      <div class="text-muted">${esc(rec.perusahaan)} &middot; Tanggal MCU: ${esc(rec.tanggal_mcu)} &middot; Jumlah: ${esc(rec.jumlah_manpower || '1')} orang</div>
      <div class="mt-2">${fileBtn}</div>
    </div>
    <div class="row g-3">
      <div class="col-md-6">
        <label class="form-label small fw-semibold">Hasil Pemeriksaan Medis *</label>
        <select name="hasil" class="form-select" required>
          ${['Fit to Work', 'Fit with Note', 'Unfit Temporary', 'Unfit Permanent'].map(o => `<option value="${o}" ${rec.hasil === o ? 'selected' : ''}>${o}</option>`).join('')}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label small fw-semibold">Keputusan Verifikasi Dokter *</label>
        <select name="status_medis" class="form-select" required>
          <option value="Verified Medis" ${rec.status_medis === 'Verified Medis' ? 'selected' : ''}>Verified Medis (Teruskan ke Approval Owner)</option>
          <option value="Perlu Rujukan / Unfit" ${rec.status_medis === 'Perlu Rujukan / Unfit' ? 'selected' : ''}>Perlu Rujukan / Unfit (Tahan Pengajuan)</option>
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label small fw-semibold">Masa Berlaku / Expired MCU *</label>
        <input type="date" name="tanggal_expired" class="form-control" value="${esc(rec.tanggal_expired || '')}" required>
      </div>
      <div class="col-md-6">
        <label class="form-label small fw-semibold">Dokter Pemeriksa</label>
        <input class="form-control bg-light" value="${esc(APP.user ? APP.user.nama : '')}" readonly>
      </div>
      <div class="col-12">
        <label class="form-label small fw-semibold">Catatan &amp; Rekomendasi Medis Dokter</label>
        <textarea name="catatan_dokter" class="form-control" rows="3" placeholder="Contoh: Tekanan darah & EKG normal, atau catatan pembatasan kerja tertentu...">${esc(rec.catatan_dokter || '')}</textarea>
      </div>
    </div>`;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('doctorVerifyModal')).show();
}

async function handleSubmitDoctorVerify(e) {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  showLoader('Menyimpan hasil verifikasi medis dokter...');
  try {
    await gasCall('apiDoctorVerifyMcu', APP.token, APP.verifyingMcuId, payload);
    hideLoader();
    bootstrap.Modal.getInstance(document.getElementById('doctorVerifyModal')).hide();
    Swal.fire({ icon: 'success', title: 'Verifikasi Medis Tersimpan!', text: 'Status pengajuan MCU telah diperbarui.', timer: 1600, showConfirmButton: false });
    navigate(APP.currentRoute);
  } catch (err) {
    hideLoader();
    Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
  }
}

/* ============================================================================
 * 7. RUANG EDITING NAMA & LOGO APLIKASI + FAQ (KHUSUS ROLE ADMIN)
 * ============================================================================ */
function renderAppSettingsPage() {
  document.getElementById('page-title').textContent = 'Pengaturan Nama, Logo & Branding Aplikasi';
  document.getElementById('page-breadcrumb').textContent = 'Menu Khusus Admin / Nama & Logo Aplikasi';
  const s = APP.settings;
  let faqItems = [];
  try { faqItems = JSON.parse(s.faq_json || '[]'); } catch (e) { faqItems = []; }

  const logoPreview = (s.logo_url && s.logo_url.trim())
    ? `<img src="${esc(s.logo_url)}" id="settings-logo-preview" style="max-height:64px;max-width:200px;object-fit:contain;" class="rounded border p-1 bg-white">`
    : `<div id="settings-logo-preview" class="d-inline-flex align-items-center justify-content-center p-2 bg-white border rounded">${DEFAULT_SVG_LOGO}</div>`;

  document.getElementById('view-container').innerHTML = `
    <form onsubmit="handleSaveAppBranding(event)">
      <div class="row g-3">
        <div class="col-lg-7">
          <div class="card"><div class="card-body">
            <h5 class="card-title"><i class="bi bi-type me-1 text-primary"></i>Identitas &amp; Nama Aplikasi</h5>
            <div class="row g-3 mt-1">
              <div class="col-md-6">
                <label class="form-label small fw-semibold">Nama Aplikasi *</label>
                <input name="app_name" id="inp-brand-app-name" class="form-control" value="${esc(s.app_name)}" required placeholder="Contoh: OHSE Portal" oninput="previewBrandIdentity()">
              </div>
              <div class="col-md-6">
                <label class="form-label small fw-semibold">Nama Perusahaan <span class="text-muted fw-normal">(bebas diubah / dikosongkan)</span></label>
                <input name="company_name" id="inp-brand-company-name" class="form-control" value="${esc(s.company_name)}" placeholder="Contoh: PT Nama Perusahaan Anda" oninput="previewBrandIdentity()">
                <div class="form-text">Otomatis mengganti nama perusahaan di Landing Page, Login, Dashboard, Contact &amp; Kartu Cetak.</div>
              </div>
              <div class="col-12">
                <div class="p-2 px-3 rounded-3 bg-primary-subtle border border-primary-subtle small d-flex flex-wrap align-items-center justify-content-between gap-2">
                  <span><i class="bi bi-eye me-1 text-primary"></i>Pratinjau Judul: <strong id="preview-brand-title">${esc(s.app_name)}${s.company_name ? ' | ' + esc(s.company_name) : ''}</strong></span>
                  <button type="button" class="btn btn-sm btn-outline-primary rounded-pill py-0 px-2" onclick="syncFooterFromBrand()">Samakan Teks Footer</button>
                </div>
              </div>
              <div class="col-12">
                <label class="form-label small fw-semibold">Slogan Hero (Landing Page &amp; Login)</label>
                <input name="app_tagline" class="form-control" value="${esc(s.app_tagline)}">
              </div>
              <div class="col-12">
                <label class="form-label small fw-semibold">Deskripsi Landing Page</label>
                <textarea name="app_subtitle" class="form-control" rows="2">${esc(s.app_subtitle)}</textarea>
              </div>
              <div class="col-md-6">
                <label class="form-label small fw-semibold">Teks Badge Hero</label>
                <input name="hero_badge" class="form-control" value="${esc(s.hero_badge)}">
              </div>
              <div class="col-md-6">
                <label class="form-label small fw-semibold">Teks Footer Copyright</label>
                <input name="footer_text" class="form-control" value="${esc(s.footer_text)}">
              </div>
            </div>
          </div></div>

          <div class="card"><div class="card-body">
            <h5 class="card-title"><i class="bi bi-telephone me-1 text-primary"></i>Informasi Kontak (Landing Page &amp; Halaman Contact)</h5>
            <div class="row g-3 mt-1">
              <div class="col-md-6"><label class="form-label small fw-semibold">Email Support</label><input name="contact_email" class="form-control" value="${esc(s.contact_email)}"></div>
              <div class="col-md-6"><label class="form-label small fw-semibold">No Telepon / Hotline</label><input name="contact_phone" class="form-control" value="${esc(s.contact_phone)}"></div>
              <div class="col-12"><label class="form-label small fw-semibold">Alamat Site / Kantor</label><input name="contact_address" class="form-control" value="${esc(s.contact_address)}"></div>
            </div>
          </div></div>
        </div>

        <div class="col-lg-5">
          <div class="card"><div class="card-body">
            <h5 class="card-title"><i class="bi bi-image me-1 text-primary"></i>Pengaturan Logo Aplikasi</h5>
            <div class="text-center p-3 bg-light rounded-4 border mb-3" id="logo-preview-box">
              ${logoPreview}
              <div class="small text-muted mt-2">Pratinjau logo aktif (tampil di Landing, Login, Header &amp; Kartu Cetak)</div>
            </div>
            <div class="mb-3">
              <label class="form-label small fw-semibold">Opsi 1: Unggah File Logo (PNG/JPG/SVG)</label>
              <input type="file" accept="image/*" class="form-control form-control-sm" onchange="handleUploadBrandLogo(this)">
              <div class="form-text">Logo diunggah otomatis ke Google Drive dan langsung terpasang.</div>
            </div>
            <div class="mb-3">
              <label class="form-label small fw-semibold">Opsi 2: URL Gambar Logo Langsung</label>
              <input type="text" name="logo_url" id="inp-brand-logo-url" class="form-control form-control-sm" value="${esc(s.logo_url)}" placeholder="https://... (kosongkan untuk logo default)" oninput="previewLogoUrl(this.value)">
            </div>
            <button type="button" class="btn btn-outline-secondary btn-sm rounded-pill w-100" onclick="resetDefaultLogo()">
              <i class="bi bi-arrow-counterclockwise me-1"></i>Gunakan Logo Default Bawaan
            </button>
          </div></div>

          <div class="card"><div class="card-body">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <h5 class="card-title mb-0"><i class="bi bi-question-circle me-1 text-primary"></i>Daftar F.A.Q</h5>
              <button type="button" class="btn btn-sm btn-outline-primary rounded-pill" onclick="addFaqEditorRow()"><i class="bi bi-plus-lg"></i> Tambah</button>
            </div>
            <div id="faq-editor-list">${faqItems.map((it, idx) => renderFaqRowInput(it.q, it.a, idx)).join('')}</div>
          </div></div>
        </div>

        <div class="col-12 text-end">
          <button type="submit" class="btn btn-primary btn-lg rounded-pill px-5 shadow">
            <i class="bi bi-check2-circle me-1"></i>Simpan Semua Perubahan Branding
          </button>
        </div>
      </div>
    </form>`;
}

function renderFaqRowInput(q = '', a = '') {
  return `<div class="p-2 border rounded-3 mb-2 bg-light faq-edit-item">
    <input class="form-control form-control-sm mb-1 faq-q" placeholder="Pertanyaan..." value="${esc(q)}">
    <textarea class="form-control form-control-sm mb-1 faq-a" rows="2" placeholder="Jawaban...">${esc(a)}</textarea>
    <div class="text-end"><button type="button" class="btn btn-link btn-sm text-danger p-0" onclick="this.closest('.faq-edit-item').remove()">Hapus</button></div>
  </div>`;
}

function addFaqEditorRow() {
  document.getElementById('faq-editor-list').insertAdjacentHTML('beforeend', renderFaqRowInput());
}

function previewLogoUrl(url) {
  const box = document.getElementById('logo-preview-box');
  if (!box) return;
  const img = (url && url.trim())
    ? `<img src="${esc(url.trim())}" style="max-height:64px;max-width:200px;object-fit:contain;" class="rounded border p-1 bg-white">`
    : `<div class="d-inline-flex align-items-center justify-content-center p-2 bg-white border rounded">${DEFAULT_SVG_LOGO}</div>`;
  box.innerHTML = img + '<div class="small text-muted mt-2">Pratinjau logo baru (klik Simpan untuk menerapkan permanen)</div>';
}

function resetDefaultLogo() {
  document.getElementById('inp-brand-logo-url').value = '';
  previewLogoUrl('');
}

function previewBrandIdentity() {
  const appN = (document.getElementById('inp-brand-app-name')?.value || 'OHSE Portal').trim();
  const compN = (document.getElementById('inp-brand-company-name')?.value || '').trim();
  const el = document.getElementById('preview-brand-title');
  if (el) el.textContent = compN ? (appN + ' | ' + compN) : appN;
}

function syncFooterFromBrand() {
  const appN = (document.getElementById('inp-brand-app-name')?.value || 'OHSE Portal').trim();
  const compN = (document.getElementById('inp-brand-company-name')?.value || '').trim();
  const ft = document.querySelector('input[name="footer_text"]');
  if (ft) ft.value = '© Copyright ' + appN + (compN ? (' · ' + compN) : '') + ' ' + new Date().getFullYear();
}

function handleUploadBrandLogo(fileInput) {
  const file = fileInput.files && fileInput.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    Swal.fire({ icon: 'warning', title: 'File terlalu besar', text: 'Ukuran maksimum logo adalah 5 MB.' });
    return;
  }
  const reader = new FileReader();
  reader.onload = async function () {
    const base64 = String(reader.result || '').split(',')[1];
    showLoader('Mengunggah logo ke Google Drive...');
    try {
      const res = await gasCall('apiUploadLogo', APP.token, file.name, file.type, base64);
      hideLoader();
      document.getElementById('inp-brand-logo-url').value = res.url;
      previewLogoUrl(res.url);
      Swal.fire({ icon: 'success', title: 'Logo Terunggah', text: 'Klik "Simpan Semua Perubahan Branding" untuk menerapkan.', timer: 2000, showConfirmButton: false });
    } catch (err) {
      hideLoader();
      Swal.fire({ icon: 'error', title: 'Gagal Unggah Logo', text: err.message });
    }
  };
  reader.readAsDataURL(file);
}

async function handleSaveAppBranding(e) {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  const faqArr = [];
  document.querySelectorAll('#faq-editor-list .faq-edit-item').forEach(el => {
    const q = el.querySelector('.faq-q').value.trim();
    const a = el.querySelector('.faq-a').value.trim();
    if (q && a) faqArr.push({ q, a });
  });
  payload.faq_json = JSON.stringify(faqArr);

  showLoader('Menyimpan pengaturan aplikasi...');
  try {
    const res = await gasCall('apiSaveAppSettings', APP.token, payload);
    hideLoader();
    applyAppBranding(res.settings);
    Swal.fire({ icon: 'success', title: 'Pengaturan Disimpan!', text: 'Nama aplikasi, logo, kontak, & FAQ berhasil diperbarui di seluruh halaman.' });
  } catch (err) {
    hideLoader();
    Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
  }
}

/* ============================================================================
 * 8. MENU LOG AKTIVITAS (KHUSUS ROLE ADMIN)
 * ============================================================================ */
async function renderActivityLogPage() {
  document.getElementById('page-title').textContent = 'Log Aktivitas Sistem';
  document.getElementById('page-breadcrumb').textContent = 'Menu Khusus Admin / Log Aktivitas';
  document.getElementById('page-actions').innerHTML = `
    <div class="d-flex gap-2">
      <button class="btn btn-outline-secondary btn-sm rounded-pill px-3" onclick="exportLogsCsv()"><i class="bi bi-download me-1"></i>Export CSV</button>
      <button class="btn btn-primary btn-sm rounded-pill px-3" onclick="renderActivityLogPage()"><i class="bi bi-arrow-clockwise me-1"></i>Muat Ulang</button>
    </div>`;

  showLoader('Memuat log aktivitas...');
  try {
    const res = await gasCall('apiGetActivityLogs', APP.token);
    APP.logsCache = res.logs || [];
    hideLoader();
    drawActivityLogTable();
  } catch (err) {
    hideLoader();
    document.getElementById('view-container').innerHTML = `<div class="alert alert-danger">${esc(err.message)}</div>`;
  }
}

function drawActivityLogTable() {
  const logs = APP.logsCache;
  const f = APP.activeFilters;
  const filtered = logs.filter(l => {
    if (f.role && String(l.user_role || '') !== f.role) return false;
    if (f.modul && String(l.modul || '') !== f.modul) return false;
    if (f.q) {
      const q = f.q.toLowerCase();
      return Object.values(l).some(v => String(v || '').toLowerCase().includes(q));
    }
    return true;
  });

  const moduls = [...new Set(logs.map(l => l.modul).filter(Boolean))];
  const trs = filtered.slice(0, 200).map((l, i) => `
    <tr>
      <td>${i + 1}</td>
      <td class="text-nowrap small">${esc(l.waktu)}</td>
      <td class="small fw-semibold">${esc(l.user_email)}</td>
      <td><span class="badge rounded-pill role-pill-${esc(l.user_role)}">${esc(l.user_role || 'System')}</span></td>
      <td><span class="badge bg-light text-dark border">${esc(l.modul)}</span></td>
      <td class="small fw-bold text-primary">${esc(l.aksi)}</td>
      <td class="small">${esc(l.ringkasan)}</td>
    </tr>`).join('') || '<tr><td colspan="7" class="text-center text-muted py-4">Tidak ada log sesuai filter.</td></tr>';

  document.getElementById('view-container').innerHTML = `
    <div class="card"><div class="card-body">
      <div class="row g-2 align-items-center mb-3">
        <div class="col-md-4"><input class="form-control form-control-sm" placeholder="Cari email, aksi, ringkasan..." value="${esc(f.q)}" oninput="APP.activeFilters.q=this.value;drawActivityLogTable()"></div>
        <div class="col-md-3"><select class="form-select form-select-sm" onchange="APP.activeFilters.role=this.value;drawActivityLogTable()">
          <option value="">Semua Role</option>
          ${['Admin', 'Owner', 'Dokter', 'Kontraktor', 'System'].map(r => `<option value="${r}" ${f.role === r ? 'selected' : ''}>${r}</option>`).join('')}
        </select></div>
        <div class="col-md-3"><select class="form-select form-select-sm" onchange="APP.activeFilters.modul=this.value;drawActivityLogTable()">
          <option value="">Semua Modul</option>
          ${moduls.map(m => `<option value="${esc(m)}" ${f.modul === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}
        </select></div>
        <div class="col-md-2 text-end small text-muted"><strong>${filtered.length}</strong> catatan</div>
      </div>
      <div class="table-responsive"><table class="table table-sm table-hover table-dbest mb-0">
        <thead><tr><th>#</th><th>Waktu</th><th>Email Pengguna</th><th>Role</th><th>Modul</th><th>Aksi</th><th>Ringkasan Aktivitas</th></tr></thead>
        <tbody>${trs}</tbody>
      </table></div>
    </div></div>`;
}

function exportLogsCsv() {
  if (!APP.logsCache.length) return;
  const keys = ['id', 'waktu', 'user_email', 'user_role', 'modul', 'aksi', 'ringkasan'];
  const lines = [keys.join(',')].concat(APP.logsCache.map(r => keys.map(k => `"${String(r[k] || '').replace(/"/g, '""')}"`).join(',')));
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `LOG_AKTIVITAS_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
}

/* ============================================================================
 * 9. GENERIC CRUD MODULE ENGINE (WITH 4-ROLE RBAC BUTTON GUARDS)
 * ============================================================================ */
async function renderGenericModule(route, cfg) {
  document.getElementById('page-title').textContent = cfg.title;
  document.getElementById('page-breadcrumb').textContent = cfg.breadcrumb;

  const canCreate = !isRole('Dokter') && cfg.fields && cfg.fields.length > 0;
  const actionsHtml = [];
  if (cfg.hasSyncMcu && isRole('Admin', 'Owner')) {
    actionsHtml.push(`<button class="btn btn-outline-primary btn-sm rounded-pill px-3" onclick="handleSyncPermitMcu()"><i class="bi bi-arrow-repeat me-1"></i>Sinkronkan dari MCU</button>`);
  }
  actionsHtml.push(`<button class="btn btn-outline-secondary btn-sm rounded-pill px-3" onclick="exportCurrentCsv()"><i class="bi bi-download me-1"></i>Export CSV</button>`);
  if (canCreate) {
    const lbl = isRole('Kontraktor') ? 'Buat Pengajuan Baru' : 'Tambah Data';
    actionsHtml.push(`<button class="btn btn-primary btn-sm rounded-pill px-3" onclick="openFormModal('${route}')"><i class="bi bi-plus-lg me-1"></i>${lbl}</button>`);
  }
  document.getElementById('page-actions').innerHTML = `<div class="d-flex flex-wrap gap-2">${actionsHtml.join('')}</div>`;

  showLoader('Memuat ' + cfg.title + '...');
  try {
    const res = await gasCall('apiGetModuleData', APP.token, cfg.sheet, cfg.fixedFilter || null);
    APP.moduleDataCache = res.rows || [];
    if (res.companies && res.companies.length) APP.companiesCache = res.companies;
    hideLoader();
    drawGenericModuleView(route, cfg);
  } catch (err) {
    hideLoader();
    document.getElementById('view-container').innerHTML = `<div class="alert alert-danger">${esc(err.message)}</div>`;
  }
}

function drawGenericModuleView(route, cfg) {
  const rows = APP.moduleDataCache;
  let zoneCardsHtml = '';

  if (cfg.hasZoneCards) {
    const zc = { all: rows.length, expired: 0, kritis: 0, waspada: 0, aman: 0, kosong: 0 };
    rows.forEach(r => { if (zc.hasOwnProperty(r._zone)) zc[r._zone]++; });
    const cardBtn = (key, label, dotColor) => `
      <div class="col-6 col-md-4 col-xl-2"><button type="button" class="zone-filter-card ${APP.activeFilters.zone === key ? 'active' : ''}" onclick="setModuleFilter('zone','${key}')">
        <div class="small text-muted d-flex align-items-center"><span class="mb-dot" style="background:${dotColor}"></span>${label}</div>
        <div class="fs-4 fw-bold text-dark mt-1">${zc[key]}</div>
      </button></div>`;
    zoneCardsHtml = `<div class="row g-2 mb-3">
      ${cardBtn('all', 'Semua data', '#4154f1')} ${cardBtn('expired', 'Expired', 'var(--mb-expired)')}
      ${cardBtn('kritis', '<= 30 hari', 'var(--mb-kritis)')} ${cardBtn('waspada', '31-60 hari', 'var(--mb-waspada)')}
      ${cardBtn('aman', '> 60 hari', 'var(--mb-aman)')} ${cardBtn('kosong', 'Belum diisi', 'var(--mb-kosong)')}
    </div>`;
  }

  const companyFilterHtml = (cfg.hasCompanyFilter && !isRole('Kontraktor')) ? `
    <div class="col-md-3"><select class="form-select form-select-sm" onchange="setModuleFilter('company', this.value)">
      <option value="">Semua perusahaan</option>
      ${getCompanyOptions().map(c => `<option value="${esc(c)}" ${APP.activeFilters.company === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
    </select></div>` : '';

  const dateFilterHtml = cfg.hasDateFilter ? `
    <div class="col-6 col-md-2"><input type="date" class="form-control form-control-sm" value="${esc(APP.activeFilters.startDate)}" onchange="setModuleFilter('startDate', this.value)"></div>
    <div class="col-6 col-md-2"><input type="date" class="form-control form-control-sm" value="${esc(APP.activeFilters.endDate)}" onchange="setModuleFilter('endDate', this.value)"></div>` : '';

  const filtered = rows.filter(r => {
    if (APP.activeFilters.zone && APP.activeFilters.zone !== 'all' && r._zone !== APP.activeFilters.zone) return false;
    if (APP.activeFilters.company && String(r.perusahaan || '') !== APP.activeFilters.company) return false;
    if (cfg.hasDateFilter && cfg.dateCol) {
      const dt = String(r[cfg.dateCol] || '').substring(0, 10);
      if (APP.activeFilters.startDate && dt < APP.activeFilters.startDate) return false;
      if (APP.activeFilters.endDate && dt > APP.activeFilters.endDate) return false;
    }
    if (APP.activeFilters.q) {
      const q = APP.activeFilters.q.toLowerCase();
      return Object.values(r).some(v => String(v || '').toLowerCase().includes(q));
    }
    return true;
  });

  const thead = cfg.columns.map(c => `<th>${esc(c.label)}</th>`).join('');
  const tbody = filtered.map((r, idx) => {
    const tds = cfg.columns.map(c => {
      const v = r[c.key];
      if (c.type === 'status') return `<td>${statusBadge(v)}</td>`;
      if (c.type === 'expiry') return `<td><div>${esc(v || '-')}</div>${zoneBadge(r._zone, r._sisaLabel)}</td>`;
      if (c.type === 'risk') return `<td>${riskBadge(v)}</td>`;
      if (c.type === 'aspect') return `<td>${aspectBadge(v)}</td>`;
      return `<td>${esc(v || '-')}</td>`;
    }).join('');

    const isApproved = ['approve', 'closed', 'disahkan ktt'].includes(String(r.status || '').toLowerCase());
    const allowEdit = !isRole('Dokter') && cfg.fields && cfg.fields.length && !(isRole('Kontraktor') && isApproved);
    const allowDelete = !isRole('Dokter') && !(isRole('Kontraktor') && isApproved);
    const showDoctorBtn = cfg.hasDoctorAction && isRole('Dokter', 'Admin');

    return `<tr>
      <td>${idx + 1}</td>${tds}
      <td class="text-nowrap">
        <button class="btn btn-sm btn-outline-primary py-0 px-2" onclick="openDetailModal('${route}','${esc(r.id)}')" title="Detail"><i class="bi bi-eye"></i></button>
        ${showDoctorBtn ? `<button class="btn btn-sm btn-success py-0 px-2" onclick="openDoctorVerifyModal('${esc(r.id)}')" title="Verifikasi Medis Dokter"><i class="bi bi-heart-pulse"></i></button>` : ''}
        ${allowEdit ? `<button class="btn btn-sm btn-outline-warning py-0 px-2" onclick="openFormModal('${route}','${esc(r.id)}')" title="Edit"><i class="bi bi-pencil"></i></button>` : ''}
        ${allowDelete ? `<button class="btn btn-sm btn-outline-danger py-0 px-2" onclick="handleDeleteRecord('${route}','${esc(r.id)}')" title="Hapus"><i class="bi bi-trash"></i></button>` : ''}
      </td>
    </tr>`;
  }).join('') || `<tr><td colspan="${cfg.columns.length + 2}" class="text-center text-muted py-4">Tidak ada data sesuai filter.</td></tr>`;

  const contractorBanner = isRole('Kontraktor')
    ? `<div class="alert alert-warning py-2 small mb-3"><i class="bi bi-info-circle me-1"></i><strong>Mode Kontraktor (${esc(APP.user.perusahaan)}):</strong> Anda hanya melihat &amp; mengelola pengajuan perusahaan Anda. Status approval diproses oleh Dokter / Owner OHSE.</div>`
    : '';

  document.getElementById('view-container').innerHTML = `
    ${contractorBanner}
    ${zoneCardsHtml}
    <div class="card"><div class="card-body">
      <div class="row g-2 align-items-center mb-3">
        <div class="col-md-4"><div class="input-group input-group-sm"><span class="input-group-text bg-light"><i class="bi bi-search"></i></span>
          <input type="text" class="form-control" placeholder="Cari data..." value="${esc(APP.activeFilters.q)}" oninput="setModuleFilter('q', this.value)"></div></div>
        ${companyFilterHtml}${dateFilterHtml}
        <div class="col-auto ms-auto small text-muted">Menampilkan <strong>${filtered.length}</strong> / ${rows.length}</div>
      </div>
      <div class="table-responsive"><table class="table table-hover table-dbest mb-0">
        <thead><tr><th>No</th>${thead}<th>Aksi</th></tr></thead><tbody>${tbody}</tbody>
      </table></div>
    </div></div>`;
}

function setModuleFilter(key, val) {
  APP.activeFilters[key] = val;
  const cfg = resolveConfig(APP.currentRoute);
  if (cfg) drawGenericModuleView(APP.currentRoute, cfg);
}

/* ============================================================================
 * 10. FORM MODAL, DRIVE UPLOAD, DETAIL + OWNER APPROVAL & PRINT CARD
 * ============================================================================ */
function openFormModal(route, editId = null) {
  const cfg = resolveConfig(route);
  if (!cfg || !cfg.fields) return;
  APP.editingRoute = route;
  APP.editingSheet = cfg.sheet;
  APP.editingId = editId;

  const existing = editId ? APP.moduleDataCache.find(r => r.id === editId) : null;
  document.getElementById('formModalTitle').textContent = (existing ? 'Edit ' : (isRole('Kontraktor') ? 'Buat Pengajuan ' : 'Tambah ')) + cfg.title;

  const html = cfg.fields.filter(f => !(f.ownerOnly && isRole('Kontraktor'))).map(f => {
    let val = existing ? (existing[f.key] || '') : (f.defaultValue || '');
    if (f.type === 'company' && isRole('Kontraktor')) val = APP.user.perusahaan;
    if (f.type === 'hidden') return `<input type="hidden" name="${esc(f.key)}" value="${esc(val)}">`;

    const req = f.required ? 'required' : '';
    const star = f.required ? '<span class="text-danger">*</span>' : '';

    if (f.type === 'textarea') {
      return `<div class="col-12"><label class="form-label small fw-semibold">${esc(f.label)} ${star}</label><textarea class="form-control form-control-sm" rows="3" name="${esc(f.key)}" ${req}>${esc(val)}</textarea></div>`;
    }
    if (f.type === 'select' || f.type === 'company') {
      const opts = f.type === 'company' ? getCompanyOptions() : (f.options || []);
      return `<div class="col-md-6"><label class="form-label small fw-semibold">${esc(f.label)} ${star}</label>
        <select class="form-select form-select-sm" name="${esc(f.key)}" ${req}>
          ${!isRole('Kontraktor') || f.type !== 'company' ? `<option value="">-- Pilih ${esc(f.label)} --</option>` : ''}
          ${opts.map(o => `<option value="${esc(o)}" ${String(val) === String(o) ? 'selected' : ''}>${esc(o)}</option>`).join('')}
        </select></div>`;
    }
    if (f.type === 'file') {
      return `<div class="col-12"><label class="form-label small fw-semibold">${esc(f.label)} (Upload ke Google Drive)</label>
        <div class="input-group input-group-sm">
          <input type="text" class="form-control" name="${esc(f.key)}" id="inp-${esc(f.key)}" value="${esc(val)}" placeholder="URL lampiran atau pilih file...">
          <input type="file" class="form-control" onchange="handleDriveFileUpload(this, 'inp-${esc(f.key)}')">
        </div></div>`;
    }
    return `<div class="col-md-6"><label class="form-label small fw-semibold">${esc(f.label)} ${star}</label>
      <input type="${esc(f.type || 'text')}" class="form-control form-control-sm" name="${esc(f.key)}" value="${esc(val)}" placeholder="${esc(f.placeholder || '')}" ${req}></div>`;
  }).join('');

  document.getElementById('formModalBody').innerHTML = `<div class="row g-3">${html}</div>`;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('formModal')).show();
}

function handleDriveFileUpload(fileInput, targetTextId) {
  const file = fileInput.files && fileInput.files[0];
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) {
    Swal.fire({ icon: 'warning', title: 'Ukuran Terlalu Besar', text: 'Maksimal 10 MB.' });
    fileInput.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = async function () {
    const base64 = String(reader.result || '').split(',')[1];
    showLoader('Mengunggah file ke Google Drive...');
    try {
      const res = await gasCall('apiUploadAttachment', APP.token, file.name, file.type, base64);
      hideLoader();
      document.getElementById(targetTextId).value = res.url;
      Swal.fire({ icon: 'success', title: 'Berhasil Diunggah', text: res.fileName, timer: 1400, showConfirmButton: false });
    } catch (err) {
      hideLoader();
      Swal.fire({ icon: 'error', title: 'Gagal Unggah', text: err.message });
    }
  };
  reader.readAsDataURL(file);
}

async function handleSaveDynamicForm(e) {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  if (APP.editingId) payload.id = APP.editingId;
  showLoader('Menyimpan data...');
  try {
    await gasCall('apiSaveRecord', APP.token, APP.editingSheet, payload);
    hideLoader();
    bootstrap.Modal.getInstance(document.getElementById('formModal')).hide();
    Swal.fire({ icon: 'success', title: 'Tersimpan!', timer: 1300, showConfirmButton: false });
    navigate(APP.editingRoute || APP.currentRoute);
  } catch (err) {
    hideLoader();
    Swal.fire({ icon: 'error', title: 'Gagal Menyimpan', text: err.message });
  }
}

async function handleDeleteRecord(route, id) {
  const cfg = resolveConfig(route);
  const sheet = cfg ? cfg.sheet : route;
  const conf = await Swal.fire({
    icon: 'warning', title: 'Hapus data ini?', text: 'Data akan dihapus permanen dari Google Sheet.',
    showCancelButton: true, confirmButtonText: 'Ya, Hapus', confirmButtonColor: '#dc3545', cancelButtonText: 'Batal'
  });
  if (!conf.isConfirmed) return;
  showLoader('Menghapus data...');
  try {
    await gasCall('apiDeleteRecord', APP.token, sheet, id);
    hideLoader();
    navigate(APP.currentRoute);
  } catch (err) {
    hideLoader();
    Swal.fire({ icon: 'error', title: 'Gagal Menghapus', text: err.message });
  }
}

function openDetailModal(route, id) {
  const cfg = resolveConfig(route);
  const rec = APP.moduleDataCache.find(r => r.id === id);
  if (!rec) return;

  document.getElementById('detailModalTitle').textContent = 'Detail ' + (cfg ? cfg.title : '');
  const skipKeys = ['_zone', '_daysLeft', '_sisaLabel'];
  const rowsHtml = Object.keys(rec).filter(k => !skipKeys.includes(k)).map(k => {
    let val = rec[k] || '-';
    if ((k.includes('url') || k.includes('link_')) && String(val).startsWith('http')) {
      val = `<a href="${esc(val)}" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill py-0 px-2"><i class="bi bi-paperclip me-1"></i>Buka Dokumen</a>`;
    } else if (['status', 'status_medis', 'hasil', 'pemenuhan'].includes(k)) {
      val = statusBadge(val);
    } else {
      val = esc(val);
    }
    return `<tr><th class="text-muted text-capitalize" style="width:36%">${esc(k.replace(/_/g, ' '))}</th><td>${val}</td></tr>`;
  }).join('');
  document.getElementById('detailModalBody').innerHTML = `<table class="table table-sm table-bordered mb-0">${rowsHtml}</table>`;

  const footerBtns = [];
  // Tombol Approval HANYA untuk Owner & Admin
  if (cfg && cfg.hasApproval && isRole('Owner', 'Admin')) {
    const opts = cfg.approvalOptions || ['Approve', 'Reject'];
    opts.forEach(st => {
      const cls = ['Approve', 'Ditutup', 'Sudah Dibaca'].includes(st) ? 'btn-success' : (['Reject', 'Ditolak'].includes(st) ? 'btn-danger' : 'btn-outline-primary');
      footerBtns.push(`<button class="btn ${cls} btn-sm rounded-pill px-3" onclick="handleQuickStatus('${cfg.sheet}','${esc(rec.id)}','${esc(st)}')"><i class="bi bi-check2-square me-1"></i>${esc(st)}</button>`);
    });
  }
  // Tombol Verifikasi Medis untuk Dokter & Admin di MCU
  if (cfg && cfg.hasDoctorAction && isRole('Dokter', 'Admin')) {
    footerBtns.push(`<button class="btn btn-success btn-sm rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('detailModal')).hide();openDoctorVerifyModal('${esc(rec.id)}')"><i class="bi bi-heart-pulse me-1"></i>Verifikasi Medis Dokter</button>`);
  }
  // Cetak Kartu (Owner & Admin, atau jika sudah Approve)
  if (cfg && cfg.printableType && (isRole('Owner', 'Admin') || String(rec.status).toLowerCase() === 'approve')) {
    footerBtns.push(`<button class="btn btn-dark btn-sm rounded-pill px-3" onclick="showPrintableCard('${esc(cfg.printableType)}','${esc(rec.id)}')"><i class="bi bi-printer me-1"></i>Cetak Kartu</button>`);
  }

  document.getElementById('detailModalFooter').innerHTML = `
    <div class="d-flex flex-wrap gap-2">${footerBtns.join('')}</div>
    <button type="button" class="btn btn-light border btn-sm rounded-pill px-3" data-bs-dismiss="modal">Tutup</button>`;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('detailModal')).show();
}

async function handleQuickStatus(sheet, id, newStatus) {
  showLoader('Memperbarui status ke ' + newStatus + '...');
  try {
    await gasCall('apiUpdateStatus', APP.token, sheet, id, newStatus, 'Oleh ' + (APP.user ? APP.user.nama : 'Owner'));
    hideLoader();
    const modal = bootstrap.Modal.getInstance(document.getElementById('detailModal'));
    if (modal) modal.hide();
    Swal.fire({ icon: 'success', title: 'Status Diperbarui', text: 'Status: ' + newStatus, timer: 1400, showConfirmButton: false });
    navigate(APP.currentRoute);
  } catch (err) {
    hideLoader();
    Swal.fire({ icon: 'error', title: 'Tidak Dapat Diproses', text: err.message });
  }
}

function showPrintableCard(cardType, id) {
  const rec = APP.moduleDataCache.find(r => r.id === id);
  if (!rec) return;
  const s = APP.settings;
  document.getElementById('detailModalBody').innerHTML = `
    <div id="print-card-area" class="py-2">
      <div class="id-card-preview">
        <div class="id-card-head">
          <div class="fw-bold small opacity-75">${esc(s.company_name)}</div>
          <div class="fs-5 fw-bold">${esc(cardType)}</div>
          <div class="badge bg-warning text-dark mt-1">${esc(rec.no_registrasi || rec.id)}</div>
        </div>
        <div class="id-card-body">
          <div class="text-center mb-3">
            <div class="avatar-circle mx-auto mb-2" style="width:56px;height:56px;font-size:20px;">${esc((rec.nama || rec.unit || 'ID').substring(0, 2).toUpperCase())}</div>
            <div class="fw-bold fs-6 text-primary">${esc(rec.nama || rec.unit || '-')}</div>
            <div class="small text-muted">${esc(rec.jabatan || rec.type_merk || rec.klasifikasi || '')}</div>
          </div>
          <table class="table table-sm table-borderless small mb-2">
            <tr><td class="text-muted">Noid / Kode</td><td class="fw-semibold">${esc(rec.noid || rec.no_registrasi || '-')}</td></tr>
            <tr><td class="text-muted">Perusahaan</td><td class="fw-semibold">${esc(rec.perusahaan || '-')}</td></tr>
            <tr><td class="text-muted">Akses / Unit</td><td class="fw-semibold">${esc(rec.type_card || rec.unit_authority || rec.sertifikasi || rec.unit || '-')}</td></tr>
            <tr><td class="text-muted">Berlaku s/d</td><td class="fw-bold text-danger">${esc(rec.expired_date || '-')}</td></tr>
          </table>
          <div class="text-center border-top pt-2 small text-muted">${esc(s.app_name)} Verified &middot; Status: <strong>${esc(rec.status || '-')}</strong></div>
        </div>
      </div>
    </div>`;
  document.getElementById('detailModalFooter').innerHTML = `
    <button class="btn btn-primary btn-sm rounded-pill px-4" onclick="window.print()"><i class="bi bi-printer me-1"></i>Print Sekarang</button>
    <button class="btn btn-light border btn-sm rounded-pill px-3" data-bs-dismiss="modal">Tutup</button>`;
}

async function handleSyncPermitMcu() {
  showLoader('Menyinkronkan Mine Permit dari MCU...');
  try {
    const res = await gasCall('apiSyncPermitFromMcu', APP.token);
    hideLoader();
    Swal.fire({ icon: 'success', title: 'Sinkronisasi Selesai', text: res.updatedCount + ' Mine Permit diperbarui.' });
    navigate('permit');
  } catch (err) { hideLoader(); Swal.fire({ icon: 'error', title: 'Gagal', text: err.message }); }
}

function exportCurrentCsv() {
  const rows = APP.moduleDataCache || [];
  if (!rows.length) return Swal.fire({ icon: 'info', title: 'Data Kosong' });
  const keys = Object.keys(rows[0]).filter(k => !k.startsWith('_'));
  const lines = [keys.join(',')].concat(rows.map(r => keys.map(k => `"${String(r[k] || '').replace(/"/g, '""')}"`).join(',')));
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${APP.settings.app_name || 'OHSE'}_${APP.currentRoute}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
}

/* ============================================================================
 * 11. SPECIALIZED VIEWS (Monitoring, BBS, PTW, Riwayat, Admin Sistem, Profile/FAQ/Contact)
 * ============================================================================ */
async function renderMonitoringPage() {
  document.getElementById('page-title').textContent = 'Monitoring Masa Berlaku';
  document.getElementById('page-breadcrumb').textContent = 'Monitoring / Masa Berlaku';
  showLoader('Menghitung masa berlaku...');
  try {
    const d = await gasCall('apiGetDashboard', APP.token);
    hideLoader();
    const corpRows = d.charts.manpowerByCorp.map(c => `
      <tr><td class="fw-semibold">${esc(c.perusahaan)}</td><td>${c.total}</td><td class="text-success fw-semibold">${c.aktif}</td><td>${c.nonaktif}</td>
      <td class="text-danger fw-bold">${c.expired}</td><td class="text-orange fw-bold">${c.kritis}</td><td class="text-warning fw-bold">${c.waspada}</td><td class="text-success fw-bold">${c.aman}</td><td class="text-muted">${c.kosong}</td></tr>`).join('');
    const urgentRows = d.perluTindakLanjut.map((u, i) => `
      <tr><td>${i + 1}</td><td><span class="badge bg-primary-subtle text-primary">${esc(u.modul)}</span></td><td class="fw-semibold">${esc(u.nama)}</td><td>${esc(u.perusahaan)}</td><td>${esc(u.berakhir)}</td><td>${zoneBadge(u.zone, u.sisa)}</td></tr>`).join('') || '<tr><td colspan="6" class="text-center text-muted py-3">Semua dokumen dalam kondisi aman.</td></tr>';

    document.getElementById('view-container').innerHTML = `
      <div class="card"><div class="card-body"><h5 class="card-title">Perlu Tindak Lanjut <span>| Expired &amp; Kritis (&le; 30 hari)</span></h5>
        <div class="table-responsive"><table class="table table-hover table-dbest mb-0"><thead><tr><th>No</th><th>Modul</th><th>Nama / Unit</th><th>Perusahaan</th><th>Berakhir</th><th>Sisa</th></tr></thead><tbody>${urgentRows}</tbody></table></div>
      </div></div>
      <div class="card"><div class="card-body"><h5 class="card-title">Ringkasan Manpower per Perusahaan</h5>
        <div class="table-responsive"><table class="table table-hover table-dbest mb-0"><thead><tr><th>Perusahaan</th><th>Total</th><th>Aktif</th><th>Non-Aktif</th><th>Expired</th><th>&le; 30 hr</th><th>31-60 hr</th><th>&gt; 60 hr</th><th>Kosong</th></tr></thead><tbody>${corpRows}</tbody></table></div>
      </div></div>`;
  } catch (err) { hideLoader(); document.getElementById('view-container').innerHTML = `<div class="alert alert-danger">${esc(err.message)}</div>`; }
}

async function renderSafeBehaviourPage(subRoute) {
  document.getElementById('page-title').textContent = 'Safe Behaviour (BBS)';
  document.getElementById('page-breadcrumb').textContent = 'Safe Behaviour / ' + subRoute.replace('bbs_', '').toUpperCase();
  const tabs = `
    <ul class="nav nav-pills mb-3 gap-2">
      <li class="nav-item"><a class="nav-link rounded-pill ${subRoute === 'bbs_dashboard' ? 'active' : 'bg-white border'}" href="javascript:void(0)" onclick="navigate('bbs_dashboard')">Dashboard</a></li>
      <li class="nav-item"><a class="nav-link rounded-pill ${subRoute === 'bbs_observasi' ? 'active' : 'bg-white border'}" href="javascript:void(0)" onclick="navigate('bbs_observasi')">Kartu Observasi</a></li>
      <li class="nav-item"><a class="nav-link rounded-pill ${subRoute === 'bbs_tindakan' ? 'active' : 'bg-white border'}" href="javascript:void(0)" onclick="navigate('bbs_tindakan')">Tindakan Perbaikan</a></li>
      <li class="nav-item"><a class="nav-link rounded-pill bg-white border" href="javascript:void(0)" onclick="navigate('bbs_katalog')">Katalog Perilaku</a></li>
      <li class="nav-item ms-auto"><a class="btn btn-success rounded-pill px-3" href="javascript:void(0)" onclick="navigate('bbs_baru')"><i class="bi bi-plus-circle me-1"></i>Observasi Baru</a></li>
    </ul>`;

  if (subRoute === 'bbs_baru') {
    const acts = ['Loading', 'Hauling', 'Dumping', 'Drilling', 'Blasting', 'Workshop / Perawatan', 'Penanganan Ban', 'Refuelling', 'Survei', 'Dewatering / Sump', 'Pengangkatan', 'Kantor / Umum'];
    document.getElementById('view-container').innerHTML = `${tabs}<div class="card"><div class="card-body">
      <h5 class="card-title">Formulir Observasi Perilaku Baru (BBS)</h5>
      <form onsubmit="handleSubmitBbs(event)" class="row g-3 mt-1">
        <div class="col-md-6"><label class="form-label small fw-semibold">Lokasi / Area *</label><input name="lokasi" class="form-control" required></div>
        <div class="col-md-6"><label class="form-label small fw-semibold">Perusahaan *</label><select name="perusahaan" class="form-select" required>${getCompanyOptions().map(c => `<option>${esc(c)}</option>`).join('')}</select></div>
        <div class="col-md-4"><label class="form-label small fw-semibold">Waktu Observasi *</label><input type="datetime-local" name="waktu_observasi" class="form-control" required></div>
        <div class="col-md-4"><label class="form-label small fw-semibold">Jumlah Orang</label><input type="number" name="jumlah_orang" class="form-control" min="1" value="2"></div>
        <div class="col-md-4"><label class="form-label small fw-semibold">Durasi (Menit)</label><input type="number" name="menit_amati" class="form-control" min="0" value="15"></div>
        <div class="col-12"><label class="form-label small fw-semibold">Aktivitas (12 Pilihan) *</label>
          <div class="sb-act-grid">${acts.map((a, i) => `<label class="sb-act-option"><input type="radio" name="aktivitas" value="${esc(a)}" ${i === 0 ? 'checked' : ''} required><span>${esc(a)}</span></label>`).join('')}</div></div>
        <div class="col-md-3"><label class="form-label small fw-semibold text-success">Perilaku Aman</label><input type="number" name="aman_count" class="form-control" min="0" value="5"></div>
        <div class="col-md-3"><label class="form-label small fw-semibold text-danger">Perilaku Berisiko</label><input type="number" name="risiko_count" class="form-control" min="0" value="0"></div>
        <div class="col-md-6"><label class="form-label small fw-semibold">Privasi</label><div class="d-flex gap-3 mt-1"><label class="small"><input type="radio" name="anonim" value="Anonim" checked> Anonim</label><label class="small"><input type="radio" name="anonim" value="Dengan nama"> Dengan nama</label></div></div>
        <div class="col-12"><label class="form-label small fw-semibold">Perilaku Aman yang Dipuji *</label><textarea name="perilaku_dipuji" class="form-control" rows="2" required></textarea></div>
        <div class="col-md-6"><label class="form-label small fw-semibold">Yang Didiskusikan</label><textarea name="diskusi" class="form-control" rows="2"></textarea></div>
        <div class="col-md-6"><label class="form-label small fw-semibold">Kesepakatan</label><textarea name="kesepakatan" class="form-control" rows="2"></textarea></div>
        <div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="bbs-stop-work" name="stop_work" value="Ya"><label class="form-check-label fw-semibold text-danger" for="bbs-stop-work">Stop Work Authority</label></div></div>
        <div class="col-12 text-end"><button type="submit" class="btn btn-success rounded-pill px-4">Kirim Kartu Observasi</button></div>
      </form>
    </div></div>`;
    return;
  }

  showLoader('Memuat Safe Behaviour...');
  try {
    const res = await gasCall('apiGetModuleData', APP.token, 'SafeBehaviour', null);
    APP.moduleDataCache = res.rows || [];
    hideLoader();
    const rows = APP.moduleDataCache;
    if (subRoute === 'bbs_tindakan') {
      const trs = rows.filter(r => r.tindakan_judul).map(r => `<tr><td class="fw-semibold">${esc(r.no_kartu)}</td><td>${esc(r.tindakan_judul)}</td><td>${riskBadge(r.tindakan_tingkat)}</td><td>${esc(r.tindakan_pic || '-')}</td><td>${statusBadge(r.tindakan_status || 'Terbuka')}</td></tr>`).join('') || '<tr><td colspan="5" class="text-center text-muted py-3">Belum ada tindakan perbaikan.</td></tr>';
      document.getElementById('view-container').innerHTML = `${tabs}<div class="card"><div class="card-body"><h5 class="card-title">Tindakan Perbaikan</h5><div class="table-responsive"><table class="table table-hover table-dbest mb-0"><thead><tr><th>No. Kartu</th><th>Tindakan</th><th>Tingkat</th><th>PIC</th><th>Status</th></tr></thead><tbody>${trs}</tbody></table></div></div></div>`;
      return;
    }
    const avgAman = rows.length ? Math.round(rows.reduce((s, r) => s + Number(r.persen_aman || 0), 0) / rows.length) : 0;
    const trs = rows.map(r => `<tr><td class="fw-semibold">${esc(r.no_kartu)}</td><td>${esc(r.waktu_observasi)}</td><td><div class="fw-semibold">${esc(r.lokasi)}</div><div class="small text-muted">${esc(r.aktivitas)}</div></td><td>${esc(r.observer)}</td><td><span class="badge bg-success-subtle text-success">${esc(r.aman_count)} Aman</span> <span class="badge bg-danger-subtle text-danger">${esc(r.risiko_count)} Risiko</span></td><td class="fw-bold text-success">${esc(r.persen_aman)}%</td><td>${statusBadge(r.status)}</td><td><button class="btn btn-sm btn-outline-success py-0 px-2" onclick="handleQuickStatus('SafeBehaviour','${esc(r.id)}','Divalidasi')"><i class="bi bi-check-lg"></i></button></td></tr>`).join('');
    document.getElementById('view-container').innerHTML = `${tabs}
      <div class="row g-3 mb-3"><div class="col-md-6"><div class="card mb-0"><div class="card-body"><div class="small text-muted">Total Observasi</div><div class="fs-2 fw-bold text-primary">${rows.length}</div></div></div></div>
      <div class="col-md-6"><div class="card mb-0"><div class="card-body"><div class="small text-muted">Rata-rata % Aman (IKO)</div><div class="fs-2 fw-bold text-success">${avgAman}%</div></div></div></div></div>
      <div class="card"><div class="card-body"><h5 class="card-title">Kartu Observasi</h5><div class="table-responsive"><table class="table table-hover table-dbest mb-0"><thead><tr><th>No. Kartu</th><th>Waktu</th><th>Lokasi</th><th>Observer</th><th>Hasil</th><th>% Aman</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${trs}</tbody></table></div></div></div>`;
  } catch (err) { hideLoader(); document.getElementById('view-container').innerHTML = `<div class="alert alert-danger">${esc(err.message)}</div>`; }
}

async function handleSubmitBbs(e) {
  e.preventDefault();
  const payload = Object.assign({ status: 'Menunggu validasi', tindakan_status: 'Terbuka', stop_work: 'Tidak' }, Object.fromEntries(new FormData(e.target).entries()));
  showLoader('Menyimpan observasi...');
  try { await gasCall('apiSaveRecord', APP.token, 'SafeBehaviour', payload); hideLoader(); navigate('bbs_observasi'); }
  catch (err) { hideLoader(); Swal.fire({ icon: 'error', title: 'Gagal', text: err.message }); }
}

const PTW_TYPES = { HW: 'Hot Work', CS: 'Confined Space', WH: 'Working at Height (>1.8 m)', WW: 'Water Work (>1 m)', EX: 'Excavation (>2 m)', LF: 'Lifting (>=3 Ton)', EL: 'Electrical (AC >220 V)', B3: 'Hazardous Materials (B3)' };
const PTW_STAGES = ['Diajukan', 'Disetujui OHSE', 'Disahkan KTT', 'Berlangsung', 'Selesai (Menunggu Evaluasi)', 'Closed'];

async function renderPtwPage() {
  document.getElementById('page-title').textContent = 'Perizinan Kerja Khusus (PTW)';
  document.getElementById('page-breadcrumb').textContent = 'Aktivitas / Perizinan Kerja';
  document.getElementById('page-actions').innerHTML = `<button class="btn btn-primary btn-sm rounded-pill px-3" onclick="openPtwCreateForm()"><i class="bi bi-plus-lg me-1"></i>Ajukan Izin Kerja</button>`;
  showLoader('Memuat PTW...');
  try {
    const res = await gasCall('apiGetModuleData', APP.token, 'PTW', null);
    APP.moduleDataCache = res.rows || [];
    hideLoader();
    const rows = APP.moduleDataCache;
    const canApprove = isRole('Owner', 'Admin');
    const trs = rows.map((r, i) => {
      const idx = PTW_STAGES.indexOf(r.status);
      const nextStage = (idx !== -1 && idx < PTW_STAGES.length - 1) ? PTW_STAGES[idx + 1] : null;
      return `<tr><td>${i + 1}</td><td class="fw-semibold text-primary">${esc(r.nomor_izin)}</td><td><span class="badge bg-dark">${esc(r.kode_jenis)}</span> <span class="small">${esc(r.nama_jenis)}</span></td><td>${esc(r.perusahaan)}</td><td>${esc(r.nama_pemohon)}</td><td>${esc(r.lokasi)}</td><td class="small">${esc(r.tgl_mulai)} s/d ${esc(r.tgl_selesai)}</td><td>${statusBadge(r.status)}</td>
      <td class="text-nowrap">${canApprove && nextStage ? `<button class="btn btn-sm btn-success py-0 px-2" onclick="handleQuickStatus('PTW','${esc(r.id)}','${esc(nextStage)}')" title="Lanjut: ${esc(nextStage)}"><i class="bi bi-arrow-right-circle"></i></button>` : ''}
      ${canApprove ? `<button class="btn btn-sm btn-outline-danger py-0 px-2" onclick="handleQuickStatus('PTW','${esc(r.id)}','Ditolak')" title="Tolak"><i class="bi bi-x-circle"></i></button>` : '<span class="small text-muted">Menunggu Owner</span>'}</td></tr>`;
    }).join('') || '<tr><td colspan="9" class="text-center text-muted py-4">Belum ada pengajuan izin kerja.</td></tr>';

    document.getElementById('view-container').innerHTML = `
      <div class="row g-3 mb-3">
        <div class="col-6 col-md-3"><div class="card mb-0"><div class="card-body"><div class="small text-muted">Total Izin</div><div class="fs-2 fw-bold text-primary">${rows.length}</div></div></div></div>
        <div class="col-6 col-md-3"><div class="card mb-0"><div class="card-body"><div class="small text-muted">Menunggu Approval</div><div class="fs-2 fw-bold text-warning">${rows.filter(r => ['Diajukan', 'Disetujui OHSE'].includes(r.status)).length}</div></div></div></div>
        <div class="col-6 col-md-3"><div class="card mb-0"><div class="card-body"><div class="small text-muted">Dalam Proses</div><div class="fs-2 fw-bold text-info">${rows.filter(r => ['Disahkan KTT', 'Berlangsung'].includes(r.status)).length}</div></div></div></div>
        <div class="col-6 col-md-3"><div class="card mb-0"><div class="card-body"><div class="small text-muted">Closed</div><div class="fs-2 fw-bold text-success">${rows.filter(r => r.status === 'Closed').length}</div></div></div></div>
      </div>
      <div class="card"><div class="card-body"><h5 class="card-title">Daftar Permit to Work (PTW)</h5>
        <div class="table-responsive"><table class="table table-hover table-dbest mb-0"><thead><tr><th>#</th><th>Nomor Izin</th><th>Jenis</th><th>Perusahaan</th><th>Pemohon</th><th>Lokasi</th><th>Periode</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${trs}</tbody></table></div>
      </div></div>`;
  } catch (err) { hideLoader(); document.getElementById('view-container').innerHTML = `<div class="alert alert-danger">${esc(err.message)}</div>`; }
}

function openPtwCreateForm() {
  APP.editingRoute = 'ptw'; APP.editingSheet = 'PTW'; APP.editingId = null;
  document.getElementById('formModalTitle').textContent = 'Ajukan Perizinan Kerja Khusus (PTW)';
  document.getElementById('formModalBody').innerHTML = `
    <div class="row g-3">
      <div class="col-md-6"><label class="form-label small fw-semibold">Jenis Pekerjaan *</label>
        <select name="kode_jenis" class="form-select form-select-sm" required onchange="document.getElementById('ptw-nama-jenis').value=this.options[this.selectedIndex].text">${Object.keys(PTW_TYPES).map(k => `<option value="${k}">${k} - ${PTW_TYPES[k]}</option>`).join('')}</select>
        <input type="hidden" name="nama_jenis" id="ptw-nama-jenis" value="${PTW_TYPES.HW}"></div>
      <div class="col-md-6"><label class="form-label small fw-semibold">Perusahaan *</label><select name="perusahaan" class="form-select form-select-sm" required>${getCompanyOptions().map(c => `<option>${esc(c)}</option>`).join('')}</select></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Nama Pemohon *</label><input name="nama_pemohon" class="form-control form-control-sm" value="${esc(APP.user ? APP.user.nama : '')}" required></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Jabatan</label><input name="jabatan" class="form-control form-control-sm"></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Pengawas</label><input name="pengawas" class="form-control form-control-sm"></div>
      <div class="col-md-8"><label class="form-label small fw-semibold">Lokasi Kerja *</label><input name="lokasi" class="form-control form-control-sm" required></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Jumlah Pekerja</label><input type="number" name="jumlah_pekerja" class="form-control form-control-sm" min="1" value="2"></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">Tgl Mulai *</label><input type="date" name="tgl_mulai" class="form-control form-control-sm" required></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">Jam Mulai</label><input type="time" name="jam_mulai" class="form-control form-control-sm" value="08:00"></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">Tgl Selesai *</label><input type="date" name="tgl_selesai" class="form-control form-control-sm" required></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">Jam Selesai</label><input type="time" name="jam_selesai" class="form-control form-control-sm" value="17:00"></div>
      <div class="col-12"><label class="form-label small fw-semibold">Deskripsi Pekerjaan</label><textarea name="deskripsi" class="form-control form-control-sm" rows="2"></textarea></div>
      <div class="col-md-6"><label class="form-label small fw-semibold">Potensi Bahaya</label><textarea name="potensi_bahaya" class="form-control form-control-sm" rows="2"></textarea></div>
      <div class="col-md-6"><label class="form-label small fw-semibold">APD Wajib</label><textarea name="apd" class="form-control form-control-sm" rows="2"></textarea></div>
      <input type="hidden" name="status" value="Diajukan">
    </div>`;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('formModal')).show();
}

async function renderRiwayatKaryawan() {
  document.getElementById('page-title').textContent = 'Riwayat Karyawan';
  document.getElementById('page-breadcrumb').textContent = 'Monitoring / Riwayat Karyawan';
  showLoader('Memuat data karyawan...');
  try {
    const res = await gasCall('apiGetModuleData', APP.token, 'Manpower', null);
    const rows = res.rows || [];
    hideLoader();
    document.getElementById('view-container').innerHTML = `<div class="card"><div class="card-body">
      <h5 class="card-title">Cek Riwayat &amp; Pelanggaran Karyawan</h5>
      <input class="form-control mb-3" placeholder="Cari Nama, NIK, atau Noid..." oninput="filterRiwayatTable(this.value)">
      <div class="table-responsive"><table class="table table-hover table-dbest mb-0" id="tbl-riwayat">
        <thead><tr><th>Noid</th><th>Nama</th><th>NIK</th><th>Perusahaan</th><th>Jabatan</th><th>Status</th><th>Pelanggaran</th><th>Catatan</th></tr></thead>
        <tbody>${rows.map(r => `<tr><td>${esc(r.noid)}</td><td class="fw-semibold">${esc(r.nama)}</td><td>${esc(r.nik)}</td><td>${esc(r.perusahaan)}</td><td>${esc(r.jabatan)}</td><td>${statusBadge(r.aktif)}</td><td>${esc(r.pelanggaran || '0')}</td><td>${esc(r.catatan)}</td></tr>`).join('')}</tbody>
      </table></div>
    </div></div>`;
  } catch (err) { hideLoader(); document.getElementById('view-container').innerHTML = `<div class="alert alert-danger">${esc(err.message)}</div>`; }
}

function filterRiwayatTable(q) {
  const l = q.toLowerCase();
  document.querySelectorAll('#tbl-riwayat tbody tr').forEach(tr => { tr.style.display = tr.textContent.toLowerCase().includes(l) ? '' : 'none'; });
}

async function renderAdminSistem() {
  document.getElementById('page-title').textContent = 'Administrasi Sistem';
  document.getElementById('page-breadcrumb').textContent = 'Menu Khusus Admin / Administrasi Sistem';
  showLoader('Memeriksa sistem...');
  try {
    const info = await gasCall('apiGetSystemInfo', APP.token);
    hideLoader();
    const sheetBadges = Object.keys(info.sheetCounts).map(k => `<div class="col-6 col-md-4 col-lg-3"><div class="p-2 border rounded-3 d-flex justify-content-between align-items-center bg-light"><span class="small fw-semibold">${esc(k)}</span><span class="badge bg-primary rounded-pill">${info.sheetCounts[k]}</span></div></div>`).join('');
    document.getElementById('view-container').innerHTML = `
      <div class="card"><div class="card-body">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div><h5 class="card-title mb-0">${esc(APP.settings.app_name)} &mdash; ${esc(APP.settings.company_name)}</h5>
          <div class="small text-muted">${esc(info.version)} &middot; ${esc(info.runtime)} &middot; ${esc(info.timezone)}</div></div>
          <div class="d-flex flex-wrap gap-2">
            <a href="${esc(info.spreadsheetUrl)}" target="_blank" class="btn btn-success btn-sm rounded-pill px-3"><i class="bi bi-file-earmark-spreadsheet me-1"></i>Buka Google Sheet</a>
            <button class="btn btn-outline-primary btn-sm rounded-pill px-3" onclick="runAdminDbSetup(false)">Cek Skema Tabel</button>
            <button class="btn btn-outline-danger btn-sm rounded-pill px-3" onclick="runAdminDbSetup(true)">Reset Data Demo</button>
          </div>
        </div><hr>
        <div class="small fw-bold text-primary mb-2">Status 25 Tabel Google Sheets</div>
        <div class="row g-2">${sheetBadges}</div>
      </div></div>`;
  } catch (err) { hideLoader(); document.getElementById('view-container').innerHTML = `<div class="alert alert-danger">${esc(err.message)}</div>`; }
}

async function runAdminDbSetup(forceReseed) {
  if (forceReseed) {
    const c = await Swal.fire({ icon: 'warning', title: 'Reset ke Data Demo?', text: 'Data di Google Sheets akan direset ulang ke data awal 4 role.', showCancelButton: true, confirmButtonColor: '#dc3545', confirmButtonText: 'Ya, Reset' });
    if (!c.isConfirmed) return;
  }
  showLoader('Memproses database...');
  try { const res = await gasCall('apiRunSetupDatabase', APP.token, forceReseed); hideLoader(); Swal.fire({ icon: 'success', title: 'Selesai', text: res.message }); renderAdminSistem(); }
  catch (err) { hideLoader(); Swal.fire({ icon: 'error', title: 'Gagal', text: err.message }); }
}

function renderMyProfile() {
  document.getElementById('page-title').textContent = 'Edit Profile (Admin)';
  document.getElementById('page-breadcrumb').textContent = 'Menu Khusus Admin / Edit Profile';
  const u = APP.user || {};
  document.getElementById('view-container').innerHTML = `
    <div class="row g-3">
      <div class="col-lg-4"><div class="card"><div class="card-body text-center py-4">
        <div class="avatar-circle mx-auto mb-3" style="width:76px;height:76px;font-size:28px;">${esc((u.nama || 'AD').substring(0, 2).toUpperCase())}</div>
        <h5 class="fw-bold mb-0">${esc(u.nama)}</h5><div class="small text-muted mb-2">${esc(u.email)}</div>
        <span class="badge rounded-pill role-pill-Admin px-3">${esc(u.role)}</span>
      </div></div></div>
      <div class="col-lg-8"><div class="card"><div class="card-body">
        <h5 class="card-title">Edit Profil Admin</h5>
        <form onsubmit="handleProfileSave(event)" class="row g-3">
          <div class="col-md-6"><label class="form-label small fw-semibold">Nama Lengkap</label><input name="nama" class="form-control" value="${esc(u.nama)}" required></div>
          <div class="col-md-6"><label class="form-label small fw-semibold">Departemen</label><input name="departemen" class="form-control" value="${esc(u.departemen || '')}"></div>
          <div class="col-md-6"><label class="form-label small fw-semibold">Jabatan</label><input name="jabatan" class="form-control" value="${esc(u.jabatan || '')}"></div>
          <div class="col-md-6"><label class="form-label small fw-semibold">No Telepon</label><input name="phone" class="form-control" value="${esc(u.phone || '')}"></div>
          <div class="col-12 text-end"><button type="submit" class="btn btn-primary rounded-pill px-4">Simpan Profil</button></div>
        </form><hr class="my-4">
        <h5 class="card-title">Ubah Kata Sandi</h5>
        <form onsubmit="handlePasswordSave(event)" class="row g-3">
          <div class="col-md-6"><label class="form-label small fw-semibold">Kata Sandi Lama</label><input type="password" name="oldPassword" class="form-control" required></div>
          <div class="col-md-6"><label class="form-label small fw-semibold">Kata Sandi Baru</label><input type="password" name="newPassword" class="form-control" minlength="6" required></div>
          <div class="col-12 text-end"><button type="submit" class="btn btn-outline-primary rounded-pill px-4">Perbarui Kata Sandi</button></div>
        </form>
      </div></div></div>
    </div>`;
}

async function handleProfileSave(e) {
  e.preventDefault();
  showLoader('Menyimpan profil...');
  try {
    const res = await gasCall('apiUpdateProfile', APP.token, Object.fromEntries(new FormData(e.target).entries()));
    APP.user = res.user; showAppShell(); hideLoader();
    Swal.fire({ icon: 'success', title: 'Profil Diperbarui', timer: 1300, showConfirmButton: false });
    renderMyProfile();
  } catch (err) { hideLoader(); Swal.fire({ icon: 'error', title: 'Gagal', text: err.message }); }
}

async function handlePasswordSave(e) {
  e.preventDefault();
  showLoader('Mengubah kata sandi...');
  try {
    const res = await gasCall('apiChangePassword', APP.token, Object.fromEntries(new FormData(e.target).entries()));
    hideLoader();
    if (!res.success) return Swal.fire({ icon: 'error', title: 'Gagal', text: res.message });
    e.target.reset();
    Swal.fire({ icon: 'success', title: 'Berhasil', text: res.message });
  } catch (err) { hideLoader(); Swal.fire({ icon: 'error', title: 'Gagal', text: err.message }); }
}

function renderFaqPage() {
  document.getElementById('page-title').textContent = 'F.A.Q (Admin)';
  document.getElementById('page-breadcrumb').textContent = 'Menu Khusus Admin / F.A.Q';
  document.getElementById('page-actions').innerHTML = `<button class="btn btn-primary btn-sm rounded-pill px-3" onclick="navigate('app_settings')"><i class="bi bi-pencil me-1"></i>Edit Daftar F.A.Q</button>`;
  let faqs = [];
  try { faqs = JSON.parse(APP.settings.faq_json || '[]'); } catch (e) { faqs = []; }
  document.getElementById('view-container').innerHTML = `<div class="card"><div class="card-body">
    <h5 class="card-title">Panduan Penggunaan ${esc(APP.settings.app_name)}</h5>
    <div class="accordion" id="faqAcc">${faqs.map((f, i) => `
      <div class="accordion-item">
        <h2 class="accordion-header"><button class="accordion-button ${i > 0 ? 'collapsed' : ''}" type="button" data-bs-toggle="collapse" data-bs-target="#fq${i}">${esc(f.q)}</button></h2>
        <div id="fq${i}" class="accordion-collapse collapse ${i === 0 ? 'show' : ''}" data-bs-parent="#faqAcc"><div class="accordion-body small">${esc(f.a)}</div></div>
      </div>`).join('') || '<div class="text-muted small">Belum ada F.A.Q. Klik Edit Daftar F.A.Q untuk menambahkan.</div>'}
    </div>
  </div></div>`;
}

function renderContactPage() {
  document.getElementById('page-title').textContent = 'Contact & Support (Admin)';
  document.getElementById('page-breadcrumb').textContent = 'Menu Khusus Admin / Contact';
  document.getElementById('page-actions').innerHTML = `<button class="btn btn-primary btn-sm rounded-pill px-3" onclick="navigate('app_settings')"><i class="bi bi-pencil me-1"></i>Edit Info Kontak</button>`;
  const s = APP.settings;
  document.getElementById('view-container').innerHTML = `
    <div class="card"><div class="card-body">
      <h5 class="card-title">Informasi Kontak Resmi ${esc(s.company_name)}</h5>
      <div class="row g-3 mt-1">
        <div class="col-md-4"><div class="p-3 border rounded-3 bg-light"><div class="small text-muted">Email Support</div><div class="fw-bold text-primary">${esc(s.contact_email)}</div></div></div>
        <div class="col-md-4"><div class="p-3 border rounded-3 bg-light"><div class="small text-muted">Telepon / Hotline</div><div class="fw-bold text-primary">${esc(s.contact_phone)}</div></div></div>
        <div class="col-md-4"><div class="p-3 border rounded-3 bg-light"><div class="small text-muted">Alamat Site / Kantor</div><div class="fw-bold text-primary">${esc(s.contact_address)}</div></div></div>
      </div>
    </div></div>`;
}

function openQuickSearch() {
  const allRoutes = [
    ['Dashboard', 'dashboard'], ['Verifikasi MCU (Dokter)', 'verifikasi_mcu'],
    ['MCU', 'mcu'], ['Data Karyawan', 'manpower'], ['Induction', 'induksi'],
    ['Mine Permit', 'permit'], ['SIMPER', 'simper'], ['Authority', 'authority'],
    ['Hazard Report', 'hazard'], ['Inspeksi', 'inspeksi'], ['SPIP', 'spip'], ['Uji Kelayakan', 'uji'],
    ['Safe Behaviour', 'bbs_dashboard'], ['Perizinan Kerja (PTW)', 'ptw'],
    ['Monitoring Masa Berlaku', 'monitoring'], ['CTMS SOP', 'ctms_sop'],
    ['Nama & Logo Aplikasi (Admin)', 'app_settings'], ['Log Aktivitas (Admin)', 'log_aktivitas'],
    ['Administrasi Sistem (Admin)', 'admin_sistem']
  ].filter(r => canAccessRoute(r[1]));

  Swal.fire({
    title: 'Cari Cepat Modul', input: 'select',
    inputOptions: Object.fromEntries(allRoutes.map(r => [r[1], r[0]])),
    inputPlaceholder: 'Pilih halaman...', showCancelButton: true, confirmButtonText: 'Buka'
  }).then(r => { if (r.isConfirmed && r.value) navigate(r.value); });
}

function openMasSelamat() {
  Swal.fire({
    icon: 'info', title: 'Halo! Saya Mas Selamat',
    html: `<div class="small text-start"><b>Mode Aktif:</b> <span class="badge role-pill-${esc(getRole())}">${esc(getRole())}</span><ul class="mt-2 mb-0">
      <li><b>Kontraktor:</b> Ajukan MCU, Permit, SIMPER, SPIP &amp; PTW perusahaan Anda.</li>
      <li><b>Dokter:</b> Verifikasi medis MCU sebelum approval Owner.</li>
      <li><b>Owner:</b> Input operasional &amp; berikan approval final.</li>
      <li><b>Admin:</b> Atur Nama &amp; Logo, Log Aktivitas, Akun, Profile, FAQ &amp; Contact.</li></ul></div>`,
    confirmButtonText: 'Pulang Selamat!'
  });
}

/* ============================================================================
 * 12. BOOTSTRAP ON PAGE LOAD (LOAD PUBLIC BRANDING -> CHECK SESSION OR LANDING)
 * ============================================================================ */
async function loadPublicConfig() {
  try {
    const res = await gasCall('apiGetPublicConfig');
    if (res && res.settings) applyAppBranding(res.settings);
    if (res && res.publicStats) {
      const st = res.publicStats;
      const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      setTxt('lp-stat-corp', st.perusahaan);
      setTxt('lp-stat-mp', st.manpower);
      setTxt('lp-stat-permit', st.permit);
      setTxt('lp-stat-spip', st.spip);
    }
  } catch (e) {
    applyAppBranding(APP.settings);
  }
}

window.addEventListener('DOMContentLoaded', async function () {
  await loadPublicConfig();

  if (APP.token) {
    showLoader('Memeriksa sesi...');
    try {
      const res = await gasCall('apiCheckSession', APP.token);
      hideLoader();
      if (res && res.authenticated) {
        APP.user = res.user;
        showAppShell();
        navigate('dashboard');
        return;
      }
    } catch (e) {
      hideLoader();
    }
  }
  showLandingScreen();
});
