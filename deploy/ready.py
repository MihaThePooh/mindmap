#!/usr/bin/env python3
import time
import urllib.error
import urllib.request
for attempt in range(30):
    try:
        urllib.request.urlopen('http://127.0.0.1:8110/document',timeout=1)
    except urllib.error.HTTPError as error:
        if error.code==401:break
    except OSError:
        pass
    time.sleep(.2)
else:
    raise SystemExit('Mindmap API did not become ready')
