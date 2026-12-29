import {test} from 'node:test'
import assert from 'node:assert/strict'
import {backupNowParams,editorParams,stringValue} from '../src/infra/params.ts'

test('an infrastructure edit only changes visible fields and distinguishes clearing from absence',()=>{
  const input=[{key:'gateway',clear:'delete'},{key:'comments',clear:'empty'},{key:'autostart'},{key:'mtu'},{key:'password',kind:'password'}] as const
  const before={gateway:'192.168.1.1',comments:'old',autostart:'1',mtu:'1500',password:''}
  const update={gateway:'',comments:'',autostart:'0',mtu:'1500',password:' abc ',stale:'unrelated'}
  assert.deepEqual(editorParams([...input],before,before,update,true),{comments:'',autostart:'0',password:' abc ',delete:'gateway'})
  assert.equal(stringValue(false),'0')
})

test('manual backup preserves the target, exclusions and retention policy without leaking schedule keys into vzdump',()=>{
  const job={node:'pve1',id:'nightly',schedule:'1:00','next-run':42,enabled:true,vmid:'101,102',storage:'pbs',
    'prune-backups':{'keep-last':3,'keep-weekly':2},'exclude-path':['/dev','/tmp'],protected:false}
  assert.deepEqual(backupNowParams(job),{vmid:'101,102',storage:'pbs','prune-backups':'keep-last=3,keep-weekly=2','exclude-path':['/dev','/tmp'],protected:'0'})
})
