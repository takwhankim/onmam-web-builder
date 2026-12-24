import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspectAttachment,collectAttachments,attachmentFromPost} from './board-attachments.mjs';
import {png,pdf,fixturePdf} from './tests/attachment-fixtures.mjs';
test('PNG CRC/dimensions, JPEG markers, PDF fixture xref, strict filename and MIME',()=>{const jpg=readFileSync(new URL('./fixture-assets/attachment-fixture.jpg',import.meta.url));for(const[b,n,t]of [[png,'합성.png','image/png'],[jpg,'합성.jpg','image/jpeg'],[pdf,'합성.pdf','application/pdf']])assert.ok(inspectAttachment(b,n,t).ok,n);
 assert.equal(inspectAttachment(png,'payload.exe','image/png').ok,false);assert.equal(inspectAttachment(png,'../bad.png','image/png').ok,false);assert.equal(inspectAttachment(png,'bad.pdf','application/pdf').ok,false);
 const broken=Buffer.from(png);broken[30]^=1;assert.equal(inspectAttachment(broken,'bad.png','image/png').ok,false);assert.equal(inspectAttachment(Buffer.concat([png,Buffer.from('extra')]),'bad.png','image/png').ok,false);assert.equal(inspectAttachment(pdf.subarray(0,-20),'bad.pdf','application/pdf').ok,false);assert.equal(inspectAttachment(fixturePdf('/OpenAction 4 0 R'),'bad.pdf','application/pdf').ok,false);
 assert.equal(inspectAttachment(Buffer.alloc(170*1024),'big.png','image/png').ok,false)
});
test('atomic multi upload and quota checks, no state writes',async()=>{const f=new FormData();f.append('attachments',new Blob([png],{type:'image/png'}),'合.png');const ctx={site:'A',state:{posts:[]},form:f};assert.equal((await collectAttachments(ctx)).ok,false);
 f.delete('attachments');f.append('attachments',new Blob([png],{type:'image/png'}),'fixture.png');f.append('attachments',new Blob([pdf],{type:'application/pdf'}),'fixture.pdf');
 const result=await collectAttachments(ctx);assert.ok(result.ok);assert.equal(result.attachments.length,2);assert.deepEqual(attachmentFromPost({attachments:result.attachments},result.attachments[0].id).data,png);
 assert.equal(ctx.state.posts.length,0);f.append('attachments',new Blob([Buffer.from('fake')],{type:'application/pdf'}),'bad.pdf');assert.equal((await collectAttachments(ctx)).ok,false);
 f.append('attachments',new Blob([pdf],{type:'application/pdf'}),'four.pdf');assert.equal((await collectAttachments(ctx)).ok,false)
});
