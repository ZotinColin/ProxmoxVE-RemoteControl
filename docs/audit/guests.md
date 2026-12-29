# 虚拟机与容器功能对照

以 [pve-manager 9.3.1](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/debian/changelog#L1) 的 [QEMU](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js) 和 [LXC](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js) 桌面前台为基准，对照 [PVE Remote 0.1.2](../../package.json#L3) 的页面、表单与请求。共核对 **246 项**，已覆盖 89 项、部分覆盖 97 项、未覆盖 60 项。VM 指 QEMU 虚拟机，CT 指 LXC 容器。

- Web 操作链接到固定提交，末列链接到 App 对应实现或最接近的入口。常用入口包括[创建](../../src/main.tsx#L157)、[实例详情](../../src/guest/index.tsx#L15)、[实例配置](../../src/guest/hardware.tsx#L51)和[存储内容](../../src/infra/Storage.tsx#L44)。控制台和 QEMU Monitor 见[控制台与全局交互](console.md)，集群级菜单见[数据中心](datacenter.md)。
- 创建向导和实例建好后的编辑分开核对。能在 App 完成所列操作记为“已覆盖”。字段、对象或流程受限，或需通过[其他配置 → 设置参数](../../src/guest/hardware.tsx#L114)手填原始配置，记为“部分覆盖”。缺少操作入口，或通用参数无法完成独立动作，记为“未覆盖”。演示模式、外部浏览器和终端命令均不计入。
- 本表为源码核对，未在实际集群执行。较早版本的 PVE 可能没有表中的新选项。会话权限、节点架构和版本、运行状态、Guest Agent、HA、存储类型及 Proxmox Backup Server（PBS）能力也会影响入口。

## 创建入口与通用设置

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G01 | [创建 VM 或 CT 时选择节点][web1] [CreateWizard][web2] | 已覆盖 | 在概览或资源页点加号，可指定在线节点。节点资源页也可进入创建。 [资源选择][app1] |
| G02 | [分配下一个空闲 ID][web3] | 已覆盖 | 从集群获取建议 ID，并允许手动修改。 [资源选择][app2] |
| G03 | [核验手填 ID 的占用状态][web4] | 部分覆盖 | 检查范围及当前可见资源，不逐次请求服务器验证隐藏资源和其他冲突。 [资源选择][app2] |
| G04 | [设置名称或主机名][web5] [CreateWizard][web6] | 部分覆盖 | 两种创建表单都要求填写。Web 允许留空。 [创建或恢复][app3] |
| G05 | [创建时加入资源池][web7] [CreateWizard][web8] | 未覆盖 | 创建表单没有资源池字段。 [创建或恢复][app4] |
| G06 | [创建时纳入 HA][web9] [CreateWizard][web10] | 未覆盖 | 没有随创建提交的 HA 选项。可在创建后到管理页添加 HA 资源。 [创建或恢复][app4] |
| G07 | [创建时设置标签][web11] [CreateWizard][web12] | 未覆盖 | 仅能在创建后的基本选项中修改。 [创建或恢复][app4] |
| G08 | [创建后立即启动][web13] [CreateWizard][web14] | 已覆盖 | VM、CT 均提供独立复选框。 [创建或恢复][app5] |
| G09 | [提交前复核完整配置][web15] [CreateWizard][web16] | 部分覆盖 | 确认框有节点、ID、名称、核数、内存和磁盘，缺少逐项参数清单。 [创建或恢复][app6] |

## QEMU 创建向导与导入

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G10 | [设置随节点启动][web17] | 已覆盖 | 创建表单的“随节点启动”可勾选。 [创建或恢复][app5] |
| G11 | [指定启停次序、启动延时、关机超时][web18] | 未覆盖 | 创建表单无此组字段，需事后修改 startup。 [创建或恢复][app5] |
| G12 | [选择 vCPU 架构并联动固件、磁盘总线][web19] [Architecture][web20] | 未覆盖 | 未提供 x86_64、aarch64 选择及跨架构联动。 [请求参数][app7] |
| G13 | [选择系统类别与版本][web21] | 部分覆盖 | 仅 Linux、Windows 10、Windows 11、其他，缺少完整版本表。 [创建或恢复][app8] |
| G14 | [安装时挂载 ISO 或不使用介质][web22] | 已覆盖 | 支持按存储列出镜像，另有“暂不挂载”。 [创建或恢复][app9] |
| G15 | [安装时使用宿主物理光驱][web23] | 未覆盖 | 安装介质只有镜像和不挂载。 [创建或恢复][app9] |
| G16 | [Windows 同时挂载 VirtIO 驱动 ISO][web24] | 未覆盖 | 仅能选择一份安装镜像。 [创建或恢复][app8] |
| G17 | [创建时选择显卡][web25] | 未覆盖 | 系统区域没有显卡选项。 [创建或恢复][app8] |
| G18 | [创建时选择机型、BIOS][web26] | 部分覆盖 | Windows 11 自动设置 q35 与 OVMF，其他系统随默认值，没有独立选择器。 [请求参数][app10] |
| G19 | [创建时添加 EFI 盘][web27] [HDEfi][web28] | 部分覆盖 | Windows 11 随主盘创建并预置密钥，不能单选存储或更改预置策略。 [请求参数][app10] |
| G20 | [创建时添加 TPM 状态盘][web29] [HDTPM][web30] | 部分覆盖 | Windows 11 固定 2.0，无法选择版本及独立存储。 [请求参数][app10] |
| G21 | [选择 SCSI 控制器][web31] | 部分覆盖 | SCSI 总线固定 virtio-scsi-single，缺少其他控制器。 [请求参数][app10] |
| G22 | [创建时启用 QEMU Guest Agent][web32] | 已覆盖 | 有独立开关。 [创建或恢复][app11] |
| G23 | [设置首块磁盘、总线与槽位][web33] | 部分覆盖 | 能选存储、容量、SCSI、SATA、VirtIO，默认使用编号 0，无 IDE 或槽位选择。 [创建或恢复][app12] |
| G24 | [创建时增减多块磁盘][web34] [MultiDiskEdit][web35] | 未覆盖 | 创建参数固定一块主盘，后续才可添加。 [请求参数][app13] |
| G25 | [创建时从现有镜像导入磁盘][web34] [HDEdit][web36] | 未覆盖 | 仅新建空盘。 [创建或恢复][app12] |
| G26 | [创建时选择卷格式或既有磁盘镜像][web37] | 未覆盖 | 只提交存储与容量，没有按后端选择格式或镜像。 [请求参数][app14] |
| G27 | [创建时设置磁盘缓存、Discard、异步 I/O、IO 线程][web38] | 未覆盖 | 无磁盘高级页。 [创建或恢复][app12] |
| G28 | [创建时设置 SSD 模拟、只读、备份、复制策略][web39] | 未覆盖 | 无每盘选项。 [创建或恢复][app12] |
| G29 | [创建时设置吞吐、IOPS、突发上限][web40] | 未覆盖 | 无带宽页。 [创建或恢复][app12] |
| G30 | [创建时设置 CPU 拓扑与型号][web41] | 部分覆盖 | 能指定核心数，型号限三项，缺插槽、总核数预览、宿主与自定义型号列表。 [创建或恢复][app15] |
| G31 | [创建时设置 vCPU、限制、权重、绑核、NUMA、标志][web42] | 未覆盖 | 无 CPU 高级字段。 [创建或恢复][app15] |
| G32 | [创建时分配内存][web43] | 已覆盖 | 可填 MiB。 [创建或恢复][app15] |
| G33 | [创建时配置气球、内存份额和 KSM][web44] | 未覆盖 | 仅内存总量。 [创建或恢复][app15] |
| G34 | [创建时选择网桥、VLAN 与网卡防火墙][web45] | 已覆盖 | 可选网桥和 VLAN，防火墙默认勾选。 [创建或恢复][app16] |
| G35 | [创建时指定网卡型号、MAC 地址][web46] | 部分覆盖 | 可选 VirtIO、E1000、RTL8139，MAC 自动分配。 [创建或恢复][app17] |
| G36 | [创建时不添加网卡][web47] | 未覆盖 | 固定生成 net0。 [请求参数][app18] |
| G37 | [创建时设置断开、MTU、限速与多队列][web48] [NetworkEdit][web49] | 未覆盖 | 无相关字段。 [创建或恢复][app16] |
| G38 | [从 ESXi 或 OVF、OVA 导入整机][web50] [GuestImport][web51] | 未覆盖 | 存储页能列出导入内容，无读取导入元数据、预填系统配置及告警的向导。 [存储内容][app19] |
| G39 | [导入时映射磁盘、光驱、网卡][web52] | 未覆盖 | 无逐设备选择、存储转换、ISO 重新挂载与网桥映射。 [存储内容][app19] |
| G40 | [指定 OVA 工作存储或使用在线导入][web53] | 未覆盖 | 缺少对应导入流程，Web 依来源格式决定可用项。 [存储内容][app19] |

## LXC 创建向导

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G41 | [创建无特权容器并控制嵌套][web54] | 已覆盖 | 两个开关分别控制无特权与 nesting。 [创建或恢复][app3] |
| G42 | [设置并确认 root 密码][web55] | 部分覆盖 | 可填密码，缺少再次输入核对。 [创建或恢复][app20] |
| G43 | [使用 SSH 公钥创建容器][web56] | 部分覆盖 | 可以粘贴多行，但仍强制输入密码。Web 允许提供公钥后省略密码。App 未逐行验证公钥格式。 [创建或恢复][app21] |
| G44 | [从文件加载 SSH 公钥][web57] | 未覆盖 | 没有文件选择入口。 [创建或恢复][app21] |
| G45 | [选择模板存储与模板文件][web58] | 已覆盖 | 按 vztmpl 类型加载。 [资源选择][app22] |
| G46 | [指定根卷存储与容量][web59] | 已覆盖 | 以 rootfs 创建。 [请求参数][app23] |
| G47 | [创建时添加额外挂载点][web60] | 未覆盖 | 仅根卷，挂载点需创建后添加。 [创建或恢复][app12] |
| G48 | [创建时设置根卷配额、挂载参数、ACL 等][web61] | 未覆盖 | 没有挂载高级页，具体可用项与卷类型、容器权限有关。 [创建或恢复][app12] |
| G49 | [创建时设 CPU 核数、限额和权重][web62] | 部分覆盖 | 只能指定正整数核数，缺不限核心、限额、权重。 [创建或恢复][app15] |
| G50 | [创建时设置内存与交换空间][web63] | 已覆盖 | 支持 MiB 数值，交换空间可为零。 [创建或恢复][app15] |
| G51 | [创建时设置网桥、VLAN、防火墙][web64] | 已覆盖 | 三项均可配置。 [创建或恢复][app16] |
| G52 | [创建时自定义接口名和 MAC 地址][web65] | 未覆盖 | 固定 eth0，MAC 自动分配。 [请求参数][app24] |
| G53 | [创建时设置 IPv4 DHCP 或静态地址][web66] | 已覆盖 | 支持 CIDR 与可选网关。 [创建或恢复][app25] |
| G54 | [创建时配置 IPv6 静态、DHCP 或 SLAAC][web67] | 未覆盖 | 只有 IPv4，IPv6 需后改。 [创建或恢复][app25] |
| G55 | [创建时指定断开、MTU、限速和宿主托管][web68] | 未覆盖 | 无相关控件。 [创建或恢复][app16] |
| G56 | [创建时设置 DNS 与搜索域][web69] [DNS][web70] | 未覆盖 | 只在已创建容器的配置中提供。 [创建或恢复][app16] |

## 概览、权限与电源

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G57 | [查看节点、ID、状态、锁、运行时长][web71] | 已覆盖 | 实例概览轮询状态，锁存在时显示原因。 [实例详情][app26] |
| G58 | [查看即时 CPU、内存、磁盘容量][web72] | 已覆盖 | 概览含核数、内存使用量和容量。 [实例详情][app27] |
| G59 | [查看 VM 宿主实际内存占用][web73] | 未覆盖 | 未展示 memhost。 [实例详情][app28] |
| G60 | [查看 CT 即时交换空间占用][web74] | 未覆盖 | 配置中的 swap 只有上限。 [实例详情][app28] |
| G61 | [在概览查看 HA 状态][web75] | 部分覆盖 | 需跳转管理页的高可用状态列表。 [任务配置][app29] |
| G62 | [查看实例唯一身份、注册时间并复制标识][web76] | 未覆盖 | 基线的身份面板没有对应入口，VMID 不能替代唯一身份。 [实例详情][app30] |
| G63 | [查看运行时网络接口与地址][web77] | 部分覆盖 | VM 通过 Agent、CT 通过 interfaces 查看名称和 IP，缺运行时 MAC 列。 [实例详情][app31] |
| G64 | [查看、编辑实例备注][web78] | 已覆盖 | 概览展示备注，在配置的基本选项中修改。 [配置][app32] |
| G65 | [管理实例标签][web79] [Config][web80] | 部分覆盖 | 支持分号分隔的文本编辑，缺页头就地选择和标签建议。 [配置][app33] |
| G66 | [查看 CPU 历史与切换时间范围][web81] | 已覆盖 | 概览支持小时、天、周、月、年。 [图表][app34] |
| G67 | [查看内存历史][web82] | 部分覆盖 | 只有已用量，缺总量和 VM 宿主内存曲线。 [图表][app34] |
| G68 | [比较网络收发及磁盘读写历史][web83] | 部分覆盖 | 可以分别切换四项，不能同图对比。 [图表][app34] |
| G69 | [查看 CPU、I/O、内存压力停顿图][web84] | 未覆盖 | 没有 PSI 图表，Web 需要节点提供数据。 [图表][app34] |
| G70 | [查看实例任务历史][web85] [Config][web86] | 部分覆盖 | 全局任务页可搜索 ID，缺上下文中的 VMID 精确预筛。 [任务][app35] |
| G71 | [管理实例 HA 资源][web87] [Config][web88] | 部分覆盖 | 可通过管理页选择实例配置，缺实例菜单直达。 [任务配置][app36] |
| G72 | [按实例查看和管理复制任务][web89] | 部分覆盖 | 管理页能增删改、查看日志和立即安排，需手动输入实例 ID 与任务号。 [任务配置][app37] |
| G73 | [管理实例权限][web90] [Config][web91] | 部分覆盖 | 全局权限可按 /vms/ID 授权和撤销，没有实例权限专页。 [权限][app38] |
| G74 | [防火墙规则与选项][web92] [Config][web93] | 部分覆盖 | 实例概览直达规则、排序和选项，缺 Web 的别名与集合引用选择器。 [防火墙][app39] |
| G75 | [维护实例防火墙别名和 IP 集合][web94] [Config][web95] | 已覆盖 | 有别名、集合及成员入口。 [防火墙][app40] |
| G76 | [查看防火墙日志][web96] [Config][web97] | 部分覆盖 | 能选行数、按文本过滤，缺按时间范围查询。 [防火墙][app41] |
| G77 | [按会话权限隐藏或禁用实例操作][web98] [Config][web99] | 未覆盖 | App 会根据运行状态显示操作，未根据会话权限裁剪菜单，提交时由服务器检查权限。 [实例详情][app42] |
| G78 | [从资源树菜单直接启停、拍快照和备份][web100] [CmdMenu][web101] | 部分覆盖 | 资源列表先进入实例详情，再点电源、快照或备份。 [资源列表][app43] |
| G79 | [启动实例][web102] [Config][web99] | 已覆盖 | 已停止实例显示启动按钮。 [实例详情][app44] |
| G80 | [正常关机][web103] [Config][web104] | 已覆盖 | 电源菜单及运行中主按钮均可发起。 [实例详情][app44] |
| G81 | [重启实例][web105] [Config][web106] | 已覆盖 | 更多电源选项提交 reboot。 [实例详情][app44] |
| G82 | [强制停止][web107] [Config][web108] | 已覆盖 | 强制停止前提示断电和数据丢失风险，确认后提交 stop。 [强制停止][g-stop] |
| G83 | [强制停止时覆盖进行中的关机任务][web109] | 已覆盖 | 根据活跃关机任务、归属及 Sys.Modify 权限提供中止选项，HA 实例不开放覆盖。 [强制停止][g-stop] |
| G84 | [强制重置 VM][web110] | 已覆盖 | 更多电源选项含重置和风险确认。 [实例详情][app44] |
| G85 | [暂停 VM][web111] | 已覆盖 | 提交 suspend。 [实例详情][app44] |
| G86 | [恢复 VM][web112] | 已覆盖 | 识别 prelaunch、暂停、挂起及休眠锁，电源主按钮切换为恢复运行。 [实例详情][app45] |
| G87 | [休眠 VM 到磁盘][web113] | 已覆盖 | 运行中的 VM 可在电源菜单选择休眠到磁盘，确认后提交 suspend 和 todisk。 [电源][g-hibernate] |
| G88 | [移除休眠保存状态][web114] | 已覆盖 | 配置页标识休眠保存状态，移除 vmstate 前提示状态将永久丢失。 [配置][app46] |
| G89 | [删除已停止实例并可清理关联任务][web115] | 已覆盖 | 核对磁盘、可选清理关联作业，输入 ID 并确认。执行前复查运行状态、锁、删除保护和配置摘要。 [删除实例][app47] |
| G90 | [删除实例时查找并销毁无引用磁盘][web116] | 已覆盖 | 可勾选扫描已启用存储并删除归属该实例的无引用磁盘，默认关闭。 [删除实例][app47] |

## 已有实例的配置、CPU 与内存

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G91 | [查看并撤销待生效更改][web117] [Resources][web118] | 已覆盖 | 在待生效分组对比旧值和新值，点击提交 revert。 [配置][app48] |
| G92 | [随待生效、权限和运行状态调整设备动作][web119] [Resources][web120] | 部分覆盖 | 待生效独立展示，部分无效的编辑、移除和磁盘操作仍可点。 [配置][app49] |
| G93 | [修改实例名称或主机名][web121] [DNS][web122] | 已覆盖 | 基本选项分别写入 name 或 hostname。 [配置][app32] |
| G94 | [设置随节点启动][web123] [Options][web124] | 已覆盖 | 基本选项有开关。 [配置][app50] |
| G95 | [设置删除保护][web125] [Options][web126] | 已覆盖 | 基本选项有开关，关闭已有保护需风险确认。 [配置][app50] |
| G96 | [设置启停顺序、启动延迟与关机超时][web127] | 部分覆盖 | 只能手工输入 startup 组合值。与 VM 引导设备排序是两项设置。 [配置][app51] |
| G97 | [修改 VM 的插槽和每插槽核心数][web41] | 已覆盖 | 可分别填写两个参数。 [配置][app52] |
| G98 | [选择 CPU 型号和额外标志][web128] | 部分覆盖 | 支持手填 cpu 字符串，没有机型列表、标志选择器。 [配置][app53] |
| G99 | [控制在线 vCPU 数及 NUMA][web42] | 部分覆盖 | 需手工配置 vcpus 和 numa。 [配置][app51] |
| G100 | [设置 VM 的 CPU 亲和性][web129] | 部分覆盖 | 只能手填 affinity，未显示所有核心等默认状态。 [配置][app51] |
| G101 | [限定 CT 核心数或取消限制][web130] | 已覆盖 | 留空能移除显式限制。 [配置][app54] |
| G102 | [设置 CPU 上限和调度权重][web131] [ResourceEdit][web62] | 部分覆盖 | 仅通用字段可写 cpulimit、cpuunits，缺范围校验和默认值提示。 [配置][app51] |
| G103 | [修改内存与 CT 交换空间][web43] [ResourceEdit][web63] | 已覆盖 | 支持单独设置 memory 和 swap。 [配置][app55] |
| G104 | [设置气球目标或关闭气球设备][web44] | 已覆盖 | 支持 MiB 数值、设为零禁用、留空还原。 [配置][app56] |
| G105 | [设置内存份额和 KSM][web132] | 部分覆盖 | 需手工配置 shares、allow-ksm。 [配置][app51] |
| G106 | [查看处理器架构及 CT 系统类型][web133] [Options][web134] | 部分覆盖 | 仅列出显式返回的 arch、ostype，缺宿主默认架构解析。 [配置][app57] |
| G107 | [查看已设置的 Hookscript][web135] [Options][web136] | 已覆盖 | 其他配置列出已返回的 hookscript。基线选项页只展示该值。 [配置][app57] |

## QEMU 固件、外设与启动

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G108 | [启用、禁用和排序引导设备][web137] | 已覆盖 | 配置中的启动顺序支持勾选和上下移动，过滤 Cloud-Init 盘和 SPICE USB。 [启动和直通][app58] |
| G109 | [检查引导风险][web138] | 部分覆盖 | 空顺序有警告，缺 OVMF 网络启动所需 RNG 提醒。 [启动和直通][app59] |
| G110 | [切换 BIOS][web139] | 部分覆盖 | 可手填 bios，缺按架构限定的选择器。 [配置][app51] |
| G111 | [设置机型和版本][web140] | 部分覆盖 | 可手填 machine，缺当前有效版本、可选版本查询与兼容提示。 [配置][app51] |
| G112 | [设置虚拟 IOMMU][web141] | 部分覆盖 | 需合并到 machine 字符串，缺架构相关选项。 [配置][app51] |
| G113 | [设置显卡、显存与剪贴板][web142] | 部分覆盖 | 可手填 vga，缺显卡与串口关联校验、剪贴板限制提示。 [配置][app51] |
| G114 | [更改 SCSI 控制器][web143] | 部分覆盖 | 已有配置用 scsihw 文本字段。 [配置][app51] |
| G115 | [添加 EFI 盘及预置密钥][web28] | 部分覆盖 | 可手填 efidisk0，缺 EFI 存储选择和 OVMF 检查。 [配置][app51] |
| G116 | [注册更新的 UEFI 证书][web144] | 未覆盖 | 无专用动作及 BitLocker 提醒。Web 仅在满足密钥和证书条件时启用。 [配置][app60] |
| G117 | [添加 TPM、选择存储与版本][web30] | 部分覆盖 | 需手填 tpmstate0，缺版本与架构约束。 [配置][app51] |
| G118 | [添加映射 USB、设备 ID 或端口直通][web145] | 已覆盖 | 支持节点设备列表、集群映射、按端口绑定和 USB 3.0。 [启动和直通][app61] |
| G119 | [添加 SPICE USB 重定向端口][web146] | 部分覆盖 | 直通页无该选项，需手填 usbN。 [配置][app51] |
| G120 | [添加物理或映射 PCI 设备][web147] | 已覆盖 | 支持地址、映射、全部功能和 q35 的 PCI Express。 [启动和直通][app61] |
| G121 | [设置 MDev、主 GPU、ROM 及厂商设备 ID][web148] | 部分覆盖 | 仅可手工补充 hostpciN 选项，无 MDev 类型查询。 [配置][app51] |
| G122 | [改绑已有 USB 或 PCI 设备][web149] | 部分覆盖 | 点已有项只能改原始配置或移除，不能重新打开设备选择器。 [配置][app62] |
| G123 | [添加串口][web150] | 部分覆盖 | 需手填 serialN，无可用端口选择。 [配置][app51] |
| G124 | [添加声卡和音频后端][web151] | 部分覆盖 | 需手填 audio0，无声卡类型或后端列表。 [配置][app51] |
| G125 | [设置 VirtIO RNG][web152] | 部分覆盖 | 需手填 rng0，缺熵源、限额和周期控件。 [配置][app51] |
| G126 | [配置 Virtiofs 共享目录][web153] | 部分覆盖 | 需手填 virtiofsN，缺目录映射选择、缓存、扩展属性、ACL 和直接 I/O 控件。 [配置][app51] |

## QEMU 磁盘和光驱、LXC 卷

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G127 | [新增 VM 磁盘][web33] | 部分覆盖 | 可选 SCSI、SATA、VirtIO 及容量、存储，自动分配槽位，缺 IDE、显式槽位和格式选择。 [配置][app63] |
| G128 | [导入磁盘映像到已有 VM][web36] [Browser][web154] | 未覆盖 | 无选择导入源镜像、目标总线和存储的流程，存储页也不提供导入到 VM 的动作。 [配置][app63] |
| G129 | [编辑缓存、Discard、IO 线程与异步 I/O][web38] | 部分覆盖 | 可修改整条磁盘配置，缺独立选项与适用性检查。 [配置][app64] |
| G130 | [编辑 SSD 模拟和只读标记][web39] | 部分覆盖 | 需手填 ssd、ro。 [配置][app64] |
| G131 | [控制某盘是否备份和跳过复制][web155] | 部分覆盖 | 需手填磁盘的备份与复制属性。 [配置][app64] |
| G132 | [设置磁盘读写带宽、IOPS 和突发限制][web40] | 部分覆盖 | 原始参数可改，未按读写与单位分区。 [配置][app64] |
| G133 | [添加虚拟光驱][web22] | 部分覆盖 | 新增需已存在 ISO，使用空闲 IDE 槽位，没有空驱动器、物理光驱和总线选择。 [配置][app63] |
| G134 | [更换或弹出已有光驱的 ISO][web22] | 已覆盖 | 选存储及镜像挂载，或改为无介质。 [配置][app60] |
| G135 | [新增 CT 挂载卷][web156] | 部分覆盖 | 能选存储、容量、路径及备份，自动分配 mp 编号。 [配置][app65] |
| G136 | [修改 CT 挂载路径与备份属性][web157] | 部分覆盖 | 只能编辑整条 mpN。 [配置][app64] |
| G137 | [配置 CT 配额、只读、挂载标志、ACL、复制、保留属性][web61] | 部分覆盖 | 需手填 rootfs 或 mpN，未按根卷、绑定挂载、特权状态调整控件。 [配置][app64] |
| G138 | [CT 挂载点的 UID、GID 透传与区间映射][web158] [IdMapField][web159] | 部分覆盖 | 可改原始值，但没有容器 ID、宿主 ID、范围大小的映射表。 [配置][app64] |
| G139 | [增大 VM 磁盘、CT 根卷和挂载卷][web160] [MPResize][web161] | 部分覆盖 | 可填整数 GiB 并提示不能缩小。Web 还支持三位小数，能否扩容取决于卷类型。 [配置][app66] |
| G140 | [移动使用中的普通磁盘或 CT 卷][web162] [Resources][web163] | 已覆盖 | 可选目标存储，并选择是否保留源卷。 [配置][app67] |
| G141 | [移动 VM 磁盘时转换格式][web164] | 未覆盖 | 只发送目标存储和删除源卷等参数。 [配置][app68] |
| G142 | [移动 EFI 盘、TPM 状态盘或未使用 VM 磁盘][web165] | 未覆盖 | 这些条目不进入磁盘操作分支。Web 要求 TPM 迁移时 VM 停止。 [配置][app69] |
| G143 | [将磁盘或卷改派给另一实例][web166] [Resources][web167] | 未覆盖 | 没有目标实例、目标磁盘或挂载点选择。 [配置][app68] |
| G144 | [分离已挂载磁盘或非根卷][web168] [Resources][web169] | 部分覆盖 | 可通过“移除配置”提交 delete，缺明确的分离提示和转为 unused 的结果说明。 [配置][app70] |
| G145 | [从未使用磁盘重新挂载][web170] [Resources][web171] | 未覆盖 | 没有从 unused 条目选择总线、槽位或挂载路径的操作。 [配置][app70] |
| G146 | [从实例永久删除未使用磁盘][web172] [Resources][web169] | 未覆盖 | 通用移除明确排除 unusedN。存储页删除卷不等同于从实例解除引用。 [配置][app70] |

## VM 与 CT 网卡、DNS

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G147 | [添加 VM 网卡][web46] | 部分覆盖 | 可选网桥、VLAN、网卡防火墙与两种型号，缺全型号、MAC 和高级字段。 [配置][app71] |
| G148 | [添加 CT 网卡][web65] | 部分覆盖 | 自动设置 ethN，支持网桥、VLAN、IPv4 与防火墙，不能同时填写网关及 IPv6。 [配置][app71] |
| G149 | [编辑网桥、VLAN、防火墙][web45] [Network][web64] | 已覆盖 | 可直接选择网桥和修改选项。 [配置][app72] |
| G150 | [编辑速率限制、断开或连接网卡][web48] [Network][web68] | 已覆盖 | 可调整 MB/s 或切换连接状态。 [配置][app73] |
| G151 | [修改网卡型号、接口名或 MAC][web46] [Network][web65] | 部分覆盖 | 需点“编辑原始参数或移除”，没有结构化修改入口。 [配置][app74] |
| G152 | [设置 MTU][web173] [Network][web174] | 部分覆盖 | 仅原始配置，缺随网桥默认值与合法范围提示。 [配置][app74] |
| G153 | [设置 VirtIO 多队列][web175] | 部分覆盖 | 仅原始 queues 参数。 [配置][app74] |
| G154 | [调整 CT 网卡宿主管理模式][web176] | 部分覆盖 | 仅原始 host-managed 参数，依 PVE 版本。 [配置][app74] |
| G155 | [编辑 CT 双栈地址与网关][web66] [Network][web67] | 已覆盖 | 支持 CIDR、DHCP、手动模式、IPv6 auto 和两种网关。 [配置][app75] |
| G156 | [关联显示 CT 实际地址与配置地址][web177] | 部分覆盖 | 概览可查运行时地址，配置页另看网络参数，未按接口合并。 [实例详情][app31] |
| G157 | [移除网卡][web178] [Network][web179] | 已覆盖 | 通过网卡的原始参数页移除配置。 [配置][app74] |
| G158 | [编辑 CT DNS 服务器与搜索域][web70] | 已覆盖 | 配置中的 DNS 页面可填写或清空。 [配置][app76] |

## QEMU 高级选项

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G159 | [更改客体 OS 类型及版本][web180] | 部分覆盖 | 使用 ostype 文本字段，缺类别和版本选择。 [配置][app51] |
| G160 | [切换平板指针设备][web181] | 部分覆盖 | 需手填 tablet。 [配置][app51] |
| G161 | [逐类配置热插拔][web182] | 部分覆盖 | 需手填 hotplug，缺磁盘、网卡、USB、内存和 CPU 的独立开关。 [配置][app51] |
| G162 | [设置 ACPI 支持][web183] | 部分覆盖 | 需手填 acpi。 [配置][app51] |
| G163 | [切换 KVM 硬件虚拟化][web184] | 部分覆盖 | 需手填 kvm。 [配置][app51] |
| G164 | [启动时冻结 CPU][web185] | 部分覆盖 | 需手填 freeze，且概览未识别 prelaunch。 [配置][app51] |
| G165 | [选择 RTC 本地时间和起始日期][web186] | 部分覆盖 | 使用 localtime 与 startdate 文本字段。 [配置][app51] |
| G166 | [编辑 SMBIOS 类型 1 信息][web187] | 部分覆盖 | 需手填 smbios1，缺 UUID、厂商、产品、版本、序列号、SKU、系列等字段。 [配置][app51] |
| G167 | [调整 QEMU Agent 与通道][web188] | 部分覆盖 | 创建时可启用，事后经 agent 字符串修改，缺通道选择。 [配置][app51] |
| G168 | [Agent 的迁移后 TRIM、文件系统冻结、恢复校时][web189] | 部分覆盖 | 需手填 agent 组合值，缺事件开关。 [配置][app51] |
| G169 | [设置 SPICE 目录共享和视频流][web190] | 部分覆盖 | 仅有 spice_enhancements 原始参数。 [配置][app51] |
| G170 | [指定 VM 状态存储][web191] | 部分覆盖 | 仅有 vmstatestorage 原始参数，缺支持该内容类型的存储选择。 [配置][app51] |
| G171 | [设置 AMD SEV 与 SNP 选项][web192] | 部分覆盖 | 需手填 amd-sev，缺调试、密钥共享、SMT、内核哈希和兼容性提示。 [配置][app51] |
| G172 | [设置 Intel TDX 及证明参数][web193] | 部分覆盖 | 需手填 intel-tdx，缺证明、CID、端口和固件提示。 [配置][app51] |

## LXC 高级选项

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G173 | [容器设备直通][web194] | 部分覆盖 | 需手填 devN，缺 /dev 路径、UID、GID、八进制模式和只读控件。USB 与 PCI 直通页仅属于 QEMU。 [配置][app51] |
| G174 | [查看无特权模式][web195] | 部分覆盖 | 仅返回了 unprivileged 配置才显示，概览无状态项。 [配置][app57] |
| G175 | [管理 keyctl、嵌套、NFS、CIFS、FUSE、mknod][web196] | 部分覆盖 | 仅创建时有嵌套开关，其余用 features 字符串，没有特权相关互斥控制。 [配置][app51] |
| G176 | [配置 /dev/console、TTY 数和控制台模式][web197] | 部分覆盖 | 需手填 console、tty、cmode。这里只审计持久化选项。 [配置][app51] |
| G177 | [设置入口命令][web198] | 部分覆盖 | 可手填 entrypoint，缺默认命令和启动失败提示。 [配置][app51] |
| G178 | [维护多项环境变量][web199] | 未覆盖 | 缺键值表和多项分隔符序列化，不能通过独立字段批量编辑。 [配置][app64] |

## Cloud-Init

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G179 | [挂载 Cloud-Init 配置盘][web200] | 部分覆盖 | 支持选存储并自动寻找 IDE 空位，不能指定其他总线与槽位。 [配置][app63] |
| G180 | [设置用户名和新密码][web201] | 已覆盖 | 分别提交 ciuser 与 cipassword，密码留空保留原值。 [配置][app77] |
| G181 | [清除已有 Cloud-Init 密码][web202] | 未覆盖 | 空密码被忽略，通用编辑也排除此字段。 [请求参数][app78] |
| G182 | [设置 DNS 搜索域及名称服务器][web203] | 已覆盖 | 支持填写或清空以继承。 [配置][app79] |
| G183 | [粘贴、修改与清除 SSH 公钥][web204] | 已覆盖 | 支持多行输入并在提交前编码。 [配置][app80] |
| G184 | [从本地文件载入公钥][web205] | 未覆盖 | 未提供文件选择。 [配置][app80] |
| G185 | [控制首次启动升级软件包][web206] | 部分覆盖 | 需手填 ciupgrade。 [配置][app51] |
| G186 | [逐网卡配置 IPv4、IPv6、网关、DHCP 和 SLAAC][web207] [CloudInit][web208] | 部分覆盖 | 只为 net0 提供组合字符串输入，其余需手填 ipconfigN。 [配置][app81] |
| G187 | [重新生成配置盘][web209] | 已覆盖 | 检测到已挂载的配置盘时可按已保存配置重新生成。 [配置][app82] |
| G188 | [没有配置盘时的状态处理][web210] | 部分覆盖 | 显示添加配置盘入口，但未像 Web 一样限制无盘时的编辑。 [配置][app83] |

## 模板和克隆

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G189 | [将停止的实例转换为模板][web211] [Config][web212] | 已覆盖 | 含不可逆提示，成功提交后刷新状态。 [实例详情][app84] |
| G190 | [查看模板摘要][web213] | 部分覆盖 | 可识别模板、节点及磁盘，CPU 和内存需到配置查看，缺 HA 和身份信息。 [实例详情][app85] |
| G191 | [按模板状态调整菜单][web214] [Config][web215] | 已覆盖 | 模板隐藏电源、控制台和快照，突出克隆入口。 [实例详情][app86] |
| G192 | [模板使用完整克隆或链接克隆][web216] | 已覆盖 | 提供两种模式，App 默认完整，Web 默认链接。 [克隆与迁移][app87] |
| G193 | [选择克隆 ID 和名称][web217] | 部分覆盖 | 自动建议 ID，但 App 强制提供新名称或主机名。 [克隆与迁移][app88] |
| G194 | [指定克隆目标节点][web218] | 已覆盖 | 有节点选择和跨节点共享存储提示。 [克隆与迁移][app88] |
| G195 | [从指定快照克隆][web219] | 已覆盖 | 经“快照 → 选中快照 → 克隆”传入快照名。 [快照与备份][app89] |
| G196 | [为完整克隆选择目标存储][web220] | 已覆盖 | 可沿用来源或选择目标节点的可用存储。 [克隆与迁移][app90] |
| G197 | [完整克隆时选择 VM 目标磁盘格式][web221] | 未覆盖 | 未提交 format。 [克隆与迁移][app90] |
| G198 | [在克隆时指定资源池][web222] | 未覆盖 | 无 pool 输入。 [克隆与迁移][app91] |
| G199 | [根据模式和快照检查克隆能力、限制目标节点][web223] | 未覆盖 | 未读取 feature 结果，仅列在线节点并交服务器执行时判断。 [克隆与迁移][app92] |

## 迁移

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G200 | [选择集群内迁移目标][web224] | 已覆盖 | 排除当前节点和离线节点。 [克隆与迁移][app93] |
| G201 | [对关闭的 VM 或 CT 发起离线迁移][web225] | 已覆盖 | 实例停止时提交不带在线或重启标记的迁移任务。 [克隆与迁移][app94] |
| G202 | [对运行中的 VM 发起在线迁移][web226] | 已覆盖 | 自动提交 online。 [克隆与迁移][app95] |
| G203 | [对运行中的 CT 执行重启迁移][web227] | 已覆盖 | 明示停机并在目标重启。 [克隆与迁移][app94] |
| G204 | [迁移 VM 本地磁盘][web228] | 已覆盖 | 逐卷显示容量及耗时提示，自动携带本地磁盘迁移选项。 [迁移预检][app96] |
| G205 | [为在线本地盘选择目标存储][web229] [Migrate][web230] | 已覆盖 | 只在 VM 在线迁移本地盘时选择存储，按普通卷和状态卷筛选目标，也可沿用布局。 [选择存储][app97] [类型筛选][g-volume] |
| G206 | [预检目标可用性、共享存储与映射资源][web231] [Migrate][web232] | 已覆盖 | 选择目标后核对服务器许可节点、存储、本地介质和映射设备，阻止不兼容的迁移，提交前再次检查。 [预检][g-destination] [提交][g-review] |
| G207 | [检查 HA 约束和关联迁移资源][web233] | 已覆盖 | 显示 HA 节点约束、反亲和冲突及随迁资源，存在阻塞时不可提交。 [HA 检查][g-ha] |
| G208 | [检查目标节点的实例身份支持][web234] | 已覆盖 | 目标节点不能保留实例身份时显示当前和所需 PVE 版本并阻止提交。 [版本检查][g-identity] |
| G209 | [选择是否执行配置兼容检查][web235] | 已覆盖 | 配置兼容检查默认启用，用户关闭时提示旧节点可能丢弃配置。 [迁移检查][g-check] |
| G210 | [在许可场景覆盖本地资源检查][web236] | 已覆盖 | 只在 root@pam 账号离线迁移带本地设备的 VM 时显示覆盖选项，保留其他阻塞条件。 [设备检查][g-force] [迁移选项][g-check] |
| G211 | [迁移连接跟踪状态][web237] [Migrate][web238] | 已覆盖 | 检查两端能力后默认启用连接跟踪迁移，节点不支持或手动关闭时提示断连风险。 [能力检查][g-track] [迁移选项][g-check] |

## 快照

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G212 | [查看快照树和当前位置][web239] | 已覆盖 | 按父子关系缩进显示快照树和当前位置，定期刷新运行及快照状态。 [快照树][app98] |
| G213 | [在创建前检查当前配置能否快照][web240] | 已覆盖 | 检查 snapshot 能力，不支持时禁用创建并提示，提交前再次核对。 [能力检查][g-snapshot] [创建快照][app99] |
| G214 | [命名并创建快照][web241] | 已覆盖 | 支持名称、备注和二次确认。 [快照与备份][app99] |
| G215 | [为运行中的 VM 保存内存][web242] | 已覆盖 | 运行中的 VM 默认勾选包含内存，允许取消。 [创建快照][app100] |
| G216 | [无 Agent 且不包含内存时提示一致性风险][web243] | 已覆盖 | 读取当前生效的 Agent 配置，运行中的 VM 未确认启用 Agent 且不含内存时提示文件系统风险。 [一致性检查][g-agent] |
| G217 | [修改快照描述][web244] | 已覆盖 | 可编辑备注并写回快照配置。 [快照与备份][app99] |
| G218 | [查看快照时的完整配置][web245] | 已覆盖 | 从快照操作打开历史配置，按键名排序显示返回值。 [快照配置][app101] |
| G219 | [回滚快照][web246] | 已覆盖 | 提示状态丢失和内存恢复行为，延时确认后核对快照是否仍存在、时间是否变化。 [回滚][app102] |
| G220 | [删除快照][web247] | 已覆盖 | 确认永久删除还原点后复查快照存在性、创建时间及执行状态。 [删除快照][app103] |

## 单实例备份与恢复

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G221 | [切换备份存储，查看当前实例备份][web248] | 已覆盖 | 列表按 VMID 过滤，展示日期、大小和备注或卷名。 [快照与备份][app104] |
| G222 | [跨 VMID 筛选和搜索备份][web249] | 部分覆盖 | 实例页固定本 ID，需改到存储内容页搜索。 [存储内容][app19] |
| G223 | [检查备份格式、保护、PBS 加密及验证状态][web250] | 部分覆盖 | 存储详情显示格式、保护和验证状态，缺 PBS 加密列和实例页的完整字段。 [存储内容][app105] |
| G224 | [立即备份并设置模式与压缩][web251] | 已覆盖 | 支持快照、暂停、停止。非 PBS 可选 ZSTD、LZO、GZIP 或不压缩。 [快照与备份][app106] |
| G225 | [设置备份备注模板][web252] [Utils][web253] | 部分覆盖 | 可编辑默认的 {{guestname}} 模板，仅限单行，未按 Web 规则转义反斜杠与换行。 [快照与备份][app107] |
| G226 | [加载服务器备份默认值和存储保留策略][web254] | 未覆盖 | 未取 vzdump/defaults，初始值由表单给出。 [快照与备份][app106] |
| G227 | [备份后按策略清理旧副本][web255] | 未覆盖 | 单次任务固定发送 remove=false，计划备份另有保留策略。 [快照与备份][app108] |
| G228 | [为本次备份选择通知方式与收件人][web256] | 未覆盖 | 无单次通知模式或邮件字段。 [快照与备份][app108] |
| G229 | [选择 CT 备份至 PBS 的变更检测模式][web257] | 未覆盖 | 无此字段，Web 仅在匹配类型时显示。 [快照与备份][app108] |
| G230 | [立即备份时设置保护][web258] | 未覆盖 | 只能在备份完成后经存储页修改保护。 [快照与备份][app108] |
| G231 | [修改已有备份备注][web259] | 已覆盖 | 在存储内容的“编辑属性”处理。 [存储内容][app109] |
| G232 | [更改已有备份保护][web260] | 已覆盖 | 在存储内容的“编辑属性”处理。 [存储内容][app109] |
| G233 | [删除未受保护的备份][web261] | 已覆盖 | 在存储内容确认删除，已保护时禁用。 [存储内容][app110] |
| G234 | [显示备份内的实例配置][web262] [BackupConfig][web263] | 未覆盖 | 没有提取备份配置的入口。 [存储内容][app111] |
| G235 | [浏览和下载 PBS 备份内的单个文件][web264] | 未覆盖 | 未接入文件树和文件下载。 [存储内容][app112] |
| G236 | [将备份恢复到新 ID][web265] | 已覆盖 | 可从存储或实例备份页进入，指定新 ID 和目标存储。 [创建或恢复][app113] |
| G237 | [覆盖已有实例][web266] [Restore][web267] | 未覆盖 | App 只提供新 ID 模式，不发送 force。 [创建或恢复][app113] |
| G238 | [覆盖时核验和确认客体身份不一致][web268] | 未覆盖 | 缺少已有实例覆盖流程。Web 按备份身份和目标身份是否匹配显示。 [创建或恢复][app113] |
| G239 | [选择 VM 恢复存储][web269] | 部分覆盖 | 支持显式选择一个存储，不支持按备份配置恢复原布局。 [创建或恢复][app114] |
| G240 | [生成新 MAC 地址][web270] | 已覆盖 | 生成选项默认开启，Web 默认关闭。 [创建或恢复][app115] |
| G241 | [恢复后启动][web271] | 已覆盖 | 可勾选，并有静态 IP 冲突提醒。 [创建或恢复][app116] |
| G242 | [限制恢复带宽][web272] | 未覆盖 | 无 bwlimit 字段。 [创建或恢复][app114] |
| G243 | [恢复时加入 HA][web273] | 未覆盖 | 恢复页不提供，可事后管理。 [创建或恢复][app114] |
| G244 | [恢复时变更 CT 特权级别][web274] | 未覆盖 | 只能沿用备份，缺特权与无特权选择。 [创建或恢复][app114] |
| G245 | [从 PBS 在线恢复 VM][web275] | 未覆盖 | 不提供 live-restore。 [创建或恢复][app114] |
| G246 | [恢复时覆盖名称、核数、内存、VM 插槽数][web276] | 未覆盖 | 需恢复后在配置页另改。 [创建或恢复][app114] |

[web1]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L90
[web2]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L34
[app1]: ../../src/guest/fields.tsx#L40
[web3]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/form/GuestIDSelector.js#L87
[app2]: ../../src/guest/fields.tsx#L26
[web4]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/form/GuestIDSelector.js#L56
[web5]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L118
[web6]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L56
[app3]: ../../src/guest/create.tsx#L30
[web7]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L135
[web8]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L95
[app4]: ../../src/guest/create.tsx#L23
[web9]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L126
[web10]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L86
[web11]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L195
[web12]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L194
[web13]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L294
[web14]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L294
[app5]: ../../src/guest/create.tsx#L83
[web15]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L267
[web16]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L267
[app6]: ../../src/guest/create.tsx#L20
[web17]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L144
[web18]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L154
[web19]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L181
[web20]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Architecture.js#L60
[app7]: ../../src/guest/params.ts#L14
[web21]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/OSTypeEdit.js#L44
[app8]: ../../src/guest/create.tsx#L42
[web22]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CDEdit.js#L79
[app9]: ../../src/guest/create.tsx#L46
[web23]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CDEdit.js#L109
[web24]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/OSPanel.js#L145
[web25]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SystemEdit.js#L83
[web26]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SystemEdit.js#L91
[app10]: ../../src/guest/params.ts#L23
[web27]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SystemEdit.js#L115
[web28]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDEfi.js#L60
[web29]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SystemEdit.js#L169
[web30]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDTPM.js#L61
[web31]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SystemEdit.js#L146
[web32]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SystemEdit.js#L156
[app11]: ../../src/guest/create.tsx#L82
[web33]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDEdit.js#L201
[app12]: ../../src/guest/create.tsx#L57
[web34]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/MultiHDEdit.js#L7
[web35]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/MultiDiskEdit.js#L283
[app13]: ../../src/guest/params.ts#L22
[web36]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDEdit.js#L261
[web37]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/form/DiskStorageSelector.js#L169
[app14]: ../../src/guest/params.ts#L15
[web38]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDEdit.js#L309
[web39]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDEdit.js#L340
[web40]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDEdit.js#L397
[web41]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/ProcessorEdit.js#L130
[app15]: ../../src/guest/create.tsx#L54
[web42]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/ProcessorEdit.js#L188
[web43]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/MemoryEdit.js#L80
[web44]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/MemoryEdit.js#L104
[web45]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/NetworkEdit.js#L80
[app16]: ../../src/guest/create.tsx#L65
[web46]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/NetworkEdit.js#L162
[app17]: ../../src/guest/create.tsx#L68
[web47]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/NetworkEdit.js#L131
[app18]: ../../src/guest/params.ts#L16
[web48]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/NetworkEdit.js#L104
[web49]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/NetworkEdit.js#L180
[web50]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Browser.js#L132
[web51]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestImport.js#L483
[app19]: ../../src/infra/Storage.tsx#L44
[web52]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestImport.js#L675
[web53]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestImport.js#L606
[web54]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L65
[web55]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L102
[app20]: ../../src/guest/create.tsx#L31
[web56]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L132
[app21]: ../../src/guest/create.tsx#L32
[web57]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L171
[web58]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L201
[app22]: ../../src/guest/fields.tsx#L70
[web59]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/MPEdit.js#L230
[app23]: ../../src/guest/params.ts#L17
[web60]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/MultiMPEdit.js#L1
[web61]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/MPEdit.js#L278
[web62]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/ResourceEdit.js#L74
[web63]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/ResourceEdit.js#L138
[web64]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L114
[web65]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L85
[app24]: ../../src/guest/params.ts#L5
[web66]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L157
[app25]: ../../src/guest/create.tsx#L70
[web67]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L219
[web68]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L278
[web69]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L262
[web70]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/DNS.js#L35
[web71]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestStatusView.js#L61
[app26]: ../../src/guest/index.tsx#L28
[web72]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestStatusView.js#L108
[app27]: ../../src/guest/index.tsx#L76
[web73]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestStatusView.js#L128
[app28]: ../../src/guest/index.tsx#L80
[web74]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestStatusView.js#L142
[web75]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestStatusView.js#L78
[app29]: ../../src/infra/Jobs.tsx#L142
[web76]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestIdentity.js#L49
[app30]: ../../src/guest/index.tsx#L81
[web77]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/IPView.js#L12
[app31]: ../../src/guest/index.tsx#L132
[web78]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestSummary.js#L64
[app32]: ../../src/guest/hardware.tsx#L90
[web79]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L256
[web80]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L209
[app33]: ../../src/guest/hardware.tsx#L91
[web81]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestSummary.js#L96
[app34]: ../../src/ui.tsx#L103
[web82]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestSummary.js#L105
[web83]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestSummary.js#L122
[web84]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestSummary.js#L138
[web85]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L337
[web86]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L293
[app35]: ../../src/Tasks.tsx#L7
[web87]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L120
[web88]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L153
[app36]: ../../src/infra/Jobs.tsx#L156
[web89]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/Replication.js#L240
[app37]: ../../src/infra/Jobs.tsx#L107
[web90]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L445
[web91]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L392
[app38]: ../../src/infra/Access.tsx#L36
[web92]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L390
[web93]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L337
[app39]: ../../src/infra/Firewall.tsx#L13
[web94]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L410
[web95]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L357
[app40]: ../../src/infra/Firewall.tsx#L38
[web96]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L431
[web97]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L378
[app41]: ../../src/infra/Firewall.tsx#L42
[web98]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L153
[web99]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L49
[app42]: ../../src/guest/index.tsx#L55
[web100]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CmdMenu.js#L61
[web101]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CmdMenu.js#L56
[app43]: ../../src/Overview.tsx#L24
[web102]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L58
[app44]: ../../src/guest/index.tsx#L45
[web103]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L154
[web104]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L59
[web105]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L164
[web106]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L69
[web107]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L204
[web108]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L83
[web109]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestStop.js#L25
[web110]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L217
[web111]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L181
[web112]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L487
[app45]: ../../src/guest/index.tsx#L39
[web113]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L190
[web114]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L239
[app46]: ../../src/guest/hardware.tsx#L129
[web115]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/SafeDestroyGuest.js#L10
[app47]: ../../src/guest/Destructive.tsx#L18
[web116]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/SafeDestroyGuest.js#L21
[web117]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L839
[web118]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Resources.js#L361
[app48]: ../../src/guest/hardware.tsx#L25
[web119]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L754
[web120]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Resources.js#L301
[app49]: ../../src/guest/hardware.tsx#L45
[web121]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Options.js#L26
[web122]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/DNS.js#L119
[web123]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Options.js#L57
[web124]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Options.js#L24
[app50]: ../../src/guest/hardware.tsx#L93
[web125]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Options.js#L315
[web126]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Options.js#L124
[web127]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/StartupEdit.js#L32
[app51]: ../../src/guest/hardware.tsx#L115
[app52]: ../../src/guest/hardware.tsx#L81
[web128]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/ProcessorEdit.js#L156
[app53]: ../../src/guest/hardware.tsx#L84
[web129]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/ProcessorEdit.js#L214
[web130]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/ResourceEdit.js#L109
[app54]: ../../src/guest/hardware.tsx#L82
[web131]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/ProcessorEdit.js#L203
[app55]: ../../src/guest/hardware.tsx#L85
[app56]: ../../src/guest/hardware.tsx#L86
[web132]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/MemoryEdit.js#L123
[web133]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L70
[web134]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Options.js#L54
[app57]: ../../src/guest/hardware.tsx#L71
[web135]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Options.js#L403
[web136]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Options.js#L152
[web137]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/BootOrderEdit.js#L64
[app58]: ../../src/guest/QemuDevices.tsx#L13
[web138]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/BootOrderEdit.js#L44
[app59]: ../../src/guest/QemuDevices.tsx#L22
[web139]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L170
[web140]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/MachineEdit.js#L136
[web141]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/MachineEdit.js#L212
[web142]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/DisplayEdit.js#L46
[web143]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/ScsiHwEdit.js#L11
[web144]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L608
[app60]: ../../src/guest/hardware.tsx#L120
[web145]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/USBEdit.js#L85
[app61]: ../../src/guest/QemuDevices.tsx#L79
[web146]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/USBEdit.js#L76
[web147]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/PCIEdit.js#L186
[web148]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/PCIEdit.js#L257
[web149]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L336
[app62]: ../../src/guest/hardware.tsx#L64
[web150]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SerialEdit.js#L32
[web151]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/AudioEdit.js#L21
[web152]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/RNGEdit.js#L44
[web153]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/VirtiofsEdit.js#L33
[app63]: ../../src/guest/hardware.tsx#L202
[web154]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Browser.js#L142
[app64]: ../../src/guest/hardware.tsx#L128
[web155]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDEdit.js#L362
[web156]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/MPEdit.js#L197
[app65]: ../../src/guest/hardware.tsx#L224
[web157]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/MPEdit.js#L248
[web158]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/MPEdit.js#L355
[web159]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/IdMapField.js#L103
[web160]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDResize.js#L54
[web161]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/MPResize.js#L53
[app66]: ../../src/guest/hardware.tsx#L133
[web162]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDMove.js#L75
[web163]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Resources.js#L262
[app67]: ../../src/guest/hardware.tsx#L180
[web164]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDMove.js#L43
[app68]: ../../src/guest/hardware.tsx#L189
[web165]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L773
[app69]: ../../src/guest/hardware.tsx#L14
[web166]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestDiskReassign.js#L136
[web167]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Resources.js#L270
[web168]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L638
[web169]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Resources.js#L239
[app70]: ../../src/guest/hardware.tsx#L130
[web170]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L479
[web171]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Resources.js#L223
[web172]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L785
[app71]: ../../src/guest/hardware.tsx#L215
[app72]: ../../src/guest/hardware.tsx#L157
[app73]: ../../src/guest/hardware.tsx#L161
[app74]: ../../src/guest/hardware.tsx#L175
[web173]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/NetworkEdit.js#L109
[web174]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L284
[web175]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/NetworkEdit.js#L190
[web176]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L306
[app75]: ../../src/guest/hardware.tsx#L164
[web177]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L380
[web178]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L306
[web179]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L549
[app76]: ../../src/guest/hardware.tsx#L104
[web180]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Options.js#L88
[web181]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Options.js#L150
[web182]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/form/HotplugFeatureSelector.js#L14
[web183]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Options.js#L189
[web184]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Options.js#L209
[web185]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Options.js#L229
[web186]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Options.js#L249
[web187]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Smbios1Edit.js#L30
[web188]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/form/AgentFeatureSelector.js#L10
[web189]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/form/AgentFeatureSelector.js#L17
[web190]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/form/SpiceEnhancementSelector.js#L11
[web191]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Options.js#L350
[web192]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SevEdit.js#L54
[web193]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/TdxEdit.js#L35
[web194]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/DeviceEdit.js#L52
[web195]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Options.js#L143
[web196]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/FeaturesEdit.js#L29
[web197]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Options.js#L62
[web198]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Options.js#L157
[web199]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/EnvEdit.js#L130
[web200]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CIDriveEdit.js#L42
[web201]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CloudInit.js#L175
[app77]: ../../src/guest/hardware.tsx#L100
[web202]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CloudInit.js#L29
[app78]: ../../src/guest/params.ts#L40
[web203]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CloudInit.js#L223
[app79]: ../../src/guest/hardware.tsx#L105
[web204]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SSHKey.js#L7
[app80]: ../../src/guest/hardware.tsx#L102
[web205]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SSHKey.js#L30
[web206]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CloudInit.js#L273
[web207]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/IPConfigEdit.js#L79
[web208]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CloudInit.js#L306
[app81]: ../../src/guest/hardware.tsx#L103
[web209]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CloudInit.js#L79
[app82]: ../../src/guest/hardware.tsx#L107
[web210]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CloudInit.js#L111
[app83]: ../../src/guest/hardware.tsx#L99
[web211]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L96
[web212]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L129
[app84]: ../../src/guest/index.tsx#L98
[web213]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/TemplateStatusView.js#L20
[app85]: ../../src/guest/index.tsx#L59
[web214]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L374
[web215]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L321
[app86]: ../../src/guest/index.tsx#L65
[web216]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Clone.js#L182
[app87]: ../../src/guest/transfer.tsx#L23
[web217]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Clone.js#L190
[app88]: ../../src/guest/transfer.tsx#L19
[web218]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Clone.js#L169
[web219]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Clone.js#L231
[app89]: ../../src/guest/protection.tsx#L53
[web220]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Clone.js#L250
[app90]: ../../src/guest/transfer.tsx#L26
[web221]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Clone.js#L78
[web222]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Clone.js#L205
[app91]: ../../src/guest/transfer.tsx#L16
[web223]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Clone.js#L111
[app92]: ../../src/guest/transfer.tsx#L9
[web224]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L712
[app93]: ../../src/guest/transfer.tsx#L36
[web225]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L46
[app94]: ../../src/guest/preflight.ts#L39
[web226]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L273
[app95]: ../../src/guest/preflight.ts#L40
[web227]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L551
[web228]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L429
[app96]: ../../src/guest/preflight.ts#L51
[web229]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L140
[web230]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L724
[app97]: ../../src/guest/transfer.tsx#L97
[web231]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L278
[web232]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L556
[web233]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L484
[web234]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L359
[web235]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L684
[web236]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L738
[web237]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L451
[web238]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L760
[web239]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/tree/SnapshotTree.js#L137
[app98]: ../../src/guest/protection.tsx#L41
[web240]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/tree/SnapshotTree.js#L180
[web241]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Snapshot.js#L65
[app99]: ../../src/guest/protection.tsx#L72
[web242]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Snapshot.js#L83
[app100]: ../../src/guest/protection.tsx#L84
[web243]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Snapshot.js#L11
[web244]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Snapshot.js#L94
[web245]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Snapshot.js#L110
[app101]: ../../src/guest/protection.tsx#L65
[web246]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/tree/SnapshotTree.js#L263
[app102]: ../../src/guest/protection.tsx#L54
[web247]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/tree/SnapshotTree.js#L294
[app103]: ../../src/guest/protection.tsx#L58
[web248]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L100
[app104]: ../../src/guest/protection.tsx#L94
[web249]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L128
[web250]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L330
[app105]: ../../src/infra/Storage.tsx#L72
[web251]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Backup.js#L22
[app106]: ../../src/guest/protection.tsx#L115
[web252]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Backup.js#L257
[web253]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/Utils.js#L2150
[app107]: ../../src/guest/protection.tsx#L123
[web254]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Backup.js#L165
[web255]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Backup.js#L109
[app108]: ../../src/guest/protection.tsx#L117
[web256]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Backup.js#L34
[web257]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Backup.js#L73
[web258]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Backup.js#L240
[web259]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L268
[app109]: ../../src/infra/Storage.tsx#L67
[web260]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L297
[web261]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L198
[app110]: ../../src/infra/Storage.tsx#L81
[web262]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L216
[web263]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/BackupConfig.js#L34
[app111]: ../../src/infra/Storage.tsx#L70
[web264]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L235
[app112]: ../../src/infra/Storage.tsx#L74
[web265]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/BackupView.js#L84
[app113]: ../../src/guest/create.tsx#L90
[web266]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L177
[web267]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L101
[web268]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L298
[web269]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L212
[app114]: ../../src/guest/create.tsx#L103
[web270]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L263
[app115]: ../../src/guest/create.tsx#L104
[web271]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L276
[app116]: ../../src/guest/create.tsx#L105
[web272]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L248
[web273]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L285
[web274]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L332
[web275]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L375
[web276]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L397

[g-stop]: ../../src/guest/Destructive.tsx#L49
[g-hibernate]: ../../src/guest/index.tsx#L47
[g-volume]: ../../src/guest/preflight.ts#L26
[g-destination]: ../../src/guest/preflight.ts#L36
[g-review]: ../../src/guest/transfer.tsx#L75
[g-ha]: ../../src/guest/preflight.ts#L45
[g-identity]: ../../src/guest/preflight.ts#L43
[g-check]: ../../src/guest/transfer.tsx#L101
[g-force]: ../../src/guest/preflight.ts#L70
[g-track]: ../../src/guest/preflight.ts#L81
[g-snapshot]: ../../src/guest/protection.tsx#L14
[g-agent]: ../../src/guest/protection.tsx#L28
