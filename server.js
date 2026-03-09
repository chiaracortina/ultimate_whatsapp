/**
 * WhatsApp Web.js backend – connect your Lovable UI to real WhatsApp
 * Run: npm install && npm start
 * Scan QR at http://localhost:3001 once, then use your UI.
 */

import express from 'express';
import cors from 'cors';
import qrcode from 'qrcode';
import fs from 'fs';
import path from 'path';
import Whatsapp from 'whatsapp-web.js';
const { Client, LocalAuth } = Whatsapp;

const app = express();
const PORT = process.env.PORT || 3001;

// Use system Chrome if Puppeteer's bundled one isn't installed (common on Mac)
const chromePaths = {
  darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  win32: process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe')
    : null,
  linux: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium'],
};
function getSystemChrome() {
  const p = chromePaths[process.platform];
  if (Array.isArray(p)) {
    return p.find((pa) => fs.existsSync(pa)) || null;
  }
  return p && fs.existsSync(p) ? p : null;
}
const systemChrome = getSystemChrome();
const puppeteerOpts = {
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--no-first-run',
    '--no-zygote',
  ],
};
if (systemChrome) {
  puppeteerOpts.executablePath = systemChrome;
}

// In-memory state for QR and connection (your UI can poll /api/status)
let currentQR = null;
let isReady = false;
let client = null;

app.use(cors());
app.use(express.json());

// Simple page to show the QR code – open http://localhost:3001 (QR is in the page so no extra request needed)
app.get('/', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const hasQR = currentQR && !isReady;
  const connected = isReady;
  const qrImg = hasQR ? `<img src="${currentQR}" alt="QR code" />` : '';
  const statusMsg = connected
    ? '<p class="done">You\'re connected. You can close this tab.</p>'
    : hasQR
      ? 'Scan this QR code with your phone:'
      : 'Waiting for QR… Refresh this page in a few seconds (F5 or Cmd+R).';
  res.send(`
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  ${!connected ? '<meta http-equiv="refresh" content="5; url=/">' : ''}
  <title>Scan WhatsApp QR</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 320px; margin: 40px auto; padding: 20px; text-align: center; }
    h1 { font-size: 1.2rem; }
    img { max-width: 100%; border: 1px solid #ddd; border-radius: 8px; margin: 16px 0; }
    .done { color: #0a0; font-weight: bold; }
    .hint { color: #666; font-size: 0.9rem; margin-top: 8px; }
  </style>
</head>
<body>
  <h1>Link WhatsApp to this backend</h1>
  <p class="hint">On your phone: WhatsApp → Settings → Linked devices → Link a device</p>
  <p id="status">${statusMsg}</p>
  <div id="qr">${qrImg}</div>
  ${!connected && !hasQR ? '<p class="hint">Page will auto-refresh every 5 seconds.</p>' : ''}
</body>
</html>
  `);
});

// Direct QR page – same as above but only shows QR (no auto-refresh). Use if main page stays "Checking"
app.get('/qr', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (currentQR && !isReady) {
    res.send(`
<!DOCTYPE html>
<html><body style="font-family:system-ui;text-align:center;padding:40px;">
  <h1>Scan with WhatsApp</h1>
  <p>WhatsApp → Settings → Linked devices → Link a device</p>
  <img src="${currentQR}" alt="QR code" style="max-width:100%;border-radius:8px;" />
  <p><a href="/">Back to main page</a></p>
</body></html>
    `);
  } else if (isReady) {
    res.send('<html><body style="font-family:system-ui;text-align:center;padding:40px;"><p>Already connected. <a href="/">Back</a></p></body></html>');
  } else {
    res.send('<html><body style="font-family:system-ui;text-align:center;padding:40px;"><p>No QR yet. <a href="/qr">Refresh</a> in a few seconds.</p></body></html>');
  }
});

function createClient() {
  const c = new Client({
    authStrategy: new LocalAuth({ dataPath: '.wwebjs_auth' }),
    puppeteer: puppeteerOpts,
  });

  c.on('qr', async (qr) => {
    currentQR = await qrcode.toDataURL(qr);
    isReady = false;
    console.log('QR received – scan with WhatsApp on your phone');
  });

  c.on('ready', () => {
    currentQR = null;
    isReady = true;
    console.log('WhatsApp client is ready');
  });

  c.on('authenticated', () => {
    console.log('Authenticated');
  });

  c.on('auth_failure', (msg) => {
    console.error('Auth failure:', msg);
    currentQR = null;
  });

  c.on('disconnected', (reason) => {
    isReady = false;
    currentQR = null;
    console.log('Disconnected:', reason);
  });

  return c;
}

// ——— API routes for your Lovable UI ———

/** Connection status + QR data URL (show QR in UI when not connected) */
app.get('/api/status', (req, res) => {
  res.json({
    connected: isReady,
    qr: currentQR || null,
  });
});

/** Get QR as image URL (same as in status, for convenience) */
app.get('/api/qr', (req, res) => {
  if (currentQR) {
    res.json({ qr: currentQR });
  } else if (isReady) {
    res.json({ qr: null, message: 'Already connected' });
  } else {
    res.status(404).json({ error: 'No QR available yet, retry in a few seconds' });
  }
});

/** List chats (conversations) */
app.get('/api/chats', async (req, res) => {
  if (!client || !isReady) {
    return res.status(503).json({ error: 'WhatsApp not connected. Scan QR first.' });
  }
  try {
    const chats = await client.getChats();
    const list = chats.map((c) => ({
      id: c.id._serialized,
      name: c.name,
      isGroup: c.isGroup,
      unreadCount: c.unreadCount,
    }));
    res.json({ chats: list });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** Get messages for a chat (id = chatId from /api/chats) */
app.get('/api/chats/:id/messages', async (req, res) => {
  if (!client || !isReady) {
    return res.status(503).json({ error: 'WhatsApp not connected.' });
  }
  try {
    const chat = await client.getChatById(req.params.id);
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 100);
    const messages = await chat.fetchMessages({ limit });
    const list = messages.map((m) => ({
      id: m.id._serialized,
      body: m.body,
      from: m.from,
      fromMe: m.fromMe,
      timestamp: m.timestamp,
      hasMedia: m.hasMedia,
      type: m.type,
    }));
    res.json({ messages: list.reverse() });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** Send a text message */
app.post('/api/send', async (req, res) => {
  if (!client || !isReady) {
    return res.status(503).json({ error: 'WhatsApp not connected. Scan QR first.' });
  }
  const { to, body } = req.body;
  if (!to || body === undefined) {
    return res.status(400).json({ error: 'Missing "to" (phone or chatId) or "body"' });
  }
  try {
    // to can be phone number (e.g. 5491112345678) or chatId from /api/chats
    const chatId = to.includes('@') ? to : `${to.replace(/\D/g, '')}@c.us`;
    await client.sendMessage(chatId, String(body));
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** Optional: get contact info / profile */
app.get('/api/me', async (req, res) => {
  if (!client || !isReady) {
    return res.status(503).json({ error: 'WhatsApp not connected.' });
  }
  try {
    const info = client.info;
    res.json({
      wid: info?.wid?.user,
      pushname: info?.pushname,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ——— Start server and WhatsApp client ———

app.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`);
  console.log('→ Open http://localhost:' + PORT + ' in your browser to see the QR code and scan with WhatsApp.');
  console.log('API: GET /api/status, /api/chats, /api/chats/:id/messages, POST /api/send');
  client = createClient();
  client.initialize();
});
