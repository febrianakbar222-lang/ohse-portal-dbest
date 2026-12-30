/**
 * ============================================================================
 * Vercel Serverless API Proxy -> Google Apps Script Web App Backend
 * Endpoint: POST /api/gas  |  GET /api/gas (Health Check)
 * ============================================================================
 * Keuntungan memakai proxy ini:
 * 1. Bebas masalah CORS & redirect 302 Google Apps Script di browser.
 * 2. Menyembunyikan URL asli Google Apps Script (GAS_WEBAPP_URL) dari browser.
 * 3. Menyisipkan GAS_API_SECRET secara aman di sisi server.
 */

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const gasUrl = (process.env.GAS_WEBAPP_URL || '').trim();
  const apiSecret = (process.env.GAS_API_SECRET || '').trim();

  // Health Check endpoint
  if (req.method === 'GET') {
    return res.status(200).json({
      ok: true,
      proxy: 'Vercel -> Google Apps Script Proxy',
      configured: Boolean(gasUrl && !gasUrl.includes('GANTI_DENGAN_ID')),
      secretEnabled: Boolean(apiSecret)
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method tidak didukung. Gunakan POST.' });
  }

  if (!gasUrl || gasUrl.includes('GANTI_DENGAN_ID')) {
    return res.status(500).json({
      ok: false,
      code: 'MISSING_ENV',
      error: 'Environment Variable GAS_WEBAPP_URL belum diatur di Vercel Project Settings.'
    });
  }

  try {
    const incoming = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const forwardBody = {
      action: incoming.action || '',
      token: incoming.token || '',
      payload: incoming.payload || {},
      apiSecret: apiSecret
    };

    const upstream = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(forwardBody),
      redirect: 'follow'
    });

    const text = await upstream.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (parseErr) {
      const looksHtml = text.trim().startsWith('<');
      return res.status(502).json({
        ok: false,
        code: 'UPSTREAM_NON_JSON',
        error: looksHtml
          ? 'Google Apps Script mengembalikan HTML (bukan JSON). Pastikan Web App di-deploy dengan akses "Anyone" (Siapa saja) dan URL berakhiran /exec.'
          : 'Respons Google Apps Script tidak valid: ' + text.substring(0, 180)
      });
    }

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({
      ok: false,
      code: 'PROXY_ERROR',
      error: 'Gagal menghubungi backend Google Apps Script: ' + (err && err.message ? err.message : String(err))
    });
  }
};

module.exports.config = {
  api: {
    bodyParser: {
      sizeLimit: '12mb'
    }
  }
};
