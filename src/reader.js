import { diffChars } from 'diff';
import DOMPurify from 'dompurify';
import { Marked } from 'marked';
import katex from 'katex';

function mathExtension(name, level, pattern){
 return {
  name, level,
  start: text=>text.search(/\$|\\[([]/),
  tokenizer(text){
   const match=pattern.exec(text);
   if(match)return {type:name,raw:match[0],formula:match[1]??match[2]};
  },
  renderer(token){
   try{
    return katex.renderToString(token.formula,{output:'mathml',displayMode:level==='block',trust:false,maxExpand:100,maxSize:20})
     .replace(/<annotation\b[^>]*>[\s\S]*?<\/annotation>/g,'');
   }catch{
    return token.raw.replace(/[&<>]/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[character]));
   }
  }
 };
}
const marked=new Marked({extensions:[
 mathExtension('displayMath','block',/^(?:\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\])/),
 mathExtension('inlineMath','inline',/^(?:\$(?![\s$])((?:\\.|[^$\n\\]|\n(?![ \t]*\n))+?)\$(?![\d$])|\\\(([^\n]+?)\\\))/)
]});
export function initializeReader(){
if(!('speechSynthesis' in window)){document.querySelector('#hint').textContent='Speech synthesis is unavailable in this browser.';document.querySelector('#play').disabled=true;return ()=>{};}
const synth = window.speechSynthesis;
let uiLanguage = 'en';
const translations = {
 en: {all:'All languages', none:'No matching voices', characters:'characters', play:'Play', pause:'Pause', ready:'READY TO EDIT', reading:'READING', resume:'Press play to continue', hover:'', showCC:'Show captions', hideCC:'Hide captions'}
};
function tr(key){return translations[uiLanguage][key]}
const editor = document.querySelector('#editor'), reader = document.querySelector('#reader'), play = document.querySelector('#play'), voice = document.querySelector('#voice'), rate = document.querySelector('#rate'), progress = document.querySelector('#progress');
function updatePlayIcon(isPlaying){
 play.innerHTML=isPlaying
  ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>'
  : '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5a1 1 0 0 1 1.5-.86l11 6.5a1 1 0 0 1 0 1.72l-11 6.5A1 1 0 0 1 8 18.5z"/></svg>';
 play.setAttribute('aria-label',isPlaying?tr('pause'):tr('play'));
}
let fontSize=18;
try{fontSize=Math.max(14,Math.min(32,Number(localStorage.getItem('readingFontSize'))||18));}catch{}
function applyFontSize(){
 reader.style.fontSize=fontSize+'px';editor.style.fontSize=fontSize+'px';
 document.querySelector('#font-smaller').disabled=fontSize<=14;
 document.querySelector('#font-larger').disabled=fontSize>=32;
 try{localStorage.setItem('readingFontSize',String(fontSize));}catch{}
}
document.querySelector('#font-smaller').onclick=()=>{fontSize=Math.max(14,fontSize-2);applyFontSize();};
document.querySelector('#font-larger').onclick=()=>{fontSize=Math.min(32,fontSize+2);applyFontSize();};
applyFontSize();
const settingsButton=document.querySelector('#settings-toggle');
const settingsPanel=document.querySelector('#settings-panel');
function closeSettings(){settingsPanel.hidden=true;settingsButton.setAttribute('aria-expanded','false');}
settingsButton.onclick=()=>{settingsPanel.hidden=!settingsPanel.hidden;settingsButton.setAttribute('aria-expanded',String(!settingsPanel.hidden));};
document.querySelector('#settings-close').onclick=()=>{closeSettings();settingsButton.focus();};
const dismissSettings=event=>{if(!event.target.closest('.settings-wrap'))closeSettings();};
const escapeSettings=event=>{if(event.key==='Escape'&&!settingsPanel.hidden){closeSettings();settingsButton.focus();}};
document.addEventListener('pointerdown',dismissSettings);document.addEventListener('keydown',escapeSettings);
function applyTheme(theme){
 document.documentElement.dataset.theme=theme;
 for(const button of document.querySelectorAll('[data-theme-choice]'))button.setAttribute('aria-pressed',String(button.dataset.themeChoice===theme));
 try{localStorage.setItem('readerTheme',theme);}catch{}
}
for(const button of document.querySelectorAll('[data-theme-choice]'))button.onclick=()=>applyTheme(button.dataset.themeChoice);
let initialTheme='warm';try{const stored=localStorage.getItem('readerTheme');if(['dark','light','warm','calm','matrix'].includes(stored))initialTheme=stored;}catch{}
applyTheme(initialTheme);
const workspace=document.querySelector('main');
let readingWidth=1050;
try{readingWidth=Number(localStorage.getItem('readingWidth'))||1050;}catch{}
function applyReadingWidth(width){
 readingWidth=Math.max(480,Math.min(2400,width));
 workspace.style.maxWidth=readingWidth+'px';
 for(const grip of document.querySelectorAll('[data-resize-side]'))grip.setAttribute('aria-valuenow',String(Math.round(readingWidth)));
 try{localStorage.setItem('readingWidth',String(Math.round(readingWidth)));}catch{}
}
applyReadingWidth(readingWidth);
for(const grip of document.querySelectorAll('[data-resize-side]')){
 grip.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;event.preventDefault();grip.setPointerCapture(event.pointerId);
  const startX=event.clientX,startWidth=workspace.getBoundingClientRect().width;
  const direction=grip.dataset.resizeSide==='right'?1:-1;
  const move=event=>applyReadingWidth(Math.min(window.innerWidth,startWidth+(event.clientX-startX)*2*direction));
  const end=()=>{grip.removeEventListener('pointermove',move);grip.removeEventListener('pointerup',end);grip.removeEventListener('pointercancel',end);document.body.classList.remove('resizing-width');};
  document.body.classList.add('resizing-width');grip.addEventListener('pointermove',move);grip.addEventListener('pointerup',end);grip.addEventListener('pointercancel',end);
 });
 grip.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home'].includes(event.key))return;event.preventDefault();const direction=grip.dataset.resizeSide==='right'?1:-1;applyReadingWidth(event.key==='Home'?1050:readingWidth+(event.key==='ArrowRight'?40:-40)*direction);});
}
try{
 const savedSpeed=Number(localStorage.getItem('readingSpeed'));
 if(Number.isFinite(savedSpeed)&&savedSpeed>=Number(rate.min)&&savedSpeed<=Number(rate.max))rate.value=String(savedSpeed);
}catch{}
rate.addEventListener('input',()=>{try{localStorage.setItem('readingSpeed',rate.value);}catch{}});
let phraseMode = true;
let paused=false;
let scrollMode='continuous';
try{if(localStorage.getItem('scrollMode')==='paginated')scrollMode='paginated';}catch{}
function setScrollMode(mode){
 scrollMode=mode;
 for(const button of document.querySelectorAll('[data-scroll-mode]'))button.setAttribute('aria-pressed',String(button.dataset.scrollMode===mode));
 try{localStorage.setItem('scrollMode',mode);}catch{}
}
for(const button of document.querySelectorAll('[data-scroll-mode]'))button.onclick=()=>setScrollMode(button.dataset.scrollMode);
setScrollMode(scrollMode);
const flowMode=true;
let flowFrame=0;
let sentenceClickTimer=0;
let flowResumeTimer=0;
let manualScrollUntil=0;
function deferFlow(){
 manualScrollUntil=Date.now()+2000;
 clearTimeout(flowResumeTimer);
 flowResumeTimer=setTimeout(()=>{manualScrollUntil=0;if(playing&&flowMode)centerReadingLine();},2000);
}
reader.addEventListener('wheel',deferFlow,{passive:true});
reader.addEventListener('touchmove',deferFlow,{passive:true});
reader.addEventListener('pointerdown',deferFlow);
reader.addEventListener('keydown',event=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key))deferFlow();});
reader.tabIndex=0;
let hoveredSentence=-1;
let hoverStart=-1,hoverEnd=-1;
function clearSentenceHover(){
 for(const item of markdownWords)item.span.classList.remove('sentence-hover');
 hoveredSentence=-1;hoverStart=-1;hoverEnd=-1;
}
reader.addEventListener('pointerover',event=>{
 const target=event.target.closest('.sentence');
 const token=markdownWords.find(item=>item.span===target);
 if(!token){clearSentenceHover();return;}
 const sentence=sentences[token.index];
 const bounds=phraseMode?phraseAt(sentence.text,token.start-sentence.start):{start:0,end:sentence.text.length};
 const start=sentence.start+bounds.start,end=sentence.start+bounds.end;
 if(hoveredSentence===token.index&&hoverStart===start&&hoverEnd===end)return;
 clearSentenceHover();hoveredSentence=token.index;hoverStart=start;hoverEnd=end;
 for(const item of markdownWords)if(item.index===hoveredSentence&&item.start<end&&item.end>start)item.span.classList.add('sentence-hover');
});
reader.addEventListener('pointerleave',clearSentenceHover);

