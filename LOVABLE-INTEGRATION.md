# Connect your Lovable UI (Ultimate WA) to this backend

Your app: **https://schedule-send-buddy.lovable.app**

When you open that app in your browser, the code runs on **your computer**. So if the backend is also running on your computer (`npm start` → http://localhost:3001), the app can call it. You just need to point the Lovable app to `http://localhost:3001`.

---

## Step-by-step

### 1. Add the API base URL in Lovable

1. Open your project in **Lovable**: [Edit Ultimate WA](https://lovable.dev/projects/3e1a220a-835a-4fda-a865-f1371728cf91).
2. Add an **environment variable** so the app knows where the backend is:
   - In Lovable, look for **Settings**, **Environment**, **Secrets**, or **Variables** (the exact name depends on the UI).
   - Add a variable that will be available in the frontend. For **Vite** projects (common in Lovable), use:
     - **Name:** `VITE_API_URL`
     - **Value:** `http://localhost:3001`
   - If Lovable doesn’t expose env vars in the UI, you’ll set this when you **export** the project (see step 4).

In code, the URL will be:

- **With Vite:** `import.meta.env.VITE_API_URL`
- **Fallback if not set:** `'http://localhost:3001'`

So in your app, define once:

```js
const API_BASE = import.meta.env?.VITE_API_URL || 'http://localhost:3001';
```

Use `API_BASE` for every call below.

---

### 2. Check connection and show the QR (when not connected)

When the app loads (or on a “Connect WhatsApp” screen), call the backend to see if WhatsApp is linked and get the QR if not.

**Endpoint:** `GET {API_BASE}/api/status`  
**Response:** `{ connected: boolean, qr: string | null }`

- If `connected === true` → show your main chat UI.
- If `connected === false` and `qr` is a string → show that QR so the user can scan it in WhatsApp (Linked devices). You can use the string as the image source: `<img src={qr} alt="Scan QR" />`.
- Poll every few seconds (e.g. 3–5) until `connected` is true.

**Example (React):**

```js
const [status, setStatus] = useState({ connected: false, qr: null });

useEffect(() => {
  const apiBase = import.meta.env?.VITE_API_URL || 'http://localhost:3001';
  const check = () =>
    fetch(`${apiBase}/api/status`)
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setStatus({ connected: false, qr: null }));

  check();
  const id = setInterval(check, 4000);
  return () => clearInterval(id);
}, []);

// In your JSX:
// If !status.connected && status.qr → show <img src={status.qr} alt="Scan with WhatsApp" />
// If status.connected → show your chat list / main UI
```

---

### 3. List chats (conversations)

**Endpoint:** `GET {API_BASE}/api/chats`  
**Response:** `{ chats: Array<{ id, name, isGroup, unreadCount }> }`

Use this to build the left sidebar (or list) of conversations. Use `id` when opening a chat or loading messages.

---

### 4. Load messages for one chat

**Endpoint:** `GET {API_BASE}/api/chats/:chatId/messages?limit=50`  
**Response:** `{ messages: Array<{ id, body, from, fromMe, timestamp, hasMedia, type }> }`

- `chatId` = `chats[].id` from step 3 (e.g. `5491112345678@c.us`).
- Use `fromMe` to align messages (right/left or different style).

---

### 5. Send a message

**Endpoint:** `POST {API_BASE}/api/send`  
**Body (JSON):** `{ "to": "<chatId or phone>", "body": "Your text" }`

- `to` can be the chat `id` from the list, or a phone number in international format without `+` (e.g. `5491112345678`).

**Example:**

```js
const sendMessage = async (to, body) => {
  const apiBase = import.meta.env?.VITE_API_URL || 'http://localhost:3001';
  const res = await fetch(`${apiBase}/api/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to, body }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
};
```

---

### 6. Optional: current user

**Endpoint:** `GET {API_BASE}/api/me`  
**Response:** `{ wid, pushname }` (your WhatsApp user id and display name).

Use this for a “Logged in as …” or profile section.

---

## Quick reference: all endpoints

| What              | Method | URL                                              |
|-------------------|--------|--------------------------------------------------|
| Status + QR       | GET    | `{API_BASE}/api/status`                          |
| Chats             | GET    | `{API_BASE}/api/chats`                           |
| Messages          | GET    | `{API_BASE}/api/chats/:id/messages?limit=50`     |
| Send message      | POST   | `{API_BASE}/api/send`  body: `{ to, body }`      |
| Current user      | GET    | `{API_BASE}/api/me`                              |

---

## If you export the project from Lovable

1. Export / download the project (e.g. to GitHub or ZIP).
2. In the repo, create a `.env` or `.env.local` file (if it’s Vite):
   ```bash
   VITE_API_URL=http://localhost:3001
   ```
3. Run the frontend locally (`npm install && npm run dev`) and keep the backend running (`npm start` in this repo). The app will use `http://localhost:3001` for all API calls.

---

## Summary

1. **Backend:** Run `npm start` in this repo; leave it running.
2. **Lovable:** Set `VITE_API_URL` to `http://localhost:3001` (or use the fallback in code).
3. **In the app:** Use the endpoints above for status/QR, chats, messages, and send. Show the QR when `status.connected === false` and `status.qr` is set.

If you tell me how your Lovable app is structured (e.g. where you show the chat list and the message input), I can suggest exactly where to add these calls and any small code snippets tailored to your components.
