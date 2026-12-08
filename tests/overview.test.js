import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,validate} from '../model.js';
import {graphPoints} from '../overview.js';
import {mergeMaps} from '../migration.js';
test('deep overview contains the full hierarchy and keeps manual branch direction',()=>{const map=fresh().maps[0];map.focus='coating';map.positions={root:{use:{x:-.8,y:.7}}};const before=JSON.stringify(map),points=graphPoints(map);assert.equal(points.size,map.nodes.length);for(const n of map.nodes)assert.ok(Number.isFinite(points.get(n.id).x));assert.ok(points.get('use').x<0&&points.get('use').y>0);assert.equal(JSON.stringify(map),before)});
test('origin migration merges conflicting preview and hub maps without losing either',()=>{const local=fresh(),hub=fresh();local.maps[0].nodes[0].note='Preview note';hub.maps[0].nodes[0].note='Hub note';hub.maps[0].positions={root:{use:{x:-1,y:.3}}};const merged=mergeMaps(local,hub);assert.equal(merged.maps.length,2);assert.equal(merged.maps.find(m=>m.id===merged.currentMap).nodes[0].note,'Hub note');assert.equal(local.maps[0].nodes[0].note,'Preview note');assert.equal(mergeMaps(merged,hub).maps.length,2);validate(merged)});