reader.addEventListener('dblclick',event=>{
 clearTimeout(sentenceClickTimer);
 event.preventDefault();
 const sentence=event.target.closest('.sentence');
 if(!sentence)return;
 const sentenceIndex=Number(sentence.dataset.index);
 const caret=document.caretPositionFromPoint?.(event.clientX,event.clientY);
 const legacy=!caret&&document.caretRangeFromPoint?.(event.clientX,event.clientY);
 const node=caret?.offsetNode||legacy?.startContainer;
 const localOffset=caret?.offset??legacy?.startOffset??0;
 const clickedWord=markdownWords.find(item=>item.span===sentence);
 let plainPosition=clickedWord?.start??sentences[sentenceIndex]?.start??0;
 if(node&&sentence.contains(node)){
  const range=document.createRange();range.selectNodeContents(sentence);range.setEnd(node,localOffset);plainPosition+=range.toString().length;
 }
 const raw=editor.value;
 const plain=getReadingText();
 const selectionStart=clickedWord?.start??plainPosition;
 const selectionEnd=clickedWord?.end??plainPosition;
 const sourceMap=[];let rawOffset=0,plainOffset=0;
 for(const part of diffChars(raw,plain)){
  if(part.removed){rawOffset+=part.value.length;continue;}
  if(part.added){for(let i=0;i<part.value.length;i++)sourceMap[plainOffset++]=rawOffset;continue;}
  for(let i=0;i<part.value.length;i++)sourceMap[plainOffset++]=rawOffset++;
 }
 sourceMap[plain.length]=raw.length;
 const rawStart=sourceMap[selectionStart]??0;
 const rawEnd=selectionEnd>selectionStart?(sourceMap[selectionEnd-1]??rawStart)+1:rawStart;
 stopAudio();playing=false;updatePlayIcon(false);play.title=tr('play');
 reader.hidden=true;editor.hidden=false;updateEditLabel();editor.focus();
 editor.setSelectionRange(rawStart,rawEnd);savedCursor=rawStart;
 // Measure the raw Markdown caret using the textarea's exact wrapping geometry.
 const mirror=document.createElement('div');
 const styles=getComputedStyle(editor);
 for(const property of ['font','lineHeight','letterSpacing','padding','border','boxSizing','tabSize','wordBreak','overflowWrap'])mirror.style[property]=styles[property];
 Object.assign(mirror.style,{position:'fixed',visibility:'hidden',width:editor.clientWidth+'px',whiteSpace:'pre-wrap',overflowWrap:'break-word'});
 mirror.textContent=raw.slice(0,rawStart);
 const marker=document.createElement('span');marker.textContent=raw.slice(rawStart,Math.max(rawStart+1,rawEnd))||' ';mirror.append(marker);document.body.append(mirror);
 const caretTop=marker.getBoundingClientRect().top-mirror.getBoundingClientRect().top;
 editor.scrollTop=Math.max(0,caretTop-editor.clientHeight*.3);
 mirror.remove();
 document.querySelector('#hint').textContent="Word selected for editing. Press Done when finished.";

});
let voices = [], sentences = [], index = 0, offset = 0, playing = false, generation = 0, changed = false, savedCursor = 0;
editor.value = 'Welcome to your reading space.\n\nPaste your text here, choose a voice, and press play. While listening, click a sentence to start reading from there.\n\nEvery story deserves to be heard.';
const languageFilter=document.querySelector('#language-filter');
const regionNames = new Intl.DisplayNames(['en'], {type:'region'});
const languageNames = new Intl.DisplayNames(['en'], {type:'language'});
function displayLocale(locale){try{const parsed=new Intl.Locale(locale);const language=languageNames.of(parsed.language)||parsed.language;return parsed.region ? `${regionNames.of(parsed.region) || parsed.region} — ${language}` : language}catch{return locale}}

