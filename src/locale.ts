// Only translate UI labels. Names, notes and data returned by the cluster stay untouched.
const english:Record<string,string>={
  概览:'Overview',资源:'Resources',任务:'Tasks',管理:'Manage',概况:'Overview',全部:'All',节点:'Nodes',虚拟机:'VMs',容器:'Containers',
  存储:'Storage',资源池:'Pools',网络:'Network',配置:'Config',快照:'Snapshots',备份:'Backup',控制台:'Console',已置顶:'Pinned',
  连接与外观:'Connection',主题:'Theme',浅色:'Light',深色:'Dark',跟随系统:'System',降低透明度:'Reduce transparency',
  布局与偏好:'Layout',修改密码:'Password',双因素认证:'Two-factor authentication',当前版本手册:'Manual',重置布局:'Reset layout',
  已恢复默认布局:'Layout reset',存储容量:'Storage capacity',全部节点:'All nodes',资源自动刷新:'Refresh interval',全部选项:'All options',
  创建:'Create',关闭:'Close',启动:'Start',关机:'Shutdown',重启:'Reboot',停止:'Stop',取消:'Cancel',确认执行:'Confirm',
  完成:'Done',保存:'Save',添加:'Add',删除:'Delete',编辑:'Edit',应用:'Apply',查看详情:'Details',备注:'Notes',刷新:'Refresh',
  集群日志:'Cluster log',任务记录:'Tasks',任务与日志:'Activity',用户与权限:'Access',存储配置:'Storage',数据中心:'Datacenter',
  高可用:'HA',备份计划:'Backups',复制计划:'Replication',防火墙:'Firewall',资源映射:'Mappings',认证与证书:'Authentication',
  软件定义网络:'Software-defined network',本地存储池:'Local pools',通知与匹配规则:'Notifications',指标服务器:'Metrics',
  运行中:'Running',在线:'Online',离线:'Offline',可用:'Available',已停止:'Stopped',已暂停:'Paused',已挂起:'Suspended',
  未知:'Unknown',已禁用:'Disabled',已启用:'Enabled',成功:'OK',失败:'Failed',警告:'Warning',等待中:'Pending',
  最近任务:'Recent tasks',实例:'Guests',全部资源:'All resources',演示集群:'Demo',退出演示:'Exit demo',断开并切换服务器:'Disconnect',
  详情:'Details',设置:'Settings',硬件:'Hardware',服务:'Services',日志:'Logs',系统:'System',更新:'Updates',使用率:'Usage',
  内存:'Memory',容量:'Capacity',终端:'Shell',密码:'Password',用户名:'Username',端口:'Port',地址:'Address',名称:'Name',
  开始时间:'Started',结束时间:'Finished',时间:'Time',状态:'Status',监控:'Metrics',内容:'Content',权限:'Permissions',
  搜索:'Search',全部类型:'All types',切换节点:'Switch node',历史任务:'History',正常关机:'Shutdown',恢复:'Restore',
  搜索管理功能:'Search settings',节点与系统:'Nodes and system',高级管理:'Advanced',集群:'Cluster',连接中:'Connecting',
  读取控制台配置:'Reading console settings',启动图形控制台:'Starting noVNC',申请控制台票据:'Requesting console ticket',
  连接图形通道:'Connecting to the display',协商桌面连接:'Negotiating the desktop session',重新定位实例:'Locating guest',
  已连接:'Connected',更新失败:'Update failed',上次更新:'Last update',手动:'Manual',加载中:'Loading',重试:'Retry',暂无记录:'No records',按节点:'By node',
  按类型:'By type',按资源池:'By pool',按标签:'By tag',列表:'List',横向比较:'Compare',筛选:'Filters',清除筛选:'Clear filters',
  '名称、ID、节点或标签':'Name, ID, node or tag',加载更多:'Load more',未找到匹配的资源:'No resources found',全部选项列表:'Options',
  任务节点:'Task node',集群最近任务:'Cluster tasks',搜索任务:'Search tasks',筛选任务:'Filter tasks',筛选节点任务:'Filter node tasks',
  '操作、ID、用户或结果':'Task, ID, user or result',
  查看结果:'Show results',开始日期:'Start date',结束日期:'End date',任务结果:'Result',操作用户:'User',操作:'Action',错误:'Error',
  进行中:'In progress',异常:'Issues',任务详情:'Task details',任务日志:'Task log',完整日志:'Download log',停止任务:'Stop task',
  启动虚拟机:'Start VM',启动容器:'Start CT',关闭虚拟机:'Shut down VM',关闭容器:'Shut down CT',创建虚拟机快照:'VM snapshot',
  创建容器快照:'CT snapshot',迁移虚拟机:'Migrate VM',迁移容器:'Migrate CT',虚拟机与容器:'VMs and containers',
  当前密码:'Current password',新密码:'New password',重复新密码:'Confirm password',安全:'Security',备注设置:'Notes',
  概览列数:'Dashboard columns',计入概览的存储:'Included storage',实例备注:'Guest notes',自动:'Automatic',空时收起:'Collapse when empty',
  始终展开:'Expand',默认收起:'Collapse',双击备注开始编辑:'Double-tap notes to edit',收起:'Collapse',展开:'Expand',
  'CPU 使用率':'CPU usage',根分区:'Root volume',过去一小时:'Last hour',运行:'Up',节点离线:'Node offline',模板:'Template',创建时间:'Created',版本:'Version',更新索引:'Refresh index',
  打印:'Print',复制:'Copy',网络唤醒:'Wake on LAN',系统升级:'Upgrade',软件源:'Repositories',存储区域网络:'Storage area network',
  搜索管理:'Search settings',创建共享卷:'Shared LVM',节点信息:'Node details',服务管理:'Services',存储内容:'Contents',
  备份与恢复:'Backup and restore',连接设置:'Connection',创建容器:'Create CT',创建虚拟机:'Create VM',恢复备份:'Restore',
}
export const isEnglish=()=>localStorage.getItem('login-language')==='"en"'
export const t=(label:string)=>{
  if(typeof label!=='string'||!isEnglish())return label
  const suffix=label.endsWith(' *')?' *':''
  const key=suffix?label.slice(0,-2):label
  return Object.hasOwn(english,key)?english[key]+suffix:label
}
