# 虚拟机与容器功能对照

以 [pve-manager 9.3.1](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/debian/changelog#L1) 的 [QEMU](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js) 和 [LXC](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js) 桌面前台为基准，对照 [PVE Remote 0.1.14](../../package.json#L3) 的页面、表单与请求。共核对 **246 项**，已覆盖 246 项、部分覆盖 0 项、未覆盖 0 项。VM 指 QEMU 虚拟机，CT 指 LXC 容器。

- Web 操作链接到固定提交，末列链接到 App 对应实现或最接近的入口。常用入口包括[创建](../../src/main.tsx)、[实例详情](../../src/guest/index.tsx)、[实例配置](../../src/guest/hardware.tsx)和[存储内容](../../src/infra/Storage.tsx)。控制台和 QEMU Monitor 见[控制台与全局交互](console.md)，集群级菜单见[数据中心](datacenter.md)。
- 创建向导和实例建好后的编辑分开核对。能在 App 完成所列操作记为“已覆盖”。字段、对象或流程受限，或需通过[其他配置 → 设置参数](../../src/guest/hardware.tsx)手填原始配置，记为“部分覆盖”。缺少操作入口，或通用参数无法完成独立动作，记为“未覆盖”。演示模式、外部浏览器和终端命令均不计入。
- 本表为源码核对，未在实际集群执行。较早版本的 PVE 可能没有表中的新选项。会话权限、节点架构和版本、运行状态、Guest Agent、HA、存储类型及 Proxmox Backup Server（PBS）能力也会影响入口。

## 创建入口与通用设置

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G01 | [创建 VM 或 CT 时选择节点][web1] [CreateWizard][web2] | 已覆盖 | 在概览或资源页点加号，可指定在线节点。节点资源页也可进入创建。 [资源选择][app1] |
| G02 | [分配下一个空闲 ID][web3] | 已覆盖 | 从集群获取建议 ID，并允许手动修改。 [资源选择][app2] |
| G03 | [核验手填 ID 的占用状态][web4] | 已覆盖 | 手填 ID 后向集群查询占用状态，提交前再次核对。 [实现][gfields31] |
| G04 | [设置名称或主机名][web5] [CreateWizard][web6] | 已覆盖 | 名称和主机名都可留空。 [实现][gcreate83] |
| G05 | [创建时加入资源池][web7] [CreateWizard][web8] | 已覆盖 | 在基本信息中选择集群资源池，可留空。 [实现][gcreate97] |
| G06 | [创建时纳入 HA][web9] [CreateWizard][web10] | 已覆盖 | 提交前勾选纳入 HA。 [实现][gcreate150] |
| G07 | [创建时设置标签][web11] [CreateWizard][web12] | 已覆盖 | 可选已有标签，也可按分号录入新标签。 [实现][gcreate97] |
| G08 | [创建后立即启动][web13] [CreateWizard][web14] | 已覆盖 | 提交前勾选创建完成后开机。 [实现][gcreate150] |
| G09 | [提交前复核完整配置][web15] [CreateWizard][web16] | 已覆盖 | 提交前逐项复核实际参数，密码和公钥正文不显示。 [实现][gcreate65] |

## QEMU 创建向导与导入

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G10 | [设置随节点启动][web17] | 已覆盖 | 随节点启动可独立设置，支持启动次序和延迟。 [实现][gcreate150] |
| G11 | [指定启停次序、启动延时、关机超时][web18] | 已覆盖 | 启动页可设置次序、延时和关机超时。 [实现][gcreate151] |
| G12 | [选择 vCPU 架构并联动固件、磁盘总线][web19] [Architecture][web20] | 已覆盖 | 按宿主架构选择 x86_64 或 aarch64，同步调整固件、磁盘总线及虚拟化支持。 [实现][g-active-12] |
| G13 | [选择系统类别与版本][web21] | 已覆盖 | 覆盖 Linux、Windows 各代、Solaris 与其他系统。 [实现][gcreate103] |
| G14 | [安装时挂载 ISO 或不使用介质][web22] | 已覆盖 | 安装介质可选 ISO 存储中的镜像或空置。 [实现][gcreate104] |
| G15 | [安装时使用宿主物理光驱][web23] | 已覆盖 | 对适用架构提供宿主光驱选项。 [实现][gcreate104] |
| G16 | [Windows 同时挂载 VirtIO 驱动 ISO][web24] | 已覆盖 | Windows 可额外选择驱动镜像存储和 ISO。 [实现][gcreate107] |
| G17 | [创建时选择显卡][web25] | 已覆盖 | 在系统步骤选择显示适配器。 [实现][gcreate114] |
| G18 | [创建时选择机型、BIOS][web26] | 已覆盖 | 按架构设置机型与固件。 [实现][gcreate114] |
| G19 | [创建时添加 EFI 盘][web27] [HDEfi][web28] | 已覆盖 | 选择 EFI 存储及预置密钥。 [实现][gcreate117] |
| G20 | [创建时添加 TPM 状态盘][web29] [HDTPM][web30] | 已覆盖 | 独立选取 TPM 存储和版本。 [实现][gcreate117] |
| G21 | [选择 SCSI 控制器][web31] | 已覆盖 | 可按架构选择虚拟 SCSI 控制器。 [实现][gcreate128] |
| G22 | [创建时启用 QEMU Guest Agent][web32] | 已覆盖 | 末步有独立 Agent 开关。 [实现][gcreate149] |
| G23 | [设置首块磁盘、总线与槽位][web33] | 已覆盖 | 首盘可选存储、总线、容量与槽位。 [实现][gcreate132] |
| G24 | [创建时增减多块磁盘][web34] [MultiDiskEdit][web35] | 已覆盖 | 磁盘步骤逐盘新增或移除。 [实现][gcreate132] |
| G25 | [创建时从现有镜像导入磁盘][web34] [HDEdit][web36] | 已覆盖 | 磁盘来源选择导入镜像，可选 QCOW2、RAW、VMDK 文件及目标存储和格式。 [实现][g-import-25] |
| G26 | [创建时选择卷格式或既有磁盘镜像][web37] | 已覆盖 | 按后端支持的格式选择磁盘类型，要求已有磁盘的存储显示卷列表。 [实现][gFormParts71] |
| G27 | [创建时设置磁盘缓存、Discard、异步 I/O、IO 线程][web38] | 已覆盖 | 创建和配置共用每盘 I/O 设置，按总线和控制器控制可用项。 [实现][gDrives56] |
| G28 | [创建时设置 SSD 模拟、只读、备份、复制策略][web39] | 已覆盖 | 在磁盘属性设置模拟 SSD、只读、备份与复制选项。 [实现][gDrives56] |
| G29 | [创建时设置吞吐、IOPS、突发上限][web40] | 已覆盖 | 磁盘限速分读写设置，支持吞吐、IOPS 和突发值。 [实现][gDrives77] |
| G30 | [创建时设置 CPU 拓扑与型号][web41] | 已覆盖 | 按插槽和核心数显示 CPU 总核数，可选择节点 CPU 型号。 [实现][gFormParts85] |
| G31 | [创建时设置 vCPU、限制、权重、绑核、NUMA、标志][web42] | 已覆盖 | 高级计算页提供在线 vCPU、绑核、NUMA、限制和逐项 CPU 标志。 [实现][gFormParts85] |
| G32 | [创建时分配内存][web43] | 已覆盖 | 可填 MiB。 [创建或恢复][app15] |
| G33 | [创建时配置气球、内存份额和 KSM][web44] | 已覆盖 | 配置最小内存、气球开关、内存份额与去重。 [实现][gFormParts110] |
| G34 | [创建时选择网桥、VLAN 与网卡防火墙][web45] | 已覆盖 | 可选网桥和 VLAN，防火墙默认勾选。 [创建或恢复][app16] |
| G35 | [创建时指定网卡型号、MAC 地址][web46] | 已覆盖 | 网卡可选设备型号、手动填写 MAC 或自动分配。 [实现][gFormParts134] |
| G36 | [创建时不添加网卡][web47] | 已覆盖 | 可取消添加首张网卡。 [实现][gcreate143] |
| G37 | [创建时设置断开、MTU、限速与多队列][web48] [NetworkEdit][web49] | 已覆盖 | 高级网络设置提供断开、限速及 VirtIO 的 MTU 和多队列。 [实现][gFormParts134] |
| G38 | [从 ESXi 或 OVF、OVA 导入整机][web50] [GuestImport][web51] | 已覆盖 | 从存储内容打开整机导入，读取来源元数据、预填操作系统与硬件并列出兼容性警告。 [实现][g-import-38] |
| G39 | [导入时映射磁盘、光驱、网卡][web52] | 已覆盖 | 可按磁盘指定目标存储和格式，按光驱重挂镜像，按接口选择型号和网桥，支持跳过设备。 [实现][g-import-39] |
| G40 | [指定 OVA 工作存储或使用在线导入][web53] | 已覆盖 | OVA 可单独选择临时解压存储，在线导入前提示新数据丢失风险。具体能力取决于 PVE 和存储插件。 [实现][g-import-40] |

## LXC 创建向导

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G41 | [创建无特权容器并控制嵌套][web54] | 已覆盖 | 选择容器特权模式并控制嵌套。 [实现][gcreate50] |
| G42 | [设置并确认 root 密码][web55] | 已覆盖 | 创建容器时复核两次输入的密码。 [实现][gcreate50] |
| G43 | [使用 SSH 公钥创建容器][web56] | 已覆盖 | 可仅使用公钥创建，提交前检查公钥格式。 [实现][gcreate50] |
| G44 | [从文件加载 SSH 公钥][web57] | 已覆盖 | 从本地选择并校验 SSH 公钥文本。 [实现][gFormParts49] |
| G45 | [选择模板存储与模板文件][web58] | 已覆盖 | 按 vztmpl 类型加载。 [资源选择][app22] |
| G46 | [指定根卷存储与容量][web59] | 已覆盖 | 以 rootfs 创建。 [请求参数][app23] |
| G47 | [创建时添加额外挂载点][web60] | 已覆盖 | 根卷之外可追加多个不同路径的挂载卷。 [实现][gcreate132] |
| G48 | [创建时设置根卷配额、挂载参数、ACL 等][web61] | 已覆盖 | 根卷可调整挂载参数、ACL 和属性。非特权容器、绑定挂载和 ZFS 存储不提供配额开关。 [实现][g-active-48] |
| G49 | [创建时设 CPU 核数、限额和权重][web62] | 已覆盖 | 容器计算页支持总核数、限额和调度权重。 [实现][gFormParts85] |
| G50 | [创建时设置内存与交换空间][web63] | 已覆盖 | 支持 MiB 数值，交换空间可为零。 [创建或恢复][app15] |
| G51 | [创建时设置网桥、VLAN、防火墙][web64] | 已覆盖 | 三项均可配置。 [创建或恢复][app16] |
| G52 | [创建时自定义接口名和 MAC 地址][web65] | 已覆盖 | 自定义容器接口名和硬件地址。 [实现][gFormParts134] |
| G53 | [创建时设置 IPv4 DHCP 或静态地址][web66] | 已覆盖 | 支持 CIDR 与可选网关。 [创建或恢复][app25] |
| G54 | [创建时配置 IPv6 静态、DHCP 或 SLAAC][web67] | 已覆盖 | IPv6 支持静态地址与网关、DHCP 和 SLAAC。 [实现][gFormParts120] |
| G55 | [创建时指定断开、MTU、限速和宿主托管][web68] | 已覆盖 | 容器网卡提供宿主管理、断开、限速和 MTU。 [实现][gFormParts134] |
| G56 | [创建时设置 DNS 与搜索域][web69] [DNS][web70] | 已覆盖 | 容器的网络步骤有 DNS 服务器和搜索域。 [实现][gcreate146] |

## 概览、权限与电源

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G57 | [查看节点、ID、状态、锁、运行时长][web71] | 已覆盖 | 实例概览轮询状态，锁存在时显示原因。 [实例详情][app26] |
| G58 | [查看即时 CPU、内存、磁盘容量][web72] | 已覆盖 | 概览含核数、内存使用量和容量。 [实例详情][app27] |
| G59 | [查看 VM 宿主实际内存占用][web73] | 已覆盖 | 概览显示宿主统计的虚拟机内存。 [实现][gindex88] |
| G60 | [查看 CT 即时交换空间占用][web74] | 已覆盖 | 容器概览显示交换空间用量。 [实现][gindex88] |
| G61 | [在概览查看 HA 状态][web75] | 已覆盖 | 概览展示实例当前 HA 状态。 [实现][gindex88] |
| G62 | [查看实例唯一身份、注册时间并复制标识][web76] | 已覆盖 | 身份面板显示唯一 ID、注册和创建时间，支持复制。 [实现][gindexL135] |
| G63 | [查看运行时网络接口与地址][web77] | 已覆盖 | 运行时接口显示 MAC 与网络地址。 [实现][gindex153] |
| G64 | [查看、编辑实例备注][web78] | 已覆盖 | 概览展示备注，在配置的基本选项中修改。 [配置][app32] |
| G65 | [管理实例标签][web79] [Config][web80] | 已覆盖 | 概览标签入口支持直接编辑和选取其他实例已有标签。 [实现][gindexL139] |
| G66 | [查看 CPU 历史与切换时间范围][web81] | 已覆盖 | 概览支持小时、天、周、月、年。 [图表][app34] |
| G67 | [查看内存历史][web82] | 已覆盖 | 内存视图对比用量与上限。 [实现](../../src/ui.tsx) |
| G68 | [比较网络收发及磁盘读写历史][web83] | 已覆盖 | 网络和磁盘分别支持双向对比。 [实现](../../src/ui.tsx) |
| G69 | [查看 CPU、I/O、内存压力停顿图][web84] | 已覆盖 | 按 CPU、I/O 和内存显示压力停顿。 [实现](../../src/ui.tsx) |
| G70 | [查看实例任务历史][web85] [Config][web86] | 已覆盖 | 任务历史按当前节点和 VMID 打开。 [实现][gindexL107] |
| G71 | [管理实例 HA 资源][web87] [Config][web88] | 已覆盖 | 实例菜单直接打开该实例的 HA 资源设置。 [实现][g-active-71] |
| G72 | [按实例查看和管理复制任务][web89] | 已覆盖 | 按实例 ID 筛选复制任务，支持增删改、查看日志及立即安排。 [实现][g-active-72] |
| G73 | [管理实例权限][web90] [Config][web91] | 已覆盖 | 按 /vms/ID 查看该实例的 ACL，支持授予及撤销权限。 [实现][g-active-73] |
| G74 | [防火墙规则与选项][web92] [Config][web93] | 已覆盖 | 实例防火墙可编辑规则和选项。 [实现](../../src/infra/Firewall.tsx) |
| G75 | [维护实例防火墙别名和 IP 集合][web94] [Config][web95] | 已覆盖 | 有别名、集合及成员入口。 [防火墙][app40] |
| G76 | [查看防火墙日志][web96] [Config][web97] | 已覆盖 | 支持跟随和按时间查询日志。 [实现](../../src/infra/Firewall.tsx) |
| G77 | [按会话权限隐藏或禁用实例操作][web98] [Config][web99] | 已覆盖 | 按实例、节点及映射路径权限控制电源、配置、设备、备份、快照等操作。 [实现][g-active-77] |
| G78 | [从资源树菜单直接启停、拍快照和备份][web100] [CmdMenu][web101] | 已覆盖 | 长按或从行尾菜单进入电源操作、快照与备份。 [实现](../../src/Overview.tsx) |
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
| G92 | [随待生效、权限和运行状态调整设备动作][web119] [Resources][web120] | 已覆盖 | 按设备权限、待生效状态、挂载类型和运行状态控制编辑、撤销与移除。 [实现][g-active-92] |
| G93 | [修改实例名称或主机名][web121] [DNS][web122] | 已覆盖 | 基本选项分别写入 name 或 hostname。 [配置][app32] |
| G94 | [设置随节点启动][web123] [Options][web124] | 已覆盖 | 基本选项有开关。 [配置][app50] |
| G95 | [设置删除保护][web125] [Options][web126] | 已覆盖 | 基本选项有开关，关闭已有保护需风险确认。 [配置][app50] |
| G96 | [设置启停顺序、启动延迟与关机超时][web127] | 已覆盖 | 基本选项有启动次序、延迟和关机超时。 [实现][gFormParts42] |
| G97 | [修改 VM 的插槽和每插槽核心数][web41] | 已覆盖 | 可分别填写两个参数。 [配置][app52] |
| G98 | [选择 CPU 型号和额外标志][web128] | 已覆盖 | 按节点查询型号，逐个 CPU 标志可选启用、禁用或缺省。 [实现][gFormParts85] |
| G99 | [控制在线 vCPU 数及 NUMA][web42] | 已覆盖 | 在线 vCPU 上限跟随插槽数和每插槽核数，NUMA 单独控制。 [实现][gFormParts85] |
| G100 | [设置 VM 的 CPU 亲和性][web129] | 已覆盖 | 可输入 CPU 列表或区间，留空使用全部核心。 [实现][gFormParts85] |
| G101 | [限定 CT 核心数或取消限制][web130] | 已覆盖 | 留空能移除显式限制。 [配置][app54] |
| G102 | [设置 CPU 上限和调度权重][web131] [ResourceEdit][web62] | 已覆盖 | 分别设置总核数上限和相对权重。 [实现][gFormParts85] |
| G103 | [修改内存与 CT 交换空间][web43] [ResourceEdit][web63] | 已覆盖 | 支持单独设置 memory 和 swap。 [配置][app55] |
| G104 | [设置气球目标或关闭气球设备][web44] | 已覆盖 | 支持 MiB 数值、设为零禁用、留空还原。 [配置][app56] |
| G105 | [设置内存份额和 KSM][web132] | 已覆盖 | 内存高级设置提供份额与 KSM 开关。 [实现][gFormParts110] |
| G106 | [查看处理器架构及 CT 系统类型][web133] [Options][web134] | 已覆盖 | 显示显式架构和容器系统类型，VM 缺省时读取宿主架构，未返回时使用 x86_64。 [实现][g-active-106] |
| G107 | [查看已设置的 Hookscript][web135] [Options][web136] | 已覆盖 | 其他配置列出已返回的 hookscript。基线选项页只展示该值。 [配置][app57] |

## QEMU 固件、外设与启动

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G108 | [启用、禁用和排序引导设备][web137] | 已覆盖 | 配置中的启动顺序支持勾选和上下移动，过滤 Cloud-Init 盘和 SPICE USB。 [启动和直通][app58] |
| G109 | [检查引导风险][web138] | 已覆盖 | 空顺序以及缺少 RNG 的 OVMF 网络引导均有提示。 [实现][gQemuDevices33] |
| G110 | [切换 BIOS][web139] | 已覆盖 | 系统设置选择 SeaBIOS 或 OVMF。 [实现][gOptionsL92] |
| G111 | [设置机型和版本][web140] | 已覆盖 | 配置 QEMU 机型及兼容版本。 [实现][gOptionsL93] |
| G112 | [设置虚拟 IOMMU][web141] | 已覆盖 | 在机型参数中选择虚拟 IOMMU。 [实现][gOptionsL97] |
| G113 | [设置显卡、显存与剪贴板][web142] | 已覆盖 | 可设置显卡、显存与剪贴板，串口显示需已配置对应串口。 [实现][gOptionsL99] |
| G114 | [更改 SCSI 控制器][web143] | 已覆盖 | 系统设置中更换 SCSI 控制器型号。 [实现][gOptionsL91] |
| G115 | [添加 EFI 盘及预置密钥][web28] | 已覆盖 | 选择 EFI 存储和密钥，检查已有设备与固件条件。 [实现][gOptionsL105] |
| G116 | [注册更新的 UEFI 证书][web144] | 已覆盖 | 在预置密钥且尚未注册的 EFI 盘上提供证书更新，确认时提示 BitLocker 风险。 [实现][ghardwareL166] |
| G117 | [添加 TPM、选择存储与版本][web30] | 已覆盖 | 选择 TPM 状态盘存储与版本，已有设备时限制重复添加。 [实现][gOptionsL106] |
| G118 | [添加映射 USB、设备 ID 或端口直通][web145] | 已覆盖 | 支持节点设备列表、集群映射、按端口绑定和 USB 3.0。 [启动和直通][app61] |
| G119 | [添加 SPICE USB 重定向端口][web146] | 已覆盖 | USB 直通页可直接添加 SPICE 重定向端口。 [实现][gQemuDevices97] |
| G120 | [添加物理或映射 PCI 设备][web147] | 已覆盖 | 支持地址、映射、全部功能和 q35 的 PCI Express。 [启动和直通][app61] |
| G121 | [设置 MDev、主 GPU、ROM 及厂商设备 ID][web148] | 已覆盖 | 按 PCI 地址查询 MDev 类型，支持主 GPU、ROM 和设备及厂商 ID。 [实现][g-active-121] |
| G122 | [改绑已有 USB 或 PCI 设备][web149] | 已覆盖 | 现有 USB、PCI 设备可重新选择绑定目标，在原槽位提交更改。 [实现][g-active-122] |
| G123 | [添加串口][web150] | 已覆盖 | 按可用槽位添加串口。 [实现][gOptionsL59] |
| G124 | [添加声卡和音频后端][web151] | 已覆盖 | 音频设置同时选择模拟声卡和音频后端。 [实现][gOptionsL108] |
| G125 | [设置 VirtIO RNG][web152] | 已覆盖 | 设置熵来源、字节限额与周期。 [实现][gOptionsL109] |
| G126 | [配置 Virtiofs 共享目录][web153] | 已覆盖 | 按目录映射配置共享、缓存和权限选项。 [实现][gOptionsL110] |

## QEMU 磁盘和光驱、LXC 卷

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G127 | [新增 VM 磁盘][web33] | 已覆盖 | 选择空闲槽位、存储、格式和容量。 [实现][gDrives93] |
| G128 | [导入磁盘映像到已有 VM][web36] [Browser][web154] | 已覆盖 | 实例配置和存储内容均可发起导入，目标可选同节点 VM、存储和空闲总线槽位。 [实例入口][g-import-device] [实现][g-import-128] |
| G129 | [编辑缓存、Discard、IO 线程与异步 I/O][web38] | 已覆盖 | 按总线及控制器显示缓存、Discard、IO 线程与异步 I/O。 [实现][gDrives56] |
| G130 | [编辑 SSD 模拟和只读标记][web39] | 已覆盖 | 磁盘属性按总线提供 SSD 模拟与只读标记。 [实现][gDrives56] |
| G131 | [控制某盘是否备份和跳过复制][web155] | 已覆盖 | 在单盘属性中独立控制备份及复制。 [实现][gDrives56] |
| G132 | [设置磁盘读写带宽、IOPS 和突发限制][web40] | 已覆盖 | 读写吞吐与 IOPS 分开设置，支持突发值。 [实现][gDrives77] |
| G133 | [添加虚拟光驱][web22] | 已覆盖 | 光驱可空置、挂载镜像或接入宿主光驱。 [实现][gDrives93] |
| G134 | [更换或弹出已有光驱的 ISO][web22] | 已覆盖 | 选存储及镜像挂载，或改为无介质。 [配置][app60] |
| G135 | [新增 CT 挂载卷][web156] | 已覆盖 | 选择容器卷存储、挂载位置和容量。 [实现][gDrives93] |
| G136 | [修改 CT 挂载路径与备份属性][web157] | 已覆盖 | 编辑附加挂载路径和备份标志，绑定挂载按适用范围显示。 [实现][g-active-136] |
| G137 | [配置 CT 配额、只读、挂载标志、ACL、复制、保留属性][web61] | 已覆盖 | 同一挂载编辑器提供只读、挂载标志、ACL、复制、属性与配额，按卷类型和特权状态调整。 [实现][g-active-137] |
| G138 | [CT 挂载点的 UID、GID 透传与区间映射][web158] [IdMapField][web159] | 已覆盖 | 可选择 ID 透传，或按 UID、GID 指定容器起点、磁盘起点和范围。 [实现][gDrives20] |
| G139 | [增大 VM 磁盘、CT 根卷和挂载卷][web160] [MPResize][web161] | 已覆盖 | 扩容增量可保留三位小数。 [实现][ghardwareL177] |
| G140 | [移动使用中的普通磁盘或 CT 卷][web162] [Resources][web163] | 已覆盖 | 可选目标存储，并选择是否保留源卷。 [配置][app67] |
| G141 | [移动 VM 磁盘时转换格式][web164] | 已覆盖 | 移动时可选择后端支持的格式。 [实现][ghardwareL227] |
| G142 | [移动 EFI 盘、TPM 状态盘或未使用 VM 磁盘][web165] | 已覆盖 | EFI、TPM 和未使用卷可进入移动操作，运行中禁用 TPM 移动。 [实现][ghardwareL167] |
| G143 | [将磁盘或卷改派给另一实例][web166] [Resources][web167] | 已覆盖 | 同一节点可选同类目标实例及空闲位置，提交两侧配置摘要。 [实现][gDrives126] |
| G144 | [分离已挂载磁盘或非根卷][web168] [Resources][web169] | 已覆盖 | 分离普通磁盘或非根卷时要求确认。 [实现][ghardwareL174] |
| G145 | [从未使用磁盘重新挂载][web170] [Resources][web171] | 已覆盖 | 从未使用卷打开重新挂载，选择总线或挂载位置并复用原卷。 [实现][gDrives100] |
| G146 | [从实例永久删除未使用磁盘][web172] [Resources][web169] | 已覆盖 | 永久移除前核对目标实例 ID。 [实现][ghardwareL173] |

## VM 与 CT 网卡、DNS

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G147 | [添加 VM 网卡][web46] | 已覆盖 | 添加新 VM 网卡，可选型号、网桥、VLAN 和防火墙。 [实现][gFormParts134] |
| G148 | [添加 CT 网卡][web65] | 已覆盖 | 新增 CT 接口时可配置接口名、网桥和双栈地址。 [实现][gFormParts134] |
| G149 | [编辑网桥、VLAN、防火墙][web45] [Network][web64] | 已覆盖 | 可直接选择网桥和修改选项。 [配置][app72] |
| G150 | [编辑速率限制、断开或连接网卡][web48] [Network][web68] | 已覆盖 | 可调整 MB/s 或切换连接状态。 [配置][app73] |
| G151 | [修改网卡型号、接口名或 MAC][web46] [Network][web65] | 已覆盖 | VM 提供型号，CT 提供接口名，两者均支持修改 MAC。 [实现][gFormParts134] |
| G152 | [设置 MTU][web173] [Network][web174] | 已覆盖 | MTU 可按接口调整，VM 要求 VirtIO 型号。 [实现][gFormParts134] |
| G153 | [设置 VirtIO 多队列][web175] | 已覆盖 | VirtIO 可选 1 至 64 个队列。 [实现][gFormParts134] |
| G154 | [调整 CT 网卡宿主管理模式][web176] | 已覆盖 | 在 CT 网卡高级设置中选择宿主管理模式。 [实现][gFormParts134] |
| G155 | [编辑 CT 双栈地址与网关][web66] [Network][web67] | 已覆盖 | 分别配置 IPv4 和 IPv6 地址、网关与动态模式。 [实现][gFormParts120] |
| G156 | [关联显示 CT 实际地址与配置地址][web177] | 已覆盖 | CT 网卡编辑器按名称匹配实时地址并与配置同屏展示。 [实现][ghardwareL204] |
| G157 | [移除网卡][web178] [Network][web179] | 已覆盖 | 通过网卡的原始参数页移除配置。 [配置][app74] |
| G158 | [编辑 CT DNS 服务器与搜索域][web70] | 已覆盖 | 配置中的 DNS 页面可填写或清空。 [配置][app76] |

## QEMU 高级选项

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G159 | [更改客体 OS 类型及版本][web180] | 已覆盖 | 使用系统版本选择器，ARM 主机限制可用系统。 [实现][gOptionsL90] |
| G160 | [切换平板指针设备][web181] | 已覆盖 | 在系统选项中切换平板指针。 [实现][gOptionsL111] |
| G161 | [逐类配置热插拔][web182] | 已覆盖 | 按设备类别单独勾选热插拔能力。 [实现][gOptionsL113] |
| G162 | [设置 ACPI 支持][web183] | 已覆盖 | 系统选项提供 ACPI 开关。 [实现][gOptionsL111] |
| G163 | [切换 KVM 硬件虚拟化][web184] | 已覆盖 | 系统选项提供硬件虚拟化开关。 [实现][gOptionsL111] |
| G164 | [启动时冻结 CPU][web185] | 已覆盖 | 有电源控制权限时可选启动后冻结 CPU。 [实现][gOptionsL112] |
| G165 | [选择 RTC 本地时间和起始日期][web186] | 已覆盖 | 支持本地 RTC 和自定义时钟启动时间。 [实现][gOptionsL112] |
| G166 | [编辑 SMBIOS 类型 1 信息][web187] | 已覆盖 | 支持 UUID、厂商、产品、序列号等字段，文本按 Base64 编码。 [实现][gOptionsL114] |
| G167 | [调整 QEMU Agent 与通道][web188] | 已覆盖 | 设置 QEMU Guest Agent 及通信通道。 [实现][gOptionsL107] |
| G168 | [Agent 的迁移后 TRIM、文件系统冻结、恢复校时][web189] | 已覆盖 | 分别控制迁移后 TRIM、备份时冻结与恢复校时。 [实现][gOptionsL107] |
| G169 | [设置 SPICE 目录共享和视频流][web190] | 已覆盖 | 配置 SPICE 共享目录及视频流策略。 [实现][gOptionsL115] |
| G170 | [指定 VM 状态存储][web191] | 已覆盖 | 按存储内容类型选择 VM 状态存储。 [实现][gOptionsL116] |
| G171 | [设置 AMD SEV 与 SNP 选项][web192] | 已覆盖 | 可选 SEV、SEV-ES、SEV-SNP，按模式显示策略及固件要求，SNP 提示内核版本限制。 [实现][g-active-171] |
| G172 | [设置 Intel TDX 及证明参数][web193] | 已覆盖 | 设置 TDX 模式和远程证明，按开关展示 CID、端口等参数。 [实现][g-active-172] |

## LXC 高级选项

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G173 | [容器设备直通][web194] | 已覆盖 | 设备直通提供宿主路径、UID、GID、八进制权限和只读选项。 [实现][gOptionsL139] |
| G174 | [查看无特权模式][web195] | 已覆盖 | 容器摘要显示是否无特权运行。 [实现][gindex88] |
| G175 | [管理 keyctl、嵌套、NFS、CIFS、FUSE、mknod][web196] | 已覆盖 | keyctl 仅限非特权容器，NFS、CIFS 仅供特权容器，支持嵌套、FUSE 与 mknod。 [实现][g-active-175] |
| G176 | [配置 /dev/console、TTY 数和控制台模式][web197] | 已覆盖 | 容器控制台选项支持设备开关、TTY 数和模式。 [实现][gOptionsL141] |
| G177 | [设置入口命令][web198] | 已覆盖 | 容器选项可修改入口命令。 [实现][gOptionsL142] |
| G178 | [维护多项环境变量][web199] | 已覆盖 | 逐项维护变量名和值，校验重复名称并以 NUL 分隔提交。 [实现][gOptionsL143] |

## Cloud-Init

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G179 | [挂载 Cloud-Init 配置盘][web200] | 已覆盖 | 添加配置盘可选总线和空闲位置。 [实现][gDrives111] |
| G180 | [设置用户名和新密码][web201] | 已覆盖 | 分别提交 ciuser 与 cipassword，密码留空保留原值。 [配置][app77] |
| G181 | [清除已有 Cloud-Init 密码][web202] | 已覆盖 | 显式选择清除已有初始化密码。 [实现][ghardwareL132] |
| G182 | [设置 DNS 搜索域及名称服务器][web203] | 已覆盖 | 支持填写或清空以继承。 [配置][app79] |
| G183 | [粘贴、修改与清除 SSH 公钥][web204] | 已覆盖 | 支持多行输入并在提交前编码。 [配置][app80] |
| G184 | [从本地文件载入公钥][web205] | 已覆盖 | 从本地文件读取 Cloud-Init 公钥，校验各行格式。 [实现][gFormParts49] |
| G185 | [控制首次启动升级软件包][web206] | 已覆盖 | 切换 Cloud-Init 首次启动更新策略。 [实现][ghardwareL134] |
| G186 | [逐网卡配置 IPv4、IPv6、网关、DHCP 和 SLAAC][web207] [CloudInit][web208] | 已覆盖 | 分接口设置双栈地址和网关，按协议选择 DHCP 或 SLAAC。 [实现][gFormParts120] |
| G187 | [重新生成配置盘][web209] | 已覆盖 | 检测到已挂载的配置盘时可按已保存配置重新生成。 [配置][app82] |
| G188 | [没有配置盘时的状态处理][web210] | 已覆盖 | 缺少初始化配置盘时显示添加入口。 [实现][ghardwareL93] |

## 模板和克隆

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| G189 | [将停止的实例转换为模板][web211] [Config][web212] | 已覆盖 | 含不可逆提示，成功提交后刷新状态。 [实例详情][app84] |
| G190 | [查看模板摘要][web213] | 已覆盖 | 模板显示分配的计算资源。 [实现][gindex88] |
| G191 | [按模板状态调整菜单][web214] [Config][web215] | 已覆盖 | 模板隐藏电源、控制台和快照，突出克隆入口。 [实例详情][app86] |
| G192 | [模板使用完整克隆或链接克隆][web216] | 已覆盖 | 提供两种模式，App 默认完整，Web 默认链接。 [克隆与迁移][app87] |
| G193 | [选择克隆 ID 和名称][web217] | 已覆盖 | 预填集群可用 ID，可自定义克隆名称。 [实现][gtransfer13] |
| G194 | [指定克隆目标节点][web218] | 已覆盖 | 有节点选择和跨节点共享存储提示。 [克隆与迁移][app88] |
| G195 | [从指定快照克隆][web219] | 已覆盖 | 经“快照 → 选中快照 → 克隆”传入快照名。 [快照与备份][app89] |
| G196 | [为完整克隆选择目标存储][web220] | 已覆盖 | 可沿用来源或选择目标节点的可用存储。 [克隆与迁移][app90] |
| G197 | [完整克隆时选择 VM 目标磁盘格式][web221] | 已覆盖 | 完整克隆时可选目标磁盘格式。 [实现][gtransfer13] |
| G198 | [在克隆时指定资源池][web222] | 已覆盖 | 选择克隆目标所属资源池。 [实现][gtransfer13] |
| G199 | [根据模式和快照检查克隆能力、限制目标节点][web223] | 已覆盖 | 按克隆模式和快照查询服务端支持的节点及能力。 [实现][gtransfer13] |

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
| G221 | [切换备份存储，查看当前实例备份][web248] | 已覆盖 | 切换备份存储后默认仅列当前实例备份。 [实现][gBackupL31] |
| G222 | [跨 VMID 筛选和搜索备份][web249] | 已覆盖 | 可扩展到同类型所有实例，按 ID、卷名或备注搜索。 [实现][gBackupL34] |
| G223 | [检查备份格式、保护、PBS 加密及验证状态][web250] | 已覆盖 | 列表显示格式、大小、保护和存储返回的加密与验证状态。 [实现][gBackupL37] |
| G224 | [立即备份并设置模式与压缩][web251] | 已覆盖 | 可选快照、暂停或停止模式，非 PBS 提供压缩选项。 [实现][gBackupL72] |
| G225 | [设置备份备注模板][web252] [Utils][web253] | 已覆盖 | 备注模板支持多行文本和实例名等占位符。 [实现][gBackupL75] |
| G226 | [加载服务器备份默认值和存储保留策略][web254] | 已覆盖 | 切换存储后按其加载默认值和保留策略。 [实现][gBackupL58] |
| G227 | [备份后按策略清理旧副本][web255] | 已覆盖 | 非全部保留策略下可选清理，提交前提示保留规则。 [实现][gBackupL77] |
| G228 | [为本次备份选择通知方式与收件人][web256] | 已覆盖 | 可选通知系统或邮件，邮件模式需填写收件人。 [实现][gBackupL79] |
| G229 | [选择 CT 备份至 PBS 的变更检测模式][web257] | 已覆盖 | CT 备份至 PBS 时可选默认、按数据或元数据检测。 [实现][gBackupL74] |
| G230 | [立即备份时设置保护][web258] | 已覆盖 | 勾选保护新备份。 [实现][gBackupL76] |
| G231 | [修改已有备份备注][web259] | 已覆盖 | 在存储内容的“编辑属性”处理。 [存储内容][app109] |
| G232 | [更改已有备份保护][web260] | 已覆盖 | 在存储内容的“编辑属性”处理。 [存储内容][app109] |
| G233 | [删除未受保护的备份][web261] | 已覆盖 | 在存储内容确认删除，已保护时禁用。 [存储内容][app110] |
| G234 | [显示备份内的实例配置][web262] [BackupConfig][web263] | 已覆盖 | 可读取并展示备份中的原始实例配置。 [实现][gBackupL50] |
| G235 | [浏览和下载 PBS 备份内的单个文件][web264] | 已覆盖 | PBS 备份支持逐层浏览、单文件下载和目录归档下载。 [实现][gBackupL98] |
| G236 | [将备份恢复到新 ID][web265] | 已覆盖 | 预填新 ID，执行前再次查询集群确认 ID 可用。 [实现][gRestoreL40] |
| G237 | [覆盖已有实例][web266] [Restore][web267] | 已覆盖 | 仅可覆盖同节点已停止的同类实例，核对 ID 后复查保护状态、身份与配置变更。 [实现][gRestoreL39] |
| G238 | [覆盖时核验和确认客体身份不一致][web268] | 已覆盖 | 比对备份和现有客体唯一身份，冲突时必须单独授权。 [实现][gRestoreL56] |
| G239 | [选择 VM 恢复存储][web269] | 已覆盖 | 原存储可用时允许沿用原布局，也可统一指定目标存储。 [实现][gRestoreL60] |
| G240 | [生成新 MAC 地址][web270] | 已覆盖 | 可重新生成 MAC，提示静态 IP 冲突风险。 [实现][gRestoreL71] |
| G241 | [恢复后启动][web271] | 已覆盖 | 支持恢复后启动。在线恢复时自动启动。 [实现][gRestoreL74] |
| G242 | [限制恢复带宽][web272] | 已覆盖 | 可按 KiB/s 指定带宽上限。 [实现][gRestoreL67] |
| G243 | [恢复时加入 HA][web273] | 已覆盖 | 新建恢复时可选纳入 HA。 [实现][gRestoreL72] |
| G244 | [恢复时变更 CT 特权级别][web274] | 已覆盖 | 可保留源容器权限或指定特权与非特权模式。 [实现][gRestoreL69] |
| G245 | [从 PBS 在线恢复 VM][web275] | 已覆盖 | VM 来源为 PBS 时显示在线恢复选项并提示失败风险。 [实现][gRestoreL73] |
| G246 | [恢复时覆盖名称、核数、内存、VM 插槽数][web276] | 已覆盖 | 从备份读取配置作为提示，允许修改名称、核心、内存和 VM 插槽数。 [实现][gRestoreL61] |

[web1]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L90
[web2]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L34
[app1]: ../../src/guest/fields.tsx
[web3]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/form/GuestIDSelector.js#L87
[app2]: ../../src/guest/fields.tsx
[web4]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/form/GuestIDSelector.js#L56
[web5]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L118
[web6]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L56
[web7]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L135
[web8]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L95
[web9]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L126
[web10]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L86
[web11]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L195
[web12]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L194
[web13]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L294
[web14]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L294
[web15]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L267
[web16]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L267
[web17]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L144
[web18]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L154
[web19]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CreateWizard.js#L181
[web20]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Architecture.js#L60
[web21]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/OSTypeEdit.js#L44
[web22]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CDEdit.js#L79
[web23]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CDEdit.js#L109
[web24]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/OSPanel.js#L145
[web25]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SystemEdit.js#L83
[web26]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SystemEdit.js#L91
[web27]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SystemEdit.js#L115
[web28]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDEfi.js#L60
[web29]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SystemEdit.js#L169
[web30]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDTPM.js#L61
[web31]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SystemEdit.js#L146
[web32]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SystemEdit.js#L156
[web33]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDEdit.js#L201
[web34]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/MultiHDEdit.js#L7
[web35]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/MultiDiskEdit.js#L283
[web36]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDEdit.js#L261
[web37]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/form/DiskStorageSelector.js#L169
[web38]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDEdit.js#L309
[web39]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDEdit.js#L340
[web40]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDEdit.js#L397
[web41]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/ProcessorEdit.js#L130
[app15]: ../../src/guest/create.tsx
[web42]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/ProcessorEdit.js#L188
[web43]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/MemoryEdit.js#L80
[web44]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/MemoryEdit.js#L104
[web45]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/NetworkEdit.js#L80
[app16]: ../../src/guest/create.tsx
[web46]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/NetworkEdit.js#L162
[web47]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/NetworkEdit.js#L131
[web48]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/NetworkEdit.js#L104
[web49]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/NetworkEdit.js#L180
[web50]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Browser.js#L132
[web51]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestImport.js#L483
[web52]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestImport.js#L675
[web53]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestImport.js#L606
[web54]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L65
[web55]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L102
[web56]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L132
[web57]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L171
[web58]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L201
[app22]: ../../src/guest/fields.tsx
[web59]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/MPEdit.js#L230
[app23]: ../../src/guest/params.ts
[web60]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/MultiMPEdit.js#L1
[web61]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/MPEdit.js#L278
[web62]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/ResourceEdit.js#L74
[web63]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/ResourceEdit.js#L138
[web64]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L114
[web65]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L85
[web66]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L157
[app25]: ../../src/guest/create.tsx
[web67]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L219
[web68]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L278
[web69]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CreateWizard.js#L262
[web70]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/DNS.js#L35
[web71]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestStatusView.js#L61
[app26]: ../../src/guest/index.tsx
[web72]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestStatusView.js#L108
[app27]: ../../src/guest/index.tsx
[web73]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestStatusView.js#L128
[web74]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestStatusView.js#L142
[web75]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestStatusView.js#L78
[web76]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestIdentity.js#L49
[web77]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/IPView.js#L12
[web78]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestSummary.js#L64
[app32]: ../../src/guest/hardware.tsx
[web79]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L256
[web80]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L209
[web81]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestSummary.js#L96
[app34]: ../../src/ui.tsx
[web82]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestSummary.js#L105
[web83]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestSummary.js#L122
[web84]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/GuestSummary.js#L138
[web85]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L337
[web86]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L293
[web87]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L120
[web88]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L153
[web89]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/Replication.js#L240
[web90]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L445
[web91]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L392
[web92]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L390
[web93]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L337
[web94]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L410
[web95]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L357
[app40]: ../../src/infra/Firewall.tsx
[web96]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L431
[web97]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L378
[web98]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L153
[web99]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L49
[web100]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CmdMenu.js#L61
[web101]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/CmdMenu.js#L56
[web102]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L58
[app44]: ../../src/guest/index.tsx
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
[app45]: ../../src/guest/index.tsx
[web113]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L190
[web114]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L239
[app46]: ../../src/guest/hardware.tsx
[web115]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/SafeDestroyGuest.js#L10
[app47]: ../../src/guest/Destructive.tsx
[web116]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/SafeDestroyGuest.js#L21
[web117]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L839
[web118]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Resources.js#L361
[app48]: ../../src/guest/hardware.tsx
[web119]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L754
[web120]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Resources.js#L301
[web121]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Options.js#L26
[web122]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/DNS.js#L119
[web123]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Options.js#L57
[web124]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Options.js#L24
[app50]: ../../src/guest/hardware.tsx
[web125]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Options.js#L315
[web126]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Options.js#L124
[web127]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/StartupEdit.js#L32
[app52]: ../../src/guest/hardware.tsx
[web128]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/ProcessorEdit.js#L156
[web129]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/ProcessorEdit.js#L214
[web130]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/ResourceEdit.js#L109
[app54]: ../../src/guest/hardware.tsx
[web131]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/ProcessorEdit.js#L203
[app55]: ../../src/guest/hardware.tsx
[app56]: ../../src/guest/hardware.tsx
[web132]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/MemoryEdit.js#L123
[web133]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L70
[web134]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Options.js#L54
[app57]: ../../src/guest/hardware.tsx
[web135]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Options.js#L403
[web136]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Options.js#L152
[web137]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/BootOrderEdit.js#L64
[app58]: ../../src/guest/QemuDevices.tsx
[web138]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/BootOrderEdit.js#L44
[web139]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L170
[web140]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/MachineEdit.js#L136
[web141]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/MachineEdit.js#L212
[web142]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/DisplayEdit.js#L46
[web143]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/ScsiHwEdit.js#L11
[web144]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L608
[app60]: ../../src/guest/hardware.tsx
[web145]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/USBEdit.js#L85
[app61]: ../../src/guest/QemuDevices.tsx
[web146]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/USBEdit.js#L76
[web147]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/PCIEdit.js#L186
[web148]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/PCIEdit.js#L257
[web149]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L336
[web150]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SerialEdit.js#L32
[web151]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/AudioEdit.js#L21
[web152]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/RNGEdit.js#L44
[web153]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/VirtiofsEdit.js#L33
[web154]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/Browser.js#L142
[web155]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDEdit.js#L362
[web156]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/MPEdit.js#L197
[web157]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/MPEdit.js#L248
[web158]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/MPEdit.js#L355
[web159]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/IdMapField.js#L103
[web160]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDResize.js#L54
[web161]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/MPResize.js#L53
[web162]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDMove.js#L75
[web163]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Resources.js#L262
[app67]: ../../src/guest/hardware.tsx
[web164]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HDMove.js#L43
[web165]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L773
[web166]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/GuestDiskReassign.js#L136
[web167]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Resources.js#L270
[web168]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L638
[web169]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Resources.js#L239
[web170]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L479
[web171]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Resources.js#L223
[web172]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L785
[app72]: ../../src/guest/hardware.tsx
[app73]: ../../src/guest/hardware.tsx
[app74]: ../../src/guest/hardware.tsx
[web173]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/NetworkEdit.js#L109
[web174]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L284
[web175]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/NetworkEdit.js#L190
[web176]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L306
[web177]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L380
[web178]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/HardwareView.js#L306
[web179]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Network.js#L549
[app76]: ../../src/guest/hardware.tsx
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
[app77]: ../../src/guest/hardware.tsx
[web202]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CloudInit.js#L29
[web203]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CloudInit.js#L223
[app79]: ../../src/guest/hardware.tsx
[web204]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SSHKey.js#L7
[app80]: ../../src/guest/hardware.tsx
[web205]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/SSHKey.js#L30
[web206]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CloudInit.js#L273
[web207]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/IPConfigEdit.js#L79
[web208]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CloudInit.js#L306
[web209]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CloudInit.js#L79
[app82]: ../../src/guest/hardware.tsx
[web210]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/CloudInit.js#L111
[web211]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L96
[web212]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L129
[app84]: ../../src/guest/index.tsx
[web213]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/TemplateStatusView.js#L20
[web214]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js#L374
[web215]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js#L321
[app86]: ../../src/guest/index.tsx
[web216]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Clone.js#L182
[app87]: ../../src/guest/transfer.tsx
[web217]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Clone.js#L190
[app88]: ../../src/guest/transfer.tsx
[web218]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Clone.js#L169
[web219]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Clone.js#L231
[app89]: ../../src/guest/protection.tsx
[web220]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Clone.js#L250
[app90]: ../../src/guest/transfer.tsx
[web221]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Clone.js#L78
[web222]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Clone.js#L205
[web223]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Clone.js#L111
[web224]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L712
[app93]: ../../src/guest/transfer.tsx
[web225]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L46
[app94]: ../../src/guest/preflight.ts
[web226]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L273
[app95]: ../../src/guest/preflight.ts
[web227]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L551
[web228]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L429
[app96]: ../../src/guest/preflight.ts
[web229]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L140
[web230]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L724
[app97]: ../../src/guest/transfer.tsx
[web231]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L278
[web232]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L556
[web233]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L484
[web234]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L359
[web235]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L684
[web236]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L738
[web237]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L451
[web238]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Migrate.js#L760
[web239]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/tree/SnapshotTree.js#L137
[app98]: ../../src/guest/protection.tsx
[web240]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/tree/SnapshotTree.js#L180
[web241]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Snapshot.js#L65
[app99]: ../../src/guest/protection.tsx
[web242]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Snapshot.js#L83
[app100]: ../../src/guest/protection.tsx
[web243]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Snapshot.js#L11
[web244]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Snapshot.js#L94
[web245]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Snapshot.js#L110
[app101]: ../../src/guest/protection.tsx
[web246]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/tree/SnapshotTree.js#L263
[app102]: ../../src/guest/protection.tsx
[web247]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/tree/SnapshotTree.js#L294
[app103]: ../../src/guest/protection.tsx
[web248]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L100
[web249]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L128
[web250]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L330
[web251]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Backup.js#L22
[web252]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Backup.js#L257
[web253]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/Utils.js#L2150
[web254]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Backup.js#L165
[web255]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Backup.js#L109
[web256]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Backup.js#L34
[web257]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Backup.js#L73
[web258]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Backup.js#L240
[web259]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L268
[app109]: ../../src/infra/Storage.tsx
[web260]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L297
[web261]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L198
[app110]: ../../src/infra/Storage.tsx
[web262]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L216
[web263]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/BackupConfig.js#L34
[web264]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L235
[web265]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/storage/BackupView.js#L84
[web266]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/BackupView.js#L177
[web267]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L101
[web268]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L298
[web269]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L212
[web270]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L263
[web271]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L276
[web272]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L248
[web273]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L285
[web274]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L332
[web275]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L375
[web276]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Restore.js#L397

[g-stop]: ../../src/guest/Destructive.tsx
[g-hibernate]: ../../src/guest/index.tsx
[g-volume]: ../../src/guest/preflight.ts
[g-destination]: ../../src/guest/preflight.ts
[g-review]: ../../src/guest/transfer.tsx
[g-ha]: ../../src/guest/preflight.ts
[g-identity]: ../../src/guest/preflight.ts
[g-check]: ../../src/guest/transfer.tsx
[g-force]: ../../src/guest/preflight.ts
[g-track]: ../../src/guest/preflight.ts
[g-snapshot]: ../../src/guest/protection.tsx
[g-agent]: ../../src/guest/protection.tsx
[gcreate83]: ../../src/guest/create.tsx
[gcreate97]: ../../src/guest/create.tsx
[gcreate150]: ../../src/guest/create.tsx
[gcreate65]: ../../src/guest/create.tsx
[gcreate151]: ../../src/guest/create.tsx
[gcreate103]: ../../src/guest/create.tsx
[gcreate104]: ../../src/guest/create.tsx
[gcreate107]: ../../src/guest/create.tsx
[gcreate114]: ../../src/guest/create.tsx
[gcreate117]: ../../src/guest/create.tsx
[gcreate128]: ../../src/guest/create.tsx
[gcreate149]: ../../src/guest/create.tsx
[gcreate132]: ../../src/guest/create.tsx
[gcreate143]: ../../src/guest/create.tsx
[gcreate50]: ../../src/guest/create.tsx
[gcreate146]: ../../src/guest/create.tsx
[gfields31]: ../../src/guest/fields.tsx
[gDrives56]: ../../src/guest/Drives.tsx
[gDrives77]: ../../src/guest/Drives.tsx
[gDrives93]: ../../src/guest/Drives.tsx
[gDrives20]: ../../src/guest/Drives.tsx
[gDrives126]: ../../src/guest/Drives.tsx
[gDrives100]: ../../src/guest/Drives.tsx
[gDrives111]: ../../src/guest/Drives.tsx
[gFormParts71]: ../../src/guest/FormParts.tsx
[gFormParts85]: ../../src/guest/FormParts.tsx
[gFormParts110]: ../../src/guest/FormParts.tsx
[gFormParts134]: ../../src/guest/FormParts.tsx
[gFormParts49]: ../../src/guest/FormParts.tsx
[gFormParts120]: ../../src/guest/FormParts.tsx
[gFormParts42]: ../../src/guest/FormParts.tsx
[gindex88]: ../../src/guest/index.tsx
[gindex153]: ../../src/guest/index.tsx
[gQemuDevices33]: ../../src/guest/QemuDevices.tsx
[gQemuDevices97]: ../../src/guest/QemuDevices.tsx
[gtransfer13]: ../../src/guest/transfer.tsx
[g-active-12]: ../../src/guest/create.tsx
[g-active-48]: ../../src/guest/Drives.tsx
[g-active-71]: ../../src/guest/index.tsx
[g-active-72]: ../../src/guest/index.tsx
[g-active-73]: ../../src/guest/index.tsx
[g-active-77]: ../../src/guest/rights.ts
[g-active-92]: ../../src/guest/hardware.tsx
[g-active-106]: ../../src/guest/index.tsx
[g-active-121]: ../../src/guest/QemuDevices.tsx
[g-active-122]: ../../src/guest/hardware.tsx
[g-active-136]: ../../src/guest/Drives.tsx
[g-active-137]: ../../src/guest/Drives.tsx
[g-active-171]: ../../src/guest/Options.tsx
[g-active-172]: ../../src/guest/Options.tsx
[g-active-175]: ../../src/guest/Options.tsx
[g-import-25]: ../../src/guest/Drives.tsx
[g-import-38]: ../../src/guest/Import.tsx
[g-import-39]: ../../src/guest/Import.tsx
[g-import-40]: ../../src/guest/Import.tsx
[g-import-128]: ../../src/guest/Import.tsx
[gOptionsL92]: ../../src/guest/Options.tsx
[gOptionsL93]: ../../src/guest/Options.tsx
[gOptionsL97]: ../../src/guest/Options.tsx
[gOptionsL99]: ../../src/guest/Options.tsx
[gOptionsL91]: ../../src/guest/Options.tsx
[gOptionsL105]: ../../src/guest/Options.tsx
[gOptionsL106]: ../../src/guest/Options.tsx
[gOptionsL59]: ../../src/guest/Options.tsx
[gOptionsL108]: ../../src/guest/Options.tsx
[gOptionsL109]: ../../src/guest/Options.tsx
[gOptionsL110]: ../../src/guest/Options.tsx
[gOptionsL90]: ../../src/guest/Options.tsx
[gOptionsL111]: ../../src/guest/Options.tsx
[gOptionsL113]: ../../src/guest/Options.tsx
[gOptionsL112]: ../../src/guest/Options.tsx
[gOptionsL114]: ../../src/guest/Options.tsx
[gOptionsL107]: ../../src/guest/Options.tsx
[gOptionsL115]: ../../src/guest/Options.tsx
[gOptionsL116]: ../../src/guest/Options.tsx
[gOptionsL139]: ../../src/guest/Options.tsx
[gOptionsL141]: ../../src/guest/Options.tsx
[gOptionsL142]: ../../src/guest/Options.tsx
[gOptionsL143]: ../../src/guest/Options.tsx
[ghardwareL166]: ../../src/guest/hardware.tsx
[ghardwareL177]: ../../src/guest/hardware.tsx
[ghardwareL227]: ../../src/guest/hardware.tsx
[ghardwareL167]: ../../src/guest/hardware.tsx
[ghardwareL174]: ../../src/guest/hardware.tsx
[ghardwareL173]: ../../src/guest/hardware.tsx
[ghardwareL204]: ../../src/guest/hardware.tsx
[ghardwareL132]: ../../src/guest/hardware.tsx
[ghardwareL134]: ../../src/guest/hardware.tsx
[ghardwareL93]: ../../src/guest/hardware.tsx
[gBackupL31]: ../../src/guest/Backup.tsx
[gBackupL34]: ../../src/guest/Backup.tsx
[gBackupL37]: ../../src/guest/Backup.tsx
[gBackupL72]: ../../src/guest/Backup.tsx
[gBackupL75]: ../../src/guest/Backup.tsx
[gBackupL58]: ../../src/guest/Backup.tsx
[gBackupL77]: ../../src/guest/Backup.tsx
[gBackupL79]: ../../src/guest/Backup.tsx
[gBackupL74]: ../../src/guest/Backup.tsx
[gBackupL76]: ../../src/guest/Backup.tsx
[gBackupL50]: ../../src/guest/Backup.tsx
[gBackupL98]: ../../src/guest/Backup.tsx
[gRestoreL40]: ../../src/guest/Restore.tsx
[gRestoreL39]: ../../src/guest/Restore.tsx
[gRestoreL56]: ../../src/guest/Restore.tsx
[gRestoreL60]: ../../src/guest/Restore.tsx
[gRestoreL71]: ../../src/guest/Restore.tsx
[gRestoreL74]: ../../src/guest/Restore.tsx
[gRestoreL67]: ../../src/guest/Restore.tsx
[gRestoreL72]: ../../src/guest/Restore.tsx
[gRestoreL69]: ../../src/guest/Restore.tsx
[gRestoreL73]: ../../src/guest/Restore.tsx
[gRestoreL61]: ../../src/guest/Restore.tsx
[gindexL135]: ../../src/guest/index.tsx
[gindexL139]: ../../src/guest/index.tsx
[gindexL107]: ../../src/guest/index.tsx
[g-import-device]: ../../src/guest/hardware.tsx
