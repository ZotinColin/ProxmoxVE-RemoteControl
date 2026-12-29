# Ceph 管理功能对照

以 [pve-manager 9.3.1](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/debian/changelog) 的[数据中心菜单](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/Config.js#L89-L117)、[节点 Ceph 菜单](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/Config.js#L427-L503)和 [proxmox-widget-toolkit 5.2.24](https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/debian/changelog) 为基准，对照 [PVE Remote 0.1.3](../../package.json#L3) 的 [Ceph 页面](../../src/Disks.tsx#L154-L180)。共核对 **100 项**，已覆盖 39 项、部分覆盖 20 项、未覆盖 41 项。

- 每行的操作链接到 Web 源码，末列链接到对应的 App 实现或最接近的入口。能在 App 上完成所列操作记为“已覆盖”，缺少部分流程、字段或适用范围记为“部分覆盖”，无对应操作记为“未覆盖”。仅核对源码，未在实机集群执行。演示数据、手工命令和外部浏览器均不计入。
- Web 的数据中心和节点共用[状态组件](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Status.js#L576-L598)，仅将进入方式分开核对。菜单取决于相应范围的 `Sys.Audit`，日志需要 `Sys.Syslog`，[静默告警](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/Status.js#L207-L218)需要数据中心的 `Sys.Modify`。滚动重启、静默及 Cephx 告警说明均以该版本为准，实际可见项也受 Ceph 版本、服务状态和启用的模块影响。
- 安装终端见[控制台与全局交互](console.md) C97。向已有 PVE 存储配置添加 RBD、CephFS 等操作见[存储与 SAN](storage.md) S81–S86。此处只核对 Ceph 侧的池与文件系统。该版 Web [文件系统工具栏](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/FS.js#L160-L189)只有创建入口，App 自带的删除入口不计为对照项。

## 安装与集群初始化

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H01 | [区分未安装、未初始化和其他读取失败][web1] | 部分覆盖 | 状态查询结束且没有健康数据时都显示初始化，无法据此区别软件缺失、未配置或权限错误。 [初始化][app-init] |
| H02 | [检测集群已安装的 Ceph 版本并建议发行版][web2] | 未覆盖 | 没有跨节点版本检查与建议。 [初始化][app-init] |
| H03 | [选择安装版本、软件源并查看预览版提示][web3] | 未覆盖 | 缺版本及企业、免订阅、测试、手动源选项。普通节点 APT 页面无法完成这一步。 [初始化][app-init] |
| H04 | [按安装状态跳过已完成的步骤并重新探测配置][web4] | 未覆盖 | 没有安装向导或按检测结果恢复配置流程。 [初始化][app-init] |
| H05 | [初始化公共网络与集群网络][web5] | 部分覆盖 | 可手填公共网络和可选集群网络并提交初始化，缺含 SDN 的网络选择器。 [初始化][app-init] |
| H06 | [设置默认副本和最小副本数][web6] | 部分覆盖 | 可提交 size 和 min_size，没有 Web 的 2 至 7 副本限制及最小副本数联动校验。 [初始化][app-init] |
| H07 | [初始化后创建首个监视器][web7] | 部分覆盖 | 初始化只提交 init，需要另到监视器页手动创建 MON。 [初始化][app-init] |

## 数据中心与节点共用的集群状态

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H08 | [从数据中心直接读取集群状态][web8] | 部分覆盖 | 能查看同一集群概览，但需有可选节点。App 没有通过 /cluster/ceph/status 独立读取的路径。 [节点选择][app-menu] |
| H09 | [从指定节点查看 Ceph 集群状态][web9] | 已覆盖 | 高级管理中可选节点。Web 每 5 秒刷新状态，App 每 30 秒刷新。 [节点选择][app-menu] |
| H10 | [查看总体健康、检查代码、摘要与严重程度][web10] | 已覆盖 | 展示健康状态和告警行，支持手动刷新。 [集群状态][app-status] |
| H11 | [展开健康问题详情并复制文本][web11] | 未覆盖 | 只有摘要，无 detail 明细及复制动作。 [集群状态][app-status] |
| H12 | [查看特定 Cephx 迁移告警的解释与文档链接][web12] | 未覆盖 | 没有针对这些检查项的引导，Web 仅在相应告警出现时提供。 [集群状态][app-status] |
| H13 | [按时长静默健康检查并选择是否持续静默][web13] | 未覆盖 | 无 TTL、自定义时长或 sticky 操作。 [集群状态][app-status] |
| H14 | [识别已静默的检查并恢复提醒][web14] | 未覆盖 | 没有静默标识或取消静默操作。 [集群状态][app-status] |
| H15 | [查看整个集群的最新安装版本][web15] | 未覆盖 | 未获取集群版本元数据。单个服务版本在服务清单查看。 [集群状态][app-status] |
| H16 | [汇总 MON、MGR 和 MDS 服务状态][web16] | 部分覆盖 | 概览列出仲裁监视器和活动管理器，全部服务需分开浏览，未汇总待机与停止服务。 [集群状态][app-status] |
| H17 | [交叉统计 OSD 在线和参与分布情况][web17] | 部分覆盖 | 有总量、在线数和参与数，缺 up/down 与 in/out 交叉计数。 [集群状态][app-status] |
| H18 | [识别版本过旧或缺失元数据的 OSD][web17] | 未覆盖 | 没有过旧 OSD 与 Ghost OSD 清单。 [集群状态][app-status] |
| H19 | [按原始状态查看 PG 数量][web17] | 已覆盖 | 显示 PG 总数及每种状态组合的数量。 [集群状态][app-status] |
| H20 | [按最严重状态分类汇总 PG][web17] | 未覆盖 | 未汇总未知、干净、忙碌、警告和严重异常组。 [集群状态][app-status] |
| H21 | [查看已用和总容量][web18] | 已覆盖 | 显示集群已用及总字节数。 [集群状态][app-status] |
| H22 | [查看读写吞吐及变化趋势][web19] | 部分覆盖 | 可读当前读写速率，缺实时折线。 [集群状态][app-status] |
| H23 | [查看读写 IOPS][web19] | 未覆盖 | 缺每秒读写次数与趋势。 [集群状态][app-status] |
| H24 | [跟踪恢复和再平衡进度][web20] | 未覆盖 | 无恢复速率、百分比、剩余时间和进度图，Web 仅在存在相关对象时显示。 [集群状态][app-status] |

## 配置与日志

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H25 | [查看 ceph.conf 原文][web21] | 已覆盖 | 配置页提供文本视图。 [配置][app-config] |
| H26 | [查看 CRUSH Map 原文][web22] | 已覆盖 | 可切换 CRUSH 标签读取文本。 [配置][app-config] |
| H27 | [查看配置数据库的作用域、掩码、键和值][web23] | 已覆盖 | 有配置数据库列表和本地参数搜索。 [配置][app-config] |
| H28 | [显示配置级别及能否运行时更新][web24] | 未覆盖 | 未显示 level 与 can_update_at_runtime。Web 默认隐藏这两列。 [配置][app-config] |
| H29 | [阅读 Ceph 日志][web25] | 已覆盖 | 能选择 100、300 或 1000 条，支持关键词筛选与手动刷新。 [日志][app-log] |
| H30 | [滚动调取历史日志及跟随更新][web26] | 未覆盖 | 未按滚动位置请求新窗口，也未在前台持续追加日志。 [日志][app-log] |

## 监视器、管理器和元数据服务

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H31 | [列出 MON 和 MGR 的主机、地址与运行状态][web27] | 已覆盖 | 监视器和管理器各有独立列表。 [清单][app-list] |
| H32 | [核对每个 MON 是否参与仲裁][web27] | 部分覆盖 | 概览列出 quorum_names，监视器表没有单独的仲裁列。 [集群状态][app-status] |
| H33 | [列出 MDS 及其服务的文件系统][web28] | 已覆盖 | 可查看 MDS 名称、主机、状态、地址和 fs_name。 [清单][app-list] |
| H34 | [指定主机创建 MON 或 MGR][web29] | 已覆盖 | 在上级选择节点后创建对应服务，名称默认使用节点名。 [守护进程与文件系统][app-service] |
| H35 | [指定 MDS ID 并在同一节点创建多个服务][web30] | 已覆盖 | 创建 MDS 可自定 ID，按 Web 校验首尾字符并支持同一节点的不同 ID。 [守护进程][app-service] |
| H36 | [启动、停止和重启单个服务][web31] | 已覆盖 | 可对所选主机的 MON、MGR 或 MDS 发出相应操作。 [守护进程与文件系统][app-service] |
| H37 | [停止 MON 或 MDS 前获取 Ceph 的安全判断][web32] | 已覆盖 | 停止 MON 或 MDS 前查询 cmd-safety，显示风险原因，确认提交时复查。 [安全检查][app-guard] |
| H38 | [销毁选定的守护进程][web33] | 已覆盖 | 支持输入名称确认后移除服务实例。 [守护进程与文件系统][app-service] |
| H39 | [销毁 MON 前查看集群影响][web34] | 已覆盖 | 销毁前查询 MON 的 ok-to-rm 结果，显示风险并要求输入实例名称，提交时复查。 [安全检查][app-guard] |
| H40 | [检查守护进程版本是否落后于节点或集群][web35] | 部分覆盖 | 可读单个服务版本，未对比节点安装版本或标出混用版本。 [守护进程与文件系统][app-service] |
| H41 | [按守护进程直接查看系统日志][web36] | 未覆盖 | 没有将服务实例转换为对应系统单元并打开日志的按钮。 [守护进程与文件系统][app-service] |
| H42 | [按服务类型在集群滚动重启][web37] | 未覆盖 | 只支持单个服务，缺批量任务、重启顺序与预计时长。 [守护进程与文件系统][app-service] |
| H43 | [检查服务滚动重启的阻塞原因并处理允许覆盖的警告][web38] | 未覆盖 | 无健康门槛与针对可覆盖警告的确认流程。 [守护进程与文件系统][app-service] |

## OSD 拓扑、容量与设备详情

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H44 | [按 CRUSH 拓扑展开和收起主机及下级设备][web39] | 部分覆盖 | 仅保留 OSD 行与直接父级名称，无法查看多级故障域。 [OSD 列表][app-osd] |
| H45 | [查看 OSD 名称、设备类别和 up/down、in/out 状态][web40] | 已覆盖 | 列表显示名称、父级、设备类别及两组状态，支持手动刷新。 [OSD 列表][app-osd] |
| H46 | [对比 OSD 与节点安装版本并标记差异][web41] | 未覆盖 | 未读取返回的 versions 或显示 OSD 版本。 [OSD 列表][app-osd] |
| H47 | [对照 OSD 类型、BlueStore、DB、WAL 设备][web42] | 部分覆盖 | 详情逐个显示设备，但缺主列表中的跨 OSD 类型与设备对照列。 [OSD 详情][app-info] |
| H48 | [查看 CRUSH 权重与 reweight][web43] | 已覆盖 | 两种权重在详情中分列显示。 [OSD 详情][app-info] |
| H49 | [查看单个 OSD 总容量与使用率][web44] | 部分覆盖 | 展示已用和总字节数，缺百分比。 [OSD 详情][app-info] |
| H50 | [对照 Apply 与 Commit 延迟][web45] | 部分覆盖 | 仅显示提交延迟，缺应用延迟。 [OSD 详情][app-info] |
| H51 | [查看单个 OSD 的放置组数][web46] | 已覆盖 | 详情显示 pgs。 [OSD 详情][app-info] |
| H52 | [核查数据路径、对象存储引擎和加密状态][web47] | 未覆盖 | 读取了 metadata，但未展示 osd 中的这些字段。 [OSD 详情][app-info] |
| H53 | [查看 OSD 进程 PID 与 PSS 内存用量][web48] | 未覆盖 | 未呈现进程信息。 [OSD 详情][app-info] |
| H54 | [查看客户端、集群及两侧心跳地址与端口][web49] | 未覆盖 | 无 OSD 网络详情。 [OSD 详情][app-info] |
| H55 | [查看设备名称、类型、物理设备与大小][web50] | 已覆盖 | 按 metadata 的 devices 列表展示四项。 [OSD 详情][app-info] |
| H56 | [显示设备节点和 Discard 支持情况][web51] | 未覆盖 | 无 dev_node 与 support_discard，Web 默认隐藏这两列。 [OSD 详情][app-info] |
| H57 | [点选设备查看逻辑卷及卷组][web52] | 未覆盖 | 缺创建时间、LV 名称、路径、UUID 与 VG 名称。 [OSD 详情][app-info] |

## OSD 创建、运行与销毁

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H58 | [选择未使用的磁盘创建 OSD][web53] | 已覆盖 | 列出可用磁盘，确认后提交选中设备。 [创建设备][app-disks] |
| H59 | [选择未使用的分区创建 OSD][web53] | 未覆盖 | 设备请求没有启用包含分区的选项。 [创建设备][app-disks] |
| H60 | [创建加密 OSD][web54] | 已覆盖 | 创建页可勾选加密并提交 encrypted。 [创建设备][app-disks] |
| H61 | [指定 CRUSH 设备类别或复用自定义类别][web55] | 未覆盖 | 没有 HDD、SSD、NVMe 或自定义类别选择，只能依赖自动检测。 [创建设备][app-disks] |
| H62 | [指定独立 DB 设备与容量][web56] | 未覆盖 | 无法选择 DB 盘、分区或填写 GiB。 [创建设备][app-disks] |
| H63 | [指定独立 WAL 设备与容量][web57] | 未覆盖 | 无 WAL 设备和容量字段。 [创建设备][app-disks] |
| H64 | [创建前查看硬件 RAID 兼容性提示和文档][web58] | 未覆盖 | 仅提示写盘风险，未提供该兼容性说明。 [创建设备][app-disks] |
| H65 | [启动、停止或重启单个 OSD][web59] | 已覆盖 | 根据 up 状态显示操作，并向所属主机提交对应服务命令。 [OSD 详情][app-info] |
| H66 | [停止前询问 Ceph 是否可安全停止][web60] | 已覆盖 | 停止前按 OSD ID 读取安全判断，展示警告，确认时再次核对。 [安全检查][app-guard] |
| H67 | [把 OSD 标记为 in 或 out][web61] | 已覆盖 | 通过当前所选节点发送 in 或 out，支持 OSD 所在主机下线时操作。 [OSD 详情][app-info] |
| H68 | [对单个 OSD 执行 Scrub][web62] | 已覆盖 | 校验按钮提交普通校验。 [OSD 详情][app-info] |
| H69 | [确认性能影响并执行 Deep Scrub][web63] | 已覆盖 | 深度校验确认框明确提示读写性能可能下降。 [OSD 详情][app-info] |
| H70 | [销毁处于 down 状态的 OSD][web64] | 已覆盖 | down 时可进入销毁检查。按后端要求先移出分布，等待安全检查通过并输入 OSD 名称后提交。 [安全检查][app-guard] |
| H71 | [销毁前核对限制恢复的全局标记和降级对象][web65] | 已覆盖 | 同时核对 norebalance、norecover、noout 和降级对象数，提示对数据恢复的影响。 [安全检查][app-guard] |
| H72 | [销毁时选择是否清理磁盘][web66] | 已覆盖 | 提供 cleanup 选项并默认勾选，确认框列明清理范围。 [安全检查][app-guard] |

## 全局 OSD 标记与滚动重启

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H73 | [查看全局标记名称、说明和启用状态][web67] | 已覆盖 | 标记页列出全部返回项及状态。 [清单][app-list] |
| H74 | [启用或取消一项标记][web68] | 已覆盖 | 确认后按名称提交新值。 [标记][app-flags] |
| H75 | [一次应用多项标记修改][web68] | 未覆盖 | 只能逐个提交，没有成组修改及应用按钮。 [标记][app-flags] |
| H76 | [在单节点或整个集群滚动重启 OSD][web69] | 未覆盖 | 无节点或集群范围的批量重启入口。 [OSD 列表][app-osd] |
| H77 | [筛选版本落后于所在节点的 OSD 进行重启][web70] | 未覆盖 | 缺按节点对比版本及 only-outdated 选项。 [OSD 列表][app-osd] |
| H78 | [预览受影响 OSD 数量与预计时长][web71] | 未覆盖 | 没有按主机、集群或版本筛选结果计算影响范围。 [OSD 列表][app-osd] |
| H79 | [查看阻止滚动重启的健康检查并处理可强制继续的警告][web72] | 未覆盖 | 未显示 blocks-restart 或 Force。Web 不允许用 Force 覆盖 HEALTH_ERR。 [OSD 列表][app-osd] |

## Ceph 存储池

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H80 | [查看池编号、名称、类型与应用][web73] | 部分覆盖 | 有编号、名称和应用，未显示复制池或纠删码池类型。 [存储池][app-pool] |
| H81 | [查看每池用量、百分比及合计][web74] | 部分覆盖 | 仅显示每池已用字节数。 [清单][app-list] |
| H82 | [按名称创建复制池，设置副本和最小副本数][web75] | 已覆盖 | 创建表单提供 name、size 和 min_size。RBD 应用可选同时注册为 PVE 存储，默认关闭。 [存储池][app-pool] |
| H83 | [采用当前集群的副本默认值][web76] | 未覆盖 | App 初始值固定为 3 和 2，未查询全局默认配置。 [存储池][app-pool] |
| H84 | [校验副本范围并警告过低的最小副本数][web77] | 部分覆盖 | 只校验正数及最小副本数不超过副本数，缺 Web 的范围限制和风险提示。 [存储池][app-pool] |
| H85 | [根据副本数变化建议最小副本数][web78] | 未覆盖 | 两项独立填写，无联动。 [存储池][app-pool] |
| H86 | [编辑复制池的副本参数][web79] | 已覆盖 | 对现有池提交 PUT，确认时提示副本数影响容错能力。 [存储池][app-pool] |
| H87 | [编辑时重新获取当前池状态][web80] | 未覆盖 | 直接用列表行填充表单，没有再读该池的 status。 [存储池][app-pool] |
| H88 | [编辑已有纠删码池时锁定副本数和 CRUSH 规则][web81] | 未覆盖 | 未根据 erasure 类型切换只读字段。 [存储池][app-pool] |
| H89 | [查看 CRUSH 规则名与编号][web82] | 部分覆盖 | 列表有规则名，缺规则 ID。 [清单][app-list] |
| H90 | [从当前集群选择可用 CRUSH 规则][web83] | 部分覆盖 | 支持手动填规则名，未请求规则列表或预选首项。 [存储池][app-pool] |
| H91 | [指定或修改放置组数量][web84] | 已覆盖 | 有 pg_num 输入项，默认 128，未设置 Web 的 32768 上限。 [存储池][app-pool] |
| H92 | [设置 PG 自动调整模式][web85] | 已覆盖 | 支持 on、off 和 warn，App 默认 warn，Web 默认 on。 [存储池][app-pool] |
| H93 | [查看最优 PG 数与模块依赖提示][web86] | 未覆盖 | 无 pg_num_final。Web 未取得该值时会提示需要启用 pg_autoscaler。 [存储池][app-pool] |
| H94 | [设置最少 PG 数][web87] | 未覆盖 | 无 pg_num_min 字段。 [存储池][app-pool] |
| H95 | [按目标比例规划容量][web88] | 未覆盖 | 无 target_size_ratio。 [存储池][app-pool] |
| H96 | [按目标字节数规划容量][web89] | 未覆盖 | 无 target_size。 [存储池][app-pool] |
| H97 | [确认池名、销毁池并清理关联的 PVE 存储][web90] | 部分覆盖 | 支持输入池名后销毁，未像 Web 一样显式提交 remove_storages=1。 [存储池][app-pool] |

## CephFS 文件系统

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| H98 | [查看文件系统名称、数据池和元数据池][web91] | 已覆盖 | 列表显示名称，点入后可核对两个池。 [守护进程与文件系统][app-service] |
| H99 | [创建前确认有待机 MDS][web92] | 已覆盖 | 检测 up:standby 的 MDS，未就绪时提供元数据服务入口。 [清单][app-list] |
| H100 | [按名称与 PG 数创建文件系统][web93] | 已覆盖 | 提交名称和 8 至 32768 的 PG 数，支持同时注册为 PVE 存储，默认勾选。 [文件系统][app-service] |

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
[app-init]: ../../src/Disks.tsx#L204-L215
[app-menu]: ../../src/Extensions.tsx#L14-L23
[app-status]: ../../src/Disks.tsx#L187-L209
[app-config]: ../../src/Disks.tsx#L284-L295
[app-log]: ../../src/infra/shared.tsx#L134-L158
[app-list]: ../../src/Disks.tsx#L155-L185
[app-service]: ../../src/Disks.tsx#L236-L270
[app-osd]: ../../src/Disks.tsx#L297-L311
[app-info]: ../../src/Disks.tsx#L313-L340
[app-disks]: ../../src/Disks.tsx#L106-L153
[app-flags]: ../../src/Disks.tsx#L272-L282
[app-pool]: ../../src/Disks.tsx#L211-L234
[app-guard]: ../../src/infra/CephGuard.tsx
