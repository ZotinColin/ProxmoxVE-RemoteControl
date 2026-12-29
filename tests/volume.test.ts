import test from 'node:test'
import assert from 'node:assert/strict'
import {volumeOwner,backupType} from '../src/infra/volume.ts'
const disk={volid:'vm:100/vm-100-disk-0.qcow2'}
const store={type:'storage',node:'alpha',id:'storage/alpha/vm',shared:0}
const guest={type:'lxc',node:'alpha',id:'lxc/100',vmid:100}
test('same-node and shared guest disks cannot be removed from the volume list',()=>{
  assert.equal(volumeOwner(disk,store,[guest])?.blocked,true)
  const remote={...guest,node:'beta'}
  assert.equal(volumeOwner(disk,store,[remote])?.blocked,false)
  assert.equal(volumeOwner(disk,store,[remote,{...store,shared:1}])?.blocked,true)
  assert.equal(volumeOwner({volid:'vm:subvol-101-disk-0'},store,[])?.vmid,101)
  assert.equal(volumeOwner({volid:'vm:iso/100.iso'},store,[guest]),undefined)
})
test('backup VMID never identifies a live disk',()=>{
  const v={vmid:100,volid:'vm:backup/ct/100/2026'}
  assert.equal(volumeOwner(v,store,[guest]),undefined)
  assert.equal(backupType(v),'lxc')
  assert.equal(backupType({format:'pbs-vm'}),'qemu')
})
