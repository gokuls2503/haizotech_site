#!/usr/bin/env bash
# First-time setup on Ubuntu 24.04+ or Debian 13+. Safe to run again: it keeps the settings and data.
#
#   sudo git clone https://github.com/gokuls2503/haizotech_site.git /srv/haizotech
#   sudo bash /srv/haizotech/deploy/setup.sh example.com you@example.com
#
# The email is for Let's Encrypt, the free certificate service.
set -euo pipefail
umask 022

APP=/srv/haizotech
DATA=/var/lib/haizotech
SITE=/etc/nginx/sites-available/haizotech

fail() { echo "$*" >&2; exit 1; }

main() {
    [ "$(id -u)" = 0 ] || fail "Run this with sudo."
    [ $# = 2 ] || fail "Usage: sudo bash $APP/deploy/setup.sh example.com you@example.com"
    local domain email=$2 dir
    domain=$(tr "[:upper:]" "[:lower:]" <<< "$1")
    dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)
    [ "$dir" = "$APP" ] || fail "The project must be in $APP (it is in $dir)."
    [[ $domain =~ ^([a-z0-9-]+\.)+[a-z]{2,}$ && $domain != www.* ]] || fail "Give the domain without www or https://, like example.com."

    echo "== Packages"
    apt-get update -qq
    DEBIAN_FRONTEND=noninteractive apt-get install -y -qq nginx postgresql certbot python3-venv git curl ca-certificates gnupg
    python3 -c 'import sys; sys.exit(sys.version_info < (3, 12))' || fail "Python 3.12 or newer is needed: use Ubuntu 24.04+ or Debian 13+."
    if ! node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 12) ? 0 : 1)' 2>/dev/null; then
        curl -fsSL https://deb.nodesource.com/gpgkey/nodesource.gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/nodesource.gpg
        echo "deb [signed-by=/usr/share/keyrings/nodesource.gpg] https://deb.nodesource.com/node_24.x nodistro main" > /etc/apt/sources.list.d/nodesource.list
        apt-get update -qq
        DEBIAN_FRONTEND=noninteractive apt-get install -y -qq nodejs
    fi

    echo "== User and folders"
    id haizotech >/dev/null 2>&1 || useradd --system --home-dir "$DATA" --shell /usr/sbin/nologin haizotech
    install -d -o haizotech -g haizotech -m 755 "$DATA" "$DATA/media"
    install -d -o haizotech -g haizotech -m 700 "$DATA/private"

    if [ -f "$APP/backend/.env" ]; then
        echo "== Settings: keeping backend/.env"
    else
        echo "== Database and settings"
        local password
        password=$(openssl rand -hex 24)
        cd /  # somewhere the postgres user may be
        if [ -z "$(runuser -u postgres -- psql -tAc "SELECT 1 FROM pg_roles WHERE rolname = 'haizotech'")" ]; then
            runuser -u postgres -- createuser haizotech
        fi
        echo "ALTER ROLE haizotech PASSWORD '$password'" | runuser -u postgres -- psql -q -v ON_ERROR_STOP=1
        if [ -z "$(runuser -u postgres -- psql -tAc "SELECT 1 FROM pg_database WHERE datname = 'haizotech'")" ]; then
            runuser -u postgres -- createdb --owner haizotech --encoding UTF8 --template template0 haizotech
        fi
        install -o root -g haizotech -m 640 /dev/null "$APP/backend/.env"
        cat > "$APP/backend/.env" <<ENV
DEBUG=False
SECRET_KEY=$(openssl rand -hex 48)
ALLOWED_HOSTS=$domain
CSRF_TRUSTED_ORIGINS=https://$domain
CORS_ALLOWED_ORIGINS=https://$domain
NUM_PROXIES=1

DB_ENGINE=postgres
POSTGRES_DB=haizotech
POSTGRES_USER=haizotech
POSTGRES_PASSWORD=$password
POSTGRES_HOST=localhost
POSTGRES_PORT=5432

MEDIA_ROOT=$DATA/media
PRIVATE_MEDIA_ROOT=$DATA/private

# To get enquiries by email, fill these in and run: systemctl restart haizotech
#EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
#EMAIL_HOST=
#EMAIL_PORT=587
#EMAIL_HOST_USER=
#EMAIL_HOST_PASSWORD=
#DEFAULT_FROM_EMAIL=HaizoTech <no-reply@$domain>
#NOTIFY_EMAILS=

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=https://$domain/api/auth/google/callback/
ENV
    fi

    install -m 644 "$APP/deploy/haizotech.service" /etc/systemd/system/haizotech.service
    systemctl daemon-reload
    systemctl enable --quiet haizotech
    bash "$APP/deploy/update.sh" --no-pull

    echo "== Certificate"
    install -d /var/www/certbot
    if [ ! -f "/etc/letsencrypt/live/$domain/fullchain.pem" ]; then
        # nginx can't start the https site without a certificate, so answer Let's Encrypt over http first
        cat > "$SITE" <<NGINX
server {
    listen 80;
    listen [::]:80;
    server_name $domain www.$domain;
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / { return 503; }
}
NGINX
        ln -sfn "$SITE" /etc/nginx/sites-enabled/haizotech
        nginx -t -q
        systemctl reload-or-restart nginx
        local names=(-d "$domain")
        if getent hosts "www.$domain" >/dev/null; then names+=(-d "www.$domain"); fi
        certbot certonly --webroot -w /var/www/certbot "${names[@]}" --cert-name "$domain" --email "$email" --agree-tos --no-eff-email \
            --non-interactive --deploy-hook "systemctl reload nginx" \
            || fail "No certificate yet. Check that $domain (and www, if it exists) points to this server and that ports 80 and 443 are open, then run this again."
    fi

    echo "== nginx"
    sed "s/__DOMAIN__/$domain/g" "$APP/deploy/nginx-tls.conf" > /etc/nginx/snippets/haizotech-tls.conf
    cp "$APP/deploy/nginx-cloudflare.conf" /etc/nginx/snippets/haizotech-cloudflare.conf
    sed "s/__DOMAIN__/$domain/g" "$APP/deploy/nginx.conf" > "$SITE"
    ln -sfn "$SITE" /etc/nginx/sites-enabled/haizotech
    nginx -t -q
    systemctl reload-or-restart nginx

    echo
    echo "The site is live at https://$domain"
    echo "Next: load your data or create an admin account (README, 'Put it on a server')."
}

main "$@"; exit
