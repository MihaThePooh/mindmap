#!/usr/bin/env python3
"""Add the private API proxy without replacing the existing portfolio site."""
from pathlib import Path
import argparse
import subprocess

def patch(text, route):
    if '# BEGIN mindmap cloud storage' in text:
        start=text.index('# BEGIN mindmap cloud storage');end=text.index('# END mindmap cloud storage',start)
        return text[:start]+'# BEGIN mindmap cloud storage\n'+route+'    '+text[end:]
    marker='    # BEGIN mindmap independent origin'
    if text.count(marker)!=1:
        raise ValueError('Expected exactly one existing mindmap origin block')
    return text.replace(marker, '    # BEGIN mindmap cloud storage\n'+route+'    # END mindmap cloud storage\n'+marker,1)

def configure(domain, directory=Path('/etc/nginx')):
    candidates={p.resolve() for p in (directory/'sites-enabled').iterdir() if p.is_file() and ('server_name '+domain) in p.read_text() and '# BEGIN mindmap independent origin' in p.read_text()}
    if len(candidates)!=1:
        raise ValueError('Ambiguous or missing existing mindmap origin')
    p=candidates.pop();old=p.read_text();new=patch(old,Path(__file__).with_name('nginx-cloud.conf').read_text())
    if old==new:return
    p.write_text(new)
    try:
        subprocess.run(['nginx','-t'],check=True,capture_output=True)
        subprocess.run(['systemctl','reload','nginx'],check=True)
    except Exception:
        p.write_text(old)
        raise

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('domain');args=parser.parse_args();configure(args.domain)
