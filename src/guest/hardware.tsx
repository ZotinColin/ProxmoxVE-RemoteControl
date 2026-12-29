import {useState} from 'react'
import {ArrowRightLeft, ArrowUpRight, Cloud, Cpu, Disc3, FileText, HardDrive, ListOrdered, Network, Plus, RefreshCw, Settings, SlidersHorizontal, Undo2, Usb, CircuitBoard} from 'lucide-react'
import {resourcePath, useApp, useCapabilities, useQuery, type Params, type Resource} from '../core'
import {Button, Field, Group, Row, Section, Sheet, State} from '../ui'
import {Check, guestId, MediaField, submit, useStorage, type Config} from './fields'
import {configDiff} from './params'
import {BootOrder, Passthrough, passthroughRisk} from './QemuDevices'

import {Addresses,Choice,Compute,DiskStoreField,Fold,Keys,Network as Nic,Startup,Tags,useDiskStores} from './FormParts'
import {addresses,computeValues,nicValue,props,propString,subset,validKeys} from './editorParams'
import {Device,Reassign} from './Drives'
import {Options} from './Options'
import {guestRights} from './rights'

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
  const {run,toast,profile}=useApp()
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
  const rights=guestRights(r,c,useCapabilities(),profile.user==='root@pam'&&!profile.token)
  const {grant,edit}=rights
  const canAdd=grant('Disk')||grant('Network')||vm&&grant('CDROM')
  const canPass=rights.physical&&rights.hardware
  const isCloud=String(c[selected]||'').includes('cloudinit')
  const bind=!vm&&String(c[selected]||'').startsWith('/')
  const isPending=(key:string)=>changes.some(p=>p.key===key)
  const unused=selected.startsWith('unused'),special=['efidisk0','tpmstate0'].includes(selected)
  const disabled=isPending(selected)||bind&&!rights.root||selected==='tpmstate0'&&r.status==='running'
  const canEdit=edit(selected)
  const saveFields=(v:Record<string,string>)=>{
    if(sheet==='cpu'){save('保存计算与内存',configDiff(c,computeValues(vm,v,c)));return}
    if(sheet==='info'){
      if('startup.order' in v)v.startup=propString(subset(v,'startup.'))
      for(const k of Object.keys(v))if(k.startsWith('startup.'))delete v[k]
    }
    if(sheet==='cloud'&&vm){
      if(!validKeys(v.sshkeys)){toast('请检查 SSH 公钥');return}
      for(const card of keys.filter(isNet)){
        const key='ipconfig'+card.slice(3)
        v[key]=propString(addresses(subset(v,key+'.')))
        for(const field of Object.keys(v))if(field.startsWith(key+'.'))delete v[field]
      }
    }
    const clear=!!v.clearPassword
    delete v.clearPassword
    if(clear)delete v.cipassword
    const params=configDiff(c,v)
    if(clear)params.delete=[params.delete,'cipassword'].filter(Boolean).join(',')
    save('保存'+edits[sheet],params,clear||!!+c.protection&&v.protection==='0')
  }
  return <>
    {changes.length>0 && <Section title="待生效" action={<small>通常在下次启动时应用</small>}>
      <Group>{changes.map(p=><Row key={p.key} title={p.key} icon={Undo2}
        sub={p.key==='cipassword'?'已修改':(p.value??'未设置')+' → '+(p.delete?'移除':p.pending)}
        onClick={edit(p.key)?()=>save('撤销 '+p.key+' 的更改',{revert:p.key},true):undefined}/>)}</Group>
    </Section>}
    <State error={pending.error} retry={pending.reload}/>
    <Section title="设置" action={<Button variant="plain" aria-label="刷新配置" icon={RefreshCw} onClick={refresh}/>}>
      <Group>
        <Row title="计算与内存" icon={Cpu} sub={[vm?(c.sockets||1)+' 插槽':'',c.cores?c.cores+' 核':vm?'1 核':'不限核心',memory+' MiB',c.cpu].filter(Boolean).join(' · ')} onClick={grant('CPU')||grant('Memory')?()=>show('cpu'):undefined}/>
        <Row title="基本选项" icon={FileText} sub="名称、标签、备注、自启动与保护" onClick={rights.options?()=>show('info'):undefined}/>
        {vm && <Row title="启动顺序" icon={ListOrdered} sub={String(c.boot??'').replace(/^order=/,'').replaceAll(';',' → ')||'按设备选择'} onClick={edit('boot')&&!isPending('boot')?()=>show('boot'):undefined}/>}
        <Row title={edits.cloud} icon={Cloud} sub={vm?(cloudDrive?'已挂载配置盘':'尚未挂载配置盘'):c.nameserver||'继承节点设置'} onClick={(vm?rights.cloud&&(cloudDrive||grant('CDROM')):grant('Network'))?()=>show(vm&&!cloudDrive?'init':'cloud'):undefined}/>
        <Row title={vm?'系统与外设':'容器选项'} icon={Settings} sub={vm?'固件、外设与高级选项':'设备、功能与环境变量'} onClick={()=>show('options')}/>
      </Group>
    </Section>
    <Section title="磁盘与网络" action={<div className="actions">{vm&&grant('Disk')&&<Button variant="plain" onClick={()=>show('import')}>导入磁盘</Button>}<Button variant="plain" icon={Plus} disabled={!canAdd} onClick={()=>show('add')}>添加</Button></div>}>
      <Group>{drives.map(key=>{
        const val=String(c[key]),net=isNet(key),cd=val.includes('media=cdrom')
        return <Row key={key} title={(net?'网卡':driveName(key,val))+' · '+key} sub={val} icon={net?Network:cd?Disc3:HardDrive}
          onClick={()=>show((net&&edit(key)&&!isPending(key)?'net:':'key:')+key)}/>
      })}</Group>
    </Section>
    {vm&&<Section title="设备直通" action={<Button variant="plain" icon={Plus} disabled={!canPass} onClick={()=>show('pass')}>添加</Button>}>
      <Group>
        {!passed.length&&canPass&&<Row icon={Usb} title="添加 USB 或 PCI 设备" onClick={()=>show('pass')}/>}
        {passed.map(key=><Row key={key} icon={key.startsWith('usb')?Usb:CircuitBoard} title={key} sub={String(c[key])} onClick={()=>show('key:'+key)}/>)}
      </Group>
    </Section>}
    <Section title="其他配置" action={<Button variant="plain" icon={Plus} disabled={!rights.options} onClick={()=>show('extra')}>设置参数</Button>}>
      <Group>{extras.map(key=><Row title={pretty[key]||key} key={key} icon={Settings} sub={String(c[key])} onClick={()=>show('key:'+key)}/>)}</Group>
    </Section>
    {sheet==='boot'&&<BootOrder config={c} close={close} advanced={()=>show('key:boot')} save={save}/>}
    {(sheet==='pass'||sheet.startsWith('pas:'))&&<Passthrough slot={selected||undefined} node={r.node} config={c} close={close} save={save}/>}
    {sheet==='options'&&<Options r={r} c={c} edit={edit} close={close} save={save}/>}
    {edits[sheet] && <Sheet title={edits[sheet]} onClose={close}>
      <form className="stack" onSubmit={submit(saveFields)}>
        {sheet==='cpu'&&<Compute vm={vm} node={r.node} c={c} cpuAllowed={grant('CPU')} memoryAllowed={grant('Memory')} arch={c.arch?String(c.arch):undefined}/>}
        {sheet==='info' && <>
          <Field label={vm?'名称':'主机名'}><input name={vm?'name':'hostname'} defaultValue={vm?c.name:c.hostname} autoCapitalize="none"/></Field>
          <Tags value={c.tags}/>{edit('startup')&&<Startup initial={c.startup}/>}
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
            <Check name="clearPassword">清除已有 Cloud-Init 密码</Check>
            <Keys name="sshkeys" initial={publicKeys(String(c.sshkeys||''))}/>
            <Choice name="ciupgrade" label="首次启动升级软件包" initial={c.ciupgrade}/>
            {keys.filter(isNet).map(key=>{
              const field='ipconfig'+key.slice(3)
              return <Fold title={key+' · IP 配置'} key={key}><Addresses cloud prefix={field+'.'} initial={props(c[field])}/></Fold>
            })}
          </>}
          <Field label="DNS 服务器"><input name="nameserver" defaultValue={c.nameserver}/></Field>
          <Field label="搜索域"><input name="searchdomain" defaultValue={c.searchdomain} autoCapitalize="none"/></Field>
          {vm && cloudDrive && <Button icon={RefreshCw} onClick={()=>void run({title:'重新生成配置盘',detail:'仅使用已保存的 Cloud-Init 设置。',path:base+'/cloudinit',method:'PUT',after:done})}>用已保存的配置重新生成</Button>}
        </>}
        <Button variant="primary" type="submit">保存</Button>
      </form>
    </Sheet>}
    {(sheet==='add'||sheet==='init'||sheet==='import') && <Device r={r} c={c} importDisk={sheet==='import'} cloud={sheet==='init'} save={save} close={close}/>}
    {sheet.startsWith('drv:')&&<Device r={r} c={c} disk={selected} save={save} close={close}/>}
    {sheet.startsWith('own:')&&<Reassign r={r} c={c} disk={selected} close={close} done={done}/>}
    {sheet.startsWith('net:') && <NetworkEditor resource={r} name={selected} raw={String(c[selected])} advanced={()=>show('key:'+selected)} save={save} close={close}/>}
    {(sheet.startsWith('key:')||sheet==='extra') && <Sheet title={selected?pretty[selected]||selected:'设置参数'} onClose={close}>
      <form className="stack" onSubmit={submit(v=>{
        const key=selected||v.key
        if(!edit(key)||isPending(key)||disabled||unused||isCloud){toast('当前无法编辑此配置');return}
        if(['cipassword','digest','delete','revert','force','skiplock'].includes(key)){toast('请使用对应设置项');return}
        save('修改 '+key,{[key]:v.value},true,/^(hostpci|usb)\d+$/.test(key)?v.value+'\n'+passthroughRisk:undefined)
      })}>
        {!selected && <Field label="参数名"><input name="key" pattern="[a-z][a-z0-9_\-]*" autoCapitalize="none" placeholder={vm?'boot':'features'} required/></Field>}
        {selected && (isDisk(selected)||special||unused) && !disabled && canEdit && !isCloud && (String(c[selected]).includes('media=cdrom') ?
          <div className="actions"><Button icon={Disc3} onClick={()=>show('iso:'+selected)}>挂载镜像</Button>
            <Button onClick={()=>save('弹出 '+selected,{[selected]:'none,media=cdrom'})}>弹出</Button></div>:
          <div className="actions">
            {!special&&!String(c[selected]).includes('cloudinit')&&<Button onClick={()=>show('drv:'+selected)}>{unused?'重新挂载':'编辑磁盘'}</Button>}
            {!special&&!unused&&!bind&&<Button icon={ArrowUpRight} onClick={()=>show('ext:'+selected)}>扩容</Button>}
            {!special&&!bind&&selected!=='rootfs'&&<Button onClick={()=>show('own:'+selected)}>改派实例</Button>}
            {selected==='efidisk0'&&props(c[selected])['pre-enrolled-keys']==='1'&&props(c[selected])['ms-cert']!=='2023k'&&<Button onClick={()=>save('注册 UEFI 2023 证书',{efidisk0:propString({...props(c[selected],'file'),'ms-cert':'2023k'},'file')},true,'启用 BitLocker 的 Windows 必须先暂停所有加密卷保护，否则下次启动可能需要恢复密钥。')}>注册新版证书</Button>}
            {!bind&&(vm||!unused)&&<Button icon={ArrowRightLeft} onClick={()=>show('mov:'+selected)}>移动存储</Button>}
          </div>)}
        {passed.includes(selected)&&!disabled&&canEdit&&<Button onClick={()=>show('pas:'+selected)}>改绑设备</Button>}
        <Field label={'配置值'+(selected?' · '+selected:'')}><textarea readOnly={!canEdit||disabled||unused||isCloud} rows={4} name="value" autoCapitalize="none" spellCheck={false} required defaultValue={c[selected]}/></Field>
        {disabled&&<small>设备有待生效变更或仍在使用，请先完成变更或关机。</small>}
        {!disabled&&canEdit&&!unused&&!isCloud&&<Button variant="primary" type="submit" icon={SlidersHorizontal}>保存参数</Button>}
        {unused&&!disabled&&canEdit&&<Button variant="danger" onClick={()=>void run({title:'永久删除 '+selected,path:base+'/config',method:vm?'POST':'PUT',params:{delete:selected,digest:c.digest},danger:true,verify:String(r.vmid),detail:String(c[selected])+' 将永久销毁。',after:done})}>永久删除未使用磁盘</Button>}
        {selected && canEdit&&!disabled&&c[selected]!=null && !/^(rootfs|unused\d+)$/.test(selected) && <Button variant="danger" onClick={()=>save((isDisk(selected)?'分离 ':'移除配置 ')+selected,{delete:selected},true,selected==='vmstate'?'休眠时保存的内存状态将永久丢失，无法从休眠恢复。':isDisk(selected)?'受存储管理的普通卷将列入未使用磁盘。光驱、配置盘和绑定挂载会移除对应配置。':undefined)}>{isDisk(selected)?'分离设备':'移除配置'}</Button>}
      </form>
    </Sheet>}
    {sheet.startsWith('ext:') && <Sheet title={'扩容 '+selected} onClose={close}>
      <form className="stack" onSubmit={submit(v=>{
        void run({title:selected+' 增加 '+v.size+' GiB',detail:guestId(r)+'，磁盘不能缩小。',danger:true,path:base+'/resize',
          method:'PUT',params:{disk:selected,size:'+'+v.size+'G',digest:c.digest},after:done})
      })}>
        <Field label="增加容量 (GiB)" hint={vm?'系统内的分区与文件系统可能需要另外扩展':undefined}>
          <input name="size" type="number" min={0.001} step={0.001} required inputMode="decimal"/>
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
  const list=useQuery<any[]>(!vm&&r.status==='running'?resourcePath(r)+'/interfaces':'')
  const active=list.data?.find(i=>i.name===props(raw).name)
  return <Sheet title={'网卡 · '+name} onClose={close}>
    <form className="stack" onSubmit={submit(v=>save('修改网卡 '+name,{[name]:nicValue(vm,raw,v)},true))}>
      {active&&<small>当前地址 · {[active.inet,active.inet6].filter(Boolean).join(' · ')}</small>}
      <Nic vm={vm} raw={raw} node={r.node}/>
      <Button type="submit" variant="primary">保存</Button>
      <Button onClick={advanced}>编辑原始参数或移除</Button>
    </form>
  </Sheet>
}

