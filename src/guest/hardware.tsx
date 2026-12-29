import {useState} from 'react'
import {ArrowRightLeft, ArrowUpRight, Cloud, Cpu, Disc3, FileText, HardDrive, ListOrdered, Network, Plus, RefreshCw, Settings, SlidersHorizontal, Undo2, Usb, CircuitBoard} from 'lucide-react'
import {resourcePath, useApp, useQuery, type Params, type Resource} from '../core'
import {Button, Field, Group, Row, Section, Sheet, State, Tabs} from '../ui'
import {BridgeField, Check, diskContent, guestId, MediaField, StorageField, submit, useStorage, type Config} from './fields'
import {configDiff, editNetwork, freeSlot, netParams} from './params'
import {BootOrder, Passthrough, passthroughRisk} from './QemuDevices'

type Props={resource:Resource,config:Config,reload:()=>void}
type Pending={key:string,value?:string,pending?:string,delete?:number}
type Save=(title:string,params:Params,danger?:boolean,detail?:string)=>void

const isDisk=(key:string)=>/^(rootfs|(ide|sata|scsi|virtio|mp)\d+)$/.test(key)
const isNet=(key:string)=>/^net\d+$/.test(key)
const driveName=(key:string,value:string)=>value.includes('media=cdrom')?'光驱':key==='rootfs'?'根磁盘':key.startsWith('mp')?'挂载点':'磁盘'
const pretty:Record<string,string>={
  vmstate:'休眠保存状态',ostype:'操作系统',bios:'固件',machine:'机型',boot:'启动顺序',agent:'QEMU Guest Agent',scsihw:'SCSI 控制器',
  vga:'显示',serial0:'串口',tpmstate0:'TPM',efidisk0:'EFI 磁盘',startup:'启动顺序和延时',
  features:'容器功能',unprivileged:'无特权模式',cpulimit:'CPU 限制',cpuunits:'CPU 权重',arch:'架构'
}
const hidden=new Set(['digest','parent','lock','meta','name','hostname','description','tags','onboot','protection','cores','sockets','memory','cpu','swap','balloon','cipassword','ciuser','sshkeys','searchdomain','nameserver','ipconfig0'])
export function Hardware({resource:r,config:c,reload}:Props) {
  const {run,toast}=useApp()
  const base=resourcePath(r)
  const pending=useQuery<Pending[]>(base+'/pending')
  const changes=pending.data?.filter(p=>p.pending!=null||p.delete)||[]
  const [sheet,show]=useState('')
  const close=()=>show('')
  const refresh=()=>{pending.reload();reload()}
  const done=()=>{close();refresh()}
  const vm=r.type==='qemu'
  const keys=Object.keys(c).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
  const drives=keys.filter(k=>isDisk(k)||isNet(k))
  const passed=keys.filter(k=>vm&&/^(hostpci|usb)\d+$/.test(k))
  const extras=keys.filter(k=>!hidden.has(k)&&!drives.includes(k)&&!passed.includes(k)&&k!=='boot')
  const memory=String(c.memory??512).replace(/^current=/,'')
  const save:Save=(title,params,danger,detail)=>{
    if(!Object.keys(params).length){toast('配置没有变化');return}
    void run({title,detail:[guestId(r),detail].filter(Boolean).join('\n'),path:base+'/config',method:vm?'POST':'PUT',params:{...params,digest:c.digest},danger,after:done})
  }
  const edits:Record<string,string>={cpu:'计算与内存',info:'基本选项',cloud:vm?'Cloud-Init':'DNS'}
  const cloudDrive=drives.some(k=>String(c[k]).includes('cloudinit'))
  const selected=sheet.includes(':') ? sheet.slice(4) : ''
  return <>
    {changes.length>0 && <Section title="待生效" action={<small>通常在下次启动时应用</small>}>
      <Group>{changes.map(p=><Row key={p.key} title={p.key} icon={Undo2}
        sub={p.key==='cipassword'?'已修改':(p.value??'未设置')+' → '+(p.delete?'移除':p.pending)}
        onClick={()=>save('撤销 '+p.key+' 的更改',{revert:p.key},true)}/>)}</Group>
    </Section>}
    <State error={pending.error} retry={pending.reload}/>
    <Section title="设置" action={<Button variant="plain" aria-label="刷新配置" icon={RefreshCw} onClick={refresh}/>}>
      <Group>
        <Row title="计算与内存" icon={Cpu} sub={[vm?(c.sockets||1)+' 插槽':'',c.cores?c.cores+' 核':vm?'1 核':'不限核心',memory+' MiB',c.cpu].filter(Boolean).join(' · ')} onClick={()=>show('cpu')}/>
        <Row title="基本选项" icon={FileText} sub="名称、标签、备注、自启动与保护" onClick={()=>show('info')}/>
        {vm && <Row title="启动顺序" icon={ListOrdered} sub={String(c.boot??'').replace(/^order=/,'').replaceAll(';',' → ')||'按设备选择'} onClick={()=>show('boot')}/>}
        <Row title={edits.cloud} icon={Cloud} sub={vm?(cloudDrive?'已挂载配置盘':'尚未挂载配置盘'):c.nameserver||'继承节点设置'} onClick={()=>show('cloud')}/>
      </Group>
    </Section>
    <Section title="磁盘与网络" action={<Button variant="plain" icon={Plus} onClick={()=>show('add')}>添加</Button>}>
      <Group>{drives.map(key=>{
        const val=String(c[key]),net=isNet(key),cd=val.includes('media=cdrom')
        return <Row key={key} title={(net?'网卡':driveName(key,val))+' · '+key} sub={val} icon={net?Network:cd?Disc3:HardDrive}
          onClick={()=>show((net?'net:':'key:')+key)}/>
      })}</Group>
    </Section>
    {vm&&<Section title="设备直通" action={<Button variant="plain" icon={Plus} onClick={()=>show('pass')}>添加</Button>}>
      <Group>
        {!passed.length&&<Row icon={Usb} title="添加 USB 或 PCI 设备" onClick={()=>show('pass')}/>}
        {passed.map(key=><Row key={key} icon={key.startsWith('usb')?Usb:CircuitBoard} title={key} sub={String(c[key])} onClick={()=>show('key:'+key)}/>)}
      </Group>
    </Section>}
    <Section title="其他配置" action={<Button variant="plain" icon={Plus} onClick={()=>show('extra')}>设置参数</Button>}>
      <Group>{extras.map(key=><Row title={pretty[key]||key} key={key} icon={Settings} sub={String(c[key])} onClick={()=>show('key:'+key)}/>)}</Group>
    </Section>
    {sheet==='boot'&&<BootOrder config={c} close={close} advanced={()=>show('key:boot')} save={save}/>}
    {sheet==='pass'&&<Passthrough node={r.node} config={c} close={close} save={save}/>}
    {edits[sheet] && <Sheet title={edits[sheet]} onClose={close}>
      <form className="stack" onSubmit={submit(v=>save('保存'+edits[sheet],configDiff(c,v),!!+c.protection&&v.protection==='0'))}>
        {sheet==='cpu' && <>
          <div className="guest-pair">
            {vm && <Field label="插槽"><input type="number" required min={1} name="sockets" defaultValue={c.sockets||1}/></Field>}
            <Field label={vm?'每插槽核心数':'核心数'}><input name="cores" type="number" min={1} required={vm} defaultValue={c.cores??(vm?1:'')} placeholder="不限"/></Field>
          </div>
          {vm && <Field label="CPU 型号"><input name="cpu" autoCapitalize="none" defaultValue={c.cpu} placeholder="kvm64"/></Field>}
          <Field label="内存 (MiB)"><input name="memory" type="number" required min={16} defaultValue={memory}/></Field>
          {vm?<Field label="气球目标 (MiB)" hint="0 禁用气球驱动，留空使用默认值"><input name="balloon" type="number" min={0} defaultValue={c.balloon}/></Field>
            :<Field label="交换空间 (MiB)"><input name="swap" type="number" min={0} defaultValue={c.swap}/></Field>}
        </>}
        {sheet==='info' && <>
          <Field label={vm?'名称':'主机名'}><input name={vm?'name':'hostname'} defaultValue={vm?c.name:c.hostname} autoCapitalize="none"/></Field>
          <Field label="标签" hint="使用分号分隔"><input name="tags" defaultValue={c.tags} placeholder="linux;dev" autoCapitalize="none"/></Field>
          <Field label="备注"><textarea name="description" rows={4} defaultValue={c.description} maxLength={8192}/></Field>
          {['onboot','protection'].map((k,i)=><Field key={k} label={i?'删除保护':'随节点启动'}>
            <select name={k} defaultValue={c[k]??0}><option value="0">关闭</option><option value="1">开启</option></select>
          </Field>)}
        </>}
        {sheet==='cloud' && <>
          {vm && <>
            {!cloudDrive && <Button icon={Plus} onClick={()=>show('init')}>添加 Cloud-Init 配置盘</Button>}
            <Field label="用户名"><input name="ciuser" defaultValue={c.ciuser} autoCapitalize="none"/></Field>
            <Field label="新密码"><input type="password" autoComplete="new-password" name="cipassword" placeholder="留空保持不变"/></Field>
            <Field label="SSH 公钥"><textarea name="sshkeys" defaultValue={publicKeys(String(c.sshkeys||''))} rows={4}/></Field>
            <Field label="网卡 0 地址" hint="例如 ip=dhcp 或 ip=192.168.1.10/24,gw=192.168.1.1"><input name="ipconfig0" defaultValue={c.ipconfig0} autoCapitalize="none"/></Field>
          </>}
          <Field label="DNS 服务器"><input name="nameserver" defaultValue={c.nameserver}/></Field>
          <Field label="搜索域"><input name="searchdomain" defaultValue={c.searchdomain} autoCapitalize="none"/></Field>
          {vm && cloudDrive && <Button icon={RefreshCw} onClick={()=>void run({title:'重新生成配置盘',detail:'仅使用已保存的 Cloud-Init 设置。',path:base+'/cloudinit',method:'PUT',after:done})}>用已保存的配置重新生成</Button>}
        </>}
        <Button variant="primary" type="submit">保存</Button>
      </form>
    </Sheet>}
    {(sheet==='add'||sheet==='init') && <NewDevice vm={vm} node={r.node} config={c} cloud={sheet==='init'} save={save} close={close}/>}
    {sheet.startsWith('net:') && <NetworkEditor resource={r} name={selected} raw={String(c[selected])} advanced={()=>show('key:'+selected)} save={save} close={close}/>}
    {(sheet.startsWith('key:')||sheet==='extra') && <Sheet title={selected?pretty[selected]||selected:'设置参数'} onClose={close}>
      <form className="stack" onSubmit={submit(v=>{
        const key=selected||v.key
        if(['cipassword','digest','delete','revert','force','skiplock'].includes(key)){toast('请使用对应设置项');return}
        save('修改 '+key,{[key]:v.value},true,/^(hostpci|usb)\d+$/.test(key)?v.value+'\n'+passthroughRisk:undefined)
      })}>
        {!selected && <Field label="参数名"><input name="key" pattern="[a-z][a-z0-9_\-]*" autoCapitalize="none" placeholder={vm?'boot':'features'} required/></Field>}
        {selected && isDisk(selected) && (String(c[selected]).includes('media=cdrom') ?
          <div className="actions"><Button icon={Disc3} onClick={()=>show('iso:'+selected)}>挂载镜像</Button>
            <Button onClick={()=>save('弹出 '+selected,{[selected]:'none,media=cdrom'})}>弹出</Button></div>:
          <div className="actions">
            <Button icon={ArrowUpRight} onClick={()=>show('ext:'+selected)}>扩容</Button>
            <Button icon={ArrowRightLeft} onClick={()=>show('mov:'+selected)}>移动存储</Button>
          </div>)}
        <Field label={'配置值'+(selected?' · '+selected:'')}><textarea rows={4} name="value" autoCapitalize="none" spellCheck={false} required defaultValue={c[selected]}/></Field>
        <Button variant="primary" type="submit" icon={SlidersHorizontal}>保存参数</Button>
        {selected && c[selected]!=null && !/^(rootfs|unused\d+)$/.test(selected) && <Button variant="danger" onClick={()=>save('移除配置 '+selected,{delete:selected},true,selected==='vmstate'?'休眠时保存的内存状态将永久丢失，无法从休眠恢复。':undefined)}>移除配置</Button>}
      </form>
    </Sheet>}
    {sheet.startsWith('ext:') && <Sheet title={'扩容 '+selected} onClose={close}>
      <form className="stack" onSubmit={submit(v=>{
        void run({title:selected+' 增加 '+v.size+' GiB',detail:guestId(r)+'，磁盘不能缩小。',danger:true,path:base+'/resize',
          method:'PUT',params:{disk:selected,size:'+'+v.size+'G',digest:c.digest},after:done})
      })}>
        <Field label="增加容量 (GiB)" hint={vm?'系统内的分区与文件系统可能需要另外扩展':undefined}>
          <input name="size" type="number" min={1} required inputMode="numeric"/>
        </Field>
        <Button type="submit" variant="primary">扩容</Button>
      </form>
    </Sheet>}
    {(sheet.startsWith('mov:')||sheet.startsWith('iso:')) && <DiskTarget r={r} disk={selected} config={c} iso={sheet.startsWith('iso:')} done={done} close={close} save={save}/>}
  </>
}

