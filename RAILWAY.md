# Deploy this backend on Railway

Railway will run the app in a container with Chrome installed (see `Dockerfile`). After deploy, open your app URL to see the QR and link WhatsApp.

---

## 1. Push the project to GitHub

Railway deploys from a Git repo. If this project isn’t in one yet:

```bash
cd /Users/chiaracortinapickholz/ultimateWAPT
git init
git add .
git commit -m "WhatsApp backend for Railway"
```

Create a new repo on GitHub, then:

```bash
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git branch -M main
git push -u origin main
```

---

## 2. Create a Railway project and deploy

1. Go to **[railway.app](https://railway.app)** and sign in (e.g. with GitHub).
2. Click **New Project** → **Deploy from GitHub repo**.
3. Choose the repo that contains this backend (e.g. `ultimateWAPT`).
4. Railway will detect the **Dockerfile** and build + deploy.

If Railway doesn’t use the Dockerfile automatically:

- In the service → **Settings** → set **Root Directory** if needed.
- Under **Build**, set **Builder** to **Dockerfile** and **Dockerfile Path** to `Dockerfile`.

---

## 3. Set the public URL and port

- In the service, open **Settings** → **Networking** → **Generate Domain** (or add a custom domain).
- Railway sets **PORT** for you; the app already uses `process.env.PORT`, so nothing else is needed.

---

## 4. (Recommended) Add a volume so WhatsApp stays linked

Without a volume, the WhatsApp session is lost on every redeploy and you’ll have to scan the QR again.

1. In your Railway project, open the service.
2. Go to **Volumes** → **Add Volume**.
3. Set the **mount path** to:
   ```text
   /app/.wwebjs_auth
   ```
4. Redeploy so the container uses this path for session data.

After that, the session should persist across redeploys.

---

## 5. Open the app and scan the QR

1. In Railway, open the **Public URL** (e.g. `https://your-app.up.railway.app`).
2. You should see the same “Link WhatsApp” page as locally.
3. On your phone: **WhatsApp → Settings → Linked devices → Link a device** and scan the QR on the page.
4. Once it says “You’re connected”, your Lovable UI can use this URL as the API base.

---

## 6. Point your Lovable UI at the deployed backend

Use the **Railway public URL** as the API base instead of `http://localhost:3001`:

- If you use an env var in Lovable (e.g. `VITE_API_URL`), set it to:
  ```text
  https://your-app.up.railway.app
  ```
- Or in code:
  ```js
  const API_BASE = import.meta.env?.VITE_API_URL || 'https://your-app.up.railway.app';
  ```

Then your Lovable app (e.g. [schedule-send-buddy.lovable.app](https://schedule-send-buddy.lovable.app)) will talk to the backend on Railway. No need to run the backend on your own machine.

---

## Optional: environment variables

You don’t need any env vars for a basic deploy. If you want to change the port or add CORS later, you can set:

- **PORT** – Railway sets this automatically; only override if you have a reason.
- **NODE_ENV** – e.g. `production` (optional).

---

## Troubleshooting

| Issue | What to try |
|-------|-------------|
| Build fails | Ensure the repo has `Dockerfile`, `server.js`, and `package.json`. Check **Build logs** in Railway. |
| “Could not find Chrome” | The Dockerfile installs Chrome; if you changed it, make sure the install step and path (e.g. `/usr/bin/google-chrome-stable`) are correct. |
| QR never appears | Check **Deploy logs**. Wait 1–2 minutes after deploy for the WhatsApp client to start and emit a QR. Refresh the page. |
| Session lost on redeploy | Add a volume with mount path `/app/.wwebjs_auth` (step 4). |
| CORS errors from Lovable | The server already uses `cors()`. If your frontend is on another domain, it should work; if not, we can restrict or widen CORS in `server.js`. |
