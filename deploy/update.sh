#!/usr/bin/env bash
# Put the latest version from GitHub live:   sudo bash /srv/haizotech/deploy/update.sh
set -euo pipefail
umask 022

APP=/srv/haizotech

main() {
    [ "$(id -u)" = 0 ] || { echo "Run this with sudo." >&2; exit 1; }
    if [ "${1:-}" != --no-pull ]; then
        git -C "$APP" pull --ff-only
    fi

    echo "== Back end"
    cd "$APP/backend"
    [ -x .venv/bin/python ] || python3 -m venv .venv
    .venv/bin/pip install --quiet --upgrade -r requirements.txt
    .venv/bin/python manage.py collectstatic --noinput --verbosity 0

    echo "== Website"
    cd "$APP/frontend"
    npm ci --no-audit --no-fund
    npm run build -- --outDir dist-new --emptyOutDir

    # Everything is built; from here on the site changes over.
    echo "== Database"
    cd "$APP/backend"
    runuser -u haizotech -- .venv/bin/python manage.py migrate --noinput
    systemctl restart haizotech
    cd "$APP/frontend"
    rm -rf dist-old
    if [ -d dist ]; then mv dist dist-old; fi
    mv dist-new dist
    echo "Done."
}

main "$@"; exit  # read in full before running, because the pull may change this file
