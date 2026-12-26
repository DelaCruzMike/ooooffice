#!/usr/bin/env bash
# Makes the key that proves an app update comes from you. Run it once, on your own computer. Needs nothing installed.
# Keep the folder it makes somewhere safe and private: never in this (public) repository, a chat or an email.
set -euo pipefail
folder=${1:-"$HOME/Ooooffice app key"}
page="https://github.com/DelaCruzMike/ooooffice/settings/secrets/actions/new"
[ ! -e "$folder" ] || { echo "There is already a key in: $folder"; exit 1; }
umask 077; mkdir -p "$folder"; cd "$folder"
openssl rand -hex 20 > password.txt
openssl req -x509 -newkey rsa:4096 -sha256 -days 11000 -nodes -subj "/CN=Ooooffice" -keyout key.pem -out certificate.pem 2> /dev/null
openssl pkcs12 -export -name ooooffice -inkey key.pem -in certificate.pem -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -out ooooffice.p12 -passout file:password.txt
rm key.pem
base64 < ooooffice.p12 | tr -d '\n' > ANDROID_KEY.txt
tr -d '\n' < password.txt > ANDROID_KEY_PASSWORD.txt
echo "The key is ready, in: $folder"
echo
# Somebody at a Mac: hand over the two texts one at a time, ready to paste.
if [ -t 0 ] && command -v pbcopy > /dev/null; then
  for name in ANDROID_KEY ANDROID_KEY_PASSWORD; do
    pbcopy < "$name.txt"
    echo "On the GitHub page that opens now:"
    echo "  Name:    $name"
    echo "  Secret:  paste (Cmd+V); it is already copied"
    echo "  Then:    Add secret"
    open "$page"
    read -r -p "Press Enter here when that is done. "
    echo
  done
  printf '' | pbcopy
  echo "All done. Nothing else to do here, and the copied text is cleared."
else
  echo "Add two repository secrets on GitHub: $page"
  echo "  ANDROID_KEY           the text in ANDROID_KEY.txt"
  echo "  ANDROID_KEY_PASSWORD  the text in ANDROID_KEY_PASSWORD.txt"
fi
