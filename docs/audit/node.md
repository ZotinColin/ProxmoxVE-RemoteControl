# 节点管理差异

基准为 [pve-manager 9.3.1][manager] 和 [proxmox-widget-toolkit 5.2.24][toolkit] 的 Ext JS 桌面前台。对照 [PVE Remote 0.1.3][build] 的真实连接页面与提交逻辑，未连接生产节点验证。已覆盖表示 App 有等效操作，部分覆盖表示存在可用子集或操作结果有差别。只提供终端、外部浏览器或演示数据不算独立管理功能。共核对 **211 项**，已覆盖 119 项、部分覆盖 29 项、未覆盖 63 项。

- [节点菜单][config]受权限和组件版本影响。概况、系统、磁盘等需要 `Sys.Audit`，日志需要 `Sys.Syslog`。更新和软件源可见条件为 `Sys.Audit` 或 `Sys.Modify`，刷新索引、读取待更新包变更日志和修改软件源需 `Sys.Modify`。APT 历史需要 `Sys.Audit`，其终端输出还需要 `Sys.Syslog`。旧版 Web 可能缺少访问日志、APT 历史、VRF 等入口。
- App 的系统与物理磁盘位于[节点详情][node]。[管理页][extensions]单独提供“认证与证书”和“本地存储池”，可切换目标节点。前者还包含节点订阅。下表按操作本身核对，跨页可完成的操作也计入。
- [全局与控制台](console.md)已列创建入口、资源树、任务、节点 Shell 和升级控制台。[数据中心](datacenter.md)已列批量操作、ACME 账户和插件、复制、HA 维护、共用防火墙规则编辑器。本表只列节点侧独立操作，SAN、iSCSI 目标、NVMe-oF 和 Ceph 另计。

## 节点电源、状态与备注

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| N01 | [重启节点][config] | 已覆盖 | 确认页列出运行中实例数及中断风险，提交 reboot。 [节点电源][power] |
| N02 | [关闭节点][config] | 已覆盖 | 通过节点状态操作提交 shutdown，关机前再次确认。 [节点电源][power] |
| N03 | [按电源管理权限和运行状态禁用按钮][config] | 已覆盖 | 按 Sys.PowerMgmt、节点状态及运行时间控制操作。 [实现](../../src/infra/NodeDetail.tsx) |
| N04 | [向离线节点发送 Wake-on-LAN 唤醒包][cmd] | 已覆盖 | 有权限时可向离线节点发送唤醒命令。 [实现](../../src/infra/NodeDetail.tsx) |
| N05 | [查看节点运行时长][status] | 已覆盖 | 显示 uptime 换算后的时长。 [节点信息][info] |
| N06 | [查看 CPU 使用率与平均负载][status] | 已覆盖 | 提供百分比和 loadavg 三个值。 [节点信息][info] |
| N07 | [查看 CPU 型号、逻辑处理器数及插槽数][cpu] | 已覆盖 | 展示处理器型号、逻辑核及插槽数。 [实现](../../src/infra/NodeDetail.tsx) |
| N08 | [查看当前 I/O 等待比例][status] | 已覆盖 | 显示 I/O 等待比例。 [实现](../../src/infra/NodeDetail.tsx) |
| N09 | [查看 RAM 与根分区用量][status] | 已覆盖 | 两项都显示已用和总量。 [节点信息][info] |
| N10 | [查看 KSM 共享内存][status] | 已覆盖 | 显示 KSM 共享用量。 [实现](../../src/infra/NodeDetail.tsx) |
| N11 | [查看交换空间用量][status] | 已覆盖 | 列出交换空间用量。 [实现](../../src/infra/NodeDetail.tsx) |
| N12 | [核对当前内核及构建日期][status] | 已覆盖 | 列出当前内核与版本构建信息。 [实现](../../src/infra/NodeDetail.tsx) |
| N13 | [查看 BIOS、EFI 与安全启动状态][status] | 已覆盖 | 列出引导模式及安全启动状态。 [实现](../../src/infra/NodeDetail.tsx) |
| N14 | [持续刷新节点状态][summary] | 已覆盖 | 每 15 秒请求一次。Web 概况激活时把状态刷新间隔设为 1 秒。 [节点信息][info] |
| N15 | [检查订阅与软件源是否匹配][repohealth] | 部分覆盖 | 可分开查看软件源和[订阅][sub]，缺企业源、测试源及订阅状态组合提示。 [软件源][repos] |
| N16 | [查看已安装的 PVE 相关包版本][summary] | 未覆盖 | 未请求 apt/versions。待更新列表仅含有候选更新的包。 [更新页][updates] |
| N17 | [复制完整软件版本报告][summary] | 未覆盖 | 缺版本报告和复制按钮。 [更新页][updates] |
| N18 | [查看、修改与清空节点备注][notes] | 已覆盖 | 在“节点选项”维护 description，清空时请求删除该字段。 [系统设置][settings] |
| N19 | [查看渲染后的 Markdown 备注][notes] | 未覆盖 | 只显示原始文本，链接与格式不渲染。 [系统设置][settings] |

