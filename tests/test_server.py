import concurrent.futures
import copy
import importlib.util
import json
from pathlib import Path
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

spec = importlib.util.spec_from_file_location('mindmap_server', Path(__file__).parents[1]/'server.py')
server = importlib.util.module_from_spec(spec)
spec.loader.exec_module(server)
A='00000000-0000-4000-8000-000000000001'
B='00000000-0000-4000-8000-000000000002'
def document(note='Text'):
    return {'version':1,'currentMap':'m','maps':[{'id':'m','title':'Карта','root':'r','focus':'r','nodes':[{'id':'r','title':'Главная','parent':None,'note':note}], 'links':[]}]}
class Identity(BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def do_GET(self):
        token=self.headers.get('Cookie','')
        code=401 if token not in ('A','B','denied') else 403 if token=='denied' else 200
        self.send_response(code);self.end_headers()
        if code==200:self.wfile.write(json.dumps({'account':{'id':A if token=='A' else B}}).encode())
class Tests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.path=Path(self.tmp.name)/'maps.db'
        self.id=ThreadingHTTPServer(('127.0.0.1',0),Identity)
        self.api=server.make_server(('127.0.0.1',0),self.path,'http://127.0.0.1:'+str(self.id.server_port),['https://site.test'])
        for s in (self.id,self.api):threading.Thread(target=s.serve_forever,daemon=True).start()
    def tearDown(self):
        for s in (self.api,self.id):s.shutdown();s.server_close()
        self.tmp.cleanup()
    def request(self,method='GET',body=None,cookie='A',origin='https://site.test'):
        h={'Origin':origin,'Content-Type':'application/json','X-User-Id':A}
        if cookie:h['Cookie']=cookie
        r=urllib.request.Request('http://127.0.0.1:'+str(self.api.server_port)+'/document',method=method,headers=h,data=json.dumps(body).encode() if body else None)
        try:
            with urllib.request.urlopen(r) as x:return x.status,json.load(x),x.headers
        except urllib.error.HTTPError as e:return e.code,json.load(e),e.headers
    def test_auth_csrf_isolation_restart(self):
        self.assertEqual(self.request(cookie=None)[0],401)
        self.assertEqual(self.request(cookie='denied')[0],403)
        body={'account':A,'revision':0,'data':document()}
        self.assertEqual(self.request('PUT',body,origin='https://evil.test')[0],403)
        self.assertEqual(self.request('PUT',body,cookie='B')[0],403)
        status,result,h=self.request('PUT',body);self.assertEqual(status,200);self.assertEqual(result['revision'],1);self.assertEqual(h['Cache-Control'],'no-store')
        self.assertIsNone(self.request(cookie='B')[1]['data'])
        self.assertEqual(server.Store(self.path).get(A)['data'],document())
    def test_cas_history_and_concurrency(self):
        self.api.store.put(A,0,document())
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            results=list(pool.map(lambda n:self.api.store.put(A,1,document(str(n)))[0],[1,2]))
        self.assertEqual(sorted(results),[200,409])
        for revision in range(2,27):self.api.store.put(A,revision,document('Revision '+str(revision)))
        with self.api.store.connect() as db:
            self.assertEqual(db.execute('PRAGMA integrity_check').fetchone()[0],'ok')
            self.assertEqual(db.execute('SELECT count(*) FROM history').fetchone()[0],20)
    def test_invalid_graph_and_size_do_not_replace_saved_data(self):
        self.api.store.put(A,0,document());bad=document();bad['maps'][0]['nodes'][0]['parent']='r'
        self.assertEqual(self.request('PUT',{'account':A,'revision':1,'data':bad})[0],400)
        self.assertEqual(self.api.store.get(A)['revision'],1)
        huge=document('x'*20001)
        with self.assertRaises(ValueError):self.api.store.put(A,1,huge)
    def test_bold_ranges_validate_utf16_and_reject_overlap(self):
        d=document('😀 слово');d['maps'][0]['nodes'][0]['noteBold']=[[0,2]]
        server.validate(d)
        for ranges in [[[0,999]],[[0,3],[2,4]],[['0',2]],[[2,2]]]:
            bad=copy.deepcopy(d);bad['maps'][0]['nodes'][0]['noteBold']=ranges
            with self.assertRaises(ValueError):server.validate(bad)

    def test_backup_actual_restore(self):
        self.api.store.put(A,0,document('Before backup'))
        import sqlite3
        backup=Path(self.tmp.name)/'restored.db'
        with self.api.store.connect() as src,sqlite3.connect(backup) as dest:src.backup(dest)
        restored=server.Store(backup)
        self.assertEqual(restored.get(A)['data'],document('Before backup'))
