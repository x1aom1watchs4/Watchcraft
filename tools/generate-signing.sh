#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../watch"
umask 077
mkdir -p sign/release
if [ -e sign/private.pem ] || [ -e sign/certificate.pem ]; then
  echo "Existing signing files will not be overwritten."
  exit 1
fi
openssl req -newkey rsa:2048 -nodes -keyout sign/private.pem -x509 -days 3650 -out sign/certificate.pem -subj '/CN=Watchcraft'
cp sign/private.pem sign/certificate.pem sign/release/
echo "Signing pair generated locally. Keep private.pem secret."
