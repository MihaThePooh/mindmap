import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,validate,move,path} from '../model.js';
test('export round trip preserves notes, focus and extra links',()=>{const s=fresh(),m=s.maps[0];m.focus='mma';m.nodes.find(n=>n.id==='mma').note='Моя заметка';m.links.push(['mma','gost']);assert.deepEqual(validate(JSON.parse(JSON.stringify(s))),s)});
test('failed move into descendant keeps the old hierarchy',()=>{const s=fresh(),m=s.maps[0],before=JSON.stringify(s);assert.throws(()=>move(m,'tech','electrodes'));assert.equal(JSON.stringify(s),before)});
test('moving a subtree keeps descendants and a valid path',()=>{const s=fresh(),m=s.maps[0];move(m,'mma','use');assert.equal(validate(s),s);assert.deepEqual(path(m,'coating').map(n=>n.id),['root','use','mma','electrodes','coating'])});
for(const [name,mutate] of [['cycle',m=>m.nodes.find(n=>n.id==='tech').parent='mma'],['missing parent',m=>m.nodes.find(n=>n.id==='mma').parent='missing'],['duplicate link',m=>m.links.push(['tech','use'],['use','tech'])]])test('rejects invalid import: '+name,()=>{const s=fresh();mutate(s.maps[0]);assert.throws(()=>validate(s))});
