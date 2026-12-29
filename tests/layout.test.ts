import assert from 'node:assert/strict'
import test from 'node:test'
import {keyCaption,keyGroups,keyPresets,keyStrip,setSlot} from '../src/console/layout.ts'
import {keyEvent} from '../src/console/keys.ts'
import {terminalKey} from '../src/console/terminal.ts'

test('eight launcher positions swap without duplicating or losing original keys',()=>{
  const first=keyPresets('shell').默认
  const swapped=setSlot(first,0,'Ctrl C')
  assert.equal(first[0],'Esc')
  assert.deepEqual(swapped.slice(0,4),['Ctrl C','Tab','Ctrl','Esc'])
  const custom=setSlot(swapped,2,'F11')
  const strip=keyStrip('shell',custom)
  assert.deepEqual(strip.slice(0,8),custom)
  assert.equal(strip.length,new Set(strip).size)
  for(const key of first)assert.ok(strip.includes(key))
  assert.equal(keyCaption('Ctrl C'),'^C')
  assert.equal(keyCaption('Alt b'),'M-b')
})

test('all presets and configurable keys have a matching keyboard action',()=>{
  for(const mode of ['vnc','shell'] as const){
    const choices=Object.values(keyGroups(mode)).flat()
    for(const keys of Object.values(keyPresets(mode))){
      assert.equal(keys.length,8)
      assert.equal(new Set(keys).size,8)
      for(const key of keys)assert.ok(choices.includes(key),key)
    }
    for(const key of choices){
      if(['Ctrl','Alt','Shift','Win'].includes(key))continue
      if(mode==='vnc'){
        const pressed:number[]=[]
        keyEvent(key,s=>pressed.push(s))
        assert.equal(pressed.length,1,key)
      }else{
        const [prefix,name]=key.split(' ')
        const sequence=name?terminalKey(name,{[prefix]:true}):terminalKey(key)
        assert.ok(sequence&&sequence!==key,key)
      }
    }
  }
})
