export type Viewer='html5'|'xtermjs'|'vv'|'monitor'
export function chooseViewer(preferred:string,vm:boolean,serial:boolean,spice:boolean):Viewer {
  if(preferred==='html5')return 'html5'
  if(preferred==='xtermjs'||(!preferred&&!vm))return serial?'xtermjs':spice?'vv':'html5'
  return spice?'vv':serial?'xtermjs':'html5'
}

export function viewerFile(config:Record<string,string|number>){
  if(!config.password||!config.host||config.type!=='spice')throw Error('服务器未返回完整的 SPICE 会话')
  return '[virt-viewer]\n'+Object.entries(config).map(([k,v])=>{
    if(/[=\n\r]/.test(k))throw Error('无效的连接字段')
    return k+'='+String(v).replace(/\r?\n/g,'\\n').replace(/\r/g,'')
  }).join('\n')+'\n'
}
export const modifiers:Record<string,[number,string]>={Ctrl:[0xffe3,'ControlLeft'],Alt:[0xffe9,'AltLeft'],Win:[0xffeb,'MetaLeft'],Shift:[0xffe1,'ShiftLeft']}
export const monospace={fontSize:14,lineHeight:1.2,letterSpacing:0,fontFamily:'monospace'}
export const modes={fit:'适应屏幕',clip:'原始尺寸',remote:'调整远端分辨率'}
