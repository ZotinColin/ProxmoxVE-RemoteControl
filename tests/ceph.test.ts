import assert from 'node:assert/strict'
import {test} from 'node:test'
import {latestVersion,localVersion,osdCounts,pgSeverity,recommendedMinimum,restartBlocks,restartPlan,setupStage} from '../src/ceph/model.ts'

test('only explicit Ceph installation and configuration failures offer setup',()=>{
  assert.equal(setupStage('binary not installed: /usr/bin/ceph'),'install')
  assert.equal(setupStage('pveceph configuration not initialized - missing file'),'configure')
  assert.equal(setupStage('当前账户没有操作权限'),undefined)
  assert.equal(setupStage('connection timed out'),undefined)
})

const meta={
  node:{east:{version:{str:'19.2.9'}},west:{version:{str:'19.2.10'}}},
  osd:[{id:1,hostname:'east.local',ceph_version_short:'19.2.8'},{id:2,hostname:'west',ceph_version_short:'19.2.10'}],
}
test('installed version comparison is numeric and install ignores stale local metadata',()=>{
  assert.equal(latestVersion(meta),'19.2.10')
  assert.equal(latestVersion(meta,'west'),'19.2.9')
  assert.equal(localVersion(meta,'east.example'),'19.2.9')
})

test('restart filters by host and version and rechecks daemon-specific blockers',()=>{
  assert.deepEqual(restartPlan(meta,'osd','east',true).map(d=>d.id),[1])
  assert.equal(restartPlan(meta,'osd','west',true).length,0)
  assert.equal(restartPlan(meta,'osd','',false).length,2)
  const status={health:{checks:{
    A:{severity:'HEALTH_ERR','blocks-restart':{mon:true}},
    B:{severity:'HEALTH_WARN','blocks-restart':{mon:true,osd:true}}
  }}}
  assert.equal(restartBlocks(status,'osd').fatal,false)
  assert.equal(restartBlocks(status,'mon').fatal,true)
  assert.equal(restartBlocks(status,'mgr').checks.length,0)
  assert.notEqual(restartBlocks(status,'mon').signature,restartBlocks(status,'osd').signature)
})

test('PG severity retains compound names and OSD in/out counts reconcile',()=>{
  assert.equal(pgSeverity('active+clean'),1)
  assert.equal(pgSeverity('active+clean+scrubbing'),2)
  assert.equal(pgSeverity('active+undersized+degraded'),3)
  assert.equal(pgSeverity('active+degraded+backfill_toofull'),4)
  assert.deepEqual(osdCounts({health:{checks:{OSD_DOWN:{summary:{message:'2 osds down'}}}},osdmap:{num_osds:10,num_in_osds:8,num_up_osds:7}}),
    {upIn:6,downIn:2,upOut:1,downOut:1})
})

test('replica suggestions distinguish cluster bootstrap from pool editing',()=>{
  assert.equal(recommendedMinimum(2),2)
  assert.equal(recommendedMinimum(4),2)
  assert.equal(recommendedMinimum(4,true),3)
  assert.equal(recommendedMinimum(7,true),4)
})
