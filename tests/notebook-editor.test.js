import {test} from 'node:test';
import assert from 'node:assert/strict';
import {toggleBold,replaceNote,noteMarkdown} from '../notebook-editor.js';
import {fresh,validate} from '../model.js';
test('bold selected word toggles and text remains plain',()=>{let s={text:'Сварка это соединение',bold:[]};s=toggleBold(s,0,6);assert.deepEqual(s.bold,[[0,6]]);assert.equal(s.text,'Сварка это соединение');assert.equal(noteMarkdown(s.text,s.bold),'**Сварка** это соединение');assert.deepEqual(toggleBold(s,0,6).bold,[])});
test('typing and deletion shift formatting without corrupting text',()=>{const s={text:'Сварка это',bold:[[0,6]]};assert.deepEqual(replaceNote(s,0,0,'Про ').bold,[[4,10]]);assert.deepEqual(replaceNote(s,2,4,'').bold,[[0,4]]);assert.equal(replaceNote(s,0,6,'').text,' это')});
test('formatting across paragraphs toggles off including newlines',()=>{assert.deepEqual(toggleBold({text:'one\ntwo',bold:[[0,3],[4,7]]},0,7).bold,[])});
test('legacy notes retain literal characters; formatted ranges round trip',()=>{const d=fresh();d.maps[0].nodes[0].note='**literal** <script> 😀';d.maps[0].nodes[0].noteBold=[[0,2],[13,21]];assert.deepEqual(validate(JSON.parse(JSON.stringify(d))),d);d.maps[0].nodes[0].noteBold=[[0,9999]];assert.throws(()=>validate(d))});
test('range edits preserve emoji offsets and list Markdown',()=>{const s={text:'😀 Сварка',bold:[[3,9]]};assert.equal(noteMarkdown(s.text,s.bold),'😀 **Сварка**');assert.equal(noteMarkdown('\t- Первый\n\t- Второй'), '  - Первый\n  - Второй')});
