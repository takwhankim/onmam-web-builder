import test from 'node:test';import assert from 'node:assert/strict';
import {pageAddressInput,resolveAddress,collision,canonicalAddress} from './page-address.mjs';
const f=s=>{const f=new FormData();f.set('slug',s);return f};
test('per-site active and archived address reservation and canonical old alias',()=>{const n={id:'old-id',kind:'page',slug:'church-story',slugAliases:['first-story']};const state={menus:[n],menuTrash:[{nodes:[{id:'trash-id',slug:'trash-page'}]}]};
 assert.equal(resolveAddress(state,'first-story'),n);assert.equal(canonicalAddress(n),'church-story');assert.throws(()=>pageAddressInput(state,f('church-story')));assert.throws(()=>pageAddressInput(state,f('trash-page')));assert.throws(()=>pageAddressInput(state,f('trash-id')));assert.throws(()=>pageAddressInput(state,f('../bad')));
 const changed=pageAddressInput(state,f('second-story'),n);assert.deepEqual(changed,{slug:'second-story',slugAliases:['first-story','church-story']});assert.equal(collision(state,'church-story',n.id),false);assert.equal(resolveAddress(state,'trash-page'),null);
});
