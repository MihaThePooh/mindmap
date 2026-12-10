#!/usr/bin/env python3
"""Private, revisioned mindmap storage. No credentials or external packages."""
import math
import io
import re
import zipfile
import hashlib
import unicodedata
import threading
from urllib.parse import unquote, quote
import json
import os
import sqlite3
import time
import urllib.error
import urllib.request
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

MAX_BYTES = 5_000_000
MAX_FILE = 100 * 1024 * 1024
ACCOUNT_FILES = 1000 * 1024 * 1024


def inspect_file(name, raw):
    # Use an allowlist and real signatures; never trust browser MIME types.
    if not name or len(name) > 180 or any(unicodedata.category(c).startswith('C') for c in name) or '/' in name or '\\' in name:
        raise ValueError('invalid_filename')
    ext = name.rsplit('.', 1)[-1].lower()
    if raw.startswith((b'MZ', b'\x7fELF', b'#!')):
        raise ValueError('file_type_forbidden')
    kinds = {
        'pdf': ('application/pdf', raw.startswith(b'%PDF-')),
        'png': ('image/png', raw.startswith(b'\x89PNG\r\n\x1a\n')),
        'jpg': ('image/jpeg', raw.startswith(b'\xff\xd8\xff')),
        'jpeg': ('image/jpeg', raw.startswith(b'\xff\xd8\xff')),
        'gif': ('image/gif', raw.startswith((b'GIF87a', b'GIF89a'))),
        'webp': ('image/webp', raw.startswith(b'RIFF') and raw[8:12] == b'WEBP'),
        'mp3': ('audio/mpeg', raw.startswith(b'ID3') or len(raw)>1 and raw[0]==255 and raw[1]&224==224),
        'wav': ('audio/wav', raw.startswith(b'RIFF') and raw[8:12] == b'WAVE'),
        'ogg': ('audio/ogg', raw.startswith(b'OggS')),
        'flac': ('audio/flac', raw.startswith(b'fLaC')),
        'heic': ('image/heic', raw[4:8] == b'ftyp' and raw[8:12] in (b'heic',b'heix',b'hevc',b'hevx',b'mif1')),
        'avif': ('image/avif', raw[4:8] == b'ftyp' and raw[8:12] in (b'avif',b'avis')),
        'djvu': ('image/vnd.djvu', raw.startswith(b'AT&TFORM') and raw[12:16] in (b'DJVU',b'DJVM')),
        'mp4': ('video/mp4', raw[4:8] == b'ftyp'),
        'webm': ('video/webm', raw.startswith(b'\x1aE\xdf\xa3')),
    }
    if ext in kinds and kinds[ext][1]:
        return kinds[ext][0]
    if ext in ('txt', 'md', 'csv', 'fb2'):
        try:
            text = raw.decode('utf-8-sig')
        except UnicodeError:
            raise ValueError('text_utf8_required')
        if '\x00' in text or ext == 'fb2' and ('<FictionBook' not in text or '<!DOCTYPE' in text.upper() or '<!ENTITY' in text.upper()):
            raise ValueError('file_type_forbidden')
        return 'text/plain; charset=utf-8' if ext != 'fb2' else 'application/x-fictionbook+xml'
    packages = {'docx': 'word/document.xml', 'xlsx': 'xl/workbook.xml', 'pptx': 'ppt/presentation.xml', 'epub': 'META-INF/container.xml', 'odt': 'content.xml', 'ods': 'content.xml', 'odp': 'content.xml'}
    if ext in packages:
        try:
            with zipfile.ZipFile(io.BytesIO(raw)) as archive:
                entries = archive.infolist()
                if len(entries)>3000 or sum(e.file_size for e in entries)>100*1024*1024:
                    raise ValueError('package_too_large')
                for e in entries:
                    path = e.filename.lower()
                    if e.flag_bits & 1 or path.startswith('/') or '..' in path.split('/') or '\\' in path or (e.external_attr>>16)&0o170000==0o120000 or any(x in path for x in ('vbaproject', '/embeddings/', 'activex/')) or path.endswith(('.exe','.dll','.js','.vbs','.bat','.cmd','.ps1','.sh','.com','.scr','.jar','.msi')):
                        raise ValueError('file_type_forbidden')
                for e in entries:
                    if e.filename.lower().endswith(('.xml','.rels','.xhtml','.html','.opf','.ncx')):
                        body = archive.read(e).lower()
                        if any(marker in body for marker in (b'<!entity', b'<script', b'javascript:', b'targetmode="external"', b"targetmode='external'")):
                            raise ValueError('file_type_forbidden')
                if packages[ext] not in archive.namelist() or archive.testzip():
                    raise ValueError('invalid_package')
                if ext == 'epub' and archive.read('mimetype') != b'application/epub+zip':
                    raise ValueError('invalid_package')
                if ext in ('odt','ods','odp') and archive.read('mimetype') != {'odt':b'application/vnd.oasis.opendocument.text','ods':b'application/vnd.oasis.opendocument.spreadsheet','odp':b'application/vnd.oasis.opendocument.presentation'}[ext]:
                    raise ValueError('invalid_package')
            return {'docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','pptx':'application/vnd.openxmlformats-officedocument.presentationml.presentation','epub':'application/epub+zip','odt':'application/vnd.oasis.opendocument.text','ods':'application/vnd.oasis.opendocument.spreadsheet','odp':'application/vnd.oasis.opendocument.presentation'}[ext]
        except (zipfile.BadZipFile, KeyError, RuntimeError, NotImplementedError):
            raise ValueError('invalid_package')
    raise ValueError('file_type_forbidden')