function renderVoiceOptions(){
 const selected=voice.value;
 voice.replaceChildren();
 voices.forEach((v,i)=>{if(languageFilter.value&&v.lang.split('-')[0].toLowerCase()!==languageFilter.value)return;voice.add(new Option(v.name+' ('+displayLocale(v.lang)+')',String(i)))});
 if([...voice.options].some(option=>option.value===selected)) voice.value=selected;
 if(!voice.options.length){const option=new Option(tr('none'),'');option.disabled=true;option.selected=true;voice.add(option)}
}
function updateVoices(){
 const previousLanguage=languageFilter.value;
 const selected=voice.value===''?null:voices[Number(voice.value)];
 const selectedURI=selected?.voiceURI||localStorage.getItem('chosenVoice');
 voices=synth.getVoices().filter(voice=>/^(en|vi)(-|$)/i.test(voice.lang)).sort((a,b)=>Number(b.lang.startsWith('vi'))-Number(a.lang.startsWith('vi'))||a.name.localeCompare(b.name));
 languageFilter.replaceChildren(new Option(tr('all'),''));
 for(const [code,label] of [['en','English'],['vi','Vietnamese']]){
  if(voices.some(voice=>voice.lang.split('-')[0].toLowerCase()===code)){
   languageFilter.add(new Option(label,code));
  }
 }
 languageFilter.value=previousLanguage;
 renderVoiceOptions();
 const saved=voices.findIndex(v=>v.voiceURI===selectedURI);
 if(saved>=0&&[...voice.options].some(option=>option.value===String(saved)))voice.value=String(saved);
}
for(const filter of [languageFilter])filter.addEventListener('change',()=>{renderVoiceOptions();if(playing){stopAudio();speak()}});
voice.addEventListener('change',()=>{const selected=voice.value===''?null:voices[Number(voice.value)];if(selected){localStorage.setItem('chosenVoice',selected.voiceURI);document.querySelector('#hint').textContent=uiLanguage==='vi'?'Đã chọn: '+selected.name:'Selected: '+selected.name}});
document.querySelector('#preview-voice').addEventListener('click',()=>{const selected=voice.value===''?null:voices[Number(voice.value)];if(!selected)return;if(playing)finish();else stopAudio();const u=new SpeechSynthesisUtterance(selected.lang.toLowerCase().startsWith('vi')?'Xin chào, đây là giọng đọc của tôi.':'Hello, this is a preview of my voice.');u.voice=selected;u.lang=selected.lang;u.onerror=()=>showVoiceError();synth.speak(u)});
updateVoices();if(synth)synth.onvoiceschanged=updateVoices;
let markdownSource=null;
let readingText='';
let formatRanges=[];
let markdownDocument=null;
function getReadingText(){
 if(markdownSource===editor.value)return readingText;
 markdownSource=editor.value;readingText='';formatRanges=[];
 const parsed=new DOMParser().parseFromString(DOMPurify.sanitize(marked.parse(editor.value,{breaks:true,gfm:true})),'text/html');
 function visit(node,style={}){
  if(node.nodeType===3){const start=readingText.length;node.parentElement.dataset.mdStart ??= String(start);readingText+=node.textContent;if(style.bold||style.italic||style.code)formatRanges.push({start,end:readingText.length,...style});return;}
  if(node.nodeType!==1)return;
  if(['SCRIPT','STYLE','IFRAME'].includes(node.tagName))return;
  if(node.tagName==='BR'){readingText+='\n';return;}
  const next={...style,bold:style.bold||['STRONG','B','H1','H2','H3','H4'].includes(node.tagName),italic:style.italic||['EM','I'].includes(node.tagName),code:style.code||node.tagName==='CODE'};
  for(const child of node.childNodes)visit(child,next);
  if(['P','DIV','LI','H1','H2','H3','H4','BLOCKQUOTE','PRE','TR','TD','TH'].includes(node.tagName)&&!readingText.endsWith('\n'))readingText+='\n';
 }
 for(const node of parsed.body.childNodes)visit(node);
 markdownDocument=parsed.body;
 return readingText;
}
function applyFormatting(element,base){
 const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);const nodes=[];let node,pos=base;
 while((node=walker.nextNode())){nodes.push({node,start:pos,end:pos+node.length});pos+=node.length;}
 for(const item of nodes){const matches=formatRanges.filter(range=>range.start<item.end&&range.end>item.start);if(!matches.length)continue;
  const points=[...new Set([item.start,item.end,...matches.flatMap(range=>[Math.max(item.start,range.start),Math.min(item.end,range.end)])])].sort((a,b)=>a-b);
  const fragment=document.createDocumentFragment();for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1];const text=item.node.textContent.slice(a-item.start,b-item.start);const styles=matches.filter(range=>range.start<=a&&range.end>=b);const span=document.createElement('span');span.textContent=text;if(styles.some(style=>style.bold))span.style.fontWeight='700';if(styles.some(style=>style.italic))span.style.fontStyle='italic';if(styles.some(style=>style.code))span.className='markdown-code';fragment.append(span);}item.node.replaceWith(fragment);
 }
}
function split(){
 const text=getReadingText();sentences=[];
 const re=/[^\n]+(?:\n|$)/g;let line;
 while((line=re.exec(text))){
  const content=line[0].replace(/\n$/,'');if(!content.trim())continue;
  let start=0;
  for(const boundary of content.matchAll(/[.!?]+(?=\s|$)/g)){
   const end=boundary.index+boundary[0].length;
   const part=content.slice(start,end);
   if(part.trim())sentences.push({text:part,start:line.index+start});
   start=end;
  }
  const remainder=content.slice(start);
  if(remainder.trim())sentences.push({text:remainder,start:line.index+start});
 }
}
function phraseAt(text, position){
 const locale=voices[Number(voice.value)]?.lang || undefined;
 let words;
 try { words=Array.from(new Intl.Segmenter(locale,{granularity:'word'}).segment(text)).filter(part=>part.isWordLike).map(part=>({start:part.index,end:part.index+part.segment.length})); }
 catch { words=Array.from(text.matchAll(/\S+/g),match=>({start:match.index,end:match.index+match[0].length})); }
 if(!words.length)return {start:0,end:text.length};
 const groups=[];let groupStart=0;
 for(let i=1;i<=words.length;i++){
  const gap=i<words.length?text.slice(words[i-1].end,words[i].start):'';
  if(i===words.length||i-groupStart>=4||/[,;:，；：—–]/.test(gap)){
   groups.push({start:words[groupStart].start,end:words[i-1].end});groupStart=i;
  }
 }
 return groups.find(group=>position<group.end)||groups[groups.length-1];
}
let renderedText = null;
let sentenceNodes = [];
let activeSentence = -1;
let activeWordLength = 0;
let markdownWords=[];
function render(wordStart=offset,wordLength=activeWordLength){
 activeWordLength=wordLength;const text=getReadingText();
 if(renderedText!==text||reader.dataset.source!==editor.value){
  reader.replaceChildren(...Array.from(markdownDocument.childNodes,node=>node.cloneNode(true)));
  markdownWords=[];sentenceNodes=[];
  const walker=document.createTreeWalker(reader,NodeFilter.SHOW_TEXT);const leaves=[];let node;
  while((node=walker.nextNode())){
   const math=node.parentElement.closest('math');
   if(!math||leaves.at(-1)!==math)leaves.push(math||node);
  }
  let cursor=0;
  for(const leaf of leaves){
   const start=text.indexOf(leaf.textContent,cursor);if(start<0)continue;cursor=start+leaf.textContent.length;
   if(leaf.nodeType===1){
    const i=sentences.findIndex(sentence=>start>=sentence.start&&start<sentence.start+sentence.text.length);
    if(i>=0){
     const span=document.createElement('span');
     span.className='sentence';
     span.dataset.index=i;
     leaf.replaceWith(span);
     span.append(leaf);
     markdownWords.push({span,start,end:cursor,index:i});
     sentenceNodes[i]??=span;
    }
    continue;
   }
   const fragment=document.createDocumentFragment();
   for(const match of leaf.textContent.matchAll(/\s+|[^\s]+/g)){
    const position=start+match.index;
    const i=sentences.findIndex(sentence=>position>=sentence.start&&position<sentence.start+sentence.text.length);
    if(i<0){fragment.append(document.createTextNode(match[0]));continue;}
    const span=document.createElement('span');span.className='sentence';span.dataset.index=i;span.textContent=match[0];
    markdownWords.push({span,start:position,end:position+match[0].length,index:i});sentenceNodes[i]??=span;fragment.append(span);
   }
   leaf.replaceWith(fragment);
  }
  renderedText=text;reader.dataset.source=editor.value;
 }
 const sentence=sentences[index];
 const phrase=sentence&&phraseMode?phraseAt(sentence.text,Math.max(0,wordStart)):null;
 let wordMarkerPlaced=false;
 for(const item of markdownWords){
  const current=item.index===index;
  const local=item.start-(sentence?.start||0);
  const inPhrase=current&&phrase&&local<phrase.end&&item.end>sentence.start+phrase.start;
  const inWord=current&&item.span.textContent.trim().length>0&&wordLength>0&&local<wordStart+wordLength&&item.end>(sentence.start+wordStart);
  item.span.className='sentence'+(current?' current':'')+(phraseMode?' phrase-mode':'')+(inPhrase?' phrase-highlight':'')+(inWord?' word':'')+(inWord&&!wordMarkerPlaced?' word-start':'')+(item.index===hoveredSentence&&item.start<hoverEnd&&item.end>hoverStart?' sentence-hover':'');
  if(inWord)wordMarkerPlaced=true;
 }
 if(flowMode){cancelAnimationFrame(flowFrame);flowFrame=requestAnimationFrame(centerReadingLine);}
 const current=sentences[index];const caption=document.querySelector('#caption');
 if(current){
  caption.replaceChildren();
  const bounds=phraseMode?phraseAt(current.text,Math.max(0,wordStart)):{start:0,end:current.text.length};
  const start=Math.max(bounds.start,Math.max(0,wordStart));
  const end=Math.min(bounds.end,start+wordLength);
  caption.append(document.createTextNode(current.text.slice(bounds.start,start)));
  if(end>start){const word=document.createElement('span');word.className='caption-word';word.textContent=current.text.slice(start,end);caption.append(word);}
  caption.append(document.createTextNode(current.text.slice(end,bounds.end)));
 }
 updateProgress();
}