function publicKeys(key:string) {
  try { return decodeURIComponent(key) } catch { return key }
}

function NetworkEditor({resource:r,name,raw,advanced,save,close}:{
  resource:Resource, name:string, raw:string, advanced:()=>void, save:Save, close:()=>void
}) {
  const vm=r.type==='qemu'
  const current=Object.fromEntries(raw.split(',').map(entry=>entry.split('=')))
  return <Sheet title={'网卡 · '+name} onClose={close}>
    <form className="stack" onSubmit={submit(v=>save('修改网卡 '+name,{[name]:editNetwork(raw,v)},true))}>
      <BridgeField node={r.node} optional={vm?'用户模式网络':'不连接网桥'} initial={current.bridge||''}/>
      <div className="guest-pair">
        <Field label="VLAN 标签"><input name="tag" type="number" min={1} max={4094} defaultValue={current.tag} placeholder="无"/></Field>
        <Field label="限速 (MB/s)"><input name="rate" type="number" min={0} step="any" defaultValue={current.rate} placeholder="不限"/></Field>
      </div>
      {!vm && <>
        <Field label="IPv4 / CIDR" hint="支持 dhcp 或 manual"><input name="ip" defaultValue={current.ip} pattern="dhcp|manual|[0-9.]+/[0-9]+"/></Field>
        <Field label="IPv4 网关"><input name="gw" defaultValue={current.gw} pattern="[0-9.]+"/></Field>
        <Field label="IPv6 / CIDR" hint="支持 auto、dhcp 或 manual"><input name="ip6" defaultValue={current.ip6} pattern="dhcp|manual|auto|[0-9a-fA-F:]+/[0-9]+"/></Field>
        <Field label="IPv6 网关"><input name="gw6" defaultValue={current.gw6} pattern="[0-9a-fA-F:]+"/></Field>
      </>}
      <div className="guest-pair">
        <Check name="firewall" checked={current.firewall==='1'}>防火墙</Check>
        <Check name="link_down" checked={current.link_down==='1'}>断开连接</Check>
      </div>
      <Button type="submit" variant="primary">保存</Button>
      <Button onClick={advanced}>编辑原始参数或移除</Button>
    </form>
  </Sheet>
}