def validate(data):
    def check(ok):
        if not ok:
            raise ValueError('invalid_document')
    def text(v, limit):
        return isinstance(v, str) and 0 < len(v) <= limit
    def number(v, limit=100000):
        return type(v) in (float, int) and math.isfinite(v) and -limit <= v <= limit
    check(isinstance(data, dict) and data.get('version') == 1)
    maps = data.get('maps')
    check(isinstance(maps, list) and 0 < len(maps) <= 100)
    mids = set()
    count = 0
    for m in maps:
        check(isinstance(m, dict) and text(m.get('id'), 200) and m['id'] not in mids and text(m.get('title'), 120))
        mids.add(m['id'])
        nodes = m.get('nodes')
        check(isinstance(nodes, list) and len(nodes) > 0)
        count += len(nodes)
        check(count <= 10000)
        ids = {}
        for n in nodes:
            check(isinstance(n, dict) and text(n.get('id'), 200) and n['id'] not in ids)
            check(text(n.get('title'), 120) and isinstance(n.get('note'), str) and len(n['note']) <= 20000)
            check(n.get('parent') is None or text(n['parent'], 200))
            if 'color' in n:
                c = n['color']
                check(isinstance(c, str) and len(c) == 7 and c[0] == '#' and all(x in '0123456789abcdefABCDEF' for x in c[1:]))
            if 'noteBold' in n:
                ranges=n['noteBold'];check(isinstance(ranges,list) and len(ranges)<=10000)
                end=0;length=len(n['note'].encode('utf-16-le','surrogatepass'))//2
                for pair in ranges:
                    check(isinstance(pair,list) and len(pair)==2 and all(type(x) is int for x in pair) and end<=pair[0]<pair[1]<=length)
                    end=pair[1]
            if 'files' in n:
                check(isinstance(n['files'], list) and len(n['files']) <= 100 and all(isinstance(f,str) for f in n['files']))
                check(len(set(n['files'])) == len(n['files']))
                check(all(isinstance(f, str) and re.fullmatch(r'[0-9a-f]{32}', f) for f in n['files']))
            ids[n['id']] = n
        root = m.get('root')
        check(isinstance(root, str) and root in ids and ids[root].get('parent') is None)
        check(isinstance(m.get('focus'), str) and m['focus'] in ids)
        detached = m.get('detached', {})
        check(isinstance(detached, dict))
        for key, point in detached.items():
            check(key in ids and key != root and ids[key].get('parent') is None and isinstance(point, dict))
            check(number(point.get('x')) and number(point.get('y')) and number(point.get('angle'), float('inf')))
        # Linear graph validation, including deep imported trees.
        done = set()
        for key in ids:
            chain = set()
            at = key
            while at not in done:
                check(at not in chain and at in ids)
                chain.add(at)
                parent = ids[at].get('parent')
                if parent is None:
                    check(at == root or at in detached)
                    break
                at = parent
            done.update(chain)
        expanded = m.get('expanded', [])
        check(isinstance(expanded, list) and all(isinstance(x, str) and x in ids for x in expanded) and len(set(expanded)) == len(expanded))
        for field in ('placements', 'positions', 'treePositions'):
            placements = m.get(field, {})
            check(isinstance(placements, dict))
            groups = [placements] if field == 'placements' else list(placements.values())
            if field != 'placements':
                check(all(x in ids for x in placements))
            total = 0
            for group in groups:
                check(isinstance(group, dict))
                total += len(group)
                check(total <= 20000)
                for key, point in group.items():
                    check(key in ids and isinstance(point, dict) and number(point.get('x')) and number(point.get('y')))
        cards = m.get('noteCards', {})
        check(isinstance(cards, dict))
        for key, c in cards.items():
            check(key in ids and isinstance(c, dict) and c.get('side') in ('left', 'right', 'top', 'bottom') and type(c.get('open')) is bool)
            check(number(c.get('w'), 1600) and c['w'] >= 180 and number(c.get('h'), 1600) and c['h'] >= 160 and number(c.get('offset'), 2000))
            for axis in ('dx', 'dy'):
                check(axis not in c or number(c[axis]))
            check('order' not in c or type(c['order']) is int and 0 <= c['order'] <= 1000000000)
        links = m.get('links')
        check(isinstance(links, list) and len(links) <= 10000)
        pairs = set()
        for link in links:
            check(isinstance(link, list) and len(link) == 2 and all(isinstance(x, str) and x in ids for x in link) and link[0] != link[1])
            pair = tuple(sorted(link))
            check(pair not in pairs)
            pairs.add(pair)
    check(isinstance(data.get('currentMap'), str) and data['currentMap'] in mids)
    return data


