"""Regenerate the static pages from the full-stack app's real Jinja templates.

    python scripts/freeze_from_fullstack.py ../voice-emotion-complaints-fullstack .
    npm run build:css

Renders every page with synthetic demo data (flask seed-demo), rewrites server
URLs to relative .html links, swaps the Tailwind Play CDN for the compiled CSS,
and injects assets/js/demo-mode.js (the in-browser mock API).
"""
import os
import pathlib
import re
import shutil
import sys

FULLSTACK = pathlib.Path(sys.argv[1]).resolve()
OUT = pathlib.Path(sys.argv[2]).resolve()
sys.path.insert(0, str(FULLSTACK))
os.environ.setdefault('SECRET_KEY', 'freeze')
from app import create_app  # noqa: E402
from app.extensions import db  # noqa: E402

app = create_app("testing", SQLALCHEMY_DATABASE_URI="sqlite:///" + str(OUT / ".freeze.db"),
                 UPLOAD_FOLDER=str(OUT / ".freeze_tmp"), REPORT_FOLDER=str(OUT / ".freeze_tmp"))
(OUT / '.freeze.db').unlink(missing_ok=True)
with app.app_context():
    db.create_all()
    from app.seed import seed_demo_data
    seed_demo_data(n_students=12, n_complaints=40)
    # pick the student with the most complaints for a richer dashboard
    from sqlalchemy import func

    from app.models import Complaint, User
    uid = db.session.query(Complaint.user_id, func.count()).group_by(Complaint.user_id).order_by(func.count().desc()).first()[0]
    student_email = db.session.get(User, uid).email
    from app.ml.report import generate_report
    from app.models import DetectionResults, StudentProfile
    c = Complaint.query.filter_by(priority_level="high").first()
    (OUT / "assets").mkdir(parents=True, exist_ok=True)
    generate_report(student=StudentProfile.query.filter_by(user_id=c.user_id).first(), complaint=c,
                    detection=db.session.get(DetectionResults, c.detect_id),
                    report_path=str(OUT / "assets" / "sample-report.pdf"),
                    transcript="(Demo) Synthetic case. In the full app this section holds the optional speech-to-text transcript.",
                    logo_path=str(FULLSTACK / "app/static/images/logo.png"))

PAGES = {  # url -> (file, login-as)
    "/": ("index.html", None), "/login": ("login.html", None), "/register": ("register.html", None),
    "/admin": ("admin-login.html", None),
    "/dashboard": ("dashboard.html", "student"), "/profile": ("profile.html", "student"),
    "/chatbot": ("chatbot.html", "student"), "/complaintstatus": ("complaintstatus.html", "student"),
    "/admin/dashboard": ("admin-dashboard.html", "admin"), "/admin/complaints": ("admin-complaints.html", "admin"),
    "/admin/alerts": ("admin-alerts.html", "admin"),
}
LINKS = {u: f for u, (f, _) in PAGES.items()}
LINKS["/logout"] = "index.html"

def rewrite(html):
    html = re.sub(r'(["\'(])/static/', r'\1assets/', html)
    def href(m):
        url = m.group(2)
        return m.group(1) + LINKS.get(url, url.lstrip('/') or 'index.html') + m.group(3)
    html = re.sub(r'(href=["\'])(/[a-z/]*)(["\'#])', href, html)
    html = re.sub(r"(window\.location\.href\s*=\s*')(/[a-z/]*)(')", href, html)
    html = html.replace('action=""', '').replace("action=''", '')
    html = html.replace('action="/profile"', 'data-demo-form="profile"').replace('action="/login"', 'data-demo-form="login"')
    html = html.replace("`/admin/report/${complaintId}?download=false`", "`assets/sample-report.pdf`")
    html = html.replace("`/admin/report/${complaintId}`", "`assets/sample-report.pdf`")
    html = html.replace('<script src="https://cdn.tailwindcss.com"></script>',
                        '<link rel="stylesheet" href="assets/css/tailwind.css">')
    html = re.sub(r'\s*<script>\s*tailwind\.config\s*=.*?</script>', '', html, flags=re.S)
    inject = '<script src="assets/js/demo-mode.js"></script>\n'
    return html.replace('</head>', inject + '</head>', 1)

OUT.mkdir(parents=True, exist_ok=True)
for role in (None, "student", "admin"):
    c = app.test_client()
    if role:
        email = student_email if role == "student" else "admin@demo.local"
        r = c.post('/login', data={"email": email, "password": "demo-password-123"})
        assert r.status_code == 302, r.status_code
    for url, (fname, need) in PAGES.items():
        if need != role:
            continue
        r = c.get(url)
        assert r.status_code == 200, (url, r.status_code)
        (OUT / fname).write_text(rewrite(r.get_data(as_text=True)))
        print("froze", url, "->", fname)
shutil.copytree(FULLSTACK / 'app/static', OUT / 'assets', dirs_exist_ok=True)
shutil.rmtree(OUT / '.freeze_tmp', ignore_errors=True)
(OUT / '.freeze.db').unlink(missing_ok=True)
print('done')
