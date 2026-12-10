/* Manual review layer: original AB1 coordinates, no synthetic peaks or qualities. MIT. */
(function(root){
  'use strict';
  const Core=root.SangerCore || (typeof require==='function'?require('./core.js'):null);
  const DNA=/^[ACGTRYSWKMBDHVN]*$/;
  const create=()=>({bases:new Map(),insertions:new Map(),history:[]});
  const orient=(sequence,reverse)=>reverse&&sequence?Core.reverseComplement(sequence):sequence;
  // Boundary b is between original zero-based indices b-1 and b.
  const boundary=(index,side,reverse)=>index+((side==='after')!==reverse?1:0);
  function validIndex(i,lo,hi){return Number.isInteger(i)&&i>=lo&&i<hi;}
  function change(draft,original,trim,index,action,value,reverse=false){
    if(!validIndex(index,trim.start,trim.end))throw Error('Seleziona una base conservata nel trimming.');
    let target='bases',key=index,next;
    const input=String(value??'').trim().toUpperCase();
    if(action==='replace'){
      if(input.length!==1||!DNA.test(input))throw Error('Inserisci una sola base DNA IUPAC.');
      next=orient(input,reverse);if(next===original[index])next=undefined;
    }else if(action==='delete')next='';
    else if(action==='restore')next=undefined;
    else if(action==='before'||action==='after'){
      target='insertions';key=boundary(index,action,reverse);
      if(!validIndex(key,trim.start+1,trim.end))throw Error('Inserimento possibile solo tra due basi conservate.');
      if(input.length>100||!DNA.test(input))throw Error('Inserisci fino a 100 basi DNA IUPAC, senza spazi o gap.');
      next=orient(input,reverse)||undefined;
    }else throw Error('Azione di revisione non valida.');
    const map=draft[target],previous=map.get(key);
    if(previous===next)return false;
    if(next===undefined)map.delete(key);else map.set(key,next);
    draft.history.push({target,key,previous,next});return true;
  }
  function undo(draft){const op=draft.history.pop();if(!op)return false;
    if(op.previous===undefined)draft[op.target].delete(op.key);else draft[op.target].set(op.key,op.previous);return true;}
  function clear(draft){draft.bases.clear();draft.insertions.clear();draft.history.length=0;}
  function preview(draft,original,trim,reverse=false){
    let sequence='';const edits=[];
    for(let i=trim.start;i<trim.end;i++){
      if(i>trim.start&&draft.insertions.has(i)){
        const inserted=draft.insertions.get(i);sequence+=inserted;
        edits.push({type:'insertion',betweenAB1:[i,i+1],original:'',edited:inserted,editedPhred:null});
      }
      if(draft.bases.has(i)){
        const base=draft.bases.get(i);sequence+=base;
        edits.push({type:base?'substitution':'deletion',positionAB1:i+1,original:original[i],edited:base,editedPhred:null});
      }else sequence+=original[i];
    }
    return {sequence:orient(sequence,reverse),edits,excludedEditCount:draft.bases.size+draft.insertions.size-edits.length};
  }
  const api={create,orient,boundary,change,undo,clear,preview};
  root.SangerReview=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