function DiskTarget({r,disk,config,iso,done,close,save}:{r:Resource,disk:string,config:Config,iso:boolean,done:()=>void,close:()=>void,save:Save}) {
  const vm=r.type==='qemu'
  const {run}=useApp()
  const {stores,error,reload,loading}=useStorage(r.node)
  const diskStores=useDiskStores(r.node,vm)
  const current=String(config[disk]).split(':')[0]
  return <Sheet title={(iso?'挂载镜像 · ':'移动存储 · ')+disk} onClose={close}>
    <form className="stack" onSubmit={submit(v=>{
      if(iso)save('挂载 '+v.media,{[disk]:v.media+',media=cdrom'})
      else void run({title:'移动 '+disk,detail:current+' → '+v.storage+(v.remove?'，复制后删除原卷。':'，保留原卷。'),danger:!!v.remove,
        path:resourcePath(r)+(vm?'/move_disk':'/move_volume'),
        params:{[vm?'disk':'volume']:disk,storage:v.storage,format:v.format||undefined,delete:!!v.remove,digest:config.digest},after:done})
    })}>
      <State error={error} retry={reload} loading={loading}/>
      {iso?<MediaField node={r.node} vm stores={stores('iso')}/>:<>
        <DiskStoreField vm={vm} node={r.node} stores={diskStores.stores.filter(s=>s.storage!==current)}/>
        <Check name="remove">移动成功后删除原卷</Check>
      </>}
      <Button type="submit" variant="primary">{iso?'挂载':'移动'}</Button>
    </form>
  </Sheet>
}
