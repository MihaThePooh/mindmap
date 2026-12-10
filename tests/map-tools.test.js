import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,validate,resetMapColors,resetMapPlacements,clipboardColor} from '../model.js';
test('reset every color including collapsed topics, without changing notes or layout',()=>{const d=fresh(),m=d.maps[0];for(const n of m.nodes)n.color='#123456';m.nodes[0].note='Text';m.placements={tech:{x:1,y:2}};const expected=structuredClone(m);for(const n of expected.nodes)delete n.color;resetMapColors(m);assert.deepEqual(m,expected);validate(d)});
test('reset all current and legacy placement overrides, preserving hierarchy and notebooks',()=>{const d=fresh(),m=d.maps[0];m.placements={tech:{x:2,y:3}};m.positions={root:{tech:{x:4,y:5}}};m.treePositions={tech:{mma:{x:6,y:7}}};m.nodes[0].note='Text';m.noteCards={root:{side:'left',w:300,h:300,offset:0,dx:50,open:true}};const expected=structuredClone(m);for(const f of ['placements','positions','treePositions'])delete expected[f];resetMapPlacements(m);assert.deepEqual(m,expected);validate(d)});

test('clipboard color accepts exact HEX and RGB, rejects other clipboard content',()=>{
 for(const [text,expected] of [['#12ABef','#12abef'],[' #abc ','#aabbcc'],['123456','#123456'],['rgb(12, 34, 255)','#0c22ff'],['#000000','#000000'],['#ffffff','#ffffff']])assert.equal(clipboardColor(text),expected);
 for(const value of ['not a color','rgb(256,0,0)','rgba(1,2,3,0.5)','#12345','<script>','rgb(-1,2,3)',null])assert.equal(clipboardColor(value),null);
});
