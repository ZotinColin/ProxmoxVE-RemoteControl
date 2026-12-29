import {useState} from 'react'
import {Button,Field,Sheet,State} from '../ui'
import {useApp,useQuery,type Resource,type Params} from '../core'
import {nodePath,submit,useStorage,StorageField,Check,type Config} from './fields'
import {Choice,Num,controllers,displays,systems} from './FormParts'
import {propString,props,subset} from './editorParams'
import {configDiff} from './params'

const vmOptions={ostype:'操作系统',bios:'固件',machine:'机型与 IOMMU',vga:'显示',scsihw:'SCSI 控制器',efidisk0:'EFI 磁盘',tpmstate0:'TPM 状态盘',serial:'串口',audio0:'声卡',rng0:'随机数生成器',virtiofs:'Virtiofs 共享目录',agent:'QEMU Guest Agent',hotplug:'热插拔',system:'电源、时钟与输入',smbios1:'SMBIOS 信息',spice_enhancements:'SPICE 增强',vmstatestorage:'状态存储','amd-sev':'AMD SEV / SNP','intel-tdx':'Intel TDX'}
const ctOptions={features:'容器功能',dev:'设备直通',console:'控制台模式',entrypoint:'入口命令',env:'环境变量'}
const encoding=['manufacturer','product','version','serial','sku','family']
const encode=(s:string)=>btoa(Array.from(new TextEncoder().encode(s),b=>String.fromCharCode(b)).join(''))
function decode(s:string){try{return new TextDecoder().decode(Uint8Array.from(atob(s),ch=>ch.charCodeAt(0)))}catch{return s}}

