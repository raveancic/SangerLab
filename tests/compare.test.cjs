const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../src/compare.js');
const col=(rcrsPos,readIndex0,op='=')=>({rcrsPos,readIndex0,op});
test('canonical window crosses the circular origin and aligns insertion display slots',()=>{
 const a=C.indexAlignment({columns:[col(16569,0),col(null,1,'I'),col(null,2,'I'),col(1,3),col(2,null,'D')]},16569);
 const b=C.indexAlignment({columns:[col(16569,5),col(1,4),col(2,3)]},16569);
 const slots=C.windowColumns([a,b],1,3,16569);
 assert.deepEqual(slots,[{pos:16569,ins:0},{pos:16569,ins:1},{pos:16569,ins:2},{pos:1,ins:0},{pos:2,ins:0}]);
 assert.equal(C.columnAt(a,slots[2]).readIndex0,2);assert.equal(C.columnAt(b,slots[2]),undefined);assert.equal(C.emptyInsertion(b,slots[2],16569),true);assert.equal(C.emptyInsertion(a,slots[2],16569),false);
 assert.equal(C.columnAt(a,slots[4]).op,'D');assert.equal(C.columnAt(b,slots[3]).readIndex0,4);
});
test('terminal insertions and uncovered sites are not projected as reference calls',()=>{
 const a=C.indexAlignment({columns:[col(null,0,'I'),col(10,1),col(11,2),col(null,3,'I')]},16569);
 assert.equal(a.insertions.size,0);assert.equal(C.columnAt(a,{pos:9,ins:0}),undefined);
});
test('reverse display reverses signal interval but preserves original peak',()=>{
 const r={peakPositions:[10,24,44],sampleCount:60};
 assert.deepEqual(C.peakBounds(r,1,false),{start:17,peak:24,end:34});
 assert.deepEqual(C.peakBounds(r,1,true),{start:34,peak:24,end:17});
});
test('comparison permits rejected alignments only with usable paired coordinates',()=>{
 const r={summary:{accepted:false,referenceSpan:2},columns:[col(16569,0),col(1,1)]};
 assert.equal(C.canCompare(r,16569),true);
 assert.equal(C.canCompare({...r,summary:{...r.summary,accepted:true}},16569),true);
 assert.equal(C.canCompare(null,16569),false);
 assert.equal(C.canCompare({...r,summary:{...r.summary,referenceSpan:0}},16569),false);
 assert.equal(C.canCompare({...r,columns:[col(null,0,'I'),col(1,null,'D')]},16569),false);
});
