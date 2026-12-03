# Deployment guide

How to run Bonita GIKI on a single Linux server for a demonstration. It is an academic prototype:
deploy it with **synthetic data only**, never with real student or medical records.

## Shape

```
browser ──HTTPS──▶ nginx ─┬─ /            → frontend/dist (static files, SPA fallback to index.html)
                          ├─ /api/, /admin/ → gunicorn → Django (config.settings.prod)
                          └─ /static/      → backend/staticfiles (Django admin assets)
                                             Django ──▶ PostgreSQL
```

The browser only ever talks to one origin, so session and CSRF cookies work without CORS.

## 1. Server prerequisites

- Ubuntu 24.04 (or similar), a domain name pointing at the server, and TLS (e.g. Let's Encrypt).
- Python 3.12+, Node.js 20.19+ (only to build the frontend), nginx, PostgreSQL 16+.

## 2. Database

```bash
sudo -u postgres createuser --pwprompt bonita
sudo -u postgres createdb --owner bonita bonita_giki
```

## 3. Backend

```bash
git clone <your repository> /srv/bonita-giki
cd /srv/bonita-giki/backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env    # then edit it (below)
```

`backend/.env` on the server:

| Variable | Value |
|---|---|
| `DJANGO_SECRET_KEY` | A new random key (never the development one). Changing it later invalidates all sessions and every issued QR pass. |
| `DJANGO_DEBUG` | `False` |
| `DJANGO_ALLOWED_HOSTS` | `demo.example.org` (required by the prod settings) |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | `https://demo.example.org` (required) |
| `FRONTEND_BASE_URL` | `https://demo.example.org` (used in guardian links) |
| `POSTGRES_*` | The database created above |
| `DJANGO_NUM_PROXIES` | `1` (default in prod: exactly one proxy, nginx) |
| `DJANGO_SECURE_HSTS_SECONDS` | Optional; defaults to `3600`. Raise only once HTTPS is known to be permanent. |
| `DJANGO_SECURE_HSTS_INCLUDE_SUBDOMAINS`, `DJANGO_SECURE_HSTS_PRELOAD` | Leave `false` unless you control every subdomain; both are hard to undo. |
| `DJANGO_EMAIL_BACKEND` | Leave unset (console). Real email is out of scope for the prototype. |
| `DEMO_USER_PASSWORD` | A strong password for the synthetic demo accounts. |

Then, with `DJANGO_SETTINGS_MODULE=config.settings.prod`:

```bash
export DJANGO_SETTINGS_MODULE=config.settings.prod
.venv/bin/python manage.py check --deploy       # only the two HSTS opt-in warnings may remain
.venv/bin/python manage.py migrate
.venv/bin/python manage.py collectstatic --noinput
.venv/bin/python manage.py seed_demo --allow-non-debug   # demo data; refuses without the flag when DEBUG is off
.venv/bin/python manage.py check_consistency
```

Run gunicorn with systemd (`/etc/systemd/system/bonita-giki.service`):

```ini
[Unit]
Description=Bonita GIKI API
After=network.target postgresql.service

[Service]
User=www-data
WorkingDirectory=/srv/bonita-giki/backend
Environment=DJANGO_SETTINGS_MODULE=config.settings.prod
ExecStart=/srv/bonita-giki/backend/.venv/bin/gunicorn config.wsgi:application --bind 127.0.0.1:8000 --workers 3
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now bonita-giki
```

## 4. Frontend

```bash
cd /srv/bonita-giki/frontend
npm ci
npm run build             # output in frontend/dist
```

The app calls `/api` on its own origin (`VITE_API_BASE_URL` defaults to `/api`), so no build-time
configuration is needed.

## 5. nginx

```nginx
server {
    listen 443 ssl http2;
    server_name demo.example.org;
    # ssl_certificate / ssl_certificate_key from your certificate provider

    root /srv/bonita-giki/frontend/dist;

    location /api/   { proxy_pass http://127.0.0.1:8000; include proxy_params; }
    location /admin/ { proxy_pass http://127.0.0.1:8000; include proxy_params; }
    location /static/ { alias /srv/bonita-giki/backend/staticfiles/; }

    # Hashed build assets can be cached for a long time.
    location /assets/ { expires 1y; add_header Cache-Control "public, immutable"; }

    # Client-side routes (/student/exits/12, /guardian/confirm/…) all load index.html.
    location / { try_files $uri /index.html; }

    client_max_body_size 1m;
}

server {
    listen 80;
    server_name demo.example.org;
    return 301 https://$host$request_uri;
}
```

`proxy_params` must send `X-Forwarded-Proto` (so Django knows the request was HTTPS) and
`X-Forwarded-For` (used for rate limiting, with `DJANGO_NUM_PROXIES=1`). Ubuntu's default
`/etc/nginx/proxy_params` does both.

## 6. After deploying

- Open `https://demo.example.org/api/health/` → `{"status": "ok", "database": "ok"}`.
- Sign in with a demo account; check the browser console is clean.
- The QR camera scanner needs HTTPS, which this setup provides.
- Back up the database with `pg_dump` if the demo data matters to you.

## Updating

```bash
export DJANGO_SETTINGS_MODULE=config.settings.prod
cd /srv/bonita-giki && git pull
cd backend && .venv/bin/pip install -r requirements.txt
.venv/bin/python manage.py migrate && .venv/bin/python manage.py collectstatic --noinput
cd ../frontend && npm ci && npm run build
sudo systemctl restart bonita-giki
```
