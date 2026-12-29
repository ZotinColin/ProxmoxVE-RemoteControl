// A compact strip always includes the selected tab and the 48px list button.
export function visibleTabCount(widths:number[],active:number,room:number,gap:number){
  const total=widths.reduce((n,w)=>n+w+gap,-gap)
  if(total<=room||widths.length<2)return widths.length
  let used=48,count=0
  for(let i=0;i<widths.length-1;i++){
    if(used+gap+widths[Math.max(i,active)]>room)break
    count++
    used+=gap+widths[i]
  }
  return Math.max(1,count)
}

type Size={width:number,height:number}
type Area={left:number,top:number,right:number,bottom:number}
const margin=8

// Constrain the whole window after a drag, resize, keyboard change or rotation.
// Prefer the page's unobstructed scrollport whenever the window fits there.
export function windowPosition(pos:{x:number,y:number},size:Size,viewport:Size,area?:Area){
  function place(at:number,length:number,limit:number,start=0,end=limit){
    const low=Math.max(margin,start+4),high=Math.min(limit-length-margin,end-length-4)
    return low<=high?Math.max(low,Math.min(high,at)):Math.max(margin,Math.min(limit-length-margin,at))
  }
  return {x:place(pos.x,size.width,viewport.width,area?.left,area?.right),
    y:place(pos.y,size.height,viewport.height,area?.top,area?.bottom)}
}

export function windowSize(frame:Size,controls:number,viewport:Size,contentHeight=0){
  const free=contentHeight-2*margin
  const width=Math.min(560,viewport.width-2*margin)
  const height=Math.min(viewport.height-2*margin,free>=Math.max(230,controls+80)?free:Infinity)
  const scale=Math.min(1,(width-2)/frame.width,Math.max(1,height-controls)/frame.height)
  return {
    width:Math.min(width,Math.max(330,Math.ceil(frame.width*scale)+2)),
    height:Math.min(height,Math.max(270,Math.ceil(frame.height*scale)+controls))
  }
}
