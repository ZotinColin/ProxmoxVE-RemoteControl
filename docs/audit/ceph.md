# Ceph 管理功能对照

以 [pve-manager 9.3.1](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/debian/changelog) 的[数据中心菜单](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/Config.js#L89-L117)、[节点 Ceph 菜单](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/Config.js#L427-L503)和 [proxmox-widget-toolkit 5.2.24](https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/debian/changelog) 为基准，对照 [PVE Remote 0.1.12](../../package.json#L3) 的 [Ceph 页面](../../src/Ceph.tsx)。共核对 **100 项**，已覆盖 100 项、部分覆盖 0 项、未覆盖 0 项。

- 每行的操作链接到 Web 源码，末列链接到对应的 App 实现或最接近的入口。能在 App 上完成所列操作记为“已覆盖”，缺少部分流程、字段或适用范围记为“部分覆盖”，无对应操作记为“未覆盖”。仅核对源码，未在实机集群执行。演示数据、手工命令和外部浏览器均不计入。
- Web 的数据中心和节点共用[状态组件](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Status.js#L576-L598)，仅将进入方式分开核对。菜单取决于相应范围的 `Sys.Audit`，日志需要 `Sys.Syslog`，[静默告警](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Status.js#L207-L218)需要数据中心的 `Sys.Modify`。滚动重启、静默及 Cephx 告警说明均以该版本为准，实际可见项也受 Ceph 版本、服务状态和启用的模块影响。
- 安装终端见[控制台与全局交互](console.md) C97。向已有 PVE 存储配置添加 RBD、CephFS 等操作见[存储与 SAN](storage.md) S81–S86。此处只核对 Ceph 侧的池与文件系统。该版 Web [文件系统工具栏](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/FS.js#L160-L189)只有创建入口，App 自带的删除入口不计为对照项。

## 安装与集群初始化

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H01 | [区分未安装、未初始化和其他读取失败][web1] | 已覆盖 | 仅在节点明确返回未安装或未初始化时进入相应流程，其他错误原样展示。 [实现][app-model-8] |
| H02 | [检测集群已安装的 Ceph 版本并建议发行版][web2] | 已覆盖 | 按其他节点已安装的最高版本匹配本机可用发行版，找不到时使用节点默认值。 [实现][app-Setup-30] |
| H03 | [选择安装版本、软件源并查看预览版提示][web3] | 已覆盖 | 从节点载入可安装发行版，支持企业、免订阅、测试和手动源。技术预览版显示警告并排除企业源。 [实现][app-Setup-41] |
| H04 | [按安装状态跳过已完成的步骤并重新探测配置][web4] | 已覆盖 | 从安装终端返回后重新检测节点，已装软件跳过安装，已有配置直接显示状态。 [实现][app-Setup-15] |
| H05 | [初始化公共网络与集群网络][web5] | 已覆盖 | 从包含 SDN 的接口选择公共及集群网络，支持手填 IP/CIDR，集群网络可沿用公共网络。 [实现][app-Setup-72] |
| H06 | [设置默认副本和最小副本数][web6] | 已覆盖 | 初始化副本数限定为 2 至 7，最少副本数不低于 2，且不超过总数或 4。 [实现][app-Setup-55] |
| H07 | [初始化后创建首个监视器][web7] | 已覆盖 | 初始化提交成功后单独确认创建本节点的首个 MON。 [实现][app-Setup-74] |

## 数据中心与节点共用的集群状态

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H08 | [从数据中心直接读取集群状态][web8] | 已覆盖 | 概览切换到数据中心后直接查询 /cluster/ceph/status，无节点可选时也能进入。 [实现][app-Status-109] |
| H09 | [从指定节点查看 Ceph 集群状态][web9] | 已覆盖 | 选择节点后从对应状态接口读取，前台每 5 秒刷新。 [实现][app-Status-110] |
| H10 | [查看总体健康、检查代码、摘要与严重程度][web10] | 已覆盖 | 显示健康状态、检查代码、摘要、严重程度与静默标记。 [实现][app-Status-123] |
| H11 | [展开健康问题详情并复制文本][web11] | 已覆盖 | 点击检查项查看原始明细，可一键复制。 [实现][app-Status-22] |
| H12 | [查看特定 Cephx 迁移告警的解释与文档链接][web12] | 已覆盖 | 对六类 Cephx 迁移检查提供分类提示与官方迁移指南。 [实现][app-Status-11] |
| H13 | [按时长静默健康检查并选择是否持续静默][web13] | 已覆盖 | 可自定义时长或不设截止时间，也可在情况恶化时继续静默。 [实现][app-Status-42] |
| H14 | [识别已静默的检查并恢复提醒][web14] | 已覆盖 | 合并集群静默列表与当前健康检查，有权限时可恢复告警。 [实现][app-Status-117] |
| H15 | [查看整个集群的最新安装版本][web15] | 已覆盖 | 汇总各节点安装版本并按数字比较最高版本。 [实现][app-Status-96] |
| H16 | [汇总 MON、MGR 和 MDS 服务状态][web16] | 已覆盖 | 按服务列出 MON 仲裁、MGR 活动与待机、MDS 状态。 [实现][app-Status-83] |
| H17 | [交叉统计 OSD 在线和参与分布情况][web17] | 已覆盖 | 交叉显示 up/down 和 in/out，结合 OSD_DOWN 告警计算离线且参与分布的数量。 [实现][app-Status-137] |
| H18 | [识别版本过旧或缺失元数据的 OSD][web17] | 已覆盖 | 分列低于集群版本与缺失版本元数据的 OSD。 [实现][app-Status-101] |
| H19 | [按原始状态查看 PG 数量][web17] | 已覆盖 | 可查看原始 PG 状态组合与各自数量。 [实现][app-Status-118] |
| H20 | [按最严重状态分类汇总 PG][web17] | 已覆盖 | 取组合中最严重一级，归入未知、正常、处理中、警告或严重。 [实现][app-model-36] |
| H21 | [查看已用和总容量][web18] | 已覆盖 | 概览显示已用与总容量。 [实现][app-Status-127] |
| H22 | [查看读写吞吐及变化趋势][web19] | 已覆盖 | 读取和写入速率按前台采样绘制双线趋势。 [实现][app-Status-68] |
| H23 | [查看读写 IOPS][web19] | 已覆盖 | IOPS 视图分列每秒读写次数并保留最近 120 个样本。 [实现][app-Status-56] |
| H24 | [跟踪恢复和再平衡进度][web20] | 已覆盖 | 存在恢复任务或异常对象时展示速度、对象数、进度、趋势和预估剩余时间。 [实现][app-Status-75] |

## 配置与日志

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H25 | [查看 ceph.conf 原文][web21] | 已覆盖 | 配置页查看 ceph.conf 原文。 [实现][app-Ceph-116] |
| H26 | [查看 CRUSH Map 原文][web22] | 已覆盖 | 可切换 CRUSH Map 原文。 [实现][app-Ceph-119] |
| H27 | [查看配置数据库的作用域、掩码、键和值][web23] | 已覆盖 | 可按配置项搜索并核对作用域、掩码、键和值。 [实现][app-Ceph-119] |
| H28 | [显示配置级别及能否运行时更新][web24] | 已覆盖 | 配置行展示级别和运行时更新能力。 [实现][app-Ceph-121] |
| H29 | [阅读 Ceph 日志][web25] | 已覆盖 | 提供 100、300、1000 行分页、当前页过滤与手动刷新。 [实现][app-Log-27] |
| H30 | [滚动调取历史日志及跟随更新][web26] | 已覆盖 | 按返回总行数定位历史区间，支持分页和进度条。跟随开启时每 5 秒检查最新内容。 [实现][app-Log-12] |

## 监视器、管理器和元数据服务

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H31 | [列出 MON 和 MGR 的主机、地址与运行状态][web27] | 已覆盖 | MON、MGR 列出主机、地址、版本和服务状态。 [实现][app-Ceph-38] |
| H32 | [核对每个 MON 是否参与仲裁][web27] | 已覆盖 | 逐个 MON 显示是否参与仲裁。 [实现][app-Ceph-37] |
| H33 | [列出 MDS 及其服务的文件系统][web28] | 已覆盖 | MDS 列表和详情可核对服务的文件系统。 [实现][app-Ceph-74] |
| H34 | [指定主机创建 MON 或 MGR][web29] | 已覆盖 | 前置节点选择决定创建主机，MON 可另选监视器地址。 [实现][app-Ceph-57] |
| H35 | [指定 MDS ID 并在同一节点创建多个服务][web30] | 已覆盖 | 可自定义并校验 MDS ID，支持热备。 [实现][app-Ceph-61] |
| H36 | [启动、停止和重启单个服务][web31] | 已覆盖 | 在服务所属节点发起启停与重启操作。 [实现][app-Ceph-78] |
| H37 | [停止 MON 或 MDS 前获取 Ceph 的安全判断][web32] | 已覆盖 | 停止 MON 或 MDS 前显示服务端安全判断并在提交时复查。 [实现][app-Guard-28] |
| H38 | [销毁选定的守护进程][web33] | 已覆盖 | 按名称确认后删除指定服务。 [实现][app-Ceph-85] |
| H39 | [销毁 MON 前查看集群影响][web34] | 已覆盖 | 销毁 MON 前检查集群影响，显示风险并校验名称。 [实现][app-Guard-27] |
| H40 | [检查守护进程版本是否落后于节点或集群][web35] | 已覆盖 | 对比运行版本与所在节点安装版本和集群最高版本。 [实现][app-model-25] |
| H41 | [按守护进程直接查看系统日志][web36] | 已覆盖 | 由类型与实例名拼接 systemd 单元，按服务查看所属节点日志。 [实现][app-Ceph-76] |
| H42 | [按服务类型在集群滚动重启][web37] | 已覆盖 | 按类型预览跨节点重启顺序和预计时长，可先执行任务预演。 [实现][app-Rolling-31] |
| H43 | [检查服务滚动重启的阻塞原因并处理允许覆盖的警告][web38] | 已覆盖 | 显示阻塞检查，允许明确确认警告。严重错误不能强制覆盖，提交前复查。 [实现][app-Rolling-43] |

## OSD 拓扑、容量与设备详情

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H44 | [按 CRUSH 拓扑展开和收起主机及下级设备][web39] | 已覆盖 | 递归呈现 CRUSH 故障域和主机，可逐层展开与收起。 [实现][app-Osds-73] |
| H45 | [查看 OSD 名称、设备类别和 up/down、in/out 状态][web40] | 已覆盖 | OSD 行显示设备类别、在线状态与参与分布状态。 [实现][app-Osds-83] |
| H46 | [对比 OSD 与节点安装版本并标记差异][web41] | 已覆盖 | 逐个 OSD 对比本机安装版本，标记版本差异。 [实现][app-Osds-84] |
| H47 | [对照 OSD 类型、BlueStore、DB、WAL 设备][web42] | 已覆盖 | 在主机下并列显示存储引擎及 BlueStore、DB、WAL 设备。 [实现][app-Osds-84] |
| H48 | [查看 CRUSH 权重与 reweight][web43] | 已覆盖 | 详情分列 CRUSH 权重与 reweight。 [实现][app-Osds-134] |
| H49 | [查看单个 OSD 总容量与使用率][web44] | 已覆盖 | 详情显示已用与总容量、使用百分比。 [实现][app-Osds-133] |
| H50 | [对照 Apply 与 Commit 延迟][web45] | 已覆盖 | 同时呈现两种延迟，以毫秒为单位。 [实现][app-Osds-134] |
| H51 | [查看单个 OSD 的放置组数][web46] | 已覆盖 | 查看该 OSD 的 PG 数。 [实现][app-Osds-134] |
| H52 | [核查数据路径、对象存储引擎和加密状态][web47] | 已覆盖 | 显示存储引擎、数据路径和加密状态。 [实现][app-Osds-137] |
| H53 | [查看 OSD 进程 PID 与 PSS 内存用量][web48] | 已覆盖 | 从 OSD 元数据读取进程 PID 与 PSS 内存。 [实现][app-Osds-137] |
| H54 | [查看客户端、集群及两侧心跳地址与端口][web49] | 已覆盖 | 详情可展开查看两侧通信地址和对应心跳端点。 [实现][app-Osds-139] |
| H55 | [查看设备名称、类型、物理设备与大小][web50] | 已覆盖 | 可对照设备名、类型、物理设备与容量。 [实现][app-Osds-114] |
| H56 | [显示设备节点和 Discard 支持情况][web51] | 已覆盖 | 每个设备列出设备节点与 Discard 支持状态。 [实现][app-Osds-114] |
| H57 | [点选设备查看逻辑卷及卷组][web52] | 已覆盖 | 点选 block、DB 或 WAL 查询 LV、VG、路径、容量、UUID 与创建时间。 [实现][app-Osds-110] |

## OSD 创建、运行与销毁

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H58 | [选择未使用的磁盘创建 OSD][web53] | 已覆盖 | 列出未使用磁盘，写入前重查设备身份和可用性。 [实现][app-Osds-26] |
| H59 | [选择未使用的分区创建 OSD][web53] | 已覆盖 | 查询范围包含分区，列出设备路径并标明分区。 [实现][app-Osds-13] |
| H60 | [创建加密 OSD][web54] | 已覆盖 | 创建时可选加密。 [实现][app-Osds-58] |
| H61 | [指定 CRUSH 设备类别或复用自定义类别][web55] | 已覆盖 | 从 CRUSH Map 提取现有类别，支持选择或输入自定义类别。 [实现][app-Osds-37] |
| H62 | [指定独立 DB 设备与容量][web56] | 已覆盖 | 独立指定 DB 设备与容量，留空使用默认值。 [实现][app-Osds-17] |
| H63 | [指定独立 WAL 设备与容量][web57] | 已覆盖 | 支持选择 WAL 盘或分区并设置容量，也可沿用数据盘或 DB 盘。 [实现][app-Osds-63] |
| H64 | [创建前查看硬件 RAID 兼容性提示和文档][web58] | 已覆盖 | 写入前提示硬件 RAID 兼容性并链接官方 OSD 指南。 [实现][app-Osds-65] |
| H65 | [启动、停止或重启单个 OSD][web59] | 已覆盖 | 根据在线状态提供单个 OSD 启动、停止或重启。 [实现][app-Osds-145] |
| H66 | [停止前询问 Ceph 是否可安全停止][web60] | 已覆盖 | 停止前查询安全性，并复查是否变化。 [实现][app-Guard-28] |
| H67 | [把 OSD 标记为 in 或 out][web61] | 已覆盖 | 按 in/out 切换，确认时提示数据重新分布。 [实现][app-Osds-151] |
| H68 | [对单个 OSD 执行 Scrub][web62] | 已覆盖 | 可发起普通校验。 [实现][app-Osds-150] |
| H69 | [确认性能影响并执行 Deep Scrub][web63] | 已覆盖 | 深度校验前提示读写性能影响。 [实现][app-Osds-149] |
| H70 | [销毁处于 down 状态的 OSD][web64] | 已覆盖 | 离线 OSD 可进入销毁检查，须移出分布并通过安全检查。 [实现][app-Osds-154] |
| H71 | [销毁前核对限制恢复的全局标记和降级对象][web65] | 已覆盖 | 销毁前读取集群标记和降级对象数。 [实现][app-Guard-35] |
| H72 | [销毁时选择是否清理磁盘][web66] | 已覆盖 | 可选择同步清理逻辑卷与磁盘标记。 [实现][app-Guard-53] |

## 全局 OSD 标记与滚动重启

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H73 | [查看全局标记名称、说明和启用状态][web67] | 已覆盖 | 集群标记按名称、说明和当前启用状态排列。 [实现][app-Ceph-91] |
| H74 | [启用或取消一项标记][web68] | 已覆盖 | 切换单个标记后可确认提交。 [实现][app-Ceph-96] |
| H75 | [一次应用多项标记修改][web68] | 已覆盖 | 仅打包变化项，一次请求保存多项修改。 [实现][app-Ceph-98] |
| H76 | [在单节点或整个集群滚动重启 OSD][web69] | 已覆盖 | 选择节点或整个集群进行 OSD 滚动重启。 [实现][app-Rolling-54] |
| H77 | [筛选版本落后于所在节点的 OSD 进行重启][web70] | 已覆盖 | 支持筛选运行版本与宿主安装版本不一致的 OSD，最终由服务端判定。 [实现][app-model-55] |
| H78 | [预览受影响 OSD 数量与预计时长][web71] | 已覆盖 | 显示服务数量、受影响设备与粗略时长，按每个服务约 2 分钟估算。 [实现][app-Rolling-61] |
| H79 | [查看阻止滚动重启的健康检查并处理可强制继续的警告][web72] | 已覆盖 | 按 OSD 重启阻塞检查提示风险，禁止强行覆盖 HEALTH_ERR。 [实现][app-model-50] |

## Ceph 存储池

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H80 | [查看池编号、名称、类型与应用][web73] | 已覆盖 | 列出池编号、名称、类型和应用。 [实现][app-Pools-11] |
| H81 | [查看每池用量、百分比及合计][web74] | 已覆盖 | 每个池显示用量、使用百分比，底部合计已用容量。 [实现][app-Pools-25] |
| H82 | [按名称创建复制池，设置副本和最小副本数][web75] | 已覆盖 | 按名创建复制池，可指定应用、默认副本和最小副本数。 [实现][app-Pools-45] |
| H83 | [采用当前集群的副本默认值][web76] | 已覆盖 | 创建时查询全局副本配置，服务器未设置时回退到默认值。 [实现][app-Pools-36] |
| H84 | [校验副本范围并警告过低的最小副本数][web77] | 已覆盖 | 校验总副本数和最小副本数上下限，低于安全建议时提示风险。 [实现][app-Setup-63] |
| H85 | [根据副本数变化建议最小副本数][web78] | 已覆盖 | 副本数变化时重新建议最小值，仍可在允许范围内修改。 [实现][app-model-32] |
| H86 | [编辑复制池的副本参数][web79] | 已覆盖 | 可修改复制池参数，提交前核对变更值。 [实现][app-Pools-55] |
| H87 | [编辑时重新获取当前池状态][web80] | 已覆盖 | 编辑时重新请求所选池的当前状态。 [实现][app-Pools-36] |
| H88 | [编辑已有纠删码池时锁定副本数和 CRUSH 规则][web81] | 已覆盖 | 纠删码池不允许修改副本数和 CRUSH 规则。 [实现][app-Pools-64] |
| H89 | [查看 CRUSH 规则名与编号][web82] | 已覆盖 | 详情同时显示 CRUSH 规则名称和编号。 [实现][app-Pools-49] |
| H90 | [从当前集群选择可用 CRUSH 规则][web83] | 已覆盖 | 从当前节点加载可用规则，创建时按名称排序并预选首项。 [实现][app-Pools-38] |
| H91 | [指定或修改放置组数量][web84] | 已覆盖 | 可指定或调整 PG 数，范围 1 至 32768。 [实现][app-Pools-69] |
| H92 | [设置 PG 自动调整模式][web85] | 已覆盖 | 可选开启、关闭和仅提醒。 [实现][app-Pools-72] |
| H93 | [查看最优 PG 数与模块依赖提示][web86] | 已覆盖 | 显示最优 PG 数，缺失时提示模块依赖。 [实现][app-Pools-49] |
| H94 | [设置最少 PG 数][web87] | 已覆盖 | 可配置最少 PG 数。 [实现][app-Pools-70] |
| H95 | [按目标比例规划容量][web88] | 已覆盖 | 可填目标比例并提示比目标容量优先。 [实现][app-Pools-74] |
| H96 | [按目标字节数规划容量][web89] | 已覆盖 | 以 GiB 录入，提交时换算为字节。 [实现][app-Pools-75] |
| H97 | [确认池名、销毁池并清理关联的 PVE 存储][web90] | 已覆盖 | 须输入池名确认，可选清理关联的 PVE 存储，执行前有延时。 [实现][app-Pools-79] |

## CephFS 文件系统

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H98 | [查看文件系统名称、数据池和元数据池][web91] | 已覆盖 | 列出文件系统名称与对应的数据池、元数据池。 [实现][app-Ceph-72] |
| H99 | [创建前确认有待机 MDS][web92] | 已覆盖 | 检测待机 MDS 后开放创建入口，执行前再次确认。 [实现][app-Ceph-23] |
| H100 | [按名称与 PG 数创建文件系统][web93] | 已覆盖 | 按名称创建，支持 8 至 32768 个 PG，可选同时注册 PVE 存储。 [实现][app-Ceph-58] |

[web1]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/CephInstall.js
[web2]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/CephInstallWizard.js#L90-L159
[web3]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/CephInstallWizard.js#L300-L416
[web4]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/CephInstallWizard.js#L428-L547
[web5]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/CephInstallWizard.js#L550-L658
[web6]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/CephInstallWizard.js#L590-L659
[web7]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/CephInstallWizard.js#L637-L681
[web8]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Status.js#L576-L586
[web9]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Status.js#L576-L598
[web10]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Status.js
[web11]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Status.js#L193-L370
[web12]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Status.js#L19-L66
[web13]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/HealthMute.js
[web14]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Status.js#L67-L103
[web15]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Status.js#L589-L634
[web16]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Services.js
[web17]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/StatusDetail.js
[web18]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Status.js#L508-L525
[web19]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Status.js#L524-L537
[web20]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Status.js#L539-L574
[web21]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Config.js
[web22]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Crush.js
[web23]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Config.js#L1-L75
[web24]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Config.js#L1-L54
[web25]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Log.js
[web26]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/LogView.js#L146-L243
[web27]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Monitor.js
[web28]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/ServiceList.js#L659-L749
[web29]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/ServiceList.js#L1-L99
[web30]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/ServiceList.js#L33-L82
[web31]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/ServiceList.js#L540-L573
[web32]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/ServiceList.js#L220-L259
[web33]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/ServiceList.js#L584-L646
[web34]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/ServiceList.js#L609-L645
[web35]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/ServiceList.js#L106-L175
[web36]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/ServiceList.js#L258-L284
[web37]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/ServiceList.js#L297-L522
[web38]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/ServiceList.js#L320-L428
[web39]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L775-L824
[web40]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L1231-L1292
[web41]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L1154-L1176
[web42]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L1257-L1285
[web43]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L1299-L1312
[web44]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L1313-L1331
[web45]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L1187-L1194
[web46]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L1339-L1345
[web47]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSDDetails.js#L149-L168
[web48]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSDDetails.js#L169-L180
[web49]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSDDetails.js#L183-L217
[web50]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSDDetails.js#L219-L242
[web51]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSDDetails.js#L243-L252
[web52]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSDDetails.js#L261-L291
[web53]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L56-L65
[web54]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L97-L102
[web55]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L21-L39
[web56]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L67-L96
[web57]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L121-L150
[web58]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L152-L163
[web59]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L1398-L1428
[web60]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L1057-L1089
[web61]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L832-L848
[web62]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L1457-L1462
[web63]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L859-L875
[web64]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L1473-L1481
[web65]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L915-L969
[web66]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L171-L186
[web67]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L271-L288
[web68]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L246-L257
[web69]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L675-L704
[web70]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L436-L489
[web71]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L373-L434
[web72]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/OSD.js#L492-L550
[web73]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L315-L346
[web74]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L428-L441
[web75]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L56-L117
[web76]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L491-L525
[web77]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L120-L158
[web78]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L17-L29
[web79]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L268-L281
[web80]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L247-L281
[web81]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L467-L482
[web82]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L420-L426
[web83]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L601-L638
[web84]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L173-L182
[web85]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L88-L102
[web86]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L364-L377
[web87]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L220-L231
[web88]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L184-L201
[web89]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L202-L219
[web90]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Pool.js#L538-L562
[web91]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/FS.js#L170-L189
[web92]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/FS.js#L193-L212
[web93]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/FS.js#L15-L55
[app-model-8]: ../../src/ceph/model.ts
[app-Setup-30]: ../../src/ceph/Setup.tsx
[app-Setup-41]: ../../src/ceph/Setup.tsx
[app-Setup-15]: ../../src/ceph/Setup.tsx
[app-Setup-72]: ../../src/ceph/Setup.tsx
[app-Setup-55]: ../../src/ceph/Setup.tsx
[app-Setup-74]: ../../src/ceph/Setup.tsx
[app-Status-109]: ../../src/ceph/Status.tsx
[app-Status-110]: ../../src/ceph/Status.tsx
[app-Status-123]: ../../src/ceph/Status.tsx
[app-Status-22]: ../../src/ceph/Status.tsx
[app-Status-11]: ../../src/ceph/Status.tsx
[app-Status-42]: ../../src/ceph/Status.tsx
[app-Status-117]: ../../src/ceph/Status.tsx
[app-Status-96]: ../../src/ceph/Status.tsx
[app-Status-83]: ../../src/ceph/Status.tsx
[app-Status-137]: ../../src/ceph/Status.tsx
[app-Status-101]: ../../src/ceph/Status.tsx
[app-Status-118]: ../../src/ceph/Status.tsx
[app-model-36]: ../../src/ceph/model.ts
[app-Status-127]: ../../src/ceph/Status.tsx
[app-Status-68]: ../../src/ceph/Status.tsx
[app-Status-56]: ../../src/ceph/Status.tsx
[app-Status-75]: ../../src/ceph/Status.tsx
[app-Ceph-116]: ../../src/Ceph.tsx
[app-Ceph-119]: ../../src/Ceph.tsx
[app-Ceph-121]: ../../src/Ceph.tsx
[app-Log-27]: ../../src/ceph/Log.tsx
[app-Log-12]: ../../src/ceph/Log.tsx
[app-Ceph-38]: ../../src/Ceph.tsx
[app-Ceph-37]: ../../src/Ceph.tsx
[app-Ceph-74]: ../../src/Ceph.tsx
[app-Ceph-57]: ../../src/Ceph.tsx
[app-Ceph-61]: ../../src/Ceph.tsx
[app-Ceph-78]: ../../src/Ceph.tsx
[app-Guard-28]: ../../src/infra/CephGuard.tsx
[app-Ceph-85]: ../../src/Ceph.tsx
[app-Guard-27]: ../../src/infra/CephGuard.tsx
[app-model-25]: ../../src/ceph/model.ts
[app-Ceph-76]: ../../src/Ceph.tsx
[app-Rolling-31]: ../../src/ceph/Rolling.tsx
[app-Rolling-43]: ../../src/ceph/Rolling.tsx
[app-Osds-73]: ../../src/ceph/Osds.tsx
[app-Osds-83]: ../../src/ceph/Osds.tsx
[app-Osds-84]: ../../src/ceph/Osds.tsx
[app-Osds-134]: ../../src/ceph/Osds.tsx
[app-Osds-133]: ../../src/ceph/Osds.tsx
[app-Osds-137]: ../../src/ceph/Osds.tsx
[app-Osds-139]: ../../src/ceph/Osds.tsx
[app-Osds-114]: ../../src/ceph/Osds.tsx
[app-Osds-110]: ../../src/ceph/Osds.tsx
[app-Osds-26]: ../../src/ceph/Osds.tsx
[app-Osds-13]: ../../src/ceph/Osds.tsx
[app-Osds-58]: ../../src/ceph/Osds.tsx
[app-Osds-37]: ../../src/ceph/Osds.tsx
[app-Osds-17]: ../../src/ceph/Osds.tsx
[app-Osds-63]: ../../src/ceph/Osds.tsx
[app-Osds-65]: ../../src/ceph/Osds.tsx
[app-Osds-145]: ../../src/ceph/Osds.tsx
[app-Osds-151]: ../../src/ceph/Osds.tsx
[app-Osds-150]: ../../src/ceph/Osds.tsx
[app-Osds-149]: ../../src/ceph/Osds.tsx
[app-Osds-154]: ../../src/ceph/Osds.tsx
[app-Guard-35]: ../../src/infra/CephGuard.tsx
[app-Guard-53]: ../../src/infra/CephGuard.tsx
[app-Ceph-91]: ../../src/Ceph.tsx
[app-Ceph-96]: ../../src/Ceph.tsx
[app-Ceph-98]: ../../src/Ceph.tsx
[app-Rolling-54]: ../../src/ceph/Rolling.tsx
[app-model-55]: ../../src/ceph/model.ts
[app-Rolling-61]: ../../src/ceph/Rolling.tsx
[app-model-50]: ../../src/ceph/model.ts
[app-Pools-11]: ../../src/ceph/Pools.tsx
[app-Pools-25]: ../../src/ceph/Pools.tsx
[app-Pools-45]: ../../src/ceph/Pools.tsx
[app-Pools-36]: ../../src/ceph/Pools.tsx
[app-Setup-63]: ../../src/ceph/Setup.tsx
[app-model-32]: ../../src/ceph/model.ts
[app-Pools-55]: ../../src/ceph/Pools.tsx
[app-Pools-64]: ../../src/ceph/Pools.tsx
[app-Pools-49]: ../../src/ceph/Pools.tsx
[app-Pools-38]: ../../src/ceph/Pools.tsx
[app-Pools-69]: ../../src/ceph/Pools.tsx
[app-Pools-72]: ../../src/ceph/Pools.tsx
[app-Pools-70]: ../../src/ceph/Pools.tsx
[app-Pools-74]: ../../src/ceph/Pools.tsx
[app-Pools-75]: ../../src/ceph/Pools.tsx
[app-Pools-79]: ../../src/ceph/Pools.tsx
[app-Ceph-72]: ../../src/Ceph.tsx
[app-Ceph-23]: ../../src/Ceph.tsx
[app-Ceph-58]: ../../src/Ceph.tsx
