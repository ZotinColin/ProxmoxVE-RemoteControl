export type Point={x:number,y:number}
export type Size={width:number,height:number}
export type View=Point & {scale:number}
export type PointerMode='pad'|'touch'|'pan'
export const holdDelay=480
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(n,max))
export const center=(size:Size):Point=>({x:size.width/2,y:size.height/2})
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
export const fitScale=(frame:Size,box:Size)=>Math.min(box.width/frame.width,box.height/frame.height)
export const toScreen=(p:Point,v:View)=>({x:p.x*v.scale+v.x,y:p.y*v.scale+v.y})
export const toGuest=(p:Point,v:View)=>({x:(p.x-v.x)/v.scale,y:(p.y-v.y)/v.scale})
export const inside=(p:Point,frame:Size)=>p.x>=0&&p.y>=0&&p.x<frame.width&&p.y<frame.height
export const bound=(p:Point,frame:Size)=>({x:clamp(p.x,0,frame.width-1),y:clamp(p.y,0,frame.height-1)})

// Share only unused portrait space with the trackpad. The fit scale must never shrink.
export function desktopArea(frame:Size,box:Size,split:boolean,ratio=.48):Size{
  const fitHeight=Math.ceil(box.width*frame.height/frame.width)
  if(!split||box.height<=box.width||box.height-fitHeight<190)return box
  return {width:box.width,height:clamp(Math.round(box.height*ratio),fitHeight+12,box.height-154)}
}

// Both pinch and resize preserve a point in guest pixels under a point in the phone viewport.
export function align(frame:Size,box:Size,requested:number,anchor=center(frame),at=center(box)):View {
  const scale=clamp(requested,Math.min(1,fitScale(frame,box)),Math.max(4,fitScale(frame,box)*4))
  const coord=(start:number,extra:number)=>extra>0?extra/2:clamp(start,extra,0)
  return {scale,x:coord(at.x-anchor.x*scale,box.width-frame.width*scale),
    y:coord(at.y-anchor.y*scale,box.height-frame.height*scale)}
}
export function followPointer(frame:Size,box:Size,v:View,point:Point){
  const p=toScreen(point,v)
  const inset=(n:number,max:number)=>clamp(n,Math.min(26,max/3),max-Math.min(26,max/3))
  return align(frame,box,v.scale,point,{x:inset(p.x,box.width),y:inset(p.y,box.height)})
}
// RFB PointerEvent has a one-byte button mask followed by two big endian coordinates.
export function pointerFrame(point:Point,mask:number){
  const x=Math.round(point.x),y=Math.round(point.y)
  return Uint8Array.of(5,mask,x>>>8,x,y>>>8,y)
}
export function mouseButtons(buttons:number){
  return (buttons&1)|((buttons&2)<<1)|((buttons&4)>>1)
}
