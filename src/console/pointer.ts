import {align,bound,center,clamp,distance,fitScale,followPointer,holdDelay,inside,mouseButtons,pointerFrame,toGuest,toScreen,
  type Point,type PointerMode,type Size,type View} from './geometry.ts'

type Start={at:Point,last:Point,time:number,moved:boolean,double:boolean,clickable:boolean}
type Pair={a:Point,b:Point,gap:number,mid:Point,zoom:number,anchor:Point,fromPad:boolean,tap:boolean,action?:'x'|'y'|'zoom'|'ignore'}
type Display='fit'|'clip'|'remote'|'custom'

export class PointerController {
  frame:Size
  box:Size
  view:View
  position:Point
  mode:PointerMode='pad'
  display:Display='fit'
  readOnly=false
  speed=1
  held=false
  private buttons=0
  private touches=new Map<number,Point>()
  private start?:Start
  private pair?:Pair
  private tap?:{time:number,at:Point}
  private beforeFloat?:{mode:Display,scale:number,anchor:Point}
  private scroll=0
  private transmit:(bytes:Uint8Array)=>void
  private changed:()=>void
  private completed:()=>void

  constructor(frame:Size,box:Size,transmit:(bytes:Uint8Array)=>void,changed:()=>void,completed:()=>void){
    this.frame=frame;this.box=box
    this.view=align(frame,box,fitScale(frame,box))
    this.position=bound(center(frame),frame)
    this.transmit=transmit;this.changed=changed;this.completed=completed
  }

