import {t} from './locale'
import {type ButtonHTMLAttributes, type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState} from 'react'
import {glint,useLens} from './glass'
import {Check, ChevronDown, ChevronRight, LoaderCircle, RefreshCw, X, type LucideIcon} from 'lucide-react'
import {bytes, clock, percent, resourcePath, usePreference, useQuery, type Resource} from './core'
import {visibleTabCount} from './layout'
export function Button({icon:Icon,variant='soft',children,className='',type='button',...rest}:ButtonHTMLAttributes<HTMLButtonElement>&{
  icon?:LucideIcon,variant?:'primary'|'danger'|'soft'|'plain'
}) {
  return <button type={type} className={['button',variant,!children?'icon':'',className].join(' ')} {...rest}>{Icon && <Icon size={children?18:21}/>} {typeof children==='string'?t(children):children}</button>
}
export function Section({title,action,children}:{title?:string,action?:ReactNode,children?:ReactNode}) {
  return <section>{(title||action)&&<div className="section-head"><h2>{title&&t(title)}</h2>{action}</div>}{children}</section>
}
export const Group = ({children}:{children?:ReactNode})=><div className="group panel">{children}</div>
export function Capacity({current,max}:{current?:number,max?:number}){
  return <><span className="capacity">{bytes(current)}</span> / <span className="capacity">{bytes(max)}</span></>
}
export function Row({icon:Icon,title,sub,end,onClick,danger}:{icon?:LucideIcon,title:ReactNode,sub?:ReactNode,end?:ReactNode,onClick?:()=>void,danger?:boolean}) {
  const Tag = onClick?'button':'div'
  return <Tag className={'row'+(danger?' danger-text':'')} onClick={onClick} type={onClick?'button':undefined}>
    {Icon && <Icon size={21}/>}<span className="row-copy"><span>{title}</span>{sub!=null&&<small>{sub}</small>}</span>
    {end!=null && <span className="row-end">{end}</span>}{onClick && <ChevronRight size={16} className="chev"/>}
  </Tag>
}
export function Tabs({items,value,onChange}:{items:{value:string,label:string}[],value:string,onChange:(s:string)=>void}) {
  items=items.map(i=>({...i,label:t(i.label)}))
  const [all,expand]=useState(false)
  const [count,resize]=useState(items.length)
  const current=items.findIndex(i=>i.value===value)
  const labels=items.map(i=>i.label).join('\n')
  const ref=useLens(value+'\n'+count+'\n'+labels)
  const sizes=useRef<HTMLSpanElement>(null)
  useLayoutEffect(()=>{
    const node=ref.current!,targets=Array.from(sizes.current!.children)
    function fit(){
      if(!node.clientWidth)return
      const style=getComputedStyle(node)
      const space=node.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)
      const widths=targets.map(label=>Math.ceil(label.getBoundingClientRect().width))
      resize(visibleTabCount(widths,current,space,parseFloat(style.columnGap)))
    }
    fit()
    const observer=new ResizeObserver(fit)
    observer.observe(node)
    targets.forEach(el=>observer.observe(el))
    return ()=>observer.disconnect()
  },[current,labels])
  const compact=count<items.length
  const visible=items.slice(0,count)
  if(compact&&current>=count)visible[count-1]=items[current]
  return <>
    <div className="tabs" ref={ref} onPointerDown={glint}>
      {visible.map(i=><button key={i.value} type="button" aria-pressed={value===i.value} onClick={()=>onChange(i.value)}>{i.label}</button>)}
      {compact&&<button type="button" className="expand" aria-label="全部选项" onClick={()=>expand(true)}><ChevronDown size={18}/></button>}
      <span className="tab-sizes" ref={sizes} aria-hidden="true">{items.map(i=><span key={i.value}>{i.label}</span>)}</span>
    </div>
    {all&&<Sheet title="全部选项" onClose={()=>expand(false)}><Group>
      {items.map(i=><Row key={i.value} title={i.label} end={i.value===value?<Check size={18}/>:null} onClick={()=>{onChange(i.value);expand(false)}}/>)}
    </Group></Sheet>}
  </>
}
export function Sheet({title,onClose,footer,children}:{title:string,onClose:()=>void,footer?:ReactNode,children?:ReactNode}) {
  const ref=useRef<HTMLDialogElement>(null), id=useId()
  useEffect(()=>{const d=ref.current!; d.showModal();return ()=>d.close()},[])
  return <dialog ref={ref} aria-labelledby={id} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===ref.current)onClose()}}>
    <div className="sheet"><header><h2 id={id}>{t(title)}</h2><Button variant="plain" icon={X} aria-label="关闭" onClick={onClose}/></header>
      <div className="sheet-body">{children}</div>{footer&&<footer>{footer}</footer>}</div></dialog>
}
export function Field({label,hint,children}:{label:string,hint?:string,children:ReactNode}) {
  return <label className="field"><span>{t(label)}</span>{children}{hint&&<small>{hint}</small>}</label>
}
export function State({loading,error,empty,retry}:{loading?:boolean|string,error?:string,empty?:boolean,retry?:()=>void}) {
  if(!loading&&!error&&!empty)return null
  return <div className="state" role={error?'alert':'status'}>{loading?<><LoaderCircle className="spin" size={18}/>{t(typeof loading==='string'?loading:'加载中')}</>:error?<><span className="danger-text">{error}</span>{retry&&<Button icon={RefreshCw} onClick={retry}>重试</Button>}</>:t('暂无记录')}</div>
}
export function Status({value}:{value?:string}) {
  const map:Record<string,string>={online:'在线',running:'运行中',offline:'离线',active:'可用',available:'可用',stopped:'已停止',paused:'已暂停',suspended:'已挂起',unknown:'未知',disabled:'已禁用',enabled:'已启用',OK:'成功',ERROR:'失败',pending:'等待中',mounted:'已挂载',inactive:'未激活',warning:'警告'}
  const tone = ['online','running','active','available','OK','enabled','mounted'].includes(value||'')?'ok':['offline','ERROR','failed'].includes(value||'')?'bad':['warning','pending','paused','suspended'].includes(value||'')?'warn':''
  return <span className={'status '+tone}><i/>{t(value?map[value]??value:'未知')}</span>
}
export function Facts({data}:{data:Record<string,any>}) {
  return <dl className="facts panel pad">{Object.entries(data).map(([k,v])=><div key={k}><dt>{t(k)}</dt><dd>{v==null||v===''?'—':typeof v==='boolean'?(v?'是':'否'):typeof v==='object'&&!v.$$typeof?JSON.stringify(v):v}</dd></div>)}</dl>
}

