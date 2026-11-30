# Deploying MedGrid for the live demo

MedGrid is one Node.js process: Express serves the built React app and the API on the same port, and keeps its
data in one SQLite file. On first start it creates the 18 tables and loads the sample data by itself.

Recommended setup for the viva: **Render** gives the public link, and a **Cloudflare Tunnel** from the demo laptop
is the backup. Neither needs any code changes.

## Environment variables

| Variable | Default | Set it in production? |
|---|---|---|
| `PORT` | `3001` | Platforms set it for you |
| `JWT_SECRET` | development value | **Yes**: any long random string |
| `STAFF_PASSWORD` | `medgrid2024` | **Yes**: the coordinator console password you will use in the demo |
| `MEDGRID_DB` | `server/data/medgrid.sqlite` (`/app/data/medgrid.sqlite` in Docker) | Only to move the database file |

---

## Platform 1 — Render (free, always-available link)

**What you get:** a permanent public URL such as `https://medgrid-xxxx.onrender.com`. **Cost:** free.

### Step 1. Put the code on GitHub

```bash
cd medgrid-care
git checkout -b website
git add -A
git commit -m "Report-aligned MedGrid website, deployable"
git push -u origin website
```

On GitHub, open a pull request from `website` into `main` and merge it, or keep `website` and choose that branch
in step 4.

### Step 2. Create a Render account

1. Go to <https://render.com> and click **Get Started**.
2. Choose **Sign up with GitHub** and allow Render to see the repository
   (`semicolon-missing/remix-of-medgrid-care-compass`). If it is under an organisation, grant access to that
   organisation as well.

### Step 3. Create the service from the blueprint

1. In the Render dashboard click **New → Blueprint**.
2. Select the repository. Render finds `render.yaml` and shows one web service called **medgrid** on the
   **Free** plan.
3. Fill in the environment variable it asks for:
   - `STAFF_PASSWORD`: the coordinator password for the demo (for example `medgrid-viva-2026`).
   - `JWT_SECRET` is generated automatically; leave it alone.
4. Choose the branch (`main`, or `website` if you did not merge) and click **Apply** / **Deploy Blueprint**.

### Step 4. Wait for the build

The Docker build takes about 3–5 minutes. It installs dependencies, **validates the data, runs all 31 tests**
(T1–T12 included) and builds the website. If any test fails, the deploy stops and the old version stays live.
Follow progress under the service's **Logs** tab; it ends with `MedGrid is running`.

### Step 5. Check it

1. Open `https://<your-service>.onrender.com/api/health`. You should see `"status":"ok"` and `"entities":18`.
2. Open the home page, then **Sign in → Coordinator** with your `STAFF_PASSWORD`.

### Step 6. Updating later

Every `git push` to the chosen branch redeploys automatically. To redeploy by hand: service page →
**Manual Deploy → Deploy latest commit**.

### Free-plan notes

- The service **sleeps after about 15 minutes idle**; the next visit takes up to a minute to wake it.
  **Open the link 5 minutes before the viva and click through once.**
- The disk is **not persistent**: each restart or deploy resets the database to the sample data. For a demo
  this is useful, because you always start clean.
- Free limits (hours per month, sleep time) are set by Render and can change; check their pricing page if
  something behaves differently.

---

## Platform 2 — Cloudflare Tunnel (free, runs from your laptop)

**What you get:** a public `https://` link to the copy of MedGrid running on your laptop. It never sleeps and
responds instantly, but **it works only while the laptop is on, connected and running the app.** **Cost:** free.

Why a tunnel and not Cloudflare Pages/Workers: Workers cannot run the Express server or `node:sqlite`, so the
API would have to be rewritten for Workers + D1. A tunnel uses the app exactly as it is.

### Step 1. Install cloudflared

| OS | Command |
|---|---|
| Arch / Omarchy | `sudo pacman -S cloudflared` |
| Ubuntu / Debian | Download the `.deb` from <https://github.com/cloudflare/cloudflared/releases/latest>, then `sudo dpkg -i cloudflared-linux-amd64.deb` |
| macOS | `brew install cloudflared` |
| Windows | `winget install --id Cloudflare.cloudflared` |

Check it with `cloudflared --version`.

### Step 2. Start MedGrid in production mode

```bash
cd medgrid-care
npm install            # first time only
npm run build
STAFF_PASSWORD=medgrid-viva-2026 JWT_SECRET=$(openssl rand -hex 32) npm start
```

(On Windows PowerShell: `$env:STAFF_PASSWORD="medgrid-viva-2026"; npm start`.)
Leave this terminal open and check <http://localhost:3001> in a browser.

### Step 3. Open the tunnel (quick tunnel, no account needed)

In a **second** terminal:

```bash
cloudflared tunnel --url http://localhost:3001
```

After a few seconds it prints a box containing a link like:

```
https://random-words-here.trycloudflare.com
```

That link is public. Open it on your phone over mobile data to confirm, then share it or put it on a slide.

### Step 4. Stop

Press `Ctrl+C` in both terminals. The link stops working immediately.

### Notes on the quick tunnel

- **The link changes every time** you run step 3, so start the tunnel on the day, then share the link.
- Quick tunnels are meant for testing and have no uptime guarantee; that is acceptable for a backup.
- Keep the laptop **plugged in and set not to sleep** during the demo.

### Optional: a fixed link with your own domain

You need a free Cloudflare account and **a domain whose DNS is on Cloudflare**.

```bash
cloudflared tunnel login                       # opens the browser; pick your domain
cloudflared tunnel create medgrid
cloudflared tunnel route dns medgrid medgrid.yourdomain.com
cloudflared tunnel run --url http://localhost:3001 medgrid
```

The app is then always at `https://medgrid.yourdomain.com` whenever the laptop runs steps 2 and the last command.

---

## Other options

- **Railway or Fly.io:** both detect the `Dockerfile`. Set `JWT_SECRET` and `STAFF_PASSWORD`; attach a volume at
  `/app/data` to keep data between restarts. These are not reliably free for new accounts.
- **Any VPS or lab machine:**
  `npm ci && npm run build && JWT_SECRET=$(openssl rand -hex 32) STAFF_PASSWORD=choose-one PORT=80 npm start`,
  or with Docker:
  `docker run -d -p 80:3001 -e JWT_SECRET=… -e STAFF_PASSWORD=… -v medgrid-data:/app/data --restart unless-stopped medgrid`.

## Offline fallback

If the venue network fails completely, run `npm run build && npm start` and open <http://localhost:3001>.
Nothing in the app needs the internet: fonts are bundled and the database is local.

## Checklist before the examiners arrive

1. Open the Render link (to wake it) **and** have the laptop ready with the tunnel commands.
2. Sign in to the coordinator console and click **Reset demo data**.
3. Keep `/about` open in a tab; its live row counts show the database working.
4. Rehearse the demo once (`npm run test:e2e` runs the same click path automatically).
