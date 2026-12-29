import {type ButtonHTMLAttributes, type ReactNode, useEffect, useId, useRef, useState} from 'react'
import {glint,useLens} from './glass'
import {Check, ChevronDown, ChevronRight, LoaderCircle, RefreshCw, X, type LucideIcon} from 'lucide-react'
import {bytes, clock, percent, resourcePath, useQuery, type Resource} from './core'
export function Button({icon:Icon,variant='soft',children,className='',type='button',...rest}:ButtonHTMLAttributes<HTMLButtonElement>&{
  icon?:LucideIcon,variant?:'primary'|'danger'|'soft'|'plain'
}) {
  return <button type={type} className={['button',variant,!children?'icon':'',className].join(' ')} {...rest}>{Icon && <Icon size={children?18:21}/>} {children}</button>
}
export function Section({title,action,children}:{title?:string,action?:ReactNode,children?:ReactNode}) {
  return <section>{(title||action)&&<div className="section-head"><h2>{title}</h2>{action}</div>}{children}</section>
}
export const Group = ({children}:{children?:ReactNode})=><div className="group panel">{children}</div>
export function Row({icon:Icon,title,sub,end,onClick,danger}:{icon?:LucideIcon,title:ReactNode,sub?:ReactNode,end?:ReactNode,onClick?:()=>void,danger?:boolean}) {
  const Tag = onClick?'button':'div'
  return <Tag className={'row'+(danger?' danger-text':'')} onClick={onClick} type={onClick?'button':undefined}>
    {Icon && <Icon size={21}/>}<span className="row-copy"><span>{title}</span>{sub!=null&&<small>{sub}</small>}</span>
    {end!=null && <span className="row-end">{end}</span>}{onClick && <ChevronRight size={16} className="chev"/>}
  </Tag>
}
export function Tabs({items,value,onChange}:{items:{value:string,label:string}[],value:string,onChange:(s:string)=>void}) {
  const [all,expand]=useState(false)
  const ref=useLens(value+items.length)
  const [room,resize]=useState(360)
  useEffect(()=>{
    const node=ref.current!
    const observer=new ResizeObserver(entries=>{
      const width=entries[0].contentRect.width
      if(width)resize(width/parseFloat(getComputedStyle(node).fontSize)*16)
    })
    observer.observe(node)
    return ()=>observer.disconnect()
  },[])
  const needed=items.reduce((w,i)=>w+Math.max(54,i.label.length*14+22),0)
  const compact=items.length>2 && needed>room
  const visible=compact?items.slice(0,room>=305&&items.length>3?3:2):items
  const current=items.find(i=>i.value===value)
  if(compact&&current&&!visible.includes(current))visible[visible.length-1]=current
  return <>
    <div className="tabs" ref={ref} onPointerDown={glint}>
      {visible.map(i=><button key={i.value} type="button" aria-pressed={value===i.value} onClick={()=>onChange(i.value)}>{i.label}</button>)}
      {compact&&<button type="button" className="expand" aria-label="全部选项" onClick={()=>expand(true)}><ChevronDown size={18}/></button>}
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
    <div className="sheet"><header><h2 id={id}>{title}</h2><Button variant="plain" icon={X} aria-label="关闭" onClick={onClose}/></header>
      <div className="sheet-body">{children}</div>{footer&&<footer>{footer}</footer>}</div></dialog>
}
export function Field({label,hint,children}:{label:string,hint?:string,children:ReactNode}) {
  return <label className="field"><span>{label}</span>{children}{hint&&<small>{hint}</small>}</label>
}
export function State({loading,error,empty,retry}:{loading?:boolean,error?:string,empty?:boolean,retry?:()=>void}) {
  if(!loading&&!error&&!empty)return null
  return <div className="state" role={error?'alert':'status'}>{loading?<><LoaderCircle className="spin" size={18}/>加载中</>:error?<><span className="danger-text">{error}</span>{retry&&<Button icon={RefreshCw} onClick={retry}>重试</Button>}</>:'暂无记录'}</div>
}
export function Status({value}:{value?:string}) {
  const map:Record<string,string>={online:'在线',running:'运行中',offline:'离线',active:'可用',available:'可用',stopped:'已停止',paused:'已暂停',suspended:'已挂起',unknown:'未知',disabled:'已禁用',enabled:'已启用',OK:'成功',ERROR:'失败',pending:'等待中',mounted:'已挂载',inactive:'未激活',warning:'警告'}
  const tone = ['online','running','active','available','OK','enabled','mounted'].includes(value||'')?'ok':['offline','ERROR','failed'].includes(value||'')?'bad':['warning','pending','paused','suspended'].includes(value||'')?'warn':''
  return <span className={'status '+tone}><i/>{value?map[value]??value:'未知'}</span>
}
export function Facts({data}:{data:Record<string,any>}) {
  return <dl className="facts panel pad">{Object.entries(data).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v==null||v===''?'—':typeof v==='boolean'?(v?'是':'否'):typeof v==='object'&&!v.$$typeof?JSON.stringify(v):v}</dd></div>)}</dl>
}

type Sample = {time:number,[key:string]:number}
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
    {index!=null&&<output style={{left:Math.max(19,Math.min(81,x(at)/3.2))+'%'}}>{time(points[at].time)} · {format(points[at][metric])}{compare?' / '+format(points[at][compare]):''}</output>}
    <div>{[0,.5,1].map(t=><span key={t}>{time(points[Math.round((points.length-1)*t)].time)}</span>)}</div>
  </div>
  function pick(e:React.PointerEvent<HTMLDivElement>){
    const rect=e.currentTarget.getBoundingClientRect()
    select(Math.max(0,Math.min(points.length-1,Math.round((e.clientX-rect.left)/rect.width*(points.length-1)))))
  }
}
export function Metrics({resource:r}:{resource:Resource}) {
  const [timeframe,period]=useState('hour'), [metric,show]=useState(r.type==='storage'?'used':'cpu')
  const series=useQuery<Sample[]>(resourcePath(r)+'/rrddata',{timeframe},60000)
  const options=r.type==='storage'?{used:'已用空间',total:'总容量'}:r.type==='node'?{cpu:'CPU',memused:'内存',netin:'接收',netout:'发送',rootused:'根分区'}:{cpu:'CPU',mem:'内存',netin:'接收',netout:'发送',diskread:'读取',diskwrite:'写入'}
  const format=(v:number)=>metric==='cpu'?percent(v):bytes(v)+(/^(net|disk)/.test(metric)?'/s':'')
  const last=series.data?.filter(i=>i[metric]!=null).at(-1)?.[metric]
  return <div className="panel pad stack">
    <div className="metric-head"><div><small>最近采样</small><strong>{last==null?'—':format(last)}</strong></div>
    <div className="chart-select"><select aria-label="统计时段" value={timeframe} onChange={e=>period(e.target.value)}>
      {Object.entries({hour:'1 小时',day:'24 小时',week:'7 天',month:'1 个月',year:'1 年'}).map(([v,l])=><option key={v} value={v}>{l}</option>)}
    </select>
      {r.type!=='storage'&&<select aria-label="性能指标" value={metric} onChange={e=>show(e.target.value)}>
        {Object.entries(options).map(([v,l])=><option key={v} value={v}>{l}</option>)}
      </select>}
    </div></div>
    {r.type==='storage'&&<small className="muted">实线 · 已用空间　 虚线 · 总容量 {bytes(series.data?.at(-1)?.total)}</small>}
    {series.data?<Trend data={series.data} compare={r.type==='storage'?'total':undefined} metric={metric} format={format}/>:<State {...series} retry={series.reload}/>}
  </div>
}
