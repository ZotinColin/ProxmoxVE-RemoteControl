import {native,type Params} from '../core'

let nextId=0
const sockets=new Map<number,Channel>()
window.nativeSocket=(id,event,data)=>sockets.get(id)?.receive(event,data)
const decoder=new TextDecoder()
const events=['open','message','error','close']
if(window.Native)window.Native.onmessage=({data})=>{
  if(!(data instanceof ArrayBuffer)||data.byteLength<5)return
  const header=new DataView(data)
  const socket=sockets.get(header.getUint32(0))
  if(socket)socket.packet(header.getUint8(4),data)
}
export class Channel {
  socket=++nextId
  readyState=0
  binaryType='arraybuffer'
  protocol='binary'
  failure=''
  onmessage=(_e:{data:ArrayBuffer})=>{}
  onerror=(_e:{message:string})=>{}
  onclose=(_e:{code:number,reason:string})=>{}
  onopen=()=>{}
  // noVNC owns onopen; expose transport readiness separately from RFB readiness.
  onTransportOpen?:()=>void
  private offline?:(bytes:Uint8Array)=>void
  private direct=false
  packet(event:number,data:ArrayBuffer){
    if(event===0)this.direct=true
    if(event===1){
      if(this.readyState===1)this.onmessage({data:data.slice(5)})
    }else this.receive(events[event],decoder.decode(new Uint8Array(data,5)))
  }
  simulate(reply:(bytes:Uint8Array)=>void){
    this.offline=reply
    this.receive('open','')
  }
  push(bytes:Uint8Array){
    if(this.readyState===1)this.onmessage({data:bytes.buffer as ArrayBuffer})
  }
  async connect(path:string,params:Params){
    sockets.set(this.socket,this)
    await native('wsOpen',{socket:this.socket,path,params})
  }
  receive(event:string,data:string){
    if(event==='open'){this.readyState=1;this.onTransportOpen?.();this.onopen()}
    if(event==='message'){
      const raw=atob(data),bytes=new Uint8Array(raw.length)
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
      this.push(bytes)
    }
    if(event==='error'){this.failure=data;this.onerror({message:data})}
    if(event==='close'){
      this.readyState=3;sockets.delete(this.socket)
      const [code,...reason]=data.split('\n')
      if(!this.failure&&code&&code!=='1000')this.failure='连接已关闭 · '+code
      this.onclose({code:Number(code)||1006,reason:reason.join(' ')})
    }
  }
  send(frame:Uint8Array|ArrayBuffer|string){
    if(this.readyState!==1)return
    const bytes=typeof frame==='string'?new TextEncoder().encode(frame):frame instanceof Uint8Array?frame:new Uint8Array(frame)
    if(this.offline){this.offline(bytes);return}
    if(this.direct){
      const packet=new ArrayBuffer(bytes.byteLength+4)
      new DataView(packet).setUint32(0,this.socket)
      new Uint8Array(packet,4).set(bytes)
      try{window.Native!.postMessage(packet)}catch{this.onerror({message:'无法发送控制台数据'})}
      return
    }
    let raw=''
    for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
    void native('wsSend',{socket:this.socket,data:btoa(raw)}).catch(e=>this.onerror(e))
  }
  close(){
    if(this.readyState>=2)return
    sockets.delete(this.socket);this.readyState=3
    if(!this.offline)void native('wsClose',{socket:this.socket}).catch(()=>{})
    queueMicrotask(()=>this.onclose({code:1000,reason:''}))
  }
}
