#!/bin/sh
# Publish https://prompteto.betanine.dev on vps1. Run once with sudo, after the
# DNS record prompteto.betanine.dev -> this server exists and a first release
# is in place (see deploy/release.sh):
#   sudo sh /home/betanine/sites/prompteto.betanine.dev/setup/setup.sh
# It installs an nginx site, gets a Let's Encrypt certificate for this one
# name (webroot method, like the other betanine.dev sites), then switches the
# site to HTTPS. It changes nothing else.
set -eu
SITE=/home/betanine/sites/prompteto.betanine.dev
CONF=/etc/nginx/sites-available/prompteto.betanine.dev

[ "$(id -u)" -eq 0 ] || { echo "Run this with sudo." >&2; exit 1; }
[ -d "$SITE/current" ] || { echo "Missing $SITE/current" >&2; exit 1; }

echo "1/3 HTTP site for the certificate check"
install -m 644 "$SITE/setup/prompteto.betanine.dev.http.conf" "$CONF"
ln -sfn "$CONF" /etc/nginx/sites-enabled/prompteto.betanine.dev
nginx -t
systemctl reload nginx

echo "2/3 Certificate for prompteto.betanine.dev"
certbot certonly --webroot -w "$SITE/acme" -d prompteto.betanine.dev --non-interactive --keep-until-expiring

echo "3/3 HTTPS site"
install -m 644 "$SITE/setup/prompteto.betanine.dev.conf" "$CONF"
nginx -t
systemctl reload nginx
echo "Done: https://prompteto.betanine.dev/"
