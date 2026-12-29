import assert from 'node:assert/strict'
import {test} from 'node:test'
import {failedQuery,queryGroup} from '../src/query.ts'

test('overlapping panels share one pending read, never across parameters, logins or writes',async()=>{
  const read=queryGroup()
  let calls=0
  const request=async()=>++calls
  const first=read('cpu-hour',request)
  assert.equal(read('cpu-hour',request),first)
  const daily=read('cpu-day',request)
  const next=queryGroup()('cpu-hour',request)
  assert.deepEqual(await Promise.all([first,daily,next]),[1,2,3])
  assert.equal(await read('cpu-hour',request),4)
})

test('a failed read releases its slot for the next manual or scheduled refresh',async()=>{
  const read=queryGroup()
  const first=read('tasks',async()=>{throw Error('offline')})
  assert.equal(read('tasks',async()=>[]),first)
  await assert.rejects(first,/offline/)
  assert.deepEqual(await read('tasks',async()=>['ok']),['ok'])
})

test('only temporary failures keep the last chart and its original timestamp',()=>{
  const path='/nodes/pve/rrddata'
  const before={key:'cpu-hour',updated:1234,data:[{cpu:.25}],error:'',loading:true}
  const error={message:'offline',retryable:true}
  assert.deepEqual(failedQuery(before,path,error),{...before,error:'offline',loading:false})
  for(const status of [undefined,400,401,403,404,500]){
    const result=failedQuery(before,path,{message:'invalid',status})
    assert.equal(result.data,undefined)
    assert.equal(result.updated,0)
    assert.equal(result.error,'invalid')
  }
  assert.equal(failedQuery(before,'/cluster/resources',{message:'forbidden',status:403}).data,undefined)
})
