import io
import json
import sqlite3
import zipfile
import hashlib
import subprocess
import sys
from pathlib import Path
import urllib.request
import urllib.error
from unittest.mock import patch
import unittest
import test_server as fixtures
from test_server import server, A, B, document

class Attachments(unittest.TestCase):
    setUp = fixtures.Tests.setUp
    tearDown = fixtures.Tests.tearDown
    def file_request(self, path='/files', body=b'%PDF-1.7\nSynthetic fixture', name='Книга.pdf', account=A, cookie='A', origin='https://site.test'):
        h={'Origin':origin,'X-Mindmap-Account':account,'X-Filename':urllib.parse.quote(name),'Content-Type':'application/octet-stream'}
        if cookie:h['Cookie']=cookie
        req=urllib.request.Request('http://127.0.0.1:'+str(self.api.server_port)+path,data=body,headers=h,method='POST' if body is not None else 'GET')
        try:
            with urllib.request.urlopen(req) as r:return r.status,r.read(),r.headers
        except urllib.error.HTTPError as r:return r.code,r.read(),r.headers

    def test_upload_download_auth_origin_and_account_isolation(self):
        self.assertEqual(self.file_request(cookie=None)[0],401)
        self.assertEqual(self.file_request(cookie='denied')[0],403)
        self.assertEqual(self.file_request(origin='https://evil.test')[0],403)
        self.assertEqual(self.file_request(cookie='B')[0],403)
        status,body,_=self.file_request();self.assertEqual(status,201);meta=json.loads(body)
        key=meta['id'];self.assertEqual(meta['name'],'Книга.pdf')
        self.assertEqual(self.file_request('/files/'+key,body=None,cookie='B')[0],404)
        self.assertEqual(self.file_request('/files/meta/'+key,body=None,cookie='B')[0],404)
        status,raw,h=self.file_request('/files/'+key,body=None)
        self.assertEqual(raw,b'%PDF-1.7\nSynthetic fixture');self.assertEqual(h['Cache-Control'],'no-store')
        self.assertEqual(h['Content-Type'],'application/octet-stream');self.assertIn('attachment;',h['Content-Disposition']);self.assertIn('sandbox',h['Content-Security-Policy'])
        self.assertEqual(h['X-Content-Type-Options'],'nosniff')
        self.assertEqual(json.loads(self.file_request('/files/meta/'+key,body=None)[1]),meta)
        self.assertEqual(json.loads(self.file_request()[1])['id'],key)

    def test_types_spoofing_archive_and_filename(self):
        for name,raw in [('app.exe',b'MZfake'),('photo.jpg',b'MZfake'),('script.svg',b'<svg/>'),('book.zip',b'PK'),('photo.png',b'not png'),('../test.pdf',b'%PDF-'),('bad\r\n.pdf',b'%PDF-'),('fake.docx',b'PKfake')]:
            with self.subTest(name=name):self.assertEqual(self.file_request(name=name,body=raw)[0],400)
        for name,raw in [('notes.md','Текст'.encode()),('photo.jpg',b'\xff\xd8\xfffixture'),('book.fb2',b'<?xml version="1.0"?><FictionBook/>')]:
            with self.subTest(name=name):self.assertEqual(self.file_request(name=name,body=raw)[0],201)
        def package(entries):
            buf=io.BytesIO()
            with zipfile.ZipFile(buf,'w') as z:
                for name,raw in entries.items():z.writestr(name,raw)
            return buf.getvalue()
        good=package({'word/document.xml':'<document/>','[Content_Types].xml':'types'})
        self.assertEqual(self.file_request(name='doc.docx',body=good)[0],201)
        for bad in [package({'word/document.xml':'x','word/vbaProject.bin':'macro'}),package({'word/document.xml':'x','../bad':'x'}),package({'word/document.xml':'x','run.js':'alert(1)'})]:
            self.assertEqual(self.file_request(name='doc.docx',body=bad)[0],400)
        with patch.object(server,'ACCOUNT_FILES',1):self.assertEqual(self.file_request(name='different.pdf')[0],413)
        with patch.object(server,'MAX_FILE',1):self.assertEqual(self.file_request()[0],413)

    def test_account_quota_boundary_and_second_account(self):
        self.assertEqual(server.MAX_FILE,100*1024*1024)
        self.assertEqual(server.ACCOUNT_FILES,1000*1024*1024)
        meta=json.loads(self.file_request()[1])
        with self.api.store.connect() as db:
            db.execute('UPDATE attachments SET size=? WHERE id=?',(server.ACCOUNT_FILES-9,meta['id']))
        self.assertEqual(self.file_request(name='over.pdf',body=b'%PDF-12345')[0],413)
        self.assertEqual(self.file_request(name='fits.pdf',body=b'%PDF-1234')[0],201)
        self.assertEqual(self.file_request(name='other.pdf',body=b'%PDF-1234',cookie='B',account=B)[0],201)

    def test_file_links_survive_conflict_copy_restart_and_online_backup(self):
        meta=json.loads(self.file_request()[1]);data=document();data['maps'][0]['nodes'][0]['files']=[meta['id']]
        self.api.store.put(A,0,data)
        with self.api.store.connect() as src,sqlite3.connect(self.path.with_name('restore.db')) as dst:src.backup(dst)
        restored=server.Store(self.path.with_name('restore.db'))
        self.assertEqual(restored.get(A)['data'],data)
        row=restored.attachment(A,meta['id']);self.assertEqual(hashlib.sha256(row['data']).hexdigest(),row['sha256'])
        self.assertIsNone(restored.attachment(B,meta['id']))
        subprocess.run([sys.executable,str(Path(__file__).parents[1]/'deploy/backup.py')],env={'MINDMAP_DB':str(self.path)},check=True,capture_output=True)
        actual=server.Store(next((self.path.parent/'backups').glob('*.sqlite3')))
        self.assertEqual(bytes(actual.attachment(A,meta['id'])['data']),bytes(row['data']))
        data['maps'][0]['nodes'][0]['files']=['../../bad']
        with self.assertRaises(ValueError):server.validate(data)
