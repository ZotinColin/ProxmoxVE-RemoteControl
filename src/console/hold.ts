import {native} from '../core'
import {holdDelay} from './geometry'

// Give the finger a cue at the threshold. Nothing goes to the remote until lift.
export function holdFeedback(target:HTMLElement,label:string){
  let timer=0
  function cancel(){
    if(!timer)return
    clearTimeout(timer);timer=0
    target.removeAttribute('data-hold')
  }
  function begin(){
    cancel()
    timer=window.setTimeout(()=>{
      if(document.hidden||!target.clientWidth)return
      target.setAttribute('data-hold',label)
      if(window.Native)void native('consoleHold').catch(()=>{})
    },holdDelay)
  }
  return {begin,cancel}
}