## 节点性能历史

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| N20 | [按小时、日、周、月、年切换时段][rrdtype] | 已覆盖 | 五个 timeframe 均可选。 [性能图表][chart] |
| N21 | [切换平均值与最大值][rrdtype] | 已覆盖 | 可在 AVERAGE 与 MAX 间切换。 [实现](../../src/ui.tsx) |
| N22 | [记住上次的图表时段和聚合方式][rrdtype] | 已覆盖 | 图表记忆时间范围和聚合模式。 [实现](../../src/ui.tsx) |
| N23 | [查看 CPU 使用率趋势][summary] | 已覆盖 | 有 cpu 曲线和最新采样值。 [性能图表][chart] |
| N24 | [查看 I/O 等待趋势][summary] | 已覆盖 | CPU 图中同步查看 I/O 等待。 [实现](../../src/ui.tsx) |
| N25 | [查看平均负载趋势][summary] | 已覆盖 | 平均负载可选为单独指标。 [实现](../../src/ui.tsx) |
| N26 | [查看已用内存趋势][summary] | 已覆盖 | 节点曲线使用 memused。 [性能图表][chart] |
| N27 | [对照总内存、可用内存与 ZFS ARC 曲线][summary] | 已覆盖 | 内存视图可组合总量、可用内存与 ARC。 [实现](../../src/ui.tsx) |
| N28 | [对照网络流入与流出速率][summary] | 已覆盖 | 网络视图比较流入和流出。 [实现](../../src/ui.tsx) |
| N29 | [查看 CPU 压力停顿时间][summary] | 已覆盖 | 展示 CPU 压力停顿。 [实现](../../src/ui.tsx) |
| N30 | [查看 I/O 压力停顿时间][summary] | 已覆盖 | 展示 I/O 的部分与完全停顿。 [实现](../../src/ui.tsx) |
| N31 | [查看内存压力停顿时间][summary] | 已覆盖 | 展示内存的部分与完全停顿。 [实现](../../src/ui.tsx) |
| N32 | [查阅单个采样点的时间和值][rrdchart] | 已覆盖 | 可拖动查看所选指标的时间与读数。 [性能图表][chart] |
| N33 | [放大图表区间并撤销缩放][rrdchart] | 已覆盖 | 调整起止位置放大区间，支持还原。 [实现](../../src/ui.tsx) |

## 系统服务、主机配置与节点选项

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| N34 | [查看服务名、描述、运行状态与 systemd 单元信息][services] | 已覆盖 | 服务行显示名称、说明与运行状态。详情分别列出 service、state、active-state 和 unit-state。 [服务详情][service] |
| N35 | [切换为仅显示已安装服务][services] | 已覆盖 | 默认隐藏 unit-state 为 not-found 的单元，可取消“仅看已安装”并按名称、单元或描述搜索。 [服务列表][service] |
| N36 | [自动刷新服务列表][services] | 已覆盖 | 页面可见时每 5 秒刷新列表和已选服务状态，也可手动刷新。 [服务列表][service] |
| N37 | [启动已停止的服务][services] | 已覆盖 | 可启动已停用的服务，确认后再查询当前状态并校验操作是否可用。 [服务详情][service] |
| N38 | [对已屏蔽、未知或未安装单元禁用启动][services] | 已覆盖 | 单元状态为 masked、masked-runtime、unknown 或 not-found 时禁用启动，状态切换中或刷新失败时暂停操作。 [服务控制][nodeops] |
| N39 | [停止运行中的普通服务][services] | 已覆盖 | 允许停止运行中的普通服务，提示依赖任务中断风险，提交前复核状态。 [服务详情][service] |
| N40 | [通过服务列表的“重启”按钮请求重载][config] | 已覆盖 | “重载”提交 reload，已移除直接重启按钮。[PVE 服务接口][serviceapi]在无法热重载时可能重启服务，确认页已提示。 [服务详情][service] |
| N41 | [限制停止关键集群服务][services] | 已覆盖 | 按[节点配置][config]保护 pveproxy、pvedaemon 与 pve-cluster，不显示停止按钮，提交逻辑同时检查。 [服务控制][nodeops] |
| N42 | [按服务查看结构化日志][services] | 已覆盖 | 在[服务详情][service]展开日志，按 unit 读取结构化 journal，遇到旧版接口可切回 syslog 文本。 [节点日志][nodejournal] |
| N43 | [设置 DNS 搜索域][dns] | 已覆盖 | 有必填搜索域输入框。 [系统设置][settings] |
| N44 | [设置最多三个 IPv4 或 IPv6 DNS 服务器][dns] | 部分覆盖 | 三个地址均可录入，缺 Web 对 IP 地址格式的校验。 [系统设置][settings] |
| N45 | [查看与保存节点 hosts 文件][hosts] | 未覆盖 | 没有 hosts 文本编辑器或基于 digest 的保存。 [系统设置][settings] |
| N46 | [撤销尚未保存的 hosts 修改][hosts] | 未覆盖 | 没有原文回退操作。 [系统设置][settings] |
| N47 | [查看节点当地时间与所在时区][timeview] | 部分覆盖 | 显示时区和按手机本地时区格式化的 time。Web 使用节点 localtime，跨时区读数可能不同。 [系统设置][settings] |
| N48 | [选择并修改节点时区][timeedit] | 部分覆盖 | 支持手填时区名，缺可检索的时区列表。 [系统设置][settings] |
| N49 | [设置或清除开机自动启动延迟][options] | 部分覆盖 | 允许非负秒数并支持清除，未限制 Web 的 300 秒上限。 [系统设置][settings] |
| N50 | [设置或清除 Wake-on-LAN 的 MAC 地址][options] | 部分覆盖 | 提供文本框与清除，缺 MAC 格式校验。 [系统设置][settings] |
| N51 | [设置节点的内存气球目标使用率][options] | 未覆盖 | 未提供 ballooning-target 和默认 80% 提示。 [系统设置][settings] |
| N52 | [覆盖节点位置或沿用数据中心位置][options] | 未覆盖 | 缺 location 编辑器和继承值提示。 [系统设置][settings] |
| N53 | [录入位置名与经纬度或粘贴地图链接][location] | 未覆盖 | 没有地理坐标字段及 OpenStreetMap、Google Maps 链接解析。 [系统设置][settings] |