function DiskTarget({r,disk,config,iso,done,close,save}:{r:Resource,disk:string,config:Config,iso:boolean,done:()=>void,close:()=>void,save:Save}) {
  const vm=r.type==='qemu'
  const {run}=useApp()
  const {stores,error,reload,loading}=useStorage(r.node)
  const current=String(config[disk]).split(':')[0]
  return <Sheet title={(iso?'挂载镜像 · ':'移动存储 · ')+disk} onClose={close}>
    <form className="stack" onSubmit={submit(v=>{
      if(iso)save('挂载 '+v.media,{[disk]:v.media+',media=cdrom'})
      else void run({title:'移动 '+disk,detail:current+' → '+v.storage+(v.remove?'，复制后删除原卷。':'，保留原卷。'),danger:!!v.remove,
        path:resourcePath(r)+(vm?'/move_disk':'/move_volume'),
        params:{[vm?'disk':'volume']:disk,storage:v.storage,delete:!!v.remove,digest:config.digest},after:done})
    })}>
      <State error={error} retry={reload} loading={loading}/>
      {iso?<MediaField node={r.node} vm stores={stores('iso')}/>:<>
        <StorageField label="目标存储" stores={stores(diskContent(vm)).filter(s=>s.storage!==current)}/>
        <Check name="remove">移动成功后删除原卷</Check>
      </>}
      <Button type="submit" variant="primary">{iso?'挂载':'移动'}</Button>
    </form>
  </Sheet>
}

