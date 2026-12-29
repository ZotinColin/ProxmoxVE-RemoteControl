import {useEffect,useState} from 'react'
import {BookOpen,KeyRound,ShieldCheck,Settings2} from 'lucide-react'
import {bytes,native,useApp,usePreference,useQuery,type Resource} from './core'
import {Button,Field,Group,Row,Section,Sheet,State} from './ui'
import {Editor} from './infra/shared'
import {TwoFactor} from './infra/TwoFactor'
import {t} from './locale'

export function storageSummary(resources:Resource[],chosen:string[]){
  const seen=new Set<string>()
  let size=0,used=0
  for(const r of resources){
    if(r.type!=='storage'||!r.storage||!r.maxdisk||chosen.length&&!chosen.includes(r.storage))continue
    const key=Number(r.shared)?r.storage:r.id
    if(seen.has(key))continue
    seen.add(key);size+=r.maxdisk;used+=Number(r.disk||0)
  }
  return {size,used}
}
export function DashboardStorage(){
  const {profile,resources}=useApp()
  const [scope]=usePreference<string[]>('storage.scope.'+profile.id,[])
  const {size,used}=storageSummary(resources,scope)
  return size?<div className="panel pad stack">
    <div className="between"><strong>{t('存储容量')}</strong><small>{scope.length?scope.join(' · '):t('全部节点')}</small></div>
    <div className="meter"><span style={{width:Math.min(100,used/size*100)+'%'}}/></div>
    <small>{bytes(used)} / {bytes(size)}</small>
  </div>:null
}
export function Preferences({close,refresh,language,setLanguage}:{close:()=>void,refresh:()=>void,language:string,setLanguage:(s:string)=>void}){
  const {profile,resources,demo,toast}=useApp()
  const [panel,show]=useState('')
  const [cols,layout]=usePreference('overview.cols','auto')
  const [note,fold]=usePreference('note.mode','auto')
  const [dbl,enable]=usePreference('note.dbl',true)
  const [scope,choose]=usePreference<string[]>('storage.scope.'+profile.id,[])
  const stores=[...new Set(resources.filter(r=>r.type==='storage').map(r=>r.storage!))]
  const [width,resize]=usePreference('nav.width',84)
  const [log,setLog]=usePreference('log.height',0)
  const [column,setColumn]=usePreference('inventory.width',150)
  const realms=useQuery<any[]>('/access/domains')
  const me=profile.user
  const realm=realms.data?.find(i=>i.realm===me.split('@').at(-1))?.type
  function reset(){
    Object.keys(localStorage).filter(k=>/^(inventory\.|console\.(?!clips\.)|terminal\.|rrd\.|tasks\.view)/.test(k)).forEach(k=>localStorage.removeItem(k))
    layout('auto');resize(84);setLog(0);setColumn(150);fold('auto');enable(true);choose([])
    refresh();close();toast(t('已恢复默认布局'))
  }
  const change=(key:string,value:number,fn:(n:number)=>void)=>{
    fn(value);document.documentElement.style.setProperty(key,value+'px')
  }
  useEffect(()=>{document.documentElement.dataset.columns=cols},[cols])
  return <>
    <Field label="语言 / Language"><select value={language} onChange={e=>setLanguage(e.target.value)}><option value="zh">简体中文</option><option value="en">English · Preview</option></select></Field>
    <Group>
      <Row icon={Settings2} title={t('布局与偏好')} onClick={()=>show('layout')}/>
      {!profile.token&&(realm==='pve'||realm==='pam'||me==='root@pam')&&<Row icon={KeyRound} title={t('修改密码')} onClick={()=>show('password')}/>}
      {!profile.token&&<Row icon={ShieldCheck} title={t('双因素认证')} onClick={()=>show('tfa')}/>}
      {!demo&&<Row icon={BookOpen} title={t('当前版本手册')} onClick={()=>void native('docs').catch(e=>toast(e.message))}/>}
    </Group>
    {panel==='password'&&<Editor title={t('修改密码')} onClose={()=>show('')} after={close}
      fields={[{key:'confirmation-password',label:'当前密码',kind:'password',required:me!=='root@pam'},{key:'password',label:'新密码',kind:'password',required:true},{key:'repeat',label:'重复新密码',kind:'password',required:true}]}
      validate={v=>v.password.length<8?'密码至少 8 位':v.password!==v.repeat?'两次输入不一致':undefined}
      transform={v=>{delete v.repeat;return v}} request={{title:'修改 '+me+' 的密码',path:'/access/password',params:{userid:me},method:'PUT',danger:true,detail:'下次登录请使用新密码。'}}/>}
    {panel==='tfa'&&<Sheet title={t('双因素认证')} onClose={()=>show('')}><TwoFactor initial={me}/></Sheet>}
    {panel==='layout'&&<Sheet title={t('布局与偏好')} onClose={()=>{refresh();show('')}} footer={<><Button onClick={reset}>{t('重置布局')}</Button><Button variant="primary" onClick={()=>{refresh();show('')}}>{t('完成')}</Button></>}>
      <div className="stack">
        <Field label="概览列数" hint="窄屏自动收为单列"><select value={cols} onChange={e=>layout(e.target.value)}>{['auto','1','2','3'].map(v=><option key={v} value={v}>{v==='auto'?t('自动'):v}</option>)}</select></Field>
        <Section title="计入概览的存储" action={<Button variant="plain" onClick={()=>choose([])}>全部</Button>}>
          <div className="actions infra-actions">{stores.map(k=><Button key={k} variant={!scope.length||scope.includes(k)?'primary':'soft'} onClick={()=>choose((scope.length?scope:stores).includes(k)?(scope.length?scope:stores).filter(t=>t!==k):[...scope,k])}>{k}</Button>)}</div>
        </Section>
        <Field label="实例备注"><select value={note} onChange={e=>fold(e.target.value)}><option value="auto">{t('空时收起')}</option><option value="open">{t('始终展开')}</option><option value="closed">{t('默认收起')}</option></select></Field>
        <label className="actions"><input type="checkbox" checked={dbl} onChange={e=>enable(e.target.checked)}/>{t('双击备注开始编辑')}</label>
        <Field label={'资源表首列 · '+column+' px'}><input type="range" value={column} min={120} max={300} step={10} onChange={e=>change('--object-width',+e.target.value,setColumn)}/></Field>
        <Field label={'平板侧栏 · '+width+' px'}><input type="range" min={76} max={140} value={width} onChange={e=>change('--rail',+e.target.value,resize)}/></Field>
        <Field label={'底部任务与日志 · '+(log?log+' px':'收起')}><input type="range" min={0} step={100} max={500} value={log} onChange={e=>{setLog(+e.target.value);refresh()}}/></Field>
      </div>
    </Sheet>}
  </>
}
export function ServerVersion({reload}:{reload:()=>void}){
  const {demo,resources}=useApp()
  const node=resources.find(r=>r.type==='node'&&r.status==='online')
  const q=useQuery(!demo&&node?'/nodes/'+encodeURIComponent(node.node)+'/version':'',undefined,60000)
  const ui=q.data?.['ui-version']
  const [known,remember]=useState<string>()
  useEffect(()=>{if(ui&&!known)remember(ui)},[ui,known])
  if(!known||!ui||known===ui)return null
  return <Sheet title="节点管理界面已更新" onClose={()=>remember(ui)} footer={<><Button onClick={()=>remember(ui)}>稍后</Button><Button variant="primary" onClick={()=>{remember(ui);reload()}}>重新加载</Button></>}>
    <p>{node?.node} · {known} → {ui}</p><small>将重新载入管理页面，未提交的表单内容会丢失。</small>
  </Sheet>
}
