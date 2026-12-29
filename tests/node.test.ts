import {test} from 'node:test'
import assert from 'node:assert/strict'
import {diskTree,journalEntries,networkDiff,serviceControls,wearout} from '../src/infra/nodeOps.ts'

test('node service controls protect management services and respect systemd state',()=>{
  for(const service of ['pveproxy','pvedaemon','pve-cluster','pveproxy.service']){
    const controls=serviceControls({service,state:'running'})
    assert.equal(controls.stop,false)
    assert.equal(controls.reload,true)
    assert.equal(controls.start,false)
  }
  for(const unit of ['masked','masked-runtime','unknown','not-found']){
    assert.equal(serviceControls({service:'chrony',state:'dead','unit-state':unit}).start,false)
  }
  assert.equal(serviceControls({service:'chrony',state:'start','active-state':'activating'}).start,false)
  assert.equal(serviceControls({service:'chrony',state:'running'}).stop,true)
  assert.equal(serviceControls({service:'chrony',state:'dead','unit-state':'disabled'}).start,true)
})

test('network diff preserves context and excludes unified diff headers from change counts',()=>{
  const lines=networkDiff('--- /etc/network/interfaces\n+++ /etc/network/interfaces.new\n@@ -1 +1 @@\n-old\n+new\n unchanged\n')
  assert.deepEqual(lines.map(v=>v.change),['context','context','context','remove','add','context'])
  assert.equal(lines.at(-1)?.line,' unchanged')
})

test('node wearout uses remaining lifetime and partitions follow their parent',()=>{
  for(const value of [undefined,null,'','N/A','  ',false])assert.equal(wearout(value),'—')
  assert.equal(wearout('98'),'2%')
  assert.equal(wearout(0),'100%')
  assert.equal(wearout(100),'0%')
  const disks=diskTree([{devpath:'/dev/sda1',parent:'/dev/sda'},{devpath:'/dev/sda'},
    {devpath:'/dev/sdb',partitions:[{devpath:'/dev/sdb2'}]}])
  assert.deepEqual(disks.map(d=>d.partitions[0].devpath),['/dev/sda1','/dev/sdb2'])
})

test('structured journal separates filter hints, cursors, host, reboot and entries',()=>{
  const page=journalEntries([{ty:'identifiers',ids:['pve']},{ty:'units',names:['sshd']},
    {ty:'cursor',c:'first'},{ty:'host',h:'node1'},{ty:'reboot'},
    {t:1730000000000000,p:3,id:'pve',pid:42,msg:'one\ntwo'},{ty:'cursor',c:'last'}])
  assert.equal(page.older,'first')
  assert.deepEqual(page.units,['sshd'])
  assert.deepEqual(page.ids,['pve'])
  assert.equal(page.lines.length,2)
  assert.equal(page.lines[0].priority,3)
  assert.match(page.lines[0].text,/node1 · pve\[42\].*\none\ntwo/)
  assert.equal(page.lines[1].reboot,true)
  assert.deepEqual(journalEntries(['first','message','last']).lines,[{text:'message'}])
})
