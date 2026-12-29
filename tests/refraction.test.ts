import test from 'node:test'
import assert from 'node:assert/strict'
import {lensMap,scale} from '../src/refraction.ts'

type MapData=ReturnType<typeof lensMap>
function sample(map:MapData,x:number,y:number){
  const p=4*(map.cols*y+x)
  return Array.from(map.data.subarray(p,p+2),v=>(v/255-.5)*scale)
}
test('all four sides pull the actual backdrop inwards, with a flat reading area',()=>{
  const map=lensMap(320,60,30)
  for(const [x,y] of [[30,30],[160,24],[280,36]])assert.ok(sample(map,x,y).every(n=>Math.abs(n)<.15))
  const left=sample(map,0,30)[0],right=sample(map,319,30)[0]
  const top=sample(map,160,0)[1],bottom=sample(map,160,59)[1]
  assert.ok(left>18&&top>18)
  assert.ok(Math.abs(left+right)<.3&&Math.abs(top+bottom)<.3)
  assert.ok(sample(map,40,1)[0]>1&&sample(map,279,1)[0]< -1)
})
test('the bevel curls at the perimeter and relaxes continuously towards the centre',()=>{
  const map=lensMap(320,60,30)
  const bend=(y:number)=>sample(map,160,y)[1]
  assert.ok(bend(0)-bend(2)>2)
  assert.ok(bend(9)>3&&bend(19)<1)
  for(let i=1;i<29;i++)assert.ok(bend(i)<=bend(i-1))
  const [x,y]=sample(map,9,9)
  assert.ok(x>6&&y>6)
})
test('the sliding lens bends only the perimeter, keeping the label and icon clear',()=>{
  const thumb=lensMap(86,56,28,9)
  assert.ok(sample(thumb,43,0)[1]>6)
  for(const y of [9,13,27,42,46])assert.ok(sample(thumb,43,y).every(n=>Math.abs(n)<.15))
})
test('vertical and horizontal glass use the same profile without overscan',()=>{
  const rail=lensMap(60,320,30),bar=lensMap(320,60,30)
  assert.equal(rail.rows,320)
  for(const x of [30,60,160,258])for(const y of [0,2,8,27]){
    assert.deepEqual(sample(rail,y,x).reverse(),sample(bar,x,y))
  }
  const wide=lensMap(1920,64,28)
  assert.ok(wide.cols<=512&&wide.data.byteLength<64*1024)
})
