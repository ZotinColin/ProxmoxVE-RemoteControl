# 存储与 SAN 功能对照

基于 [pve-manager 9.3.1 存储类型表](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/Utils.js#L846) 和 [PVE Remote 0.1.14](../../src/infra/Storage.tsx) 的界面及请求。每行可打开 Web 源码和客户端对应或最接近的实现。仅作静态核对，存储类型、后端能力和账号权限会改变可见项。

整机导入映射、磁盘导入、备份属性、单文件和整机恢复已在[实例表](guests.md) G38–G40、G128、G221–G246 核对。物理盘及本地池维护见[节点表](node.md)，Ceph 集群管理见 [Ceph 表](ceph.md)。

## 存储概况及内容

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| S01 | [启用、活动状态、后端类型与内容类型][web1] | 已覆盖 | 配置页列出状态和允许存放的内容，顶部显示后端类型。 [状态][app0] |
| S02 | [查看已用容量和总量][web2] | 已覆盖 | 显示字节量、占比和可用容量。 [状态][app0] |
| S03 | [自动刷新容量状态和同时对比已用与总量曲线][web3] | 已覆盖 | 状态每 30 秒更新，容量图以实线和虚线对比已用与总量，触摸可读同一时刻的两个值。 [监控](../../src/ui.tsx) |
| S04 | [按内容类型列卷][web4] | 已覆盖 | 可选备份、VM 磁盘、CT 卷、ISO、模板、片段和导入，取决于存储启用的内容。 [列表][app1] |
| S05 | [按名称、格式或备份备注搜索][web5] | 已覆盖 | 对已加载的卷记录做不区分大小写的子串搜索。 [搜索][app10] |
| S06 | [按名称、日期、格式、大小查看和排序][web6] | 已覆盖 | 提供名称、日期、格式和大小四种排序，可切换升降序。 [列表](../../src/infra/Storage.tsx) |
| S07 | [删除 ISO、模板或片段][web7] | 已覆盖 | 删除普通内容需确认卷标识，倒计时五秒后才可提交。 [确认](../../src/main.tsx) |
| S08 | [磁盘对应的实例名称、VMID 及跳转][web8] | 已覆盖 | 磁盘列表显示已知客体名，详情展示 ID、名称、节点，点按进入所属实例。 [卷](../../src/infra/Storage.tsx) |
| S09 | [拦截仍有对应实例的镜像删除并引导去硬件页][web9] | 已覆盖 | 本节点或共享存储已有同 ID 实例时拦截删除，引导从实例配置管理。异节点的非共享本地副本可单独处理，提交前重查资源。 [归属判断](../../src/infra/volume.ts) |
| S10 | [销毁孤立磁盘前复核 VMID][web10] | 已覆盖 | 孤立盘销毁需输入 VMID，无法推断时要求完整卷标识。 [卷](../../src/infra/Storage.tsx) |
| S11 | [从当前存储直接查看并维护授权][web11] | 已覆盖 | 存储配置页可直接维护当前授权。 [实现](../../src/infra/Storage.tsx) |
| S12 | [根据备份类型和 VMID 选择清理组][web12] | 已覆盖 | 从备份卷进入，按类型和 VMID 锁定备份组。 [实现](../../src/infra/Prune.tsx) |
| S13 | [预览备份组清理结果和逐份保留原因][web13] | 已覆盖 | 基于服务端标记展示逐份结果及保留周期，提交前复查。 [实现](../../src/infra/Prune.tsx) |
| S14 | [按最近份数和小时、日、周、月、年规则执行清理][web14] | 已覆盖 | 分六种周期填写策略，输入 VMID 确认后执行。 [实现](../../src/infra/Prune.tsx) |

## 上传和从 URL 下载

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| S15 | [从设备选择 ISO 或 CT 模板并上传][web15] | 已覆盖 | 系统文件选择器提供原生流式上传，文件需有已知长度。 [实现](../../src/infra/Media.tsx) |
| S16 | [上传到 import 内容区][web16] | 已覆盖 | 目标存储支持 import 时显示导入选项。 [实现](../../src/infra/Media.tsx) |
| S17 | [上传前修改目标文件名并按类型检查扩展名][web17] | 已覆盖 | 可改名并按目标内容检查扩展名。 [实现](../../src/infra/Media.tsx) |
| S18 | [为需指定格式的导入镜像选择格式][web18] | 已覆盖 | IMG 镜像需指定 RAW、QCOW2 或 VMDK，选择只影响文件名。 [实现](../../src/infra/Media.tsx) |
| S19 | [上传前核对文件大小和 MIME 类型][web19] | 已覆盖 | 提交前展示文件大小和 MIME 类型。 [实现](../../src/infra/Media.tsx) |
| S20 | [上传时指定哈希算法和校验值][web20] | 已覆盖 | 支持 MD5、SHA-1 和 SHA-2 系列校验值。 [实现](../../src/infra/Media.tsx) |
| S21 | [查看上传进度][web21] | 已覆盖 | 按原生写入字节数展示进度，等待服务器返回任务。 [实现](../../src/infra/Media.tsx) |
| S22 | [中止正在进行的文件上传][web22] | 已覆盖 | 中止按钮取消当前上传请求。 [实现](../../src/infra/Media.tsx) |
| S23 | [让节点从 URL 下载 ISO 或 CT 模板][web23] | 已覆盖 | 可设置网址、文件名、目标类型。 [实现](../../src/infra/Media.tsx) |
| S24 | [从 URL 下载导入文件并指定格式][web24] | 已覆盖 | URL 下载支持 import 及 IMG 格式选择。 [实现](../../src/infra/Media.tsx) |
| S25 | [查询 URL 并预填文件名、大小与媒体类型][web25] | 已覆盖 | 向节点请求元数据并按结果填写名称、大小和类型。 [实现](../../src/infra/Media.tsx) |
| S26 | [选择下载校验算法并提交校验值][web26] | 已覆盖 | 选择校验方式并检查摘要长度和字符。 [实现](../../src/infra/Media.tsx) |
| S27 | [设置节点下载时是否验证目标站点证书][web27] | 已覆盖 | 可设置是否验证站点证书，关闭时二次提示。 [实现](../../src/infra/Media.tsx) |
| S28 | [指定 ISO 下载后的解压算法][web28] | 已覆盖 | 识别和选择 gz、lzo、zst、bz2 解压方式。 [实现](../../src/infra/Media.tsx) |

## 模板和导入

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| S29 | [在容器模板目录搜索][web29] | 已覆盖 | 按模板名、标题或发行版筛选。 [实现](../../src/infra/Media.tsx) |
| S30 | [按节点架构筛选并切换显示所有架构][web30] | 已覆盖 | 依据节点架构过滤并允许展示其他架构。 [实现](../../src/infra/Media.tsx) |
| S31 | [查看模板版本、架构和介绍][web31] | 已覆盖 | 列出版本、架构、大小和介绍。 [实现](../../src/infra/Media.tsx) |
| S32 | [下载官方目录中的模板][web32] | 已覆盖 | 提交节点 aplinfo 任务并跟踪结果。 [实现](../../src/infra/Media.tsx) |
| S33 | [校验 OCI 仓库镜像引用][web33] | 已覆盖 | 按仓库、端口、镜像路径及标签校验引用。 [实现](../../src/infra/Media.tsx) |
| S34 | [向仓库查询可用标签并选择版本][web34] | 已覆盖 | 查询标签，提供搜索候选及手动指定。 [实现](../../src/infra/Media.tsx) |
| S35 | [指定文件名并拉取 OCI 容器模板][web35] | 已覆盖 | 可指定模板文件名并拉取镜像。 [实现](../../src/infra/Media.tsx) |
| S36 | [添加 ESXi 导入源并配置凭据、证书校验][web36] | 已覆盖 | ESXi 连接支持主机、端口、账号密码及证书验证选项。 [实现](../../src/infra/StorageEditor.tsx) |
| S37 | [显示导入风险与不兼容设备警告][web37] | 已覆盖 | 汇总运行状态、固件和不兼容设备告警。 [实现](../../src/guest/Import.tsx) |
| S38 | [为导入系统准备 VirtIO-SCSI 并选择控制器][web38] | 已覆盖 | 导入时可准备 VirtIO-SCSI 并选择磁盘控制器。 [实现](../../src/guest/Import.tsx) |
| S39 | [导入时重新生成 MAC 地址][web39] | 已覆盖 | 可重新生成网卡 MAC 地址。 [实现](../../src/guest/Import.tsx) |
| S40 | [在执行前查看最终配置键值][web40] | 已覆盖 | 提交前可按键值复核最终参数。 [实现](../../src/guest/Import.tsx) |

## 集群存储通用配置

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| S41 | [列出集群存储、后端、内容、目标、共享及启用状态][web41] | 已覆盖 | 集群列表显示类型、目标、内容、共享与启用状态。 [实现](../../src/infra/StorageEditor.tsx) |
| S42 | [查看存储带宽限制][web42] | 已覆盖 | 显示存储的 bwlimit 配置。 [实现](../../src/infra/StorageEditor.tsx) |
| S43 | [按类别和关键字查找存储类型并查看不可用原因][web43] | 已覆盖 | 类型选择器支持分类和搜索，显示授权或节点不可用原因。 [实现](../../src/infra/StorageEditor.tsx) |
| S44 | [设置存储 ID][web44] | 已覆盖 | 新建时设置并检查存储 ID。 [实现](../../src/infra/StorageEditor.tsx) |
| S45 | [选择限制节点或恢复所有节点][web45] | 已覆盖 | 可多选节点，也可清空限制。 [实现](../../src/infra/StorageEditor.tsx) |
| S46 | [启用或禁用集群存储][web46] | 已覆盖 | 可修改 disable 开关。 [实现](../../src/infra/StorageEditor.tsx) |
| S47 | [按插件选择允许的内容类型][web47] | 已覆盖 | 按内置后端或插件能力提供内容选项。 [实现](../../src/infra/StorageEditor.tsx) |
| S48 | [调整预分配策略][web48] | 已覆盖 | 支持 off、metadata、falloc、full 四种预分配选项。 [实现](../../src/infra/StorageEditor.tsx) |
| S49 | [允许以卷链实现快照][web49] | 已覆盖 | 适用的目录、共享和 LVM 可设置卷链快照。 [实现](../../src/infra/StorageEditor.tsx) |
| S50 | [设置存储级备份保留策略][web50] | 已覆盖 | 按六个时间周期管理保留策略。 [实现](../../src/infra/StorageEditor.tsx) |
| S51 | [编辑已注册存储的通用配置][web51] | 已覆盖 | 读取单项配置后带 digest 提交已修改的字段。 [实现](../../src/infra/StorageEditor.tsx) |
| S52 | [移除存储配置][web52] | 已覆盖 | 删除时提示依赖影响，核对存储 ID。 [实现](../../src/infra/StorageEditor.tsx) |
| S53 | [发现并添加自定义存储插件][web53] | 已覆盖 | 通过 plugins/storage/plugin 读取自定义后端和显示名。 [实现](../../src/infra/StorageEditor.tsx) |
| S54 | [按插件属性定义渲染编辑器][web54] | 已覆盖 | 按插件 schema 生成布尔、数值、枚举和敏感输入，保留创建后固定项。 [实现](../../src/infra/StorageEditor.tsx) |

## 本地、网络与备份后端

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| S55 | [用本地目录添加存储，设置共享标志][web55] | 已覆盖 | 目录支持路径和共享设置。 [实现](../../src/infra/StorageEditor.tsx) |
| S56 | [用 Btrfs 路径和内容类型添加存储][web56] | 已覆盖 | Btrfs 可设路径和内容。 [实现](../../src/infra/StorageEditor.tsx) |
| S57 | [从现有卷组建 LVM 存储并设置共享][web57] | 已覆盖 | 现有卷组可设为共享存储。 [实现](../../src/infra/StorageEditor.tsx) |
| S58 | [指定扫描节点并发现可用卷组][web58] | 已覆盖 | 选择节点并扫描可用卷组。 [实现](../../src/infra/StorageEditor.tsx) |
| S59 | [选择 iSCSI 或 NVMe 基础存储和基础卷创建卷组][web59] | 已覆盖 | 可选节点可见的 iSCSI 或 NVMe 存储及基础卷。 [实现](../../src/infra/StorageEditor.tsx) |
| S60 | [擦除被删除的 LVM 卷][web60] | 已覆盖 | LVM 支持 saferemove 开关。 [实现](../../src/infra/StorageEditor.tsx) |
| S61 | [移除 LVM 卷时发出 discard][web61] | 已覆盖 | 支持设置 on-volume-remove 的 discard 标志。 [实现](../../src/infra/StorageEditor.tsx) |
| S62 | [选择卷组与精简池创建 LVM-Thin 存储][web62] | 已覆盖 | 可按卷组扫描精简池。 [实现](../../src/infra/StorageEditor.tsx) |
| S63 | [选择 ZFS 存储池或数据集][web63] | 已覆盖 | 在节点上扫描并选择 ZFS 数据集。 [实现](../../src/infra/StorageEditor.tsx) |
| S64 | [设置 ZFS 精简分配][web64] | 已覆盖 | 支持 sparse 精简分配。 [实现](../../src/infra/StorageEditor.tsx) |
| S65 | [设置 ZFS 块大小][web65] | 已覆盖 | 允许设置块大小。 [实现](../../src/infra/StorageEditor.tsx) |
| S66 | [用服务器和导出路径挂载 NFS][web66] | 已覆盖 | 输入服务器和导出路径挂载。 [实现](../../src/infra/StorageEditor.tsx) |
| S67 | [扫描服务器提供的 NFS 导出][web67] | 已覆盖 | 可按服务器发现 NFS 导出路径。 [实现](../../src/infra/StorageEditor.tsx) |
| S68 | [指定 NFS 版本][web68] | 已覆盖 | 支持自动、3、4、4.1 和 4.2。 [实现](../../src/infra/StorageEditor.tsx) |
| S69 | [用服务器、共享名和账户连接 SMB/CIFS][web69] | 已覆盖 | 允许设置服务器、共享和账户。 [实现](../../src/infra/StorageEditor.tsx) |
| S70 | [按服务器和凭据探测 CIFS 共享][web70] | 已覆盖 | 提交域和账户扫描远端共享。 [实现](../../src/infra/StorageEditor.tsx) |
| S71 | [指定 SMB 域][web71] | 已覆盖 | 支持 SMB 域名。 [实现](../../src/infra/StorageEditor.tsx) |
| S72 | [指定共享内的子目录][web72] | 已覆盖 | 可限制共享子目录。 [实现](../../src/infra/StorageEditor.tsx) |
| S73 | [配置 PBS 地址与非默认端口][web73] | 已覆盖 | PBS 支持服务器与自定义端口。 [实现](../../src/infra/StorageEditor.tsx) |
| S74 | [添加 PBS 用户、密码与数据存储][web74] | 已覆盖 | 输入凭据并扫描可访问的数据存储。 [实现](../../src/infra/StorageEditor.tsx) |
| S75 | [选择 PBS 命名空间][web75] | 已覆盖 | 可指定命名空间。 [实现](../../src/infra/StorageEditor.tsx) |
| S76 | [配置 PBS 服务器指纹][web76] | 已覆盖 | 可配置 TLS 证书指纹。 [实现](../../src/infra/StorageEditor.tsx) |
| S77 | [查看客户端加密密钥指纹并控制替换][web77] | 已覆盖 | 显示密钥指纹，修改已启用的密钥前须解锁并核对。 [实现](../../src/infra/StorageEditor.tsx) |
| S78 | [自动生成备份客户端加密密钥][web78] | 已覆盖 | 选择生成新密钥后提交 autogen 并处理服务器返回的密钥。 [实现](../../src/infra/StorageEditor.tsx) |
| S79 | [导入已有客户端密钥][web79] | 已覆盖 | 系统文档选择器导入密钥，提交前检查格式。 [实现](../../src/infra/StorageEditor.tsx) |
| S80 | [复制、下载或打印备份密钥][web80] | 已覆盖 | 服务器返回新密钥后可保存、打印或复制，要求确认已保管。 [实现](../../src/infra/StorageEditor.tsx) |
| S81 | [挂载本集群托管的 RBD 池][web81] | 已覆盖 | 可使用本集群 RBD 池，支持扫描。 [实现](../../src/infra/StorageEditor.tsx) |
| S82 | [连接外部 RBD 集群][web82] | 已覆盖 | 外部 RBD 可配置监视器、用户及密钥环。 [实现](../../src/infra/StorageEditor.tsx) |
| S83 | [使用内核 RBD 客户端][web83] | 已覆盖 | 可开关内核 RBD 客户端。 [实现](../../src/infra/StorageEditor.tsx) |
| S84 | [限定 RBD 命名空间][web84] | 已覆盖 | RBD 可指定命名空间。 [实现](../../src/infra/StorageEditor.tsx) |
| S85 | [将受管 CephFS 注册为存储][web85] | 已覆盖 | 支持选择当前集群的 CephFS。 [实现](../../src/infra/StorageEditor.tsx) |
| S86 | [添加外部 CephFS 存储][web86] | 已覆盖 | 外部 CephFS 支持监视器、用户和密钥环。 [实现](../../src/infra/StorageEditor.tsx) |

## SAN 存储和共享卷组

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| S87 | [用 Portal 发现 iSCSI Target 并创建存储][web87] | 已覆盖 | 发现并选择 iSCSI 目标。 [实现](../../src/infra/StorageEditor.tsx) |
| S88 | [选择直接使用 LUN 或作为 LVM 基础][web88] | 已覆盖 | 可直接连接 LUN 或仅用作基础卷。 [实现](../../src/infra/StorageEditor.tsx) |
| S89 | [设置 iSCSI 托管多路径并查看约束][web89] | 已覆盖 | 支持托管多路径，并提示已有设备的路径切换约束。 [实现](../../src/infra/StorageEditor.tsx) |
| S90 | [通过发现地址查询 NVMe/TCP 子系统][web90] | 已覆盖 | 按发现地址查询子系统和可用连接。 [实现](../../src/infra/StorageEditor.tsx) |
| S91 | [设置直接使用命名空间][web91] | 已覆盖 | 可选择直用命名空间或作基础卷。 [实现](../../src/infra/StorageEditor.tsx) |
| S92 | [配置多个 NVMe 连接地址][web92] | 已覆盖 | 可按发现结果或手动维护多个连接地址。 [实现](../../src/infra/StorageEditor.tsx) |
| S93 | [调整新建连接的 I/O 失败超时][web93] | 已覆盖 | 可配置路径失败超时，提示持续排队风险。 [实现](../../src/infra/StorageEditor.tsx) |
| S94 | [配置 ZFS over iSCSI 的 Portal、池、目标和提供方][web94] | 已覆盖 | 支持 Portal、池、IQN 和四种目标实现。 [实现](../../src/infra/StorageEditor.tsx) |
| S95 | [配置 LIO 目标端口组或 COMSTAR 主机与目标组][web95] | 已覆盖 | 按目标实现显示 LIO 或 COMSTAR 专属选项。 [实现](../../src/infra/StorageEditor.tsx) |
| S96 | [为远端 ZFS 调整精简分配、写缓存及块大小][web96] | 已覆盖 | 配置稀疏卷、写缓存和块大小。 [实现](../../src/infra/StorageEditor.tsx) |
| S97 | [引导创建 iSCSI 共享 LVM][web97] | 已覆盖 | 通过现有或新建的 iSCSI 基础连接发现多路径卷，核对后创建共享 LVM。若退出向导，已创建的连接会保留。 [实现](../../src/infra/San.tsx) |
| S98 | [引导创建光纤通道共享 LVM][web98] | 已覆盖 | 选择 FC 设备与映射，初始化卷组，任务成功后注册共享 LVM。 [实现](../../src/infra/San.tsx) |
| S99 | [引导创建 NVMe/TCP 共享 LVM][web99] | 已覆盖 | 通过现有或新建的 NVMe/TCP 连接定位命名空间并创建共享 LVM。 [实现](../../src/infra/San.tsx) |
| S100 | [选卷时核对型号、使用者、大小和多路径状态][web100] | 已覆盖 | 按型号、容量、路径和使用者选卷，拒绝占用中的设备。 [实现](../../src/infra/San.tsx) |
| S101 | [在提交前复核卷组、节点、路径和快照方式][web101] | 已覆盖 | 提交前复核节点范围、设备路径、卷组与快照方法。 [实现](../../src/infra/San.tsx) |

## 数据中心与节点 SAN 维护

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| S102 | [查看各节点多路径配置、消息、其他映射和报告时间][web102] | 已覆盖 | 节点页展示多路径状态、应用错误、报告时间与其他映射。 [实现](../../src/infra/San.tsx) |
| S103 | [批量复制 iSCSI Initiator 名称或 NVMe Host NQN][web103] | 已覆盖 | 支持批量复制节点名及 iSCSI、NVMe 标识。 [实现](../../src/infra/San.tsx) |
| S104 | [汇总 LUN 状态、容量、使用者并按 WWID 搜索][web104] | 已覆盖 | 集群设备按 WWID 或状态搜索，显示容量与使用者。 [实现](../../src/infra/San.tsx) |
| S105 | [逐节点查看同一 LUN 的路径][web105] | 已覆盖 | 展开同一 WWID 后按节点读取成员路径。 [实现](../../src/infra/San.tsx) |
| S106 | [添加多路径条目][web106] | 已覆盖 | 按 WWID 新增条目。 [实现](../../src/infra/San.tsx) |
| S107 | [修改别名和节点范围][web107] | 已覆盖 | 支持编辑别名和适用节点。 [实现](../../src/infra/San.tsx) |
| S108 | [配置全路径失败时的排队或失败策略及风险提示][web108] | 已覆盖 | 中断策略提供立即失败或排队及风险提示。 [实现](../../src/infra/San.tsx) |
| S109 | [设置预期路径数以检测降级][web109] | 已覆盖 | 可设预期路径数，结合集群状态核对降级。 [实现](../../src/infra/San.tsx) |
| S110 | [删除多路径条目][web110] | 已覆盖 | 删除条目前核对标识。 [实现](../../src/infra/San.tsx) |
| S111 | [编辑集群多路径覆盖配置][web111] | 已覆盖 | 带 digest 修改集群多路径覆盖配置。 [实现](../../src/infra/San.tsx) |
| S112 | [核对节点 LUN、NSID、传输协议、设备和型号][web112] | 已覆盖 | 设备详情列出 LUN、NSID、协议、设备路径及型号。 [实现](../../src/infra/San.tsx) |
| S113 | [展开单个 LUN 核查底层路径][web113] | 已覆盖 | 可核对设备底层路径、状态和端口标识。 [实现](../../src/infra/San.tsx) |
| S114 | [为节点 LUN 启用多路径][web114] | 已覆盖 | 可为节点设备创建多路径条目。 [实现](../../src/infra/San.tsx) |
| S115 | [核对使用者和容量、输入标识并擦除 SAN LUN][web115] | 已覆盖 | 擦除前核对稳定路径、容量、使用者及标识，提交前重新读取 LUN。 [实现](../../src/infra/San.tsx) |
| S116 | [查看与搜索目标、Portal、会话、设备和所属存储][web116] | 已覆盖 | 目标列表和详情支持按 Portal、会话、设备和存储搜索。 [实现](../../src/infra/San.tsx) |
| S117 | [查看并复制本机 iSCSI Initiator 名称][web117] | 已覆盖 | 提供本机 Initiator 和复制按钮。 [实现](../../src/infra/San.tsx) |
| S118 | [查看 NVMe 控制器、子系统、传输、状态与命名空间][web118] | 已覆盖 | 显示控制器、NQN、传输协议、状态和命名空间计数。 [实现](../../src/infra/San.tsx) |
| S119 | [确认并断开指定 NVMe 控制器][web119] | 已覆盖 | 按控制器标识二次确认并带地址、子系统核对断开。 [实现](../../src/infra/San.tsx) |
| S120 | [查看并复制本机 Host NQN][web120] | 已覆盖 | 显示并复制 Host NQN。 [实现](../../src/infra/San.tsx) |

[web1]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/StatusView.js#L23
[app0]: ../../src/infra/Storage.tsx
[web2]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/StatusView.js#L57
[web3]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Summary.js#L38
[app9]: ../../src/ui.tsx
[web4]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Browser.js#L70
[app1]: ../../src/infra/Storage.tsx
[web5]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ContentView.js#L109
[app10]: ../../src/infra/shared.tsx
[web6]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ContentView.js#L119
[web7]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ContentView.js#L96
[app2]: ../../src/infra/Storage.tsx
[web8]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ImageView.js#L78
[web9]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ImageView.js#L33
[web10]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ImageView.js#L63
[web11]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Browser.js#L196
[app11]: ../../src/infra/Access.tsx
[web12]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/BackupView.js#L28
[web13]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Prune.js#L51
[web14]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Prune.js#L125
[app8]: ../../src/infra/StorageEditor.tsx
[web15]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/UploadToStorage.js#L208
[app12]: ../../app/src/main/java/com/zotincolin/pveremote/Upload.kt
[web16]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Browser.js#L163
[web17]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/UploadToStorage.js#L222
[web18]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/UploadToStorage.js#L234
[web19]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/UploadToStorage.js#L249
[web20]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/UploadToStorage.js#L263
[web21]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/UploadToStorage.js#L291
[app3]: ../../src/infra/Storage.tsx
[web22]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/UploadToStorage.js#L312
[web23]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/DownloadUrlToStorage.js#L146
[app4]: ../../src/infra/Media.tsx
[web24]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Browser.js#L167
[web25]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/DownloadUrlToStorage.js#L161
[web26]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/DownloadUrlToStorage.js#L223
[web27]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/DownloadUrlToStorage.js#L245
[web28]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/DownloadUrlToStorage.js#L255
[web29]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/TemplateView.js#L59
[web30]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/TemplateView.js#L70
[app5]: ../../src/infra/Media.tsx
[web31]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/TemplateView.js#L86
[web32]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/TemplateView.js#L185
[web33]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/TemplateView.js#L322
[web34]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/TemplateView.js#L345
[web35]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/TemplateView.js#L369
[web36]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ESXIEdit.js#L55
[app7]: ../../src/infra/StorageEditor.tsx
[web37]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestImport.js#L646
[web38]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestImport.js#L764
[web39]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestImport.js#L956
[web40]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestImport.js#L963
[web41]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/StorageView.js#L412
[app6]: ../../src/infra/StorageEditor.tsx
[web42]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/StorageView.js#L454
[web43]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/AddWizard.js#L15
[web44]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Base.js#L10
[web45]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Base.js#L18
[web46]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Base.js#L28
[web47]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Base.js#L62
[web48]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Base.js#L105
[web49]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Base.js#L44
[web50]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Base.js#L198
[web51]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/StorageView.js#L376
[web52]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/StorageView.js#L382
[web53]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/StorageView.js#L288
[web54]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/CustomEdit.js#L71
[web55]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/DirEdit.js#L12
[web56]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/BTRFSEdit.js#L12
[web57]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/LVMEdit.js#L241
[web58]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/LVMEdit.js#L140
[web59]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/LVMEdit.js#L203
[web60]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/LVMEdit.js#L291
[web61]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/LVMEdit.js#L297
[web62]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/LvmThinEdit.js#L138
[web63]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ZFSPoolEdit.js#L70
[web64]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ZFSPoolEdit.js#L98
[web65]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ZFSPoolEdit.js#L105
[web66]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/NFSEdit.js#L73
[web67]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/NFSEdit.js#L91
[web68]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/NFSEdit.js#L98
[web69]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/CIFSEdit.js#L125
[web70]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/CIFSEdit.js#L150
[web71]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/CIFSEdit.js#L157
[web72]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/CIFSEdit.js#L167
[web73]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/PBSEdit.js#L501
[web74]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/PBSEdit.js#L545
[web75]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/PBSEdit.js#L581
[web76]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/PBSEdit.js#L592
[web77]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/PBSEdit.js#L269
[web78]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/PBSEdit.js#L322
[web79]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/PBSEdit.js#L335
[web80]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/PBSEdit.js#L61
[web81]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/RBDEdit.js#L123
[web82]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/RBDEdit.js#L159
[web83]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/RBDEdit.js#L205
[web84]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/RBDEdit.js#L243
[web85]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/CephFSEdit.js#L72
[app13]: ../../src/Ceph.tsx
[web86]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/CephFSEdit.js#L33
[web87]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/IScsiEdit.js#L136
[web88]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/IScsiEdit.js#L191
[web89]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/IScsiEdit.js#L196
[web90]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/NVMeOFEdit.js#L58
[web91]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/NVMeOFEdit.js#L91
[web92]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/NVMeOFEdit.js#L136
[web93]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/NVMeOFEdit.js#L147
[web94]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ZFSEdit.js#L45
[web95]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ZFSEdit.js#L34
[web96]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ZFSEdit.js#L82
[web97]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/StorageView.js#L188
[web98]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/StorageView.js#L193
[web99]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/StorageView.js#L198
[web100]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/wizard/LunSelect.js#L126
[app14]: ../../src/infra/NodeDetail.tsx
[web101]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/wizard/Wizard.js#L430
[web102]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/SAN.js#L155
[web103]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/SAN.js#L161
[web104]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/SAN.js#L246
[web105]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/SAN.js#L257
[web106]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/SAN.js#L263
[web107]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/MultipathWwidEdit.js#L118
[web108]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/MultipathWwidEdit.js#L136
[web109]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/MultipathWwidEdit.js#L162
[web110]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/SAN.js#L284
[web111]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/SAN.js#L32
[web112]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/SANLuns.js#L55
[web113]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/SANLuns.js#L15
[web114]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/SANLuns.js#L158
[web115]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/SANLunWipe.js#L61
[web116]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/ISCSITargets.js#L82
[web117]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/ISCSITargets.js#L132
[web118]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/NVMeOFControllers.js#L20
[web119]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/NVMeOFControllers.js#L109
[web120]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/NVMeOFControllers.js#L154
