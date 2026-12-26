#!/usr/bin/env bash
# Makes the key that proves an app update comes from you. Run it once, on your own computer. Needs nothing installed.
# Keep the folder it makes somewhere safe and private: never in this (public) repository, a chat or an email.
set -euo pipefail
folder=${1:-"$HOME/Ooooffice upload key"}
[ ! -e "$folder" ] || { echo "There is already a key in: $folder"; exit 1; }
umask 077; mkdir -p "$folder"; cd "$folder"
openssl rand -hex 20 > password.txt
openssl req -x509 -newkey rsa:4096 -sha256 -days 11000 -nodes -subj "/CN=Ooooffice" -keyout key.pem -out certificate.pem 2> /dev/null
openssl pkcs12 -export -name upload -inkey key.pem -in certificate.pem -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -out upload.p12 -passout file:password.txt
rm key.pem
base64 < upload.p12 | tr -d '\n' > ANDROID_UPLOAD_KEY.txt
cp password.txt ANDROID_UPLOAD_KEY_PASSWORD.txt
echo "Done. The key is in: $folder"
echo "Next: on GitHub, open Settings, Secrets and variables, Actions, and add two repository secrets:"
echo "  ANDROID_UPLOAD_KEY           the text in ANDROID_UPLOAD_KEY.txt"
echo "  ANDROID_UPLOAD_KEY_PASSWORD  the text in ANDROID_UPLOAD_KEY_PASSWORD.txt"
echo "This key's fingerprint:"
openssl x509 -in certificate.pem -noout -fingerprint -sha256
