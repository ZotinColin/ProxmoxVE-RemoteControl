import {useState} from 'react'
import {HardDrive,RefreshCw} from 'lucide-react'
import {bytes,useQuery} from '../core'
import {Button,Facts,Group,Row,Section,Sheet,State,Status} from '../ui'
import {flag,join,Selector,type Item} from './shared'
import {diskTree,wearout} from './nodeOps'

const diskType:Record<string,string>={ssd:'SSD',hdd:'HDD',nvme:'NVMe',usb:'USB'}
const yesOrNo=(value:unknown)=>value==null?undefined:flag(value)
const usage=(d:Item)=>d.used==='filesystem'&&d.filesystem?d.filesystem:d.used

export function PhysicalDisks({base}:{base:string}){
  const q=useQuery<Item[]>(base+'/disks/list',{'include-partitions':1})
  const [device,select]=useState('')
  const disks=diskTree(q.data??[])
  const selected=disks.find(d=>d.devpath===device)
  return <Section title="物理磁盘" action={<Button icon={RefreshCw} variant="plain" aria-label="刷新磁盘" onClick={q.reload}/>}>
    <State loading={!q.data&&q.loading} error={q.error} empty={!disks.length} retry={q.reload}/>
    {!!disks.length&&<Group>{disks.map(d=>
      <Row key={d.devpath} icon={HardDrive} title={d.model||d.devpath}
        sub={join(d.devpath,bytes(d.size),usage(d),d.partitions.length?d.partitions.length+' 个分区':null)}
        end={<Status value={d.health??d.status}/>} onClick={()=>select(d.devpath)}/>)}</Group>}
    {selected&&<DiskInfo base={base} disk={selected} close={()=>select('')}/>}
  </Section>
}

function DiskInfo({base,disk:d,close}:{base:string,disk:Item,close:()=>void}){
  const [tab,show]=useState('info')
  const partitions:Item[]=d.partitions
  return <Sheet title={d.devpath} onClose={close}>
    <div className="stack">
      <Selector value={tab} labels={{info:'设备',partitions:'分区',smart:'S.M.A.R.T.'}} onChange={show}/>
      {tab==='info'&&<>
        <Facts data={{容量:bytes(d.size),用途:usage(d),健康:d.health??d.status,磨损率:wearout(d.wearout),已挂载:yesOrNo(d.mounted),GPT:yesOrNo(d.gpt)}}/>
        <Facts data={{厂商:d.vendor,型号:d.model,介质:diskType[d.type]??d.type,接口:d.transport,序列号:d.serial}}/>
      </>}
      {tab==='partitions'&&<Group>
        {partitions.map(p=><Row key={p.devpath} title={p.devpath}
          sub={join(usage(p),p.mounted!=null?(flag(p.mounted)?'已挂载':'未挂载'):null)} end={bytes(p.size)}/>)}
        <State empty={!partitions.length}/>
      </Group>}
      {tab==='smart'&&<Smart base={base} disk={d}/>}
    </div>
  </Sheet>
}

function Smart({base,disk}:{base:string,disk:Item}){
  const q=useQuery(base+'/disks/smart',{disk:disk.devpath})
  const attributes:Item[]=q.data?.attributes??[]
  return <Section title="健康检测" action={<Button icon={RefreshCw} variant="plain" onClick={q.reload} disabled={q.loading}>刷新</Button>}>
    <div className="stack">
      <State loading={q.loading&&!q.data} error={q.error} retry={q.reload} empty={!q.data?.text&&!attributes.length&&!q.data?.health}/>
      {q.data?.health&&<Facts data={{健康:q.data.health}}/>}
      {q.data?.text&&<pre className="infra-log">{q.data.text}</pre>}
      {attributes.map((a,i)=><details className="panel pad" key={a.id??i}>
        <summary>{join(a.id,a.name,a.raw??a.value)}</summary>
        <Facts data={{原始值:a.raw??a.value,标准化值:a.normalized??a.value,阈值:a.threshold,最差值:a.worst,标志:a.flags,失败状态:a.fail}}/>
      </details>)}
    </div>
  </Section>
}
