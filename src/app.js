/* SangerLab UI, MIT. Inputs and results stay in memory in this browser. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const Core = globalThis.SangerCore;
  const Parser = globalThis.SangerAbif;
  const Review = globalThis.SangerReview;
  if(window.matchMedia('(max-width: 680px)').matches) $('view-count').value='30';
  const bundled = JSON.parse($('sanger-reference').textContent);
  const N = bundled.sequence.length;
  const canonical = bundled.sequence.slice(N - bundled.origin + 1) + bundled.sequence.slice(0, N - bundled.origin + 1);
  const colors = {};
  const chartPalettes = {
    light:{A:'#00843e',C:'#005ccc',G:'#151515',T:'#c31839',amb:'#654880',refLane:'#d9caff',sampleLane:'#ffffff',excluded:'#d4d4d4bb',diff:'#e6ddff',diffLane:'#bca5ff',selected:'#8b5cff35',label:'#393939',refLabel:'#2a165a',ink:'#111111',grid:'#b4b4b4',qLine:'#777777',unmapped:'#595959',qLow:'#c45300',qHigh:'#7042df',deletion:'#5c28c7',marker:'#b00056'},
    dark:{A:'#53f58b',C:'#6db9ff',G:'#f7f7f7',T:'#ff657d',amb:'#d9b5ff',refLane:'#39276c',sampleLane:'#35373b',excluded:'#55555ab8',diff:'#2a2145',diffLane:'#563b9a',selected:'#a684ff42',label:'#d6d6d9',refLabel:'#f5eaff',ink:'#ffffff',grid:'#56565e',qLine:'#a5a5ae',unmapped:'#b9b9bf',qLow:'#ff9a43',qHigh:'#a98aff',deletion:'#d2baff',marker:'#ff70a5'}
  };
  let palette=chartPalettes.light;
  function readPreference(key){try{return localStorage.getItem(key);}catch{return null;}}
  function savePreference(key,value){try{localStorage.setItem(key,value);}catch{}}
  let language='it';
  const t = value => globalThis.SangerI18n.translate(value,language);
  const locale = () => language==='en'?'en-US':'it-IT';
  const originals=new WeakMap();
  const literalNodes=new WeakSet();
  const originalAttributes=new WeakMap();
  const literalIds=new Set(['read-name','reference-name']);
  function localizeNode(node){
    if(!originals.has(node))originals.set(node,node.nodeValue);
    node.nodeValue=t(originals.get(node));
  }
  function localizeDocument(){
    const walker=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT);
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      if(literalNodes.has(node)||node.parentElement?.closest('script,style'))continue;
      localizeNode(node);
    }
    for(const e of document.querySelectorAll('[aria-label],[title],[placeholder]')){
      if(e.id==='theme-toggle')continue;
      let attrs=originalAttributes.get(e);if(!attrs){attrs={};originalAttributes.set(e,attrs);}
      for(const a of ['aria-label','title','placeholder'])if(e.hasAttribute(a)){
        if(!Object.hasOwn(attrs,a))attrs[a]=e.getAttribute(a);
        e.setAttribute(a,t(attrs[a]));
      }
    }
  }
  function setText(e,value,localized=true){
    const raw=String(value??'');const node=document.createTextNode(localized?t(raw):raw);
    originals.set(node,raw);if(!localized)literalNodes.add(node);e.replaceChildren(node);
  }
  function setLanguage(next){
    language=next==='en'?'en':'it';document.documentElement.lang=language;
    $('language-select').value=language;localizeDocument();
    if(state.reference)renderReferenceLabels();if(state.read)renderReadMetadata();
    // Refresh only the display. Never invalidate the analysis or alter the read.
    renderStats();if(state.read)refreshTrimLabel();if(state.result){renderResults();showAlignmentStatus();}refreshReadList();scheduleComparison();
    applyTheme(document.documentElement.dataset.theme==='dark'?'dark':'light');
    savePreference('sangerlab-language',language);
  }
  function applyTheme(theme){
    const dark=theme==='dark';document.documentElement.dataset.theme=dark?'dark':'light';
    palette=chartPalettes[dark?'dark':'light'];Object.assign(colors,{A:palette.A,C:palette.C,G:palette.G,T:palette.T,N:palette.amb,R:palette.amb,Y:palette.amb});
    const button=$('theme-toggle');button.setAttribute('aria-pressed',String(dark));button.setAttribute('aria-label',t(dark?'Attiva tema chiaro':'Attiva tema scuro'));button.title=button.getAttribute('aria-label');
    document.querySelector('meta[name="theme-color"]').content=dark?'#303236':'#ffffff';
    drawTrace();renderInspector();if(state.result)renderAlignment();
  }

  const state = {read:null,reference:null,origin:bundled.origin,result:null,trimMethod:'Mott',trimCutoff:0.01,autoEmpty:false,
    readHash:null,referenceHash:null,viewStart:0,selected:null,alignmentPage:0,worker:null,run:0,load:0,busy:false,mapping:new Map(),elapsed:null};
  const sessions=[];
  let activeSession=null, loading=false, referenceLoading=false;
  const savedFields=['read','readHash','result','trimMethod','trimCutoff','autoEmpty','viewStart','selected','alignmentPage','elapsed','analysisTrim'];
  const savedControls=['trim-start','trim-end','cutoff','orientation','view-count','jump-coordinate','jump-base'];
  function saveSession(){
    if(!activeSession)return;
    for(const k of savedFields)activeSession[k]=state[k];
    activeSession.mapping=new Map(state.mapping);
    activeSession.controls=Object.fromEntries(savedControls.map(k=>[k,$(k).value]));
  }
  function restoreSession(entry){
    if(!entry||entry===activeSession||!sessions.includes(entry))return;
    saveSession();invalidate();activeSession=entry;
    for(const k of savedFields)state[k]=entry[k];
    state.mapping=new Map(entry.mapping);
    for(const k of savedControls)$(k).value=entry.controls[k];
    $('trim-start').max=state.read.sequence.length;$('trim-end').max=state.read.sequence.length;
    text('read-name',state.read.fileName);renderReadMetadata();
    $('trace-empty').hidden=true;$('sample-group').value=entry.group;lastViewCount=Number($('view-count').value);
    if(state.result)renderResults();
    refreshTrimLabel();renderStats();toggleControls();drawTrace();renderInspector();
    if(state.result)showAlignmentStatus();else status(state.read.warnings.length?state.read.warnings.join(' '):'Lettura selezionata.',state.read.qualities?'':'error');text('jump-feedback','');refreshReadList();
  }
  const readSelectors=['read-select','trace-read-select','result-read-select'];
  function readStatus(entry){
    const result=entry===activeSession?state.result:entry.result;
    return result?(result.summary.accepted?'Allineato · da revisionare':'Non accettato'):'Da allineare';
  }
  function readLabel(entry){
    return `${sessions.indexOf(entry)+1}. ${entry.read.fileName}${entry.group?' · '+entry.group:''}`;
  }
  function refreshReadList(updateGroup=true){
    for(const id of readSelectors){
      const select=$(id);select.replaceChildren();
      sessions.forEach((entry,i)=>{const option=element('option');setText(option,`${readLabel(entry)} · ${t(readStatus(entry))}`,false);option.value=String(i);select.append(option);});
      if(activeSession)select.value=String(sessions.indexOf(activeSession));
    }
    $('read-workspace').hidden=!sessions.length;
    $('trace-read-picker').hidden=!sessions.length;
    $('result-read-picker').hidden=!sessions.length;
    if(updateGroup)$('sample-group').value=activeSession?.group||'';
  }
  const number = n => n === null || n === undefined ? '—' : Number(n).toLocaleString(locale());
  const text = (id,value) => { setText($(id),value,!literalIds.has(id)); };
  const element = (tag,content,className) => {const e=document.createElement(tag);if(content!==undefined)setText(e,content);if(className)e.className=className;return e;};
  function status(message,type='') { text('status',message); $('status').className='status'+(type?' '+type:''); }
  async function sha256(bytes) {
    if(!globalThis.crypto?.subtle) return null;
    try {const a=await crypto.subtle.digest('SHA-256',bytes);return [...new Uint8Array(a)].map(n=>n.toString(16).padStart(2,'0')).join('');} catch {return null;}
  }
  function region() {
    if(!state.read) throw new Error('Carica prima un cromatogramma.');
    const start=Number($('trim-start').value),end=Number($('trim-end').value);
    if(state.autoEmpty||!Number.isInteger(start)||!Number.isInteger(end)||start<1||end<start||end>state.read.sequence.length) throw new Error('Trimming non valido: indica prima e ultima base, incluse, fra 1 e '+state.read.sequence.length+'.');
    return {start:start-1,end,length:end-start+1};
  }
  function toggleControls() {
    const ready=!!state.read;const locked=state.busy||loading||referenceLoading;
    for(const id of ['trim-start','trim-end','reset-trim','jump-base','jump-button','prev-trace','next-trace','trace-slider']) $(id).disabled=!ready||locked;
    $('auto-trim').disabled=!ready||!state.read.qualities||locked;
    let valid=false;try {region();valid=true;} catch {}
    $('analyze').disabled=!ready||!state.read.qualities||!valid||locked;
    $('orientation').disabled=locked;$('cutoff').disabled=locked;
    for(const id of [...readSelectors,'sample-group','ab1-file','fasta-file','restore-reference'])$(id).disabled=locked;
    refreshReadList();
    $('remove-read').disabled=!activeSession||locked;
    $('jump-coordinate').disabled=!ready||locked;
    for(const option of $('jump-coordinate').options)if(option.value!=='ab1')option.disabled=!hasTraceAlignment();
    if(!hasTraceAlignment())$('jump-coordinate').value='ab1';
    syncJumpInput();renderReview();
  }
  function invalidate() {
    state.run++;if(state.worker){state.worker.terminate();state.worker=null;}
    state.busy=false;state.result=null;state.mapping.clear();state.elapsed=null;
    $('result-content').hidden=true;$('result-empty').hidden=false;
    text('alignment-state','Da allineare');$('alignment-state').className='pill';
    text('analyze','Allinea alla rCRS →');
    renderStats();toggleControls();drawTrace();renderInspector();
  }
  function setReference(reference) {
    if(reference.sequence.length!==N) throw new Error('Questa versione richiede la rCRS completa di '+number(N)+' posizioni, originale o ruotata.');
    const offset=(canonical+canonical).indexOf(reference.sequence);
    if(offset<0||offset>=N) throw new Error('Il FASTA non è una rotazione esatta di NC_012920.1. Non posso assegnare automaticamente coordinate rCRS affidabili. La reference precedente resta selezionata.');
    invalidate();state.reference=reference;state.origin=offset+1;
    for(const entry of sessions){entry.result=null;entry.mapping=new Map();entry.elapsed=null;entry.analysisTrim=null;entry.alignmentPage=0;entry.controls['jump-coordinate']='ab1';entry.controls['jump-base']=entry.selected===null?'1':String(entry.selected+1);}
    renderPairReview();
    state.referenceHash=null;
    const thisReference=reference;
    sha256(new TextEncoder().encode(reference.sequence)).then(hash=>{if(state.reference===thisReference)state.referenceHash=hash;});
    text('reference-name',reference.name);renderReferenceLabels();
  }
  function renderReferenceLabels(){
    text('reference-meta',number(N)+' posizioni · origine rCRS '+number(state.origin));
    const join=N-state.origin+1;
    text('coordinate-example',`Prima base FASTA → rCRS ${number(state.origin)}. `+(state.origin===1?'Il FASTA segue la numerazione canonica.':`Basi FASTA ${number(join)} e ${number(join+1)} → rCRS ${number(N)} e 1.`));
  }
  function trimAuto(announce=true) {
    if(!state.read?.qualities) return;
    const cutoff=Number($('cutoff').value);const trim=Core.mottTrim(state.read.qualities,cutoff);
    invalidate();state.trimMethod='Mott';state.trimCutoff=cutoff;state.autoEmpty=trim.empty;
    $('trim-start').value=trim.start+1;$('trim-end').value=trim.end;
    if(trim.empty)status('Nessun segmento ha un punteggio Mott positivo. Controlla le qualità; puoi impostare manualmente un intervallo per ispezionarlo.','error');
    else if(announce)status(`Trimming Mott p=${cutoff}: conservate le basi ${trim.start+1}–${trim.end}. Controlla i picchi e avvia l'allineamento.`);
    updateTrimInfo();
  }
  function refreshTrimLabel() {
    let r=null;try {r=region();} catch {}
    if(r)text('trim-info',`${number(r.length)} basi conservate · ${r.start} escluse a sinistra, ${state.read.sequence.length-r.end} a destra · ${state.trimMethod}`);
    else text('trim-info','Intervallo non valido o nessun segmento conservato.');
  }
  function updateTrimInfo(){refreshTrimLabel();renderStats();toggleControls();drawTrace();renderInspector();}
  async function loadReads(files) {
    if(loading||state.busy||referenceLoading)return;
    const batch=Array.from(files||[]);if(!batch.length)return;
    const total=sessions.reduce((sum,e)=>sum+e.fileSize,0)+batch.reduce((sum,f)=>sum+f.size,0);
    if(sessions.length+batch.length>20||total>64*1024*1024){status('Limite della sessione: 20 file AB1 e 64 MiB complessivi.','error');return;}
    loading=true;toggleControls();saveSession();const failures=[];const added=[];
    status('Lettura del file AB1 e delle qualità…','busy');
    try{
      for(const file of batch){
        try{
          const bytes=await file.arrayBuffer(),parsed=Parser.parseAb1(bytes,file.name),hash=await sha256(bytes);
          const cutoff=Number($('cutoff').value),trim=parsed.qualities?Core.mottTrim(parsed.qualities,cutoff):{start:0,end:parsed.sequence.length,empty:false};
          const entry={read:parsed,readHash:hash,fileSize:file.size,group:'',draft:Review.create(),result:null,trimMethod:parsed.qualities?'Mott':'manuale',trimCutoff:cutoff,autoEmpty:trim.empty,viewStart:Math.max(0,trim.start-6),selected:null,alignmentPage:0,elapsed:null,analysisTrim:null,mapping:new Map(),controls:{'trim-start':String(trim.start+1),'trim-end':String(trim.end),cutoff:String(cutoff),orientation:'auto','view-count':$('view-count').value,'jump-coordinate':'ab1','jump-base':'1'}};
          sessions.push(entry);added.push(entry);
        }catch(error){failures.push(file.name+': '+t(error.message));}
      }
      if(added.length){restoreSession(added[0]);if(state.read.warnings.length)status(state.read.warnings.join(' '),state.read.qualities?'':'error');else if(state.autoEmpty)status('Nessun segmento ha un punteggio Mott positivo. Controlla le qualità; puoi impostare manualmente un intervallo per ispezionarlo.','error');}
      if(failures.length)status(failures.join(' | '),'error');
    }finally{loading=false;refreshReadList();toggleControls();}
  }
  function removeActiveRead(){
    if(!activeSession||state.busy||loading||referenceLoading)return;
    const entry=activeSession,index=sessions.indexOf(entry);
    if(index<0)return;
    if(!window.confirm(t('Rimuovere questa lettura dalla sessione? Il suo trimming e allineamento andranno persi. Il file AB1 originale non verrà modificato.')+(entry.draft.history.length?'\n'+t('Anche le revisioni manuali di questa lettura andranno perse.'):'')+'\n\n'+entry.read.fileName))return;
    // Remove by entry identity, not filename: duplicate filenames are legal.
    sessions.splice(index,1);compareState.chosen.delete(entry);
    compareState.signature='';compareState.selected=null;
    activeSession=null; // Never save the removed entry when restoring a neighbour.
    clearTraceGesture();touchPoints.clear();pinch=null;suppressTap=false;wheelRemainder=0;lastWheelTime=-Infinity;
    for(const id of ['alignment-summary','alignment-diagnostics','result-warnings','variants-body','alignment-grid'])$(id).replaceChildren();
    $('alignment-diagnostics').hidden=true;text('variant-count',0);text('align-range','');
    if(sessions.length){
      restoreSession(sessions[Math.min(index,sessions.length-1)]);
      refreshComparison();return;
    }
    // Reset only the read workspace, leaving reference, theme and language intact.
    Object.assign(state,{read:null,readHash:null,trimMethod:'Mott',trimCutoff:Number($('cutoff').value),autoEmpty:false,viewStart:0,selected:null,alignmentPage:0,analysisTrim:null});
    for(const id of ['trim-start','trim-end']){$(id).value='1';$(id).max='1';}
    $('orientation').value='auto';$('jump-coordinate').value='ab1';$('trace-slider').max=1;$('trace-slider').value=0;
    $('trace-empty').hidden=false;
    setText($('read-name'),'Cromatogramma Sanger');text('read-meta','Apri il file originale prodotto dal sequenziatore.');
    text('trim-info','Il trimming sarà proposto al caricamento.');
    for(const [id,note] of [['length','basi chiamate nel file'],['trim','dopo il trimming'],['q','percentuale di basi con Q ≥ 20'],['map','disponibili dopo l’allineamento']]){text('stat-'+id,'—');text('stat-'+id+'-note',note);}
    text('trace-range','In attesa di un cromatogramma');text('slider-position','');text('jump-feedback','');
    text('trace-alignment-note','Reference e campione allineato disponibili dopo l’allineamento.');
    invalidate();refreshComparison();
    status('Lettura rimossa. Nessun cromatogramma caricato. Puoi aprire altri file AB1.');
  }
  function renderReadMetadata(){
    const parsed=state.read;
    text('read-meta',`${number(parsed.sequence.length)} basi · ${parsed.tags.baseCalls} / ${parsed.tags.qualities||'Phred assenti'} · 4 canali`);
  }
  function renderStats() {
    if(!state.read)return;
    text('stat-length',number(state.read.sequence.length));text('stat-length-note',`Phred ${state.read.qualities?'originali':'non disponibili'} · ${state.read.channelOrder}`);
    let r;try{r=region();}catch{text('stat-trim','—');text('stat-q','—');text('stat-map','—');return;}
    text('stat-trim',number(r.length));text('stat-trim-note',`basi AB1 ${r.start+1}–${r.end}`);
    if(state.read.qualities){const q=state.read.qualities.slice(r.start,r.end);text('stat-q',(100*q.filter(x=>x>=20).length/q.length).toLocaleString(locale(),{maximumFractionDigits:1})+'%');text('stat-q-note',`Q ≥ 20 · Q media ${(q.reduce((a,b)=>a+b,0)/q.length).toLocaleString(locale(),{maximumFractionDigits:1})}`);}
    else{text('stat-q','—');text('stat-q-note','Phred assenti nel file');}
    if(state.result){const s=state.result.summary;text('stat-map',`${number(s.rcrsStart)} → ${number(s.rcrsEnd)}`);text('stat-map-note',s.accepted?(s.wrapsRcrs?'attraversa 16.569 → 1':'nell’orientamento della reference'):'ipotesi non accettata: vedi avvisi');}
    else{text('stat-map','—');text('stat-map-note','disponibili dopo l’allineamento');}
  }
  // The viewport stays in original AB1 indices; only the display axis is reversed.
  // Acceptance controls scientific use, not inspection of a computed alignment.
  const hasTraceAlignment = () => Boolean(state.result?.summary.referenceSpan > 0 && state.mapping.size > 0);
  const traceReversed = () => hasTraceAlignment() && state.result.orientation==='reverse';
  function syncTraceControls() {
    if(!state.read)return;
    const count=Number($('view-count').value);const max=Math.max(0,state.read.sequence.length-count);
    state.viewStart=Math.max(0,Math.min(max,state.viewStart));
    const reverse=traceReversed();
    $('trace-slider').max=max;$('trace-slider').value=reverse?max-state.viewStart:state.viewStart;
    const end=Math.min(state.viewStart+count,state.read.sequence.length);
    text('trace-range',`Basi AB1 ${reverse?end:state.viewStart+1}–${reverse?state.viewStart+1:end} di ${number(state.read.sequence.length)}`);
    text('slider-position',`${reverse?end:state.viewStart+1} / ${state.read.sequence.length}`);
  }
  let plotGeometry=null;
  function drawTrace() {
    const rejected=Boolean(state.result && !state.result.summary.accepted);
    $('trace-provisional').hidden=!rejected;
    text('trace-provisional',hasTraceAlignment()?'Allineamento non accettato — visualizzazione provvisoria. Coordinate e differenze sono ipotesi da verificare sui picchi, non varianti confermate.':'Allineamento non accettato — nessuna regione della reference utilizzabile. È mostrata solo la traccia AB1 originale.');
    const canvas=$('trace-canvas'),draft=activeSession?.draft;
    const hasEdits=Boolean(state.result&&(draft?.bases.size||draft?.insertions.size)),dy=hasEdits?18:0;
    canvas.parentElement.classList.toggle('has-manual-edits',hasEdits);
    const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);
    if(rect.width<1)return;
    canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);
    const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);const w=rect.width,h=rect.height;ctx.clearRect(0,0,w,h);
    if(!state.read){plotGeometry=null;return;}
    syncTraceControls();const read=state.read,lo=state.viewStart,hi=Math.min(read.sequence.length,lo+Number($('view-count').value));
    const peaks=read.peakPositions,pad=hi-lo>1?(peaks[hi-1]-peaks[lo])/(hi-lo-1)/2:5;
    const sampleLo=Math.max(0,peaks[lo]-pad),sampleHi=Math.min(read.sampleCount-1,peaks[hi-1]+pad);
    const aligned=hasTraceAlignment(),reverse=traceReversed();
    const left=76,right=w-12,width=Math.max(1,right-left),scale=width/Math.max(1,sampleHi-sampleLo),x=s=>reverse?right-(s-sampleLo)*scale:left+(s-sampleLo)*scale;
    let minimum=0,maximum=1;
    for(const b of ['A','C','G','T'])for(let i=Math.floor(sampleLo);i<=Math.ceil(sampleHi);i++){const value=read.channels[b][i];if(value>maximum)maximum=value;if(value<minimum)minimum=value;}
    // A fixed, contrasting reference lane makes the aligned bases unmistakable.
    ctx.fillStyle=palette.refLane;ctx.fillRect(0,33,w,19);
    ctx.fillStyle=palette.sampleLane;ctx.fillRect(0,53,w,39+dy);
    let trim={start:0,end:0};try{trim=region();}catch{}
    for(let i=lo;i<hi;i++) {
      const x1=x(i? (peaks[i-1]+peaks[i])/2:sampleLo),x2=x(i+1<peaks.length?(peaks[i]+peaks[i+1])/2:sampleHi);
      const a=Math.min(x1,x2),b=Math.max(x1,x2);
      if(i<trim.start||i>=trim.end){ctx.fillStyle=palette.excluded;ctx.fillRect(Math.max(left,a),0,Math.min(right,b)-Math.max(left,a),h);}
      if(aligned&&['X','I','?'].includes(state.mapping.get(i)?.op)){ctx.fillStyle=palette.diff;ctx.fillRect(Math.max(left,a),0,Math.min(right,b)-Math.max(left,a),h);ctx.fillStyle=palette.diffLane;ctx.fillRect(Math.max(left,a),33,Math.min(right,b)-Math.max(left,a),37);}
      if(state.selected===i){ctx.fillStyle=palette.selected;ctx.fillRect(Math.max(left,a),0,Math.min(right,b)-Math.max(left,a),h);}
    }
    ctx.fillStyle=palette.label;ctx.font='8px system-ui';ctx.textAlign='left';ctx.fillText('AB1',3,15);
    ctx.fillText('rCRS',3,29);
    ctx.font='bold 11px Arial';ctx.fillStyle=palette.refLabel;ctx.fillText('Reference',4,47);
    ctx.fillStyle=palette.ink;ctx.fillText(t('Campione'),4,65);
    if(aligned){ctx.font='bold 10px Arial';ctx.fillStyle=palette.marker;ctx.fillText(t('Differenze'),4,85);}
    if(!aligned){ctx.font='11px Arial';ctx.fillStyle=palette.refLabel;ctx.fillText(t(state.result?'Nessuna regione della reference utilizzabile per la visualizzazione.':'Premi Allinea alla rCRS per visualizzare le basi di riferimento'),left+5,47);}
    ctx.strokeStyle=palette.grid;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(left,241+dy);ctx.lineTo(right,241+dy);ctx.moveTo(left,314+dy);ctx.lineTo(right,314+dy);ctx.stroke();
    const y=value=>239+dy-(value-minimum)/(maximum-minimum)*144;
    ctx.save();ctx.beginPath();ctx.rect(left,92+dy,width,152);ctx.clip();
    for(const b of ['G','C','A','T']){
      // Complement the dye channel and mirror its x-axis, not just the labels.
      const channel=read.channels[reverse?Core.reverseComplement(b):b];
      ctx.strokeStyle=colors[b];ctx.lineWidth=1.55;ctx.beginPath();
      for(let i=Math.floor(sampleLo);i<=Math.ceil(sampleHi);i++){if(i===Math.floor(sampleLo))ctx.moveTo(x(i),y(channel[i]));else ctx.lineTo(x(i),y(channel[i]));}ctx.stroke();
    }
    ctx.restore();
    const qmax=Math.max(60,...(read.qualities||[]));
    ctx.setLineDash([3,3]);ctx.strokeStyle=palette.qLine;ctx.beginPath();ctx.moveTo(left,314+dy-20/qmax*50);ctx.lineTo(right,314+dy-20/qmax*50);ctx.stroke();ctx.setLineDash([]);
    ctx.textAlign='left';ctx.font='8px system-ui';ctx.fillStyle=palette.label;ctx.fillText('Q20',2,314+dy-20/qmax*50+3);
    for(let i=lo;i<hi;i++){
      const px=x(peaks[i]),base=reverse?Core.reverseComplement(read.sequence[i]):read.sequence[i],q=read.qualities?.[i],mapped=state.mapping.get(i);
      ctx.textAlign='center';ctx.font='8px system-ui';ctx.fillStyle=palette.label;
      if(hi-lo<=20||i%5===0||(i===lo&&(5-i%5)%5>=3)){ctx.fillText(String(i+1),px,15);if(aligned&&mapped)ctx.fillText(mapped.rcrsPos===null?'+':String(mapped.rcrsPos),px,29);}
      ctx.font=hi-lo>80?'10px ui-monospace,monospace':'bold 12px ui-monospace,monospace';ctx.fillStyle=colors[base]||palette.amb;ctx.fillText(base,px,65);
      if(aligned){
        ctx.fillStyle=mapped?(colors[mapped.refBase]||palette.refLabel):palette.unmapped;
        ctx.fillText(mapped?mapped.refBase:'·',px,47);
        // Mark only mapped candidate differences; ambiguity is not a mutation.
        if(mapped&&['X','I','?'].includes(mapped.op)){
          ctx.fillStyle=palette.marker;ctx.font='bold 20px Arial';
          ctx.fillText(mapped.op==='?'?'?':'*',px,88);
        }
      }
      if(q!==undefined&&q!==null){const bw=Math.max(2,Math.min(12,width/(hi-lo)*.65));ctx.fillStyle=q<20?palette.qLow:palette.qHigh;ctx.fillRect(px-bw/2,314+dy-q/qmax*50,bw,q/qmax*50);if(hi-lo<=50&&(width/(hi-lo)>12||i%5===0)){ctx.fillStyle=palette.label;ctx.font='8px system-ui';ctx.fillText(String(q),px,261+dy);}}
    }
    // A deletion has no AB1 peak. Mark the boundary, not a neighboring base.
    if(aligned){
      const columns=state.result.columns;
      for(let j=0;j<columns.length;j++){
        if(columns[j].op!=='D')continue;
        const start=j;while(j+1<columns.length&&columns[j+1].op==='D')j++;
        const a=columns[start-1]?.readIndex0,b=columns[j+1]?.readIndex0;
        if(a==null||b==null||a<lo||a>=hi||b<lo||b>=hi)continue;
        const px=(x(peaks[a])+x(peaks[b]))/2;
        ctx.strokeStyle=palette.deletion;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(px,32);ctx.lineTo(px,68);ctx.stroke();
        ctx.fillStyle=palette.deletion;ctx.font='bold 9px Arial';ctx.textAlign='center';ctx.fillText('D'+(j-start+1),px,9);
        ctx.fillStyle=palette.marker;ctx.font='bold 20px Arial';ctx.fillText('*',px,88);
      }
    }
    text('trace-alignment-note',aligned?(reverse?'Cromatogramma e campione in reverse complement, nel verso rCRS. Le posizioni AB1 originali decrescono.':'Cromatogramma e campione nel verso rCRS (forward).')+' Riga Reference = basi rCRS allineate; · = base AB1 non allineata; − = gap nella reference. * = differenza candidata (sostituzione o indel); ? = base ambigua; D = delezione tra picchi (dettagli nella tabella allineamento).':state.result?'Nessuna regione della reference utilizzabile per la visualizzazione.':'Reference e campione allineato disponibili dopo l’allineamento.');
    // Edited calls are a separate annotation lane: the original trace and labels remain untouched.
    if(hasEdits){
        ctx.font='bold 10px ui-monospace,monospace';ctx.fillStyle=palette.qLow;ctx.textAlign='left';ctx.fillText('Edit',4,103);ctx.textAlign='center';
        for(let i=lo;i<hi;i++){
          if(i<trim.start||i>=trim.end)continue;
          if(draft.bases.has(i))ctx.fillText(Review.orient(draft.bases.get(i),reverse)||'−',x(peaks[i]),103);
          if(i>lo&&i>trim.start&&draft.insertions.has(i)){
            const inserted=Review.orient(draft.insertions.get(i),reverse),px=(x(peaks[i-1])+x(peaks[i]))/2;
            ctx.fillText('+'+(hi-lo<=15&&inserted.length<=3?inserted:inserted.length),px,103);
          }
        }
    }
    plotGeometry={left,right,sampleLo,sampleHi,lo,hi,width,reverse};
  }
  let reviewContext=null;
  function reviewPreview(){
    if(!state.result||!activeSession||!state.analysisTrim)return null;
    return Review.preview(activeSession.draft,state.read.sequence,state.analysisTrim,state.result.orientation==='reverse');
  }
  function renderReview(force=false){
    const draft=activeSession?.draft,preview=reviewPreview(),panel=$('manual-review');
    panel.hidden=!draft||(!state.result&&!draft.history.length);
    $('review-result-note').hidden=!preview?.edits.length;
    const canExportEdited=!!preview?.sequence.length&&!!preview.edits.length&&!state.busy&&!loading&&!referenceLoading;
    for(const id of ['export-edited-result','export-edited-result-gzip']){
      $(id).hidden=!preview?.edits.length;$(id).disabled=!canExportEdited;
    }
    if(panel.hidden){reviewContext=null;return;}
    const i=state.selected,trim=state.analysisTrim,reverse=traceReversed(),action=$('review-action').value;
    const ready=!!preview&&!state.busy&&!loading&&!referenceLoading;
    const selected=ready&&i!==null&&i>=trim.start&&i<trim.end;
    const isInsertion=action==='before'||action==='after';
    const b=selected&&isInsertion?Review.boundary(i,action,reverse):null;
    const valid=selected&&(!isInsertion||(b>trim.start&&b<trim.end));
    $('review-action').disabled=!selected;
    $('review-value').disabled=!valid||action==='delete'||action==='restore';
    $('review-apply').disabled=!valid;
    $('review-undo').disabled=!ready||!draft.history.length;
    $('review-reset').disabled=!ready||!draft.history.length;
    for(const id of ['export-edited','export-edited-gzip'])$(id).disabled=!canExportEdited;
    $('export-edits').disabled=!ready||!draft.history.length;
    text('review-count',preview?`${preview.edits.length} ${preview.edits.length===1?'modifica':'modifiche'} · ${preview.sequence.length} bp`:'Revisione conservata');
    $('review-preview').value=preview?wrap(preview.sequence):'';
    if(!preview)text('review-selection','Riallinea la lettura per visualizzare ed esportare la revisione conservata.');
    else if(!selected)text('review-selection','Seleziona un picco all’interno del trimming.');
    else{
      const original=Review.orient(state.read.sequence[i],reverse),corrected=Review.orient(draft.bases.has(i)?draft.bases.get(i):state.read.sequence[i],reverse)||'−';
      const m=state.mapping.get(i);
      setText($('review-selection'),`AB1 ${i+1}${m?.rcrsPos!=null?' · rCRS '+m.rcrsPos:''} · ${original} → ${corrected}`,false);
    }
    text('review-hint',isInsertion?(valid?'Sequenza nel verso visualizzato; lascia vuoto per rimuovere un inserimento manuale.':'Inserimento possibile solo tra due basi conservate.'):action==='replace'?'Una base DNA IUPAC (N se incerta).':'');
    const changed=force||!reviewContext||reviewContext.entry!==activeSession||reviewContext.i!==i||reviewContext.action!==action||reviewContext.reverse!==reverse||reviewContext.result!==state.result;
    if(changed){
      $('review-value').value=selected?(isInsertion?Review.orient(draft.insertions.get(b)||'',reverse):action==='replace'?Review.orient(draft.bases.has(i)?draft.bases.get(i):state.read.sequence[i],reverse):''):'';
      text('review-feedback','');
    }
    reviewContext={entry:activeSession,i,action,reverse,result:state.result};
    if(preview?.excludedEditCount)text('review-count',`${preview.edits.length} ${preview.edits.length===1?'modifica':'modifiche'} · ${preview.sequence.length} bp · ${preview.excludedEditCount} fuori trimming`);
    if(preview&&!preview.sequence.length)text('review-feedback','Sequenza revisionata vuota: esportazione FASTA non disponibile.');
  }
  function redrawReview(){drawTrace();renderInspector();renderReview(true);}
  function applyReview(){
    if($('review-apply').disabled)return;
    try{
      const changed=Review.change(activeSession.draft,state.read.sequence,state.analysisTrim,state.selected,$('review-action').value,$('review-value').value,traceReversed());
      redrawReview();text('review-feedback',changed?'Modifica applicata alla sequenza revisionata.':'Nessuna modifica.');
    }catch(error){text('review-feedback',error.message);}
  }
  function exportReview(kind){
    const preview=reviewPreview();if(!preview)return;
    const name=cleanName(state.read.fileName),r=state.result,trim=state.analysisTrim;
    if((kind==='fasta'||kind==='fasta-gzip')&&preview.sequence.length&&preview.edits.length){
      const label=`${name}_edited trim_AB1=${trim.start+1}-${trim.end} orientation=${r.orientation} manual_edits=${preview.edits.length} original_alignment_accepted=${r.summary.accepted} edited_alignment=not_recomputed`;
      downloadFasta(name+'_edited.fasta','>'+label+'\n'+wrap(preview.sequence)+'\n',kind==='fasta-gzip');
    }else if(kind==='log'){
      const all=Review.preview(activeSession.draft,state.read.sequence,{start:0,end:state.read.sequence.length});
      download(name+'_edits.json',JSON.stringify({tool:'SangerLab',version:'1.2.2',inputFile:state.read.fileName,inputSha256:state.readHash,trimAB1:[trim.start+1,trim.end],exportOrientation:r.orientation,originalAlignmentAccepted:r.summary.accepted,editedAlignmentRecomputed:false,coordinateConvention:'Original AB1 one-based positions; insertion between two one-based AB1 positions. Alleles in original AB1 orientation. No Phred assigned to manually edited calls.',edits:preview.edits,allSessionEdits:all.edits,excludedEditCount:preview.excludedEditCount,editedSequence:preview.sequence},null,2)+'\n','application/json');
    }
  }
  function renderInspector() {
    renderReview();
    renderPairReview();
    const box=$('base-inspector');
    if(!state.read||state.selected===null){box.replaceChildren(element('span','Seleziona una base nel cromatogramma. Le barre inferiori rappresentano i Phred score originali; la linea tratteggiata indica Q20.','muted'));return;}
    const i=state.selected,read=state.read,q=read.qualities?.[i],c=hasTraceAlignment()?state.mapping.get(i):null;
    const shown=traceReversed()?Core.reverseComplement(read.sequence[i]):read.sequence[i];
    const fields=[['Base visualizzata',shown],['Posizione AB1',String(i+1)],['Phred originale',q===undefined?'assente':'Q'+q],['P(errore) nominale',q===undefined?'—':(100*Math.pow(10,-q/10)).toLocaleString(locale(),{maximumSignificantDigits:3})+'%'],['Posizione rCRS',c?(c.rcrsPos===null?'inserzione':String(c.rcrsPos)):'non allineata'],['Posizione FASTA',c?(c.fastaPos===null?'inserzione':String(c.fastaPos)):'—']];
    if(state.result&&activeSession?.draft.bases.has(i))fields.push(['Base revisionata',Review.orient(activeSession.draft.bases.get(i),traceReversed())||'−']);
    if(c&&hasTraceAlignment())fields.push(['Base reference (rCRS)',c.refBase],['Campione nel verso rCRS',c.readBase]);
    box.replaceChildren();fields.forEach(([label,value],index)=>{const item=element('div',undefined,'inspect-item');item.append(element('small',label));const strong=element('strong',value,index===0?'base-large':'');if(index===0)strong.style.color=colors[shown]||palette.amb;item.append(strong);box.append(item);});
    if(state.result&&!state.result.summary.accepted&&hasTraceAlignment())box.append(element('span','Coordinate e confronto con la reference provvisori.','small check-fail'));
    if(traceReversed())box.append(element('span','Base nel file AB1 originale: '+read.sequence[i]+'. La traccia visualizzata è in reverse complement.','small muted'));
  }
  function syncJumpInput(){
    const mode=$('jump-coordinate').value;
    $('jump-base').max=mode==='ab1'?(state.read?.sequence.length||1):N;
    if(state.selected===null){$('jump-base').value=mode==='ab1'?'1':'';return;}
    const c=state.mapping.get(state.selected);
    $('jump-base').value=mode==='ab1'?state.selected+1:(mode==='rcrs'?c?.rcrsPos:c?.fastaPos)??'';
  }
  function jumpToRead(index) {
    if(!state.read)return;state.selected=Math.max(0,Math.min(state.read.sequence.length-1,index));
    state.viewStart=Math.max(0,state.selected-Math.floor(Number($('view-count').value)/2));
    syncJumpInput();text('jump-feedback','');syncTraceControls();drawTrace();renderInspector();
  }
  function jumpToCoordinate(){
    if(!state.read||state.busy||loading)return;
    const mode=$('jump-coordinate').value,n=Number($('jump-base').value);
    if(!Number.isInteger(n)||n<1||n>(mode==='ab1'?state.read.sequence.length:N)){text('jump-feedback','Posizione non valida.');return;}
    if(mode==='ab1'){jumpToRead(n-1);return;}
    if(!hasTraceAlignment()){text('jump-feedback','Allinea la lettura prima di cercare una coordinata della reference.');return;}
    const key=mode==='rcrs'?'rcrsPos':'fastaPos',cols=state.result.columns;
    const j=cols.findIndex(c=>c[key]===n);
    if(j<0){text('jump-feedback','Posizione non coperta dalla lettura allineata.');return;}
    const c=cols[j];
    if(c.readIndex0!==null)jumpToRead(c.readIndex0);
    else{
      let left=j-1,right=j+1;while(left>=0&&cols[left].readIndex0===null)left--;while(right<cols.length&&cols[right].readIndex0===null)right++;
      const flank=left>=0&&(right===cols.length||j-left<=right-j)?cols[left]:cols[right];
      if(flank)jumpToRead(flank.readIndex0);
      $('jump-base').value=n;text('jump-feedback','Delezione: nessun picco per questa posizione. Mostrato il fianco più vicino.');
    }
    state.alignmentPage=Math.floor(j/40);renderAlignment();
  }
  // Comparative display: independent view, no changes to analysis or exports.
  const Compare=globalThis.SangerCompare;
  const compareState={center:null,chosen:new Map(),indexes:new WeakMap(),rows:[],slots:[],signature:'',pending:false,selected:null};
  function compareResult(entry){return entry===activeSession?state.result:entry.result;}
  function compareEligible(entry){return Compare.canCompare(compareResult(entry),N);}
  function compareIndex(result){if(!compareState.indexes.has(result))compareState.indexes.set(result,Compare.indexAlignment(result,N));return compareState.indexes.get(result);}
  function scheduleComparison(){
    if(compareState.pending)return;compareState.pending=true;
    queueMicrotask(()=>{compareState.pending=false;refreshComparison();});
  }
  function refreshComparison(){
    const panel=$('comparison-card'),controls=$('comparison-controls');
    panel.hidden=sessions.length<2;
    if(panel.hidden){
      controls.hidden=true;$('compare-provisional').hidden=true;
      for(const id of ['comparison-reads','compare-tracks','compare-inspector'])$(id).replaceChildren();
      compareState.rows=[];compareState.slots=[];compareState.signature='';compareState.selected=null;
      if(!sessions.length){compareState.center=null;compareState.chosen.clear();}
      text('compare-feedback','');return;
    }
    const available=sessions.filter(compareEligible);
    for(const entry of available)if(!compareState.chosen.has(entry))compareState.chosen.set(entry,compareResult(entry).summary.accepted);
    const selected=available.filter(e=>compareState.chosen.get(e));
    $('comparison-empty').hidden=selected.length>=2;controls.hidden=selected.length<2;
    $('compare-all').disabled=!available.length||selected.length===available.length;
    $('compare-none').disabled=!selected.length;
    text('compare-selection-count',`${selected.length} di ${available.length} letture idonee selezionate · ${sessions.length} caricate`);
    $('compare-provisional').hidden=!selected.some(e=>!compareResult(e).summary.accepted);
    const signature=JSON.stringify([language,...sessions.map(e=>[sessions.indexOf(e),e.group,readStatus(e),compareResult(e)?.orientation,compareResult(e)?.summary.identity,compareEligible(e),compareState.chosen.get(e)])]);
    if(signature!==compareState.signature){
      compareState.signature=signature;const labels=$('comparison-reads'),tracks=$('compare-tracks');labels.replaceChildren();tracks.replaceChildren();compareState.rows=[];
      for(const entry of sessions){
        const result=compareResult(entry),eligible=compareEligible(entry),provisional=Boolean(result&&!result.summary.accepted);
        const label=element('label',undefined,'compare-read-option'+(eligible?(provisional?' provisional':''):' unavailable')),check=document.createElement('input');check.type='checkbox';check.checked=eligible&&Boolean(compareState.chosen.get(entry));check.disabled=!eligible;
        check.addEventListener('change',()=>{compareState.chosen.set(entry,check.checked);refreshComparison();});
        const info=element('span',undefined,'compare-read-info'),name=element('strong');setText(name,readLabel(entry),false);
        const meta=element('span',undefined,'small muted');setText(meta,t(readStatus(entry))+(result?' · '+t(result.orientation)+' · '+(100*result.summary.identity).toLocaleString(locale(),{maximumFractionDigits:2})+'%':''),false);
        info.append(name,meta);
        if(provisional){info.append(element('span',eligible?'Confronto provvisorio':'Nessuna regione della reference utilizzabile per la visualizzazione.','small check-fail'));const reason=element('span',undefined,'small check-fail');setText(reason,alignmentChecks(result).filter(c=>!c.passed).map(c=>t(c.label)+': '+c.value+' / '+c.expected).join(' · '),false);info.append(reason);}
        label.append(check,info);labels.append(label);
        if(!check.checked)continue;
        const row=element('div',undefined,'compare-track'+(provisional?' provisional':'')),title=element('h3'),canvas=document.createElement('canvas');
        setText(title,readLabel(entry)+' · '+t(result.orientation)+(provisional?' · '+t('Non accettato')+' · '+t('Confronto provvisorio'):''),false);
        canvas.setAttribute('aria-label',t('Cromatogramma comparativo')+' '+entry.read.fileName);row.append(title,canvas);tracks.append(row);
        const item={entry,canvas};compareState.rows.push(item);bindCompareGesture(item);
      }
    }
    if(selected.length<2){$('compare-inspector').replaceChildren();text('compare-feedback','');return;}
    if(compareState.center===null){compareState.center=hasTraceAlignment()?state.mapping.get(state.selected)?.rcrsPos:null;compareState.center??=compareResult(selected[0]).summary.rcrsStart??bundled.origin;}
    $('compare-position').value=compareState.center;
    drawComparison();
  }
  function chooseAllComparison(value){
    for(const entry of sessions)if(compareEligible(entry))compareState.chosen.set(entry,value);
    refreshComparison();
  }
  function compareCenter(pos){
    compareState.center=Compare.wrap(Math.round(pos),N);compareState.selected=null;$('compare-position').value=compareState.center;drawComparison();
  }
  function drawComparison(){
    if($('comparison-card').hidden||$('comparison-controls').hidden)return;
    const rows=compareState.rows.filter(row=>compareEligible(row.entry));
    if(!rows.length){text('compare-feedback','Seleziona almeno una lettura allineata.');$('compare-inspector').replaceChildren();return;}
    const indexes=rows.map(row=>compareIndex(compareResult(row.entry)));
    const slots=Compare.windowColumns(indexes,compareState.center,Number($('compare-count').value),N);compareState.slots=slots;
    text('compare-feedback',indexes.some(idx=>idx.bases.has(compareState.center))?'':'Posizione centrale non coperta dalle letture selezionate.');
    rows.forEach((row,i)=>paintCompareTrack(row,indexes[i],slots));renderCompareInspector(rows,indexes);
  }
  function paintCompareTrack(row,index,slots){
    const {canvas,entry}=row,rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;if(w<1||h<1)return;
    const dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);const left=53,right=w-5,cw=(right-left)/slots.length;if(cw<=0)return;
    row.geometry={left,right,cw};const read=entry.read,reverse=compareResult(entry).orientation==='reverse';
    const cols=slots.map(slot=>Compare.columnAt(index,slot));const centerX=i=>left+(i+.5)*cw;
    let min=0,max=1;const bounds=cols.map(c=>c?.readIndex0!=null?Compare.peakBounds(read,c.readIndex0,reverse):null);
    for(const bound of bounds){if(!bound)continue;const a=Math.floor(Math.min(bound.start,bound.end)),b=Math.ceil(Math.max(bound.start,bound.end));for(const base of ['A','C','G','T'])for(let j=a;j<=b;j++){const v=read.channels[base][j];min=Math.min(min,v);max=Math.max(max,v);}}
    ctx.fillStyle=palette.refLane;ctx.fillRect(0,20,w,21);ctx.fillStyle=palette.sampleLane;ctx.fillRect(0,42,w,h-42);
    ctx.fillStyle=palette.label;ctx.font='10px system-ui';ctx.textAlign='left';ctx.fillText('rCRS',3,14);ctx.fillText('Ref',3,35);ctx.fillText(t('Base'),3,56);ctx.fillText('Q',3,h-8);
    const y=v=>h-25-(v-min)/(max-min)*(h-101);
    for(let i=0;i<slots.length;i++){
      const slot=slots[i],c=cols[i],x=centerX(i),x0=left+i*cw;
      if(!c||c.op==='D'){ctx.fillStyle=palette.excluded;ctx.fillRect(x0,42,cw,h-42);}
      if(c&&['X','I','?','D'].includes(c.op)){ctx.fillStyle=palette.diff;ctx.fillRect(x0,42,cw,h-42);}
      if(compareState.selected?.pos===slot.pos&&compareState.selected?.ins===slot.ins){ctx.fillStyle=palette.selected;ctx.fillRect(x0,0,cw,h);}
      ctx.textAlign='center';ctx.font='9px system-ui';ctx.fillStyle=palette.label;
      if(slot.ins){if(cw>=8)ctx.fillText('+',x,14);}else if(cw>=31||slot.pos%Math.max(1,Math.ceil(34/cw))===0||slot.pos===1)ctx.fillText(String(slot.pos),x,14);
      const ref=slot.ins?'−':canonical[slot.pos-1],base=c?(c.readBase==='-'?'−':c.readBase):Compare.emptyInsertion(index,slot,N)?'∅':'·';
      ctx.font=`bold ${Math.max(7,Math.min(13,cw*.85))}px monospace`;ctx.fillStyle=colors[ref]||palette.refLabel;ctx.fillText(ref,x,35);ctx.fillStyle=colors[base]||palette.unmapped;ctx.fillText(base,x,56);
      if(c&&['X','I','D','?'].includes(c.op)){ctx.font='bold 14px Arial';ctx.fillStyle=palette.marker;ctx.fillText(c.op==='?'?'?':'*',x,71);}
      if(c?.quality!=null){ctx.fillStyle=c.quality<20?palette.qLow:palette.qHigh;ctx.fillRect(x0+cw*.15,h-5-Math.min(60,c.quality)/60*9,cw*.7,Math.min(60,c.quality)/60*9);if(cw>=15){ctx.fillStyle=palette.label;ctx.font='9px system-ui';ctx.fillText(String(c.quality),x,h-16);}}
      const b=bounds[i];if(!b)continue;
      const sampleAt=f=>f<=.5?b.start+(b.peak-b.start)*f*2:b.peak+(b.end-b.peak)*(f-.5)*2;
      // Interpolate original trace samples only; no fabricated peaks or bridging gaps.
      const steps=Math.max(2,Math.ceil(Math.abs(b.end-b.start)),Math.min(30,Math.ceil(cw)));
      ctx.save();ctx.beginPath();ctx.rect(x0,73,cw,h-95);ctx.clip();
      for(const base of ['G','C','A','T']){
        const channel=read.channels[reverse?Core.reverseComplement(base):base];ctx.strokeStyle=colors[base];ctx.lineWidth=1.35;ctx.beginPath();
        for(let j=0;j<=steps;j++){const f=j/steps,s=sampleAt(f),a=Math.floor(s),z=Math.min(channel.length-1,a+1),v=channel[a]+(channel[z]-channel[a])*(s-a);if(j===0)ctx.moveTo(x0+cw*f,y(v));else ctx.lineTo(x0+cw*f,y(v));}ctx.stroke();
      }ctx.restore();
    }
    ctx.strokeStyle=palette.grid;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(left,h-23);ctx.lineTo(right,h-23);ctx.stroke();
  }
  function renderCompareInspector(rows,indexes){
    const box=$('compare-inspector');box.replaceChildren();const slot=compareState.selected??{pos:compareState.center,ins:0};
    const title=element('strong');setText(title,(slot.ins?t('Inserzione locale dopo'):'rCRS')+' '+slot.pos+(slot.ins?' +'+slot.ins:''),false);box.append(title);
    rows.forEach((row,i)=>{const c=Compare.columnAt(indexes[i],slot),line=element('div');setText(line,row.entry.read.fileName+' · '+(!compareResult(row.entry).summary.accepted?t('Confronto provvisorio')+' · ':'')+(!c?t(Compare.emptyInsertion(indexes[i],slot,N)?'Slot di inserzione vuoto':'Non coperta'):c.op==='D'?t('Delezione')+' · '+t('Nessun picco'):`${c.readBase} · Q${c.quality??'—'} · AB1 ${c.readIndex0+1}`),false);box.append(line);});
  }
  function bindCompareGesture(row){
    const canvas=row.canvas;let drag=null,remainder=0,lastWheel=0;
    canvas.addEventListener('wheel',e=>{if(e.ctrlKey||!row.geometry)return;let d=e.deltaX;if(e.shiftKey&&Math.abs(d)<Math.abs(e.deltaY))d=e.deltaY;else if(Math.abs(d)<=Math.abs(e.deltaY))return;if(!d)return;e.preventDefault();if(e.timeStamp-lastWheel>200)remainder=0;lastWheel=e.timeStamp;const width=row.geometry.right-row.geometry.left;remainder+=d*(e.deltaMode===1?16:e.deltaMode===2?width:1)*Number($('compare-count').value)/width;const step=Math.trunc(remainder);remainder-=step;if(step)compareCenter(compareState.center+step);},{passive:false});
    canvas.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0||!row.geometry)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,center:compareState.center,axis:null,bpp:Number($('compare-count').value)/(row.geometry.right-row.geometry.left)};canvas.setPointerCapture(e.pointerId);});
    canvas.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.axis&&Math.max(Math.abs(dx),Math.abs(dy))>=6)drag.axis=Math.abs(dx)>=Math.abs(dy)?'x':'y';if(drag.axis==='x'){canvas.classList.add('is-panning');compareCenter(drag.center-dx*drag.bpp);}});
    canvas.addEventListener('pointerup',e=>{if(drag?.id!==e.pointerId)return;const g=drag;drag=null;canvas.classList.remove('is-panning');if(!g.axis&&Math.max(Math.abs(e.clientX-g.x),Math.abs(e.clientY-g.y))<6){const i=Math.floor((e.clientX-canvas.getBoundingClientRect().left-row.geometry.left)/row.geometry.cw);if(compareState.slots[i]){compareState.selected=compareState.slots[i];drawComparison();}}});
    for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(drag?.id===e.pointerId){drag=null;canvas.classList.remove('is-panning');}});
  }
  function initComparison(){
    $('compare-all').addEventListener('click',()=>chooseAllComparison(true));
    $('compare-none').addEventListener('click',()=>chooseAllComparison(false));
    const go=()=>{const p=Number($('compare-position').value);if(!Number.isInteger(p)||p<1||p>N){text('compare-feedback','Posizione non valida.');return;}compareCenter(p);};
    $('compare-go').addEventListener('click',go);$('compare-position').addEventListener('keydown',e=>{if(e.key==='Enter')go();});
    $('compare-prev').addEventListener('click',()=>compareCenter(compareState.center-Math.max(1,Math.floor(Number($('compare-count').value)*.7))));
    $('compare-next').addEventListener('click',()=>compareCenter(compareState.center+Math.max(1,Math.floor(Number($('compare-count').value)*.7))));
    $('compare-count').addEventListener('change',()=>{compareState.selected=null;drawComparison();});
    $('compare-current').addEventListener('click',()=>{const p=state.mapping.get(state.selected)?.rcrsPos;if(p==null){text('compare-feedback','Seleziona una base allineata nella lettura attiva.');return;}compareCenter(p);});
    new ResizeObserver(()=>drawComparison()).observe($('comparison-card'));
  }

  function renderPairReview(){
    scheduleComparison();
    const panel=$('pair-review');panel.replaceChildren();panel.hidden=true;
    if(!activeSession?.group||!state.result?.summary.accepted||state.selected===null)return;
    const pos=state.mapping.get(state.selected)?.rcrsPos;if(pos==null)return;
    const peers=sessions.filter(e=>e.group===activeSession.group);if(peers.length<2)return;
    panel.hidden=false;panel.append(element('h3','Confronto letture dello stesso campione'),element('p','Posizione rCRS: '+pos,'small'),element('p','Confronto per base allineata; nessun consenso automatico. Le inserzioni non sono confrontate in questa tabella.','small muted'));
    const table=element('table'),head=element('tr');for(const label of ['Lettura','Orientamento','Base','Q','Vai'])head.append(element('th',label));table.append(head);
    for(const entry of peers){
      const result=entry===activeSession?state.result:entry.result;
      const c=result?.summary.accepted?result.columns.find(col=>col.rcrsPos===pos):null;
      const tr=element('tr'),name=element('td');setText(name,entry.read.fileName,false);tr.append(name,element('td',result?.summary.accepted?result.orientation:'—'),element('td',c?c.readBase:result?.summary.accepted?'Non coperta':'Non allineata'),element('td',c?.quality??'—'));
      const action=element('td');if(c?.readIndex0!=null&&entry!==activeSession){const button=element('button','Vedi picco','button small-button');button.disabled=state.busy||loading;button.addEventListener('click',()=>{if(state.busy||loading)return;restoreSession(entry);jumpToRead(c.readIndex0);});action.append(button);}else action.textContent='—';tr.append(action);table.append(tr);
    }
    const wrap=element('div',undefined,'table-scroll');wrap.append(table);panel.append(wrap);
  }
  function analyze() {
    let r;try{r=region();}catch(error){status(error.message,'error');return;}
    if(!state.read.qualities){status('Phred assenti: non è possibile eseguire questa analisi con qualità.','error');return;}
    invalidate();state.busy=true;const token=state.run;toggleControls();text('analyze','Allineamento in corso…');
    status('Allineamento circolare in corso. Confronto della lettura e del reverse complement…','busy');
    const payload={sequence:state.read.sequence.slice(r.start,r.end),qualities:state.read.qualities.slice(r.start,r.end),reference:state.reference.sequence,
      options:{origin:state.origin,circular:true,orientation:$('orientation').value,trimStart:r.start}};
    const source=$('sanger-core').textContent+'\nself.onmessage=function(e){try { self.postMessage({result:SangerCore.alignRead(e.data.sequence,e.data.qualities,e.data.reference,e.data.options)}); } catch(err){self.postMessage({error:err.message});}};';
    const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));const started=performance.now();
    try {
      const worker=new Worker(url);URL.revokeObjectURL(url);state.worker=worker;
      const finish=()=>{worker.terminate();if(state.worker===worker)state.worker=null;state.busy=false;toggleControls();text('analyze','Allinea alla rCRS →');};
      worker.onmessage=event=>{if(token!==state.run)return;finish();if(event.data.error){status(event.data.error,'error');return;}state.elapsed=performance.now()-started;state.result=event.data.result;state.analysisTrim={...r,method:state.trimMethod,cutoff:state.trimMethod==='Mott'?state.trimCutoff:null};state.mapping=new Map(state.result.columns.filter(c=>c.readIndex0!==null).map(c=>[c.readIndex0,c]));state.alignmentPage=0;renderResults();renderStats();if(hasTraceAlignment()){const first=state.result.columns.find(c=>c.readIndex0!==null);const size=Number($('view-count').value);state.viewStart=state.result.orientation==='reverse'?Math.max(r.start,first.readIndex0-size+1):first.readIndex0;state.selected=first.readIndex0;syncJumpInput();}toggleControls();drawTrace();renderInspector();showAlignmentStatus();};
      worker.onerror=()=>{if(token!==state.run)return;finish();status('Il browser non ha completato il calcolo. Prova a ricaricare il file o apri il tool da un sito HTTPS.','error');};
      worker.postMessage(payload);
    } catch(error){URL.revokeObjectURL(url);state.busy=false;toggleControls();text('analyze','Allinea alla rCRS →');status('Impossibile avviare il calcolo nel browser: '+error.message,'error');}
  }
  function alignmentChecks(result){
    const s=result.summary,p=result.parameters;
    const pct=v=>(100*v).toLocaleString(locale(),{maximumFractionDigits:6})+'%';
    return [
      {label:'Identità con la reference',value:pct(s.identity),expected:'≥ '+pct(p.minIdentity),passed:s.identity>=p.minIdentity},
      {label:'Lunghezza dopo trimming',value:number(s.readLength),expected:'≥ '+number(p.minReadLength),passed:s.readLength>=p.minReadLength},
      {label:'Basi della reference allineate',value:number(s.referenceSpan),expected:'≥ 1',passed:s.referenceSpan>0}
    ];
  }
  function showAlignmentStatus(){
    const r=state.result;if(!r)return;
    if(r.summary.accepted){status(`Allineamento completato: ${r.variants.length} differenze candidate. Controlla qualità e picchi prima di interpretarle.`);return;}
    const failed=alignmentChecks(r).filter(c=>!c.passed);
    const box=$('status');box.replaceChildren();box.className='status error';
    box.append(element('strong','Allineamento non accettato: controlli falliti'));
    const list=element('ul',undefined,'status-checks');
    for(const c of failed){const li=element('li',c.label);li.append(document.createTextNode(': '+c.value+' ('),element('span','richiesto'),document.createTextNode(' '+c.expected+')'));list.append(li);}
    box.append(list,element('span','Consulta la diagnostica in Allineamento e differenze.'));
  }
  function renderDiagnostics(result){
    const box=$('alignment-diagnostics'),s=result.summary,p=result.parameters;
    box.replaceChildren();box.hidden=s.accepted;
    if(s.accepted)return;
    box.append(element('h3','Diagnostica dell’allineamento non accettato'));
    const table=element('table'),head=element('tr');
    for(const label of ['Controllo','Osservato','Richiesto','Esito'])head.append(element('th',label));table.append(head);
    for(const c of alignmentChecks(result)){
      const row=element('tr');row.append(element('td',c.label),element('td',c.value),element('td',c.expected),element('td',c.passed?'Superato':'Fallito',c.passed?'check-pass':'check-fail'));table.append(row);
    }
    const wrap=element('div',undefined,'table-scroll');wrap.append(table);box.append(wrap);
    const counts=element('div',undefined,'diagnostic-counts');
    for(const [label,value] of [['Match',s.matches],['Mismatch',s.mismatches],['Basi inserite',s.inserted],['Basi eliminate (delezioni)',s.deleted],['Colonne ambigue',s.ambiguous],['Colonne totali',s.alignmentColumns],['Basi a bassa qualità',s.lowQuality],['Phred medio',Math.round(s.meanQuality*100)/100]]){
      const item=element('span',label);item.append(document.createTextNode(': '),element('strong',number(value)));counts.append(item);
    }
    box.append(counts,element('p','Identità = match / colonne totali (incluse sostituzioni, gap e ambiguità). La qualità bassa è un avviso, non una soglia di accettazione.','small muted'));
    if(s.identity<p.minIdentity)box.append(element('p','Identità bassa: controlla picchi, estremità del trimming e orientamento. Verifica che il prodotto sequenziato corrisponda alla regione attesa.','small'));
    if(s.readLength<p.minReadLength)box.append(element('p','Lettura troppo corta: verifica se è possibile conservare altre basi affidabili modificando il trimming.','small'));
    if(!s.referenceSpan)box.append(element('p','Nessuna base della reference allineata: controlla la specificità della lettura e il trimming.','small'));
    box.append(element('p','Le differenze mostrate sotto sono ipotesi non validate. Usa Vedi picco per esaminarle nel cromatogramma singolo. Se esistono coordinate utilizzabili, puoi includere la lettura nel confronto provvisorio.','small check-fail'));
  }
  function renderResults() {
    const result=state.result,s=result.summary;$('result-empty').hidden=true;$('result-content').hidden=false;
    text('alignment-state',s.accepted?'Allineato · da revisionare':'Non accettato');$('alignment-state').className='pill '+(s.accepted?'ok':'warn');
    const summary=$('alignment-summary');summary.replaceChildren();
    for(const [label,value] of [['Orientamento',result.orientation==='forward'?'forward':'reverse complement'],['Identità',(100*s.identity).toLocaleString(locale(),{maximumFractionDigits:2})+'%'],['Basi della lettura',number(s.readLength)],['Score',String(result.score)],['Passaggio origine',s.wrapsRcrs?'16.569 → 1':'no']]){const span=element('span',label+': ');span.append(element('strong',value));summary.append(span);}
    renderDiagnostics(result);
    const warnings=$('result-warnings');warnings.replaceChildren();for(const warning of result.warnings)warnings.append(element('p',warning));
    if(result.variants.some(v=>v.quality!==null&&v.quality>=20&&v.quality<30))warnings.append(element('p','Alcune differenze hanno Q fra 20 e 29. Meritano una revisione particolarmente attenta dei picchi.'));
    text('variant-count',result.variants.length);renderVariants();renderAlignment();
  }
  function anchorText(v,coord) {
    if(v.type==='INS')return (v.leftAnchor?.[coord]??'?')+' | '+(v.rightAnchor?.[coord]??'?');
    const positions=coord==='rcrsPos'?v.positions:v.fastaPositions;
    return positions?.length>1?positions[0]+'–'+positions.at(-1):String(v[coord]??'—');
  }
  function variantIndex(v) {
    if(v.readPos!==null)return v.readPos-1;
    const c=state.result.columns.find(c=>c.readPos!==null&&(c.rcrsPos===v.leftAnchor?.rcrsPos||c.rcrsPos===v.rightAnchor?.rcrsPos));return c?c.readPos-1:null;
  }
  function renderVariants() {
    const body=$('variants-body');body.replaceChildren();const variants=state.result.variants;
    $('no-variants').hidden=variants.length!==0;$('variants-table').hidden=variants.length===0;
    for(const v of variants){const tr=element('tr');const type=element('td');type.append(element('span',v.type==='AMBIGUOUS'?'AMB':v.type,'variant-type'+(['INS','DEL'].includes(v.type)?' indel':'')));tr.append(type);
      tr.append(element('td',anchorText(v,'rcrsPos')),element('td',anchorText(v,'fastaPos')),element('td',(v.ref||'−')+' → '+(v.alt||'−')));
      const q=element('td',v.quality===null?(v.flankQuality===null?'—':'fianchi ≥ '+v.flankQuality):String(v.quality),v.lowQuality?'low-quality':'');tr.append(q);
      let note=v.type==='SNP'?(v.quality<20?'Qualità bassa · rivedere':v.quality<30?'Q20–29 · rivedere':'Candidata · verificare il picco'):v.type==='AMBIGUOUS'?'Base ambigua · non risolta':v.placementAmbiguous?'Ripetizione · posizione non univoca':'Indel · rappresentazione non normalizzata';
      if(v.type==='INS')note+='; coordinate fra le due ancore';if(v.type==='DEL')note+='; Q dei fianchi';
      tr.append(element('td',note,'note-cell'));const action=element('td');const index=variantIndex(v);if(index!==null){const button=element('button','Vedi picco','button small-button');button.addEventListener('click',()=>{jumpToRead(index);$('trace-title').scrollIntoView({behavior:'smooth',block:'start'});});action.append(button);}else action.textContent='—';
      if(v.type==='DEL'&&hasTraceAlignment()){
        const cols=state.result.columns,j=cols.findIndex(c=>c.op==='D'&&c.rcrsPos===v.positions[0]);
        const left=j>0?cols[j-1]?.readIndex0:null,right=j>=0?cols[j+v.positions.length]?.readIndex0:null;
        if(left!=null&&right!=null&&Math.abs(left-right)===1){const edit=element('button','Revisiona gap','button small-button');edit.addEventListener('click',()=>{jumpToRead(left);$('review-action').value='after';renderReview(true);$('manual-review').scrollIntoView({behavior:'smooth',block:'center'});$('review-value').focus({preventScroll:true});});action.append(edit);}
      }
      tr.append(action);body.append(tr);
    }
  }
  function renderAlignment() {
    if(!state.result)return;const columns=state.result.columns,size=40;const max=Math.max(0,Math.floor((columns.length-1)/size));state.alignmentPage=Math.max(0,Math.min(max,state.alignmentPage));
    const start=state.alignmentPage*size,end=Math.min(start+size,columns.length),slice=columns.slice(start,end);text('align-range',`Colonne ${start+1}–${end} / ${columns.length}`);$('align-prev').disabled=state.alignmentPage===0;$('align-next').disabled=state.alignmentPage===max;
    const table=element('table',undefined,'alignment-grid');const body=element('tbody');
    for(const row of [{name:'rCRS',key:'rcrsPos',coord:true},{name:'FASTA',key:'fastaPos',coord:true},{name:'Reference',key:'refBase'},{name:'Lettura',key:'readBase'},{name:'Q',key:'quality'},{name:'AB1',key:'readPos',coord:true}]){const tr=element('tr');tr.append(element('th',row.name,'row-name'));for(const c of slice){let val=c[row.key];if(val===null)val=row.key.includes('Pos')&&c.op==='I'?'+':'−';const td=element('td',String(val),(row.coord?'coord ':'')+(['X','I','D','?'].includes(c.op)?'mismatch ':'')+(c.lowQuality?'lowq ':'')+(c.rcrsPos===1?'origin-cell ':'')+(c.readIndex0!==null?'base-click':''));if(row.key==='readBase'||row.key==='refBase')td.style.color=colors[c[row.key]]||palette.amb;if(c.readIndex0!==null)td.addEventListener('click',()=>jumpToRead(c.readIndex0));tr.append(td);}body.append(tr);}table.append(body);$('alignment-grid').replaceChildren(table);
  }
  function download(name,content,type='text/plain;charset=utf-8') {
    const fasta = name.endsWith('.fasta'),gzip=name.endsWith('.fasta.gz');
    // FASTA is a file, not a text preview: preserve exact UTF-8 bytes and the filename.
    // An octet-stream avoids a text/plain-to-.txt association on some mobile browsers.
    const payload = fasta
      ? new File([new TextEncoder().encode(content)], name, {type:'application/octet-stream'})
      : gzip ? new File([content],name,{type:'application/gzip'})
      : new Blob([content], {type});
    const url=URL.createObjectURL(payload);
    const a=element('a');a.href=url;a.download=name;document.body.append(a);
    a.click();a.remove();
    // Mobile download managers may consume blob URLs asynchronously.
    setTimeout(()=>URL.revokeObjectURL(url),fasta||gzip?60000:1000);
  }
  // Use native gzip (RFC 1952), never merely rename the text file. Capture the
  // complete FASTA before awaiting compression, so read switches cannot change it.
  async function downloadFasta(name,content,gzip=false){
    if(!gzip){download(name,content);return;}
    if(typeof CompressionStream!=='function'){
      window.alert(t('Compressione gzip non supportata da questo browser. Aggiorna il browser o esporta il FASTA non compresso.'));return;
    }
    try{
      const bytes=new TextEncoder().encode(content);
      const stream=new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
      const compressed=await new Response(stream).arrayBuffer();
      download(name+'.gz',compressed,'application/gzip');
    }catch(error){
      console.error('FASTA gzip export:',error);
      window.alert(t('Impossibile esportare il FASTA compresso. Riprova o scarica il FASTA non compresso.'));
    }
  }
  const wrap=seq=>(seq.match(/.{1,80}/g)||[]).join('\n');
  const cleanName=name=>name.replace(/\.[^.]+$/,'').replace(/[^A-Za-z0-9_-]/g,'_').slice(0,100)||'lettura';
  const cell=value=>String(value??'').replace(/[\t\r\n]/g,' ');
  const tsv=rows=>rows.map(row=>row.map(cell).join('\t')).join('\n')+'\n';
  function report() {
    return {tool:'SangerLab',version:'1.2.2',generatedAt:new Date().toISOString(),input:{fileName:state.read.fileName,sha256:state.readHash,baseCount:state.read.sequence.length,tags:state.read.tags},reference:{name:state.reference.name,accession:'NC_012920.1',sequenceSha256:state.referenceHash,length:N,originRcrs1:state.origin,exactRotationVerified:true},coordinateConvention:'All public positions 1-based; trim.start zero-based inclusive, trim.end zero-based exclusive. Insertions between leftAnchor/rightAnchor; not mitochondrial-normalized.',trim:state.analysisTrim,analysis:state.result,elapsedMs:state.elapsed,scope:'Single original basecaller read; no consensus, no heteroplasmy estimate, no haplogroup assignment.'};
  }
  function exportResults(kind) {
    if(!state.result)return;const name=cleanName(state.read.fileName),r=state.result,s=r.summary,trim=state.analysisTrim;
    const label=`${name} trim_AB1=${trim.start+1}-${trim.end} orientation=${r.orientation} rCRS=${s.rcrsStart}-${s.rcrsEnd} wraps_origin=${s.wrapsRcrs} accepted=${s.accepted}`;
    if(kind==='fasta'||kind==='fasta-gzip')downloadFasta(name+'_trimmed.fasta','>'+label+'\n'+wrap(r.sequence)+'\n',kind==='fasta-gzip');
    if(kind==='alignment')download(name+'_alignment.fasta','>rCRS_aligned rCRS='+s.rcrsStart+'-'+s.rcrsEnd+'\n'+wrap(r.alignment.reference)+'\n>'+label+'\n'+wrap(r.alignment.query)+'\n');
    if(kind==='variants'){
      const rows=[['type','rcrs_position_or_between_anchors','fasta_position_or_between_anchors','ref','alt','read_pos_AB1','basecaller_phred','flank_phred_min','low_quality_Q20','placement_ambiguous','left_anchor_rcrs','right_anchor_rcrs','left_anchor_observed','right_anchor_observed','alignment_accepted','note']];
      for(const v of r.variants)rows.push([v.type,anchorText(v,'rcrsPos'),anchorText(v,'fastaPos'),v.ref,v.alt,v.readPos,v.quality,v.flankQuality,v.lowQuality,v.placementAmbiguous,v.leftAnchor?.rcrsPos,v.rightAnchor?.rcrsPos,v.leftAnchor?.observed,v.rightAnchor?.observed,s.accepted,v.note]);
      download(name+'_differences.tsv',tsv(rows),'text/tab-separated-values;charset=utf-8');
    }
    if(kind==='quality'){
      const rows=[['read_position_AB1','original_base','original_phred','retained','fasta_position','rcrs_position','aligned_base','alignment_op']];
      for(let i=0;i<state.read.sequence.length;i++){const c=state.mapping.get(i);rows.push([i+1,state.read.sequence[i],state.read.qualities?.[i],i>=trim.start&&i<trim.end,c?.fastaPos,c?.rcrsPos,c?.readBase,c?.op]);}
      download(name+'_qualities.tsv',tsv(rows),'text/tab-separated-values;charset=utf-8');
    }
    if(kind==='report')download(name+'_report.json',JSON.stringify(report(),null,2)+'\n','application/json');
  }
  $('review-action').addEventListener('change',()=>renderReview(true));
  $('review-apply').addEventListener('click',applyReview);
  $('review-value').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();applyReview();}});
  $('review-undo').addEventListener('click',()=>{if(!$('review-undo').disabled&&Review.undo(activeSession.draft)){redrawReview();text('review-feedback','Ultima modifica annullata.');}});
  $('review-reset').addEventListener('click',()=>{if(!$('review-reset').disabled&&window.confirm(t('Ripristinare tutte le chiamate originali di questa lettura?'))){Review.clear(activeSession.draft);redrawReview();text('review-feedback','Chiamate originali ripristinate.');}});
  $('export-edited').addEventListener('click',()=>exportReview('fasta'));
  $('export-edited-result').addEventListener('click',()=>exportReview('fasta'));
  for(const id of ['export-edited-gzip','export-edited-result-gzip'])$(id).addEventListener('click',()=>exportReview('fasta-gzip'));
  $('export-edits').addEventListener('click',()=>exportReview('log'));
  $('ab1-file').addEventListener('change',event=>{const files=Array.from(event.target.files);event.target.value='';loadReads(files);});
  for(const id of readSelectors)$(id).addEventListener('change',event=>{if(!loading&&!state.busy&&!referenceLoading)restoreSession(sessions[Number(event.target.value)]);});
  $('remove-read').addEventListener('click',removeActiveRead);
  $('sample-group').addEventListener('input',event=>{if(activeSession){activeSession.group=event.target.value.trim();refreshReadList(false);renderPairReview();}});
  $('fasta-file').addEventListener('change',async event=>{const file=event.target.files[0];if(!file||loading||state.busy||referenceLoading)return;referenceLoading=true;toggleControls();try{if(file.size>1000000)throw new Error('FASTA troppo grande per questa versione mtDNA.');setReference(Core.parseFasta(await file.text()));status('Reference verificata base per base. Prima posizione FASTA = rCRS '+state.origin+'. Ricalcola l’allineamento.');}catch(error){status(error.message,'error');}finally{referenceLoading=false;toggleControls();event.target.value='';}});
  $('restore-reference').addEventListener('click',()=>{setReference({name:bundled.name,sequence:bundled.sequence});status('Reference rCRS_15990 ripristinata.');});
  for(const [triggerId,dialogId] of [['help-trim','trim-dialog'],['help-quality','quality-dialog']]){
    const trigger=$(triggerId),dialog=$(dialogId);
    trigger.addEventListener('click',()=>{if(!dialog.open)dialog.showModal();});
    dialog.querySelector('.help-close').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>trigger.focus());
  }
  $('auto-trim').addEventListener('click',()=>trimAuto());$('cutoff').addEventListener('change',()=>trimAuto());
  for(const id of ['trim-start','trim-end'])$(id).addEventListener('input',()=>{invalidate();state.autoEmpty=false;state.trimMethod='manuale';updateTrimInfo();status('Intervallo modificato. Premi «Allinea alla rCRS» per aggiornare i risultati.');});
  $('orientation').addEventListener('change',()=>{invalidate();status('Orientamento modificato. Ricalcola l’allineamento.');});
  $('reset-trim').addEventListener('click',()=>{invalidate();state.autoEmpty=false;state.trimMethod='nessuno';$('trim-start').value=1;$('trim-end').value=state.read.sequence.length;updateTrimInfo();status('Tutte le basi sono conservate. Controlla le estremità prima di allineare.');});
  $('analyze').addEventListener('click',analyze);
  let lastViewCount=Number($('view-count').value);
  function zoomTrace(count,fraction=.5,oldCount=lastViewCount,anchor=null){
    const reverse=traceReversed();const f=reverse?1-fraction:fraction;
    if(state.read){const actual=Math.min(oldCount,state.read.sequence.length-state.viewStart);const center=anchor??(state.selected!==null&&state.selected>=state.viewStart&&state.selected<state.viewStart+actual?state.selected:state.viewStart+f*(actual-1));state.viewStart=Math.round(center-f*(Math.min(count,state.read.sequence.length)-1));}
    $('view-count').value=String(count);lastViewCount=count;drawTrace();
  }
  $('view-count').addEventListener('change',()=>zoomTrace(Number($('view-count').value)));
  $('trace-slider').addEventListener('input',event=>{const value=Number(event.target.value);state.viewStart=traceReversed()?Number(event.target.max)-value:value;drawTrace();});
  $('prev-trace').addEventListener('click',()=>{state.viewStart+=(traceReversed()?1:-1)*Math.ceil(Number($('view-count').value)*.7);drawTrace();});
  $('next-trace').addEventListener('click',()=>{state.viewStart+=(traceReversed()?-1:1)*Math.ceil(Number($('view-count').value)*.7);drawTrace();});
  $('jump-coordinate').addEventListener('change',()=>{syncJumpInput();text('jump-feedback','');});
  $('jump-button').addEventListener('click',jumpToCoordinate);$('jump-base').addEventListener('keydown',e=>{if(e.key==='Enter')jumpToCoordinate();});
  // Pan directly on the trace in DISPLAY coordinates (rCRS direction after alignment).
  // The original AB1 indices and all analysis results remain unchanged.
  const traceCanvas=$('trace-canvas');
  let traceGesture=null, wheelRemainder=0, lastWheelTime=-Infinity;
  const touchPoints=new Map();let pinch=null, suppressTap=false;
  const canPanTrace=()=>Boolean(state.read&&!state.busy&&!loading&&!referenceLoading&&plotGeometry);
  function panTraceTo(start) {
    if(!canPanTrace())return;
    const max=Math.max(0,state.read.sequence.length-Number($('view-count').value));
    const next=Math.max(0,Math.min(max,Math.round(start)));
    if(next!==state.viewStart){state.viewStart=next;drawTrace();}
  }
  function inspectTraceAt(clientX) {
    if(!canPanTrace())return;
    const rect=traceCanvas.getBoundingClientRect(),g=plotGeometry,x=clientX-rect.left;
    if(x<g.left||x>g.right)return;
    const fraction=Math.max(0,Math.min(1,(x-g.left)/g.width));
    const sample=g.sampleLo+(g.reverse?1-fraction:fraction)*(g.sampleHi-g.sampleLo);
    let best=g.lo;
    for(let i=g.lo+1;i<g.hi;i++)if(Math.abs(state.read.peakPositions[i]-sample)<Math.abs(state.read.peakPositions[best]-sample))best=i;
    state.selected=best;syncJumpInput();text('jump-feedback','');drawTrace();renderInspector();
  }
  traceCanvas.addEventListener('wheel',event=>{
    // A horizontal two-finger scroll (or Shift+wheel) pans the trace.
    // Ordinary vertical scrolling and browser pinch/zoom remain available.
    if(!canPanTrace()||event.ctrlKey||traceGesture)return;
    let delta=event.deltaX;
    if(event.shiftKey&&Math.abs(delta)<Math.abs(event.deltaY))delta=event.deltaY;
    else if(Math.abs(delta)<=Math.abs(event.deltaY))return;
    if(!delta)return;
    event.preventDefault();
    const g=plotGeometry,unit=event.deltaMode===1?16:event.deltaMode===2?g.width:1;
    if(event.timeStamp-lastWheelTime>200)wheelRemainder=0;
    lastWheelTime=event.timeStamp;
    wheelRemainder+=delta*unit*(g.hi-g.lo)/g.width;
    const steps=Math.trunc(wheelRemainder);wheelRemainder-=steps;
    if(steps)panTraceTo(state.viewStart+(traceReversed()?-1:1)*steps);
  },{passive:false});
  function clearTraceGesture(){traceGesture=null;traceCanvas.classList.remove('is-panning');}
  traceCanvas.addEventListener('pointerdown',event=>{
    if(!canPanTrace()||event.button!==0)return;
    if(event.pointerType==='touch'){
      if(!touchPoints.size)suppressTap=false;
      touchPoints.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(touchPoints.size===2){
        clearTraceGesture();suppressTap=true;
        const [a,b]=touchPoints.values(),g=plotGeometry,rect=traceCanvas.getBoundingClientRect();
        const fraction=Math.max(0,Math.min(1,((a.x+b.x)/2-rect.left-g.left)/g.width));
        pinch={distance:Math.max(10,Math.hypot(a.x-b.x,a.y-b.y)),count:Number($('view-count').value),fraction,anchor:g.lo+(g.reverse?1-fraction:fraction)*(g.hi-g.lo-1),read:state.read};
        traceCanvas.setPointerCapture(event.pointerId);return;
      }
      if(touchPoints.size>2){pinch=null;clearTraceGesture();return;}
    }
    if(!event.isPrimary||suppressTap&&event.pointerType==='touch')return;
    const g=plotGeometry;
    traceGesture={id:event.pointerId,x:event.clientX,y:event.clientY,start:state.viewStart,
      basesPerPixel:(g.hi-g.lo)/g.width,direction:g.reverse?-1:1,axis:null,read:state.read};
    wheelRemainder=0;
    traceCanvas.setPointerCapture(event.pointerId);
  });
  traceCanvas.addEventListener('pointermove',event=>{
    if(touchPoints.has(event.pointerId))touchPoints.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pinch&&touchPoints.size===2&&pinch.read===state.read&&canPanTrace()){
      const [a,b]=touchPoints.values();const target=pinch.count*pinch.distance/Math.max(10,Math.hypot(a.x-b.x,a.y-b.y));
      const choices=[5,10,15,20,30,50,80,120];const count=choices.reduce((best,n)=>Math.abs(Math.log(n/target))<Math.abs(Math.log(best/target))?n:best);
      if(count!==Number($('view-count').value))zoomTrace(count,pinch.fraction,Number($('view-count').value),pinch.anchor);return;
    }
    if(suppressTap&&event.pointerType==='touch')return;
    const g=traceGesture;if(!g||event.pointerId!==g.id)return;
    if(!canPanTrace()||state.read!==g.read){clearTraceGesture();return;}
    const dx=event.clientX-g.x,dy=event.clientY-g.y;
    if(!g.axis&&Math.max(Math.abs(dx),Math.abs(dy))>=6){
      g.axis=Math.abs(dx)>=Math.abs(dy)?'x':'y';
      if(g.axis==='x')traceCanvas.classList.add('is-panning');
    }
    if(g.axis==='x')panTraceTo(g.start-g.direction*dx*g.basesPerPixel);
  });
  traceCanvas.addEventListener('pointerup',event=>{
    if(touchPoints.delete(event.pointerId)&&suppressTap){pinch=null;clearTraceGesture();if(!touchPoints.size)suppressTap=false;return;}
    const g=traceGesture;if(!g||event.pointerId!==g.id)return;
    clearTraceGesture();
    if(!canPanTrace()||state.read!==g.read)return;
    const dx=event.clientX-g.x,dy=event.clientY-g.y;
    if(!g.axis&&Math.max(Math.abs(dx),Math.abs(dy))<6)inspectTraceAt(event.clientX);
    else if(g.axis==='x')panTraceTo(g.start-g.direction*dx*g.basesPerPixel);
  });
  for(const type of ['pointercancel','lostpointercapture'])traceCanvas.addEventListener(type,event=>{
    if(touchPoints.delete(event.pointerId)){pinch=null;if(!touchPoints.size)suppressTap=false;}
    if(traceGesture?.id===event.pointerId)clearTraceGesture();
  });
  for(const [tab,other,panel,otherPanel] of [['tab-variants','tab-alignment','variants-panel','alignment-panel'],['tab-alignment','tab-variants','alignment-panel','variants-panel']])$(tab).addEventListener('click',()=>{$(tab).className='tab active';$(tab).setAttribute('aria-selected','true');$(other).className='tab';$(other).setAttribute('aria-selected','false');$(panel).hidden=false;$(otherPanel).hidden=true;});
  $('align-prev').addEventListener('click',()=>{state.alignmentPage--;renderAlignment();});$('align-next').addEventListener('click',()=>{state.alignmentPage++;renderAlignment();});
  for(const kind of ['fasta','fasta-gzip','alignment','variants','quality','report'])$('export-'+kind).addEventListener('click',()=>exportResults(kind));
  const drop=$('read-drop');for(const name of ['dragenter','dragover'])drop.addEventListener(name,e=>{e.preventDefault();drop.classList.add('dragging');});
  for(const name of ['dragleave','drop'])drop.addEventListener(name,e=>{e.preventDefault();drop.classList.remove('dragging');if(name==='drop')loadReads(e.dataTransfer.files);});
  $('theme-toggle').addEventListener('click',()=>{const next=document.documentElement.dataset.theme==='dark'?'light':'dark';applyTheme(next);savePreference('sangerlab-theme',next);});
  $('language-select').addEventListener('change',event=>setLanguage(event.target.value));
  initComparison();
  applyTheme(readPreference('sangerlab-theme')==='dark'?'dark':'light');
  new ResizeObserver(()=>drawTrace()).observe($('trace-canvas'));
  setReference({name:bundled.name,sequence:bundled.sequence});
  setLanguage(readPreference('sangerlab-language')==='en'?'en':'it');
  // Read-only snapshot for reproducible browser QA; no internal ABI metadata exposed.
  globalThis.SangerLab={getReport:()=>state.result?report():null};
})();