## 网络接口与待应用配置

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| N54 | [查看接口名、类型与活动状态][netview] | 已覆盖 | 每行显示接口、类型和活动标志。 [网络接口][network] |
| N55 | [查看接口的替代名称][netview] | 已覆盖 | 在接口列表和详情页展示服务器返回的 altnames。 [网络接口][network] |
| N56 | [跨接口比较地址、网关、端口及配置列][netview] | 部分覆盖 | 列表有双栈地址和部分成员端口。网关、MTU、备注需逐项打开，不能选择或排序列。 [网络接口][network] |
| N57 | [新建时自动寻找可用接口名][netview] | 未覆盖 | 缺 vmbr、bond、vlan 前缀的可用编号建议。 [网络接口][network] |
| N58 | [按设备类型校验接口名][netedit] | 未覆盖 | 新建只要求非空，缺按桥、绑定和 VLAN 的命名校验。 [网络接口][network] |
| N59 | [切换接口开机启动][netedit] | 已覆盖 | 可修改 autostart。 [网络接口][network] |
| N60 | [编辑或清空 IPv4 地址前缀和网关][netedit] | 部分覆盖 | 支持 cidr、gateway 和清除，缺前缀及地址格式校验。 [网络接口][network] |
| N61 | [编辑或清空 IPv6 地址前缀和网关][netedit] | 部分覆盖 | 支持 cidr6、gateway6 和清除，缺 IPv6 格式校验。 [网络接口][network] |
| N62 | [设置或重置 MTU][netedit] | 部分覆盖 | 可填数字并删除覆盖值，未限制 Web 的 1280 至 65520 范围。 [网络接口][network] |
| N63 | [修改接口备注][netedit] | 已覆盖 | 可保存及清除 comments。 [网络接口][network] |
| N64 | [创建、编辑 Linux Bridge 及桥接端口][netedit] | 已覆盖 | 支持 bridge 和 bridge_ports，可创建无端口的桥。 [网络接口][network] |
| N65 | [切换 Linux Bridge 的 VLAN 感知][netedit] | 已覆盖 | 提供 bridge_vlan_aware 开关。 [网络接口][network] |
| N66 | [限定网桥允许的 VLAN 编号和范围][netedit] | 未覆盖 | 缺 bridge_vids 及区间校验。 [网络接口][network] |
| N67 | [创建、编辑 Linux Bond 成员与模式][netedit] | 已覆盖 | 七种 Linux 模式及成员均可设置。App 默认 active-backup，Web 默认 balance-rr。 [网络接口][network] |
| N68 | [为 balance-xor 或 802.3ad 选择散列策略][netedit] | 未覆盖 | 缺 bond_xmit_hash_policy。 [网络接口][network] |
| N69 | [为 active-backup 设置首选成员][netedit] | 未覆盖 | 缺 bond-primary。 [网络接口][network] |
| N70 | [创建 Linux VLAN 并明确指定父接口和 VLAN ID][netedit] | 已覆盖 | 两项都有输入框。 [网络接口][network] |
| N71 | [按 VLAN 接口名推导并锁定父接口或标签][netedit] | 未覆盖 | 必须自行填写。编辑已有 VLAN 时也未锁定这两个字段。 [网络接口][network] |
| N72 | [创建 Open vSwitch 网桥][netview] | 未覆盖 | 创建菜单没有 OVSBridge。 [网络接口][network] |
| N73 | [创建 Open vSwitch 绑定][netview] | 未覆盖 | 创建菜单没有 OVSBond。 [网络接口][network] |
| N74 | [创建 Open vSwitch 内部端口][netview] | 未覆盖 | 创建菜单没有 OVSIntPort。 [网络接口][network] |
| N75 | [编辑 OVS 网桥端口与自定义参数][netedit] | 未覆盖 | 缺 ovs_ports 和 ovs_options，仅有通用字段。 [网络接口][network] |
| N76 | [配置 OVS 绑定模式、成员、所属桥和标签][netedit] | 未覆盖 | 缺 OVS 模式选择、ovs_bonds、ovs_bridge、ovs_tag。 [网络接口][network] |
| N77 | [指定 OVS 内部端口的桥、标签与参数][netedit] | 未覆盖 | 缺相应桥选择、标签及选项。 [网络接口][network] |
| N78 | [为适用接口指定 VRF 或清除覆盖][netedit] | 未覆盖 | 未接入[节点页][config]提供的运行中 SDN VRF 列表，也不能手填。 [网络接口][network] |
| N79 | [设置 IPv4 转发并联动 VRF 变更][netedit] | 未覆盖 | 缺 ip-forward 默认、启用、禁用三态及转发建议。 [网络接口][network] |
| N80 | [删除 Linux Bridge、Bond 或 VLAN][netview] | 已覆盖 | 可在编辑页删除，提示生效后可能断网。 [网络接口][network] |
| N81 | [移除其他已有接口配置][netview] | 未覆盖 | Web 选中接口即开启移除按钮，服务端决定能否执行。App 仅显式允许 bridge、bond、vlan。 [网络接口][network] |
| N82 | [查看待生效的配置差异][netview] | 已覆盖 | [原生层][session]保留[节点接口返回的 changes][networkapi]。有改动时可预览逐行差异和增删数量，无改动时不显示应用或撤销入口。 [网络预览][netpreview] |
| N83 | [应用全部待生效配置][netview] | 已覆盖 | 从差异预览进入确认，提示管理网中断风险并要求输入节点名。提交 PUT 前重读差异，发生变化时中止。 [网络预览][netpreview] |
| N84 | [撤销全部待生效配置][netview] | 已覆盖 | 提示将丢弃该节点所有待生效修改。确认后复核差异，未改变才提交 DELETE。 [网络预览][netpreview] |

