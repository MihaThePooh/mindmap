#!/bin/sh
# Run as root after reviewing the deployment backup. No secret files are needed.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
DOMAIN=${1:-michaelperov.com}
case "$DOMAIN" in *[!a-zA-Z0-9.-]*|'') echo 'Invalid domain' >&2; exit 2;; esac
if ! id mindmap >/dev/null 2>&1; then useradd --system --home-dir /var/lib/mindmap --no-create-home --shell /usr/sbin/nologin mindmap; fi
install -d -m 755 /opt/mindmap
install -m 644 "$ROOT/server.py" /opt/mindmap/server.py
install -m 644 "$ROOT/deploy/mindmap.service" /etc/systemd/system/mindmap.service
if [ ! -e /etc/default/mindmap ]; then printf 'MINDMAP_ORIGINS=https://%s\n' "$DOMAIN" > /etc/default/mindmap; fi
install -m 644 "$ROOT/deploy/backup.py" /opt/mindmap/backup.py
install -m 644 "$ROOT/deploy/mindmap-backup.service" /etc/systemd/system/mindmap-backup.service
install -m 644 "$ROOT/deploy/mindmap-backup.timer" /etc/systemd/system/mindmap-backup.timer
systemctl daemon-reload
systemctl enable --now mindmap.service
systemctl restart mindmap.service
python3 "$ROOT/deploy/ready.py"
if [ -f /opt/apps-backup/central.py ]; then
  systemctl disable --now mindmap-backup.timer
else
  systemctl enable --now mindmap-backup.timer
fi
systemctl start mindmap-backup.service
install -m 644 "$ROOT/cloud.js" /srv/mindmap/cloud.js
install -m 644 "$ROOT/export.js" /srv/mindmap/export.js
python3 "$ROOT/deploy/configure.py" "$DOMAIN"
install -m 644 "$ROOT/notebook-editor.js" /srv/mindmap/notebook-editor.js

install -m 644 "$ROOT/attachments.js" /srv/mindmap/attachments.js
