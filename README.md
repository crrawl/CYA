# CYA

Cyber Yield Analytics is a deliberately vulnerable training platform for cybersecurity students.  
It simulates a small company website with a blog, shop, support workflow, admin panel, legacy surfaces, and intentionally weak legacy functionality for lab use.

## Quick Start
### 1. Add local host entry

Edit your Windows `hosts` file:

```text
127.0.0.1 cya.local
```

Typical path:

```text
C:\Windows\System32\drivers\etc\hosts
```

### 2. Start with Docker

From the project root:

```powershell
docker compose down
docker compose up --build
```

### 3. Open the site

```text
https://cya.local
```

Because the project uses a self-signed certificate, your browser may show a security warning on first load.

## Project Structure

```text
.
├── data/                  # SQLite database volume
├── docker/                # Nginx image and config
├── public/                # HTML, CSS, JS and uploaded assets
├── src/
│   ├── lib/               # config, DB, auth, helpers
│   ├── middleware/        # auth middleware
│   ├── repositories/      # DB access layer
│   └── routes/            # Express route modules
├── Dockerfile
├── docker-compose.yml
├── package.json
└── server.js
```

## Runtime Overview

- `app` container runs the Express application
- `proxy` container runs Nginx with HTTPS
- SQLite data is stored in:

```text
data/cya.sqlite3
```

- Uploaded files are stored in:

```text
public/uploads
```

## Docker Services

`docker-compose.yml` starts:

- `cya-app`
- `cya-proxy`

The proxy exposes:
- `80`
- `443`

## Environment Notes

Current config includes these training-oriented flags:

- `ENABLE_VULN_IDOR`
- `ENABLE_VULN_CMDI`
- `ENABLE_VULN_GET_PROFILE`
- `ENABLE_VULN_HTTPS_DOWNGRADE`

Some of them are currently hardcoded in [src/config.js](/abs/path-not-available), and `ENABLE_VULN_HTTPS_DOWNGRADE` is provided through Docker environment variables.
Some of them are currently hardcoded in `src/config.js`, and `ENABLE_VULN_HTTPS_DOWNGRADE` is provided through Docker environment variables.