function speechRate(){return Math.max(0.1,Math.min(10,Number(rate.value)/150));}
function totalSeconds(){return getReadingText().length/(13*speechRate())}function position(){if(sentences.length&&index===sentences.length-1&&offset>=sentences[index].text.length)return getReadingText().length;return sentences[index] ? sentences[index].start+offset : 0}function time(n){n=Math.max(0,Math.round(n));return `${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`}function updateProgress(){const len=getReadingText().length;progress.value=len?position()/len*1000:0;document.querySelector('#elapsed').textContent=time(totalSeconds()*progress.value/1000);document.querySelector('#duration').textContent=time(totalSeconds());document.querySelector('#count').textContent=`${len} ${tr('characters')}`}
function speak(){
 if(!playing||!sentences[index]){finish();return;}
 const token=++generation;
 const text=getReadingText();
 const start=sentences[index].start+offset;
 // Prefer a sentence boundary, while batching short lines into one request.
 const limit=Math.min(text.length,start+240);
 let end=limit;
 for(let next=index;next<sentences.length;next++){
  const sentence=sentences[next];
  const boundary=sentence.start+sentence.text.length;
  if(boundary>limit)break;
  if(boundary-start>=120||next===sentences.length-1){end=boundary;break;}
 }
 if(end===limit&&limit<text.length&&/\S/.test(text[limit])){
  const space=text.slice(start,limit).search(/\s+\S*$/);
  if(space>0)end=start+space;
 }
 const batch=text.slice(start,end).replace(/\s/g,' ');
 const utterance=new SpeechSynthesisUtterance(batch);
 utterance.voice=voice.value===''?null:voices[Number(voice.value)]||null;
 utterance.lang=utterance.voice?.lang||languageFilter.value||'vi-VN';
 utterance.rate=speechRate();

 function showPosition(position){
  while(index+1<sentences.length&&position>=sentences[index].start+sentences[index].text.length)index++;
  offset=Math.max(0,position-sentences[index].start);
  const word=sentences[index].text.slice(offset).match(/^\S+/);
  render(offset,word?.[0].length||0);
 }
 utterance.onboundary=event=>{
  if(token!==generation||!playing||event.name!=='word')return;
  const word=batch.slice(event.charIndex).search(/\S/);
  if(word>=0)showPosition(start+event.charIndex+word);
 };
 utterance.onend=()=>{
  if(token!==generation||(!playing&&!paused))return;
  while(index<sentences.length&&end>=sentences[index].start+sentences[index].text.length)index++;
  offset=index<sentences.length?Math.max(0,end-sentences[index].start):0;
  if(index===sentences.length){finish();return;}
  if(paused){paused=false;return;}
  speak();
 };
 utterance.onerror=()=>{if(token===generation){finish();showVoiceError();}};
 const firstWord=batch.search(/\S/);
 if(firstWord<0){utterance.onend();return;}
 showPosition(start+firstWord);
 synth.speak(utterance);
}
function stopAudio(){generation++;paused=false;synth.cancel();synth.resume()}
function showVoiceError(){document.querySelector('#hint').textContent="This voice could not play. Try another voice and check your connection."}function finish(){stopAudio();paused=false;playing=false;updatePlayIcon(false);play.title=tr('play');reader.hidden=false;editor.hidden=true;document.querySelector('#mode').textContent="Edit text";document.querySelector('#hint').textContent=tr('resume');if(index>=sentences.length){index=Math.max(0,sentences.length-1);offset=sentences[index]?.text.length||0;}updateEditLabel();updateProgress()}
function start(){if(!paused&&sentences.length&&index===sentences.length-1&&offset>=sentences[index].text.length){index=0;offset=0;}if(paused){paused=false;playing=true;synth.resume();updatePlayIcon(true);play.title=tr('pause');return;}stopAudio();split();if(!sentences.length)return;if(changed){index=Math.max(0,sentences.findIndex((s,i)=>savedCursor>=s.start && (i===sentences.length-1||savedCursor<sentences[i+1].start)));offset=0;changed=false}index=Math.min(index,sentences.length-1);playing=true;const savedScroll=editor.scrollTop;editor.hidden=true;reader.hidden=false;reader.scrollTop=savedScroll;updatePlayIcon(true);play.title=tr('pause');document.querySelector('#mode').textContent="Edit text";document.querySelector('#hint').textContent=tr('hover');updateEditLabel();speak()}
function pauseReading(){
 synth.pause();paused=true;playing=false;updatePlayIcon(false);play.title=tr('play');
}
play.onclick=()=>playing?pauseReading():start();
function updateEditLabel(){
 const editing=!editor.hidden;
 document.querySelector('#mode').textContent=editing?("Done"):("Edit text");
 document.querySelector('#edit-text').setAttribute('aria-label',document.querySelector('#mode').textContent);
}
document.querySelector('#edit-text').onclick=()=>{
 if(!editor.hidden){
  const scroll=editor.scrollTop;
  stopAudio();playing=false;paused=false;updatePlayIcon(false);play.title=tr('play');
  split();
  if(changed){index=0;offset=0;activeWordLength=0;changed=false;}
  if(index>=sentences.length){index=0;offset=0;}
  editor.hidden=true;reader.hidden=false;render();reader.scrollTop=scroll;
 }else{
  const scroll=reader.scrollTop;stopAudio();playing=false;updatePlayIcon(false);play.title=tr('play');reader.hidden=true;editor.hidden=false;editor.scrollTop=scroll;editor.focus();
 }
 updateEditLabel();
};editor.addEventListener('input',()=>{changed=true;savedCursor=editor.selectionStart;updateProgress()});
editor.addEventListener('paste',()=>{
 stopAudio();
 index=0;offset=0;activeWordLength=0;savedCursor=0;changed=false;sentences=[];renderedText=null;
 requestAnimationFrame(()=>{
  index=0;offset=0;savedCursor=0;changed=false;
  editor.scrollTop=0;reader.scrollTop=0;
  split();updateProgress();
  document.querySelector('#caption').textContent="Press play to start listening.";
 });
});editor.addEventListener('click',()=>{savedCursor=editor.selectionStart});reader.addEventListener('click',e=>{
 if(e.detail>1){clearTimeout(sentenceClickTimer);return;}
 const target=e.target.closest('.sentence');if(!target)return;
 const clickedIndex=Number(target.dataset.index);
 const clickedToken=markdownWords.find(item=>item.span===target);
 if(!clickedToken)return;
 const clickedOffset=phraseMode?phraseAt(sentences[clickedIndex].text,Math.max(0,clickedToken.start-sentences[clickedIndex].start)).start:0;
 clearTimeout(sentenceClickTimer);
 sentenceClickTimer=setTimeout(()=>{
  manualScrollUntil=0;clearTimeout(flowResumeTimer);stopAudio();playing=true;updatePlayIcon(true);play.title=tr('pause');index=clickedIndex;offset=clickedOffset;activeWordLength=0;speak();
 },240);
});
function seek(fraction, preview=false){split();const target=Math.max(0,Math.min(getReadingText().length-1,Math.round(fraction*getReadingText().length)));let found=sentences.findIndex((s,i)=>target>=s.start&&(i===sentences.length-1||target<sentences[i+1].start));index=Math.max(0,found);offset=Math.max(0,target-(sentences[index]?.start||0));const txt=sentences[index]?.text||'';while(offset>0 && /\S/.test(txt[offset-1]))offset--;if(preview){editor.hidden=true;reader.hidden=false;render(offset,(txt.slice(offset).match(/^\S+/)||[''])[0].length);return;}if(playing){stopAudio();speak()}else{reader.hidden=true;editor.hidden=false;updateProgress()}}
let scrubbing=false;
progress.addEventListener('input',()=>{if(!scrubbing){scrubbing=true;stopAudio();}seek(Number(progress.value)/1000,true);});
progress.addEventListener('change',()=>{scrubbing=false;seek(Number(progress.value)/1000);});for(const el of [voice,rate])el.addEventListener('change',()=>{if(playing){stopAudio();speak()}else updateProgress()});updateProgress();