type Props={r:Resource,edit:(key:string)=>boolean,c:Config,close:()=>void,save:(title:string,p:Params,danger?:boolean,detail?:string)=>void}
export function Options({r,c,close,save,edit}:Props){
  const vm=r.type==='qemu',node=r.node
  const {toast,resources}=useApp()
  const menu=Object.fromEntries(Object.entries(vm?vmOptions:ctOptions).filter(([key])=>edit(key)))
  const [section,change]=useState(Object.keys(menu)[0]||'')
  const [sev,setSev]=useState(props(c['amd-sev'],'type').type||'')
  const [tdx,setTdx]=useState(props(c['intel-tdx'],'type').type||'')
  const [attest,setAttest]=useState(props(c['intel-tdx'],'type').attestation||'1')
  const [display,select]=useState(props(c.vga,'type').type||'std')
  const [model,set]=useState(props(c.machine,'type').type||'pc')
  const [env,vars]=useState(String(c.env||'').split('\0').map((v,i)=>({i,v})))
  const host=resources.find(r=>r.type==='node'&&r.node===node)
  const arch=c.arch||host?.['host-arch']||'x86_64'
  const arm=arch==='aarch64'
  const machines=useQuery<{id:string}[]>(section==='machine'?nodePath(node)+'/capabilities/qemu/machines':'')
  const mappings=useQuery<{id:string}[]>(section==='virtiofs'?'/cluster/mapping/dir':'')
  const {stores,data:all}=useStorage(node)
  const storage=stores('images')
  const first:Record<string,string>={machine:'type',vga:'type',agent:'enabled',audio0:'device',virtiofs:'dirid',dev:'path',rng0:'source','amd-sev':'type','intel-tdx':'type'}
  const d=props(c[section],first[section])
  const single=['bios','ostype','scsihw','vmstatestorage','entrypoint']
  const multiple=['system','console']
  const limits:Record<string,number>={serial:4,virtiofs:10,dev:256}
  const slots=Array.from({length:limits[section]||0},(_,i)=>section+i).filter(k=>!(k in c))
  const opt=(key:string,label:string,options?:string[]|Record<string,string>,initial?:string|number)=><Choice key={key} name={key} label={label} choices={options} initial={initial??(multiple.includes(section)?c[key]:d[key])}/>
  const input=(key:string,label:string,initial?:string)=><Field key={key} label={label}><input name={key} defaultValue={initial??d[key]} autoCapitalize="none"/></Field>
  const hotplug=String(c.hotplug??'network,disk,usb').split(',')
  const blocked=section==='efidisk0'&&(c.bios!=='ovmf'||!!c.efidisk0)||section==='tpmstate0'&&!!c.tpmstate0
  if(!menu[section])return <Sheet title="设置" onClose={close}><p>当前账号没有可编辑的系统选项。</p></Sheet>
  return <Sheet title={vm?'系统与外设':'容器选项'} onClose={close}>
    <div className="stack">
      <Choice name="setting" label="设置项目" choices={menu} initial={section} onChange={change}/>
      <form key={section} className="stack" onSubmit={submit(v=>{
        const key=v.slot||section
        delete v.slot
        let value=''
        if(multiple.includes(section)){save('保存'+menu[section],configDiff(c,v),true);return}
        if(section==='env'){
          const items=env.map(({i})=>[v['key'+i],v['value'+i]]).filter(([k,val])=>k||val)
          if(items.some(([k])=>!k)||new Set(items.map(([k])=>k)).size!==items.length){toast('变量名需填写且不可重复');return}
          value=items.map(pair=>pair.join('=')).join('\0')
        }else if(single.includes(section))value=v.value
        else if(section==='hotplug')value=Object.keys(v).join(',')||'0'
        else if(section==='serial')value='socket'
        else if(section==='efidisk0')value=v.storage+':1,efitype=4m,pre-enrolled-keys='+(v.enroll?1:0)
        else if(section==='tpmstate0')value=v.storage+':1,version='+v.version
        else{
          if(section==='features'){
            if(!+c.unprivileged)v.mount=[...(d.mount||'').split(';').filter(t=>t&&!['nfs','cifs'].includes(t)),...Object.keys(subset(v,'mount.'))].join(';')
            for(const k of Object.keys(v))if(k.startsWith('mount.'))delete v[k]
          }
          if(section==='smbios1'){
            for(const k of encoding)if(v[k])v[k]=encode(v[k])
            v.base64='1'
          }
          if(section==='amd-sev'){
            if(sev==='snp')delete d['no-key-sharing']
            else delete d['allow-smt']
          }
          if(section==='intel-tdx'&&attest==='0'){
            delete d['vsock-cid']
            delete d['vsock-port']
          }
          if(section==='vga'&&/^(none|serial)/.test(display)){
            delete d.memory
            delete d.clipboard
          }
          value=propString({...d,...v})
          if((section==='intel-tdx'||section==='amd-sev')&&!v.type)value=''
        }
        save('保存'+menu[section],configDiff(c,{[key]:value}),true,section==='dev'?'容器将获得宿主设备访问权限。':undefined)
      })}>
        {limits[section]&&<Choice label="设备位置" name="slot" choices={slots.length?slots:{'':'无可用位置'}} required/>}
        {blocked?<p>请检查架构、固件或已有设备。EFI 磁盘要求 OVMF，ARM 需要 TPM 2.0。已有设备请从其他配置管理。</p>:<>
          {section==='ostype'&&opt('value','系统版本',arm?{l26:systems.l26,other:'其他'}:systems,c.ostype)}
          {section==='scsihw'&&opt('value','控制器',arm?controllers.slice(0,2):controllers,c.scsihw||'lsi')}
          {section==='bios'&&opt('value','固件',arm?['ovmf']:['seabios','ovmf'],c.bios)}
          {section==='machine'&&<>
            <small>运行机型 · {r['running-machine']||c.machine||'节点默认'}。变更可能影响驱动和在线迁移。</small>
            <State error={machines.error} retry={machines.reload}/>
            <Choice label="机型及版本" name="type" choices={arm?['virt']:['pc','q35',...(machines.data||[]).map(m=>m.id)]} initial={model} onChange={set}/>
            <Choice key={model} label="虚拟 IOMMU" name="viommu" choices={model.includes('q35')?['','intel','virtio']:['','virtio']} initial={model.includes('q35')||d.viommu!=='intel'?d.viommu:''}/>
          </>}
          {section==='vga'&&<>
            <Choice label="显卡" name="type" initial={display} onChange={select} choices={displays.filter(k=>!k.startsWith('serial')||c[k])}/>
            {!/^(none|serial)/.test(display)&&<><Num label="显存 (MiB)" name="memory" initial={d.memory} min={4} max={512}/>
            <Choice label="剪贴板" name="clipboard" choices={['','vnc']} initial={d.clipboard} hint="VNC 剪贴板需要客户机内的 SPICE 代理，若目标节点不兼容，可能影响迁移。"/></>}
          </>}
          {['efidisk0','tpmstate0'].includes(section)&&<StorageField label="存储" stores={storage}/>}
          {section==='efidisk0'&&<Check name="enroll" checked>预置安全启动密钥</Check>}
          {section==='tpmstate0'&&opt('version','TPM 版本',arm?['v2.0']:['v2.0','v1.2'])}
          {section==='agent'&&<>{opt('enabled','启用代理')}{opt('type','通道',['virtio','isa'])}{opt('fstrim_cloned_disks','迁移或克隆后 TRIM')}{opt('freeze-fs','冻结文件系统')}{opt('sync-time-on-resume','恢复时同步时间')}</>}
          {section==='audio0'&&<>{opt('device','声卡',['ich9-intel-hda','intel-hda','AC97'])}{opt('driver','音频后端',['spice','none'])}</>}
          {section==='rng0'&&<>{opt('source','熵源',['/dev/urandom','/dev/random','/dev/hwrng'])}<Num label="最大字节数" name="max_bytes" initial={d.max_bytes}/><Num label="周期 (ms)" name="period" initial={d.period}/></>}
          {section==='virtiofs'&&<><State {...mappings} retry={mappings.reload}/><Choice name="dirid" label="目录映射" required choices={['',...(mappings.data||[]).map(m=>m.id)]}/>{opt('cache','缓存',['','auto','always','never','metadata'])}{opt('expose-xattr','扩展属性')}{opt('expose-acl','POSIX ACL')}{opt('direct-io','直接 I/O')}</>}
          {section==='system'&&<>{edit('tablet')&&<>{opt('tablet','平板指针')}{opt('acpi','ACPI')}{opt('kvm','KVM 硬件虚拟化')}</>}
            {edit('freeze')&&opt('freeze','启动时冻结 CPU')}{edit('localtime')&&<>{opt('localtime','RTC 使用本地时间')}{input('startdate','RTC 起始时间（now 或日期）',String(c.startdate||''))}</>}</>}
          {section==='hotplug'&&Object.entries({disk:'磁盘',network:'网卡',usb:'USB',memory:'内存',cpu:'CPU'}).map(([k,label])=><Check key={k} name={k} checked={hotplug.includes(k)}>{label}</Check>)}
          {section==='smbios1'&&<>{input('uuid','UUID')}{encoding.map((k,i)=>input(k,['厂商','产品','版本','序列号','SKU','系列'][i],d[k]&&d.base64==='1'?decode(d[k]):d[k]))}</>}
          {section==='spice_enhancements'&&<>{opt('foldersharing','共享目录')}{opt('videostreaming','视频流',['','off','all','filter'])}</>}
          {section==='vmstatestorage'&&opt('value','VM 状态存储',['',...(all||[]).filter(s=>s.content?.split(',').some(t=>['vm-state','images'].includes(t))).map(s=>s.storage)],c.vmstatestorage)}
          {section==='amd-sev'&&<>
            <Choice name="type" label="模式" initial={sev} choices={{'':'关闭',std:'AMD SEV',es:'AMD SEV-ES',snp:'AMD SEV-SNP'}} onChange={setSev}/>
            {sev&&<>
              {sev==='snp'&&<small>SEV-SNP 要求宿主内核至少为 6.11，不以 pflash 加载 EFI 盘。</small>}
              {opt('no-debug','禁止调试')}
              {sev==='snp'?opt('allow-smt','允许 SMT'):opt('no-key-sharing','禁止共享密钥')}
              {opt('kernel-hashes','内核哈希')}
            </>}
          </>}
          {section==='intel-tdx'&&<>
            <Choice name="type" label="模式" initial={tdx} choices={{'':'关闭',tdx:'Intel TDX'}} onChange={setTdx}/>
            {tdx&&<>
              <small>需要兼容的处理器和至少 6.16 版宿主内核。启用 TDX 时不以 pflash 加载 EFI 盘。</small>
              <Choice name="attestation" label="远程证明" initial={attest} choices={{1:'开启',0:'关闭'}} onChange={setAttest}/>
              {attest==='1'&&<><Num name="vsock-cid" label="CID" min={2} initial={d['vsock-cid']||2} required/>
                <Num name="vsock-port" label="端口" initial={d['vsock-port']||4050} required/></>}
            </>}
          </>}
          {section==='features'&&<>
            {+c.unprivileged?opt('keyctl','keyctl'):null}{opt('nesting','允许嵌套')}{opt('fuse','FUSE')}{opt('mknod','允许 mknod')}
            {!+c.unprivileged&&['nfs','cifs'].map(k=><Check key={k} name={'mount.'+k} checked={d.mount?.split(';').includes(k)}>{k.toUpperCase()}</Check>)}
          </>}
          {section==='dev'&&<><Field label="宿主设备"><input name="path" required pattern="/dev/[^,]+" placeholder="/dev/dri/renderD128"/></Field>
            <Num name="uid" label="UID"/><Num name="gid" label="GID"/><Field label="权限（八进制）"><input name="mode" pattern="[0-7]{3,4}"/></Field>{opt('deny-write','只读')}</>}
          {section==='console'&&<>{opt('console','/dev/console')}<Num name="tty" label="TTY 数" max={6} initial={c.tty}/>{opt('cmode','控制台模式',['tty','console','shell'])}</>}
          {section==='entrypoint'&&<Field label="入口命令" hint="留空沿用默认命令，命令无效会导致容器启动失败。"><input name="value" defaultValue={c.entrypoint} placeholder="/sbin/init"/></Field>}
          {section==='env'&&<>
            {env.map(({i,v})=><div key={i} className="stack"><div className="guest-pair">
              <Field label="变量名"><input name={'key'+i} pattern="[A-Za-z0-9_]+" defaultValue={v.split('=')[0]}/></Field>
              <Field label="值"><input name={'value'+i} defaultValue={v.substring(v.indexOf('=')+1)}/></Field></div>
              <Button onClick={()=>vars(env.filter(r=>r.i!==i))}>移除</Button></div>)}
            <Button onClick={()=>vars([...env,{i:(env.at(-1)?.i??-1)+1,v:''}])}>添加变量</Button>
          </>}
          <Button type="submit" variant="primary">保存</Button>
        </>}
      </form>
    </div>
  </Sheet>
}
