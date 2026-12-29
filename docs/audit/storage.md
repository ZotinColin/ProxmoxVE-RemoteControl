# 存储与 SAN 功能对照

基于 [pve-manager 9.3.1 存储类型表](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/Utils.js#L846) 和 [PVE Remote 0.1.3](../../src/infra/Storage.tsx) 的界面及请求。每行可打开 Web 源码和客户端对应或最接近的实现。仅作静态核对，存储类型、后端能力和账号权限会改变可见项。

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
| S15 | [从设备选择 ISO 或 CT 模板并上传][web15] | 已覆盖 | 调起系统选取器，对可提供长度的文件流式上传。 [上传][app12] |
| S16 | [上传到 import 内容区][web16] | 未覆盖 | 原生层只允许 ISO 和 CT 模板两类。 [上传][app12] |
| S17 | [上传前修改目标文件名并按类型检查扩展名][web17] | 未覆盖 | 沿用系统返回的名称，仅检查空名和非法字符。 [上传][app12] |
| S18 | [为需指定格式的导入镜像选择格式][web18] | 未覆盖 | 没有导入文件上传表单。 [上传][app12] |
| S19 | [上传前核对文件大小和 MIME 类型][web19] | 未覆盖 | 原生层读长度用于发送，未提供预览。 [上传][app12] |
| S20 | [上传时指定哈希算法和校验值][web20] | 未覆盖 | 上传请求只含内容类型和文件。 [上传][app12] |
| S21 | [查看上传进度][web21] | 部分覆盖 | 仅有忙碌状态、错误和最终结果，没有字节进度条。 [传输][app3] |
| S22 | [中止正在进行的文件上传][web22] | 未覆盖 | 选取文件后没有取消传输按钮。 [传输][app3] |
| S23 | [让节点从 URL 下载 ISO 或 CT 模板][web23] | 已覆盖 | 可以填写网址和保存文件名，选定目标内容类型。 [下载][app4] |
| S24 | [从 URL 下载导入文件并指定格式][web24] | 未覆盖 | 可选内容不含 import。 [下载][app4] |
| S25 | [查询 URL 并预填文件名、大小与媒体类型][web25] | 未覆盖 | 需手填下载地址和文件名。 [下载][app4] |
| S26 | [选择下载校验算法并提交校验值][web26] | 部分覆盖 | 仅接受 SHA-256。 [下载][app4] |
| S27 | [设置节点下载时是否验证目标站点证书][web27] | 未覆盖 | 沿用服务端默认行为，下载界面无切换项。 [下载][app4] |
| S28 | [指定 ISO 下载后的解压算法][web28] | 未覆盖 | 缺 compression 字段。 [下载][app4] |

## 模板和导入

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| S29 | [在容器模板目录搜索][web29] | 已覆盖 | 可对返回的模板记录搜索，包括文件名和描述。 [搜索][app10] |
| S30 | [按节点架构筛选并切换显示所有架构][web30] | 未覆盖 | 没有架构开关。 [模板][app5] |
| S31 | [查看模板版本、架构和介绍][web31] | 部分覆盖 | 列表展示文件名、分区与大小，缺独立版本、架构和描述字段。 [模板][app5] |
| S32 | [下载官方目录中的模板][web32] | 已覆盖 | 向节点 aplinfo 提交所选模板和目标存储。 [模板][app5] |
| S33 | [校验 OCI 仓库镜像引用][web33] | 未覆盖 | 没有 OCI Registry 输入入口。 [模板][app5] |
| S34 | [向仓库查询可用标签并选择版本][web34] | 未覆盖 | 缺标签查询、下拉和手动输入。 [模板][app5] |
| S35 | [指定文件名并拉取 OCI 容器模板][web35] | 未覆盖 | URL 下载表单没有仓库拉取动作。 [模板][app5] |
| S36 | [添加 ESXi 导入源并配置凭据、证书校验][web36] | 未覆盖 | 存储类型列表没有 ESXi。 [配置][app7] |
| S37 | [显示导入风险与不兼容设备警告][web37] | 未覆盖 | 不会解析导入元数据，缺运行中实例、NVMe 和固件等警告。 [卷][app2] |
| S38 | [为导入系统准备 VirtIO-SCSI 并选择控制器][web38] | 未覆盖 | 没有对应导入流程。 [卷][app2] |
| S39 | [导入时重新生成 MAC 地址][web39] | 未覆盖 | 恢复备份时的唯一化选项不作用于导入。 [卷][app2] |
| S40 | [在执行前查看最终配置键值][web40] | 未覆盖 | 只能检查导入区卷信息。 [卷][app2] |

## 集群存储通用配置

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| S41 | [列出集群存储、后端、内容、目标、共享及启用状态][web41] | 部分覆盖 | 列表给出 ID、类型、部分目标和启用状态，内容及共享需进详情。 [集群][app6] |
| S42 | [查看存储带宽限制][web42] | 未覆盖 | 列表及配置未展示 bwlimit。 [集群][app6] |
| S43 | [按类别和关键字查找存储类型并查看不可用原因][web43] | 部分覆盖 | 使用固定类型下拉框，缺分类、搜索、说明和权限提示。 [配置][app7] |
| S44 | [设置存储 ID][web44] | 部分覆盖 | 有必填项，缺 StorageId 格式检查。 [配置][app7] |
| S45 | [选择限制节点或恢复所有节点][web45] | 部分覆盖 | 可填节点清单或清空，缺节点多选，也没限制 local 存储不可改。 [策略][app8] |
| S46 | [启用或禁用集群存储][web46] | 已覆盖 | 通过 disable 参数控制。 [策略][app8] |
| S47 | [按插件选择允许的内容类型][web47] | 部分覆盖 | 手写逗号分隔值，未按后端限制组合。 [策略][app8] |
| S48 | [调整预分配策略][web48] | 未覆盖 | 目录、Btrfs、NFS、CIFS 均未提供 preallocation。 [策略][app8] |
| S49 | [允许以卷链实现快照][web49] | 未覆盖 | 目录、NFS、CIFS、LVM 均无该项或阶段限制提示。 [策略][app8] |
| S50 | [设置存储级备份保留策略][web50] | 部分覆盖 | 支持输入 prune-backups 属性串，缺按周期分栏和互斥校验。 [策略][app8] |
| S51 | [编辑已注册存储的通用配置][web51] | 已覆盖 | 读取单项后提交变更和已有 digest，插件字段差异见下表。 [配置][app7] |
| S52 | [移除存储配置][web52] | 已覆盖 | 删除前提示依赖实例可能无法启动。 [策略][app8] |
| S53 | [发现并添加自定义存储插件][web53] | 未覆盖 | 客户端不读取插件元数据。 [配置][app7] |
| S54 | [按插件属性定义渲染编辑器][web54] | 未覆盖 | 未处理插件的敏感、必填、只读和特殊属性。 [配置][app7] |

## 本地、网络与备份后端

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| S55 | [用本地目录添加存储，设置共享标志][web55] | 已覆盖 | 支持路径和共享设置。 [配置][app7] |
| S56 | [用 Btrfs 路径和内容类型添加存储][web56] | 已覆盖 | 可填路径与内容类型。 [配置][app7] |
| S57 | [从现有卷组建 LVM 存储并设置共享][web57] | 已覆盖 | 支持手填卷组名和共享选项。 [配置][app7] |
| S58 | [指定扫描节点并发现可用卷组][web58] | 未覆盖 | 通用表单无扫描功能。 [配置][app7] |
| S59 | [选择 iSCSI 或 NVMe 基础存储和基础卷创建卷组][web59] | 未覆盖 | 只允许填已有卷组名。 [配置][app7] |
| S60 | [擦除被删除的 LVM 卷][web60] | 未覆盖 | 无 saferemove 选项。 [策略][app8] |
| S61 | [移除 LVM 卷时发出 discard][web61] | 未覆盖 | 无 on-remove-discard 设置。 [策略][app8] |
| S62 | [选择卷组与精简池创建 LVM-Thin 存储][web62] | 部分覆盖 | 可填两个名称，缺发现和联动选择。 [配置][app7] |
| S63 | [选择 ZFS 存储池或数据集][web63] | 部分覆盖 | 可手填池名，缺可用池或数据集扫描。 [配置][app7] |
| S64 | [设置 ZFS 精简分配][web64] | 未覆盖 | 无 sparse 开关。 [策略][app8] |
| S65 | [设置 ZFS 块大小][web65] | 未覆盖 | 无 blocksize。 [策略][app8] |
| S66 | [用服务器和导出路径挂载 NFS][web66] | 已覆盖 | 支持两个必填字段。 [配置][app7] |
| S67 | [扫描服务器提供的 NFS 导出][web67] | 未覆盖 | 只能手填导出路径。 [配置][app7] |
| S68 | [指定 NFS 版本][web68] | 未覆盖 | 没有版本选择。 [配置][app7] |
| S69 | [用服务器、共享名和账户连接 SMB/CIFS][web69] | 已覆盖 | 支持服务器、共享、用户名与密码。 [配置][app7] |
| S70 | [按服务器和凭据探测 CIFS 共享][web70] | 未覆盖 | 缺可选共享列表。 [配置][app7] |
| S71 | [指定 SMB 域][web71] | 未覆盖 | 缺 domain。 [配置][app7] |
| S72 | [指定共享内的子目录][web72] | 未覆盖 | 缺 subdir。 [配置][app7] |
| S73 | [配置 PBS 地址与非默认端口][web73] | 部分覆盖 | 只有 server 输入，未拆分 hostport 或提交 port。 [配置][app7] |
| S74 | [添加 PBS 用户、密码与数据存储][web74] | 部分覆盖 | 可填写三项，未在表单强制要求用户名和密码。 [配置][app7] |
| S75 | [选择 PBS 命名空间][web75] | 未覆盖 | 无 namespace 参数。 [配置][app7] |
| S76 | [配置 PBS 服务器指纹][web76] | 已覆盖 | 可填 fingerprint。 [配置][app7] |
| S77 | [查看客户端加密密钥指纹并控制替换][web77] | 未覆盖 | 未显示加密状态或危险编辑开关。 [配置][app7] |
| S78 | [自动生成备份客户端加密密钥][web78] | 未覆盖 | 未提供 PBS 客户端加密配置。 [配置][app7] |
| S79 | [导入已有客户端密钥][web79] | 未覆盖 | 缺密钥粘贴和文件导入。 [配置][app7] |
| S80 | [复制、下载或打印备份密钥][web80] | 未覆盖 | 缺密钥备份窗口。 [配置][app7] |
| S81 | [挂载本集群托管的 RBD 池][web81] | 部分覆盖 | 可填池名，缺池发现及托管模式联动。 [配置][app7] |
| S82 | [连接外部 RBD 集群][web82] | 未覆盖 | 有用户名，缺 MON 地址、密钥环和模式选择。 [配置][app7] |
| S83 | [使用内核 RBD 客户端][web83] | 未覆盖 | 无 KRBD 开关。 [配置][app7] |
| S84 | [限定 RBD 命名空间][web84] | 未覆盖 | 无 namespace 输入。 [配置][app7] |
| S85 | [将受管 CephFS 注册为存储][web85] | 部分覆盖 | 创建文件系统时可勾选同时添加。不能独立选择已有文件系统注册。 [文件系统][app13] |
| S86 | [添加外部 CephFS 存储][web86] | 未覆盖 | 缺 MON、用户名、文件系统、密钥与内容选项组合。 [配置][app7] |

## SAN 存储和共享卷组

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| S87 | [用 Portal 发现 iSCSI Target 并创建存储][web87] | 未覆盖 | 无 iSCSI 存储向导。 [配置][app7] |
| S88 | [选择直接使用 LUN 或作为 LVM 基础][web88] | 未覆盖 | 无 LUN 使用模式选项。 [配置][app7] |
| S89 | [设置 iSCSI 托管多路径并查看约束][web89] | 未覆盖 | 未提供 managed-multipath。 [配置][app7] |
| S90 | [通过发现地址查询 NVMe/TCP 子系统][web90] | 未覆盖 | 无 NVMe-oF 后端。 [配置][app7] |
| S91 | [设置直接使用命名空间][web91] | 未覆盖 | 缺 namespaces。 [配置][app7] |
| S92 | [配置多个 NVMe 连接地址][web92] | 未覆盖 | 缺 portals。 [配置][app7] |
| S93 | [调整新建连接的 I/O 失败超时][web93] | 未覆盖 | 缺 fast-io-fail-tmo。 [配置][app7] |
| S94 | [配置 ZFS over iSCSI 的 Portal、池、目标和提供方][web94] | 未覆盖 | 客户端 ZFS 类型仅对应本地 zfspool。 [配置][app7] |
| S95 | [配置 LIO 目标端口组或 COMSTAR 主机与目标组][web95] | 未覆盖 | 没有按提供方切换的设置。 [配置][app7] |
| S96 | [为远端 ZFS 调整精简分配、写缓存及块大小][web96] | 未覆盖 | 无对应参数。 [配置][app7] |
| S97 | [引导创建 iSCSI 共享 LVM][web97] | 未覆盖 | 无跨步骤目标发现、连接、选卷和创建流程。 [配置][app7] |
| S98 | [引导创建光纤通道共享 LVM][web98] | 未覆盖 | 无 FC LUN 选择与多路径设置。 [配置][app7] |
| S99 | [引导创建 NVMe/TCP 共享 LVM][web99] | 未覆盖 | 无命名空间与共享卷组联动。 [配置][app7] |
| S100 | [选卷时核对型号、使用者、大小和多路径状态][web100] | 未覆盖 | 本地磁盘选择不提供 SAN 视图。 [磁盘][app14] |
| S101 | [在提交前复核卷组、节点、路径和快照方式][web101] | 未覆盖 | 通用编辑器没有 SAN 分步确认。 [配置][app7] |

## 数据中心与节点 SAN 维护

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| S102 | [查看各节点多路径配置、消息、其他映射和报告时间][web102] | 未覆盖 | 无数据中心 SAN 面板。 [集群][app6] |
| S103 | [批量复制 iSCSI Initiator 名称或 NVMe Host NQN][web103] | 未覆盖 | 无跨节点身份汇总。 [集群][app6] |
| S104 | [汇总 LUN 状态、容量、使用者并按 WWID 搜索][web104] | 未覆盖 | 存储清单按配置列出，缺集群 LUN 视图。 [集群][app6] |
| S105 | [逐节点查看同一 LUN 的路径][web105] | 未覆盖 | 无节点间路径矩阵。 [集群][app6] |
| S106 | [添加多路径条目][web106] | 未覆盖 | 无 WWID 录入入口。 [集群][app6] |
| S107 | [修改别名和节点范围][web107] | 未覆盖 | 缺多路径映射编辑器。 [集群][app6] |
| S108 | [配置全路径失败时的排队或失败策略及风险提示][web108] | 未覆盖 | 无 no-path-retry。 [集群][app6] |
| S109 | [设置预期路径数以检测降级][web109] | 未覆盖 | 无 paths-expected。 [集群][app6] |
| S110 | [删除多路径条目][web110] | 未覆盖 | 无独立的 WWID 条目删除操作。 [集群][app6] |
| S111 | [编辑集群多路径覆盖配置][web111] | 未覆盖 | 没有 Overrides 编辑器。 [集群][app6] |
| S112 | [核对节点 LUN、NSID、传输协议、设备和型号][web112] | 未覆盖 | 本地物理盘列表没有独立 SAN 识别与关联。 [磁盘][app14] |
| S113 | [展开单个 LUN 核查底层路径][web113] | 未覆盖 | 没有 LUN 展开项。 [磁盘][app14] |
| S114 | [为节点 LUN 启用多路径][web114] | 未覆盖 | 无启用动作。 [磁盘][app14] |
| S115 | [核对使用者和容量、输入标识并擦除 SAN LUN][web115] | 未覆盖 | 无 SAN 专用擦除流程。 [磁盘][app14] |
| S116 | [查看与搜索目标、Portal、会话、设备和所属存储][web116] | 未覆盖 | 无 iSCSI 目标树。 [磁盘][app14] |
| S117 | [查看并复制本机 iSCSI Initiator 名称][web117] | 未覆盖 | 没有 Initiator 读数。 [磁盘][app14] |
| S118 | [查看 NVMe 控制器、子系统、传输、状态与命名空间][web118] | 未覆盖 | 无控制器视图。 [磁盘][app14] |
| S119 | [确认并断开指定 NVMe 控制器][web119] | 未覆盖 | 无该连接维护操作。 [磁盘][app14] |
| S120 | [查看并复制本机 Host NQN][web120] | 未覆盖 | 无该主机身份信息。 [磁盘][app14] |

[web1]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/StatusView.js#L23
[app0]: ../../src/infra/Storage.tsx#L13
[web2]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/StatusView.js#L57
[web3]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Summary.js#L38
[app9]: ../../src/ui.tsx#L103
[web4]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Browser.js#L70
[app1]: ../../src/infra/Storage.tsx#L44
[web5]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ContentView.js#L109
[app10]: ../../src/infra/shared.tsx#L17
[web6]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ContentView.js#L119
[web7]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ContentView.js#L96
[app2]: ../../src/infra/Storage.tsx#L59
[web8]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ImageView.js#L78
[web9]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ImageView.js#L33
[web10]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ImageView.js#L63
[web11]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Browser.js#L196
[app11]: ../../src/infra/Access.tsx#L36
[web12]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/BackupView.js#L28
[web13]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Prune.js#L51
[web14]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Prune.js#L125
[app8]: ../../src/infra/Storage.tsx#L150
[web15]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/UploadToStorage.js#L208
[app12]: ../../app/src/main/java/com/zotincolin/pveremote/Upload.kt#L14
[web16]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Browser.js#L163
[web17]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/UploadToStorage.js#L222
[web18]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/UploadToStorage.js#L234
[web19]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/UploadToStorage.js#L249
[web20]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/UploadToStorage.js#L263
[web21]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/UploadToStorage.js#L291
[app3]: ../../src/infra/Storage.tsx#L91
[web22]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/UploadToStorage.js#L312
[web23]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/DownloadUrlToStorage.js#L146
[app4]: ../../src/infra/Storage.tsx#L104
[web24]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Browser.js#L167
[web25]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/DownloadUrlToStorage.js#L161
[web26]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/DownloadUrlToStorage.js#L223
[web27]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/DownloadUrlToStorage.js#L245
[web28]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/DownloadUrlToStorage.js#L255
[web29]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/TemplateView.js#L59
[web30]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/TemplateView.js#L70
[app5]: ../../src/infra/Storage.tsx#L115
[web31]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/TemplateView.js#L86
[web32]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/TemplateView.js#L185
[web33]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/TemplateView.js#L322
[web34]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/TemplateView.js#L345
[web35]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/TemplateView.js#L369
[web36]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/ESXIEdit.js#L55
[app7]: ../../src/infra/Storage.tsx#L129
[web37]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestImport.js#L646
[web38]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestImport.js#L764
[web39]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestImport.js#L956
[web40]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestImport.js#L963
[web41]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/StorageView.js#L412
[app6]: ../../src/infra/Storage.tsx#L124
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
[app13]: ../../src/Disks.tsx#L241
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
