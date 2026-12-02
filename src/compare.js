/* Reference-coordinate projection for comparative display only. MIT. */
(function(root){
  'use strict';
  const wrap=(pos,n)=>((pos-1)%n+n)%n+1;
  // A rejected alignment may still have usable read/reference coordinate pairs.
  function canCompare(result,n){
    return Boolean(result?.summary.referenceSpan>0 && result.columns.some(c=>Number.isInteger(c.rcrsPos)&&c.rcrsPos>=1&&c.rcrsPos<=n&&Number.isInteger(c.readIndex0)&&c.readIndex0>=0));
  }
  function indexAlignment(result,n){
    const bases=new Map(),insertions=new Map();
    let last=null,pending=[];
    for(const c of result.columns){
      if(c.rcrsPos===null){pending.push(c);continue;}
      if(last!==null&&pending.length&&wrap(last+1,n)===c.rcrsPos)insertions.set(last,pending);
      pending=[];last=c.rcrsPos;bases.set(last,c);
    }
    return {bases,insertions};
  }
  function windowColumns(indexes,center,count,n){
    const slots=[];
    const start=wrap(center-Math.floor(count/2),n);
    for(let i=0;i<count;i++){
      const pos=wrap(start+i,n);slots.push({pos,ins:0});
      // Insertion columns are display slots, not inferred homologous sites.
      if(i<count-1){const size=Math.max(0,...indexes.map(x=>x.insertions.get(pos)?.length||0));
        for(let j=1;j<=size;j++)slots.push({pos,ins:j});}
    }
    return slots;
  }
  function columnAt(index,slot){return slot.ins?index.insertions.get(slot.pos)?.[slot.ins-1]:index.bases.get(slot.pos);}
  function emptyInsertion(index,slot,n){return !!(slot.ins&&!columnAt(index,slot)&&index.bases.get(slot.pos)?.readIndex0!=null&&index.bases.get(wrap(slot.pos+1,n))?.readIndex0!=null);}
  // Piecewise linear coordinate transform: every called peak stays centered.
  // Midpoints use neighboring original AB1 samples, never fabricated signal.
  function peakBounds(read,i,reverse){
    const peaks=read.peakPositions,p=peaks[i];
    const lo=i?(peaks[i-1]+p)/2:Math.max(0,p-(peaks[1]-p||10)/2);
    const hi=i+1<peaks.length?(p+peaks[i+1])/2:Math.min(read.sampleCount-1,p+(p-peaks[i-1]||10)/2);
    return {start:reverse?hi:lo,peak:p,end:reverse?lo:hi};
  }
  const api={wrap,canCompare,indexAlignment,windowColumns,columnAt,emptyInsertion,peakBounds};
  root.SangerCompare=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
