import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bytes,duration,percent,terminalFrame,listParams,resourcePath,taskNode} from '../src/model.ts'
import {demoRequest,sampleResources} from '../src/demo.ts'
import {createParams,restoreParams,bootDevices,freeSlot,passthroughValue} from '../src/guest/params.ts'

test('resource paths and request parameter presence',()=>{
  const node='pve-test'
  assert.equal(resourcePath({id:'qemu/100',node,type:'qemu',vmid:100}),'/nodes/pve-test/qemu/100')
  assert.equal(resourcePath({id:'storage/pve-test/nfs',node,type:'storage',storage:'nfs'}),'/nodes/pve-test/storage/nfs')
  assert.deepEqual(listParams({onboot:false,agent:true,cores:0,delete:undefined,comment:''}),{onboot:0,agent:1,cores:0,comment:''})
  assert.equal(taskNode('UPID:pve-02:1234:'),'pve-02')
})
test('zero and missing metrics stay distinct',()=>{
  assert.deepEqual([bytes(0),bytes(1024**3),percent(0),percent(.257),duration(65),bytes(undefined)],['0 B','1 GiB','0%','25.7%','1 分 5 秒','—'])
  assert.equal(duration(1630011,true),'18d 20h')
})
test('terminal length is UTF-8 bytes',()=>assert.equal(terminalFrame('主机\r'),'0:7:主机\r'))
test('demo is read only and has metrics for each host',async()=>{
  for(const r of sampleResources.filter(x=>x.type==='node')){
    const series=await demoRequest(resourcePath(r)+'/rrddata','GET',{timeframe:'hour'})
    assert.equal(series.at(-1).cpu,r.cpu)
  }
  for(const m of ['POST','DELETE','PUT']) await assert.rejects(demoRequest('/cluster/resources',m,{}),/演示/)
})
test('guests use the proper media, disk and restore keys',()=>{
  const f={vmid:'108',name:'test',storage:'local-lvm',size:'16',bus:'scsi',model:'virtio',bridge:'vmbr0',keys:'',media:'local:iso/debian.iso'}
  const vm=createParams(true,f)
  assert.equal(vm.scsi0,'local-lvm:16')
  assert.equal(vm.ide2,f.media+',media=cdrom')
  const ct=createParams(false,{...f,media:'local:vztmpl/debian.tar.zst'})
  assert.equal(ct.rootfs,'local-lvm:16')
  assert.match(String(ct.net0),/ip=dhcp/)
  assert.equal(restoreParams(true,'local:backup/test.vma.zst',f).archive,'local:backup/test.vma.zst')
  assert.equal(restoreParams(false,'local:backup/test.tar.zst',f).restore,true)
})
test('boot order preserves assigned devices and skips cloud-init and SPICE',()=>{
  const config={scsi0:'local:vm-100',net0:'virtio',ide2:'local:cloudinit',usb0:'spice',boot:'order=net0;scsi0'}
  assert.deepEqual(bootDevices(config),{all:['net0','scsi0'],enabled:['net0','scsi0']})
  assert.equal(freeSlot(config,'usb'),'usb1')
  assert.equal(passthroughValue('0000:02:00.1',false,true,{multi:'1',pcie:'1'}),'host=0000:02:00,pcie=1')
  assert.equal(passthroughValue('key',true,false,{usb3:'1'}),'mapping=key,usb3=1')
})
