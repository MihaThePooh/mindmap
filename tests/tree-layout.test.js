import test from 'node:test';import assert from 'node:assert/strict';
import {fresh,validate,resetPlacement} from '../model.js';import {treeLayout} from '../tree-layout.js';
for(const width of [320,390,900])test('only the focus path expands, with separate spaces for every subtree '+width,()=>{
 const m=fresh().maps[0];for(const [focus,count] of [['root',5],['tech',9],['mma',12],['electrodes',14],['use',10]]){m.focus=focus;const l=treeLayout(m,width);assert.equal(l.poses.size,count);assert.ok(!l.poses.has('gost'));assert.equal(l.poses.has('building'),focus==='use');const p=[...l.poses.values()];for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++)assert.ok(Math.hypot(p[i].x-p[j].x,p[i].y-p[j].y)>=l.size+10)}
});
test('new tidy placements preserve older free placements and move a branch together',()=>{const data=fresh(),m=data.maps[0];m.focus='mma';m.positions={root:{tech:{x:1,y:2}}};const old=JSON.stringify(m.positions),before=treeLayout(m,390);m.treePositions={mma:{mma:{x:.5,y:.25}}};validate(data);const after=treeLayout(m,390);for(const id of ['mma','electrodes','equipment','materials']){assert.ok(Math.abs(after.poses.get(id).x-before.poses.get(id).x-before.step*.5)<1e-6);assert.equal(after.poses.get(id).y-before.poses.get(id).y,before.level*.25)}assert.equal(JSON.stringify(m.positions),old);resetPlacement(m,'mma','mma');assert.deepEqual(treeLayout(m,390).poses,before.poses);assert.equal(JSON.stringify(m.positions),old)});
test('import rejects invalid new placement coordinates',()=>{const data=fresh();data.maps[0].treePositions={root:{tech:{x:NaN,y:0}}};assert.throws(()=>validate(data))});
test('automatic tree connections do not cross unrelated connections',()=>{const m=fresh().maps[0],cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);for(const focus of ['root','tech','mma','electrodes','use','all']){m.focus=focus==='all'?'root':focus;m.expanded=focus==='all'?m.nodes.map(n=>n.id):undefined;const l=treeLayout(m,390);for(let i=0;i<l.edges.length;i++)for(let j=i+1;j<l.edges.length;j++){const [a,b]=l.edges[i],[c,d]=l.edges[j];if([a,b].some(id=>id===c||id===d))continue;const p=l.poses.get(a),q=l.poses.get(b),r=l.poses.get(c),s=l.poses.get(d);assert.ok(!(cross(p,q,r)*cross(p,q,s)<0&&cross(r,s,p)*cross(r,s,q)<0),JSON.stringify({focus,edges:[l.edges[i],l.edges[j]]}))}}});
test('opening independent sectors preserves earlier expanded branches and their world geometry',()=>{const m=fresh().maps[0];m.focus='mma';m.expanded=['root','tech','mma'];const before=treeLayout(m,390);m.focus='use';m.expanded.push('use');const after=treeLayout(m,390);assert.equal(after.poses.size,17);for(const id of ['tech','mma','electrodes','equipment','materials','mig','tig','laser'])assert.deepEqual(after.poses.get(id),before.poses.get(id));m.focus='root';assert.equal(treeLayout(m,390).poses.size,17);validate({version:1,currentMap:m.id,maps:[m]})});
test('expanded IDs are validated and survive JSON round trips',()=>{const data=fresh();data.maps[0].expanded=['root','tech'];assert.deepEqual(validate(JSON.parse(JSON.stringify(data))),data);data.maps[0].expanded=['unknown'];assert.throws(()=>validate(data))});
test('a manually moved root branch opens outward from its actual position',()=>{const m=fresh().maps[0];m.focus='tech';m.treePositions={root:{tech:{x:-1.5,y:.9}}};const l=treeLayout(m,390);for(const id of ['mig','tig','mma','laser'])assert.ok(l.poses.get(id).x<l.poses.get('tech').x)});
test('all explicitly expanded sectors fit without overlapping default circles',()=>{for(const width of [320,390,900]){const m=fresh().maps[0];m.expanded=m.nodes.map(n=>n.id);const l=treeLayout(m,width),points=[...l.poses];assert.equal(points.length,m.nodes.length);for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){const [a,p]=points[i],[b,q]=points[j];assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>=l.size+8,JSON.stringify({width,a,b,p,q}))}}});
test('collapsed focused topics stay visible without forcing their children open',()=>{const m=fresh().maps[0];m.focus='docs';m.expanded=['root'];const l=treeLayout(m,390);assert.ok(l.poses.has('docs'));assert.ok(!l.poses.has('gost'));m.focus='electrodes';m.expanded=['root'];const deep=treeLayout(m,390);assert.ok(deep.poses.has('electrodes'));assert.ok(!deep.poses.has('coating'))});
test('dragged siblings keep their positions as another branch toggles and after reload',()=>{
 for(const width of [320,390,900]){
  const m=fresh().maps[0];
  m.focus='mma';m.expanded=['root','tech'];m.placements={mig:{x:.4,y:-.2},mma:{x:-.4,y:.2}};
  const before=treeLayout(m,width);
  for(const children of [['mma'],['mma','electrodes'],[],['mma']]){
   m.expanded=['root','tech',...children];
   const after=treeLayout(JSON.parse(JSON.stringify(m)),width);
   for(const [key,p] of before.poses)assert.deepEqual(after.poses.get(key),p);
  }
 }
});
