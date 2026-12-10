#!/usr/bin/env python3
"""Private, revisioned mindmap storage. No credentials or external packages."""
import math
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
                PRAGMA user_version=1;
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

    def do_GET(self):
        self.handle_api()

    def do_PUT(self):
        self.handle_api(True)


def make_server(address, database, identity, origins, preview=False):
    server = ThreadingHTTPServer(address, Handler)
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
