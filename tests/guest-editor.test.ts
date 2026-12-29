import assert from 'node:assert/strict'
import {test} from 'node:test'
import {computeValues,diskValue,nicValue,props,readBackup,restoreOptions,validKeys} from '../src/guest/editorParams.ts'

test('NIC edits leave unmanaged properties intact, remove stale model and gateway',()=>{
  const vm=props(nicValue(true,'virtio=AA:BB:CC:DD:EE:FF,queues=4,trunks=1;3',{model:'e1000',mac:'AA:BB:CC:DD:EE:01'}))
  assert.equal(vm.model,'e1000')
  assert.equal(vm.trunks,'1;3')
  assert.equal(vm.queues,undefined)
  const ct=props(nicValue(false,'ip=10.0.0.1/24,gw=10.0.0.254',{mode:'dhcp',mode6:'auto',iface:'eth1'}))
  assert.deepEqual([ct.ip,ct.ip6,ct.gw],['dhcp','auto',undefined])
})
test('disk properties and container ID maps serialize separately',()=>{
  assert.equal(diskValue(true,{'disk.cache':'writeback'},'local:disk-0,serial=xyz'),'local:disk-0,serial=xyz,cache=writeback')
  const volume=diskValue(false,{mapping:'yes','maptype.0':'g','ct.0':'2','host.0':'3','count.0':'4',storage:'local',size:'5','disk.mp':'/app'})
  assert.equal(volume,'local:5,mp=/app,idmap=g:2:3:4')
})
test('CPU edits retain extra properties and encode signed flags',()=>{
  const values=computeValues(true,{cpu:'host','flag.aes':'+',memory:'4096'},{cpu:'kvm64,hidden=1'})
  assert.equal(values.cpu,'host,hidden=1,flags=+aes')
})
test('restore distinguishes new IDs, identity override and live restores',()=>{
  const backup=readBackup('meta: uid=abc,ctime=123\n#qmdump#map: scsi0:disk:local:raw:\n')
  assert.equal(backup.uid,'abc')
  assert.deepEqual(backup.stores,['local'])
  const fresh=restoreOptions(false,'local:backup',{vmid:'100',mismatch:'on',unprivileged:'0'},false,false)
  assert.equal(fresh['allow-identity-mismatch'],undefined)
  assert.equal(fresh.unprivileged,'0')
  const live=restoreOptions(true,'pbs:backup',{vmid:'101',mismatch:'on',start:'1'},true,true)
  assert.equal(live['allow-identity-mismatch'],true)
  assert.equal(live.start,undefined)
  assert.ok(live['live-restore'])
})
test('SSH file parser rejects pasted private key material or an invalid second line',()=>{
  assert.ok(!validKeys('-----BEGIN OPENSSH PRIVATE KEY-----'))
  assert.ok(!validKeys('ssh-ed25519 YWJj key\ninvalid'))
})

import {guestRights} from '../src/guest/rights.ts'

test('device rights distinguish Cloud-Init from plain CD-ROM and memory from CPU',()=>{
  const vm={id:'qemu/200',type:'qemu',node:'pve',vmid:200}
  const can=(path:string,privilege:string)=>path==='/vms/200'&&['VM.Config.CDROM','VM.Config.Memory'].includes(privilege)
  const {edit}=guestRights(vm,{ide2:'local:cloudinit,media=cdrom',ide3:'none,media=cdrom'},{can,any:()=>false},false)
  assert.ok(edit('ide3')&&!edit('ide2')&&!edit('hostpci0'))
  assert.ok(edit('memory')&&!edit('cores'))
  assert.deepEqual(computeValues(true,{memory:'2048'},{cpu:'host,flags=+aes'}),{memory:'2048'})
})
