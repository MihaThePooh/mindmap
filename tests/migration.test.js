import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,validate} from '../model.js';
import {mergeMaps} from '../migration.js';
test('origin migration merges conflicting preview and hub maps without losing either',()=>{const local=fresh(),hub=fresh();local.maps[0].nodes[0].note='Preview note';hub.maps[0].nodes[0].note='Hub note';hub.maps[0].positions={root:{use:{x:-1,y:.3}}};const merged=mergeMaps(local,hub);assert.equal(merged.maps.length,2);assert.equal(merged.maps.find(m=>m.id===merged.currentMap).nodes[0].note,'Hub note');assert.equal(local.maps[0].nodes[0].note,'Preview note');assert.equal(mergeMaps(merged,hub).maps.length,2);validate(merged)});
