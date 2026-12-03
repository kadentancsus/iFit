"""Write local-only app settings from the running Supabase CLI stack."""

import json
import shutil
import subprocess
from pathlib import Path
from urllib.parse import urlsplit


def main() -> None:
    root = Path(__file__).resolve().parents[1]
    executable = shutil.which("supabase")
    if executable is None:
        raise SystemExit("Install the Supabase CLI before configuring local settings.")
    result = subprocess.run(  # noqa: S603 -- resolved CLI path and fixed arguments, no shell
        [executable, "status", "--output", "json"],
        cwd=root,
        check=True,
        capture_output=True,
        text=True,
    )
    settings = json.loads(result.stdout)
    url = settings["API_URL"]
    if urlsplit(url).hostname not in {"localhost", "127.0.0.1", "::1"}:
        raise SystemExit("Refusing to configure a non-local Supabase URL.")
    key = settings.get("PUBLISHABLE_KEY") or settings["ANON_KEY"]
    files = {
        root / "backend/.env": (
            f"SUPABASE_URL={url}\n"
            f"SUPABASE_PUBLISHABLE_KEY={key}\n"
            "FRONTEND_ORIGINS=http://localhost:3000,http://127.0.0.1:3000\n"
        ),
        root / "frontend/.env.local": (
            f"NEXT_PUBLIC_SUPABASE_URL={url}\n"
            f"NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY={key}\n"
            "NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000\n"
        ),
    }
    # Never overwrite an existing developer configuration silently.
    for path, content in files.items():
        if path.exists() and path.read_text() != content:
            raise SystemExit(f"Move {path} aside before configuring local settings.")
    for path, content in files.items():
        path.write_text(content)
        path.chmod(0o600)
        print(f"Configured {path}")


if __name__ == "__main__":
    main()
