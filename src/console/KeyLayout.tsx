import {useState} from 'react'
import {Check,Keyboard} from 'lucide-react'
import {usePreference} from '../core'
import {Button,Sheet,Tabs} from '../ui'
import {namesForKey} from './keys'
import {shortcuts} from './terminal'
import {keyCaption,keyGroups,keyPresets,keyStrip,setSlot,type Workspace} from './layout'

export function useKeyLayout(mode:Workspace){
  const [keys,save]=usePreference('console.keys.'+mode,keyPresets(mode).默认)
  return {mode,keys,strip:keyStrip(mode,keys),save,reset:()=>save(keyPresets(mode).默认)}
}
export function LayoutButton({open}:{open:()=>void}){
  return <Button icon={Keyboard} onClick={open}>自定快捷键栏</Button>
}

type Props={layout:ReturnType<typeof useKeyLayout>,back:()=>void,done:()=>void}
export function KeyLayout({layout,back,done}:Props){
  const [slots,arrange]=useState(layout.keys),[slot,pick]=useState(0),[group,choose]=useState('常用')
  const groups=keyGroups(layout.mode)
  const presets=keyPresets(layout.mode)
  return <Sheet title="自定快捷键栏" onClose={back} footer={<>
    <Button onClick={back}>取消</Button>
    <Button variant="primary" icon={Check} onClick={()=>{layout.save(slots);done()}}>保存布局</Button>
  </>}>
    <div className="stack key-layout">
      <div className="between"><strong>{layout.mode==='shell'?'终端':'桌面键盘'} · 前八键</strong>
        <small>先选位置，再选按键</small></div>
      <div className="key-grid" role="group" aria-label="快捷键位置">
        {slots.map((k,i)=><button type="button" key={i} className="remote-key" aria-pressed={i===slot}
          aria-label={'位置 '+(i+1)+' · '+(namesForKey[k]||k)} onClick={()=>pick(i)}>{keyCaption(k)}</button>)}
      </div>
      <div className="actions">{Object.entries(presets).map(([title,row])=>
        <Button key={title} variant="soft" onClick={()=>{arrange(row);pick(0)}}>{title}布局</Button>)}</div>
      <Tabs value={group} onChange={choose} items={Object.keys(groups).map(label=>({value:label,label}))}/>
      <div className={group==='组合'?'quick-chords':'key-grid'} role="group" aria-label="可选按键">
        {groups[group].map(k=><button key={k} type="button" className="remote-key"
          aria-pressed={slots[slot]===k} aria-label={'选用 '+(namesForKey[k]||k)}
          onClick={()=>{arrange(setSlot(slots,slot,k));pick((slot+1)%slots.length)}}>
          {shortcuts[k]?<><b>{k.replace(' ','+')}</b> {shortcuts[k]}</>:k}
        </button>)}
      </div>
      <small>选到已有按键时，两个位置会互换。</small>
    </div>
  </Sheet>
}
