import assert from 'node:assert/strict'
import test from 'node:test'
import {openSession,selectMode,type ConsolePage} from '../src/console/sessions.ts'

const node:ConsolePage={kind:'console',resource:{type:'node',node:'pve01',id:'node/pve01'}}
const guest:ConsolePage={kind:'console',resource:{type:'qemu',node:'pve01',id:'qemu/101',vmid:101}}

test('retains the original session, promotes the chosen target and refuses to evict a third',()=>{
  const desktop=openSession([],guest,'html5')!
  const both=openSession(desktop,node,'xtermjs')!
  assert.equal(both[0],desktop[0])
  assert.equal(both.length,2)
  assert.notEqual(both[0].key,both[1].key)
  assert.equal(openSession(both,{...node,cmd:'upgrade'}),undefined)
  assert.equal(openSession(both,guest)!.at(-1),desktop[0])
  assert.equal(openSession(both,node)!.at(-1),both[1])
})

test('different modes of one guest can coexist, choosing an active mode reuses it',()=>{
  const initial=openSession([],guest)!
  const desktop=selectMode(initial,initial[0].key,'html5')
  const both=openSession(desktop,guest,'xtermjs')!
  assert.equal(both.length,2)
  assert.equal(openSession(both,guest)!.at(-1),both[1])
  assert.equal(openSession(both,guest,'html5')!.at(-1),both[0])
  const swapped=selectMode(both,both[1].key,'html5')
  assert.equal(swapped[0],both[1])
  assert.equal(swapped[1],desktop[0])
  assert.equal(selectMode(both,123,'html5'),both)
})

test('opening a maintenance entry again does not restart it or replace its arguments',()=>{
  const install:ConsolePage={...node,cmd:'ceph_install',opts:'reef'}
  const first=openSession([],install,'xtermjs')!
  const repeated=openSession(first,{...install,opts:'squid'},'html5')!
  assert.equal(repeated.length,1)
  assert.equal(repeated[0],first[0])
  assert.equal(openSession(first,node,'xtermjs')!.length,2)
})