## 系统日志与 API 访问日志

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| N85 | [查看系统日志及重启分界][journal] | 已覆盖 | 结构化日志显示时间、主机、标识符、PID、严重性和消息，单列重启分界。旧版可切回兼容文本。 [日志视图][nodejournal] |
| N86 | [实时追踪新增日志并滚动读取更早记录][journal] | 部分覆盖 | 最新页每 5 秒刷新 150 条，可通过 endcursor 向前翻页和返回最新。缺随滚动自动追加及连续增量跟踪。 [日志视图][nodejournal] |
| N87 | [按开始和结束日期检索日志][journal] | 已覆盖 | 按手机本地时间选择起止日期与分钟，换算为 Unix 时间提交 since、until。 [筛选日志][nodejournal] |
| N88 | [按最低严重性筛选][journal] | 已覆盖 | 支持从紧急至调试的严重级别，可清除筛选。 [筛选日志][nodejournal] |
| N89 | [按 systemd 单元过滤日志][journal] | 已覆盖 | 可从系统日志输入或选择单元，服务详情则预设所选单元。 [筛选日志][nodejournal] |
| N90 | [按标识符或匹配模式过滤][journal] | 已覆盖 | 读取标识符候选，允许手填通配模式并提交给节点。 [筛选日志][nodejournal] |
| N91 | [只显示内核消息][journal] | 已覆盖 | 内核模式请求 kernel=1，同时停用单元和标识符过滤。 [筛选日志][nodejournal] |
| N92 | [查看 API 访问记录的时间、用户、客户端、方法、路径与状态码][access] | 未覆盖 | 没有 access-log 页。节点系统日志和集群事件都不提供这张请求表。 [节点详情][node] |
| N93 | [展开请求详情查看请求行、HTTP 版本、响应大小与用户代理][access] | 未覆盖 | 缺逐条访问请求详情。 [节点详情][node] |
| N94 | [实时跟踪请求与向前加载旧记录][access] | 未覆盖 | 没有访问日志实时视图或历史翻页。 [节点详情][node] |
| N95 | [按起止日期和分钟查询访问记录][access] | 未覆盖 | 缺请求时间范围控件。 [节点详情][node] |
| N96 | [快速搜索客户端、用户或路径][access] | 未覆盖 | 没有跨访问记录字段的搜索。 [节点详情][node] |
| N97 | [按用户标识过滤并切换精确匹配][access] | 未覆盖 | 缺用户过滤条件与精确匹配开关。 [节点详情][node] |
| N98 | [按客户端 IP 筛选请求][access] | 未覆盖 | 缺 IPv4 或 IPv6 客户端筛选。 [节点详情][node] |
| N99 | [按 HTTP 方法和路径筛选][access] | 未覆盖 | 缺请求方法选择及路径包含条件。 [节点详情][node] |
| N100 | [按状态码或成功、错误、客户端错误、服务端错误筛选][access] | 未覆盖 | 没有 HTTP 状态筛选。 [节点详情][node] |
| N101 | [从请求行直接套用客户端、用户或路径过滤器][access] | 未覆盖 | 缺请求上下文菜单及清空多项过滤器的操作。 [节点详情][node] |
| N102 | [查看区间请求和错误总量及时间分布][stats] | 未覆盖 | 缺统计窗口和时间直方图。 [节点详情][node] |
| N103 | [按客户端、用户、路径组或状态归类统计][stats] | 未覆盖 | 缺分组请求数、客户端与服务端错误数及最后出现时间。 [节点详情][node] |
| N104 | [识别访问日志统计不完整的情况][stats] | 未覆盖 | 无部分文件不可读或按日期命名的轮转文件未计入的警告。 [节点详情][node] |

## 更新、固件与软件源