type Sample = {time:number,[key:string]:number}
export function MetricState({query,empty}:{query:ReturnType<typeof useQuery<Sample[]>>,empty?:boolean}){
  const {data,error,loading,reload,updated}=query
  if(error&&data?.length)return <div className="between" role="status">
    <small>{t('更新失败')} · {t('上次更新')} {clock(updated)}</small>
    <Button variant="plain" icon={RefreshCw} className={loading?'spin':''} aria-label={t('重试')} disabled={loading} onClick={reload}/>
  </div>
  return <State error={error} retry={reload} loading={loading&&!data} empty={empty}/>
}

// Anchor the same fraction of the label and chart, so even a long reading stays between both edges.
function tooltipAt(x:number){
  const fraction=Math.max(0,Math.min(100,x/3.2))
  return {left:fraction+'%',transform:'translateX(-'+fraction+'%)'}
}
export function Trend({data,metric='cpu',compare,format=percent}:{data:Sample[],metric?:string,compare?:string,format?:(v:number)=>string}) {
  const id=useId(), [index,select]=useState<number>()
  const points=data.filter(p=>p[metric]!=null&&Number.isFinite(+p[metric]))
  if (points.length<2) return <div className="state">暂无趋势数据</div>
  const peak=Math.max(metric==='cpu' ? .02 : 1,...points.map(p=>Math.max(+p[metric],compare?Number(p[compare])||0:0)))*1.12
  const x=(i:number)=>i*320/(points.length-1)
  const y=(i:number)=>76-72*points[i][metric]/peak
  let d='M0 '+y(0)
  for(let i=1;i<points.length;i++){
    const mid=(x(i-1)+x(i))/2
    d+=' C'+mid+' '+y(i-1)+' '+mid+' '+y(i)+' '+x(i)+' '+y(i)
  }
  const at=index!=null && points[index] ? index : points.length-1
  const long=points.at(-1)!.time-points[0].time>86400
  const time=(t:number)=>long?new Date(t*1000).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'}):clock(t*1000)
  return <div className="trend" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);pick(e)}} onPointerMove={e=>{if(e.buttons)pick(e)}} onPointerUp={()=>select(undefined)} onPointerCancel={()=>select(undefined)}>
    <svg viewBox="0 0 320 82" preserveAspectRatio="none" role="img" aria-label={'峰值 '+format(peak/1.12)+'，最近 '+format(points.at(-1)![metric])}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".35"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></linearGradient></defs>
      {[12,43,74].map(h=><path key={h} d={'M0 '+h+'H320'} stroke="var(--grid)" strokeDasharray="3 4"/>)}
      {compare&&<polyline points={points.map((p,i)=>x(i)+','+(76-72*(p[compare]??0)/peak)).join(' ')} stroke="var(--muted)" strokeDasharray="5 3" strokeWidth="1.5" fill="none"/>}
      <path d={d+' V82 H0Z'} fill={'url(#'+id+')'}/><path d={d} fill="none" stroke="currentColor" strokeWidth="2.2" vectorEffect="non-scaling-stroke"/>
      {index!=null&&<path d={'M'+x(at)+' 0V82'} stroke="currentColor"/>}
      <circle cx={x(at)} cy={y(at)} r="3.2" fill="currentColor"/>
    </svg>
    {index!=null&&<output style={tooltipAt(x(at))}>{time(points[at].time)} · {format(points[at][metric])}{compare?' / '+format(points[at][compare]):''}</output>}
    <div>{[0,.5,1].map(t=><span key={t}>{time(points[Math.round((points.length-1)*t)].time)}</span>)}</div>
  </div>
  function pick(e:React.PointerEvent<HTMLDivElement>){
    const rect=e.currentTarget.getBoundingClientRect()
    select(Math.max(0,Math.min(points.length-1,Math.round((e.clientX-rect.left)/rect.width*(points.length-1)))))
  }
}
const chartLabels:Record<string,string>={cpu:'CPU',iowait:'I/O 等待',loadavg:'平均负载',mem:'已用',maxmem:'总量',memhost:'宿主占用',memtotal:'总量',memused:'已用',memavailable:'可用',arcsize:'ZFS ARC',withoutarc:'不含 ARC',netin:'接收',netout:'发送',diskread:'读取',diskwrite:'写入',rootused:'根分区',used:'已用空间',total:'总容量'}
const colors=['var(--brand)','#3684d8','#20a583','#9565cc','#b58d1d']
export function Metrics({resource:r}:{resource:Resource}) {
  const [timeframe,period]=usePreference('rrd.time','hour'), [cf,aggregate]=usePreference('rrd.cf','AVERAGE')
  const series=useQuery<Sample[]>(resourcePath(r)+'/rrddata',{timeframe,cf},60000)
  const isNode=r.type==='node',isStore=r.type==='storage'
  const groups:Record<string,string[]>=isStore?{空间:['used','total']}:{
    CPU:isNode?['cpu','iowait']:['cpu'],内存:isNode?['memused','memtotal','memavailable','arcsize','withoutarc']:['mem','maxmem','memhost'],
    网络:['netin','netout'],...isNode?{负载:['loadavg'],根分区:['rootused']}:{磁盘:['diskread','diskwrite']},
    ...Object.fromEntries(['CPU','I/O','内存'].map((k,i)=>[k+' 压力',['some','full'].map(s=>'pressure'+['cpu','io','memory'][i]+s)]))
  }
  const [group,choose]=useState(Object.keys(groups)[0])
  const [zoom,range]=useState<[number,number]>([0,100]),[index,hover]=useState<number>(),[controls,toggle]=useState(false)
  const all=(series.data||[]).map(p=>p.memused!=null&&p.arcsize!=null?{...p,withoutarc:p.memused-p.arcsize}:p)
  const points=all.slice(Math.floor(zoom[0]*all.length/100),Math.ceil(zoom[1]*all.length/100))
  const fields=groups[group].filter(k=>points.some(p=>p[k]!=null&&Number.isFinite(+p[k])))
  const peak=fields.reduce((max,k)=>points.reduce((n,p)=>Math.max(n,Number(p[k])||0),max),.001)*1.08
  const current=points[index??points.length-1]??points.at(-1)
  const stamp=(t:number)=>new Date(t*1000).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
  const read=(v:number)=>v==null?'—':group==='CPU'||group.endsWith('压力')?percent(v):group==='负载'?Number(v).toFixed(2):bytes(v)+(['网络','磁盘'].includes(group)?'/s':'')
  const x=(i:number)=>i*320/Math.max(1,points.length-1)
  function pick(e:React.PointerEvent<SVGSVGElement>){
    const rect=e.currentTarget.getBoundingClientRect()
    hover(Math.max(0,Math.min(points.length-1,Math.round((e.clientX-rect.left)/rect.width*(points.length-1)))))
  }
  function trace(key:string){
    return points.map((p,i)=>p[key]==null?'':(points[i-1]?.[key]==null?'M':'L')+x(i)+' '+(92-88*p[key]/peak)).join(' ')
  }
  return <div className="panel pad stack metrics-panel">
    <div className="between">
      <select aria-label="性能指标" value={group} onChange={e=>choose(e.target.value)}>{Object.keys(groups).map(k=><option key={k}>{k}</option>)}</select>
      <select aria-label="统计时段" value={timeframe} onChange={e=>{period(e.target.value);range([0,100])}}>
        {Object.entries({hour:'1 小时',day:'24 小时',week:'7 天',month:'1 个月',year:'1 年'}).map(([v,l])=><option key={v} value={v}>{l}</option>)}
      </select>
      <Button onClick={()=>toggle(!controls)} aria-expanded={controls}>{cf==='MAX'?'峰值':'平均'} <ChevronDown size={15}/></Button>
    </div>
    {controls&&<>
      <Tabs items={[{value:'AVERAGE',label:'平均值'},{value:'MAX',label:'最大值'}]} value={cf} onChange={aggregate}/>
      <div className="between"><small>显示区间 · {zoom.join('–')}%</small><Button variant="plain" onClick={()=>range([0,100])}>重置缩放</Button></div>
      <div className="between"><input aria-label="起点" type="range" min="0" max="95" value={zoom[0]} onChange={e=>range([Math.min(+e.target.value,zoom[1]-5),zoom[1]])}/>
        <input aria-label="终点" type="range" min="5" max="100" value={zoom[1]} onChange={e=>range([zoom[0],Math.max(+e.target.value,zoom[0]+5)])}/></div>
    </>}
    <MetricState query={series} empty={!fields.length}/>
    {!!fields.length&&current&&<>
      <div className="graph-readings">{fields.map((k,i)=><div key={k}><small><i style={{background:colors[i]}}/>{chartLabels[k]??(k.endsWith('some')?'部分停顿':'全部停顿')}</small><strong>{read(current[k])}</strong></div>)}</div>
      <div className="trend">
        <svg viewBox="0 0 320 96" preserveAspectRatio="none" aria-label={group+' · '+stamp(current.time)} role="img"
          onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);pick(e)}} onPointerMove={e=>{if(e.buttons)pick(e)}} onPointerUp={()=>hover(undefined)} onPointerCancel={()=>hover(undefined)}>
          {[4,48,92].map(h=><path key={h} d={'M0 '+h+'H320'} stroke="var(--grid)" strokeDasharray="3 4"/>)}
          {fields.map((k,i)=><path key={k} d={trace(k)} fill="none" stroke={colors[i]} strokeDasharray={isStore&&i===1?'5 3':undefined} strokeWidth={i===0?2:1.55} vectorEffect="non-scaling-stroke"/>)}
          {index!=null&&<path d={'M'+x(index)+' 0V96'} stroke="var(--text)"/>}
        </svg>
        {index!=null&&<output style={tooltipAt(x(index))}>{stamp(current.time)}</output>}
        <div><span>{stamp(points[0].time)}</span><span>{stamp(points.at(-1)!.time)}</span></div>
      </div>
    </>}
  </div>
}
