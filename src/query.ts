// Share only pending UI reads. A new login or a completed write gets a new
// group so its refresh never joins a request issued before that change.
export function queryGroup(){
  const pending=new Map<string,Promise<unknown>>()
  return function read<T>(key:string,request:()=>Promise<T>):Promise<T>{
    const active=pending.get(key)
    if(active)return active as Promise<T>
    const result=request().finally(()=>pending.delete(key))
    pending.set(key,result)
    return result
  }
}

export type QueryState<T>={key:string,data?:T,loading:boolean,error:string,updated:number}

export function failedQuery<T>(state:QueryState<T>,path:string,err:{message:string,status?:number,retryable?:boolean}):QueryState<T>{
  const denied=err.status===401||err.status===403||err.status===404
  const clear=denied||path.endsWith('/rrddata')&&!err.retryable
  return {...(clear?{key:state.key,updated:0}:state),loading:false,error:err.message}
}
