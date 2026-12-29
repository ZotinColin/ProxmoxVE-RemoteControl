# 数据中心管理功能对照

以 [pve-manager 9.3.1](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/debian/changelog) 的[桌面数据中心菜单](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/Config.js)和 [proxmox-widget-toolkit 5.2.24](https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/debian/changelog) 为基准，对比 [PVE Remote 0.1.3](../../package.json) 的页面、表单与请求。表中 Web 操作链接到固定提交，末列链接到对应的 App 实现或最接近的现有入口。共核对 **204 项**，已覆盖 134 项、部分覆盖 22 项、未覆盖 48 项。

“已覆盖”表示 App 有完成所列操作的入口及提交逻辑。“部分覆盖”表示仅能完成部分流程、字段或对象范围。“未覆盖”也包括能选择类型但填不齐必需字段的情形。仅核对源码，未在实际集群执行这些操作。浏览器跳转、终端手工命令和演示数据均不计入。

- 集群成员关系、账号权限和组件版本会改变菜单。已加入集群的节点不能再次创建或加入，独立节点没有跨节点迁移。此版 Web 的集群 ACME 入口还要求 `root@pam`。
- [HA 组自 PVE 9.0 起已弃用](https://github.com/proxmox/pve-docs/blob/a253d3b3f2488a87286ff0e4b444b75ef9c2a970/ha-manager.adoc#L609-L616)。App 的旧版组兼容入口不抵扣亲和规则缺口。Fabric、令牌策略、自定义 CPU 模型及[通知表达式](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/Utils.js#L2347)均按此快照判定，不推定旧版有相同能力。
- [全局操作、登录和集群日志](console.md)另列。存储、SAN、Ceph、节点证书与实例操作由相应分项核对。此处对照数据中心菜单及关联的资源池、网络对象页面。

## 集群、总览和批量操作

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| D01 | [查看集群名称、节点数与配置版本][web1] | 已覆盖 | 数据中心展示集群名、在线数与节点总数、配置版本。 [中心选项][app-dc] |
| D02 | [查看仲裁和成员在线状态][web2] | 已覆盖 | 显示仲裁是否满足，节点可继续进入详情。 [中心选项][app-dc] |
| D03 | [对比各节点地址、支持等级、负载与运行时长][web3] | 部分覆盖 | 节点列表有地址和状态，使用率与运行时长需逐台查看，缺少支持等级对照。 [节点][app-node] |
| D04 | [统计 VM 与容器各状态数量][web4] | 部分覆盖 | 概览统计运行中和总数，未分别汇总暂停、停止与模板。 [概览][app-overview] |
| D05 | [查看集群 CPU、内存和存储汇总用量][web5] | 未覆盖 | 首页图表针对所选节点，存储卡显示可用项数。 [概览][app-overview] |
| D06 | [检查集群订阅一致性][web5] | 部分覆盖 | 可逐节点查看订阅，未汇总未订阅或等级混用情况。 [订阅][app-sub] |
| D07 | [查看和编辑数据中心备注][web6] | 已覆盖 | 数据中心选项可读写 description。 [中心选项][app-dc] |
| D08 | [查看集群节点 ID、票数及链路][web1] | 部分覆盖 | 展示名称和一个 IP，未列成员 ID、投票数及各 Corosync 链路。 [中心选项][app-dc] |
| D09 | [创建集群并指定集群网络][web7] | 未覆盖 | 无集群创建向导与链路配置。 [中心选项][app-dc] |
| D10 | [查看和复制加入信息][web7] | 未覆盖 | 无对端地址、集群指纹及加入信息串的导出操作。 [中心选项][app-dc] |
| D11 | [辅助或手动加入集群][web7] | 未覆盖 | 无粘贴信息、指定对端、验证指纹和选择集群链路的加入流程。 [中心选项][app-dc] |
| D12 | [批量启动选定实例][web6] | 部分覆盖 | 可在一个节点全部启动，无法跨节点勾选部分实例。 [节点][app-node] |
| D13 | [批量关机并配置超时与强制停止][web8] | 部分覆盖 | 可整节点关机，固定不强制停止，未提供实例选择与超时参数。 [节点][app-node] |
| D14 | [批量挂起实例][web6] | 未覆盖 | 无批量挂起入口。 [节点][app-node] |
| D15 | [批量迁移实例][web6] | 未覆盖 | 无批量迁移向导。Web 在独立节点隐藏此项。 [节点][app-node] |
| D16 | [按标签、池、HA 等筛选批量对象并控制并发][web8] | 未覆盖 | 资源搜索结果不能转为批量操作对象，未提供本次操作的并发值。 [节点][app-node] |
| D17 | [按订阅等级打开支持、论坛、手册和缺陷跟踪][web9] | 未覆盖 | 管理页只有服务器 Web 入口，未提供分类支持页。 [管理菜单][app-manage] |
| D18 | [按用户能力展示数据中心管理入口][web6] | 已覆盖 | 按 Sys.Audit、存储分配和映射权限筛选管理入口，保留个人账户管理。 [管理菜单][app-manage] |

## 数据中心选项

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| D19 | [配置键盘布局与默认控制台][web10] | 已覆盖 | 可填写布局、选择 noVNC、SPICE 或 xterm.js。这里核对的是服务器默认值。 [中心选项][app-dc] |
| D20 | [配置 HTTP 代理、发信地址与 MAC 前缀][web10] | 已覆盖 | 编辑器提供三项并可清空覆盖值。 [中心选项][app-dc] |
| D21 | [设置批量操作最大工作进程数][web11] | 已覆盖 | 可设置 max_workers。 [中心选项][app-dc] |
| D22 | [设置迁移传输方式与网络][web12] | 未覆盖 | 未提供集群迁移网络选项。 [中心选项][app-dc] |
| D23 | [设置复制传输方式与网络][web13] | 未覆盖 | 单项复制计划仅有目标、时刻和限速等字段。 [中心选项][app-dc] |
| D24 | [设置 HA 关机策略][web14] | 未覆盖 | 未提供节点关机时 HA 行为选择。 [中心选项][app-dc] |
| D25 | [设置集群资源调度模式][web15] | 未覆盖 | 无按资源数、静态负载或动态负载调度的选项。 [中心选项][app-dc] |
| D26 | [设置启动时及自动再平衡][web15] | 未覆盖 | 无自动再平衡开关、阈值、方法、持续时间与最小改善值。 [中心选项][app-dc] |
| D27 | [配置旧版 U2F AppID 与来源][web16] | 未覆盖 | 无 U2F 集群参数，Web 标明 U2F 已弃用。 [中心选项][app-dc] |
| D28 | [配置 WebAuthn 依赖方、域 ID 与来源][web17] | 未覆盖 | 无集群级 WebAuthn 设置或自动填充。 [中心选项][app-dc] |
| D29 | [设置默认、恢复、迁移、克隆及搬盘带宽][web18] | 未覆盖 | 仅有部分单次任务限速，未提供这些全局默认值。 [中心选项][app-dc] |
| D30 | [设置下一实例 ID 范围、唯一性与强制约束][web19] | 未覆盖 | 创建时能查询可用 ID，无全局分配策略编辑。 [中心选项][app-dc] |
| D31 | [设置令牌过期、延长与权限隔离政策][web20] | 已覆盖 | 在 API 令牌页设置集群最长寿命、默认到期、禁止延长、重新生成例外和权限隔离，需版本支持 token-policy。 [令牌策略][app-token] |
| D32 | [定制标签形状、顺序、大小写和颜色][web21] | 未覆盖 | 无集群标签样式配置或预览。 [中心选项][app-dc] |
| D33 | [管理用户可用标签及注册标签][web22] | 未覆盖 | 不能设置标签访问模式、预定义清单和已注册标签。 [中心选项][app-dc] |
| D34 | [编辑登录同意文本][web23] | 未覆盖 | 数据中心选项中没有 consent-text。 [中心选项][app-dc] |
| D35 | [编辑数据中心位置][web24] | 未覆盖 | 缺 location 编辑器。 [中心选项][app-dc] |

## 用户、令牌、用户组、角色与授权

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| D36 | [查看用户及启用状态][web25] | 已覆盖 | 用户列表有账户、姓名、邮件和启用状态，可搜索账户与组。 [权限列表][app-access] |
| D37 | [创建、编辑、禁用与删除用户][web26] | 已覆盖 | 按用户名与认证域创建，可维护密码、姓名、邮箱、组、日期、备注与启用状态，保留 root@pam。 [用户编辑][app-user] |
| D38 | [选择认证域、组和失效日期][web26] | 已覆盖 | 创建时选择认证域，支持多选用户组及日历指定失效日期。 [用户编辑][app-user] |
| D39 | [更改密码并确认][web25] | 已覆盖 | 两次输入核对，要求至少 8 位，支持验证当前操作员密码。 [用户编辑][app-user] |
| D40 | [查看用户在各路径上的实际授权][web27] | 已覆盖 | 按资源路径列出用户的有效权限，逐条标注是否继承。 [实际权限][app-effective] |
| D41 | [解锁用户的二次认证][web28] | 已覆盖 | 显示 TOTP 锁定或暂时锁定期限，有管理权限时可解锁。 [双因素][app-tfa] |
| D42 | [跨用户列出令牌、权限隔离和到期日][web29] | 已覆盖 | 汇总用户令牌，按用户或令牌搜索，显示权限隔离和到期时间。 [令牌管理][app-token] |
| D43 | [创建 API 令牌并取回一次性密钥][web30] | 已覆盖 | 创建后显示完整令牌 ID 和密钥，支持选中文本并确认关闭。 [令牌管理][app-token] |
| D44 | [修改隔离权限、备注及过期时间][web30] | 已覆盖 | 可修改隔离权限、备注、绝对失效日期或相对有效期。 [令牌管理][app-token] |
| D45 | [按令牌寿命和集群策略联动计算到期值][web30] | 已覆盖 | 按当前集群策略计算到期时间、最长寿命与延长上限，重置时判断例外。 [令牌管理][app-token] |
| D46 | [重新生成令牌密钥][web29] | 已覆盖 | 重置前提示旧密钥失效，完成后一次性显示新密钥。 [令牌管理][app-token] |
| D47 | [撤销 API 令牌][web29] | 已覆盖 | 选中所属用户与令牌后可确认撤销。 [令牌管理][app-token] |
| D48 | [查看指定令牌的实际权限][web29] | 已覆盖 | 以完整令牌 ID 查询实际权限并分路径显示继承性。 [实际权限][app-effective] |
| D49 | [查看用户组、成员及新建、编辑、删除组][web31] | 已覆盖 | 可读成员，维护组 ID 和备注，用户归属在用户编辑器修改。 [权限列表][app-access] |
| D50 | [查看内置角色与权限清单][web32] | 已覆盖 | 内置角色使用只读详情，展示权限名。 [权限列表][app-access] |
| D51 | [创建、修改与删除自定义角色][web33] | 已覆盖 | 从 Administrator 读取可选权限，支持多选并保存自定义角色。 [权限列表][app-access] |
| D52 | [列出 ACL 并查看资源路径、角色和继承性][web34] | 已覆盖 | 列表及详情显示对象、路径、角色与传播标记。 [授权][app-acl] |
| D53 | [向用户、组或 API 令牌授权][web34] | 已覆盖 | 支持三种对象、角色与向下继承。 [授权][app-acl] |
| D54 | [从现有路径与授权对象中选择][web34] | 已覆盖 | 提供资源路径建议，按对象类型匹配用户、组或 API 令牌，角色从列表选择。 [授权][app-acl] |
| D55 | [撤销选定 ACL][web34] | 已覆盖 | 按对象类型、路径及角色移除指定授权。 [授权][app-acl] |

## 认证域、同步任务与二次认证

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| D56 | [查看认证域并设置默认域和备注][web35] | 已覆盖 | 列出域 ID 与类型，可修改默认状态及备注。 [认证域][app-domain] |
| D57 | [移除外部认证域][web35] | 已覆盖 | 支持删除 AD、LDAP 和 OpenID Connect 域。 [认证域][app-domain] |
| D58 | [添加和编辑 LDAP 基础连接][web36] | 已覆盖 | 有主备地址、端口、基础 DN、用户属性、TLS 模式、证书验证及连接检查。 [认证域][app-domain] |
| D59 | [添加和编辑 Active Directory][web37] | 已覆盖 | 可设 AD 域名、主备服务器、TLS、连接检查和大小写策略。 [认证域][app-domain] |
| D60 | [设置目录绑定与用户、组过滤器][web36] | 已覆盖 | 可填写绑定 DN、绑定密码及两类过滤器。 [认证域][app-domain] |
| D61 | [配置同步属性、对象类和默认同步策略][web36] | 已覆盖 | 支持用户属性映射、组名属性与对象类，可预设同步范围、启用新用户和清理策略。 [目录字段][app-domain] [同步策略][app-realm-sync] |
| D62 | [配置 OpenID Connect 服务与基本声明][web38] | 已覆盖 | 支持签发方、客户端、密钥、作用域、用户名声明和自动创建用户。 [认证域][app-domain] |
| D63 | [配置组声明与自动建组][web38] | 已覆盖 | 组声明支持自动建组和覆盖已有组。 [认证域][app-domain] |
| D64 | [设置 OIDC 高级认证参数][web38] | 已覆盖 | 可设提示方式、ACR、userinfo 查询与附加受众。 [认证域][app-domain] |
| D65 | [按域强制 OATH 或 Yubico 二次认证][web39] | 已覆盖 | 支持 OATH 位数和步长，或 Yubico API ID、密钥与服务地址。 [域验证][app-realm-sync] |
| D66 | [预演与执行目录同步][web40] | 已覆盖 | 可选择用户、组或两者，决定是否启用新用户，默认预演。 [认证域][app-domain] |
| D67 | [同步时清理消失的条目、属性或授权][web40] | 已覆盖 | 可分别选择清理已消失的用户与组、属性、权限，支持先预演。 [同步策略][app-realm-sync] |
| D68 | [查看定时同步任务、启用状态及下次运行][web41] | 已覆盖 | 按认证域列出定时任务、启用状态、备注及下次运行时间。 [同步计划][app-realm-sync] |
| D69 | [新建、编辑、启停及删除认证域同步任务][web41] | 已覆盖 | 支持创建、更新、启停和删除计划，可配置同步范围及清理选项。 [同步计划][app-realm-sync] |
| D70 | [立即执行已保存的域同步任务][web41] | 已覆盖 | 按已保存计划的范围、新用户启用及清理参数立即执行。 [同步计划][app-realm-sync] |
| D71 | [查看用户二次认证方式、状态与锁定信息][web42] | 已覆盖 | 显示条目类型、说明、创建时间、启用状态与锁定提示。 [双因素][app-tfa] |
| D72 | [注册 TOTP 并验证一次性密码][web43] | 已覆盖 | 生成密钥与二维码，可设签发者、位数及步长，提交当前验证码验证。 [注册验证][app-factor] |
| D73 | [注册 WebAuthn 设备][web44] | 部分覆盖 | 接入 Android Credential Manager 注册挑战与回传。要求 RP ID 匹配、服务器关联应用且接受 Android 来源，普通自托管环境可能不满足。 [注册验证][app-factor] |
| D74 | [添加 Yubico OTP][web45] | 已覆盖 | 提交设备说明与 Yubico OTP 注册。 [注册验证][app-factor] |
| D75 | [生成、复制或打印恢复码][web46] | 部分覆盖 | 支持一次性生成、显示与复制恢复码，未提供直接打印。 [注册验证][app-factor] |
| D76 | [编辑、禁用或删除二次认证方式][web47] | 已覆盖 | 可修改说明、启停和确认删除验证方式，支持操作员密码。 [注册验证][app-factor] |

## 集群 ACME 账户与验证插件

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| D77 | [列出账户、注册及停用账户][web48] | 已覆盖 | 可选签发机构、提供联系邮箱、确认条款，支持停用。 [ACME][app-acme] |
| D78 | [查看账户详情][web49] | 部分覆盖 | 有邮箱、状态、签发目录和账户地址，缺创建时间与已接受的条款链接。 [ACME][app-acme] |
| D79 | [添加、修改和删除 DNS 验证插件][web50] | 已覆盖 | 提供服务商选择、验证延迟及凭据更新。 [DNS 插件][app-dns] |
| D80 | [按 DNS 服务商要求填写凭据][web51] | 部分覆盖 | 可逐行填写环境变量，缺基于服务商定义的字段和帮助。 [DNS 插件][app-dns] |

## 资源池与成员

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| D81 | [列出、新建、编辑和删除资源池][web52] | 已覆盖 | 可维护池 ID 和备注。 [资源池][app-pool] |
| D82 | [在指定父池下创建子池][web53] | 已覆盖 | 从已有池选择父池，再输入子池 ID。 [资源池][app-pool] |
| D83 | [列出资源池成员][web54] | 已覆盖 | 显示成员标识和节点。 [资源池][app-pool] |
| D84 | [把虚拟机或容器加入资源池][web54] | 已覆盖 | 支持按实例 ID、名称、节点、当前池及状态选择多个实例，可明确允许从原池移入。 [资源池][app-pool] |
| D85 | [把存储加入资源池][web54] | 已覆盖 | 从尚未加入该池的存储中多选。 [资源池][app-pool] |
| D86 | [加入 VNet、指定 VLAN 与传播范围][web54] | 已覆盖 | 可选运行中的 VNet，指定 VLAN 或传播到全部 VLAN。 [资源池][app-pool] |
| D87 | [移除成员][web54] | 已覆盖 | 按成员类型移除实例、存储或 VNet。 [资源池][app-pool] |
| D88 | [在资源池上下文中管理权限][web55] | 已覆盖 | 池详情绑定当前池路径，列出、授予与撤销权限。 [资源池][app-pool] |

## 定时备份与复制

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| D89 | [查看备份计划与启用状态][web56] | 已覆盖 | 可查调度时间、存储、节点、范围、备注，编辑器显示下次执行时间。 [备份计划][app-backup] |
| D90 | [新建、编辑、启停或删除备份计划][web56] | 已覆盖 | 可设置执行时间、启用状态与备注。 [备份计划][app-backup] |
| D91 | [选择节点、目标存储、模式与压缩算法][web56] | 已覆盖 | 有节点和备份存储选择，支持快照、挂起、停机和多种压缩设置。 [备份计划][app-backup] |
| D92 | [指定、全选、排除实例或按池备份][web56] | 已覆盖 | 支持四类范围，排除项在全部实例模式下填写。 [备份计划][app-backup] |
| D93 | [搜索实例并预览实际选择范围][web56] | 已覆盖 | 指定或排除实例时支持多选和搜索，按节点与资源池条件预览实际纳入的实例 ID。 [备份计划][app-backup] |
| D94 | [设置保留全部、最近及各周期的保留数][web57] | 已覆盖 | 支持全部保留，或按最近、小时、日、周、月和年分别设置，留空沿用存储策略。 [备份计划][app-backup] |
| D95 | [设定备份备注模板][web56] | 已覆盖 | 可填写 notes-template。 [备份计划][app-backup] |
| D96 | [配置计划通知方式、收件人和邮件时机][web58] | 已覆盖 | 可选通知系统、传统邮件、自动或不通知，设置收件人和始终或失败时发送。 [备份计划][app-backup] |
| D97 | [设置任务带宽上限][web59] | 已覆盖 | 提供 KiB/s 限速字段。 [备份计划][app-backup] |
| D98 | [指定计划 ID 或补跑错过的任务][web59] | 已覆盖 | 创建时可指定任务 ID，支持补跑错过的任务。 [备份计划][app-backup] |
| D99 | [设置 Zstandard 线程及 QEMU I/O 并发][web59] | 已覆盖 | 压缩方式为 Zstandard 时可设线程数，性能选项可设 QEMU 工作数。 [备份计划][app-backup] |
| D100 | [启用备份临时写入区并选择存储][web59] | 已覆盖 | 可启用 fleecing 并从存储候选中指定临时写入区。 [备份计划][app-backup] |
| D101 | [选择 PBS 变更检测模式][web59] | 已覆盖 | 可选择传统、数据或元数据变更检测。 [备份计划][app-backup] |
| D102 | [立即运行已保存的计划][web56] | 已覆盖 | 按限定节点或全部在线节点提交，展示跳过的节点和各任务结果。 [执行备份][app-run] |
| D103 | [查看未被计划覆盖的实例][web56] | 已覆盖 | “未覆盖实例”按 ID、名称及类型显示。 [备份计划][app-backup] |
| D104 | [展开任务明细并核对纳入备份的磁盘][web60] | 已覆盖 | 按实例展开磁盘与排除原因，支持搜索和按纳入状态筛选。 [备份计划][app-backup] |
| D105 | [模拟日历计划的触发时间][web56] | 已覆盖 | 按编辑中的日历表达式预览后续六次触发时间。 [备份计划][app-backup] |
| D106 | [列出、编辑、启停和删除复制任务][web61] | 已覆盖 | 可查看源、目标和调度时间，修改限速、时间和备注。 [复制][app-replica] |
| D107 | [选择实例和目标并创建复制任务][web61] | 已覆盖 | 选择实例和目标节点，排除源节点并自动分配空闲任务号。 [复制][app-replica] |
| D108 | [查看同步状态、时长及移除进度][web61] | 已覆盖 | 展示运行状态、最近同步时间和时长、下次同步、移除和错误信息。 [复制][app-replica] |
| D109 | [查看复制日志并立即调度][web62] | 已覆盖 | 能识别源节点时支持。Web 的数据中心视图隐藏这两个按钮，在节点和实例视图显示。 [复制][app-replica] |

## 高可用与亲和规则

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| D110 | [核对仲裁、管理器、节点和服务状态][web63] | 部分覆盖 | 可查标识、节点和状态，缺仲裁、维护排队、管理器及资源模式的专门展示。 [高可用][app-ha] |
| D111 | [启用 HA 或以冻结、忽略模式解除 HA][web64] | 未覆盖 | 无集群级 Arm 与 Disarm 操作。 [高可用][app-ha] |
| D112 | [让指定节点进入或退出 HA 维护][web64] | 已覆盖 | 可从节点系统页操作。 [节点系统][app-maintenance] |
| D113 | [由 HA 页面查看和调整集群资源调度策略][web64] | 未覆盖 | 缺 CRS 策略入口。 [高可用][app-ha] |
| D114 | [对比 HA 资源所在节点、请求状态及 CRM 状态][web65] | 已覆盖 | 关联实例名称、节点、请求状态和 CRM 当前状态。 [高可用][app-ha] |
| D115 | [新增、修改和移除 HA 资源][web66] | 已覆盖 | 可选择实例、变更请求状态、重启次数、重定位次数和备注。 [高可用][app-ha] |
| D116 | [配置单资源回切和自动再平衡][web66] | 已覆盖 | 支持资源级回切和自动再平衡，需服务端版本支持相应选项。 [高可用][app-ha] |
| D117 | [设置节点亲和或反亲和、优先级与严格模式][web67] | 已覆盖 | 支持正负亲和、节点优先级字符串及严格限制。 [高可用][app-ha] |
| D118 | [让指定资源共同部署或分开部署][web68] | 已覆盖 | 可填资源清单并选择亲和方向。 [高可用][app-ha] |
| D119 | [新建、编辑、启停和删除 HA 规则][web69] | 部分覆盖 | 有对应操作，需手填规则 ID 和资源 ID，缺自动命名及检查实例是否存在。 [高可用][app-ha] |
| D120 | [查看规则冲突和错误详情][web70] | 未覆盖 | 未提供规则错误状态及冲突详情弹窗。 [高可用][app-ha] |
| D121 | [查看隔离机制说明][web71] | 未覆盖 | 缺 watchdog 提示。该版 Web 只提供说明和空列表，不计作可编辑隔离命令。 [高可用][app-ha] |

## 集群防火墙与共用规则编辑器

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| D122 | [启停数据中心防火墙与 ebtables][web72] | 已覆盖 | 提供两项开关，包括提交前的管理连接风险提示。 [防火墙选项][app-fw] |
| D123 | [设置默认入站、出站及转发策略][web72] | 已覆盖 | 入站和出站支持三种策略，转发支持允许与丢弃。 [防火墙选项][app-fw] |
| D124 | [配置日志速率、时间单位与突发上限][web73] | 已覆盖 | 可调整启用状态、速率、时间单位与突发上限，校验内核限值。 [日志限速][app-lograte] |
| D125 | [列出、添加、编辑和删除防火墙规则][web74] | 已覆盖 | 可指定方向、动作、接口、源与目标地址、协议、端口、ICMP 类型和备注。 [规则管理][app-rules] |
| D126 | [单独启停规则并设置日志级别][web74] | 已覆盖 | 通过规则编辑器保存。 [规则管理][app-rules] |
| D127 | [从宏、地址引用及协议相关选项中选择][web74] | 已覆盖 | 可选带说明的宏、地址别名及 IP 集合，按协议展示端口和 ICMP 类型。 [规则管理][app-rules] |
| D128 | [调整规则顺序][web74] | 已覆盖 | 可输入目标序号移动，Web 使用拖动。 [规则管理][app-rules] |
| D129 | [复制选中规则再修改][web74] | 已覆盖 | 选中规则后可复制到新增表单再编辑。 [规则管理][app-rules] |
| D130 | [逐字段查看服务端规则诊断][web74] | 已覆盖 | 规则列表标记错误，打开后逐字段显示服务端诊断。 [规则管理][app-rules] |
| D131 | [在规则中引用安全组][web74] | 已覆盖 | 可指定安全组名称、接口与启用状态。 [规则管理][app-rules] |
| D132 | [创建、查看和删除安全组][web75] | 已覆盖 | 可填写名称与创建备注，打开后管理内部规则。 [地址与组][app-groups] |
| D133 | [管理安全组内部规则][web75] | 已覆盖 | 可管理组内规则，禁止嵌套引用安全组。 [规则管理][app-rules] |
| D134 | [重命名安全组或修改组备注][web75] | 已覆盖 | 支持重命名已有安全组并修改备注。 [地址与组][app-groups] |
| D135 | [创建、修改和删除地址别名][web76] | 已覆盖 | 可编辑地址或 CIDR 及备注。 [地址与组][app-groups] |
| D136 | [重命名已有地址别名][web76] | 已覆盖 | 可重命名地址别名并编辑地址与备注。 [地址与组][app-groups] |
| D137 | [创建、查看与删除 IP 集合][web77] | 已覆盖 | 可按集合名称查看成员。 [地址与组][app-groups] |
| D138 | [重命名集合或更新集合备注][web77] | 已覆盖 | 已有 IP 集合可改名及编辑备注。 [地址与组][app-groups] |
| D139 | [添加、编辑、排除与移除集合成员][web77] | 已覆盖 | 支持 CIDR、排除标记和备注。 [地址与组][app-groups] |

## 软件定义网络

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| D140 | [查看各节点的网络、类型及运行状态][web78] | 已覆盖 | 从集群资源列出各节点的网络、网络类型和运行状态。 [运行状态][app-sdn-status] |
| D141 | [查看待应用区域配置][web79] | 已覆盖 | 显示待创建、更新和删除状态，在详情中对照当前值和待生效值。 [变更对照][app-sdn-pending] |
| D142 | [应用待生效配置][web78] | 已覆盖 | 应用前明确提示会同时提交各节点待生效的本地网络变更。 [应用与预演][app-sdn-actions] |
| D143 | [执行预演并按节点检查差异][web80] | 已覆盖 | 选择节点执行 dry-run，分别显示 FRR 和接口配置差异。 [应用与预演][app-sdn-actions] |
| D144 | [建立 Simple 区域并设置 DHCP][web81] | 已覆盖 | 可设置 Simple 区域的 dnsmasq、IPAM、节点与 MTU。 [区域配置][app-sdn-zone] |
| D145 | [为 Simple 区域启用独立 VRF 并维护静态路由][web82] | 已覆盖 | 独立 VRF 支持增删改静态路由，含目的前缀、网关、接口和距离。 [静态路由][app-sdn-routes] |
| D146 | [配置 VLAN 区域][web83] | 已覆盖 | 可指定网桥、MTU 和适用节点。 [区域配置][app-sdn-zone] |
| D147 | [配置 QinQ 区域][web84] | 已覆盖 | 支持网桥、服务 VLAN 和 802.1Q 或 802.1ad 外层协议。 [区域配置][app-sdn-zone] |
| D148 | [配置 VXLAN 区域][web85] | 已覆盖 | 提供对端列表与底层 Fabric 选择。 [区域配置][app-sdn-zone] |
| D149 | [创建有效的 EVPN 区域][web86] | 已覆盖 | 创建时要求主控制器与 VRF-VXLAN 标记，校验标记范围和区域 ID。 [区域配置][app-sdn-zone] |
| D150 | [维护 EVPN 出口、路由发布及多控制器][web86] | 已覆盖 | 可设主出口、出口节点、本地路由、子网通告、ARP/ND 抑制、路由目标及附加控制器。 [区域配置][app-sdn-zone] |
| D151 | [给区域设置 DNS、反向 DNS 及 DNS 区][web87] | 已覆盖 | 可选 DNS 与反向 DNS 服务，并填写 DNS 区。 [区域配置][app-sdn-zone] |
| D152 | [新建和修改 VNet][web88] | 已覆盖 | 可设名称、区域、别名、标签、VLAN 感知及端口隔离。 [SDN][app-sdn] |
| D153 | [列出和删除 VNet][web89] | 已覆盖 | 按 VNet 标识进入编辑及删除。 [SDN][app-sdn] |
| D154 | [为 VNet 创建、编辑和移除子网][web90] | 已覆盖 | 可选 VNet，填写子网、网关、SNAT 与 DHCP DNS。 [SDN][app-sdn] |
| D155 | [编辑 DHCP 地址范围及 DNS 区域前缀][web90] | 未覆盖 | 无多段起止地址表格及 dnszoneprefix。 [SDN][app-sdn] |
| D156 | [创建和编辑 BGP 控制器][web91] | 已覆盖 | 按节点生成控制器名，支持 ASN、对端、eBGP、环回、多跳、多路径和进出路由映射。 [控制器][app-sdn-controller] |
| D157 | [配置 EVPN 控制器][web92] | 已覆盖 | 提供 ASN、对端、Fabric、节点、对等组、BGP 模式、多跳及进出路由映射。 [控制器][app-sdn-controller] |
| D158 | [创建有效的 IS-IS 控制器][web93] | 已覆盖 | 按节点生成 IS-IS 控制器名，必填域、NET、接口，可设环回接口。 [控制器][app-sdn-controller] |
| D159 | [查看与删除已有控制器][web94] | 已覆盖 | 按控制器 ID 查看配置，删除需确认。 [控制器][app-sdn-controller] |
| D160 | [配置 NetBox IPAM][web95] | 已覆盖 | 有 URL、令牌与指纹字段。 [SDN][app-sdn] |
| D161 | [配置 phpIPAM][web96] | 已覆盖 | 支持 URL、Section、令牌及指纹。 [SDN][app-sdn] |
| D162 | [配置 PowerDNS 服务][web97] | 已覆盖 | 可增删改 PowerDNS，含 URL、API 密钥、TTL 和指纹，编辑留空保留原密钥。 [DNS 服务][app-sdn-dns] |
| D163 | [浏览内置 IPAM 的子网、网关与地址分配][web98] | 未覆盖 | 当前 IPAM 页管理提供者，不展示实际地址树。 [SDN][app-sdn] |
| D164 | [按 VMID、MAC 与 IP 增删改 DHCP 映射][web99] | 未覆盖 | 无静态租约编辑器。 [SDN][app-sdn] |
| D165 | [管理 VNet 防火墙规则和选项][web100] | 已覆盖 | 支持 VNet 转发规则、防火墙开关、默认转发策略和转发日志级别，需对应防火墙后端。 [VNet 防火墙][app-vnet-fw] |
| D166 | [在区域上下文管理访问控制][web101] | 已覆盖 | 按当前区域路径查看、授予及撤销 ACL。 [区域权限][app-net-acl] |
| D167 | [按 VNet 或 VLAN 管理权限][web102] | 已覆盖 | 列出 VNet 和 VLAN 的 ACL，可授予整个 VNet 或指定 VLAN 并撤销。 [网络权限][app-net-acl] |
| D168 | [追踪区域网桥、桥端口和实例网络][web103] | 未覆盖 | 无 VNet、网桥和实例端口关联视图。 [SDN][app-sdn] |
| D169 | [查看 EVPN 的 IP-VRF 和 MAC-VRF][web101] | 未覆盖 | 无路由、MAC、IP 和下一跳表。 [SDN][app-sdn] |
| D170 | [列出、新建、编辑或删除 Fabric][web104] | 未覆盖 | 无 Fabric 管理及节点拓扑列表。 [SDN][app-sdn] |
| D171 | [为 Fabric 添加、编辑、删除节点与接口][web105] | 未覆盖 | 无节点地址及接口分配向导。 [SDN][app-sdn] |
| D172 | [配置 OpenFabric 参数][web106] | 未覆盖 | 缺 Hello 和 CSNP 间隔及路由过滤。 [SDN][app-sdn] |
| D173 | [配置 OSPF Fabric][web107] | 未覆盖 | 缺 Area、路由过滤、重分发及接口网络类型。 [SDN][app-sdn] |
| D174 | [配置 BGP Fabric][web108] | 未覆盖 | 缺 BFD、前缀、进出映射及路由重分发。 [SDN][app-sdn] |
| D175 | [管理 WireGuard Fabric 节点与外部对端][web109] | 未覆盖 | 无内部或外部角色、公钥、端点和允许地址配置。 [SDN][app-sdn] |
| D176 | [按节点查看 Fabric 路由、邻居及接口][web110] | 未覆盖 | 缺 Fabric 运行视图，Web 对 WireGuard 不提供路由页。 [SDN][app-sdn] |
| D177 | [维护前缀列表与条目][web111] | 未覆盖 | 无前缀列表、序号、允许或拒绝动作及长度上下界。 [SDN][app-sdn] |
| D178 | [维护路由映射][web112] | 未覆盖 | 无顺序、匹配、设置、调用和退出策略编辑器。 [SDN][app-sdn] |

## 资源映射与自定义 CPU

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| D179 | [创建、编辑和删除映射对象][web113] | 已覆盖 | PCI、USB、目录均有对象 ID、映射内容及描述的管理入口。 [映射][app-mapping] |
| D180 | [按节点添加、更新和移除一条映射][web113] | 部分覆盖 | 可逐行修改完整映射字符串，缺节点树和单行操作。 [映射][app-mapping] |
| D181 | [选择 PCI 设备并配置介导设备][web114] | 部分覆盖 | 可手填 PCI 路径和设备标识并设置 mdev，缺按主机选择设备及自动填充。 [映射][app-mapping] |
| D182 | [声明 PCI 映射支持在线迁移][web114] | 未覆盖 | 缺 Web 标为实验性的 live-migration-capable。 [映射][app-mapping] |
| D183 | [核对 PCI 映射与实际硬件][web115] | 未覆盖 | 无逐节点匹配、子系统 ID 比对及设备变化提示。 [映射][app-mapping] |
| D184 | [以厂商与产品 ID 或端口映射 USB][web116] | 部分覆盖 | 可录入原始映射，缺 USB 设备与端口选择器。 [映射][app-mapping] |
| D185 | [验证 USB 映射是否存在][web117] | 未覆盖 | 无逐节点设备匹配状态和缺失提示。 [映射][app-mapping] |
| D186 | [维护目录对应的节点与路径][web118] | 部分覆盖 | 可输入完整映射，缺独立节点和路径控件。 [映射][app-mapping] |
| D187 | [列出、添加、编辑和删除集群自定义 CPU 模型][web119] | 未覆盖 | 资源映射只有 PCI、USB 和目录。 [映射][app-mapping] |
| D188 | [设置自定义 CPU 模型参数][web120] | 未覆盖 | 缺基础模型、Hyper-V 厂商、隐藏虚拟化、物理位宽和标记编辑。 [映射][app-mapping] |

## 通知与指标服务器

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| D189 | [管理通知目标并启用或禁用][web121] | 已覆盖 | 四类目标均有列表、新建、修改、删除和禁用字段。 [通知][app-notice] |
| D190 | [区分内置、已修改和自定义配置并重置][web121] | 未覆盖 | 未辨别来源，内置目标和匹配器缺专门的恢复默认提示。 [通知][app-notice] |
| D191 | [向指定目标发送测试通知][web121] | 已覆盖 | 在目标编辑页可确认发送测试。 [通知][app-notice] |
| D192 | [设置 Sendmail 目标][web122] | 已覆盖 | 可填写邮件地址、收件用户、发件人、作者与备注。 [通知][app-notice] |
| D193 | [设置 SMTP 目标][web123] | 已覆盖 | 可配置服务器、端口、传输加密、认证信息、收件人和发件人。 [通知][app-notice] |
| D194 | [设置 Gotify 目标][web124] | 已覆盖 | 支持服务器地址、令牌和备注。 [通知][app-notice] |
| D195 | [设置 Webhook 方法、地址与请求体][web125] | 部分覆盖 | 支持 GET、POST、PUT，正文需要手动提供 Base64，缺明文编辑与自动转换。 [通知][app-notice] |
| D196 | [设置 Webhook 请求头和秘密参数][web125] | 未覆盖 | 无键值编辑器或分别保存敏感字段的能力。 [通知][app-notice] |
| D197 | [维护匹配器和通知目标关联][web126] | 部分覆盖 | 可填写目标并管理启用状态，缺目标复选表及失效目标提示。 [通知][app-notice] |
| D198 | [按严重级别、字段与日历过滤通知][web126] | 部分覆盖 | 可手填旧式条件，支持全部或任一匹配，缺反向匹配和字段值、时间段选择器。 [通知][app-notice] |
| D199 | [编辑嵌套匹配表达式][web127] | 未覆盖 | 无新式表达式树、迁移、恰好一项命中、反转及子规则编辑。 [通知][app-notice] |
| D200 | [列出、新建、编辑、禁用和移除指标服务器][web128] | 已覆盖 | 可维护 ID、类型、地址、端口和禁用状态。 [指标服务器][app-metrics] |
| D201 | [配置 Graphite 传输参数][web129] | 部分覆盖 | 支持 UDP 和 TCP，缺路径、MTU 与 TCP 超时。 [指标服务器][app-metrics] |
| D202 | [配置 InfluxDB 连接与认证][web130] | 部分覆盖 | 支持 UDP、HTTP、HTTPS、组织、桶和令牌，缺 API 前缀、超时、证书验证、批大小及 MTU。 [指标服务器][app-metrics] |
| D203 | [配置 OpenTelemetry 端点][web131] | 部分覆盖 | 有主机、端口和路径，缺协议、超时、TLS 验证、最大请求体和压缩选项。 [指标服务器][app-metrics] |
| D204 | [设置 OpenTelemetry 请求头和资源属性][web132] | 未覆盖 | 无 JSON 编辑校验和编码处理。 [指标服务器][app-metrics] |

[web1]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/Cluster.js
[web2]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/Health.js
[web3]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/NodeView.js
[web4]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/Guests.js
[web5]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/Summary.js
[web6]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/Config.js
[web7]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/ClusterEdit.js
[web8]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/BulkAction.js
[web9]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/Support.js
[web10]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/OptionView.js#L76-L103
[web11]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/OptionView.js#L357-L362
[web12]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/OptionView.js#L104-L131
[web13]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/OptionView.js#L132-L159
[web14]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/OptionView.js#L160-L190
[web15]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/form/CRSOptions.js
[web16]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/OptionView.js#L191-L231
[web17]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/OptionView.js#L232-L312
[web18]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/OptionView.js#L313-L356
[web19]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/OptionView.js#L363-L417
[web20]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/OptionView.js#L418-L610
[web21]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/OptionView.js#L611-L750
[web22]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/OptionView.js#L751-L784
[web23]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/OptionView.js#L786-L792
[web24]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/OptionView.js#L794-L804
[web25]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/UserView.js
[web26]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/UserEdit.js
[web27]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/PermissionView.js
[web28]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/UserView.js#L104-L142
[web29]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/TokenView.js
[web30]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/TokenEdit.js
[web31]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/GroupView.js
[web32]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/RoleView.js
[web33]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/RoleEdit.js
[web34]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/ACLView.js
[web35]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/AuthView.js
[web36]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/AuthEditLDAP.js
[web37]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/AuthEditAD.js
[web38]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/AuthEditOpenId.js
[web39]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/form/TFASelector.js
[web40]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/SyncWindow.js
[web41]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/RealmSyncJob.js
[web42]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/TfaView.js
[web43]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/AddTotp.js
[web44]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/AddWebauthn.js
[web45]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/AddYubico.js
[web46]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/AddTfaRecovery.js
[web47]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/TfaEdit.js
[web48]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/ACMEAccount.js
[web49]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/ACMEAccount.js
[web50]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/ACMEPlugin.js
[web51]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/ACMEPluginEdit.js
[web52]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/PoolView.js
[web53]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/PoolEdit.js
[web54]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/PoolMembers.js
[web55]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/pool/Config.js
[web56]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/Backup.js
[web57]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/BackupJobPrune.js
[web58]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/BackupNotificationOptions.js
[web59]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/BackupAdvancedOptions.js
[web60]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/BackupJobDetail.js
[web61]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/Replication.js
[web62]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/Replication.js#L171-L200
[web63]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ha/StatusView.js
[web64]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ha/Status.js
[web65]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ha/Resources.js
[web66]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ha/ResourceEdit.js
[web67]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ha/rules/NodeAffinityRuleEdit.js
[web68]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ha/rules/ResourceAffinityRuleEdit.js
[web69]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ha/RuleEdit.js
[web70]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ha/RuleErrorsModal.js
[web71]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ha/Fencing.js
[web72]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/FirewallOptions.js
[web73]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/FirewallLograteEdit.js
[web74]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/FirewallRules.js
[web75]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/SecurityGroups.js
[web76]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/FirewallAliases.js
[web77]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/IPSet.js
[web78]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/StatusView.js
[web79]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/ZoneView.js
[web80]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/SdnDiffView.js
[web81]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/zones/SimpleEdit.js
[web82]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/StaticRoutes.js
[web83]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/zones/VlanEdit.js
[web84]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/zones/QinQEdit.js
[web85]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/zones/VxlanEdit.js
[web86]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/zones/EvpnEdit.js
[web87]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/zones/Base.js
[web88]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/VnetEdit.js
[web89]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/VnetView.js
[web90]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/SubnetEdit.js
[web91]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/controllers/BgpEdit.js
[web92]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/controllers/EvpnEdit.js
[web93]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/controllers/IsisEdit.js
[web94]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/ControllerView.js
[web95]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/ipams/NetboxEdit.js
[web96]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/ipams/PhpIpamEdit.js
[web97]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/dns/PowerdnsEdit.js
[web98]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/tree/DhcpTree.js
[web99]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/IpamEdit.js
[web100]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/FirewallPanel.js
[web101]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/Browser.js
[web102]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/VnetACLView.js
[web103]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/ZoneBridgesPanel.js
[web104]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/FabricsView.js
[web105]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/fabrics/NodeEdit.js
[web106]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/fabrics/openfabric/FabricEdit.js
[web107]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/fabrics/ospf/FabricEdit.js
[web108]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/fabrics/bgp/FabricEdit.js
[web109]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/fabrics/wireguard/NodeEdit.js
[web110]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/NetworkBrowser.js
[web111]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/PrefixListPanel.js
[web112]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/sdn/RouteMapPanel.js
[web113]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/tree/ResourceMapTree.js
[web114]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/PCIMapEdit.js
[web115]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/PCIMapView.js
[web116]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/USBMapEdit.js
[web117]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/USBMapView.js
[web118]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/DirMapEdit.js
[web119]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/CPUTypeView.js
[web120]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/CPUTypeEdit.js
[web121]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/NotificationConfigView.js
[web122]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/SendmailEditPanel.js
[web123]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/SmtpEditPanel.js
[web124]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/GotifyEditPanel.js
[web125]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/WebhookEditPanel.js
[web126]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/NotificationMatcherEdit.js
[web127]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/NotificationMatchExpressionEditPanel.js
[web128]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/MetricServerView.js
[web129]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/MetricServerView.js#L400-L523
[web130]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/MetricServerView.js#L200-L396
[web131]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/MetricServerView.js#L526-L674
[web132]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/MetricServerView.js#L674-L723
[app-dc]: ../../src/infra/index.tsx#L38-L71
[app-node]: ../../src/infra/NodeDetail.tsx#L40-L92
[app-overview]: ../../src/Overview.tsx#L39-L72
[app-sub]: ../../src/AccessExtras.tsx#L235-L259
[app-manage]: ../../src/main.tsx#L59-L97
[app-access]: ../../src/infra/Access.tsx#L19-L54
[app-user]: ../../src/infra/Access.tsx#L96-L122
[app-tfa]: ../../src/infra/TwoFactor.tsx#L14-L54
[app-token]: ../../src/infra/Access.tsx#L124-L219
[app-acl]: ../../src/infra/Access.tsx#L55-L94
[app-domain]: ../../src/AccessExtras.tsx#L16-L90
[app-acme]: ../../src/AccessExtras.tsx#L153-L207
[app-dns]: ../../src/AccessExtras.tsx#L208-L234
[app-pool]: ../../src/infra/index.tsx#L72-L120
[app-backup]: ../../src/infra/Jobs.tsx#L25-L129
[app-run]: ../../src/infra/Jobs.tsx#L132-L164
[app-replica]: ../../src/infra/Jobs.tsx#L166-L213
[app-ha]: ../../src/infra/Jobs.tsx#L215-L287
[app-maintenance]: ../../src/infra/NodeDetail.tsx#L93-L129
[app-fw]: ../../src/infra/Firewall.tsx#L13-L50
[app-rules]: ../../src/infra/Firewall.tsx#L51-L108
[app-groups]: ../../src/infra/Firewall.tsx#L109-L145
[app-sdn]: ../../src/Extensions.tsx#L89-L117
[app-mapping]: ../../src/Extensions.tsx#L58-L67
[app-notice]: ../../src/Extensions.tsx#L68-L88
[app-metrics]: ../../src/Extensions.tsx#L118-L136
[app-sdn-actions]: ../../src/infra/SDN.tsx#L14-L42
[app-sdn-status]: ../../src/infra/SDN.tsx#L44-L51
[app-sdn-pending]: ../../src/infra/SDN.tsx#L53-L82
[app-sdn-zone]: ../../src/infra/SDN.tsx#L146-L193
[app-sdn-routes]: ../../src/infra/SDN.tsx#L235-L251
[app-sdn-controller]: ../../src/infra/SDN.tsx#L194-L223
[app-sdn-dns]: ../../src/infra/SDN.tsx#L224-L229
[app-effective]: ../../src/infra/Access.tsx#L10-L18
[app-factor]: ../../src/infra/TwoFactor.tsx#L56-L131
[app-realm-sync]: ../../src/infra/RealmSync.tsx
[app-lograte]: ../../src/infra/Firewall.tsx#L146-L164
[app-vnet-fw]: ../../src/infra/Firewall.tsx#L166-L184
[app-net-acl]: ../../src/infra/SDN.tsx#L253-L270
