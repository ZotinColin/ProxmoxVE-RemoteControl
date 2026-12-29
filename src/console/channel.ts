import {native,type Params} from '../core'

let nextId=0
const sockets=new Map<number,Channel>()
window.nativeSocket=(id,event,data)=>sockets.get(id)?.receive(event,data)
export class Channel {
  socket=++nextId
  readyState=0
  binaryType='arraybuffer'
  protocol='binary'
  onmessage=(_e:{data:ArrayBuffer})=>{}
  onerror=(_e:{message:string})=>{}
  onclose=(_e:{code:number,reason:string})=>{}
  onopen=()=>{}
  private offline?:(bytes:Uint8Array)=>void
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
    if(event==='open'){this.readyState=1;this.onopen()}
    if(event==='message'){
      const raw=atob(data),bytes=new Uint8Array(raw.length)
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
      this.push(bytes)
    }
    if(event==='error')this.onerror({message:data})
    if(event==='close'){
      this.readyState=3;sockets.delete(this.socket)
      const [code,...reason]=data.split('\n')
      this.onclose({code:Number(code)||1006,reason:reason.join(' ')})
    }
  }
  send(frame:Uint8Array|ArrayBuffer|string){
    if(this.readyState!==1)return
    const bytes=typeof frame==='string'?new TextEncoder().encode(frame):new Uint8Array(frame)
    if(this.offline){this.offline(bytes);return}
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
