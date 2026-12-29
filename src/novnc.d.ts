declare module '@novnc/novnc' {
  export default class RFB extends EventTarget {
    constructor(target:HTMLElement,channel:object,options:{credentials:{password:string,username?:string}})
    scaleViewport:boolean
    resizeSession:boolean
    dragViewport:boolean
    clipViewport:boolean
    background:string
    viewOnly:boolean
    clipboardPasteFrom(text:string):void
    sendCtrlAltDel():void
    sendKey(sym:number,code?:string,down?:boolean):void
    disconnect():void
    focus():void
  }
}
