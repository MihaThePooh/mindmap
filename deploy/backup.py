#!/usr/bin/env python3
"""Online SQLite backup, verified by opening and checking the restored file."""
import datetime
import os
import sqlite3
from pathlib import Path

source=Path(os.environ.get('MINDMAP_DB','/var/lib/mindmap/maps.sqlite3'))
folder=source.parent/'backups'
folder.mkdir(mode=0o700,exist_ok=True)
target=folder/('maps-'+datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'.sqlite3')
with sqlite3.connect(source) as src,sqlite3.connect(target) as dst:
    src.backup(dst)
with sqlite3.connect('file:'+str(target)+'?mode=ro',uri=True) as restored:
    assert restored.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
    assert restored.execute('PRAGMA user_version').fetchone()[0] in (1,2)
os.chmod(target,0o600)
print('Mindmap database backup verified')
