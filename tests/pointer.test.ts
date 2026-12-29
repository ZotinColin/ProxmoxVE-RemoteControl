import test from 'node:test'
import assert from 'node:assert/strict'
import {align,desktopArea,fitScale,pointerFrame,toScreen,toGuest} from '../src/console/geometry.ts'
import {PointerController} from '../src/console/pointer.ts'
import {cleanText,hardwareAction,named,shortcut,symbol,riskyPaste} from '../src/console/keys.ts'
const frame={width:1600,height:900},box={width:400,height:600}
function session(){
  const events:number[][]=[]
  const pad=new PointerController(frame,box,b=>events.push([...b]),()=>{},()=>{})
  return {pad,events,masks:()=>events.map(e=>e[1])}
}
test('hardware shortcuts survive IME focus without duplicating normal text or plain-text paste',()=>{
  const event={code:'KeyC',key:'c',ctrlKey:false,shiftKey:false,altKey:false,metaKey:false}
  assert.equal(hardwareAction(event),undefined)
  assert.equal(hardwareAction({...event,key:'中',code:''}),undefined)
  assert.deepEqual(hardwareAction({...event,ctrlKey:true}),{key:'c',mods:['Ctrl']})
  assert.deepEqual(hardwareAction({...event,key:'ArrowRight',code:'ArrowRight',shiftKey:true,altKey:true}),{key:'→',mods:['Alt','Shift']})
  assert.equal(hardwareAction({...event,key:'V',code:'KeyV',ctrlKey:true,shiftKey:true}),undefined)
  assert.deepEqual(hardwareAction({...event,key:'Enter',code:'Enter'}),{key:'回车',mods:[]})
})
test('fits, bounds and magnifies around the same guest pixel',()=>{
  assert.equal(fitScale(frame,box),.25)
  const fit=align(frame,box,.25),tap={x:240,y:310},guest=toGuest(tap,fit)
  assert.deepEqual(guest,{x:960,y:490})
  assert.deepEqual(toScreen(guest,align(frame,box,2,guest,tap)),tap)
  assert.deepEqual(align(frame,box,1,{x:0,y:0}),{scale:1,x:0,y:0})
  assert.deepEqual([...pointerFrame({x:1599,y:899},4)],[5,4,6,63,3,131])
})
test('portrait pad preserves the fitted desktop, landscape uses the whole area',()=>{
  const area=desktopArea(frame,box,true)
  assert.ok(area.height<box.height)
  assert.equal(fitScale(frame,area),fitScale(frame,box))
  assert.equal(desktopArea(frame,box,true,.7).height,420)
  assert.equal(desktopArea(frame,box,true,1).height,box.height-154)
  assert.equal(fitScale(frame,desktopArea(frame,box,true,.15)),fitScale(frame,box))
  const landscape={width:730,height:300}
  assert.deepEqual(desktopArea(frame,landscape,true),landscape)
  assert.deepEqual(desktopArea(frame,box,false),box)
  const {pad,events}=session()
  pad.resize(frame,area)
  pad.down(1,{x:150,y:510},0);pad.down(2,{x:250,y:510},1)
  pad.move(1,{x:100,y:510});pad.move(2,{x:300,y:510})
  assert.deepEqual(pad.cursor,{x:area.width/2,y:area.height/2})
  assert.equal(events.length,0)
})
test('direct touch ignores letterboxing, sends right click and clamps drags',()=>{
  const {pad,masks,events}=session()
  pad.configure('touch',false)
  pad.down(1,{x:12,y:24},0);pad.end(1,{x:12,y:24},50)
  assert.equal(events.length,0)
  pad.down(1,{x:200,y:300},100);pad.end(1,{x:201,y:301},650)
  assert.deepEqual(events[0],[5,4,3,32,1,194])
  pad.down(1,{x:240,y:330},750);pad.end(1,{x:800,y:1100},1000)
  assert.deepEqual(masks(),[4,0,1,1,0])
  assert.deepEqual(events.at(-1),[5,0,6,63,3,131])
})
test('two finger pinch anchors content and does not click on lift',()=>{
  const {pad,events}=session()
  pad.down(1,{x:150,y:300},0);pad.down(2,{x:250,y:300},14)
  pad.move(1,{x:100,y:300});pad.move(2,{x:300,y:300})
  pad.end(1,{x:100,y:300},160);pad.end(2,{x:300,y:300},200)
  assert.equal(pad.view.scale,.5)
  assert.deepEqual(toScreen({x:800,y:450},pad.view),{x:200,y:300})
  assert.equal(events.length,0)
})
test('trackpad sends two finger scroll, keeps a drag held, cancels on read-only',()=>{
  const {pad,masks}=session()
  pad.down(1,{x:24,y:100},0);pad.down(2,{x:184,y:100},1)
  pad.move(1,{x:24,y:70});pad.move(2,{x:184,y:70})
  pad.end(1,{x:24,y:70},120);pad.end(2,{x:184,y:70},121)
  assert.deepEqual(masks(),[16,0])
  pad.toggleDrag()
  pad.down(1,{x:50,y:150},140);pad.end(1,{x:100,y:200},200)
  assert.equal(pad.held,true)
  pad.configure('touch',true)
  pad.click(1);pad.wheel(1);pad.mouse({x:55,y:267},1)
  pad.down(1,{x:120,y:300},260);pad.end(1,{x:120,y:300},360)
  assert.deepEqual(masks(),[16,0,1,1,0])
})
test('two finger horizontal swipes keep the scroll axis despite staggered moves and changes in spacing',()=>{
  const {pad,masks}=session()
  pad.down(1,{x:80,y:300},0);pad.down(2,{x:240,y:300},1)
  pad.move(1,{x:50,y:301});pad.move(2,{x:210,y:300})
  pad.move(2,{x:244,y:299});pad.move(1,{x:90,y:300})
  pad.end(1,{x:90,y:300},100);pad.end(2,{x:244,y:299},120)
  assert.deepEqual(masks(),[64,0,32,0])
  assert.equal(pad.view.scale,.25)
})
test('three fingers, interrupted pinches and two finger taps in letterboxing never click the desktop',()=>{
  const {pad,masks}=session()
  const a={x:70,y:30},b={x:220,y:30}
  pad.down(1,a,0);pad.down(2,b,1);pad.down(3,a,2)
  pad.end(3,a,10);pad.end(2,b,11);pad.end(1,a,12)
  pad.down(1,a,20);pad.down(2,b,21);pad.end(1,{x:50,y:30},30);pad.end(2,b,31)
  pad.configure('touch',false)
  pad.down(1,a,40);pad.down(2,b,41);pad.end(2,b,50);pad.end(1,a,51)
  assert.deepEqual(masks(),[])
  pad.configure('pad',false)
  pad.down(1,a,60);pad.down(2,b,61);pad.end(2,b,70);pad.end(1,a,71)
  assert.deepEqual(masks(),[4,0])
})
test('mouse and keyboard use RFB button order, QEMU codes and reverse release',()=>{
  const {pad,masks}=session()
  for(const buttons of [2,0,4,0])pad.mouse({x:80,y:270},buttons)
  assert.deepEqual(masks(),[4,0,2,0])
  const sent:unknown[][]=[]
  shortcut(['Ctrl','Shift','Esc'],(...args)=>sent.push(args))
  assert.deepEqual(sent,[[0xffe3,'ControlLeft',true],[0xffe1,'ShiftLeft',true],named.Esc,[0xffe1,'ShiftLeft',false],[0xffe3,'ControlLeft',false]])
  assert.deepEqual(named.F12,[0xffc9,'F12'])
  assert.equal(symbol('语'),0x01008bed)
  assert.equal(symbol('\n'),0xff0d)
  assert.equal(symbol('\t'),0xff09)
  assert.equal(cleanText('ls\r\n\u001bfoo\0bar'),'ls\nfoobar')
  assert.equal(riskyPaste('ls\n'),true)
})