class Store:
    def __init__(self, path):
        self.path = str(path)
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as db:
            db.execute('PRAGMA journal_mode=WAL')
            db.executescript('''
                CREATE TABLE IF NOT EXISTS documents (
                    account TEXT PRIMARY KEY, revision INTEGER NOT NULL,
                    data TEXT NOT NULL, updated INTEGER NOT NULL);
                CREATE TABLE IF NOT EXISTS history (
                    account TEXT NOT NULL, revision INTEGER NOT NULL,
                    data TEXT NOT NULL, updated INTEGER NOT NULL,
                    PRIMARY KEY (account, revision));
                CREATE TABLE IF NOT EXISTS attachments (
                    id TEXT PRIMARY KEY, account TEXT NOT NULL, name TEXT NOT NULL,
                    mime TEXT NOT NULL, size INTEGER NOT NULL, sha256 TEXT NOT NULL,
                    created INTEGER NOT NULL, data BLOB NOT NULL);
                CREATE INDEX IF NOT EXISTS attachment_accounts ON attachments(account);
                PRAGMA user_version=2;
            ''')

    def connect(self):
        db = sqlite3.connect(self.path, timeout=15)
        db.row_factory = sqlite3.Row
        db.execute('PRAGMA synchronous=FULL')
        return db

    def get(self, account):
        with self.connect() as db:
            row = db.execute('SELECT * FROM documents WHERE account=?', (account,)).fetchone()
        return self.view(account, row)

    @staticmethod
    def view(account, row):
        return dict(account=account, revision=row['revision'] if row else 0,
                    data=json.loads(row['data']) if row else None,
                    updated=row['updated'] if row else None)

    def put(self, account, revision, data):
        validate(data)
        raw = json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
        if len(raw.encode()) > MAX_BYTES:
            raise ValueError('document_too_large')
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            row = db.execute('SELECT * FROM documents WHERE account=?', (account,)).fetchone()
            if (row['revision'] if row else 0) != revision:
                return 409, self.view(account, row)
            if row and row['data'] == raw:
                return 200, self.view(account, row)
            now = int(time.time())
            if row:
                db.execute('INSERT OR IGNORE INTO history VALUES(?,?,?,?)', (account, row['revision'], row['data'], row['updated']))
                db.execute('DELETE FROM history WHERE account=? AND revision <= ?', (account, revision-20))
            db.execute('INSERT OR REPLACE INTO documents VALUES(?,?,?,?)', (account, revision+1, raw, now))
            return 200, dict(account=account, revision=revision+1, data=data, updated=now)


    def upload(self, account, name, raw):
        if not 0 < len(raw) <= MAX_FILE:
            raise ValueError('file_too_large')
        mime = inspect_file(name, raw)
        digest = hashlib.sha256(raw).hexdigest()
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            old = db.execute('SELECT id,name,mime,size FROM attachments WHERE account=? AND sha256=? AND name=?', (account,digest,name)).fetchone()
            if old:
                return dict(old)
            size, count = db.execute('SELECT COALESCE(SUM(size),0),COUNT(*) FROM attachments WHERE account=?',(account,)).fetchone()
            if size + len(raw) > ACCOUNT_FILES or count >= 2000:
                raise ValueError('storage_quota')
            key = uuid.uuid4().hex
            db.execute('INSERT INTO attachments VALUES(?,?,?,?,?,?,?,?)',(key,account,name,mime,len(raw),digest,int(time.time()),raw))
            return dict(id=key,name=name,mime=mime,size=len(raw))

    def attachment(self, account, key, content=True):
        fields = '*' if content else 'id,name,mime,size'
        with self.connect() as db:
            return db.execute('SELECT '+fields+' FROM attachments WHERE account=? AND id=?',(account,key)).fetchone()


