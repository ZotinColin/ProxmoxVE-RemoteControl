import type {Channel} from './channel'
import {named} from './keys'

const width=768,height=480
const pair=(n:number)=>[n>>>8,n&255]

// An offline desktop speaks RFB to the ordinary noVNC client. Only a single frame is
// allocated, gestures and keys arrive back as protocol messages, never as a PVE request.
function practiceFrame(){
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const g=canvas.getContext('2d')!
  g.fillStyle='#18222d';g.fillRect(0,0,width,height)
  g.fillStyle='#314051'
  for(let x=12;x<width;x+=24)for(let y=12;y<height;y+=24)g.fillRect(x,y,2,2)
  g.fillStyle='#f9fbff';g.font='bold 34px sans-serif'
  g.fillText('指针练习',42,67)
  g.font='24px monospace';g.fillStyle='#a9b8c9'
  g.fillText(width+' × '+height,565,66)
  for(const [i,text] of ['左键','右键','拖动','滚轮'].entries()){
    const x=42+i%2*354,y=112+Math.floor(i/2)*170
    g.fillStyle='#243445';g.beginPath();g.fillRect(x,y,330,150)
    const px=x+66,py=y+75
    g.beginPath();g.arc(px,py,31,0,Math.PI*2);g.strokeStyle='#85bdec';g.lineWidth=2;g.stroke()
    g.fillStyle='#ff995c';g.beginPath();g.arc(px,py,10,0,Math.PI*2);g.fill()
    g.font='bold 28px sans-serif';g.fillStyle='#f1f5f9'
    g.fillText(text,x+126,y+70)
    g.font='22px monospace';g.fillStyle='#b8c9df'
    g.fillText(px+', '+py,x+126,y+108)
  }
  const frame=new Uint8Array(16+width*height*4)
  frame.set([0,0,0,1,0,0,0,0,...pair(width),...pair(height),0,0,0,0])
  frame.set(g.getImageData(0,0,width,height).data,16)
  return frame
}
export function practiceDesktop(socket:Channel,report:(event:string)=>void){
  const push=(data:Uint8Array)=>queueMicrotask(()=>socket.push(data))
  const encoder=new TextEncoder()
  let stage=0,drawn=false,last=0
  const desktop='PVE Remote'
  socket.simulate(data=>{
    if(stage===0){stage++;push(Uint8Array.of(1,1));return}
    if(stage===1){stage++;push(new Uint8Array(4));return}
    if(stage===2){
      stage++
      push(Uint8Array.of(...pair(width),...pair(height),32,24,0,1,0,255,0,255,0,255,0,8,16,0,0,0,
        0,0,0,desktop.length,...encoder.encode(desktop)))
      return
    }
    if(data[0]===3&&!drawn){drawn=true;push(practiceFrame());return}
    if(data[0]===5&&data[1]!==0&&data[1]!==last){
      const mask=data[1],x=data[2]*256+data[3],y=data[4]*256+data[5]
      const btn:Record<number,string>={1:'左键',2:'中键',4:'右键',8:'上滚',16:'下滚',32:'左滚',64:'右滚'}
      report((btn[mask]||'组合键')+' · '+x+', '+y)
    }
    if(data[0]===5)last=data[1]
    if(data[0]===4&&data[1]===1){
      const sym=new DataView(data.buffer).getUint32(4)
      report('收到按键 · '+(Object.keys(named).find(k=>named[k][0]===sym)||'字符'))
    }
    if(data[0]===6)report('收到剪贴板文本')
  })
  push(encoder.encode('RFB 003.008\n'))
}
