import {useRef,useState} from 'react'
import {Plus,Trash2} from 'lucide-react'
import {api,useApp,useQuery,type Params} from '../core'
import {Button,Field,State} from '../ui'
import {Check,MediaField,NextId,NodeField,nodePath,StorageField,storeContent,useNodes,useStorage,type Kind,type Volume} from './fields'
import {Choice,Compute,controllers,displays,Fold,Keys,Network,Pool,Startup,systems,Tags,useDiskStores} from './FormParts'
import {computeValues,diskValue,nicValue,propString,subset,validKeys,type Values} from './editorParams'
import {Drive} from './Drives'
export {Restore} from './Restore'

export function CreateGuest({type,node:initial}:{type:Kind,node?:string}) {
  const {run,back,toast,resources}=useApp()
  const vm=type==='qemu'
  const nodes=useNodes()
  const [selected,select]=useState(initial)
  const node=selected || nodes[0] || ''
  const {stores,error,reload,loading}=useStorage(node)
  const disks=useDiskStores(node,vm)
  const [os,setOs]=useState('l26')
  const hostArch=resources.find(n=>n.type==='node'&&n.node===node)?.['host-arch']||'x86_64'
  const [archChoice,setArch]=useState('')
  const arch=archChoice||hostArch
  const [medium,setMedium]=useState('iso')
  const [driver,setDriver]=useState(false)
  const [driverStorage,pick]=useState('')
  const driverFiles=useQuery<Volume[]>(storeContent(node,driverStorage),{content:'iso'})
  const [nic,setNic]=useState(true)
  const [unprivileged,setUnprivileged]=useState(true)
  const [bios,setFirmware]=useState('seabios')
  const firmware=arch==='aarch64'?'ovmf':bios
  const [scsihw,setScsi]=useState('virtio-scsi-single')
  const [drives,update]=useState([0])
  const [step,go]=useState(0)
  const ref=useRef<HTMLFormElement>(null)
  const arm=arch==='aarch64',windows=os.startsWith('w'),win11=os==='win11'
  const sections=['基本信息','系统','磁盘','计算与内存','网络','启动']
  const title=vm?'创建虚拟机':'创建容器'
  const install=arm?'scsi2':'ide2'
  function change(i:number){
    go(i)
    ref.current?.scrollIntoView({block:'start'})
  }
  const build=(v:Values)=>{
    const params:Params={vmid:v.vmid,[vm?'name':'hostname']:v.name||undefined,tags:v.tags||undefined,pool:v.pool||undefined,
      startup:propString(subset(v,'startup.'))||undefined,onboot:!!v.onboot,start:!!v.start,'ha-managed':v.ha?true:undefined}
    for(const [key,value] of Object.entries(computeValues(vm,v)))if(value)params[key]=value
    if(nic)params.net0=nicValue(vm,'',v)
    if(vm){
      Object.assign(params,{ostype:os,arch:archChoice||undefined,kvm:arch===hostArch?undefined:false,bios:firmware,machine:v.machine,scsihw,agent:!!v.agent,vga:v.vga||undefined})
      if(medium!=='none')params[install]=(medium==='iso'?v.media:'cdrom')+',media=cdrom'
      if(windows&&driver)params.ide3=v.driver+',media=cdrom'
      if(firmware==='ovmf'&&v.efi)params.efidisk0=v.efi+':1,efitype=4m,pre-enrolled-keys='+(v.enroll?1:0)
      if(v.tpm)params.tpmstate0=v.tpm+':1,version='+v.version
    } else {
      if(!v.password&&!v.keys.trim()){change(0);toast('请提供 root 密码或 SSH 公钥');return}
      if(v.password!==v.confirm){change(0);toast('两次输入的密码不一致');return}
      if(!validKeys(v.keys)){change(0);toast('请检查 SSH 公钥');return}
      Object.assign(params,{ostemplate:v.media,password:v.password||undefined,'ssh-public-keys':v.keys.trim()||undefined,
        unprivileged,features:v.nesting?'nesting=1':undefined,nameserver:v.nameserver||undefined,searchdomain:v.searchdomain||undefined})
    }
    const order:string[]=[]
    for(const id of drives){
      const drive=subset(v,'d'+id+'.')
      const key=!vm&&!id?'rootfs':drive.slot
      if(params[key]){change(2);toast('设备位置重复 · '+key);return}
      params[key]=diskValue(vm,drive)
      order.push(key)
    }
    if(vm){
      if(params[install]&&medium!=='none')order.push(install)
      if(nic)order.push('net0')
      if(order.length)params.boot='order='+order.join(';')
    }
    const detail=[node,...Object.entries(params).filter(([,value])=>value!==undefined).map(([k,val])=>
      k+' · '+(k==='password'?'••••••':k==='ssh-public-keys'?String(val).split('\n').length+' 条公钥':typeof val==='boolean'?val?'是':'否':String(val)))].join('\n')
    void run({title,detail,path:nodePath(node)+'/'+type,params,preflight:async()=>{await api('/cluster/nextid','GET',{vmid:v.vmid})},after:back})
  }
  return <form ref={ref} noValidate className="stack guest-wizard" onSubmit={e=>{
    e.preventDefault()
    const form=e.currentTarget
    const controls=Array.from(form.querySelectorAll<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>('input,select,textarea'))
    const bad=controls.find(el=>!el.validity.valid&&(step===sections.length-1||el.closest('[data-step]')?.getAttribute('data-step')===String(step)))
    if(bad){
      change(Number(bad.closest('[data-step]')?.getAttribute('data-step')))
      bad.closest('details')?.setAttribute('open','')
      requestAnimationFrame(()=>bad.reportValidity())
      return
    }
    if(step<sections.length-1)change(step+1)
    else build(Object.fromEntries(new FormData(form)) as Values)
  }}>
    <div className="between"><h2>{sections[step]}</h2><small>{step+1} / {sections.length}</small></div>
    <div className="guest-progress">{sections.map((s,i)=><button type="button" key={s} aria-label={s} aria-current={i===step?'step':undefined} onClick={()=>change(i)}>{s}</button>)}</div>
    <div className="panel pad stack" data-step="0" hidden={step!==0}>
      <div className="guest-pair"><NodeField node={node} onChange={select}/><NextId/></div>
      <Field label={vm?'名称':'主机名'}><input name="name" maxLength={255} autoCapitalize="none"/></Field>
      {!vm&&<>
        <Field label="root 密码" hint="添加 SSH 公钥后可留空"><input type="password" name="password" autoComplete="new-password" minLength={5}/></Field>
        <Field label="确认密码"><input type="password" name="confirm" autoComplete="new-password"/></Field>
        <Keys/>
        <label className="guest-check"><input type="checkbox" checked={unprivileged} onChange={e=>setUnprivileged(e.target.checked)}/>无特权容器</label>
        <Check name="nesting">允许嵌套</Check>
      </>}
      <Fold title="资源池和标签"><Pool/><Tags/></Fold>
    </div>
    <State error={error} retry={reload} loading={loading}/>
    <div className="panel pad stack" data-step="1" hidden={step!==1}>
      {vm&&<>
        <Choice label="处理器架构" name="arch" choices={{'':'跟随宿主 · '+hostArch,x86_64:'x86_64',aarch64:'aarch64'}} initial={archChoice} onChange={a=>{setArch(a);setFirmware(a==='aarch64'?'ovmf':'seabios');setScsi('virtio-scsi-single');setOs('l26')}}/>
        <Choice key={arch} label="操作系统" name="ostype" choices={arm?{l26:systems.l26,other:'其他'}:systems} initial={os} onChange={v=>{setOs(v);setFirmware(v==='win11'||arm?'ovmf':'seabios')}}/>
        <Choice label="安装介质" name="medium" choices={{iso:'ISO 镜像',cdrom:'物理光驱',none:'不挂载'}} onChange={setMedium}/>
      </>}
      {(!vm||medium==='iso')&&<MediaField key={node} node={node} stores={stores(vm?'iso':'vztmpl')} vm={vm}/>}
      {vm&&windows&&<>
        <label className="guest-check"><input type="checkbox" checked={driver} onChange={e=>setDriver(e.target.checked)}/>添加 VirtIO 驱动镜像</label>
        {driver&&<>
          <StorageField name="driverStorage" label="驱动存储" optional="请选择" value={driverStorage} onChange={pick} stores={stores('iso')}/>
          <Choice label="驱动镜像" name="driver" required choices={{'':'选择镜像',...Object.fromEntries((driverFiles.data||[]).map(d=>[d.volid,d.volid]))}}/>
        </>}
      </>}
      {vm&&arch!==hostArch&&<small>与宿主架构不同，将禁用 KVM 加速。</small>}
      {vm&&<Fold key={arch+os} title="固件、显示与控制器" open={win11||arm}>
        <Choice label="机型" name="machine" choices={arm?['virt']:['pc','q35']} initial={arm?'virt':win11?'q35':'pc'}/>
        <Choice label="BIOS" name="bios" choices={arm?['ovmf']:['seabios','ovmf']} initial={firmware} onChange={setFirmware}/>
        {firmware==='ovmf'&&<>
          <StorageField label="EFI 盘" name="efi" stores={disks.stores} optional={win11?undefined:'暂不添加'}/>
          <Check name="enroll" checked>预置安全启动密钥</Check>
        </>}
        <StorageField label="TPM 状态盘" name="tpm" stores={disks.stores} optional={win11?undefined:'暂不添加'}/>
        <Choice label="TPM 版本" name="version" choices={arm?['v2.0']:['v2.0','v1.2']}/>
        <Choice label="显示" name="vga" choices={['',...displays.filter(d=>!d.startsWith('serial'))]}/>
        <Choice label="SCSI 控制器" name="scsihw" choices={arm?controllers.slice(0,2):controllers} initial={scsihw} onChange={setScsi}/>
      </Fold>}
    </div>
    <div className="stack" data-step="2" hidden={step!==2}>
      <State loading={disks.loading} error={disks.error} retry={disks.reload}/>
      {drives.map(id=><div className="panel pad stack" key={id+node+arch+windows}>
        <div className="between"><h3>{vm?'磁盘 '+(id+1):id?'挂载点 '+id:'根磁盘'}</h3>
          {(vm||!!id)&&<Button variant="plain" icon={Trash2} aria-label="移除磁盘" onClick={()=>update(drives.filter(k=>id!==k))}/>}</div>
        <Drive vm={vm} node={node} stores={disks.stores} config={{scsihw,arch}} prefix={'d'+id+'.'} start={vm?id:id-1} initialBus={windows?'sata':'scsi'} root={!vm&&!id} unprivileged={unprivileged}/>
      </div>)}
      <Button icon={Plus} onClick={()=>update([...drives,(drives.at(-1)??-1)+1])}>{vm?'添加磁盘':'添加挂载点'}</Button>
    </div>
    <div className="panel pad stack" data-step="3" hidden={step!==3}><Compute vm={vm} key={node+arch} node={node} arch={arch}/></div>
    <div className="panel pad stack" data-step="4" hidden={step!==4}>
      {vm&&<label className="guest-check"><input type="checkbox" checked={nic} onChange={e=>setNic(e.target.checked)}/>添加网卡</label>}
      {nic&&<Network vm={vm} key={node+windows} node={node} windows={windows}/>}
      {!vm&&<Fold title="DNS"><Field label="名称服务器"><input name="nameserver"/></Field><Field label="搜索域"><input name="searchdomain"/></Field></Fold>}
    </div>
    <div className="panel pad" data-step="5" hidden={step!==5}>
      {vm&&<Check name="agent">启用 QEMU Guest Agent</Check>}
      <Check name="ha">纳入 HA 管理</Check><Check name="onboot">随节点启动</Check><Check name="start">创建后启动</Check>
      <Startup/>
    </div>
    <div className="guest-pair">
      <Button disabled={!step} onClick={()=>change(step-1)}>上一步</Button>
      <Button type="submit" disabled={!node||loading} variant="primary">{step===sections.length-1?'核对配置':'下一步'}</Button>
    </div>
  </form>
}
