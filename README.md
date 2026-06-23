# Exam Grading System (Django)

Django web app for dual-corrector exam grading, printable reports, Excel exports, and WhatsApp handoff notifications.

## Requirements

- Python 3.11+
- MySQL Server (e.g. MySQL Workbench)
- Git

## Quick start (Windows)

```powershell
git clone https://github.com/Ahmad-basbous11/final-pfe.git
cd final-pfe
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Copy `.env.example` to `.env` and set your MySQL credentials:

```powershell
copy .env.example .env
```

Create the database in MySQL:

```sql
CREATE DATABASE projet_fin_etude2 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Run migrations and optional demo data:

```powershell
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

Open http://127.0.0.1:8000/

**Demo login** (after `seed_demo`): `doctor1` / `demo1234`

## Quick start (Linux / Mac)

```bash
git clone https://github.com/Ahmad-basbous11/final-pfe.git
cd final-pfe
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

## Main URLs

| URL | Purpose |
|-----|---------|
| `/` | Corrector dashboard |
| `/login/` | Sign in |
| `/admin/` | Django admin |
| `/admin-panel/` | Custom admin panel |

## Environment variables

See `.env.example`. Required for MySQL:

- `MYSQL_DATABASE`
- `MYSQL_USER`
- `MYSQL_PASSWORD`
- `MYSQL_HOST`
- `MYSQL_PORT`

WhatsApp uses manual `wa.me` links by default (`WHATSAPP_PROVIDER=link`). Twilio auto-send is optional.

## Project layout

- `core/` — models, views, API, migrations
- `mysite/` — Django settings (used by `manage.py`)
- `templates/` — HTML templates
- `static/` — CSS and JavaScript
- `fixtures/data.json` — optional fixture data

Generated at runtime (not in git): `media/`, `exports/`, `saved_marks_reports/`

## Notes

- On Windows, if `mysqlclient` fails to install, install [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) and ensure MySQL is installed.
- Create real users, departments, materials, and corrector assignments via `/admin/` or `/admin-panel/` for production use.
