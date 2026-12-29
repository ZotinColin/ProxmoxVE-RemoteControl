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
  备份与恢复:'Backup and restore',连接设置:'Connection',创建容器:'Create CT',创建虚拟机:'Create VM',恢复备份:'Restore',
}
export const t=(label:string)=>localStorage.getItem('login-language')==='"en"'?english[label]||label:label