[官方固件指南][firmware]分别说明设备持久固件、运行时固件与 CPU 微码。这个版本的[桌面节点菜单][config]没有独立硬件刷写向导。软件源提供的 pve-firmware 或已安装的微码包若有候选更新，会作为软件包处理。厂商工具刷写、首次安装微码包和引导后核对微码版本不计为 Web 按钮。Web 的 root@pam 升级控制台与 App 的普通终端差别已计入 [C96](console.md)。

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| N105 | [刷新 APT 索引][apt] | 已覆盖 | 可提交更新索引任务，完成后可手动刷新列表。 [更新页][updates] |
| N106 | [核对待更新软件包、当前版本与候选版本][apt] | 已覆盖 | 列表显示包名、标题及旧版到新版，支持搜索。适用于进入此列表的[运行时固件包][firmware]。 [更新页][updates] |
| N107 | [按软件包来源分组查看更新][apt] | 部分覆盖 | 详情展示单个 Origin，列表未按来源分组计数。 [更新页][updates] |
| N108 | [展开全部待更新包的详细说明][apt] | 部分覆盖 | 单个包可查看 Description，缺全列表展开开关。 [更新页][updates] |
| N109 | [阅读所选候选版本的变更日志][apt] | 未覆盖 | 只有描述，没有 apt/changelog 详情。 [更新页][updates] |
| N110 | [汇总全部待更新包的变更日志][apt] | 未覆盖 | 缺 update-changelogs 汇总。 [更新页][updates] |
| N111 | [复制待安装或升级的软件包清单][apt] | 未覆盖 | 无批量复制包名、架构、版本及动作的入口。 [更新页][updates] |
| N112 | [按配置文件查看启用状态、URI、发行套件和组件][repositories] | 已覆盖 | 文件路径分组，逐源展示 URIs、Suites 与 Components。 [软件源][repos] |
| N113 | [查看软件源类型、来源、额外选项与注释][repositories] | 部分覆盖 | 仅把 infos 中的消息列在下方，缺 Types、Options、Comment 和按行关联的来源。 [软件源][repos] |
| N114 | [启用或禁用已有软件源][repositories] | 已覆盖 | 使用文件路径、索引与 digest 提交变更。 [软件源][repos] |
| N115 | [添加尚未配置的标准软件源][repositories] | 已覆盖 | 列出无状态的 standard-repos 条目，按 handle 添加。 [软件源][repos] |
| N116 | [比较标准软件源的用途及配置状态][repositories] | 部分覆盖 | 可查已配置条目并添加缺少的源。添加页只列名称与标识，未展示描述与已配置状态对照。 [软件源][repos] |
| N117 | [定位软件源解析错误、混用发行套件和组件警告][repositories] | 部分覆盖 | 展示错误文件、异常和消息，缺按源及字段定位、混用套件和非生产源的汇总提示。 [软件源][repos] |
| N118 | [查看历次 APT 操作的时间、持续时长、命令和结果][history] | 未覆盖 | 缺 APT 历史列表，当前候选包中没有历史命令。 [更新页][updates] |
| N119 | [展开历史命令并核对请求人、备注和变化摘要][history] | 未覆盖 | 没有事务详情。 [更新页][updates] |
| N120 | [按成功、失败、中断或起止日期过滤历史][history] | 未覆盖 | 没有结果选择和时间区间筛选。 [更新页][updates] |
| N121 | [仅显示 Debian 或 Ceph 主版本升级][history] | 未覆盖 | 缺 Major Upgrades 过滤。 [更新页][updates] |
| N122 | [按包名、命令行或操作用户搜索历史][history] | 未覆盖 | 只能搜索当前候选包。 [更新页][updates] |
| N123 | [检查单次操作的包动作、架构、新旧版本和自动安装标志][history] | 未覆盖 | 无事务内安装、重装、升级、降级、删除等变化列表。 [更新页][updates] |
| N124 | [复制单次事务的软件包变化清单][history] | 未覆盖 | 缺历史操作导出到剪贴板的功能。 [更新页][updates] |
| N125 | [展开或折叠单次事务各包的变更日志][historylogs] | 未覆盖 | 没有历史变更日志汇总视图。 [更新页][updates] |
| N126 | [查看某个包在指定版本区间的变更记录][packagelog] | 未覆盖 | 缺版本起点与终点选择。 [更新页][updates] |
| N127 | [查看 APT 事务的终端输出][history] | 未覆盖 | 缺按事务查看安装输出的功能。Web 还需 Sys.Syslog。 [更新页][updates] |

## TLS 证书和节点 ACME 配置

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| N128 | [列出证书并查看文件名及有效期][certs] | 已覆盖 | 节点系统页可查简要信息，管理页有生效、到期时间及过期提示。 [证书详情][cert] |
| N129 | [查看证书主题、签发者、备用名称及指纹][certs] | 已覆盖 | 证书详情可查 subject、issuer、SAN 和 SHA-256 指纹。 [证书详情][cert] |
| N130 | [核对公钥算法、位数和原始 PEM 内容][certs] | 已覆盖 | 展示公钥信息并可展开 PEM。 [证书详情][cert] |
| N131 | [粘贴证书链和私钥上传自定义证书][certs] | 已覆盖 | 两个文本框可输入 PEM，已有自定义证书时允许沿用原私钥。 [证书详情][cert] |
| N132 | [从文件读取私钥或证书链][certs] | 未覆盖 | 仅支持文本输入，没有证书文件选择器。 [证书详情][cert] |
| N133 | [替换证书并立即重启 pveproxy][certs] | 已覆盖 | 可选择立即重启，App 默认稍后重启。Web 直接请求重启。 [证书详情][cert] |
| N134 | [删除自定义证书并恢复自动生成的节点证书][certs] | 已覆盖 | 仅对 pveproxy-ssl.pem 显示删除按钮，确认后指定 restart=1。 [证书详情][cert] |
| N135 | [在服务重启后恢复证书页面][certs] | 部分覆盖 | 有指纹变化与断连提示，并触发列表刷新。缺 Web 重启后延时重载的处理。 [证书详情][cert] |
| N136 | [从已有 ACME 账户中选择节点使用的账户][acme] | 部分覆盖 | 可填 account 属性串，缺可用账户选择与有效性检查。 [自动签发][acmenode] |
| N137 | [首次添加账户后自动用于当前节点][acme] | 部分覆盖 | [账户页][acct]能注册，须手动回节点证书页关联。 [自动签发][acmenode] |
| N138 | [合并展示独立验证域名、DNS 域名及插件][acme] | 部分覆盖 | 显示 acme 和 acmedomain0 至 acmedomain4 原文，没有按域名、验证方式和插件拆列。 [自动签发][acmenode] |
| N139 | [添加、修改或移除独立验证域名][acme] | 部分覆盖 | 可手动维护 acme 中的域名列表，缺逐个编辑与域名校验。 [自动签发][acmenode] |
| N140 | [添加、修改或移除 DNS 验证域名][acme] | 部分覆盖 | 可填写五个配置项并清空，需手动选择空位、输入插件标识和属性串。 [自动签发][acmenode] |
| N141 | [切换验证方式并自动迁移域名配置][acme] | 未覆盖 | 缺 standalone 与 DNS 切换时自动在 acme 和 acmedomain 项间迁移的逻辑。 [自动签发][acmenode] |
| N142 | [立即签发或重新签发节点证书][acme] | 部分覆盖 | 可发起申请，未带 Web 的 force=1，也未按已选择账户和域名数启用按钮。另有续期及吊销入口。 [自动签发][acmenode] |

