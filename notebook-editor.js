// Plain note text remains the source of truth; bold is a set of UTF-16 ranges.
export function mergeBold(ranges){const out=[];for(const [a,b] of ranges.filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0])){const last=out.at(-1);if(last&&a<=last[1])last[1]=Math.max(last[1],b);else out.push([a,b])}return out}
export function covered(ranges,a,b,text=''){if(b<=a)return false;let cursor=a;for(const [s,e] of ranges){while(cursor<b&&text[cursor]==='\n')cursor++;if(e<=cursor)continue;if(s>cursor)return false;cursor=Math.min(b,e);if(cursor===b)return true}while(cursor<b&&text[cursor]==='\n')cursor++;return cursor===b}
export function toggleBold(state,a,b){if(b<=a)return state;return{text:state.text,bold:covered(state.bold,a,b,state.text)?state.bold.flatMap(([s,e])=>e<=a||s>=b?[[s,e]]:[[s,Math.min(e,a)],[Math.max(s,b),e]].filter(([x,y])=>y>x)):mergeBold([...state.bold,[a,b]])}}
export function replaceNote(state,a,b,insert,inherit=false){const shift=insert.length-(b-a),ranges=[];for(const [s,e] of state.bold){if(s<a)ranges.push([s,Math.min(a,e)]);if(e>b)ranges.push([Math.max(s,b)+shift,e+shift])}if(inherit&&state.bold.some(([s,e])=>s<a&&e>=b))ranges.push([a,a+insert.length]);return{text:state.text.slice(0,a)+insert+state.text.slice(b),bold:mergeBold(ranges)}}
export function noteMarkdown(text,ranges=[]){let out='',at=0;for(const [a,b] of ranges){out+=text.slice(at,a)+'**'+text.slice(a,b)+'**';at=b}return(out+text.slice(at)).replace(/^\t- /gm,'  - ')}
export function createNoteEditor(el,{text='',bold=[],onChange=()=>{},onSelection=()=>{}}={}){
 const limit=20000;let state={text,bold:mergeBold(bold)},bookmark={a:0,b:0},positions=new Map(),history=[],future=[],pending=null,composing=false,groupAt=0;
 el.contentEditable='true';el.setAttribute('role','textbox');el.setAttribute('aria-multiline','true');el.spellcheck=true;
 function read(){let value='',ranges=[];positions=new Map();
  function inline(node,strong=false){const start=value.length;if(node.nodeType===3){value+=node.data;if(strong&&value.length>start)ranges.push([start,value.length]);positions.set(node,{start,text:true});return}
   if(node.nodeType!==1)return;const bounds=[value.length];if(node.tagName==='BR'){if(!(node.parentNode.childNodes.length===1))value+='\n';positions.set(node,{bounds:[start]});return}
   for(const child of node.childNodes){inline(child,strong||node.tagName==='STRONG'||node.tagName==='B');bounds.push(value.length)}positions.set(node,{bounds});
  }
  const bounds=[0];let first=true;for(const child of el.childNodes){if(!first&&['DIV','P'].includes(child.nodeName))value+='\n';inline(child);bounds.push(value.length);first=false}positions.set(el,{bounds});return{text:value,bold:mergeBold(ranges)};
 }
 function selection(){read();const s=getSelection();if(!s?.rangeCount||!el.contains(s.anchorNode)||!el.contains(s.focusNode))return bookmark;
  function index(node,offset){const p=positions.get(node);return p?.text?p.start+offset:p?.bounds?.[Math.min(offset,p.bounds.length-1)]??0}
  const x=index(s.anchorNode,s.anchorOffset),y=index(s.focusNode,s.focusOffset);return bookmark={a:Math.min(x,y),b:Math.max(x,y)};
 }
 function textRange(a,b){
  read();
  const range=new Range();
  let started=false;
  for(const [node,p] of positions){
   if(!p.text||p.start+node.length<=a)continue;
   if(!started){range.setStart(node,Math.max(0,a-p.start));started=true}
   if(p.start+node.length>=b){range.setEnd(node,b-p.start);return range}
  }
 }
 function caret(at){read();let target=null;for(const [node,p] of positions){if(p.text&&at>=p.start&&at<=p.start+node.length){target=[node,at-p.start];break}}
  if(!target){const lines=[...el.children];let start=0;for(const line of lines){const len=line.textContent.length;if(at<=start+len){target=[line,0];break}start+=len+1}target||=[el.lastChild||el,0]}
  const range=document.createRange();range.setStart(...target);range.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(range);bookmark={a:at,b:at};
 }
 function render(at=null){const scroll=el.scrollTop;el.replaceChildren();let start=0;
  for(const line of state.text.split('\n')){const div=document.createElement('div'),end=start+line.length;let at=start;
   for(const [a,b] of state.bold){const left=Math.max(a,start),right=Math.min(b,end);if(right<=left)continue;if(left>at)div.append(document.createTextNode(state.text.slice(at,left)));const strong=document.createElement('strong');strong.textContent=state.text.slice(left,right);div.append(strong);at=right}
   if(at<end)div.append(document.createTextNode(state.text.slice(at,end)));if(!div.childNodes.length)div.append(document.createElement('br'));el.append(div);start=end+1;
  }
  el.dataset.empty=String(!state.text);if(at!==null)caret(at);el.scrollTop=scroll;
 }
 function snapshot(){return{state:structuredClone(state),selection:{...selection()}}}
 function remember(before,group=false){const now=performance.now();if(!group||now-groupAt>750||!history.length)history.push(before);if(history.length>40)history.shift();groupAt=group?now:0;future=[]}
 function changed(){el.dataset.empty=String(!state.text);onChange(structuredClone(state));onSelection(covered(state.bold,bookmark.a,bookmark.b,state.text))}
 function apply(next,at,record=true){if(next.text.length>limit)return false;if(record)remember(snapshot());state=next;render(at);changed();return true}
 function edit(insert,a=selection().a,b=selection().b,inherit=false){return apply(replaceNote(state,a,b,insert,inherit),a+insert.length)}
 function undo(redo=false){const from=redo?future:history,to=redo?history:future;if(!from.length)return;to.push(snapshot());const item=from.pop();state=item.state;render(item.selection.b);changed();groupAt=0}
 function before(event){if(composing||event.isComposing)return;
  const type=event.inputType,{a,b}=selection(),lineStart=state.text.lastIndexOf('\n',a-1)+1,prefix=state.text.slice(lineStart,a);
  if(type==='historyUndo'||type==='historyRedo'){event.preventDefault();undo(type==='historyRedo');return}
  if(type==='insertParagraph'||type==='insertLineBreak'||(type==='insertText'&&event.data==='\n')){event.preventDefault();const list=prefix.match(/^(\t| +)- /);if(list&&prefix===list[0])edit('',lineStart,b);else edit('\n'+(list?list[0]:''),a,b);return}
  if(type==='insertText'&&event.data===' '&&a===b&&prefix==='-'){event.preventDefault();edit('\t- ',lineStart,b);return}
  if(type==='deleteContentBackward'&&a===b&&/^\t(?:- ?)?$/.test(prefix)){event.preventDefault();edit('',a-1,a);return}
  if(type==='insertText'&&state.text.length-(b-a)+(event.data?.length||0)>limit){event.preventDefault();return}
  pending={before:snapshot(),group:type==='insertText'};
 }
 el.addEventListener('beforeinput',before);
 el.addEventListener('input',()=>{if(composing)return;const before=pending?.before||snapshot(),next=read();if(next.text.length>limit){render(bookmark.b);pending=null;return}if(JSON.stringify(next)!==JSON.stringify(state)){remember(before,pending?.group);state=next;const pos=selection(),start=state.text.lastIndexOf('\n',pos.a-1)+1;if(pos.a===pos.b&&state.text.slice(start,pos.a)==='- '){state=replaceNote(state,start,pos.a,'\t- ');render(start+3)}changed()}pending=null});
 el.addEventListener('compositionstart',()=>{composing=true;pending={before:snapshot()}});el.addEventListener('compositionend',()=>{composing=false;el.dispatchEvent(new Event('input',{bubbles:true}))});
 el.addEventListener('paste',event=>{event.preventDefault();edit((event.clipboardData?.getData('text/plain')||'').replace(/\r\n?/g,'\n'),undefined,undefined,true)});
 el.addEventListener('drop',event=>{event.preventDefault();const text=event.dataTransfer?.getData('text/plain');if(text)edit(text.replace(/\r\n?/g,'\n'))});
 el.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='b'){event.preventDefault();boldSelection()}else if((event.ctrlKey||event.metaKey)&&['z','y'].includes(event.key.toLowerCase())){event.preventDefault();undo(event.shiftKey||event.key.toLowerCase()==='y')}});
 const selectionChanged=()=>{if(document.activeElement===el){const {a,b}=selection();onSelection(covered(state.bold,a,b,state.text))}};document.addEventListener('selectionchange',selectionChanged);
 function boldSelection(){const {a,b}=selection();if(a===b)return false;el.focus({preventScroll:true});apply(toggleBold(state,a,b),b);return true}
 render();Object.defineProperty(el,'value',{get:()=>read().text,set:value=>{state={text:String(value),bold:[]};render()}});
 return{textRange,get state(){return structuredClone(state)},bold: boldSelection,clear(){apply({text:'',bold:[]},0)},destroy(){document.removeEventListener('selectionchange',selectionChanged)},undo};
}
