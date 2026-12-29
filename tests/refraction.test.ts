import test from 'node:test'
import assert from 'node:assert/strict'
import {lensMap,bleed,scale} from '../src/refraction.ts'

type MapData=ReturnType<typeof lensMap>
function sample(map:MapData,x:number,y:number){
  const p=4*(map.cols*y+x)
  return Array.from(map.data.subarray(p,p+2),v=>(v/255-.5)*scale)
}
test('the glass field keeps its centre neutral and bends opposing rims symmetrically',()=>{
  const map=lensMap(320,56,28,'bottom')
  assert.ok(sample(map,160,28).every(offset=>Math.abs(offset)<.15))
  const left=sample(map,0,28)[0],right=sample(map,319,28)[0]
  assert.ok(left>6&&right< -6)
  assert.ok(Math.abs(left+right)<.3)
  assert.ok(sample(map,160,13)[1]<sample(map,160,1)[1])
  assert.ok(sample(map,40,1)[0]>1&&sample(map,279,1)[0]< -1)
})
test('only the content-facing bevel reaches into the adjacent scroll area',()=>{
  const top=lensMap(320,56,28,'bottom'),bottom=lensMap(320,56,28,'top')
  const a=sample(top,160,55)[1],b=sample(bottom,160,bleed)[1]
  assert.equal(top.rows,56+bleed)
  assert.equal(bottom.rows,56+bleed)
  assert.ok(a>18&&a<bleed&&b< -18&&b> -bleed)
  assert.ok(Math.abs(a+b)<.3)
  assert.ok(sample(top,160,0)[1]>0)
  assert.ok(sample(bottom,160,55+bleed)[1]<0)
})
test('the side rail has no overscan and tablet maps use a bounded number of samples',()=>{
  const rail=lensMap(88,300,38,'rail')
  assert.equal(rail.rows,300)
  assert.equal(rail.cols,88)
  const wide=lensMap(1920,64,28,'bottom')
  assert.ok(wide.cols<=512&&wide.data.byteLength<64*1024)
})
