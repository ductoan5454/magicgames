#!/usr/bin/env bash
# One-time server preparation on Ubuntu 22.04 / 24.04 LTS. Run it yourself, as a sudo-capable user, from the repo root:
#   scripts/server-setup-ubuntu.sh            # installs Docker Engine + Compose and Caddy, then writes the Caddyfile
# It does NOT touch the firewall, SSH or DNS (see docs/DEPLOYMENT.md for those steps, which are yours to run).
set -euo pipefail
cd "$(dirname "$0")/.."
log() { printf '\033[1;35m[setup]\033[0m %s\n' "$*"; }
die() { printf '\033[1;31m[setup]\033[0m %s\n' "$*" >&2; exit 1; }

. /etc/os-release
[ "${ID:-}" = ubuntu ] || die "this script is for Ubuntu (found ${ID:-unknown})"
case "${VERSION_ID:-}" in 22.04|24.04) ;; *) log "warning: tested on 22.04 and 24.04, found ${VERSION_ID:-?}";; esac
[ "$(id -u)" -ne 0 ] || die "run as a normal user with sudo, not as root"
read -r -p "Install Docker Engine and Caddy on this server now? [y/N] " ok
[ "${ok,,}" = y ] || die "nothing changed"

# Docker Engine from Docker's own apt repository (https://docs.docker.com/engine/install/ubuntu/)
if ! command -v docker >/dev/null; then
  log "installing Docker Engine"
  sudo apt-get update -y
  sudo apt-get install -y ca-certificates curl gnupg
  sudo install -m 0755 -d /etc/apt/keyrings
  sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  sudo chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
  sudo apt-get update -y
  sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  sudo usermod -aG docker "$USER"
  log "added $USER to the docker group: log out and back in (or run 'newgrp docker') before deploying"
else log "Docker already installed: $(docker --version)"; fi

# Caddy from its official apt repository (https://caddyserver.com/docs/install#debian-ubuntu-raspbian)
if ! command -v caddy >/dev/null; then
  log "installing Caddy"
  sudo apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  sudo apt-get update -y
  sudo apt-get install -y caddy
else log "Caddy already installed: $(caddy version | head -1)"; fi

# .env with random secrets (never overwritten), then the Caddyfile for the two hostnames.
[ -f .env ] || scripts/setup.sh
get() { grep -E "^$1=" .env | tail -1 | cut -d= -f2-; }
SITE="$(get SITE_DOMAIN)"; GAME="$(get GAME_DOMAIN)"
if [ -z "$SITE" ] || [ "$SITE" = localhost ] || [ -z "$GAME" ] || [ "$GAME" = play.localhost ]; then
  log "set SITE_DOMAIN, GAME_DOMAIN, SITE_URL, GAME_HOST_URL and COOKIE_SECURE=true in .env, then run this script again to write the Caddyfile"
  exit 0
fi
sed -e "s/__SITE_DOMAIN__/$SITE/" -e "s/__GAME_DOMAIN__/$GAME/" infrastructure/caddy/Caddyfile.template | sudo tee /etc/caddy/Caddyfile >/dev/null
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl reload caddy
log "Caddy now serves https://$SITE and https://$GAME (certificates are issued once DNS points here)"
log "next: scripts/deploy.sh"
