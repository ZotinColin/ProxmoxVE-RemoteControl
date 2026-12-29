import test from 'node:test'
import assert from 'node:assert/strict'
import {groupNames,score} from '../src/inventory.ts'
import {planKey,prunePlan} from '../src/infra/prune.ts'
const r={id:'qemu/101',vmid:101,node:'lab-02',type:'qemu',name:'Linux',tags:'router;office'}
test('multi-key lookup ranks exact identifiers and splits tags',()=>{
  assert.ok(score(r,'qemu/101')>score(r,'101'))
  assert.ok(score(r,'linux LAB office')>0)
  assert.equal(score(r,'router staging'),-1)
  assert.deepEqual(groupNames(r,'tags',true,{}),['router','office'])
})
test('prune respects server decisions, does not count protected rows, and detects changed decisions',()=>{
  const rows=['remove','keep','protected','keep'].map((mark,i)=>({mark,ctime:i,volid:'v'+i}))
  assert.deepEqual(prunePlan(rows,{last:1,daily:2}).map(r=>r.reason),['最近 · 1','已保护','每天 · 1','将删除'])
  assert.equal(planKey(rows),planKey([...rows].reverse()))
  assert.notEqual(planKey(rows),planKey(rows.slice(1)))
})
