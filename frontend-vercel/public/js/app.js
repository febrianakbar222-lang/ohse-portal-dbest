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
    app_subtitle: 'Platform digital terpadu OHSE untuk mengelola MCU & verifikasi medis Dokter, Induksi, Mine Permit berfoto, SIMPER, SPIP, Hazard Report, Safe Behaviour, PTW, dan Audit SMKP.',
    hero_badge: 'OHSE Digital Platform • High-Voltage Safety',
    logo_url: '',
    footer_text: '© Copyright OHSE Portal',
    contact_email: 'ohse@perusahaan.co.id',
    contact_phone: '+62 21 0000 0000',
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
    case 'apiVerifyCard':
      action = 'verifyCard'; payload = args[0] || {}; break;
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
    case 'apiSubmitMcuFollowUp':
      action = 'submitMcuFollowUp'; token = args[0] || '';
      payload = { id: args[1], data: args[2] || {} }; break;
    case 'apiGetFitMcuCertificates':
      action = 'getFitMcuCertificates'; token = args[0] || ''; break;
    case 'apiGetEligibleForMinePermit':
      action = 'getEligibleForMinePermit'; token = args[0] || ''; break;
    case 'apiGetApprovedMinePermits':
      action = 'getApprovedMinePermits'; token = args[0] || ''; break;
    case 'apiUploadPhoto':
      action = 'uploadPhoto'; token = args[0] || '';
      payload = { fileName: args[1], mimeType: args[2], base64Data: args[3] }; break;
    case 'apiToggleUserStatus':
      action = 'toggleUserStatus'; token = args[0] || '';
      payload = { id: args[1], status: args[2] }; break;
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
    case 'apiArchiveAuditLogs':
      action = 'archiveAuditLogs'; token = args[0] || '';
      payload = args[1] || {}; break;
    case 'apiArchiveClosedRecords':
      action = 'archiveClosedRecords'; token = args[0] || '';
      payload = args[1] || {}; break;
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
  if (['approve', 'aktif', 'ditutup', 'closed', 'selesai', 'divalidasi', 'publish', 'comply', 'emas', 'hijau', 'proaktif', 'resilient', 'disahkan ktt', 'verified medis', 'fit to work', 'fit', 'sertifikat terbit (fit)'].includes(l)) {
    cls = 'bg-success-subtle text-success';
  } else if (['open', 'proses', 'menunggu validasi', 'menunggu approval', 'menunggu approval owner', 'menunggu verifikasi follow up', 'verifikasi follow up', 'diajukan', 'disetujui ohse', 'berlangsung', 'biru', 'terencana', 'tindak lanjut'].includes(l)) {
    cls = 'bg-primary-subtle text-primary';
  } else if (['menunggu dokter', 'menunggu verifikasi dokter', 'menunggu pemeriksaan', 'waspada', 'pemenuhan tipis', 'draft', 'dikembalikan', 'perak', 'reaktif', 'belum dibaca', 'fit with note'].includes(l)) {
    cls = 'bg-warning-subtle text-dark';
  } else if (['reject', 'ditolak', 'expired', 'tidak aktif', 'nonaktif', 'not comply', 'merah', 'hitam', 'terbuka', 'dibatalkan', 'dasar', 'rujukan / perlu tindak lanjut', 'perlu rujukan / unfit', 'unfit temporary', 'unfit permanent', 'perlu follow up', 'follow up'].includes(l)) {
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
 * 2. SPLIT-SCREEN PORTAL (CONSTELLATION + QUOTES + THEME + TOAST) & AUTH
 * ============================================================================ */
const SAFETY_QUOTES = [
  {
    prefix: 'Cinta boleh buta, tapi ',
    highlight: 'area kerja jangan.',
    sub: 'Kita tidak bisa memperbaiki apa yang tidak kita ukur. Data keselamatan memberikan kompas bagi manajemen untuk membangun budaya keselamatan yang nyata.'
  },
  {
    prefix: 'Pulang selamat bukan kebetulan, tapi ',
    highlight: 'pilihan setiap hari.',
    sub: 'Setiap pemeriksaan MCU, Induksi, Mine Permit, dan SIMPER adalah pagar pelindung agar seluruh tim kembali bertemu keluarga dengan utuh.'
  },
  {
    prefix: 'Jika terasa tidak aman, ',
    highlight: 'berhenti & laporkan.',
    sub: 'Stop Work Authority adalah hak dan tanggung jawab setiap pekerja. Tidak ada target produksi yang lebih berharga daripada nyawa manusia.'
  },
  {
    prefix: 'Listrik tak terlihat — wajib ',
    highlight: 'LOTO & uji nol volt.',
    sub: 'Isolasi energi, kunci gembok pribadi, dan lakukan Test Before Touch sebelum menyentuh instalasi atau peralatan bertegangan.'
  }
];
APP.quoteIdx = 0;
APP.constellationRaf = null;
APP.toastTimer = null;

function setSafetyQuote(idx) {
  APP.quoteIdx = ((idx % SAFETY_QUOTES.length) + SAFETY_QUOTES.length) % SAFETY_QUOTES.length;
  const q = SAFETY_QUOTES[APP.quoteIdx];
  const hEl = document.getElementById('lp-quote-headline');
  const sEl = document.getElementById('lp-quote-subtext');
  if (hEl) {
    hEl.innerHTML = `&ldquo;${esc(q.prefix)}<span class="quote-brush-wrap">${esc(q.highlight)}<svg class="quote-brush-svg" viewBox="0 0 220 12" preserveAspectRatio="none"><path d="M2 8 Q60 2 112 6 T218 4" stroke="#10b981" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M12 10 Q90 6 205 9" stroke="#34d399" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.75"/></svg></span>&rdquo;`;
  }
  if (sEl) sEl.textContent = q.sub;
  document.querySelectorAll('#lp-quote-dots .quote-dot').forEach((btn, i) => {
    btn.classList.toggle('active', i === APP.quoteIdx);
  });
}

function nextSafetyQuote() {
  setSafetyQuote(APP.quoteIdx + 1);
}

function toggleLoginCardTheme(forceDark) {
  const panel = document.getElementById('split-right-panel');
  const icon = document.getElementById('cred-theme-icon');
  if (!panel) return;
  const isDark = typeof forceDark === 'boolean' ? forceDark : !panel.classList.contains('cred-dark');
  panel.classList.toggle('cred-dark', isDark);
  if (icon) icon.className = isDark ? 'bi bi-sun-fill text-warning' : 'bi bi-moon-stars-fill';
  try { localStorage.setItem('ohse_cred_theme', isDark ? 'dark' : 'light'); } catch (e) {}
}

function showPortalToast(title, msg) {
  const el = document.getElementById('portal-toast');
  if (!el) return;
  document.getElementById('portal-toast-title').textContent = title || 'Berhasil';
  document.getElementById('portal-toast-msg').textContent = msg || '';
  el.classList.remove('d-none-strict');
  if (APP.toastTimer) clearTimeout(APP.toastTimer);
  APP.toastTimer = setTimeout(hidePortalToast, 5500);
}

function hidePortalToast() {
  const el = document.getElementById('portal-toast');
  if (el) el.classList.add('d-none-strict');
}

function stopConstellationCanvas() {
  if (APP.constellationRaf) {
    cancelAnimationFrame(APP.constellationRaf);
    APP.constellationRaf = null;
  }
}

function initConstellationCanvas() {
  stopConstellationCanvas();
  const canvas = document.getElementById('constellation-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const parent = canvas.parentElement;

  function resize() {
    canvas.width = parent.clientWidth || 800;
    canvas.height = parent.clientHeight || 700;
  }
  resize();

  const count = Math.min(54, Math.max(26, Math.floor((canvas.width * canvas.height) / 18000)));
  const nodes = [];
  for (let i = 0; i < count; i++) {
    nodes.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.34,
      vy: (Math.random() - 0.5) * 0.34,
      r: Math.random() * 1.6 + 1.1
    });
  }

  function step() {
    const landing = document.getElementById('landing-screen');
    if (!landing || landing.classList.contains('d-none-strict')) {
      APP.constellationRaf = null;
      return;
    }
    if (canvas.width !== parent.clientWidth || canvas.height !== parent.clientHeight) resize();
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0 || n.x > canvas.width) n.vx *= -1;
      if (n.y < 0 || n.y > canvas.height) n.vy *= -1;

      for (let j = i + 1; j < nodes.length; j++) {
        const m = nodes[j];
        const dx = n.x - m.x;
        const dy = n.y - m.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 145) {
          const alpha = (1 - dist / 145) * 0.28;
          ctx.strokeStyle = `rgba(52, 211, 153, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(m.x, m.y);
          ctx.stroke();
        }
      }

      ctx.fillStyle = 'rgba(52, 211, 153, 0.72)';
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }
    APP.constellationRaf = requestAnimationFrame(step);
  }
  APP.constellationRaf = requestAnimationFrame(step);
}

function showLandingScreen(focusLogin = false) {
  destroyCharts();
  document.getElementById('app-shell').classList.add('d-none-strict');
  document.getElementById('login-screen').classList.add('d-none-strict');
  const vs = document.getElementById('verify-screen');
  if (vs) vs.classList.add('d-none-strict');
  document.getElementById('landing-screen').classList.remove('d-none-strict');

  const savedEmail = localStorage.getItem('ohse_remember_email') || '';
  const emailEl = document.getElementById('login-email');
  if (emailEl && savedEmail && !emailEl.value) emailEl.value = savedEmail;
  const passEl = document.getElementById('login-password');
  if (passEl) passEl.value = '';
  const capEl = document.getElementById('login-captcha');
  if (capEl) capEl.value = '';

  const savedTheme = localStorage.getItem('ohse_cred_theme');
  if (savedTheme === 'dark') toggleLoginCardTheme(true);

  refreshCaptcha();
  initConstellationCanvas();
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (focusLogin && emailEl) emailEl.focus();
}

function showLoginScreen() {
  showLandingScreen(true);
}

function openSafetyMessageModal() {
  const el = document.getElementById('safetyMessageModal');
  if (el) bootstrap.Modal.getOrCreateInstance(el).show();
}

function openPortalGuideModal() {
  const el = document.getElementById('portalGuideModal');
  if (el) bootstrap.Modal.getOrCreateInstance(el).show();
}

function showAppShell() {
  stopConstellationCanvas();
  hidePortalToast();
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
    const rem = document.getElementById('login-remember');
    try {
      if (rem && rem.checked) localStorage.setItem('ohse_remember_email', email);
      else localStorage.removeItem('ohse_remember_email');
    } catch (e) {}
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
  showPortalToast('Logout Berhasil', 'Anda telah keluar dari sesi kerja sistem.');
}

/* ============================================================================
 * 3. MODULE CONFIGURATIONS
 * ============================================================================ */
const COMPANIES_DEFAULT = [
  'PT Owner Utama', 'PT Mitra Kontraktor A',
  'PT Mitra Kontraktor B', 'PT Mitra Support C'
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
      { key: 'no_sertifikat_mcu', label: 'Sertifikat MCU (FIT)' },
      { key: 'nama_karyawan', label: 'Nama Karyawan' },
      { key: 'perusahaan', label: 'Perusahaan' },
      { key: 'sertifikat_induksi_url', label: 'Sertifikat Induksi', type: 'link' },
      { key: 'status', label: 'Status', type: 'status' },
      { key: 'approved_by', label: 'Approved By' }
    ],
    fields: [
      { key: 'no_sertifikat_mcu', label: 'Sertifikat MCU (FIT)', required: true },
      { key: 'no_registrasi', label: 'No Registrasi Induksi' },
      { key: 'tanggal', label: 'Tanggal Induksi', type: 'date', required: true },
      { key: 'title', label: 'Judul Induksi', required: true },
      { key: 'perusahaan', label: 'Perusahaan', type: 'company', required: true },
      { key: 'form_pengajuan', label: 'Jenis Pengajuan', type: 'select', options: ['Induksi Umum', 'Re-Induction', 'Induksi Visitor', 'Induksi Khusus'] },
      { key: 'jumlah_peserta', label: 'Jumlah Peserta', type: 'number', defaultValue: '1' },
      { key: 'sertifikat_induksi_url', label: 'Upload Sertifikat Induksi (Foto/PDF)', type: 'file' },
      { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Approve', 'Reject'], defaultValue: 'Open', ownerOnly: true },
      { key: 'catatan', label: 'Catatan', type: 'textarea' }
    ]
  },

  permit: {
    title: 'Mine Permit', breadcrumb: 'History / Mine Permit', sheet: 'MinePermit',
    hasZoneCards: true, hasApproval: true, hasCompanyFilter: true, hasSyncMcu: true, printableType: 'MINE PERMIT CARD',
    columns: [
      { key: 'no_registrasi', label: 'No Mine Permit' },
      { key: 'no_sertifikat_mcu', label: 'Sertifikat MCU' },
      { key: 'no_induksi', label: 'No Induksi' },
      { key: 'nama', label: 'Nama Employee' },
      { key: 'jabatan', label: 'Jabatan' },
      { key: 'perusahaan', label: 'Perusahaan' },
      { key: 'expired_date', label: 'Masa Berlaku', type: 'expiry' },
      { key: 'status', label: 'Status', type: 'status' }
    ],
    fields: [
      { key: 'no_sertifikat_mcu', label: 'Sertifikat MCU (FIT)', required: true },
      { key: 'no_induksi', label: 'No Induksi (Approve)', required: true },
      { key: 'no_registrasi', label: 'No Register Permit' },
      { key: 'tanggal', label: 'Tanggal Pengajuan', type: 'date', required: true },
      { key: 'noid', label: 'Noid', required: true },
      { key: 'nama', label: 'Nama Lengkap', required: true },
      { key: 'nik', label: 'NIK' },
      { key: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date' },
      { key: 'jabatan', label: 'Jabatan' },
      { key: 'departemen', label: 'Departemen' },
      { key: 'perusahaan', label: 'Perusahaan', type: 'company', required: true },
      { key: 'subcontractor', label: 'Subcontractor' },
      { key: 'type_card', label: 'Type Card', type: 'select', options: ['Full Access', 'Mining Area', 'Hauling Road', 'Office & Workshop', 'Visitor'] },
      { key: 'gol_darah', label: 'Golongan Darah', type: 'select', options: ['A', 'B', 'AB', 'O', '-'] },
      { key: 'phone', label: 'No Telepon' },
      { key: 'emergency_contact', label: 'Kontak Darurat' },
      { key: 'expired_date', label: 'Expired MCU / Permit', type: 'date' },
      { key: 'foto_url', label: 'Pas Foto Mine Permit', type: 'file' },
      { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Approve', 'Reject'], defaultValue: 'Open', ownerOnly: true },
      { key: 'catatan', label: 'Catatan', type: 'textarea' },
      { key: 'file_url', label: 'Berkas Permit (KTP/SPDK)', type: 'file' }
    ]
  },

  simper: {
    title: 'SIMPER', breadcrumb: 'History / SIMPER', sheet: 'Simper',
    hasZoneCards: true, hasApproval: true, hasCompanyFilter: true, printableType: 'KARTU SIMPER',
    columns: [
      { key: 'no_registrasi', label: 'No SIMPER' },
      { key: 'no_mine_permit', label: 'No Mine Permit' },
      { key: 'nama', label: 'Nama' },
      { key: 'perusahaan', label: 'Perusahaan' },
      { key: 'jenis_sim', label: 'Jenis SIM' },
      { key: 'unit_authority', label: 'Unit / Authority' },
      { key: 'bukti_teori_url', label: 'Teori', type: 'link' },
      { key: 'bukti_praktek_url', label: 'Praktek', type: 'link' },
      { key: 'expired_date', label: 'Expired SIM', type: 'expiry' },
      { key: 'status', label: 'Status', type: 'status' }
    ],
    fields: [
      { key: 'no_mine_permit', label: 'No Mine Permit (Approve)', required: true },
      { key: 'no_registrasi', label: 'No Register SIMPER' },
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
      { key: 'nilai_p2h', label: 'Nilai Teori / P2H', type: 'number' },
      { key: 'nilai_praktek', label: 'Nilai Praktek', type: 'number' },
      { key: 'bukti_teori_url', label: 'Bukti Test Teori', type: 'file' },
      { key: 'bukti_praktek_url', label: 'Bukti Test Praktek', type: 'file' },
      { key: 'jenis_pengajuan', label: 'Jenis Pengajuan', type: 'select', options: ['Baru', 'Perpanjangan', 'Penambahan'], defaultValue: 'Baru' },
      { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Approve', 'Reject'], defaultValue: 'Open', ownerOnly: true },
      { key: 'remarks', label: 'Remarks', type: 'textarea' }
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
      { key: 'kode_sesi', label: 'Kode Sesi', defaultValue: 'OHSE-2026' },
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
      { key: 'status', label: 'Status Aktivasi', type: 'select', options: ['Aktif', 'Tidak aktif'], defaultValue: 'Aktif' }
    ]
  },

  penambahan_simper: { title: 'Penambahan SIMPER', breadcrumb: 'Penambahan / SIMPER', sheet: 'Simper', fixedFilter: { jenis_pengajuan: 'Penambahan' }, hasApproval: true, inheritFrom: 'simper' },
  perpanjangan_permit: { title: 'Perpanjangan Mine Permit', breadcrumb: 'Penambahan / Perpanjangan Permit', sheet: 'MinePermit', hasApproval: true, hasZoneCards: true, inheritFrom: 'permit' },
  perpanjangan_simper: { title: 'Perpanjangan SIMPER', breadcrumb: 'Penambahan / Perpanjangan SIMPER', sheet: 'Simper', fixedFilter: { jenis_pengajuan: 'Perpanjangan' }, hasApproval: true, inheritFrom: 'simper' },

  out_mcu: { title: 'MCU Menunggu Approval Owner', breadcrumb: 'Outstanding / MCU', sheet: 'MCU', fixedFilter: { status: 'Menunggu Approval Owner' }, hasApproval: true, inheritFrom: 'mcu' },
  out_induksi: { title: 'Induction Outstanding', breadcrumb: 'Outstanding / Induction', sheet: 'Induksi', fixedFilter: { status: 'Open' }, hasApproval: true, inheritFrom: 'induksi' },
  out_permit: { title: 'Mine Permit Outstanding', breadcrumb: 'Outstanding / Mine Permit', sheet: 'MinePermit', fixedFilter: { status: 'Open' }, hasApproval: true, inheritFrom: 'permit' },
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
  if (route === 'mcu') return renderMcuPage(false);
  if (route === 'verifikasi_mcu') return renderMcuPage(true);
  if (route === 'accounts') return renderAccountsPage();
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
 * 6. MODUL MCU TERPADU (PENGAJUAN, VERIFIKASI DOKTER, FOLLOW UP, SERTIFIKAT & RUJUKAN)
 * ============================================================================ */
APP.mcuTab = 'all';
APP.mcuDoctorMode = false;
APP.followUpMcuId = null;
APP.fitMcuCertsCache = [];

async function renderMcuPage(doctorMode) {
  APP.mcuDoctorMode = !!doctorMode;
  APP.mcuTab = doctorMode ? 'queue' : 'all';
  document.getElementById('page-title').textContent = doctorMode
    ? 'Verifikasi Hasil Medical Check Up (Dokter Perusahaan)'
    : 'Medical Check Up (MCU) & Sertifikat Kelayakan';
  document.getElementById('page-breadcrumb').textContent = doctorMode
    ? 'Klinik & Medis / Verifikasi MCU Dokter'
    : 'History / Medical Check Up (MCU)';

  const btns = [];
  btns.push(`<button class="btn btn-outline-secondary btn-sm rounded-pill px-3" onclick="exportCurrentCsv()"><i class="bi bi-download me-1"></i>Export CSV</button>`);
  if (!isRole('Dokter')) {
    btns.push(`<button class="btn btn-primary btn-sm rounded-pill px-3" onclick="openMcuCreateModal()"><i class="bi bi-plus-lg me-1"></i>Ajukan Hasil MCU</button>`);
  }
  document.getElementById('page-actions').innerHTML = `<div class="d-flex flex-wrap gap-2">${btns.join('')}</div>`;

  showLoader('Memuat data MCU...');
  try {
    const res = await gasCall('apiGetModuleData', APP.token, 'MCU', null);
    APP.moduleDataCache = res.rows || [];
    if (res.companies && res.companies.length) APP.companiesCache = res.companies;
    hideLoader();
    drawMcuWorkflowView();
  } catch (err) {
    hideLoader();
    document.getElementById('view-container').innerHTML = `<div class="alert alert-danger">${esc(err.message)}</div>`;
  }
}

function drawMcuWorkflowView() {
  const rows = APP.moduleDataCache || [];
  const isWaitingDoc = (r) => ['menunggu verifikasi dokter', 'menunggu dokter', 'open', ''].includes(String(r.status || '').toLowerCase());
  const isWaitingFu = (r) => String(r.status || '').toLowerCase() === 'menunggu verifikasi follow up';
  const isNeedFu = (r) => String(r.status || '').toLowerCase() === 'perlu follow up';
  const isFitCert = (r) => String(r.status || '').toLowerCase().includes('sertifikat terbit') || String(r.status_medis || '').toLowerCase() === 'fit';

  const cWaitDoc = rows.filter(isWaitingDoc).length;
  const cWaitFu = rows.filter(isWaitingFu).length;
  const cNeedFu = rows.filter(isNeedFu).length;
  const cFit = rows.filter(isFitCert).length;

  const filtered = rows.filter(r => {
    if (APP.mcuTab === 'queue' && !(isWaitingDoc(r) || isWaitingFu(r))) return false;
    if (APP.mcuTab === 'wait_doc' && !isWaitingDoc(r)) return false;
    if (APP.mcuTab === 'need_fu' && !isNeedFu(r)) return false;
    if (APP.mcuTab === 'wait_fu' && !isWaitingFu(r)) return false;
    if (APP.mcuTab === 'fit' && !isFitCert(r)) return false;
    if (APP.activeFilters.company && String(r.perusahaan || '') !== APP.activeFilters.company) return false;
    if (APP.activeFilters.q) {
      const q = APP.activeFilters.q.toLowerCase();
      return Object.values(r).some(v => String(v || '').toLowerCase().includes(q));
    }
    return true;
  });

  const canVerify = isRole('Dokter', 'Admin');
  const canUploadFu = isRole('Kontraktor', 'Admin', 'Owner');

  const trs = filtered.map((r, i) => {
    const fit = isFitCert(r);
    const needFu = isNeedFu(r);
    const waitDocOrFu = isWaitingDoc(r) || isWaitingFu(r);
    const docNum = fit
      ? `<span class="badge bg-success-subtle text-success border border-success-subtle font-monospace">${esc(r.no_sertifikat || '-')}</span>`
      : (r.no_rujukan ? `<span class="badge bg-warning-subtle text-dark border border-warning-subtle font-monospace">${esc(r.no_rujukan)}</span>` : '<span class="small text-muted">-</span>');

    const actionBtns = [];
    actionBtns.push(`<button class="btn btn-sm btn-outline-primary py-0 px-2" onclick="openMcuDetailModal('${esc(r.id)}')" title="Detail &amp; Timeline"><i class="bi bi-eye"></i></button>`);
    if (canVerify && waitDocOrFu) {
      actionBtns.push(`<button class="btn btn-sm btn-success py-0 px-2" onclick="openDoctorVerifyModal('${esc(r.id)}')" title="Verifikasi Medis Dokter"><i class="bi bi-heart-pulse me-1"></i>${isWaitingFu(r) ? 'Verif Follow Up' : 'Verifikasi'}</button>`);
    }
    if (needFu) {
      actionBtns.push(`<button class="btn btn-sm btn-outline-warning text-dark py-0 px-2" onclick="openMcuReferralPrint('${esc(r.id)}')" title="Unduh Surat Rujukan"><i class="bi bi-file-earmark-medical"></i></button>`);
      if (canUploadFu) {
        actionBtns.push(`<button class="btn btn-sm btn-warning text-dark fw-semibold py-0 px-2" onclick="openFollowUpUploadModal('${esc(r.id)}')" title="Upload Bukti Follow Up"><i class="bi bi-upload me-1"></i>Follow Up</button>`);
      }
    }
    if (fit) {
      actionBtns.push(`<button class="btn btn-sm btn-success py-0 px-2" onclick="openMcuCertificatePrint('${esc(r.id)}')" title="Unduh / Cetak Sertifikat MCU"><i class="bi bi-award me-1"></i>Sertifikat</button>`);
      if (!isRole('Dokter')) {
        actionBtns.push(`<button class="btn btn-sm btn-primary py-0 px-2" onclick="startInduksiFromMcu('${esc(r.no_sertifikat)}')" title="Lanjut Ajukan Induksi (Syarat MCU FIT terpenuhi)"><i class="bi bi-person-video3"></i></button>`);
      }
    }

    return `<tr>
      <td>${i + 1}</td>
      <td>
        <div class="fw-semibold text-primary small">${esc(r.no_registrasi)}</div>
        <div class="text-muted" style="font-size:11.5px;">${esc(r.tanggal_mcu)}</div>
      </td>
      <td>
        <div class="fw-semibold">${esc(r.nama_karyawan || r.title)}</div>
        <div class="small text-muted">${esc(r.noid || '-')} &middot; ${esc(r.jabatan || r.title || '-')}</div>
        <div class="small text-muted">${esc(r.perusahaan)}</div>
      </td>
      <td>${docNum}</td>
      <td>
        <div>${statusBadge(r.hasil || 'Menunggu Pemeriksaan')}</div>
        ${r.tanggal_expired ? `<div class="small text-muted mt-1">Exp: ${esc(r.tanggal_expired)}</div>` : ''}
      </td>
      <td>
        ${statusBadge(r.status)}
        ${Number(r.followup_count || 0) > 0 ? `<div class="small text-muted mt-1">Follow up ke-${esc(r.followup_count)}</div>` : ''}
      </td>
      <td class="text-nowrap">${actionBtns.join(' ')}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="7" class="text-center text-muted py-4">Tidak ada data MCU pada kategori ini.</td></tr>';

  const tabBtn = (key, lbl, cnt) => `<li class="nav-item"><button type="button" class="nav-link rounded-pill py-1 px-3 small fw-semibold ${APP.mcuTab === key ? 'active' : 'bg-white border text-dark'}" onclick="APP.mcuTab='${key}';drawMcuWorkflowView()">${lbl} <span class="badge rounded-pill ${APP.mcuTab === key ? 'bg-white text-primary' : 'bg-light text-dark'} ms-1">${cnt}</span></button></li>`;

  document.getElementById('view-container').innerHTML = `
    <div class="row g-3 mb-3">
      <div class="col-6 col-xl-3"><div class="card mb-0"><div class="card-body"><div class="small text-muted">Menunggu Verifikasi Dokter</div><div class="fs-2 fw-bold text-warning">${cWaitDoc}</div></div></div></div>
      <div class="col-6 col-xl-3"><div class="card mb-0"><div class="card-body"><div class="small text-muted">Perlu Follow Up (Kontraktor)</div><div class="fs-2 fw-bold text-danger">${cNeedFu}</div></div></div></div>
      <div class="col-6 col-xl-3"><div class="card mb-0"><div class="card-body"><div class="small text-muted">Antrean Verif Ulang Follow Up</div><div class="fs-2 fw-bold text-primary">${cWaitFu}</div></div></div></div>
      <div class="col-6 col-xl-3"><div class="card mb-0"><div class="card-body"><div class="small text-muted">Sertifikat Terbit (FIT)</div><div class="fs-2 fw-bold text-success">${cFit}</div></div></div></div>
    </div>

    <ul class="nav nav-pills gap-2 mb-3">
      ${APP.mcuDoctorMode ? tabBtn('queue', 'Antrean Dokter', cWaitDoc + cWaitFu) : ''}
      ${tabBtn('all', 'Semua MCU', rows.length)}
      ${tabBtn('wait_doc', 'Menunggu Dokter', cWaitDoc)}
      ${tabBtn('need_fu', 'Perlu Follow Up', cNeedFu)}
      ${tabBtn('wait_fu', 'Verifikasi Follow Up', cWaitFu)}
      ${tabBtn('fit', 'Sertifikat FIT', cFit)}
    </ul>

    <div class="card"><div class="card-body">
      <div class="row g-2 align-items-center mb-3">
        <div class="col-md-5"><div class="input-group input-group-sm"><span class="input-group-text bg-light"><i class="bi bi-search"></i></span>
          <input class="form-control" placeholder="Cari nama, NIK, Noid, No. Sertifikat / Rujukan..." value="${esc(APP.activeFilters.q)}" oninput="APP.activeFilters.q=this.value;drawMcuWorkflowView()"></div></div>
        ${!isRole('Kontraktor') ? `<div class="col-md-4"><select class="form-select form-select-sm" onchange="APP.activeFilters.company=this.value;drawMcuWorkflowView()">
          <option value="">Semua perusahaan</option>
          ${getCompanyOptions().map(c => `<option value="${esc(c)}" ${APP.activeFilters.company === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select></div>` : ''}
        <div class="col-auto ms-auto small text-muted">Menampilkan <strong>${filtered.length}</strong> data</div>
      </div>

      <div class="table-responsive"><table class="table table-hover table-dbest mb-0">
        <thead><tr><th>No</th><th>Registrasi &amp; Tgl</th><th>Pekerja &amp; Perusahaan</th><th>No. Sertifikat / Rujukan</th><th>Hasil Medis</th><th>Status Alur</th><th>Aksi</th></tr></thead>
        <tbody>${trs}</tbody>
      </table></div>
    </div></div>`;
}

function openMcuCreateModal() {
  APP.editingRoute = APP.currentRoute;
  APP.editingSheet = 'MCU';
  APP.editingId = null;
  document.getElementById('formModalTitle').textContent = 'Ajukan Hasil Medical Check Up (MCU)';
  const today = new Date().toISOString().slice(0, 10);
  document.getElementById('formModalBody').innerHTML = `
    <div class="alert alert-info py-2 small mb-3">
      <i class="bi bi-info-circle me-1"></i>Nomor Registrasi MCU, Nomor Surat Rujukan Follow Up, dan Nomor Sertifikat FIT akan <strong>diatur otomatis oleh sistem</strong>. Setelah dikirim, pengajuan langsung masuk ke antrean <strong>Dokter Perusahaan</strong>.
    </div>
    <div class="row g-3">
      <div class="col-md-6"><label class="form-label small fw-semibold">Nama Karyawan / Peserta MCU *</label><input name="nama_karyawan" class="form-control form-control-sm" required placeholder="Nama lengkap pekerja"></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">NIK (KTP) *</label><input name="nik" class="form-control form-control-sm" required placeholder="16 digit NIK"></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">Noid / ID Karyawan</label><input name="noid" class="form-control form-control-sm" placeholder="Contoh: MTS-0501"></div>
      <div class="col-md-6"><label class="form-label small fw-semibold">Perusahaan *</label>
        <select name="perusahaan" class="form-select form-select-sm" required>${getCompanyOptions().map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">Jabatan</label><input name="jabatan" class="form-control form-control-sm" placeholder="Operator / Driver / dll"></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">Departemen</label><input name="departemen" class="form-control form-control-sm" placeholder="Produksi / HSE / dll"></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Tanggal Pemeriksaan MCU *</label><input type="date" name="tanggal_mcu" class="form-control form-control-sm" value="${today}" required></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Jenis MCU *</label>
        <select name="title" class="form-select form-select-sm" required>
          <option>MCU Pra-Kerja (Karyawan Baru)</option><option>MCU Berkala Tahunan</option><option>MCU Khusus / Re-Entry</option>
        </select></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Klinik / RS Pemeriksa *</label><input name="klinik_pemeriksa" class="form-control form-control-sm" required placeholder="Nama klinik / RS"></div>
      <div class="col-12"><label class="form-label small fw-semibold">Upload Berkas Hasil Lab / MCU (PDF/Gambar ke Google Drive) *</label>
        <div class="input-group input-group-sm">
          <input type="text" class="form-control" name="file_url" id="inp-mcu-file" required placeholder="Pilih file hasil MCU atau tempel URL Google Drive...">
          <input type="file" class="form-control" accept=".pdf,image/*" onchange="handleDriveFileUpload(this, 'inp-mcu-file')">
        </div></div>
      <div class="col-12"><label class="form-label small fw-semibold">Catatan Tambahan</label><textarea name="catatan" class="form-control form-control-sm" rows="2"></textarea></div>
      <input type="hidden" name="jumlah_manpower" value="1">
    </div>`;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('formModal')).show();
}

function renderMcuTimelineHtml(riwayatJson) {
  let list = [];
  try { list = JSON.parse(riwayatJson || '[]'); } catch (e) { list = []; }
  if (!list.length) return '<div class="small text-muted">Belum ada riwayat proses.</div>';
  return `<div class="mcu-timeline mt-2">${list.map(it => `
    <div class="mcu-timeline-item">
      <div class="fw-bold text-primary">${esc(it.aksi)} ${it.nomor ? `<span class="badge bg-light text-dark border font-monospace ms-1">${esc(it.nomor)}</span>` : ''}</div>
      <div class="text-muted" style="font-size:11.5px;">${esc(it.waktu)} &middot; ${esc(it.aktor)} (${esc(it.role)})</div>
      <div>${esc(it.catatan || '')}</div>
    </div>`).join('')}</div>`;
}

function openDoctorVerifyModal(id) {
  const rec = APP.moduleDataCache.find(r => r.id === id);
  if (!rec) return;
  APP.verifyingMcuId = id;
  const isReverify = String(rec.status || '').toLowerCase().includes('follow up');

  // Hitung default expired +1 tahun
  let defaultExp = rec.tanggal_expired || '';
  if (!defaultExp) {
    const d = rec.tanggal_mcu ? new Date(rec.tanggal_mcu) : new Date();
    d.setFullYear(d.getFullYear() + 1);
    defaultExp = d.toISOString().slice(0, 10);
  }

  const mcuFileBtn = (rec.file_url && String(rec.file_url).startsWith('http'))
    ? `<a href="${esc(rec.file_url)}" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill"><i class="bi bi-file-earmark-medical me-1"></i>Buka Hasil MCU Awal</a>`
    : '<span class="small text-muted">Belum ada file MCU awal.</span>';

  const fuBox = rec.followup_file_url ? `
    <div class="p-3 bg-primary-subtle border border-primary-subtle rounded-3 mb-3 small">
      <div class="fw-bold text-primary mb-1"><i class="bi bi-check2-square me-1"></i>Bukti Follow Up ke-${esc(rec.followup_count || '1')} dari Kontraktor</div>
      <div class="mb-2"><strong>Catatan Kontraktor:</strong> ${esc(rec.followup_catatan_kontraktor || '-')}</div>
      <a href="${esc(rec.followup_file_url)}" target="_blank" class="btn btn-sm btn-primary rounded-pill"><i class="bi bi-paperclip me-1"></i>Buka Lampiran Bukti Follow Up</a>
    </div>` : '';

  document.getElementById('doctorVerifyBody').innerHTML = `
    <div class="p-3 bg-light rounded-3 mb-3 small">
      <div class="d-flex justify-content-between flex-wrap gap-2">
        <div>
          <div class="fw-bold text-primary fs-6">${esc(rec.nama_karyawan || rec.title)} <span class="badge bg-secondary-subtle text-dark ms-1">${esc(rec.noid || rec.nik || '-')}</span></div>
          <div class="text-muted">${esc(rec.perusahaan)} &middot; ${esc(rec.jabatan || '-')} (${esc(rec.departemen || '-')})</div>
          <div class="text-muted">No. Reg: <strong>${esc(rec.no_registrasi)}</strong> &middot; Tgl MCU: ${esc(rec.tanggal_mcu)} &middot; Klinik: ${esc(rec.klinik_pemeriksa || '-')}</div>
        </div>
        <div>${statusBadge(rec.status)}</div>
      </div>
      <div class="mt-2">${mcuFileBtn}</div>
    </div>

    ${fuBox}

    <div class="mb-3">
      <label class="form-label small fw-bold text-primary">Keputusan Verifikasi Dokter ${isReverify ? '(Verifikasi Ulang Follow Up)' : '(Pemeriksaan Awal)'} *</label>
      <div class="row g-2">
        <div class="col-md-6">
          <label class="decision-card dec-fit">
            <div class="d-flex align-items-start gap-2">
              <input type="radio" name="keputusan" value="FIT" checked onchange="toggleDoctorDecisionUI('FIT')">
              <div>
                <div class="fw-bold text-success"><i class="bi bi-award me-1"></i>${isReverify ? 'Diterima — Terbitkan Sertifikat FIT' : 'FIT — Terbitkan Sertifikat MCU'}</div>
                <div class="small text-muted">Nomor Sertifikat (<code>CERT-MCU/...</code>) dibuat otomatis &amp; langsung bisa diunduh kontraktor.</div>
              </div>
            </div>
          </label>
        </div>
        <div class="col-md-6">
          <label class="decision-card dec-fu">
            <div class="d-flex align-items-start gap-2">
              <input type="radio" name="keputusan" value="FOLLOW_UP" onchange="toggleDoctorDecisionUI('FOLLOW_UP')">
              <div>
                <div class="fw-bold text-orange"><i class="bi bi-arrow-return-left me-1"></i>${isReverify ? 'Tolak Follow Up — Keluarkan Rujukan Baru' : 'FOLLOW UP — Keluarkan Surat Rujukan'}</div>
                <div class="small text-muted">Kembali ke Kontraktor dengan Nomor Surat Rujukan (<code>RUJ-MCU/...</code>) baru &amp; catatan follow up.</div>
              </div>
            </div>
          </label>
        </div>
      </div>
    </div>

    <div id="doc-fit-fields" class="row g-3 mb-3">
      <div class="col-md-6">
        <label class="form-label small fw-semibold">Kategori Kelayakan FIT *</label>
        <select name="hasil" class="form-select form-select-sm">
          <option value="Fit to Work">Fit to Work (Layak Kerja Penuh)</option>
          <option value="Fit with Note">Fit with Note (Layak dengan Catatan)</option>
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label small fw-semibold">Masa Berlaku Sertifikat (Expired) *</label>
        <input type="date" name="tanggal_expired" class="form-control form-control-sm" value="${esc(defaultExp)}">
      </div>
      <div class="col-12">
        <label class="form-label small fw-semibold">Catatan Medis pada Sertifikat</label>
        <textarea name="catatan_dokter" class="form-control form-control-sm" rows="2" placeholder="Contoh: Hasil pemeriksaan dalam batas normal. Layak bekerja di area pertambangan.">${esc(rec.catatan_dokter || '')}</textarea>
      </div>
    </div>

    <div id="doc-fu-fields" class="row g-3 mb-3 d-none-strict">
      <div class="col-12">
        <label class="form-label small fw-semibold text-danger">Catatan Instruksi Follow Up / Surat Rujukan *</label>
        <textarea name="catatan_follow_up" id="inp-doc-fu-note" class="form-control form-control-sm" rows="3" placeholder="Tuliskan detail pemeriksaan lanjutan / spesialis yang wajib dilakukan pekerja..."></textarea>
      </div>
    </div>

    <div class="border-top pt-2">
      <div class="small fw-bold text-muted">Riwayat Alur MCU</div>
      ${renderMcuTimelineHtml(rec.riwayat_json)}
    </div>`;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('doctorVerifyModal')).show();
}

function toggleDoctorDecisionUI(mode) {
  const fitEl = document.getElementById('doc-fit-fields');
  const fuEl = document.getElementById('doc-fu-fields');
  const fuNote = document.getElementById('inp-doc-fu-note');
  if (mode === 'FIT') {
    fitEl.classList.remove('d-none-strict');
    fuEl.classList.add('d-none-strict');
    if (fuNote) fuNote.required = false;
  } else {
    fitEl.classList.add('d-none-strict');
    fuEl.classList.remove('d-none-strict');
    if (fuNote) fuNote.required = true;
  }
}

async function handleSubmitDoctorVerify(e) {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  showLoader(payload.keputusan === 'FIT' ? 'Menerbitkan Sertifikat MCU FIT...' : 'Menerbitkan Surat Rujukan Follow Up...');
  try {
    const res = await gasCall('apiDoctorVerifyMcu', APP.token, APP.verifyingMcuId, payload);
    hideLoader();
    bootstrap.Modal.getInstance(document.getElementById('doctorVerifyModal')).hide();
    const msg = res.type === 'CERTIFICATE'
      ? `Sertifikat MCU FIT berhasil terbit dengan nomor: ${res.generatedNumber}`
      : `Surat Rujukan Follow Up terbit dengan nomor: ${res.generatedNumber} dan dikembalikan ke Kontraktor.`;
    Swal.fire({ icon: 'success', title: 'Keputusan Dokter Tersimpan!', text: msg });
    navigate(APP.currentRoute);
  } catch (err) {
    hideLoader();
    Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
  }
}

function openFollowUpUploadModal(id) {
  const rec = APP.moduleDataCache.find(r => r.id === id);
  if (!rec) return;
  APP.followUpMcuId = id;
  document.getElementById('followUpBody').innerHTML = `
    <div class="p-3 bg-warning-subtle border border-warning rounded-3 mb-3 small">
      <div class="d-flex justify-content-between align-items-start gap-2">
        <div>
          <div class="fw-bold text-dark"><i class="bi bi-file-earmark-medical me-1"></i>Surat Rujukan: <span class="font-monospace">${esc(rec.no_rujukan || '-')}</span></div>
          <div class="mt-1"><strong>Pekerja:</strong> ${esc(rec.nama_karyawan || rec.title)} (${esc(rec.perusahaan)})</div>
          <div class="mt-1"><strong>Catatan Follow Up Dokter (${esc(rec.dokter_pemeriksa || 'Dokter')}):</strong><br>${esc(rec.catatan_follow_up || rec.catatan_dokter || '-')}</div>
        </div>
        <button type="button" class="btn btn-sm btn-dark rounded-pill text-nowrap" onclick="bootstrap.Modal.getInstance(document.getElementById('followUpModal')).hide();openMcuReferralPrint('${esc(rec.id)}')"><i class="bi bi-printer me-1"></i>Unduh Rujukan</button>
      </div>
    </div>
    <div class="row g-3">
      <div class="col-12">
        <label class="form-label small fw-semibold">Upload Bukti Hasil Follow Up (Surat Dokter Spesialis / Hasil Lab Ulang) *</label>
        <div class="input-group input-group-sm">
          <input type="text" class="form-control" name="followup_file_url" id="inp-fu-file" required placeholder="Pilih file bukti follow up (PDF/Foto) atau tempel URL...">
          <input type="file" class="form-control" accept=".pdf,image/*" onchange="handleDriveFileUpload(this, 'inp-fu-file')">
        </div>
      </div>
      <div class="col-12">
        <label class="form-label small fw-semibold">Keterangan Follow Up dari Kontraktor</label>
        <textarea name="followup_catatan_kontraktor" class="form-control form-control-sm" rows="2" placeholder="Contoh: Pekerja sudah konsul dr. Sp.PD & hasil kontrol TD normal 120/80."></textarea>
      </div>
    </div>`;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('followUpModal')).show();
}

async function handleSubmitFollowUp(e) {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  showLoader('Mengirim bukti Follow Up ke Dokter Perusahaan...');
  try {
    await gasCall('apiSubmitMcuFollowUp', APP.token, APP.followUpMcuId, payload);
    hideLoader();
    bootstrap.Modal.getInstance(document.getElementById('followUpModal')).hide();
    Swal.fire({ icon: 'success', title: 'Bukti Follow Up Terkirim!', text: 'Pengajuan kembali masuk ke antrean Dokter Perusahaan untuk verifikasi ulang.' });
    navigate(APP.currentRoute);
  } catch (err) {
    hideLoader();
    Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
  }
}

function openMcuDetailModal(id) {
  const rec = APP.moduleDataCache.find(r => r.id === id);
  if (!rec) return;
  const fit = String(rec.status || '').toLowerCase().includes('sertifikat terbit') || String(rec.status_medis || '').toLowerCase() === 'fit';
  const needFu = String(rec.status || '').toLowerCase() === 'perlu follow up';

  document.getElementById('detailModalTitle').textContent = 'Detail MCU — ' + (rec.no_registrasi || rec.id);
  document.getElementById('detailModalBody').innerHTML = `
    <table class="table table-sm table-bordered small mb-3">
      <tr><th style="width:35%">No. Registrasi MCU</th><td class="fw-bold text-primary font-monospace">${esc(rec.no_registrasi)}</td></tr>
      <tr><th>Status Alur</th><td>${statusBadge(rec.status)}</td></tr>
      <tr><th>Nama Karyawan</th><td class="fw-semibold">${esc(rec.nama_karyawan || rec.title)}</td></tr>
      <tr><th>NIK / Noid</th><td>${esc(rec.nik || '-')} / ${esc(rec.noid || '-')}</td></tr>
      <tr><th>Perusahaan</th><td>${esc(rec.perusahaan)}</td></tr>
      <tr><th>Jabatan / Departemen</th><td>${esc(rec.jabatan || '-')} / ${esc(rec.departemen || '-')}</td></tr>
      <tr><th>Tanggal MCU / Klinik</th><td>${esc(rec.tanggal_mcu)} &middot; ${esc(rec.klinik_pemeriksa || '-')}</td></tr>
      <tr><th>Hasil Medis</th><td>${statusBadge(rec.hasil || '-')}</td></tr>
      <tr><th>No. Sertifikat FIT</th><td class="fw-bold text-success font-monospace">${esc(rec.no_sertifikat || '-')}</td></tr>
      <tr><th>Masa Berlaku (Expired)</th><td class="fw-bold text-danger">${esc(rec.tanggal_expired || '-')}</td></tr>
      <tr><th>No. Surat Rujukan Terakhir</th><td class="fw-bold text-orange font-monospace">${esc(rec.no_rujukan || '-')}</td></tr>
      <tr><th>Dokter Pemeriksa</th><td>${esc(rec.dokter_pemeriksa || '-')} ${rec.verified_at ? '(' + esc(rec.verified_at) + ')' : ''}</td></tr>
      <tr><th>Catatan Dokter / Follow Up</th><td>${esc(rec.catatan_follow_up || rec.catatan_dokter || '-')}</td></tr>
      <tr><th>Lampiran MCU Awal</th><td>${rec.file_url ? `<a href="${esc(rec.file_url)}" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill py-0 px-2">Buka File MCU</a>` : '-'}</td></tr>
      <tr><th>Lampiran Bukti Follow Up</th><td>${rec.followup_file_url ? `<a href="${esc(rec.followup_file_url)}" target="_blank" class="btn btn-sm btn-outline-success rounded-pill py-0 px-2">Buka Bukti Follow Up</a>` : '-'}</td></tr>
    </table>
    <div class="fw-bold small text-primary">Timeline Riwayat Proses MCU</div>
    ${renderMcuTimelineHtml(rec.riwayat_json)}`;

  const btns = [];
  if (fit) {
    btns.push(`<button class="btn btn-success btn-sm rounded-pill px-3" onclick="openMcuCertificatePrint('${esc(rec.id)}')"><i class="bi bi-award me-1"></i>Unduh / Cetak Sertifikat MCU</button>`);
    if (!isRole('Dokter')) {
      btns.push(`<button class="btn btn-primary btn-sm rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('detailModal')).hide();startInduksiFromMcu('${esc(rec.no_sertifikat)}')"><i class="bi bi-person-video3 me-1"></i>Lanjut Ajukan Induksi</button>`);
    }
  }
  if (needFu) {
    btns.push(`<button class="btn btn-outline-warning text-dark btn-sm rounded-pill px-3" onclick="openMcuReferralPrint('${esc(rec.id)}')"><i class="bi bi-file-earmark-medical me-1"></i>Unduh Surat Rujukan</button>`);
    if (isRole('Kontraktor', 'Admin', 'Owner')) {
      btns.push(`<button class="btn btn-warning text-dark fw-semibold btn-sm rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('detailModal')).hide();openFollowUpUploadModal('${esc(rec.id)}')"><i class="bi bi-upload me-1"></i>Upload Bukti Follow Up</button>`);
    }
  }
  if (isRole('Dokter', 'Admin') && !fit) {
    btns.push(`<button class="btn btn-success btn-sm rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('detailModal')).hide();openDoctorVerifyModal('${esc(rec.id)}')"><i class="bi bi-heart-pulse me-1"></i>Verifikasi Dokter</button>`);
  }
  document.getElementById('detailModalFooter').innerHTML = `<div class="d-flex flex-wrap gap-2">${btns.join('')}</div><button class="btn btn-light border btn-sm rounded-pill px-3" data-bs-dismiss="modal">Tutup</button>`;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('detailModal')).show();
}

function openMcuCertificatePrint(id) {
  const rec = APP.moduleDataCache.find(r => r.id === id);
  if (!rec) return;
  const s = APP.settings;
  const logoHtml = (s.logo_url && s.logo_url.trim())
    ? `<img src="${esc(s.logo_url.trim())}" style="height:44px;max-width:140px;object-fit:contain;">`
    : DEFAULT_SVG_LOGO;

  document.getElementById('detailModalTitle').textContent = 'Sertifikat MCU — ' + (rec.no_sertifikat || '');
  document.getElementById('detailModalBody').innerHTML = `
    <div id="print-card-area" class="py-1">
      <div class="doc-paper">
        <div class="doc-header">
          <div class="d-flex align-items-center gap-3">
            ${logoHtml}
            <div>
              <div class="fw-bold fs-5 text-primary lh-1">${esc(s.app_name || 'OHSE Portal')}</div>
              <div class="small text-muted fw-semibold">${esc(s.company_name || 'Occupational Health & Safety Division')}</div>
            </div>
          </div>
          <div class="text-end">
            <span class="badge bg-success px-3 py-2 rounded-pill fs-6">${esc(rec.hasil || 'FIT TO WORK')}</span>
          </div>
        </div>

        <div class="text-center mb-4">
          <div class="doc-title text-primary">SERTIFIKAT KELAYAKAN MEDIS (MCU)</div>
          <div class="doc-number-pill bg-success-subtle text-success border border-success-subtle mt-1">No. Sertifikat: ${esc(rec.no_sertifikat)}</div>
          <div class="small text-muted mt-1">No. Registrasi MCU: ${esc(rec.no_registrasi)}</div>
        </div>

        <p class="small mb-3">Berdasarkan hasil evaluasi dan verifikasi medis oleh Dokter Perusahaan, dengan ini menerangkan bahwa pekerja berikut dinyatakan <strong>LAYAK BEKERJA (${esc(rec.hasil || 'Fit to Work')})</strong>:</p>

        <table class="table table-sm table-bordered small mb-3">
          <tr><th style="width:34%;background:#f8fafc;">Nama Lengkap</th><td class="fw-bold">${esc(rec.nama_karyawan || rec.title)}</td></tr>
          <tr><th style="background:#f8fafc;">NIK / Noid</th><td>${esc(rec.nik || '-')} / <strong>${esc(rec.noid || '-')}</strong></td></tr>
          <tr><th style="background:#f8fafc;">Perusahaan</th><td class="fw-semibold">${esc(rec.perusahaan)}</td></tr>
          <tr><th style="background:#f8fafc;">Jabatan / Departemen</th><td>${esc(rec.jabatan || '-')} / ${esc(rec.departemen || '-')}</td></tr>
          <tr><th style="background:#f8fafc;">Klinik Pemeriksa &amp; Tgl MCU</th><td>${esc(rec.klinik_pemeriksa || '-')} (${esc(rec.tanggal_mcu)})</td></tr>
          <tr><th style="background:#f8fafc;">Masa Berlaku Sertifikat s/d</th><td class="fw-bold text-danger">${esc(rec.tanggal_expired || '-')}</td></tr>
          <tr><th style="background:#f8fafc;">Catatan Medis Dokter</th><td>${esc(rec.catatan_dokter || 'Memenuhi syarat kesehatan kerja.')}</td></tr>
        </table>

        <div class="row mt-4 pt-2 align-items-end">
          <div class="col-7 small text-muted">
            <div class="d-flex align-items-center gap-3 p-2 bg-light rounded border">
              <div class="pvc-qr-mini" style="width:64px;height:64px;">${generateQrSvg(buildCardVerifyUrl('mcu', rec.no_sertifikat || rec.id))}</div>
              <div>
                <strong>Verifikasi QR &amp; Alur Lanjutan:</strong> Scan QR untuk cek keaslian sertifikat ini. Gunakan Nomor <code class="fw-bold text-success">${esc(rec.no_sertifikat)}</code> untuk mengajukan <strong>Induksi</strong> &rarr; <strong>Mine Permit</strong>.
              </div>
            </div>
          </div>
          <div class="col-5 text-center small">
            <div class="text-muted">Diverifikasi secara digital pada ${esc(rec.verified_at || '-')}</div>
            <div class="my-2 text-success fw-bold"><i class="bi bi-patch-check-fill fs-4"></i> VERIFIED</div>
            <div class="fw-bold text-primary border-top pt-1">${esc(rec.dokter_pemeriksa || 'Dokter Perusahaan')}</div>
            <div class="text-muted" style="font-size:11px;">Dokter Perusahaan (HIPERKES)</div>
          </div>
        </div>
      </div>
    </div>`;

  document.getElementById('detailModalFooter').innerHTML = `
    <div class="d-flex flex-wrap gap-2">
      <button class="btn btn-success btn-sm rounded-pill px-4" onclick="window.print()"><i class="bi bi-printer me-1"></i>Cetak / Unduh PDF Sertifikat</button>
      ${!isRole('Dokter') ? `<button class="btn btn-primary btn-sm rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('detailModal')).hide();startInduksiFromMcu('${esc(rec.no_sertifikat)}')"><i class="bi bi-person-video3 me-1"></i>Lanjut Ajukan Induksi</button>` : ''}
    </div>
    <button class="btn btn-light border btn-sm rounded-pill px-3" data-bs-dismiss="modal">Tutup</button>`;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('detailModal')).show();
}

function openMcuReferralPrint(id) {
  const rec = APP.moduleDataCache.find(r => r.id === id);
  if (!rec) return;
  const s = APP.settings;
  const logoHtml = (s.logo_url && s.logo_url.trim())
    ? `<img src="${esc(s.logo_url.trim())}" style="height:44px;max-width:140px;object-fit:contain;">`
    : DEFAULT_SVG_LOGO;

  document.getElementById('detailModalTitle').textContent = 'Surat Rujukan Follow Up — ' + (rec.no_rujukan || '');
  document.getElementById('detailModalBody').innerHTML = `
    <div id="print-card-area" class="py-1">
      <div class="doc-paper doc-referral">
        <div class="doc-header">
          <div class="d-flex align-items-center gap-3">
            ${logoHtml}
            <div>
              <div class="fw-bold fs-5 text-dark lh-1">${esc(s.app_name || 'OHSE Portal')}</div>
              <div class="small text-muted fw-semibold">${esc(s.company_name || 'Klinik & Kesehatan Kerja')}</div>
            </div>
          </div>
          <span class="badge bg-warning text-dark px-3 py-2 rounded-pill">PERLU FOLLOW UP</span>
        </div>

        <div class="text-center mb-4">
          <div class="doc-title text-dark">SURAT RUJUKAN FOLLOW UP MCU</div>
          <div class="doc-number-pill bg-warning-subtle text-dark border border-warning mt-1">No. Rujukan: ${esc(rec.no_rujukan || '-')}</div>
          <div class="small text-muted mt-1">No. Registrasi MCU: ${esc(rec.no_registrasi)}</div>
        </div>

        <table class="table table-sm table-bordered small mb-3">
          <tr><th style="width:34%;background:#fffbeb;">Nama Pekerja</th><td class="fw-bold">${esc(rec.nama_karyawan || rec.title)}</td></tr>
          <tr><th style="background:#fffbeb;">NIK / Noid</th><td>${esc(rec.nik || '-')} / ${esc(rec.noid || '-')}</td></tr>
          <tr><th style="background:#fffbeb;">Perusahaan</th><td>${esc(rec.perusahaan)}</td></tr>
          <tr><th style="background:#fffbeb;">Jabatan / Departemen</th><td>${esc(rec.jabatan || '-')} / ${esc(rec.departemen || '-')}</td></tr>
          <tr><th style="background:#fffbeb;">Tanggal MCU Awal</th><td>${esc(rec.tanggal_mcu)} (${esc(rec.klinik_pemeriksa || '-')})</td></tr>
        </table>

        <div class="p-3 rounded-3 bg-warning-subtle border border-warning mb-4 small">
          <div class="fw-bold text-dark mb-1">Instruksi / Catatan Follow Up dari Dokter Perusahaan:</div>
          <div>${esc(rec.catatan_follow_up || rec.catatan_dokter || '-')}</div>
        </div>

        <div class="row align-items-end">
          <div class="col-7 small text-muted">
            <strong>Tindak Lanjut Kontraktor:</strong> Setelah pekerja menyelesaikan pemeriksaan lanjutan sesuai catatan di atas, unggah bukti hasil follow up pada menu <strong>MCU &rarr; Upload Follow Up</strong> untuk diverifikasi ulang oleh Dokter Perusahaan.
          </div>
          <div class="col-5 text-center small">
            <div class="text-muted">Diterbitkan pada ${esc(rec.verified_at || '-')}</div>
            <div class="my-2 text-warning fw-bold"><i class="bi bi-hospital fs-4"></i></div>
            <div class="fw-bold text-dark border-top pt-1">${esc(rec.dokter_pemeriksa || 'Dokter Perusahaan')}</div>
            <div class="text-muted" style="font-size:11px;">Dokter Perusahaan (HIPERKES)</div>
          </div>
        </div>
      </div>
    </div>`;

  document.getElementById('detailModalFooter').innerHTML = `
    <div class="d-flex flex-wrap gap-2">
      <button class="btn btn-warning text-dark fw-semibold btn-sm rounded-pill px-4" onclick="window.print()"><i class="bi bi-printer me-1"></i>Cetak / Unduh PDF Surat Rujukan</button>
      ${isRole('Kontraktor', 'Admin', 'Owner') ? `<button class="btn btn-primary btn-sm rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('detailModal')).hide();openFollowUpUploadModal('${esc(rec.id)}')"><i class="bi bi-upload me-1"></i>Upload Bukti Follow Up</button>` : ''}
    </div>
    <button class="btn btn-light border btn-sm rounded-pill px-3" data-bs-dismiss="modal">Tutup</button>`;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('detailModal')).show();
}

async function startInduksiFromMcu(certNo) {
  await navigate('induksi');
  openInduksiFormModal(null, certNo);
}

/* ============================================================================
 * 6B. FORM PENGAJUAN INDUKSI (WAJIB SERTIFIKAT MCU FIT + UPLOAD SERTIFIKAT INDUKSI)
 * ============================================================================ */
async function openInduksiFormModal(editId = null, preselectedCert = '') {
  showLoader('Memeriksa Sertifikat MCU berstatus FIT...');
  try {
    const res = await gasCall('apiGetFitMcuCertificates', APP.token);
    APP.fitMcuCertsCache = res.certificates || [];
    hideLoader();
  } catch (err) {
    hideLoader();
    Swal.fire({ icon: 'error', title: 'Gagal Memuat Sertifikat MCU', text: err.message });
    return;
  }

  const certs = APP.fitMcuCertsCache.filter(c => c.expired_zone !== 'expired');
  const existing = editId ? APP.moduleDataCache.find(r => r.id === editId) : null;
  const selCert = existing ? (existing.no_sertifikat_mcu || '') : preselectedCert;

  if (!certs.length && !existing) {
    Swal.fire({
      icon: 'warning',
      title: 'Syarat Induksi Belum Terpenuhi',
      html: 'Pengajuan <strong>Induksi</strong> mewajibkan pekerja sudah mendapatkan <strong>Sertifikat MCU berstatus FIT</strong> dari Dokter Perusahaan terlebih dahulu.<br><br>Silakan ajukan MCU dan tunggu verifikasi Dokter.',
      confirmButtonText: 'Buka Menu MCU'
    }).then(r => { if (r.isConfirmed) navigate('mcu'); });
    return;
  }

  APP.editingRoute = APP.currentRoute || 'induksi';
  APP.editingSheet = 'Induksi';
  APP.editingId = editId;
  document.getElementById('formModalTitle').textContent = (existing ? 'Edit ' : 'Ajukan ') + 'Induksi (Wajib Sertifikat MCU FIT)';

  const today = new Date().toISOString().slice(0, 10);
  const certOpts = certs.map(c => `<option value="${esc(c.no_sertifikat)}" ${selCert === c.no_sertifikat ? 'selected' : ''}>${esc(c.no_sertifikat)} — ${esc(c.nama_karyawan)} (${esc(c.perusahaan)}) [Exp: ${esc(c.tanggal_expired)}]</option>`).join('');

  document.getElementById('formModalBody').innerHTML = `
    <div class="alert alert-info py-2 small mb-3">
      <i class="bi bi-shield-check me-1"></i><strong>Tahap 2 dari 4 (Induksi):</strong> Pilih pekerja yang sudah memiliki <strong>Sertifikat MCU FIT</strong> dari Dokter, lalu unggah <strong>Sertifikat Induksi (Foto/PDF)</strong> untuk diverifikasi &amp; disetujui oleh Owner / Admin.
    </div>
    <div class="row g-3">
      <div class="col-12">
        <label class="form-label small fw-bold text-success">1. Pilih Sertifikat MCU (FIT) *</label>
        <select name="no_sertifikat_mcu" id="ind-cert-select" class="form-select form-select-sm border-success" required onchange="onSelectMcuCertForInduksi(this.value)">
          <option value="">-- Pilih Sertifikat MCU FIT --</option>
          ${certOpts}
        </select>
      </div>
      <div class="col-md-6"><label class="form-label small fw-semibold">Nama Karyawan *</label><input name="nama_karyawan" id="ind-nama" class="form-control form-control-sm" value="${esc(existing ? existing.nama_karyawan : '')}" required></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">NIK</label><input name="nik" id="ind-nik" class="form-control form-control-sm" value="${esc(existing ? existing.nik : '')}"></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">Noid</label><input name="noid" id="ind-noid" class="form-control form-control-sm" value="${esc(existing ? existing.noid : '')}"></div>
      <div class="col-md-6"><label class="form-label small fw-semibold">Perusahaan *</label>
        <select name="perusahaan" id="ind-perusahaan" class="form-select form-select-sm" required>${getCompanyOptions().map(c => `<option value="${esc(c)}" ${(existing && existing.perusahaan === c) ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">Jabatan</label><input name="jabatan" id="ind-jabatan" class="form-control form-control-sm" value="${esc(existing ? existing.jabatan : '')}"></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">Departemen</label><input name="departemen" id="ind-dept" class="form-control form-control-sm" value="${esc(existing ? existing.departemen : '')}"></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Tanggal Induksi *</label><input type="date" name="tanggal" class="form-control form-control-sm" value="${esc(existing ? existing.tanggal : today)}" required></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Jenis Pengajuan *</label>
        <select name="form_pengajuan" class="form-select form-select-sm" required>${['Induksi Umum', 'Re-Induction', 'Induksi Visitor', 'Induksi Khusus'].map(o => `<option ${(existing && existing.form_pengajuan === o) ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Judul / Sesi Induksi *</label><input name="title" class="form-control form-control-sm" value="${esc(existing ? existing.title : 'Induksi Keselamatan Umum')}" required></div>
      <div class="col-12">
        <label class="form-label small fw-bold text-primary">2. Upload Sertifikat Induksi (Foto / PDF ke Google Drive) *</label>
        <div class="input-group input-group-sm">
          <input type="text" class="form-control" name="sertifikat_induksi_url" id="inp-ind-cert-file" value="${esc(existing ? (existing.sertifikat_induksi_url || existing.file_url || '') : '')}" required placeholder="Pilih file Sertifikat Induksi (Foto/PDF) atau tempel URL...">
          <input type="file" class="form-control" accept=".pdf,image/*" onchange="handleDriveFileUpload(this, 'inp-ind-cert-file')">
        </div>
      </div>
      <div class="col-12"><label class="form-label small fw-semibold">Catatan</label><textarea name="catatan" class="form-control form-control-sm" rows="2">${esc(existing ? existing.catatan : '')}</textarea></div>
      <input type="hidden" name="jumlah_peserta" value="1">
      ${!isRole('Kontraktor') ? `<div class="col-md-6"><label class="form-label small fw-semibold">Status Approval</label><select name="status" class="form-select form-select-sm">${['Open', 'Approve', 'Reject'].map(o => `<option ${(existing && existing.status === o) ? 'selected' : ''}>${o}</option>`).join('')}</select></div>` : ''}
    </div>`;

  if (selCert && !existing) onSelectMcuCertForInduksi(selCert);
  bootstrap.Modal.getOrCreateInstance(document.getElementById('formModal')).show();
}

function onSelectMcuCertForInduksi(certNo) {
  const c = (APP.fitMcuCertsCache || []).find(x => x.no_sertifikat === certNo);
  if (!c) return;
  const setV = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
  setV('ind-nama', c.nama_karyawan);
  setV('ind-nik', c.nik);
  setV('ind-noid', c.noid);
  setV('ind-jabatan', c.jabatan);
  setV('ind-dept', c.departemen);
  setV('ind-perusahaan', c.perusahaan);
}

/* ============================================================================
 * 6C. FORM MINE PERMIT (WAJIB MCU FIT + INDUKSI APPROVE + IDENTITAS & PAS FOTO)
 * ============================================================================ */
APP.eligiblePermitCache = [];

async function openMinePermitFormModal(editId = null, preselectedCert = '') {
  showLoader('Memeriksa syarat MCU FIT & Induksi Approve...');
  try {
    const res = await gasCall('apiGetEligibleForMinePermit', APP.token);
    APP.eligiblePermitCache = res.eligible || [];
    hideLoader();
  } catch (err) {
    hideLoader();
    Swal.fire({ icon: 'error', title: 'Gagal Memeriksa Persyaratan', text: err.message });
    return;
  }

  const eligible = APP.eligiblePermitCache;
  const existing = editId ? APP.moduleDataCache.find(r => r.id === editId) : null;

  if (!eligible.length && !existing) {
    Swal.fire({
      icon: 'warning',
      title: 'Persyaratan Mine Permit Belum Lengkap',
      html: 'Pengajuan <strong>Mine Permit</strong> mewajibkan <strong>DUA syarat</strong> telah selesai (Complete):<br><br>1. <strong>Sertifikat MCU berstatus FIT</strong> dari Dokter Perusahaan (belum expired)<br>2. <strong>Sertifikat Induksi berstatus Approve</strong> dari Owner / Admin',
      showCancelButton: true,
      confirmButtonText: 'Buka Menu Induksi',
      cancelButtonText: 'Buka Menu MCU'
    }).then(r => {
      if (r.isConfirmed) navigate('induksi');
      else if (r.dismiss === Swal.DismissReason.cancel) navigate('mcu');
    });
    return;
  }

  APP.editingRoute = APP.currentRoute || 'permit';
  APP.editingSheet = 'MinePermit';
  APP.editingId = editId;
  document.getElementById('formModalTitle').textContent = (existing ? 'Edit ' : 'Ajukan ') + 'Mine Permit (Wajib MCU FIT + Induksi Approve + Pas Foto)';

  const today = new Date().toISOString().slice(0, 10);
  const elOpts = eligible.map((e, idx) => {
    const sel = existing
      ? (existing.no_induksi === e.no_induksi || existing.no_sertifikat_mcu === e.no_sertifikat_mcu)
      : (preselectedCert && e.no_sertifikat_mcu === preselectedCert);
    return `<option value="${idx}" ${sel ? 'selected' : ''}>${esc(e.nama)} (${esc(e.perusahaan)}) — MCU: ${esc(e.no_sertifikat_mcu)} | Induksi: ${esc(e.no_induksi)}</option>`;
  }).join('');

  const curFoto = existing && existing.foto_url ? existing.foto_url : '';
  const fotoPreviewHtml = curFoto
    ? `<img src="${esc(curFoto)}" id="mp-foto-preview" class="photo-upload-preview">`
    : `<div id="mp-foto-preview" class="photo-upload-preview d-flex flex-column align-items-center justify-content-center text-muted small text-center p-1"><i class="bi bi-person-bounding-box fs-4"></i><span style="font-size:10px;">Pas Foto</span></div>`;

  document.getElementById('formModalBody').innerHTML = `
    <div class="alert alert-success py-2 small mb-3">
      <i class="bi bi-check2-all me-1"></i><strong>Tahap 3 dari 4 (Mine Permit):</strong> Pilih pekerja yang sudah lengkap <strong>MCU FIT + Induksi Approve</strong>, lengkapi identitas, dan unggah <strong>Pas Foto</strong> untuk dicetak pada kartu Mine Permit setelah disetujui Owner/Admin.
    </div>
    <div class="row g-3">
      <div class="col-12">
        <label class="form-label small fw-bold text-success">1. Pilih Pekerja Eligible (MCU FIT + Induksi Approve) *</label>
        <select id="mp-eligible-select" class="form-select form-select-sm border-success" ${existing ? '' : 'required'} onchange="onSelectEligibleForPermit(this.value)">
          <option value="">-- Pilih Pekerja (MCU FIT &amp; Induksi Complete) --</option>
          ${elOpts}
        </select>
      </div>
      <div class="col-md-4"><label class="form-label small fw-semibold">No. Sertifikat MCU *</label><input name="no_sertifikat_mcu" id="mp-cert" class="form-control form-control-sm bg-light font-monospace" value="${esc(existing ? existing.no_sertifikat_mcu : '')}" readonly required></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">No. Induksi (Approve) *</label><input name="no_induksi" id="mp-induksi" class="form-control form-control-sm bg-light font-monospace" value="${esc(existing ? existing.no_induksi : '')}" readonly required></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Tanggal Pengajuan *</label><input type="date" name="tanggal" class="form-control form-control-sm" value="${esc(existing ? existing.tanggal : today)}" required></div>

      <div class="col-12">
        <div class="p-3 rounded-3 bg-light border d-flex flex-wrap align-items-center gap-3">
          ${fotoPreviewHtml}
          <div class="flex-grow-1">
            <label class="form-label small fw-bold text-primary mb-1"><i class="bi bi-camera-fill me-1"></i>2. Upload Pas Foto Kartu Mine Permit (JPG/PNG) *</label>
            <div class="input-group input-group-sm mb-1">
              <input type="text" class="form-control" name="foto_url" id="inp-mp-foto" value="${esc(curFoto)}" required placeholder="Unggah pas foto formal pekerja (latar merah/biru)...">
              <input type="file" class="form-control" accept="image/*" onchange="handleDrivePhotoUpload(this, 'inp-mp-foto', 'mp-foto-preview')">
            </div>
            <div class="small text-muted">Foto ini akan tampil otomatis pada Kartu Mine Permit &amp; Kartu SIMPER saat dicetak.</div>
          </div>
        </div>
      </div>

      <div class="col-md-6"><label class="form-label small fw-semibold">Nama Lengkap *</label><input name="nama" id="mp-nama" class="form-control form-control-sm" value="${esc(existing ? existing.nama : '')}" required></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">NIK (KTP) *</label><input name="nik" id="mp-nik" class="form-control form-control-sm" value="${esc(existing ? existing.nik : '')}" required></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">Noid / ID Karyawan *</label><input name="noid" id="mp-noid" class="form-control form-control-sm" value="${esc(existing ? existing.noid : '')}" required></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Tanggal Lahir *</label><input type="date" name="tanggal_lahir" class="form-control form-control-sm" value="${esc(existing ? existing.tanggal_lahir : '')}" required></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Golongan Darah *</label>
        <select name="gol_darah" class="form-select form-select-sm" required>${['O', 'A', 'B', 'AB', '-'].map(o => `<option ${(existing && existing.gol_darah === o) ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">No Telepon *</label><input name="phone" class="form-control form-control-sm" value="${esc(existing ? existing.phone : '')}" placeholder="08xxxxxxxxxx" required></div>
      <div class="col-md-6"><label class="form-label small fw-semibold">Kontak Darurat (Nama &amp; HP) *</label><input name="emergency_contact" class="form-control form-control-sm" value="${esc(existing ? existing.emergency_contact : '')}" placeholder="Contoh: Istri / Keluarga - 0812xxxx" required></div>
      <div class="col-md-6"><label class="form-label small fw-semibold">Perusahaan *</label>
        <select name="perusahaan" id="mp-perusahaan" class="form-select form-select-sm" required>${getCompanyOptions().map(c => `<option value="${esc(c)}" ${(existing && existing.perusahaan === c) ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Jabatan *</label><input name="jabatan" id="mp-jabatan" class="form-control form-control-sm" value="${esc(existing ? existing.jabatan : '')}" required></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Departemen</label><input name="departemen" id="mp-dept" class="form-control form-control-sm" value="${esc(existing ? existing.departemen : '')}"></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Subcontractor</label><input name="subcontractor" class="form-control form-control-sm" value="${esc(existing ? existing.subcontractor : '-')}"></div>
      <div class="col-md-6"><label class="form-label small fw-semibold">Type Card / Area Akses *</label>
        <select name="type_card" class="form-select form-select-sm" required>${['Full Access', 'Mining Area', 'Hauling Road', 'Office & Workshop', 'Visitor'].map(o => `<option ${(existing && existing.type_card === o) ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
      <div class="col-md-6"><label class="form-label small fw-semibold">Masa Berlaku (Mengikuti MCU) *</label><input type="date" name="expired_date" id="mp-exp" class="form-control form-control-sm bg-light" value="${esc(existing ? existing.expired_date : '')}" required></div>
      <div class="col-12"><label class="form-label small fw-semibold">Lampiran Pendukung (KTP / SPDK / Permohonan)</label>
        <div class="input-group input-group-sm">
          <input type="text" class="form-control" name="file_url" id="inp-mp-file" value="${esc(existing ? existing.file_url : '')}" placeholder="URL lampiran atau unggah file...">
          <input type="file" class="form-control" accept=".pdf,image/*" onchange="handleDriveFileUpload(this, 'inp-mp-file')">
        </div></div>
      <div class="col-12"><label class="form-label small fw-semibold">Catatan</label><textarea name="catatan" class="form-control form-control-sm" rows="2">${esc(existing ? existing.catatan : '')}</textarea></div>
      ${!isRole('Kontraktor') ? `<div class="col-md-6"><label class="form-label small fw-semibold">Status Approval</label><select name="status" class="form-select form-select-sm">${['Open', 'Approve', 'Reject'].map(o => `<option ${(existing && existing.status === o) ? 'selected' : ''}>${o}</option>`).join('')}</select></div>` : ''}
    </div>`;

  if (!existing && eligible.length === 1) {
    document.getElementById('mp-eligible-select').value = '0';
    onSelectEligibleForPermit('0');
  }
  bootstrap.Modal.getOrCreateInstance(document.getElementById('formModal')).show();
}

function onSelectEligibleForPermit(idxStr) {
  if (idxStr === '' || idxStr === null || idxStr === undefined) return;
  const e = (APP.eligiblePermitCache || [])[Number(idxStr)];
  if (!e) return;
  const setV = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined && v !== null) el.value = v; };
  setV('mp-cert', e.no_sertifikat_mcu);
  setV('mp-induksi', e.no_induksi);
  setV('mp-nama', e.nama);
  setV('mp-nik', e.nik);
  setV('mp-noid', e.noid);
  setV('mp-jabatan', e.jabatan);
  setV('mp-dept', e.departemen);
  setV('mp-perusahaan', e.perusahaan);
  setV('mp-exp', e.tanggal_expired);
}

function handleDrivePhotoUpload(fileInput, targetInputId, previewElId) {
  const file = fileInput.files && fileInput.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    Swal.fire({ icon: 'warning', title: 'Ukuran Foto Terlalu Besar', text: 'Maksimal 5 MB (JPG/PNG).' });
    fileInput.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = async function () {
    const dataUrl = String(reader.result || '');
    const base64 = dataUrl.split(',')[1];
    showLoader('Mengunggah pas foto ke Google Drive...');
    try {
      const res = await gasCall('apiUploadPhoto', APP.token, file.name, file.type, base64);
      hideLoader();
      const inp = document.getElementById(targetInputId);
      if (inp) inp.value = res.url;
      const prev = document.getElementById(previewElId);
      if (prev) {
        prev.outerHTML = `<img src="${esc(dataUrl)}" id="${esc(previewElId)}" class="photo-upload-preview">`;
      }
      Swal.fire({ icon: 'success', title: 'Pas Foto Terunggah', text: res.fileName, timer: 1400, showConfirmButton: false });
    } catch (err) {
      hideLoader();
      Swal.fire({ icon: 'error', title: 'Gagal Unggah Foto', text: err.message });
    }
  };
  reader.readAsDataURL(file);
}

/* ============================================================================
 * 6D. FORM PENGAJUAN SIMPER (WAJIB MINE PERMIT APPROVE + BUKTI TEST TEORI & PRAKTEK)
 * ============================================================================ */
APP.approvedPermitsCache = [];

async function openSimperFormModal(editId = null) {
  showLoader('Memeriksa Mine Permit berstatus Approve...');
  try {
    const res = await gasCall('apiGetApprovedMinePermits', APP.token);
    APP.approvedPermitsCache = res.permits || [];
    hideLoader();
  } catch (err) {
    hideLoader();
    Swal.fire({ icon: 'error', title: 'Gagal Memuat Mine Permit', text: err.message });
    return;
  }

  const permits = APP.approvedPermitsCache;
  const existing = editId ? APP.moduleDataCache.find(r => r.id === editId) : null;

  if (!permits.length && !existing) {
    Swal.fire({
      icon: 'warning',
      title: 'Belum Ada Mine Permit yang Disetujui',
      html: 'Pengajuan <strong>SIMPER</strong> mewajibkan karyawan sudah memiliki <strong>Mine Permit berstatus Approve</strong> dari Owner/Admin terlebih dahulu.<br><br>Silakan selesaikan pengajuan Mine Permit terlebih dahulu.',
      confirmButtonText: 'Buka Menu Mine Permit'
    }).then(r => { if (r.isConfirmed) navigate('permit'); });
    return;
  }

  APP.editingRoute = APP.currentRoute || 'simper';
  APP.editingSheet = 'Simper';
  APP.editingId = editId;
  document.getElementById('formModalTitle').textContent = (existing ? 'Edit ' : 'Ajukan ') + 'SIMPER (Wajib Mine Permit Approve + Bukti Test Teori & Praktek)';

  const today = new Date().toISOString().slice(0, 10);
  const mpOpts = permits.map((p, idx) => {
    const sel = existing && existing.no_mine_permit === p.no_mine_permit;
    return `<option value="${idx}" ${sel ? 'selected' : ''}>${esc(p.no_mine_permit)} — ${esc(p.nama)} (${esc(p.perusahaan)}) [Exp: ${esc(p.expired_date)}]</option>`;
  }).join('');

  const defaultJenis = APP.currentRoute === 'penambahan_simper' ? 'Penambahan' : (APP.currentRoute === 'perpanjangan_simper' ? 'Perpanjangan' : 'Baru');

  document.getElementById('formModalBody').innerHTML = `
    <div class="alert alert-primary py-2 small mb-3">
      <i class="bi bi-card-checklist me-1"></i><strong>Tahap 4 dari 4 (SIMPER):</strong> Pilih karyawan yang sudah memiliki <strong>Mine Permit (Approve)</strong>, tentukan unit yang diajukan, dan unggah <strong>Bukti Test Teori</strong> serta <strong>Bukti Test Praktek</strong>. Kartu SIMPER dapat langsung dicetak setelah disetujui Owner/Admin.
    </div>
    <div class="row g-3">
      <div class="col-12">
        <label class="form-label small fw-bold text-primary">1. Pilih Karyawan (Mine Permit Berstatus Approve) *</label>
        <select id="smp-mp-select" class="form-select form-select-sm border-primary" ${existing ? '' : 'required'} onchange="onSelectMinePermitForSimper(this.value)">
          <option value="">-- Pilih Nomor Mine Permit (Approve) --</option>
          ${mpOpts}
        </select>
      </div>
      <div class="col-md-4"><label class="form-label small fw-semibold">No. Mine Permit *</label><input name="no_mine_permit" id="smp-mp-no" class="form-control form-control-sm bg-light font-monospace" value="${esc(existing ? existing.no_mine_permit : '')}" readonly required></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Tanggal Pengajuan *</label><input type="date" name="tanggal" class="form-control form-control-sm" value="${esc(existing ? existing.tanggal : today)}" required></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Jenis Pengajuan *</label>
        <select name="jenis_pengajuan" class="form-select form-select-sm">${['Baru', 'Perpanjangan', 'Penambahan'].map(o => `<option ${(existing ? existing.jenis_pengajuan : defaultJenis) === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div>

      <div class="col-md-6"><label class="form-label small fw-semibold">Nama Karyawan *</label><input name="nama" id="smp-nama" class="form-control form-control-sm" value="${esc(existing ? existing.nama : '')}" required></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">NIK</label><input name="nik" id="smp-nik" class="form-control form-control-sm" value="${esc(existing ? existing.nik : '')}"></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">Noid *</label><input name="noid" id="smp-noid" class="form-control form-control-sm" value="${esc(existing ? existing.noid : '')}" required></div>
      <div class="col-md-6"><label class="form-label small fw-semibold">Perusahaan *</label>
        <select name="perusahaan" id="smp-perusahaan" class="form-select form-select-sm" required>${getCompanyOptions().map(c => `<option value="${esc(c)}" ${(existing && existing.perusahaan === c) ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">Jabatan</label><input name="jabatan" id="smp-jabatan" class="form-control form-control-sm" value="${esc(existing ? existing.jabatan : '')}"></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">Departemen</label><input name="departemen" id="smp-dept" class="form-control form-control-sm" value="${esc(existing ? existing.departemen : '')}"></div>

      <div class="col-md-4"><label class="form-label small fw-semibold">Jenis SIM / SIO *</label>
        <select name="jenis_sim" class="form-select form-select-sm" required>${['SIM A', 'SIM BI', 'SIM BI Umum', 'SIM BII', 'SIM BII Umum', 'SIO'].map(o => `<option ${(existing && existing.jenis_sim === o) ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Nomor SIMPOL / SIO</label><input name="simpol" class="form-control form-control-sm" value="${esc(existing ? existing.simpol : '')}" placeholder="Nomor SIM kepolisian / SIO"></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Expired SIMPER *</label><input type="date" name="expired_date" id="smp-exp" class="form-control form-control-sm" value="${esc(existing ? existing.expired_date : '')}" required></div>

      <div class="col-md-6"><label class="form-label small fw-semibold">Unit &amp; Type Unit yang Diajukan *</label><input name="unit_authority" class="form-control form-control-sm" value="${esc(existing ? existing.unit_authority : '')}" placeholder="Contoh: Light Vehicle 4x4 / Dump Truck / Excavator PC200" required></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">Nilai Test Teori / P2H *</label><input type="number" name="nilai_p2h" class="form-control form-control-sm" min="0" max="100" value="${esc(existing ? existing.nilai_p2h : '85')}" required></div>
      <div class="col-md-3"><label class="form-label small fw-semibold">Nilai Test Praktek *</label><input type="number" name="nilai_praktek" class="form-control form-control-sm" min="0" max="100" value="${esc(existing ? existing.nilai_praktek : '85')}" required></div>

      <div class="col-12">
        <label class="form-label small fw-bold text-primary">2. Upload Bukti Test Teori (PDF / Foto ke Google Drive) *</label>
        <div class="input-group input-group-sm">
          <input type="text" class="form-control" name="bukti_teori_url" id="inp-smp-teori" value="${esc(existing ? existing.bukti_teori_url : '')}" required placeholder="Unggah hasil ujian teori / DDT / P2H...">
          <input type="file" class="form-control" accept=".pdf,image/*" onchange="handleDriveFileUpload(this, 'inp-smp-teori')">
        </div>
      </div>
      <div class="col-12">
        <label class="form-label small fw-bold text-success">3. Upload Bukti Test Praktek Unit (PDF / Foto ke Google Drive) *</label>
        <div class="input-group input-group-sm">
          <input type="text" class="form-control" name="bukti_praktek_url" id="inp-smp-praktek" value="${esc(existing ? existing.bukti_praktek_url : '')}" required placeholder="Unggah lembar penilaian tes praktek unit sesuai unit diajukan...">
          <input type="file" class="form-control" accept=".pdf,image/*" onchange="handleDriveFileUpload(this, 'inp-smp-praktek')">
        </div>
      </div>
      <input type="hidden" name="foto_url" id="smp-foto" value="${esc(existing ? existing.foto_url : '')}">
      <div class="col-12"><label class="form-label small fw-semibold">Catatan / Remarks</label><textarea name="remarks" class="form-control form-control-sm" rows="2">${esc(existing ? existing.remarks : '')}</textarea></div>
      ${!isRole('Kontraktor') ? `<div class="col-md-6"><label class="form-label small fw-semibold">Status Approval</label><select name="status" class="form-select form-select-sm">${['Open', 'Approve', 'Reject'].map(o => `<option ${(existing && existing.status === o) ? 'selected' : ''}>${o}</option>`).join('')}</select></div>` : ''}
    </div>`;

  if (!existing && permits.length === 1) {
    document.getElementById('smp-mp-select').value = '0';
    onSelectMinePermitForSimper('0');
  }
  bootstrap.Modal.getOrCreateInstance(document.getElementById('formModal')).show();
}

function onSelectMinePermitForSimper(idxStr) {
  if (idxStr === '' || idxStr === null || idxStr === undefined) return;
  const p = (APP.approvedPermitsCache || [])[Number(idxStr)];
  if (!p) return;
  const setV = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined && v !== null) el.value = v; };
  setV('smp-mp-no', p.no_mine_permit);
  setV('smp-nama', p.nama);
  setV('smp-nik', p.nik);
  setV('smp-noid', p.noid);
  setV('smp-jabatan', p.jabatan);
  setV('smp-dept', p.departemen);
  setV('smp-perusahaan', p.perusahaan);
  setV('smp-exp', p.expired_date);
  setV('smp-foto', p.foto_url || '');
}

/* ============================================================================
 * 6E. MANAJEMEN AKUN (KHUSUS ROLE ADMIN: RILIS SEMUA ROLE, NONAKTIFKAN, HAPUS)
 * ============================================================================ */
async function renderAccountsPage() {
  document.getElementById('page-title').textContent = 'Manajemen Akun Pengguna (Semua Role)';
  document.getElementById('page-breadcrumb').textContent = 'Menu Khusus Admin / Rilis & Kelola Akun';
  document.getElementById('page-actions').innerHTML = `
    <div class="d-flex flex-wrap gap-2">
      <button class="btn btn-outline-secondary btn-sm rounded-pill px-3" onclick="navigate('perusahaan')"><i class="bi bi-building me-1"></i>Kelola Perusahaan</button>
      <button class="btn btn-primary btn-sm rounded-pill px-3" onclick="openFormModal('accounts')"><i class="bi bi-person-plus-fill me-1"></i>Rilis Akun Baru</button>
    </div>`;

  showLoader('Memuat daftar akun pengguna...');
  try {
    const res = await gasCall('apiGetModuleData', APP.token, 'Users', null);
    APP.moduleDataCache = res.rows || [];
    if (res.companies && res.companies.length) APP.companiesCache = res.companies;
    hideLoader();
    drawAccountsTable();
  } catch (err) {
    hideLoader();
    document.getElementById('view-container').innerHTML = `<div class="alert alert-danger">${esc(err.message)}</div>`;
  }
}

function drawAccountsTable() {
  const rows = APP.moduleDataCache || [];
  const f = APP.activeFilters;
  const isInactive = (r) => ['tidak aktif', 'nonaktif', 'belum aktivasi'].includes(String(r.status || '').toLowerCase());

  const cAdmin = rows.filter(r => r.role === 'Admin').length;
  const cOwner = rows.filter(r => r.role === 'Owner').length;
  const cDokter = rows.filter(r => r.role === 'Dokter').length;
  const cKont = rows.filter(r => r.role === 'Kontraktor').length;
  const cInact = rows.filter(isInactive).length;

  const filtered = rows.filter(r => {
    if (f.role && String(r.role || '') !== f.role) return false;
    if (f.status === 'aktif' && isInactive(r)) return false;
    if (f.status === 'nonaktif' && !isInactive(r)) return false;
    if (f.q) {
      const q = f.q.toLowerCase();
      return Object.values(r).some(v => String(v || '').toLowerCase().includes(q));
    }
    return true;
  });

  const trs = filtered.map((r, idx) => {
    const self = APP.user && String(r.id) === String(APP.user.id);
    const inactive = isInactive(r);
    const toggleBtn = self ? '' : (inactive
      ? `<button class="btn btn-sm btn-outline-success py-0 px-2" onclick="handleToggleAccountStatus('${esc(r.id)}','Aktif')" title="Aktifkan Akun"><i class="bi bi-check-circle me-1"></i>Aktifkan</button>`
      : `<button class="btn btn-sm btn-outline-secondary py-0 px-2" onclick="handleToggleAccountStatus('${esc(r.id)}','Tidak aktif')" title="Nonaktifkan Akun"><i class="bi bi-pause-circle me-1"></i>Nonaktifkan</button>`);
    const deleteBtn = self ? '<span class="badge bg-light text-muted border">Akun Anda</span>' : `<button class="btn btn-sm ${inactive ? 'btn-danger' : 'btn-outline-danger'} py-0 px-2" onclick="handleDeleteRecord('accounts','${esc(r.id)}')" title="Hapus Akun Permanen"><i class="bi bi-trash"></i>${inactive ? ' Hapus' : ''}</button>`;

    return `<tr class="${inactive ? 'table-light text-muted' : ''}">
      <td>${idx + 1}</td>
      <td><div class="fw-semibold">${esc(r.nama)}</div><div class="small text-muted">${esc(r.jabatan || '-')}</div></td>
      <td class="small font-monospace">${esc(r.email)}</td>
      <td class="small">${esc(r.perusahaan || '-')}</td>
      <td><span class="badge rounded-pill role-pill-${esc(r.role)} px-2">${esc(r.role)}</span></td>
      <td>${statusBadge(r.status || 'Aktif')}</td>
      <td class="text-nowrap">
        <button class="btn btn-sm btn-outline-warning py-0 px-2" onclick="openFormModal('accounts','${esc(r.id)}')" title="Edit Akun"><i class="bi bi-pencil"></i></button>
        ${toggleBtn}
        ${deleteBtn}
      </td>
    </tr>`;
  }).join('') || '<tr><td colspan="7" class="text-center text-muted py-4">Tidak ada akun sesuai filter.</td></tr>';

  document.getElementById('view-container').innerHTML = `
    <div class="row g-2 mb-3">
      <div class="col-6 col-md"><div class="card mb-0"><div class="card-body py-2 px-3"><div class="small text-muted">Role Admin</div><div class="fs-4 fw-bold text-primary">${cAdmin}</div></div></div></div>
      <div class="col-6 col-md"><div class="card mb-0"><div class="card-body py-2 px-3"><div class="small text-muted">Role Owner</div><div class="fs-4 fw-bold text-info">${cOwner}</div></div></div></div>
      <div class="col-6 col-md"><div class="card mb-0"><div class="card-body py-2 px-3"><div class="small text-muted">Role Dokter</div><div class="fs-4 fw-bold text-success">${cDokter}</div></div></div></div>
      <div class="col-6 col-md"><div class="card mb-0"><div class="card-body py-2 px-3"><div class="small text-muted">Role Kontraktor</div><div class="fs-4 fw-bold text-warning">${cKont}</div></div></div></div>
      <div class="col-12 col-md"><div class="card mb-0 border border-danger-subtle"><div class="card-body py-2 px-3"><div class="small text-danger">Akun Tidak Aktif</div><div class="fs-4 fw-bold text-danger">${cInact}</div></div></div></div>
    </div>

    <div class="alert alert-light border small py-2 mb-3">
      <i class="bi bi-info-circle text-primary me-1"></i>Admin dapat <strong>merilis akun baru untuk semua role</strong> (Admin, Owner, Dokter, Kontraktor), menonaktifkan akun, serta <strong>menghapus akun Owner, Dokter, atau Kontraktor yang tidak aktif</strong>. Untuk menghapus perusahaan kontraktor, buka menu <a href="javascript:void(0)" class="fw-bold" onclick="navigate('perusahaan')">Master Data &rarr; Perusahaan</a>.
    </div>

    <div class="card"><div class="card-body">
      <div class="row g-2 align-items-center mb-3">
        <div class="col-md-4"><input class="form-control form-control-sm" placeholder="Cari nama, email, perusahaan..." value="${esc(f.q)}" oninput="APP.activeFilters.q=this.value;drawAccountsTable()"></div>
        <div class="col-md-3"><select class="form-select form-select-sm" onchange="APP.activeFilters.role=this.value;drawAccountsTable()">
          <option value="">Semua Role</option>
          ${['Admin', 'Owner', 'Dokter', 'Kontraktor'].map(r => `<option value="${r}" ${f.role === r ? 'selected' : ''}>${r}</option>`).join('')}
        </select></div>
        <div class="col-md-3"><select class="form-select form-select-sm" onchange="APP.activeFilters.status=this.value;drawAccountsTable()">
          <option value="">Semua Status</option>
          <option value="aktif" ${f.status === 'aktif' ? 'selected' : ''}>Aktif</option>
          <option value="nonaktif" ${f.status === 'nonaktif' ? 'selected' : ''}>Tidak Aktif (Siap Hapus)</option>
        </select></div>
        <div class="col-md-2 text-end small text-muted"><strong>${filtered.length}</strong> akun</div>
      </div>
      <div class="table-responsive"><table class="table table-hover table-dbest mb-0">
        <thead><tr><th>No</th><th>Nama &amp; Jabatan</th><th>Email Login</th><th>Perusahaan</th><th>Role</th><th>Status</th><th>Aksi</th></tr></thead>
        <tbody>${trs}</tbody>
      </table></div>
    </div></div>`;
}

async function handleToggleAccountStatus(id, newStatus) {
  showLoader('Mengubah status akun...');
  try {
    await gasCall('apiToggleUserStatus', APP.token, id, newStatus);
    hideLoader();
    Swal.fire({ icon: 'success', title: 'Status Akun Diperbarui', text: 'Status akun sekarang: ' + newStatus, timer: 1400, showConfirmButton: false });
    renderAccountsPage();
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
    <div class="d-flex flex-wrap gap-2">
      <button class="btn btn-outline-warning text-dark btn-sm rounded-pill px-3" onclick="runArchiveAuditLogs(200)"><i class="bi bi-archive me-1"></i>Arsipkan Log Lama</button>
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
      if (c.type === 'link') {
        return (v && String(v).startsWith('http'))
          ? `<td><a href="${esc(v)}" target="_blank" class="badge bg-info-subtle text-primary text-decoration-none"><i class="bi bi-paperclip me-1"></i>Lihat</a></td>`
          : '<td><span class="small text-muted">-</span></td>';
      }
      return `<td>${esc(v || '-')}</td>`;
    }).join('');

    const isApproved = ['approve', 'closed', 'disahkan ktt'].includes(String(r.status || '').toLowerCase());
    const allowEdit = !isRole('Dokter') && cfg.fields && cfg.fields.length && !(isRole('Kontraktor') && isApproved);
    const allowDelete = !isRole('Dokter') && !(isRole('Kontraktor') && isApproved);
    const showDoctorBtn = cfg.hasDoctorAction && isRole('Dokter', 'Admin');
    const showPrintRowBtn = cfg.printableType && String(r.status || '').toLowerCase() === 'approve';

    return `<tr>
      <td>${idx + 1}</td>${tds}
      <td class="text-nowrap">
        <button class="btn btn-sm btn-outline-primary py-0 px-2" onclick="openDetailModal('${route}','${esc(r.id)}')" title="Detail"><i class="bi bi-eye"></i></button>
        ${showPrintRowBtn ? `<button class="btn btn-sm btn-dark py-0 px-2" onclick="showPrintableCard('${esc(cfg.printableType)}','${esc(r.id)}')" title="Cetak Kartu"><i class="bi bi-printer"></i></button>` : ''}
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
  if (route === 'induksi' || route === 'out_induksi') {
    return openInduksiFormModal(editId, '');
  }
  if (route === 'permit' || route === 'perpanjangan_permit' || route === 'out_permit') {
    return openMinePermitFormModal(editId, '');
  }
  if (route === 'simper' || route === 'penambahan_simper' || route === 'perpanjangan_simper' || route === 'out_simper') {
    return openSimperFormModal(editId);
  }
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
    if (k === 'foto_url' && String(val).startsWith('http')) {
      val = `<img src="${esc(val)}" class="id-card-photo me-2" alt="Pas Foto"> <a href="${esc(val)}" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill py-0 px-2">Buka Foto</a>`;
    } else if ((k.includes('url') || k.includes('link_')) && String(val).startsWith('http')) {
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
  // Cetak Kartu HANYA apabila sudah berstatus Approve
  if (cfg && cfg.printableType && String(rec.status || '').toLowerCase() === 'approve') {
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

function generateQrSvg(text) {
  try {
    if (typeof window.qrcode === 'function') {
      const qr = window.qrcode(0, 'M');
      qr.addData(String(text || ''));
      qr.make();
      return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    }
  } catch (e) {}
  return '<div class="d-flex align-items-center justify-content-center h-100 small text-muted"><i class="bi bi-qr-code fs-2"></i></div>';
}

function buildCardVerifyUrl(type, code) {
  const origin = (window.location.origin && window.location.origin.startsWith('http'))
    ? window.location.origin
    : 'https://ohse-portal-dbest.vercel.app';
  return `${origin}/?verify=${encodeURIComponent(type || 'permit')}&code=${encodeURIComponent(code || '')}`;
}

function showPrintableCard(cardType, id) {
  const rec = APP.moduleDataCache.find(r => r.id === id);
  if (!rec) return;
  if (String(rec.status || '').toLowerCase() !== 'approve') {
    Swal.fire({ icon: 'warning', title: 'Belum Dapat Dicetak', text: 'Kartu hanya dapat dicetak setelah status pengajuan berstatus Approve.' });
    return;
  }
  const s = APP.settings;
  const appName = s.app_name || 'OHSE Portal';
  const compName = s.company_name || 'OHSE Division';
  const logoSmall = (s.logo_url && s.logo_url.trim())
    ? `<img src="${esc(s.logo_url.trim())}" style="height:28px;max-width:90px;object-fit:contain;background:#fff;border-radius:4px;padding:2px;">`
    : `<span style="display:inline-flex;transform:scale(0.82);">${DEFAULT_SVG_LOGO}</span>`;

  const initials = esc((rec.nama || rec.unit || 'ID').substring(0, 2).toUpperCase());
  const fallbackHtml = `<div class="pvc-photo-img d-flex align-items-center justify-content-center fw-bold fs-4 text-white" style="background:linear-gradient(135deg,#0f2957,#0ea5e9);">${initials}</div>`;
  const photoHtml = (rec.foto_url && String(rec.foto_url).startsWith('http'))
    ? `<img src="${esc(rec.foto_url)}" class="pvc-photo-img" alt="Pas Foto" onerror="this.outerHTML='<div class=\\'pvc-photo-img d-flex align-items-center justify-content-center fw-bold fs-4 text-white\\' style=\\'background:linear-gradient(135deg,#0f2957,#0ea5e9);\\'>${initials}</div>'">`
    : fallbackHtml;

  const upperType = String(cardType).toUpperCase();
  const isSimper = upperType.includes('SIMPER');
  const isPermit = upperType.includes('PERMIT');
  const themeCls = isSimper ? 'pvc-simper' : (isPermit ? 'pvc-permit' : 'pvc-authority');
  const verifyType = isSimper ? 'simper' : (isPermit ? 'permit' : 'authority');
  const cardNo = rec.no_registrasi || rec.id;
  const verifyUrl = buildCardVerifyUrl(verifyType, cardNo);
  const qrSvg = generateQrSvg(verifyUrl);

  const highlightHtml = isSimper
    ? `<div class="pvc-highlight-band"><div class="lbl">OTORITAS UNIT (SIMPER)</div><div class="val">${esc(rec.unit_authority || '-')}</div></div>`
    : (isPermit
      ? `<div class="pvc-highlight-band" style="background:linear-gradient(135deg,#eff6ff,#dbeafe);border-color:#0ea5e9;"><div class="lbl" style="color:#0369a1;">ZONA AKSES AREA KERJA</div><div class="val">${esc(rec.type_card || 'Full Access')} &nbsp;<span class="badge bg-danger ms-1">Gol. ${esc(rec.gol_darah || '-')}</span></div></div>`
      : `<div class="pvc-highlight-band"><div class="lbl">KLASIFIKASI AUTHORITY</div><div class="val">${esc(rec.sertifikasi || rec.klasifikasi || '-')}</div></div>`);

  let metaRows = '';
  if (isPermit) {
    metaRows = `
      <tr><td>Noid / ID</td><td>${esc(rec.noid || '-')}</td></tr>
      <tr><td>NIK (KTP)</td><td>${esc(rec.nik || '-')}</td></tr>
      <tr><td>Sertifikat MCU</td><td class="font-monospace">${esc(rec.no_sertifikat_mcu || '-')}</td></tr>
      <tr><td>No. Induksi</td><td class="font-monospace">${esc(rec.no_induksi || '-')}</td></tr>
      <tr><td>Tgl Lahir</td><td>${esc(rec.tanggal_lahir || '-')}</td></tr>`;
  } else if (isSimper) {
    metaRows = `
      <tr><td>Noid / ID</td><td>${esc(rec.noid || '-')}</td></tr>
      <tr><td>No. Mine Permit</td><td class="font-monospace">${esc(rec.no_mine_permit || '-')}</td></tr>
      <tr><td>Jenis SIM / SIO</td><td>${esc(rec.jenis_sim || '-')}</td></tr>
      <tr><td>No. SIMPOL</td><td>${esc(rec.simpol || '-')}</td></tr>
      <tr><td>Skor Teori / Praktek</td><td>${esc(rec.nilai_p2h || '-')} / ${esc(rec.nilai_praktek || '-')}</td></tr>`;
  } else {
    metaRows = `
      <tr><td>Noid / Kode</td><td>${esc(rec.noid || cardNo)}</td></tr>
      <tr><td>Klasifikasi</td><td>${esc(rec.klasifikasi || '-')}</td></tr>
      <tr><td>Sertifikasi</td><td>${esc(rec.sertifikasi || rec.unit || '-')}</td></tr>`;
  }

  const backEmergency = isPermit
    ? `<div class="pvc-emergency-box"><div class="fw-bold text-danger"><i class="bi bi-telephone-fill me-1"></i>KONTAK DARURAT</div><div class="fw-semibold text-dark">${esc(rec.emergency_contact || rec.phone || 'Hubungi OHSE / Klinik Site')}</div></div>`
    : `<div class="pvc-emergency-box" style="background:#ecfdf5;border-color:#a7f3d0;border-left-color:#059669;"><div class="fw-bold text-success"><i class="bi bi-truck me-1"></i>KETENTUAN SIMPER</div><div class="text-dark">Pemegang kartu hanya berwenang mengoperasikan unit <strong>${esc(rec.unit_authority || '-')}</strong> sesuai jenis <strong>${esc(rec.jenis_sim || '-')}</strong>.</div></div>`;

  document.getElementById('detailModalTitle').textContent = 'Cetak Kartu PVC (Depan & Belakang) — ' + cardNo;
  document.getElementById('detailModalBody').innerHTML = `
    <div id="print-card-area">
      <div class="pvc-sheet">
        <!-- TAMPAK DEPAN -->
        <div class="pvc-card ${themeCls}">
          <div class="pvc-header">
            <div class="pvc-header-top">
              <div class="d-flex align-items-center gap-2">
                ${logoSmall}
                <div style="line-height:1.15;">
                  <div class="fw-bold" style="font-size:12px;">${esc(appName)}</div>
                  <div style="font-size:9.5px;opacity:0.85;">${esc(compName)}</div>
                </div>
              </div>
              <span class="badge bg-success rounded-pill" style="font-size:9.5px;"><i class="bi bi-patch-check-fill me-1"></i>AKTIF</span>
            </div>
            <div class="pvc-type-strip">
              <div class="pvc-type-label">${esc(cardType)}</div>
              <div class="pvc-num-pill">${esc(cardNo)}</div>
            </div>
          </div>

          <div class="pvc-body">
            <div class="pvc-profile-row">
              <div class="pvc-photo-box">
                ${photoHtml}
                <span class="pvc-photo-check" title="Terverifikasi"><i class="bi bi-check-lg"></i></span>
              </div>
              <div style="min-width:0;">
                <div class="pvc-emp-name">${esc(rec.nama || rec.unit || '-')}</div>
                <div class="pvc-emp-role">${esc(rec.jabatan || rec.type_merk || '')}${rec.departemen ? ' &middot; ' + esc(rec.departemen) : ''}</div>
                <div class="pvc-company-pill">${esc(rec.perusahaan || '-')}</div>
              </div>
            </div>

            ${highlightHtml}

            <table class="pvc-meta-table">${metaRows}</table>

            <div class="pvc-bottom-strip">
              <div class="pvc-exp-box">
                <div class="lbl">Berlaku Hingga</div>
                <div class="val">${esc(rec.expired_date || '-')}</div>
                <div style="font-size:9.5px;color:#059669;font-weight:700;"><i class="bi bi-shield-check me-1"></i>Scan QR Verifikasi</div>
              </div>
              <div class="pvc-qr-mini">${qrSvg}</div>
            </div>
          </div>

          <div class="pvc-footer-bar">
            <span>TAMPAK DEPAN</span>
            <span class="fw-semibold text-success">VERIFIED DIGITAL ID</span>
          </div>
        </div>

        <!-- TAMPAK BELAKANG -->
        <div class="pvc-card ${themeCls}">
          <div class="pvc-header" style="padding:11px 16px;">
            <div class="d-flex justify-content-between align-items-center">
              <div class="fw-bold" style="font-size:12px;letter-spacing:0.6px;color:#facc15;">VERIFIKASI QR &amp; ATURAN K3</div>
              <div class="pvc-num-pill">${esc(cardNo)}</div>
            </div>
          </div>

          <div class="pvc-body">
            <div class="text-center mb-3">
              <div class="pvc-qr-large">${qrSvg}</div>
              <div class="fw-bold text-primary" style="font-size:11.5px;">SCAN QR CODE UNTUK VERIFIKASI LIVE</div>
              <div class="text-muted" style="font-size:9.8px;">Arahkan kamera HP di pos keamanan / lapangan untuk mengecek status aktif &amp; masa berlaku secara real-time.</div>
            </div>

            ${backEmergency}

            <div class="fw-bold text-dark mb-1" style="font-size:10.5px;">KETENTUAN PEMEGANG KARTU:</div>
            <ol class="pvc-back-rules">
              <li>Kartu ini wajib dibawa dan ditunjukkan saat memasuki &amp; bekerja di area operasional.</li>
              <li>Kartu bersifat pribadi dan dilarang dipindahtangankan kepada orang lain.</li>
              <li>Wajib mematuhi seluruh prosedur K3, LOTO, rambu keselamatan, dan APD wajib.</li>
              <li>Segera laporkan ke Divisi OHSE apabila kartu hilang, rusak, atau masa berlaku habis.</li>
            </ol>

            <div class="mt-auto pt-2 border-top d-flex justify-content-between align-items-end" style="font-size:10px;">
              <div>
                <div class="text-muted">Disetujui Secara Digital:</div>
                <div class="fw-bold text-dark">${esc(rec.approved_by || 'OHSE Approver')}</div>
                <div class="text-muted">${esc(rec.approved_at || rec.tanggal || '-')}</div>
              </div>
              <div class="text-end">
                <span class="badge bg-success-subtle text-success border border-success-subtle">APPROVED</span>
              </div>
            </div>
          </div>

          <div class="pvc-footer-bar">
            <span>TAMPAK BELAKANG</span>
            <span>${esc(appName)}</span>
          </div>
        </div>
      </div>
    </div>`;

  document.getElementById('detailModalFooter').innerHTML = `
    <div class="d-flex flex-wrap gap-2">
      <button class="btn btn-primary btn-sm rounded-pill px-4" onclick="window.print()"><i class="bi bi-printer me-1"></i>Print / Simpan PDF (Depan &amp; Belakang)</button>
      <a href="${esc(verifyUrl)}" target="_blank" class="btn btn-outline-success btn-sm rounded-pill px-3"><i class="bi bi-qr-code-scan me-1"></i>Uji Halaman Scan QR</a>
    </div>
    <button class="btn btn-light border btn-sm rounded-pill px-3" data-bs-dismiss="modal">Tutup</button>`;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('detailModal')).show();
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
  document.getElementById('page-title').textContent = 'Administrasi Sistem & Optimasi Database';
  document.getElementById('page-breadcrumb').textContent = 'Menu Khusus Admin / Administrasi Sistem';
  showLoader('Memeriksa kesehatan database...');
  try {
    const info = await gasCall('apiGetSystemInfo', APP.token);
    hideLoader();
    const sheetBadges = Object.keys(info.sheetCounts).map(k => `<div class="col-6 col-md-4 col-lg-3"><div class="p-2 border rounded-3 d-flex justify-content-between align-items-center bg-light"><span class="small fw-semibold">${esc(k)}</span><span class="badge bg-primary rounded-pill">${info.sheetCounts[k]}</span></div></div>`).join('');
    const totalRows = info.totalRows || 0;
    const totalCells = info.totalCells || 0;
    const pct = info.capacityPct || 0;
    const health = info.healthStatus || 'Optimal';
    const healthCls = health === 'Optimal' ? 'bg-success' : (health === 'Cukup Sibuk' ? 'bg-warning text-dark' : 'bg-danger');
    const curYear = new Date().getFullYear();

    document.getElementById('view-container').innerHTML = `
      <div class="card"><div class="card-body">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div><h5 class="card-title mb-0">${esc(APP.settings.app_name)} ${APP.settings.company_name ? ('&mdash; ' + esc(APP.settings.company_name)) : ''}</h5>
          <div class="small text-muted">${esc(info.version)} &middot; ${esc(info.runtime)} &middot; ${esc(info.timezone)}</div></div>
          <div class="d-flex flex-wrap gap-2">
            <a href="${esc(info.spreadsheetUrl)}" target="_blank" class="btn btn-success btn-sm rounded-pill px-3"><i class="bi bi-file-earmark-spreadsheet me-1"></i>Buka Sheet Utama</a>
            ${info.archiveSpreadsheetUrl ? `<a href="${esc(info.archiveSpreadsheetUrl)}" target="_blank" class="btn btn-outline-success btn-sm rounded-pill px-3"><i class="bi bi-archive me-1"></i>Buka Sheet Arsip</a>` : ''}
            <button class="btn btn-outline-primary btn-sm rounded-pill px-3" onclick="runAdminDbSetup(false)">Cek Skema Tabel</button>
            <button class="btn btn-outline-danger btn-sm rounded-pill px-3" onclick="runAdminDbSetup(true)">Reset Data Demo</button>
          </div>
        </div><hr>

        <div class="row g-3 mb-3">
          <div class="col-md-4"><div class="p-3 rounded-3 bg-light border h-100">
            <div class="small text-muted">Kesehatan Database Utama</div>
            <div class="d-flex align-items-center gap-2 mt-1">
              <span class="badge ${healthCls} rounded-pill px-3 py-2">${esc(health)}</span>
              <span class="small fw-semibold text-dark">${totalRows.toLocaleString('id-ID')} baris aktif</span>
            </div>
            <div class="progress mt-2" style="height:7px;"><div class="progress-bar ${health === 'Optimal' ? 'bg-success' : 'bg-warning'}" style="width:${Math.max(2, Math.min(100, pct))}%"></div></div>
            <div class="small text-muted mt-1">${totalCells.toLocaleString('id-ID')} / 10.000.000 sel (${pct}%)</div>
          </div></div>

          <div class="col-md-4"><div class="p-3 rounded-3 border border-warning-subtle bg-warning-subtle bg-opacity-25 h-100">
            <div class="small fw-bold text-dark mb-1"><i class="bi bi-journal-code me-1 text-warning"></i>Arsipkan Log Aktivitas (AuditLog)</div>
            <div class="small text-muted mb-2">Saat ini: <strong>${info.auditLogCount || 0}</strong> baris. Pindahkan log lama ke Spreadsheet Arsip terpisah agar aplikasi tetap cepat.</div>
            <div class="input-group input-group-sm">
              <select id="arch-keep-logs" class="form-select">
                <option value="100">Simpan 100 terbaru</option>
                <option value="200" selected>Simpan 200 terbaru</option>
                <option value="500">Simpan 500 terbaru</option>
              </select>
              <button type="button" class="btn btn-warning fw-semibold" onclick="runArchiveAuditLogs(document.getElementById('arch-keep-logs').value)">Arsipkan</button>
            </div>
          </div></div>

          <div class="col-md-4"><div class="p-3 rounded-3 border border-info-subtle bg-info-subtle bg-opacity-25 h-100">
            <div class="small fw-bold text-dark mb-1"><i class="bi bi-box-seam me-1 text-primary"></i>Arsip Transaksi Selesai (Tahunan)</div>
            <div class="small text-muted mb-2">Pindahkan data <em>Closed/Ditutup/Selesai/Reject</em> (Hazard, Inspeksi, BBS, PTW, Aktivitas) ke Sheet Arsip. Data izin aktif tidak tersentuh.</div>
            <div class="input-group input-group-sm">
              <select id="arch-before-year" class="form-select">
                <option value="${curYear}" selected>Sebelum Tahun ${curYear}</option>
                <option value="${curYear - 1}">Sebelum Tahun ${curYear - 1}</option>
              </select>
              <button type="button" class="btn btn-primary fw-semibold" onclick="runArchiveClosedRecords(document.getElementById('arch-before-year').value)">Arsipkan</button>
            </div>
          </div></div>
        </div>

        <div class="small fw-bold text-primary mb-2">Status 25 Tabel Google Sheets</div>
        <div class="row g-2">${sheetBadges}</div>
      </div></div>`;
  } catch (err) { hideLoader(); document.getElementById('view-container').innerHTML = `<div class="alert alert-danger">${esc(err.message)}</div>`; }
}

async function runArchiveAuditLogs(keepLatest) {
  const keep = Number(keepLatest || 200);
  const c = await Swal.fire({
    icon: 'question',
    title: 'Arsipkan Log Aktivitas Lama?',
    html: `Log di luar <strong>${keep} baris terbaru</strong> akan disalin otomatis ke Spreadsheet Arsip (<code>OHSE_Portal_Archive_Database</code>) di Google Drive lalu dibersihkan dari Sheet utama.`,
    showCancelButton: true,
    confirmButtonText: 'Ya, Arsipkan Sekarang',
    cancelButtonText: 'Batal'
  });
  if (!c.isConfirmed) return;
  showLoader('Mengarsipkan AuditLog ke Spreadsheet Arsip...');
  try {
    const res = await gasCall('apiArchiveAuditLogs', APP.token, { keepLatest: keep });
    hideLoader();
    const linkHtml = res.archiveUrl ? `<br><br><a href="${esc(res.archiveUrl)}" target="_blank" class="btn btn-sm btn-success rounded-pill px-3">Buka Spreadsheet Arsip</a>` : '';
    Swal.fire({ icon: 'success', title: res.archivedCount > 0 ? 'Arsip Berhasil!' : 'Sudah Optimal', html: esc(res.message) + linkHtml });
    if (APP.currentRoute === 'log_aktivitas') renderActivityLogPage();
    else renderAdminSistem();
  } catch (err) { hideLoader(); Swal.fire({ icon: 'error', title: 'Gagal Mengarsipkan', text: err.message }); }
}

async function runArchiveClosedRecords(beforeYear) {
  const yr = Number(beforeYear || new Date().getFullYear());
  const c = await Swal.fire({
    icon: 'question',
    title: 'Arsipkan Transaksi Selesai (< ' + yr + ')?',
    html: `Data berstatus <strong>Closed / Ditutup / Selesai / Reject</strong> sebelum tahun <strong>${yr}</strong> pada Hazard, Inspeksi, BBS, PTW, dan Aktivitas akan dipindahkan ke Spreadsheet Arsip.<br><br><span class="text-success small">Data MCU FIT, Mine Permit, SIMPER, dan dokumen aktif tidak akan disentuh.</span>`,
    showCancelButton: true,
    confirmButtonText: 'Ya, Pindahkan ke Arsip',
    cancelButtonText: 'Batal'
  });
  if (!c.isConfirmed) return;
  showLoader('Mengarsipkan transaksi lama ke Spreadsheet Arsip...');
  try {
    const res = await gasCall('apiArchiveClosedRecords', APP.token, { beforeYear: yr });
    hideLoader();
    const linkHtml = res.archiveUrl ? `<br><br><a href="${esc(res.archiveUrl)}" target="_blank" class="btn btn-sm btn-success rounded-pill px-3">Buka Spreadsheet Arsip</a>` : '';
    Swal.fire({ icon: 'success', title: res.archivedCount > 0 ? 'Arsip Transaksi Berhasil!' : 'Database Sudah Bersih', html: esc(res.message) + linkHtml });
    renderAdminSistem();
  } catch (err) { hideLoader(); Swal.fire({ icon: 'error', title: 'Gagal Mengarsipkan', text: err.message }); }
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
 * 12. PUBLIC QR VERIFICATION VIEW (TANPA LOGIN) & BOOTSTRAP ON PAGE LOAD
 * ============================================================================ */
async function renderPublicVerifyScreen(type, code) {
  stopConstellationCanvas();
  document.getElementById('landing-screen').classList.add('d-none-strict');
  document.getElementById('login-screen').classList.add('d-none-strict');
  document.getElementById('app-shell').classList.add('d-none-strict');
  document.getElementById('verify-screen').classList.remove('d-none-strict');

  const box = document.getElementById('verify-result-card');
  const inp = document.getElementById('manual-verify-code');
  if (inp) inp.value = code || '';

  box.innerHTML = `<div class="text-center py-5 px-3"><div class="spinner-border text-success mb-3"></div><div class="fw-semibold text-dark">Memeriksa keaslian kartu <code>${esc(code)}</code>...</div></div>`;

  try {
    const res = await gasCall('apiVerifyCard', { type: type || '', code: code || '' });
    if (res && res.settings) applyAppBranding(res.settings);

    if (!res || !res.found) {
      box.innerHTML = `
        <div class="verify-banner is-invalid">
          <div class="verify-banner-ic"><i class="bi bi-x-lg"></i></div>
          <h4 class="fw-bold text-white mb-1">${esc((res && res.statusLabel) || 'KARTU TIDAK DITEMUKAN')}</h4>
          <div class="small opacity-90">${esc((res && res.message) || 'Nomor kartu tidak terdaftar di sistem resmi.')}</div>
        </div>
        <div class="p-4 text-center small text-muted">
          Pastikan QR Code berasal dari kartu resmi yang dicetak melalui <strong>${esc(APP.settings.app_name || 'OHSE Portal')}</strong>.
        </div>`;
      return;
    }

    const c = res.card;
    const bannerCls = res.valid ? 'is-valid' : (res.statusCode === 'EXPIRED' ? 'is-expired' : 'is-invalid');
    const bannerIc = res.valid ? 'bi-patch-check-fill' : (res.statusCode === 'EXPIRED' ? 'bi-exclamation-triangle-fill' : 'bi-shield-x');
    const initials = esc((c.nama || 'ID').substring(0, 2).toUpperCase());
    const photoHtml = (c.foto_url && String(c.foto_url).startsWith('http'))
      ? `<img src="${esc(c.foto_url)}" class="pvc-photo-img mx-auto mb-2" style="width:92px;height:112px;" alt="Pas Foto" onerror="this.outerHTML='<div class=\\'avatar-circle mx-auto mb-2\\' style=\\'width:82px;height:82px;font-size:26px;\\'>${initials}</div>'">`
      : `<div class="avatar-circle mx-auto mb-2" style="width:82px;height:82px;font-size:26px;">${initials}</div>`;

    const extraBadges = [];
    if (c.type_card) extraBadges.push(`<span class="badge bg-primary-subtle text-primary border border-primary-subtle px-2 py-1">Akses: ${esc(c.type_card)}</span>`);
    if (c.unit_authority) extraBadges.push(`<span class="badge bg-warning-subtle text-dark border border-warning px-2 py-1 fw-bold">Unit: ${esc(c.unit_authority)}</span>`);
    if (c.jenis_sim) extraBadges.push(`<span class="badge bg-info-subtle text-dark border px-2 py-1">${esc(c.jenis_sim)}</span>`);
    if (c.gol_darah && c.gol_darah !== '-') extraBadges.push(`<span class="badge bg-danger-subtle text-danger border border-danger-subtle px-2 py-1">Gol. Darah ${esc(c.gol_darah)}</span>`);

    box.innerHTML = `
      <div class="verify-banner ${bannerCls}">
        <div class="verify-banner-ic"><i class="bi ${bannerIc}"></i></div>
        <div class="small text-uppercase fw-bold opacity-90" style="letter-spacing:1px;">${esc(res.cardType)}</div>
        <h3 class="fw-bold text-white mb-1">${esc(res.statusLabel)}</h3>
        <div class="badge bg-white text-dark rounded-pill px-3 py-1 font-monospace mt-1">${esc(c.no_registrasi)}</div>
      </div>

      <div class="p-4">
        <div class="text-center mb-3">
          ${photoHtml}
          <h5 class="fw-bold text-dark mb-0">${esc(c.nama)}</h5>
          <div class="small text-muted">${esc(c.jabatan)}${c.departemen && c.departemen !== '-' ? ' &middot; ' + esc(c.departemen) : ''}</div>
          <div class="fw-semibold text-primary small mt-1">${esc(c.perusahaan)}</div>
          ${extraBadges.length ? `<div class="d-flex flex-wrap justify-content-center gap-1 mt-2">${extraBadges.join('')}</div>` : ''}
        </div>

        <table class="table table-sm table-bordered small mb-3">
          <tr><th class="bg-light text-muted" style="width:42%;">Noid / ID</th><td class="fw-semibold">${esc(c.noid)}</td></tr>
          <tr><th class="bg-light text-muted">Status Sistem</th><td>${statusBadge(c.status)}</td></tr>
          <tr><th class="bg-light text-muted">Berlaku Hingga</th><td class="fw-bold ${res.statusCode === 'EXPIRED' ? 'text-danger' : 'text-success'}">${esc(c.expired_date)} <span class="ms-1">${zoneBadge(c.expired_zone, c.expired_label)}</span></td></tr>
          ${c.no_sertifikat_mcu ? `<tr><th class="bg-light text-muted">Sertifikat MCU</th><td class="font-monospace fw-semibold text-success">${esc(c.no_sertifikat_mcu)}</td></tr>` : ''}
          ${c.no_induksi ? `<tr><th class="bg-light text-muted">No. Induksi</th><td class="font-monospace fw-semibold">${esc(c.no_induksi)}</td></tr>` : ''}
          ${c.no_mine_permit ? `<tr><th class="bg-light text-muted">No. Mine Permit</th><td class="font-monospace fw-semibold">${esc(c.no_mine_permit)}</td></tr>` : ''}
          <tr><th class="bg-light text-muted">Disetujui Oleh</th><td>${esc(c.approved_by)} ${c.approved_at && c.approved_at !== '-' ? '<span class="text-muted">(' + esc(c.approved_at) + ')</span>' : ''}</td></tr>
        </table>

        <div class="text-center text-muted" style="font-size:11px;">
          <i class="bi bi-clock-history me-1"></i>Diverifikasi real-time pada ${esc(res.verifiedAt || '-')}
        </div>
      </div>`;
  } catch (err) {
    box.innerHTML = `<div class="p-4 text-center"><div class="text-danger fw-bold mb-2">Gagal Menghubungi Server Verifikasi</div><div class="small text-muted">${esc(err.message)}</div></div>`;
  }
}

function handleManualVerifySubmit(e) {
  e.preventDefault();
  const code = (document.getElementById('manual-verify-code')?.value || '').trim();
  if (!code) return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('verify', 'auto');
    url.searchParams.set('code', code);
    window.history.replaceState({}, '', url.toString());
  } catch (err) {}
  renderPublicVerifyScreen('auto', code);
}

function exitVerifyScreen() {
  document.getElementById('verify-screen').classList.add('d-none-strict');
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('verify');
    url.searchParams.delete('code');
    window.history.replaceState({}, '', url.pathname);
  } catch (e) {}
  showLandingScreen();
}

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
  const qs = new URLSearchParams(window.location.search);
  const verifyType = qs.get('verify');
  const verifyCode = qs.get('code');
  if (verifyType && verifyCode) {
    renderPublicVerifyScreen(verifyType, verifyCode);
    return;
  }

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
