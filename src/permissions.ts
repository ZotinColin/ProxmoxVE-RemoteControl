export type Permissions=Record<string,Record<string,0|1|boolean>>
// A zero is an explicit grant without inheritance. The server still authorizes each request.
export function granted(grants:Permissions|undefined,path:string,privilege:string){
  if(!grants)return true
  if(grants[path]?.[privilege]!=null)return true
  let parent=path
  while(parent!=='/'){
    parent=parent.slice(0,parent.lastIndexOf('/'))||'/'
    if(grants[parent]?.[privilege])return true
  }
  return false
}

export function access(grants?:Permissions){
  const can=(path:string,permission:string)=>granted(grants,path,permission)
  const any=(scope:string,permission:string)=>can(scope,permission)||Object.keys(grants??{}).some(p=>p.startsWith(scope+'/')&&can(p,permission))
  return {can,any,ready:!!grants}
}
