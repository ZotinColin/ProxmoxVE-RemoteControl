import assert from 'node:assert/strict'
import test from 'node:test'
import {storageParams} from '../src/infra/storageModel.ts'
import {mediaName,ociParts} from '../src/infra/media.ts'
import {baseVolume,sameLun,users} from '../src/infra/sanModel.ts'
import {locationFor,pageFor} from '../src/routes.ts'
import {score} from '../src/inventory.ts'

test('storage updates preserve secrets, digest and untouched options and clear node restriction',()=>{
  const source={digest:'rev',nodes:'lab',password:'hidden',type:'pbs',username:'operator@pbs'}
  const v={nodes:'',password:'',username:'operator@pbs',namespace:'prod'}
  assert.deepEqual(storageParams('pbs',v,source,['nodes','password','username','namespace'],true),{digest:'rev',delete:'nodes',namespace:'prod'})
})
test('media types check extensions and require an explicit format for img imports',()=>{
  assert.equal(mediaName('iso','test.iso',''),'test.iso')
  assert.equal(mediaName('import','test.img',''),undefined)
  assert.equal(mediaName('import','test.img','raw'),'test.img.raw')
  assert.equal(mediaName('iso','../test.iso',''),undefined)
  assert.equal(mediaName('vztmpl','disk.qcow2',''),undefined)
})
test('OCI registry port, tag and invalid repository',()=>{
  assert.deepEqual(ociParts('mirror.lan:5000/team/alpine:3.22'),{repo:'mirror.lan:5000/team/alpine',tag:'3.22'})
  assert.equal(ociParts('https://mirror.lan/team'),undefined)
  assert.equal(ociParts('library/alpine:'),undefined)
})
test('SAN volumes must match exact WWID and remain unused',()=>{
  const rows=[{volid:'store:0.0.dm-uuid-mpath-abc'},{volid:'flash:nvme-eui.1'}]
  assert.equal(baseVolume(rows,'iscsi','bc'),undefined)
  assert.equal(baseVolume(rows,'iscsi','abc'),rows[0].volid)
  assert.equal(baseVolume(rows,'nvmeof','eui.1'),rows[1].volid)
  const v={wwid:'a','by-id':'/dev/disk/by-id/a',size:999,usage:'unused'}
  assert.ok(sameLun(v,[v]))
  assert.ok(!sameLun(v,[{...v,usage:'lvm'}]))
  assert.ok(!sameLun(v,[{...v,'used-by-guest':100}],true))
  assert.ok(!sameLun(v,[{...v,'by-id':'/dev/sdb'}],true))
  assert.equal(users({'used-by-storage':['vol1']}),'vol1')
})
test('links restore an authorized resource tab without embedding profile or terminal commands',()=>{
  const r={id:'qemu/300',type:'qemu',node:'alpha',uid:'guest-unique'}
  const route=locationFor('inventory',{resource:r,kind:'guest',initial:'backup'})
  assert.equal(pageFor(route,[r],[],[]).page?.kind,'guest')
  assert.equal(pageFor(route,[],[],[]).page,undefined)
  assert.equal(locationFor('home',{kind:'console',resource:r,cmd:'upgrade'}),'#tab=home')
  assert.equal(score(r,'guest-unique'),10000)
  const history={kind:'tasks',node:'alpha',vmid:300} as const
  const url=locationFor('home',history)
  assert.deepEqual(pageFor(url,[r],[],[]).page,history)
  assert.equal(pageFor(url,[],[],[]).page,undefined)
})
