import {test} from 'node:test';
import assert from 'node:assert/strict';
import {notebookLayers} from '../scene.js';
test('file controls share their owner layer and never overflow CSS integer orders',()=>{const map={nodes:[{id:'a'},{id:'b'},{id:'c'}],noteCards:{a:{order:1000000000},b:{order:999999999}}};const levels=notebookLayers(map);assert.ok(levels.get('b')+3<levels.get('a')+1);assert.ok(levels.get('a')+3>levels.get('a')+1);assert.ok(levels.get('a')<100000);assert.equal(levels.has('c'),false);assert.equal(map.noteCards.a.order,1000000000)});
test('equal saved orders retain deterministic stacking; activating another card changes the whole group',()=>{const map={nodes:[{id:'a'},{id:'b'}],noteCards:{b:{order:0},a:{order:0}}};assert.ok(notebookLayers(map).get('a')<notebookLayers(map).get('b'));map.noteCards.a.order=1;assert.ok(notebookLayers(map).get('b')+3<notebookLayers(map).get('a')+1)});