## 节点防火墙

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| N143 | [启用或禁用节点防火墙][fw] | 已覆盖 | 可在节点防火墙选项中切换，提示管理连接风险。 [节点防火墙][firewall] |
| N144 | [设置 NDP 邻居发现][fw] | 已覆盖 | 支持 ndp 开关。 [节点防火墙][firewall] |
| N145 | [启停 TCP 标记过滤][fw] | 已覆盖 | 支持 tcpflags 开关。 [节点防火墙][firewall] |
| N146 | [启停 SMURFS 过滤][fw] | 已覆盖 | 提供 SMURFS 过滤开关。 [实现](../../src/infra/Firewall.tsx) |
| N147 | [设置最大跟踪连接数][fw] | 已覆盖 | 可配置 nf_conntrack_max。 [实现](../../src/infra/Firewall.tsx) |
| N148 | [设置已建立 TCP 连接的跟踪超时][fw] | 已覆盖 | 可设置已建立连接的超时值。 [实现](../../src/infra/Firewall.tsx) |
| N149 | [配置入站和出站日志级别][fw] | 已覆盖 | 可分别选择关闭或各级别日志。 [节点防火墙][firewall] |
| N150 | [设置转发日志级别][fw] | 已覆盖 | 可选转发日志级别。 [实现](../../src/infra/Firewall.tsx) |
| N151 | [设置 TCP 标记过滤日志级别][fw] | 已覆盖 | 可选 TCP 标志日志级别。 [实现](../../src/infra/Firewall.tsx) |
| N152 | [设置 SMURFS 过滤日志级别][fw] | 已覆盖 | 可选 SMURFS 日志级别。 [实现](../../src/infra/Firewall.tsx) |
| N153 | [切换 nftables 后端][fw] | 已覆盖 | 可切换 nftables 后端。 [实现](../../src/infra/Firewall.tsx) |
| N154 | [查看节点防火墙日志][config] | 已覆盖 | 独立日志页读取 firewall/log，可按关键词过滤已加载文本。 [节点防火墙][firewall] |
| N155 | [实时跟踪或按时间范围查询防火墙日志][fwlog] | 已覆盖 | 日志可实时跟随或指定查询时间。 [实现](../../src/infra/Firewall.tsx) |

## 物理磁盘与 S.M.A.R.T.

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| N156 | [查看设备路径、容量、型号、序列号与当前用途][disklist] | 已覆盖 | 物理磁盘列表及详情展示 devpath、size、model、serial 和 used。 [物理磁盘][disk] |
| N157 | [查看磁盘介质类型与厂商][disklist] | 已覆盖 | 设备页列出 vendor、型号、介质类型、传输接口和序列号。 [物理磁盘][disk] |
| N158 | [查看磁盘是否已挂载][disklist] | 已覆盖 | 设备页展示 mounted，分区列表也标注服务器返回的挂载状态。 [物理磁盘][disk] |
| N159 | [查看 GPT 标志][disklist] | 已覆盖 | 设备详情展示 gpt，未返回时显示空缺。 [物理磁盘][disk] |
| N160 | [展开整盘查看分区与各分区用途][disklist] | 已覆盖 | 请求 include-partitions，在整盘详情的分区页显示各分区路径、用途和容量，兼容内嵌 partitions 和按 parent 关联的记录。 [物理磁盘][disk] |
| N161 | [查看磁盘健康状态][disklist] | 已覆盖 | 列表与设备页显示健康状态，S.M.A.R.T. 页展示最新检测结果。 [物理磁盘][disk] |
| N162 | [查看换算后的磨损百分比][disklist] | 已覆盖 | 按 Web 公式显示 100 减去 wearout 后的百分比，无有效数字时显示空缺。 [换算逻辑][nodeops]及[设备页][disk] |
| N163 | [查看原始文本型 S.M.A.R.T. 输出][smart] | 已覆盖 | 服务器返回文本时使用等宽区域展示。 [物理磁盘][disk] |
| N164 | [查看属性编号、名称、标记和原始值][smart] | 已覆盖 | 属性列表显示编号、名称与原始值，展开可看标志。原始值按 raw、value 顺序回退。 [磁盘健康][disk] |
| N165 | [比较标准化值、阈值、最差值与失败标志][smart] | 已覆盖 | 展开属性可比对标准化值、阈值、最差值、标志及失败状态。 [磁盘健康][disk] |
| N166 | [在详情窗口重新读取健康数据][smart] | 已覆盖 | 可在 S.M.A.R.T. 页刷新健康值与明细，失败可原位重试。 [磁盘健康][disk] |
| N167 | [在未使用的整盘上初始化 GPT][disklist] | 未覆盖 | 无初始化操作。Web 会检查父盘关系与用途。 [物理磁盘][disk] |
| N168 | [擦除所选设备并在确认前核对容量、用途与序列号][disklist] | 未覆盖 | 物理磁盘页只读。删除本地存储池与独立擦盘是两项操作。 [物理磁盘][disk] |

