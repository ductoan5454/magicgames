#!/usr/bin/env bash
# Saves one social sign-in provider's keys in .env and restarts the API.
# Usage: scripts/set-social-login.sh <google|facebook|x|zalo>
source "$(dirname "$0")/lib.sh"
require_env
case "${1:-}" in
  google) id_key=GOOGLE_CLIENT_ID; secret_key=GOOGLE_CLIENT_SECRET ;;
  facebook) id_key=FACEBOOK_APP_ID; secret_key=FACEBOOK_APP_SECRET ;;
  x) id_key=X_CLIENT_ID; secret_key=X_CLIENT_SECRET ;;
  zalo) id_key=ZALO_APP_ID; secret_key=ZALO_APP_SECRET ;;
  *) die "usage: $0 <google|facebook|x|zalo>" ;;
esac

read -rp "$id_key: " id
read -rsp "$secret_key (hidden while you paste): " secret; echo
id="${id//[[:space:]]/}"; secret="${secret//[[:space:]]/}"
for v in "$id" "$secret"; do
  [[ "$v" =~ ^[A-Za-z0-9._:~+/=-]+$ ]] || die "empty value or unexpected character; nothing was changed"
done

umask 077
tmp="$(mktemp "$ENV_FILE.XXXXXX")"; trap 'rm -f "$tmp"' EXIT
awk -v a="$id_key=" -v b="$secret_key=" 'index($0, a) != 1 && index($0, b) != 1' "$ENV_FILE" > "$tmp"
printf '%s=%s\n' "$id_key" "$id" "$secret_key" "$secret" >> "$tmp"
# Write through the existing file so its owner and permissions stay as they are.
cat "$tmp" > "$ENV_FILE"

dc up -d --no-deps api
echo "Saved. The $1 button appears on /login in a few seconds."