const ccButton=document.querySelector('#cc');const captions=document.querySelector('#captions');function setCaptions(visible){captions.hidden=!visible;ccButton.setAttribute('aria-pressed',String(visible));ccButton.setAttribute('aria-label',visible?tr('hideCC'):tr('showCC'));ccButton.title=visible?tr('hideCC'):tr('showCC');document.body.classList.toggle('captions-open',visible)}ccButton.addEventListener('click',()=>setCaptions(captions.hidden));document.querySelector('#closecc').addEventListener('click',()=>setCaptions(false));

function setLanguage(){
 uiLanguage='en';document.documentElement.lang='en';updatePlayIcon(playing);
 
 document.querySelector('#settings-title').textContent="Settings";document.querySelector('#theme-label').textContent="Color theme";settingsButton.title="Settings";settingsButton.setAttribute('aria-label',settingsButton.title);
 for(const [id,label] of [['font-smaller',"Decrease text size"],['font-larger',"Increase text size"]]){const button=document.getElementById(id);button.title=label;button.setAttribute('aria-label',label);}
 const labels=document.querySelectorAll('.voice-inline label');labels[0].firstChild.nodeValue="Language";labels[1].firstChild.nodeValue="Voice";
 document.querySelector('#preview-voice').textContent="Preview";document.querySelector('#preview-voice').title="Preview voice";
 play.title=playing?tr('pause'):tr('play');
 voice.setAttribute('aria-label',"Select voice");rate.setAttribute('aria-label',"Reading speed in words per minute");progress.setAttribute('aria-label',"Reading progress");
 
 document.querySelector('#mode').textContent="Edit text";document.querySelector('#hint').textContent=playing?tr('hover'):tr('resume');editor.placeholder="Type or paste your text here...";
 document.querySelector('#captions').setAttribute('aria-label',"Captions");document.querySelector('#closecc').setAttribute('aria-label',"Close captions");if(!sentences.length)document.querySelector('#caption').textContent="Press play to start listening.";setCaptions(!captions.hidden);
 updateEditLabel();
 const all=languageFilter.options[0];if(all)all.textContent=tr('all');if(voice.options.length===1&&voice.options[0].disabled)voice.options[0].textContent=tr('none');updateProgress();
}
updateEditLabel();
setLanguage('en');

