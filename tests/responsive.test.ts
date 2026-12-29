import test from 'node:test'
import assert from 'node:assert/strict'
import {visibleTabCount,windowPosition,windowSize} from '../src/layout.ts'

test('tabs keep the selected label and reserve a complete expand target',()=>{
  const widths=[50,50,50,50,139]
  assert.equal(visibleTabCount(widths,1,351,3),5)
  assert.equal(visibleTabCount(widths,0,240,3),3)
  assert.equal(visibleTabCount(widths,4,245,3),2)
  assert.equal(visibleTabCount(widths,4,240,3),1)
  assert.equal(visibleTabCount([129,130],1,240,3),1)
  assert.equal(visibleTabCount([56,56],1,115,3),2)
})

test('floating window and all of its controls remain on screen after dragging, rotating and expanding',()=>{
  const frame={width:1920,height:1080},controls=168
  for(const [width,height] of [[320,540],[375,720],[740,320],[812,205],[1024,768]]){
    const viewport={width,height}
    const size=windowSize(frame,controls,viewport)
    const low=windowPosition({x:-25,y:-16},size,viewport)
    const high=windowPosition({x:850,y:1450},size,viewport)
    assert.deepEqual(low,{x:8,y:8})
    assert.ok(size.width+high.x<=width-8)
    assert.ok(size.height+high.y<=height-8)
    assert.ok(size.height>controls)
    assert.ok(size.width<=560)
  }
})

test('floating window respects the page header, side rail and task dock if space permits',()=>{
  const viewport={width:1024,height:768},area={left:120,top:80,right:1000,bottom:570}
  assert.deepEqual(windowPosition({x:0,y:800},{width:400,height:280},viewport,area),{x:124,y:286})
  assert.deepEqual(windowPosition({x:650,y:0},{width:400,height:56},viewport,area),{x:596,y:84})
  const landscape={width:736,height:320}
  const size=windowSize({width:768,height:480},104,landscape,266)
  const pos=windowPosition({x:8,y:8},size,landscape,{left:0,top:54,right:736,bottom:320})
  assert.ok(pos.y>=58)
  assert.ok(pos.y+size.height<=312)
})
