import {useState} from 'react'
import {Plus,Trash2} from 'lucide-react'
import {enc,useApp,useQuery} from '../core'
import {Button,Field,Group,Row,Section,Sheet,State} from '../ui'
import {choice,Editor,flag,join,Records,Selector,text,yesNo,type Item,type Input} from './shared'
import {asArray,clean,property} from './property'
import {stringValue} from './params'

export function Mappings(){
  const [type,select]=useState('pci')
  const names:Item={pci:'PCI 设备',usb:'USB 设备',dir:'目录',cpu:'CPU 模型'}
  const path='/cluster/mapping/'+type
  return <div className="stack">
    <Selector labels={names} value={type} onChange={select}/>
    {type==='cpu'?<CPUModels/>:<Records key={type} title={names[type]+'映射'} path={path} create="添加"
      row={(i,open)=><Row title={i.id} sub={join(i.description,...new Set(asArray(i.map).map(v=>property(v).node)))} onClick={open}/>}
      details={(item,close,reload)=><Mapping {...{type,path,item,close,reload}}/>}/>}
  </div>
}
type MapProps={type:string,path:string,item:Item,close:()=>void,reload:()=>void}
function Mapping(props:MapProps){
  const {path,item,close}=props
  const target=path+(item.id?'/'+enc(item.id):'')
  const q=useQuery(item.id?target:'')
  if(item.id&&!q.data)return <Sheet title={item.id} onClose={close}><State {...q} retry={q.reload}/></Sheet>
  return <MapForm {...props} item={{...item,...q.data}} path={target}/>
}
function MapForm({type,path,item,close,reload}:MapProps){
  const {resources,run}=useApp()
  const [entries,set]=useState<Item[]>(()=>asArray(item.map).map(v=>property(v)))
  const [editing,edit]=useState<number>()
  const [mdev,setMdev]=useState(flag(item.mdev))
  const nodes=[...new Set([...resources.filter(g=>g.type==='node').map(n=>n.node),...entries.map(e=>e.node)])]
  const [warning,warn]=useState('')
  const apply=(updated:Item)=>{
    const index=editing!
    if(entries.some((e,i)=>i!==index&&e.node===updated.node&&(type!=='pci'||e.path===updated.path))){
      warn('该节点已有对应映射');return
    }
    const maps=[...entries];maps[index]=updated;set(maps);edit(undefined);warn('')
  }
  const row=editing==null?undefined:entries[editing]
  return <><Sheet title={item.id||'添加映射'} onClose={close}><form className="stack" onSubmit={e=>{
    e.preventDefault()
    if(!entries.length)return
    const f=new FormData(e.currentTarget)
    const params={digest:item.digest,description:String(f.get('description')||''),map:entries.map(m=>stringValue(clean(m))),
      ...!item.id&&{id:String(f.get('id')).trim()},...type==='pci'&&{mdev,'live-migration-capable':f.has('live')}}
    void run({path,title:'保存资源映射',method:item.id?'PUT':'POST',params,after:()=>{close();reload()}})
  }}>
    {!item.id&&<Field label="名称"><input name="id" required/></Field>}
    <Field label="说明"><input name="description" defaultValue={item.description}/></Field>
    {type==='pci'&&<>
      <label className="actions"><input type="checkbox" checked={mdev} onChange={e=>setMdev(e.target.checked)}/>支持介导设备（mdev）</label>
      <label className="actions"><input type="checkbox" name="live" defaultChecked={flag(item['live-migration-capable'])}/>支持在线迁移（实验性）</label>
    </>}
    <Section title="节点映射" action={<Button icon={Plus} onClick={()=>edit(entries.length)}>添加</Button>}>
      <State empty={!entries.length}/>
      {nodes.filter(n=>entries.some(e=>e.node===n)).map(node=><InspectNode key={node} {...{node,type,entries,edit,mdev}} remove={i=>set(entries.filter((_,x)=>i!==x))}/>)}
    </Section>
    <div className="actions">
      {item.id&&<Button variant="danger" onClick={()=>void run({title:'删除映射 '+item.id,method:'DELETE',path,danger:true,after:()=>{close();reload()}})}>删除</Button>}
      <Button type="submit" variant="primary" disabled={!entries.length}>保存映射</Button>
    </div>
  </form></Sheet>
    {editing!=null&&<MapRow {...{nodes,type,row,apply,warning}} close={()=>{edit(undefined);warn('')}}/>}
  </>
}
const pciId=(a:string,b:string)=>a&&b?(a+':'+b).replace(/0x/g,'').toLowerCase():undefined
const hardware=(type:string,node:string)=>type==='dir'||!node?'':'/nodes/'+enc(node)+'/hardware/'+type
const query=(type:string)=>type==='pci'?{'pci-class-blacklist':'',verbose:1}:undefined
const projection=(type:string,d:Item):Item=>type==='usb'?{id:pciId(d.vendid,d.prodid),path:d.busnum+'-'+d.usbpath}:
  {path:d.id,id:pciId(d.vendor,d.device),'subsystem-id':pciId(d.subsystem_vendor,d.subsystem_device),iommugroup:d.iommugroup===-1?undefined:d.iommugroup}
