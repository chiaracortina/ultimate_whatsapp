# UltimateWAPT – Connect your Lovable WhatsApp UI to real WhatsApp

This repo contains a **Node.js backend** that uses [whatsapp-web.js](https://wwebjs.dev/) to connect to your real WhatsApp account. Your **Lovable-built UI** talks to this backend via REST APIs.

## Architecture

```
┌─────────────────────┐         HTTP/REST          ┌──────────────────────────┐
│  Lovable WhatsApp   │  ◄──────────────────────►  │  This backend (Node.js)  │
│  UI (React/Next)    │   /api/status, /api/send   │  + whatsapp-web.js        │
└─────────────────────┘                            └────────────┬─────────────┘
                                                                 │
                                                                 ▼
                                                        WhatsApp Web (browser)
                                                                 │
                                                                 ▼
                                                        Your phone (QR once)
```

## 1. Run the backend (this repo)

**Chrome required:** The backend uses Puppeteer to drive WhatsApp Web. You need Chrome (or Chromium) on your machine.

- **Mac:** If you have **Google Chrome** installed (`/Applications/Google Chrome.app`), the server will use it automatically.
- **If you see “Could not find Chrome”:** Install Chromium for Puppeteer:
  ```bash
  npx puppeteer browsers install chrome
  ```
  Then remove the `executablePath` line from `server.js` (the block that sets `puppeteerOpts.executablePath`) so it uses the installed browser.

```bash
cd ultimateWAPT
npm install
npm start
```

- Backend runs at **http://localhost:3001**
- First time: open **http://localhost:3001/api/status** in the browser; you’ll see a `qr` field (data URL). Scan that QR with WhatsApp on your phone (Linked devices).
- After that, the session is saved (LocalAuth) and you usually won’t need to scan again.

## 2. Link your Lovable UI to this backend

In your **Lovable project** you need to call this backend instead of mock data.

### Option A: Lovable app runs locally (e.g. exported or `npm run dev`)

1. Set the **API base URL** to `http://localhost:3001` (or the URL where this backend runs).
2. In your UI code, replace any mock/fake WhatsApp calls with:

| What you need           | Method | URL |
|-------------------------|--------|-----|
| Connection status + QR  | GET    | `http://localhost:3001/api/status` |
| List of chats           | GET    | `http://localhost:3001/api/chats` |
| Messages in a chat      | GET    | `http://localhost:3001/api/chats/:chatId/messages` |
| Send text message       | POST   | `http://localhost:3001/api/send` body: `{ "to": "5491112345678", "body": "Hello" }` |
| Current user            | GET    | `http://localhost:3001/api/me` |

3. **Show QR when not connected**  
   - Poll `GET /api/status` (e.g. every 2 seconds).  
   - If `connected === false` and `qr` is a string, show it as an image: `<img src={qr} alt="Scan QR" />`.  
   - When `connected === true`, hide the QR and show your chat UI.

4. **Phone number for sending**  
   - `to` can be a chat id from `/api/chats` (e.g. `5491112345678@c.us`) or a number like `5491112345678` (country code + number, no + or spaces).

### Option B: Lovable app is hosted (e.g. on Lovable’s URL)

- Your backend must be **publicly reachable** (e.g. deploy to Railway, Render, Fly.io, or your own server).
- In Lovable, set the API base URL to that public URL (e.g. `https://your-app.fly.dev`).
- **CORS** is already enabled on this backend so the browser can call it from your Lovable frontend.

## API reference

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/status` | GET | `{ connected: boolean, qr: string \| null }` – use `qr` as `<img src={qr} />` when not connected |
| `/api/qr` | GET | Same QR data URL if available |
| `/api/chats` | GET | List of chats (id, name, isGroup, unreadCount) |
| `/api/chats/:id/messages` | GET | Messages for one chat. Query: `?limit=50` |
| `/api/send` | POST | Body: `{ "to": "phoneOrChatId", "body": "text" }` |
| `/api/me` | GET | Current WhatsApp user info |

## Notes

- **WhatsApp policy**: Unofficial automation can be against WhatsApp’s terms; use at your own risk.
- **Session**: Stored in `.wwebjs_auth/`. Don’t commit it; it’s in `.gitignore`.
- **Real-time**: This backend does not push new messages to the UI yet. You can add WebSockets or polling in the UI (e.g. poll `/api/chats/:id/messages` periodically) for a simple “live” feel.

Once the backend is running and your Lovable UI points to it, you can use your real WhatsApp from the custom UI.
