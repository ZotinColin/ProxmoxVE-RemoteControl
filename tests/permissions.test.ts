import {test} from 'node:test'
import assert from 'node:assert/strict'
import {access} from '../src/permissions.ts'
test('non-inherited and inherited grants stay scoped to their own resource paths',()=>{
  const {can,any}=access({'/':{'Sys.Audit':0},'/vms':{'VM.Console':1},'/vms/1':{'VM.PowerMgmt':0}})
  assert.ok(can('/','Sys.Audit'))
  assert.ok(can('/vms/1','VM.PowerMgmt'))
  assert.ok(!can('/vms/11','VM.PowerMgmt'))
  assert.ok(!can('/vms/1','Sys.Audit'))
  assert.ok(can('/vms/2','VM.Console'))
  assert.ok(any('/vms','VM.PowerMgmt'))
  assert.ok(!can('/nodes/alpha','Sys.Console'))
})
