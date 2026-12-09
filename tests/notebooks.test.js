import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,validate} from '../model.js';
import {notebookRect,defaultNotebook} from '../scene.js';
test('notebook anchors preserve top alignment and scale rigidly with the topic',()=>{for(const side of ['left','right','top','bottom']){const c={side,w:240,h:280,offset:-30,open:true},p={x:100,y:160,d:70},a=notebookRect(p,c,1),b=notebookRect({x:200,y:320,d:140},c,2);for(const k of ['x','y','w','h','bx','by'])assert.equal(b[k],a[k]*2);if(side==='left'||side==='right')assert.equal(a.y,p.y-p.d/2)}});
test('notebook chooses the clear side next to a topic',()=>{const p=new Map([['a',{x:60,y:120,d:70}],['b',{x:35,y:600,d:70}]]),c=defaultNotebook(p,'a',{width:390,height:800},1);assert.equal(c.side,'right');const r=notebookRect(p.get('a'),c,1);assert.ok(r.x+r.w<390)});
test('notebook dimensions round trip while old text and placements remain untouched',()=>{const s=fresh(),m=s.maps[0];m.nodes[0].note='Existing notes';m.noteCards={root:{side:'right',w:240,h:280,offset:0,open:true}};assert.deepEqual(validate(JSON.parse(JSON.stringify(s))),s);for(const bad of [{w:Infinity},{h:0},{side:'bad'},{offset:2001},{open:'yes'}]){const next=structuredClone(s);Object.assign(next.maps[0].noteCards.root,bad);assert.throws(()=>validate(next))}});