class Handler(BaseHTTPRequestHandler):
    server_version = 'Mindmap'

    def log_message(self, fmt, *args):
        # Never log cookie, bearer, request bodies or map titles.
        pass

    def reply(self, status, body):
        raw = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Length', str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def account(self):
        if self.server.preview:
            return '00000000-0000-4000-8000-000000000028'
        # Authenticate with ID itself; never trust browser-supplied identity headers.
        headers = {k: self.headers[k] for k in ('Cookie', 'Authorization') if self.headers.get(k)}
        if not headers:
            self.reply(401, {'error': 'authentication_required'})
            return None
        try:
            for route in ('/api/access/mindmap', '/api/me'):
                request = urllib.request.Request(self.server.identity + route, headers=headers)
                with urllib.request.urlopen(request, timeout=5) as response:
                    body = response.read(64000)
            account = json.loads(body)['account']['id']
            return str(uuid.UUID(account))
        except urllib.error.HTTPError as error:
            self.reply(error.code if error.code in (401, 403) else 503, {'error': 'authentication_required' if error.code == 401 else 'access_denied'})
        except Exception:
            self.reply(503, {'error': 'identity_unavailable'})
        return None

    def handle_api(self, write=False):
        if self.path.split('?')[0] != '/document':
            self.reply(404, {'error': 'not_found'})
            return
        if write and self.headers.get('Origin') not in self.server.origins:
            self.reply(403, {'error': 'origin_forbidden'})
            return
        account = self.account()
        if not account:
            return
        try:
            if not write:
                self.reply(200, self.server.store.get(account))
                return
            if self.headers.get('Transfer-Encoding') or not self.headers.get('Content-Type', '').startswith('application/json'):
                self.reply(415, {'error': 'json_required'})
                return
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= MAX_BYTES + 1000:
                self.reply(413, {'error': 'document_too_large'})
                return
            body = json.loads(self.rfile.read(size), parse_constant=lambda _: (_ for _ in ()).throw(ValueError()))
            if not isinstance(body, dict) or type(body.get('revision')) is not int or body['revision'] < 0:
                raise ValueError()
            if body.get('account') != account:
                self.reply(403, {'error': 'account_changed'})
                return
            status, result = self.server.store.put(account, body['revision'], body.get('data'))
            self.reply(status, result)
        except (ValueError, KeyError, TypeError, RecursionError):
            self.reply(400, {'error': 'invalid_document'})
        except Exception:
            self.reply(503, {'error': 'storage_unavailable'})

    def file_api(self, upload=False):
        if upload and self.headers.get('Origin') not in self.server.origins:
            self.reply(403, {'error':'origin_forbidden'})
            return
        account = self.account()
        if not account:
            return
        slot = False
        if upload:
            slot = self.server.upload_slots.acquire(blocking=False)
            if not slot:
                self.reply(429, {'error':'upload_busy'})
                return
        try:
            if upload:
                self.connection.settimeout(900)
                if self.headers.get('X-Mindmap-Account') != account:
                    self.reply(403, {'error':'account_changed'})
                    return
                size = int(self.headers.get('Content-Length', '0'))
                if self.headers.get('Transfer-Encoding') or not 0 < size <= MAX_FILE:
                    self.reply(413, {'error':'file_too_large'})
                    return
                raw = self.rfile.read(size)
                if len(raw) != size:
                    raise ValueError('incomplete_upload')
                name = unquote(self.headers.get('X-Filename', ''), errors='strict')
                self.reply(201, self.server.store.upload(account, name, raw))
                return
            route = self.path.split('?')[0]
            key = route.split('/')[-1]
            if not re.fullmatch(r'[0-9a-f]{32}',key):
                self.reply(404, {'error':'not_found'})
                return
            row = self.server.store.attachment(account,key,content=not route.startswith('/files/meta/'))
            if not row:
                self.reply(404, {'error':'not_found'})
                return
            if route.endswith('/'+key) and route.startswith('/files/meta/'):
                self.reply(200, {k:row[k] for k in ('id','name','mime','size')})
                return
            self.send_response(200)
            self.send_header('Content-Type', 'application/octet-stream')
            self.send_header('Content-Disposition', "attachment; filename=download; filename*=UTF-8''"+quote(row['name'],safe=''))
            self.send_header('Content-Security-Policy', "sandbox; default-src 'none'")
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(row['size']))
            self.end_headers()
            self.wfile.write(row['data'])
        except (ValueError, UnicodeError) as error:
            code = str(error)
            self.reply(413 if code in ('storage_quota','file_too_large','package_too_large') else 400, {'error':code if code in ('storage_quota','file_too_large','package_too_large','text_utf8_required','invalid_filename') else 'file_type_forbidden'})
        except Exception:
            self.reply(503, {'error':'storage_unavailable'})
        finally:
            if slot:
                self.server.upload_slots.release()

    def do_POST(self):
        if self.path == '/files':
            self.file_api(True)
        else:
            self.reply(404, {'error':'not_found'})

    def do_GET(self):
        if re.fullmatch(r'/files/(?:meta/)?[0-9a-f]{32}', self.path.split('?')[0]):
            self.file_api()
        else:
            self.handle_api()

    def do_PUT(self):
        self.handle_api(True)


def make_server(address, database, identity, origins, preview=False):
    server = ThreadingHTTPServer(address, Handler)
    server.upload_slots = threading.BoundedSemaphore(2)
    server.preview = preview
    server.store = Store(database)
    server.identity = identity.rstrip('/')
    server.origins = set(origins)
    return server


if __name__ == '__main__':
    make_server(('127.0.0.1', int(os.environ.get('MINDMAP_PORT', '8110'))),
                os.environ.get('MINDMAP_DB', '/var/lib/mindmap/maps.sqlite3'),
                os.environ.get('MINDMAP_ID_URL', 'http://127.0.0.1:8101'),
                os.environ.get('MINDMAP_ORIGINS', 'https://michaelperov.com').split(','),
                preview=os.environ.get('MINDMAP_PREVIEW') == '1').serve_forever()