function inspect(type:string,row:Item,list:Item[],mdev:boolean){
  const match=list.find(d=>{
    const device=projection(type,d)
    if(type==='usb')return row.path?device.path===row.path:row.id===device.id
    return row.path===device.path||row.path+'.0'===device.path
  })
  if(!match)return '设备不存在或已移除'
  const info=projection(type,match)
  const props:Item=type==='pci'?{...row,mdev:+mdev}:row
  const keys=type==='pci'?['id','subsystem-id','iommugroup','mdev']:['id']
  info.mdev=+flag(match.mdev)
  return keys.filter(k=>String(info[k])!==String(props[k])).map(k=>k+' · '+(props[k]??'—')+' → '+(info[k]??'—')).join('，')
}
function InspectNode({node,entries,type,mdev,edit,remove}:{node:string,entries:Item[],type:string,mdev:boolean,edit:(i:number)=>void,remove:(i:number)=>void}){
  const [expanded,set]=useState(false)
  const q=useQuery<Item[]>(expanded?hardware(type,node):'',query(type))
  return <details className="infra-editor-section" onToggle={e=>set(e.currentTarget.open)}><summary>{node} · {entries.filter(m=>m.node===node).length} 项</summary>
    <State {...q} retry={q.reload}/>
    {entries.map((r,i)=>{
      if(r.node!==node)return null
      const error=q.data?inspect(type,r,q.data,mdev):''
      return <div className="panel pad" key={i}>
        <Row title={join(r.path,r.id)} sub={error||join(r['subsystem-id'],r.iommugroup!=null?'IOMMU '+r.iommugroup:'',q.data?'匹配':'')} danger={!!error}/>
        <div className="actions"><Button onClick={()=>edit(i)}>编辑</Button><Button variant="plain" icon={Trash2} onClick={()=>remove(i)}>移除</Button></div>
      </div>
    })}
  </details>
}

function MapRow({nodes,type,row,apply,warning,close}:{nodes:string[],type:string,row?:Item,apply:(value:Item)=>void,warning:string,close:()=>void}){
  const [node,set]=useState(row?.node||nodes[0]||''),[mode,choose]=useState(row?.path?'path':'id')
  const [device,select]=useState<Item>(),[term,find]=useState('')
  const [dir,change]=useState(row?.path||'')
  const q=useQuery<Item[]>(hardware(type,node),query(type))
  const devices=(q.data||[]).filter(d=>JSON.stringify(d).toLowerCase().includes(term.toLowerCase()))
  const save=()=>{
    const entry=type==='dir'?{node,path:dir.trim()}:{node,...projection(type,device!)}
    if(type==='usb'&&mode==='id')delete entry.path
    apply(entry)
  }
  return <Sheet title={row?'更换节点映射':'添加节点映射'} onClose={close}><div className="stack">
    <Field label="节点"><select value={node} onChange={e=>{set(e.target.value);select(undefined)}}>{nodes.map(n=><option key={n}>{n}</option>)}</select></Field>
    {type==='dir'?<Field label="绝对路径"><input value={dir} onChange={e=>change(e.target.value)} placeholder="/mnt/shared"/></Field>:<>
      {type==='usb'&&<Selector labels={{id:'厂商与产品 ID',path:'USB 端口'}} value={mode} onChange={choose}/>}
      <input type="search" placeholder="搜索设备" aria-label="搜索设备" value={term} onChange={e=>find(e.target.value)}/>
      <State {...q} retry={q.reload} empty={!devices.length}/>
      <Group>{devices.map((d,i)=>{
        const m=projection(type,d)
        return <Row key={i} title={join(d.device_name||d.product,m.id)} sub={join(m.path,d.vendor_name||d.manufacturer,m['subsystem-id'],flag(d.mdev)?'mdev':'')}
          end={device===d?'已选':undefined} onClick={()=>select(d)}/>
      })}</Group>
    </>}
    <State error={warning}/>
    <Button variant="primary" disabled={!node||(type==='dir'?!dir.startsWith('/'):!device)} onClick={save}>应用到草稿</Button>
  </div></Sheet>
}

function CPUModels(){
  const path='/cluster/qemu/custom-cpu-models'
  const {resources}=useApp()
  const node=resources.find(r=>r.type==='node'&&r.status==='online')?.node
  const models=useQuery<Item[]>(node?'/nodes/'+enc(node)+'/capabilities/qemu/cpu':'')
  const suggestions=(models.data||[]).filter(x=>!flag(x.custom)&&!flag(x.abstract)).map(x=>x.name)
  return <Records title="自定义 CPU 模型" path={path} create="添加"
    row={(r,select)=><Row title={r.cputype} sub={join(r['reported-model'],r.flags)} onClick={select}/>}
    details={(r,close,reload)=>{
      const target=path+(r.cputype?'/'+enc(r.cputype):'')
      const fields:Input[]=[{...text('cputype','名称',undefined,true),when:()=>!r.cputype},
        {...text('reported-model','基础模型','host',true),suggestions},
        {...text('hv-vendor-id','Hyper-V 厂商 ID'),clear:'delete'},choice('hidden','隐藏虚拟化标识',yesNo),
        {...text('phys-bits','物理地址位宽','8–64 或 host'),clear:'delete',suggestions:['host','40','46','48','52']},
        {...text('flags','扩展标记','+aes;-pcid'),clear:'delete',hint:'用 + 或 - 启停标记，以分号分隔'}]
      return <Editor title={r.cputype||'添加 CPU 模型'} fields={fields} source={r} onClose={close} after={reload}
        request={{path:target,method:r.cputype?'PUT':'POST',params:{digest:r.digest},title:'保存 CPU 模型'}}
        remove={r.cputype?{path:target,title:'删除模型 '+r.cputype,method:'DELETE'}:undefined}/>
    }}/>
}
