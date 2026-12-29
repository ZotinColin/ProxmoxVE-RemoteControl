// A small vector field for the static shape of a bar. Only the browser samples
// the live backdrop. No page, console or input pixels enter this array.
export type Edge='top'|'bottom'|'rail'
export const scale=64
export const bleed=32

export function lensMap(width:number,height:number,radius:number,edge:Edge){
  const extra=edge==='rail'?0:bleed
  const h=height+extra
  const sample=Math.min(1,512/Math.max(width,h))
  const cols=Math.max(1,Math.round(width*sample)),rows=Math.max(1,Math.round(h*sample))
  const data=new Uint8ClampedArray(cols*rows*4)
  const r=Math.min(width/2,height/2,radius)
  const bevel=Math.min(15,r*.58)
  const toward=edge==='bottom'?1:edge==='top'?-1:0
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=(i+.5)*width/cols-width/2,y=(j+.5)*h/rows-height/2-(edge==='top'?extra:0)
    const dx=Math.abs(x)-width/2+r,dy=Math.abs(y)-height/2+r
    const nx=Math.max(0,dx),ny=Math.max(0,dy)
    const len=Math.hypot(nx,ny)
    const depth=r-(len+Math.min(0,Math.max(dx,dy)))
    const at=(j*cols+i)*4
    data[at]=data[at+1]=128
    data[at+3]=255
    if(!len||depth>=bevel||depth< -1)continue
    // Cross-section of a round bevel. Bend towards the centre using Snell's
    // law, with a second lobe on the edge facing the scrolling content.
    const slope=1-Math.max(0,depth)/bevel
    const normalX=Math.sign(x)*nx/len,normalY=Math.sign(y)*ny/len
    const bend=bevel*.75*Math.tan(Math.asin(slope)-Math.asin(slope/1.48))
    const highlight=Math.max(0,toward*normalY)*slope
    const shift=normalY*(highlight*highlight*(bleed-3+bend)-bend)
    // A shallow pull along the long axis keeps straight reflections curved
    // near the caps as well as along the short edge.
    const tilt=.48*bend
    const horizontal=width>height
    const u=-normalX*bend-(horizontal?tilt*Math.abs(normalY)*x/(width/2):0)
    const v=shift-(horizontal?0:tilt*Math.abs(normalX)*y/(height/2))
    data[at]=127.5+u*255/scale
    data[at+1]=127.5+v*255/scale
  }
  return {cols,rows,data}
}
