import type {Channel} from './channel'
import {cleanText} from './keys.ts'

// Offline line editor with fixed replies. No OS commands, sockets or persistent history.
const replies:Record<string,string>={
  pwd:'/home/demo',
  uptime:' 12:36:04 up 12 days,  1 user,\r\n load average: 0.21, 0.16, 0.12',
  'uname -a':'Linux homelab 6.14.11-4-pve x86_64',
  'ls -lah':'drwxr-xr-x  demo  .\r\ndrwxr-xr-x  root  ..\r\n-rw-r--r--  demo  welcome.txt',
  'ip -br addr':'lo    UNKNOWN   127.0.0.1/8\r\neth0  UP        192.0.2.15/24',
  'df -h':'Filesystem  Size  Used  Avail  Use%\r\n/dev/vda1    48G   12G    36G   25%',
  'free -h':'        total    used    free\r\nMem:    4.0Gi   1.1Gi   2.9Gi',
  'journalctl -n 50 --no-pager':Array.from({length:50},(_,i)=>'12:35:'+String(i).padStart(2,'0')+'  demo  check '+(i+1)+'  OK').join('\r\n'),
  'pveversion -v':'proxmox-ve: 9.1.0\r\npve-manager: 9.1.0',
  'qm list':'VMID  NAME           STATUS\r\n100   OpenWrt        running\r\n101   Debian-12      running',
  'pct list':'VMID  Status    Name\r\n102   running   Home-Assistant',
  'pvesm status':'Name       Type     Status\r\nlocal      dir      active\r\nlocal-lvm  lvmthin  active',
  help:'pwd   uptime   df -h   ls -lah\r\nCtrl+C   Ctrl+L   Tab   ↑   ↓'
}

export function practiceShell(socket:Channel,report:(s:string)=>void){
  const prompt='\x1b[1;32mdemo@homelab\x1b[0m:\x1b[1;34m~\x1b[0m$ '
  const encoder=new TextEncoder(),decoder=new TextDecoder()
  const write=(s:string)=>queueMicrotask(()=>socket.push(encoder.encode(s)))
  let auth=false,line='',column=0,step=-1
  const history:string[]=[]
  function redraw(){
    const tail=line.length-column
    write('\r\x1b[K'+prompt+line+(tail?'\x1b['+tail+'D':''))
  }
  socket.simulate(bytes=>{
    if(!auth){
      auth=true
      write('O')
      write('K\x1b[?2004h\x1b[1;36mHomeLab  /  Local shell\x1b[0m\r\n'+
        'Type help for commands.\r\n\r\n'+prompt)
      return
    }
    const frame=decoder.decode(bytes)
    if(!frame.startsWith('0:'))return
    const split=frame.indexOf(':',2),data=frame.slice(split+1)
    if(encoder.encode(data).length!==Number(frame.slice(2,split)))throw Error('终端字节数不匹配')
    if(data==='\r'){
      const cmd=line.trim()
      write('\r\n')
      if(cmd){
        const result=Object.hasOwn(replies,cmd)?replies[cmd]:'Demo: type help for available commands.'
        write(result+'\r\n')
        history.unshift(cmd);history.length=Math.min(history.length,12)
      }
      write(prompt);line='';column=0;step=-1;report('收到回车')
      return
    }
    if(data==='\x03'){
      write('^C\r\n'+prompt);line='';column=0;report('收到 Ctrl+C')
      return
    }
    if(data==='\x0c'){write('\x1b[2J\x1b[H');report('收到 Ctrl+L')}
    else if(data==='\x1b[A'||data==='\x1b[B'){
      step=Math.max(-1,Math.min(history.length-1,step+(data.endsWith('A')?1:-1)))
      line=history[step]||'';column=line.length
    }else if(data==='\x1b[C')column=Math.min(column+1,line.length)
    else if(data==='\x1b[D')column=Math.max(0,column-1)
    else if(data==='\x01'||data==='\x1b[H')column=0
    else if(data==='\x05'||data==='\x1b[F')column=line.length
    else if(data==='\x15'){line=line.slice(column);column=0}
    else if(data==='\x0b')line=line.slice(0,column)
    else if(data==='\x7f'||data==='\b'){
      if(column>0){line=line.slice(0,column-1)+line.slice(column);column--}
    }else if(data==='\t'){
      if(line)line=Object.keys(replies).find(k=>k.startsWith(line))||line
      column=line.length
    }else{
      const paste=data.startsWith('\x1b[200~')&&data.endsWith('\x1b[201~')
      if(!paste&&data.startsWith('\x1b')){report('收到功能键');return}
      const text=cleanText(paste?data.slice(6,-6):data).replace(/[\t\n]/g,' ')
      line=(line.slice(0,column)+text+line.slice(column)).slice(0,2048)
      column=Math.min(line.length,column+text.length)
      report(paste?'收到粘贴':'收到输入')
    }
    redraw()
  })
}
