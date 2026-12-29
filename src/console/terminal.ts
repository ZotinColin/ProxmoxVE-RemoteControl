import {cleanText,shiftKey} from './keys.ts'

export type ToggleKeys={Ctrl?:boolean,Alt?:boolean,Shift?:boolean}
const cursors:Record<string,string>={'↑':'A','↓':'B','→':'C','←':'D',Home:'H',End:'F'}
const codes:Record<string,number>={Ins:2,Del:3,PgUp:5,PgDn:6,F5:15,F6:17,F7:18,F8:19,F9:20,F10:21,F11:23,F12:24}
const ss3:Record<string,string>={F1:'P',F2:'Q',F3:'R',F4:'S'}
const plain:Record<string,string>={Esc:'\x1b',Tab:'\t','回车':'\r','退格':'\x7f','空格':' '}
export function terminalKey(name:string,mods:ToggleKeys={},app=false,backspace=false){
  const {Shift,Ctrl,Alt}=mods
  const mask=1+(Shift?1:0)+(Alt?2:0)+(Ctrl?4:0)
  if(cursors[name]||ss3[name]){
    const prefix=mask>1?'[1;'+mask:app||ss3[name]?'O':'['
    return '\x1b'+prefix+(cursors[name]||ss3[name])
  }
  if(codes[name])return '\x1b['+codes[name]+(mask===1?'':';'+mask)+'~'
  if(name==='Tab'&&Shift)return '\x1b[Z'
  let key=plain[name]??name
  if(name==='退格'&&(backspace!==!!Ctrl))key='\b'
  else if(Ctrl){
    const value=key.toUpperCase().charCodeAt(0)
    if(value>=64&&value<=95)key=String.fromCharCode(value-64)
    else if(key===' '||key==='2')key='\0'
    else if(key==='?')key='\x7f'
  }else if(Shift&&key.length===1)key=shiftKey(key)
  return (Alt?'\x1b':'')+key
}

// xterm's classic mouse reports may contain a single byte above 0x7f. The
// websocket length and payload must not grow when the column exceeds 95.
export function binaryInput(value:string){
  const header='0:'+value.length+':'
  const packet=new Uint8Array(header.length+value.length)
  for(let i=0;i<header.length;i++)packet[i]=header.charCodeAt(i)
  for(let i=0;i<value.length;i++)packet[header.length+i]=value.charCodeAt(i)
  return packet
}

export function horizontalAction(overflow:boolean,atBottom:boolean,mouse:boolean,enabled:boolean){
  return overflow?'pan':enabled&&atBottom&&!mouse?'cursor':'none'
}

// termproxy's OK and first output can share a message, or arrive in separate fragments.
export class TerminalHandshake {
  private seen=0
  receive(bytes:Uint8Array):Uint8Array|undefined{
    let i=0
    while(this.seen<2&&i<bytes.length){
      if(bytes[i++]!==(this.seen?75:79))throw Error('终端认证失败，请检查登录状态与控制台权限')
      this.seen++
    }
    return this.seen===2?bytes.subarray(i):undefined
  }
}

export function prepareCommand(input:string){
  const normalized=input.replace(/\r\n?/g,'\n')
  const safe=cleanText(normalized)
  const value=safe.replace(/\n+$/,'')
  return {value,removed:safe!==normalized,trimmed:safe!==value,lines:value.split('\n').length,multiple:/[\n\t]/.test(value)}
}

const grapheme=new Intl.Segmenter(undefined,{granularity:'grapheme'})
export function moveCaret(value:string,start:number,end:number,left:boolean){
  if(start!==end)return left?start:end
  const piece=grapheme.segment(value).containing(left?start-1:end)
  if(!piece)return start
  return left?piece.index:piece.index+piece.segment.length
}

interface BufferView {
  length:number
  getLine:(i:number)=>{isWrapped:boolean,translateToString:(trim?:boolean)=>string}|undefined
}
export function transcript(buffer:BufferView,start=0,end=buffer.length){
  const parts:string[]=[]
  for(let i=start;i<end;i++){
    const line=buffer.getLine(i)
    if(!line)continue
    if(i>start&&!line.isWrapped)parts.push('\n')
    parts.push(line.translateToString(!buffer.getLine(i+1)?.isWrapped))
  }
  return parts.join('').replace(/\n+$/,'')
}
export function searchText(haystack:string,query:string,sensitive:boolean){
  const matches:number[]=[]
  if(!query)return matches
  if(!sensitive){
    // Use the original UTF-16 offsets even where lowercasing can change the string length.
    const literal=query.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,'\\$&')
    for(const match of haystack.matchAll(new RegExp(literal,'giu')))matches.push(match.index!)
  }else{
    let i=0
    while((i=haystack.indexOf(query,i))>=0){matches.push(i);i+=query.length}
  }
  return matches
}
export const symbolKeys=['/','-','_','|','~','.',':',';','&','$','*','!','?','@','#','%','=','+','\\',"'","\"","\x60",'(',')','[',']','{','}','<','>']
export const shortcuts:Record<string,string>={
  'Ctrl C':'中断','Ctrl D':'文件结束','Ctrl Z':'挂起','Ctrl L':'清屏',
  'Ctrl A':'行首','Ctrl E':'行尾','Ctrl U':'删到行首','Ctrl K':'删到行尾',
  'Ctrl W':'删除前词','Ctrl R':'历史搜索','Ctrl P':'上一条','Ctrl N':'下一条',
  'Alt b':'前一个词','Alt f':'后一个词','Alt d':'删除后词','Ctrl Y':'贴回'
}
