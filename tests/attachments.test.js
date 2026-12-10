import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,validate} from '../model.js';
import {mergeDocuments} from '../cloud.js';
import {markdown} from '../export.js';
test('attachment IDs survive JSON and concurrent map copies without changing the owner node',()=>{
 const base=fresh(),local=structuredClone(base),remote=structuredClone(base),id='a'.repeat(32);local.maps[0].nodes[0].files=[id];remote.maps[0].nodes[0].note='Changed on another device';
 const result=mergeDocuments(base,local,remote);assert.equal(result.conflicts,1);const map=result.data.maps.find(m=>m.id!==base.maps[0].id);assert.deepEqual(validate(JSON.parse(JSON.stringify(result.data))).maps.find(m=>m.id===map.id).nodes[0].files,[id]);assert.match(markdown(map),new RegExp(id));
});
test('invalid and duplicated attachment identifiers cannot enter imported documents',()=>{
 for(const files of [['../secret'],['a'.repeat(32),'a'.repeat(32)],[{}],Array(101).fill('a'.repeat(32)),null]){const data=fresh();data.maps[0].nodes[0].files=files;assert.throws(()=>validate(data))}
});