const phraseToggle=document.querySelector('#phrase-toggle');phraseToggle.addEventListener('click',()=>{phraseMode=!phraseMode;clearSentenceHover();phraseToggle.setAttribute('aria-pressed',String(phraseMode));if(playing||scrubbing)render(offset,activeWordLength);});

function updateSpeedLabel(){document.querySelector('#speed-value').textContent=rate.value+' WPM · '+(Number(rate.value)/150).toFixed(2)+'×'+(Number(rate.value)>1500?' (audio max 10×)':'');}rate.addEventListener('input',updateSpeedLabel);updateSpeedLabel();


function centerReadingLine(){
 if(!flowMode||reader.hidden||Date.now()<manualScrollUntil)return;
 const sentence=reader.querySelector('.word')||sentenceNodes[index];if(!sentence)return;
 const walker=document.createTreeWalker(sentence,NodeFilter.SHOW_TEXT);
 let node,remaining=0,rect;
 while((node=walker.nextNode())){
  if(remaining<node.length){const range=document.createRange();range.setStart(node,remaining);range.setEnd(node,Math.min(node.length,remaining+1));rect=range.getBoundingClientRect();break;}
  remaining-=node.length;
 }
 if(!rect)return;
 const bounds=reader.getBoundingClientRect();
 const styles=getComputedStyle(reader);
 const lineHeight=parseFloat(styles.lineHeight)||parseFloat(styles.fontSize)*1.95;
 if(scrollMode==='paginated'){
  const visibleTop=bounds.top+parseFloat(styles.paddingTop);
  const visibleBottom=bounds.bottom-parseFloat(styles.paddingBottom);
  if(rect.bottom>visibleBottom||rect.top<visibleTop){
   reader.scrollTo({top:reader.scrollTop+rect.top-visibleTop,behavior:'instant'});
  }
  return;
 }
 const target=bounds.top+parseFloat(styles.paddingTop)+lineHeight*1.5;
 const delta=rect.top+rect.height/2-target;
 if(Math.abs(delta)>lineHeight*.35){
  reader.scrollTo({top:reader.scrollTop+delta,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
}
document.body.classList.add('flow-enabled');

return ()=>{document.removeEventListener('pointerdown',dismissSettings);document.removeEventListener('keydown',escapeSettings);clearTimeout(sentenceClickTimer);clearTimeout(flowResumeTimer);cancelAnimationFrame(flowFrame);synth.cancel();synth.onvoiceschanged=null;};
}
