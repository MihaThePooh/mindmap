import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,validate,detachBranch,attachBranch,topicInk} from '../model.js';
import {treeLayout} from '../tree-layout.js';
test('detached subtree preserves notes, colors and descendants through reload and reattachment',()=>{
 const s=fresh(),m=s.maps[0];m.expanded=['root','tech','mma','electrodes'];m.nodes.find(n=>n.id==='mma').note='Keep this notebook';m.nodes.find(n=>n.id==='mma').color='#24483d';
 detachBranch(m,'mma',{x:4,y:3,angle:0});validate(s);const saved=validate(JSON.parse(JSON.stringify(s))),copy=saved.maps[0],layout=treeLayout(copy,390);
 assert.equal(copy.nodes.length,22);assert.equal(copy.nodes.find(n=>n.id==='mma').parent,null);assert.ok(!layout.edges.some(([a,b])=>b==='mma'));assert.ok(layout.edges.some(([a,b])=>a==='mma'&&b==='electrodes'));assert.equal(layout.poses.get('mma').x,4*layout.step);
 const before=JSON.stringify(copy);assert.throws(()=>attachBranch(copy,'mma','coating'));assert.equal(JSON.stringify(copy),before);
 attachBranch(copy,'mma','use');validate(saved);assert.equal(copy.nodes.find(n=>n.id==='mma').note,'Keep this notebook');assert.equal(copy.nodes.find(n=>n.id==='mma').color,'#24483d');assert.equal(copy.nodes.find(n=>n.id==='coating').parent,'electrodes');assert.equal(copy.detached,undefined);
});
test('main root cannot detach and unregistered forest roots cannot import',()=>{const s=fresh(),m=s.maps[0];assert.throws(()=>detachBranch(m,m.root,{x:0,y:0,angle:0}));m.nodes.find(n=>n.id==='tech').parent=null;assert.throws(()=>validate(s))});
test('reject invalid colors and detached anchors',()=>{for(const bad of [{x:Infinity,y:0,angle:0},{x:0,y:0,angle:NaN}]){const s=fresh();assert.throws(()=>detachBranch(s.maps[0],'tech',bad))}const s=fresh();s.maps[0].nodes[0].color='red';assert.throws(()=>validate(s))});
test('text stays legible on dark and light topic colors',()=>{assert.equal(topicInk('#24483d'),'#ffffff');assert.equal(topicInk('#fff0bf'),'#17211d')});
