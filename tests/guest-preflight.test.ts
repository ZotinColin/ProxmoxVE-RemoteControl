import assert from 'node:assert/strict'
import {test} from 'node:test'
import {acceptsDisks,agentEnabled,ensureStopped,migrationPlan,snapshotTree} from '../src/guest/preflight.ts'

const vm={node:'n1',vmid:101,type:'qemu',id:'qemu/101'}
const opts={target:'n2',root:false,check:true,conntrack:true,storage:'',force:false}
const caps={'has-dbus-vmstate':1}

test('live disk migration checks local media, target storage and conntrack on both nodes',()=>{
  const disks=[{volid:'local:vm-101-disk-0',size:2**30},{volid:'local:state',is_vmstate:1}]
  const stats={...caps,running:1,local_disks:[...disks,{volid:'local:vm-101-cloudinit',cdrom:1}],not_allowed_nodes:{n2:{unavailable_storages:['local']}}}
  const rejected=migrationPlan(vm,stats,undefined,opts)
  assert.ok(rejected.errors.some(s=>s.includes('local')))
  assert.ok(rejected.warnings.some(s=>s.includes('连接')))
  assert.equal(rejected.params['with-conntrack-state'],undefined)
  const move=migrationPlan(vm,stats,caps,{...opts,storage:'fast'})
  assert.deepEqual(move.errors,[])
  assert.equal(move.volumes.length,2)
  assert.deepEqual(move.params,{target:'n2',targetstorage:'fast',online:true,'with-conntrack-state':true,'with-local-disks':true})
  assert.ok(!acceptsDisks('vm-vol',move.disks))
  assert.ok(acceptsDisks('vm-vol,vm-state',move.disks))
  assert.ok(acceptsDisks('images',move.disks))
  assert.ok(migrationPlan(vm,{running:0,local_disks:[{volid:'local:iso/os.iso',cdrom:1}]},undefined,opts).errors.length)
})
test('offline device override requires the privileged account and does not bypass failed mappings',()=>{
  const stats={running:0,local_resources:['usb0','hostpci0'],'mapped-resource-info':{hostpci0:{'live-migration':0}}}
  const override={...opts,root:true,force:true,storage:'ignored'}
  assert.ok(!migrationPlan(vm,stats,undefined,{...override,root:false}).canForce)
  assert.deepEqual(migrationPlan(vm,stats,undefined,override).params,{target:'n2',force:true})
  const blocked=migrationPlan(vm,{...stats,not_allowed_nodes:{n2:{'unavailable-resources':['hostpci0']}}},undefined,override)
  assert.ok(blocked.errors.some(s=>s.includes('hostpci0')))
  const live=migrationPlan(vm,{...stats,running:1},undefined,override)
  assert.ok(!live.canForce)
  assert.ok(live.errors.some(s=>s.includes('hostpci0')))
  assert.equal(live.params.force,undefined)
})
test('container migration observes HA and guest identity, uses restart not online',()=>{
  const stats={running:1,'dependent-ha-resources':['vm:102'],'not-allowed-nodes':{n2:{
    'guest-identity-unsupported':{version:'8.4','required-version':'9.2'},
    'blocking-ha-resources':[{sid:'ct:103',cause:'resource-affinity'}]
  }}}
  const plan=migrationPlan({...vm,type:'lxc'},stats,undefined,{...opts,check:false})
  assert.ok(plan.warnings.some(s=>s.includes('vm:102')))
  assert.ok(plan.errors.some(s=>s.includes('ct:103')))
  assert.ok(plan.errors.some(s=>s.includes('9.2')))
  assert.deepEqual(plan.params,{target:'n2',restart:true,'skip-config-check':true})
})
test('snapshot parent order, current state and effective agent flag',()=>{
  const tree=snapshotTree([{name:'current',parent:'b'},{name:'b',parent:'a'},{name:'a'}])
  assert.deepEqual(tree.map(({item,depth})=>[item.name,depth]),[['a',0],['b',1],['current',2]])
  assert.ok(agentEnabled('1,type=virtio'))
  assert.ok(agentEnabled('type=isa,enabled=1'))
  assert.ok(!agentEnabled('enabled=0,fstrim_cloned_disks=1'))
})
test('delete rechecks lock, power, protection and matching configuration digest',()=>{
  const stopped={status:'stopped'}
  ensureStopped(stopped,{digest:'a'},'a')
  assert.throws(()=>ensureStopped({...stopped,lock:'backup'},{}))
  assert.throws(()=>ensureStopped({status:'running'},{}))
  assert.throws(()=>ensureStopped(stopped,{protection:1}))
  assert.throws(()=>ensureStopped(stopped,{digest:'b'},'a'))
})
