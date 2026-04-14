#!/bin/sh
set -eu

CERT_DIR="/etc/nginx/certs"
CRT_FILE="$CERT_DIR/cya.local.crt"
KEY_FILE="$CERT_DIR/cya.local.key"

mkdir -p "$CERT_DIR"

if [ ! -f "$CRT_FILE" ] || [ ! -f "$KEY_FILE" ]; then
  openssl req -x509 -nodes -newkey rsa:2048 \
    -keyout "$KEY_FILE" \
    -out "$CRT_FILE" \
    -days 3650 \
    -subj "/C=LV/ST=Riga/L=Riga/O=CYA/OU=Security/CN=cya.local" \
    -addext "subjectAltName=DNS:cya.local,DNS:localhost,IP:127.0.0.1"
fi
