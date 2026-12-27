"""Run psql against the project. Usage: python3 tools/db.py -f db/schema.sql
Reads ~/.config/usabo-study/env; never prints it."""
import os, re, subprocess, sys

env = {}
for line in open(os.path.expanduser("~/.config/usabo-study/env")):
    if "=" in line:
        k, v = line.strip().split("=", 1)
        env[k.strip()] = v.strip().strip("\"'")
m = re.match(r"postgres(?:ql)?://([^:@/]+)(?::.*)?@([^:/@]+):(\d+)/([^?\s]+)", env["SUPABASE_POOLER_URL"])
if not m:
    sys.exit("SUPABASE_POOLER_URL is not a connection string")
user, host, port, db = m.groups()
sys.exit(subprocess.run(
    ["psql", "-X", "-v", "ON_ERROR_STOP=1", "-h", host, "-p", port, "-U", user, "-d", db, *sys.argv[1:]],
    env={**os.environ, "PGPASSWORD": env["SUPABASE_DB_PASSWORD"], "PGSSLMODE": "require", "PGCONNECT_TIMEOUT": "15"},
).returncode)