function NewDevice({node,vm,config,cloud,save,close}:{node:string,vm:boolean,config:Config,cloud:boolean,save:Save,close:()=>void}) {
  const {stores,error,reload,loading}=useStorage(node)
  const [kind,choose]=useState(cloud?'cloud':'disk')
  const [bus,setBus]=useState(vm?'scsi':'mp')
  const key=freeSlot(config,kind==='disk'?bus:kind==='net'?'net':'ide')
  return <Sheet title={cloud?'添加 Cloud-Init 配置盘':'添加设备'} onClose={close}>
    <form className="stack" onSubmit={submit(v=>{
      const value=kind==='net'?netParams(vm,v,+key.slice(3)):kind==='cd'?v.media+',media=cdrom':
        kind==='cloud'?v.storage+':cloudinit':v.storage+':'+v.size+(vm?'':',mp='+v.mount+',backup='+(v.backup?1:0))
      save('添加 '+key,{[key]:value})
    })}>
      {!cloud && <Tabs value={kind} onChange={choose} items={[{value:'disk',label:vm?'磁盘':'挂载点'},{value:'net',label:'网卡'},...(vm?[{value:'cd',label:'光驱'}]:[])]}/>}
      {kind!=='net' && <State error={error} retry={reload} loading={loading}/>}
      {kind==='net'?<>
        <BridgeField node={node}/>
        {vm?<Field label="型号"><select name="model"><option value="virtio">VirtIO</option><option value="e1000">Intel E1000</option></select></Field>:
          <Field label="IPv4 / CIDR"><input name="ip" placeholder="dhcp" pattern="dhcp|[0-9.]+/[0-9]+"/></Field>}
        <Field label="VLAN 标签（可选）"><input type="number" name="tag" min={1} max={4094}/></Field>
        <Check name="firewall" checked>网卡防火墙</Check>
      </>:kind==='cd'?<MediaField stores={stores('iso')} node={node} vm/>:<>
        <StorageField label="存储" stores={stores(diskContent(vm))}/>
        {!cloud && <>
          {vm?<Field label="总线"><select value={bus} onChange={e=>setBus(e.target.value)}>
            <option value="scsi">SCSI</option><option value="sata">SATA</option><option value="virtio">VirtIO Block</option>
          </select></Field>:<>
            <Field label="挂载路径"><input required name="mount" placeholder="/mnt/data" pattern="/[^,]+"/></Field>
            <Check name="backup" checked>包含在备份中</Check>
          </>}
          <Field label="容量 (GiB)"><input type="number" name="size" defaultValue={32} min={1} required/></Field>
        </>}
      </>}
      <Button type="submit" disabled={!key} variant="primary">{key?'添加 '+key:'没有可用插槽'}</Button>
    </form>
  </Sheet>
}