  resize(frame:Size,box:Size){
    const anchor=toGuest(center(this.box),this.view)
    const newFrame=frame.width!==this.frame.width||frame.height!==this.frame.height
    this.frame=frame;this.box=box
    if(newFrame)this.position=bound(this.position,frame)
    if(this.display==='fit'||this.display==='remote')this.reset(this.display)
    else{
      this.view=align(frame,box,this.view.scale,newFrame?center(frame):anchor)
      if(this.mode==='pad')this.reveal()
      this.changed()
    }
  }
  floating(active:boolean){
    if(active===!!this.beforeFloat)return
    this.cancel()
    if(active){
      this.beforeFloat={mode:this.display,scale:this.view.scale,anchor:toGuest(center(this.box),this.view)}
      this.reset('fit')
      return
    }
    const saved=this.beforeFloat!
    this.beforeFloat=undefined
    if(saved.mode!=='custom'){this.reset(saved.mode);return}
    this.display=saved.mode
    this.view=align(this.frame,this.box,saved.scale,saved.anchor)
    if(this.mode==='pad')this.reveal()
    this.changed()
  }
  reset(mode:Exclude<Display,'custom'>){
    this.display=mode
    this.view=align(this.frame,this.box,mode==='clip'?1:fitScale(this.frame,this.box),this.mode==='pad'?this.position:center(this.frame))
    this.changed()
  }
  zoom(scale:number){
    this.display='custom'
    const anchor=this.mode==='pad'&&!this.readOnly?this.position:toGuest(center(this.box),this.view)
    this.view=align(this.frame,this.box,scale,anchor)
    this.changed()
  }
  private reveal(){
    this.view=followPointer(this.frame,this.box,this.view,this.position)
  }
  private emit(mask:number){
    if(this.readOnly)return
    this.buttons=mask
    this.transmit(pointerFrame(this.position,mask))
  }
  private up(){
    if(this.buttons){
      this.emit(0)
      this.completed()
    }
  }
  cancel(){
    this.touches.clear()
    this.start=this.pair=this.tap=undefined;this.held=false;this.scroll=0
    this.up()
    this.changed()
  }
  configure(mode:PointerMode,readOnly:boolean){
    if(this.mode===mode&&this.readOnly===readOnly)return
    this.cancel()
    this.mode=mode;this.readOnly=readOnly
    if(mode==='pad'&&!readOnly)this.reveal()
    this.changed()
  }
  toggleDrag(){
    if(this.readOnly)return
    this.held=!this.held
    if(this.held)this.emit(1)
    else this.up()
    this.changed()
  }
  click(mask:number){
    if(this.readOnly)return
    if(this.held){this.toggleDrag();return}
    this.emit(mask);this.up()
  }
  wheel(delta:number,horizontal=false){
    if(this.readOnly||!delta)return
    const previous=this.buttons
    this.emit(previous|(horizontal?(delta>0?64:32):(delta>0?16:8)))
    this.emit(previous)
    if(!previous)this.completed()
  }
  mouse(at:Point,buttons:number){
    if(this.readOnly)return
    const p=toGuest(at,this.view)
    if(!inside(p,this.frame)&&!this.buttons)return
    this.position=bound(p,this.frame)
    const mask=mouseButtons(buttons)|(this.held?1:0)
    if(!mask&&this.buttons)this.up()
    else this.emit(mask)
    this.changed()
  }
  down(id:number,at:Point,time:number){
    this.touches.set(id,at)
    if(this.pair){this.pair.action='ignore';return}
    if(this.touches.size===1){
      const double=!!this.tap&&time-this.tap.time<=320&&distance(this.tap.at,at)<22
      this.start={at,last:at,time,moved:false,double,clickable:inside(toGuest(at,this.view),this.frame)}
    }else if(this.touches.size===2){
      this.up();this.held=false;this.start=this.tap=undefined;this.scroll=0
      const {a,b,mid,gap}=this.fingers()
      const fromPad=this.mode==='pad'&&mid.y>=this.box.height
      const anchor=fromPad?this.position:toGuest(mid,this.view)
      this.pair={a,b,mid,gap:Math.max(1,gap),zoom:this.view.scale,fromPad,anchor,
        tap:this.mode==='pad'||inside(anchor,this.frame)}
      this.changed()
    }
  }
  private fingers(){
    const [a,b]=this.touches.values()
    return {a,b,mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},gap:distance(a,b)}
  }
  private multi(pair:Pair){
    if(pair.action==='ignore')return
    const {a,b,mid,gap}=this.fingers()
    if(!pair.action){
      const first=distance(a,pair.a),second=distance(b,pair.b)
      if(Math.max(first,second)<8)return
      pair.tap=false
      // Android reports each contact separately. Let the second finger catch up
      // before deciding whether parallel motion is a swipe or a pinch.
      if(Math.min(first,second)<3&&Math.max(first,second)<44)return
      const spread=Math.abs(gap-pair.gap),travel=distance(mid,pair.mid)
      if(spread>Math.max(10,pair.gap*.09,travel))pair.action='zoom'
      else if(travel>8){
        pair.action=this.mode==='pad'&&!this.readOnly
          ?(Math.abs(pair.mid.x-mid.x)>Math.abs(pair.mid.y-mid.y)?'x':'y'):'zoom'
      }
    }
    if(pair.action==='zoom'){
      this.display='custom'
      this.view=align(this.frame,this.box,pair.zoom*gap/pair.gap,pair.anchor,pair.fromPad?center(this.box):mid)
      this.changed()
    }else if(pair.action){
      this.scroll+=pair.mid[pair.action]-mid[pair.action];pair.mid=mid
      if(Math.abs(this.scroll)>=24){this.wheel(this.scroll,pair.action==='x');this.scroll%=24}
    }
  }
  move(id:number,at:Point){
    if(!this.touches.has(id))return
    this.touches.set(id,at)
    if(this.touches.size===2&&this.pair){this.multi(this.pair);return}
    const s=this.start
    if(!s||this.touches.size!==1||(!s.moved&&distance(s.at,at)<6))return
    const dx=at.x-s.last.x,dy=at.y-s.last.y
    s.last=at
    if(this.mode==='pan'||this.readOnly){
      this.view=align(this.frame,this.box,this.view.scale,toGuest({x:0,y:0},this.view),{x:dx,y:dy})
    }else if(this.mode==='pad'){
      if(!s.moved&&s.double&&!this.held)this.emit(1)
      const gain=this.speed*clamp(Math.hypot(dx,dy)/12,.4,1.9)/this.view.scale
      this.position=bound({x:this.position.x+dx*gain,y:this.position.y+dy*gain},this.frame)
      this.reveal()
      this.emit(this.buttons)
    }else if(s.clickable){
      if(!s.moved){
        this.position=bound(toGuest(s.at,this.view),this.frame)
        this.emit(1)
      }
      this.position=bound(toGuest(at,this.view),this.frame)
      this.emit(1)
    }
    s.moved=true;this.changed()
  }
  end(id:number,at:Point,time:number){
    if(!this.touches.has(id))return
    if(this.pair||this.start&&distance(this.start.last,at)>0)this.move(id,at)
    this.touches.delete(id)
    if(this.pair){
      if(this.touches.size===0){
        if(this.pair.tap&&!this.pair.action&&!this.readOnly&&this.mode!=='pan'){
          if(this.mode==='touch')this.position=bound(this.pair.anchor,this.frame)
          this.click(4)
        }
        this.pair=undefined
      }
      this.changed()
      return
    }
    const s=this.start
    this.start=this.tap=undefined
    if(!s||this.readOnly||this.mode==='pan')return
    if(s.moved){if(!this.held)this.up();return}
    if(this.mode==='touch'){
      if(!s.clickable)return
      if(!s.double)this.position=bound(toGuest(s.at,this.view),this.frame)
    }
    const right=time-s.time>=holdDelay
    if(!right&&!this.held)this.tap={at,time}
    this.click(right?4:1)
    this.changed()
  }
  get cursor(){return toScreen(this.position,this.view)}
  get canHold(){
    return !!this.start&&!this.start.moved&&!this.held&&!this.readOnly&&
      (this.mode==='pad'||this.mode==='touch'&&this.start.clickable)
  }
}
