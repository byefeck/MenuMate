"""Generate a local demo key without putting it into the image or logs."""
import os
import secrets
from pathlib import Path

import uvicorn

if __name__ == "__main__":
    os.umask(0o077)
    token = os.environ.get("MENUMATE_ADMIN_TOKEN") or secrets.token_hex(24)
    Path("/tmp/menumate-admin-token").write_text(token + "\n")
    os.environ["MENUMATE_ADMIN_TOKEN"] = token
    uvicorn.run("server.app:app", host="0.0.0.0", port=8000)
