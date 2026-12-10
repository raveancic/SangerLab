const {test}=require('node:test');
const assert=require('node:assert/strict');
const R=require('../src/review.js');
const original='ACGTTACA',trim={start:1,end:7};
test('substitution, remove erroneous call, insert missing calls, undo and restore',()=>{
 const d=R.create();
 assert.equal(R.preview(d,original,trim).sequence,'CGTTAC');
 R.change(d,original,trim,2,'replace','a');
 R.change(d,original,trim,3,'delete');
 R.change(d,original,trim,4,'after','GG');
 assert.equal(R.preview(d,original,trim).sequence,'CATGGAC');
 assert.deepEqual(R.preview(d,original,trim).edits.map(e=>e.type),['substitution','deletion','insertion']);
 assert.ok(R.preview(d,original,trim).edits.every(e=>e.editedPhred===null));
 assert.deepEqual(R.preview(d,original,trim).edits[2].betweenAB1,[5,6]);
 R.undo(d);assert.equal(R.preview(d,original,trim).sequence,'CATAC');
 R.change(d,original,trim,2,'restore');assert.equal(R.preview(d,original,trim).sequence,'CGTAC');
 R.clear(d);assert.equal(R.preview(d,original,trim).sequence,'CGTTAC');
});
test('reverse display input is converted to stable raw AB1 coordinates',()=>{
 const d=R.create();
 R.change(d,original,trim,2,'replace','T',true); // raw G -> A
 R.change(d,original,trim,4,'before','AG',true); // raw boundary after index 4, CT
 assert.equal(R.preview(d,original,trim).sequence,'CATTCTAC');
 assert.equal(R.preview(d,original,trim,true).sequence,'GTAGAATG');
 assert.equal(R.preview(d,original,trim).edits[0].edited,'A');
 assert.deepEqual(R.preview(d,original,trim).edits[1].betweenAB1,[5,6]);
 R.change(d,original,trim,5,'after','',true);assert.equal(R.preview(d,original,trim,true).sequence,'GTAATG');
 R.undo(d);assert.equal(R.preview(d,original,trim,true).sequence,'GTAGAATG');
});
test('trim excludes edits outside it and cannot silently move an insertion',()=>{
 const d=R.create();R.change(d,original,trim,1,'delete');R.change(d,original,trim,3,'after','NN');
 let p=R.preview(d,original,{start:4,end:7});assert.equal(p.sequence,'TAC');assert.equal(p.excludedEditCount,2);
 p=R.preview(d,original,{start:3,end:6});assert.equal(p.sequence,'TNNTA');assert.equal(p.excludedEditCount,1);
 assert.equal(R.preview(d,original,trim).edits.length,2);
});
test('invalid bases and terminal boundaries rejected without mutation; no-op does not add undo',()=>{
 const d=R.create();assert.equal(R.change(d,original,trim,1,'replace','C'),false);
 for(const a of [[0,'replace','A'],[1,'before','A'],[6,'after','A'],[1,'replace','AA'],[2,'after','A-'],[2,'after','A'.repeat(101)]])assert.throws(()=>R.change(d,original,trim,...a));
 assert.equal(d.history.length,0);assert.equal(R.undo(d),false);
 const single={start:1,end:2};R.change(d,original,single,1,'delete');assert.equal(R.preview(d,original,single,true).sequence,'');
});