## 本地卷组、精简池与目录

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| N169 | [创建本地存储时选择空闲整盘][pooldisk] | 已覆盖 | 可通过路径、容量、型号和序列号选择，排除已用及已挂载设备。 [设备选择与创建][device] |
| N170 | [选择未占用的分区作为本地存储设备][pooldisk] | 未覆盖 | [LVM][lvm]、[LVM-Thin][thin]、[目录][directory]与[ZFS][zfs]创建窗都请求分区。App 只请求 unused，未启用分区选择。 [设备选择与创建][device] |
| N171 | [查看 LVM 卷组及其物理卷][lvm] | 已覆盖 | 列出 VG 和下属 PV 的名称、容量与空闲量。 [存储池详情][pools] |
| N172 | [核对逻辑卷数量和已分配比例][lvm] | 未覆盖 | 未显示 lvcount 或分配百分比。 [存储池详情][pools] |
| N173 | [从所选设备创建 LVM 卷组][lvm] | 已覆盖 | 支持名称和磁盘，提交前提示写入设备的风险。 [设备选择与创建][device] |
| N174 | [销毁指定 LVM 卷组][lvm] | 已覆盖 | 通过卷组名称定位，要求[手输名称][remove]确认。 [存储池详情][pools] |
| N175 | [查看 LVM-Thin 精简池及所属卷组][thin] | 已覆盖 | 展示 vg、lv、数据已用量与总容量。 [存储池详情][pools] |
| N176 | [比较精简池数据和元数据利用率][thin] | 部分覆盖 | 显示两组已用量和总容量，没有对应百分比及进度条。 [存储池详情][pools] |
| N177 | [从空闲设备创建 LVM-Thin 池][thin] | 已覆盖 | 支持磁盘、名称和同时添加存储选项。 [设备选择与创建][device] |
| N178 | [销毁指定卷组中的精简池][thin] | 部分覆盖 | 按池名及 volume-group 提交删除。确认框只要求池名，Web 要求卷组名和池名组合。 [存储池详情][pools] |
| N179 | [查看目录挂载点、设备和文件系统类型][directory] | 已覆盖 | 可查 path、device、type。 [存储池详情][pools] |
| N180 | [查看挂载选项和 systemd 单元][directory] | 已覆盖 | 展示 options、unitfile。 [存储池详情][pools] |
| N181 | [格式化所选设备并创建目录][directory] | 已覆盖 | 支持指定名称和 ext4 或 XFS。 [设备选择与创建][device] |
| N182 | [销毁目录挂载][directory] | 已覆盖 | 使用挂载路径末段作为名称，提示将卸载并移除挂载单元。 [存储池详情][pools] |
| N183 | [销毁时选择是否清理关联存储配置][destroy] | 已覆盖 | 四类本地对象共用 cleanup-config 开关。App 默认不勾选，Web 默认勾选。 [存储池详情][pools] |
| N184 | [销毁时独立选择是否清理磁盘标签和残留][destroy] | 未覆盖 | Web 默认选中 Cleanup Disks。App 没有 cleanup-disks 选项，实际行为取决于服务器默认值。 [存储池详情][pools] |

## 本地 ZFS

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| N185 | [查看池容量、已分配与剩余空间][zfs] | 已覆盖 | 展示 size、alloc 和 free。 [存储池详情][pools] |
| N186 | [检查池健康、碎片率和重复数据删除信息][zfs] | 已覆盖 | 展示 health、frag、dedup。 [存储池详情][pools] |
| N187 | [查看最近扫描、池状态、建议操作和错误][zdetail] | 已覆盖 | 显示 scan、status、action 和 errors。 [存储池详情][pools] |
| N188 | [展开设备树并检查设备状态、读写和校验错误][zdetail] | 部分覆盖 | 可看上级名称、状态与三个错误计数。层次平铺，存在 read 值时不同时显示 msg。 [存储池详情][pools] |
| N189 | [设置池名并排除 ZFS 保留名][zfs] | 部分覆盖 | 有首字母和字符集限制，缺 mirror、raidz、draid、spare 前缀、log 及长度限制。 [设备选择与创建][device] |
| N190 | [创建单盘或镜像池][zfs] | 已覆盖 | 有 single、mirror，并检查选择数量。 [设备选择与创建][device] |
| N191 | [创建 RAID10 池][zfs] | 已覆盖 | 支持四块及以上偶数块设备。 [设备选择与创建][device] |
| N192 | [创建 RAIDZ、RAIDZ2 或 RAIDZ3 池][zfs] | 已覆盖 | 三个级别均可选，表单按级别检查最少设备数。 [设备选择与创建][device] |
| N193 | [选择 dRAID、dRAID2 或 dRAID3][zfs] | 未覆盖 | RAID 级别没有 dRAID 系列。 [设备选择与创建][device] |
| N194 | [设置 dRAID 数据设备与热备数量][zfs] | 未覆盖 | 缺 draid-config 的 data 及 spares。 [设备选择与创建][device] |
| N195 | [设置压缩算法][zfs] | 已覆盖 | 支持 on、off、gzip、lz4、lzjb、zle、zstd。 [设备选择与创建][device] |
| N196 | [设置扇区大小指数 ashift][zfs] | 已覆盖 | 默认值 12，允许 9 至 16。 [设备选择与创建][device] |
| N197 | [调整选中磁盘的顺序][multidisk] | 部分覆盖 | 按勾选次序提交设备列表，缺单独的 Order 序号编辑。 [设备选择与创建][device] |
| N198 | [创建前看到硬件 RAID 控制器兼容性警告][zfs] | 未覆盖 | 只有设备数据丢失提示，缺针对 ZFS 的硬件 RAID 提示。 [设备选择与创建][device] |
| N199 | [销毁 ZFS 池][zfs] | 已覆盖 | 使用池名定位，需[手输名称][remove]并确认。 [存储池详情][pools] |
| N200 | [创建本地池或目录时选择是否加入 PVE 存储][zfs] | 已覆盖 | [卷组][lvm]、[精简池][thin]、[目录][directory]和 ZFS 共用 add_storage 勾选框，默认选中。 [设备选择与创建][device] |

