/**
 * Konfigurasi Endpoint API Frontend Vercel
 * - Default ('/api/gas'): Memanggil Vercel Serverless Proxy (disarankan — bebas CORS & aman).
 * - DIRECT_GAS_URL (opsional): Hanya diisi jika ingin mengetes langsung tanpa Vercel Proxy.
 */
window.APP_CONFIG = {
  API_ENDPOINT: '/api/gas',
  DIRECT_GAS_URL: ''
};