## 节点订阅与系统报告

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| N201 | [查看订阅状态和服务器返回的说明][subscription] | 已覆盖 | 展示订阅状态、服务器消息及等级。 [节点订阅][sub] |
| N202 | [核对产品类型和订阅密钥][subscription] | 部分覆盖 | 产品名仅在没有消息时显示，密钥只显示末四位。Web 展示服务器返回的密钥字段。 [节点订阅][sub] |
| N203 | [查看服务器标识和处理器插槽数][subscription] | 已覆盖 | 显示 serverid 和 sockets。 [节点订阅][sub] |
| N204 | [查看上次检查和下次到期日期][subscription] | 已覆盖 | 展示 checktime 和 nextduedate。 [节点订阅][sub] |
| N205 | [查看签名或离线订阅标志][subscription] | 未覆盖 | 没有 signature 对应的 Signed/Offline 状态。 [节点订阅][sub] |
| N206 | [添加或更换节点订阅密钥][subscription] | 已覆盖 | 可在密钥输入框提交替换。 [节点订阅][sub] |
| N207 | [在提交前识别订阅密钥与节点架构不匹配][subscription] | 未覆盖 | 未按 arm64 与 amd64 检查密钥标识。Web 在已知节点架构时校验。 [节点订阅][sub] |
| N208 | [强制在线检查订阅][subscription] | 已覆盖 | 提交 force=1，结束后刷新详情。 [节点订阅][sub] |
| N209 | [移除订阅密钥][subscription] | 已覆盖 | 获取现有密钥后提供删除并要求确认。 [节点订阅][sub] |
| N210 | [生成并查看系统报告][subscription] | 未覆盖 | 未调用节点 report，也没有报告查看窗。 [节点订阅][sub] |
| N211 | [下载带节点名和时间戳的文本报告][subscription] | 未覆盖 | 未提供系统报告文件保存。 [节点订阅][sub] |

[manager]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/debian/changelog#L1
[config]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/Config.js
[cmd]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/CmdMenu.js#L99-L157
[status]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/StatusView.js
[summary]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/Summary.js
[options]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/NodeOptionsView.js
[certs]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/Certificates.js
[acme]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/ACME.js#L243-L808
[fw]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/FirewallOptions.js#L62-L88
[lvm]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/LVM.js
[thin]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/LVMThin.js
[directory]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/Directory.js
[destroy]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/SafeDestroyStorage.js
[zfs]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/ZFS.js
[subscription]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/Subscription.js
[toolkit]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/debian/changelog#L1
[cpu]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/Utils.js#L1212-L1224
[repohealth]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/NodeInfoRepoStatus.js
[notes]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/NotesView.js
[rrdtype]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/form/RRDTypeSelector.js
[rrdchart]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/RRDChart.js
[services]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/node/ServiceView.js
[dns]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/node/DNSEdit.js
[hosts]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/node/HostsView.js
[timeview]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/node/TimeView.js
[timeedit]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/node/TimeEdit.js
[location]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/LocationEdit.js
[netview]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/node/NetworkView.js
[netedit]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/node/NetworkEdit.js
[journal]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/JournalView.js
[access]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/AccessLogView.js
[stats]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/AccessLogStats.js
[apt]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/node/APT.js
[repositories]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/node/APTRepositories.js
[history]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/node/APTHistory.js
[historylogs]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/node/APTHistoryChangelogs.js
[packagelog]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/PackageChangelog.js
[fwlog]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/LogView.js
[disklist]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/DiskList.js
[smart]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/DiskSmart.js
[pooldisk]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/form/DiskSelector.js
[zdetail]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/ZFSDetail.js
[multidisk]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/form/MultiDiskSelector.js
[firmware]: https://github.com/proxmox/pve-docs/blob/a253d3b3f2488a87286ff0e4b444b75ef9c2a970/firmware-updates.adoc
[build]: ../../package.json#L3
[extensions]: ../../src/Extensions.tsx#L9-L22
[node]: ../../src/infra/NodeDetail.tsx#L11-L38
[power]: ../../src/infra/NodeDetail.tsx#L40-L54
[info]: ../../src/infra/NodeDetail.tsx#L40-L69
[settings]: ../../src/infra/NodeDetail.tsx#L93-L129
[repos]: ../../src/infra/NodeDetail.tsx#L149
[updates]: ../../src/infra/NodeDetail.tsx#L24-L35
[chart]: ../../src/ui.tsx#L72-L120
[service]: ../../src/infra/NodeServices.tsx
[network]: ../../src/infra/NodeNetwork.tsx
[log]: ../../src/infra/shared.tsx#L100
[cert]: ../../src/AccessExtras.tsx#L95-L130
[acmenode]: ../../src/AccessExtras.tsx#L132-L155
[acct]: ../../src/AccessExtras.tsx#L156-L210
[firewall]: ../../src/infra/Firewall.tsx#L12-L42
[disk]: ../../src/infra/NodeDisks.tsx
[device]: ../../src/Disks.tsx#L105-L153
[pools]: ../../src/Disks.tsx#L40-L103
[remove]: ../../src/Disks.tsx#L15-L30
[sub]: ../../src/AccessExtras.tsx#L238
[netpreview]: ../../src/infra/NodeNetwork.tsx#L34-L68
[nodejournal]: ../../src/infra/NodeJournal.tsx
[nodeops]: ../../src/infra/nodeOps.ts
[session]: ../../app/src/main/java/com/zotincolin/pveremote/PveSession.kt
[serviceapi]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/PVE/API2/Services.pm#L455-L494
[networkapi]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/PVE/API2/Network.pm#L472-L476
