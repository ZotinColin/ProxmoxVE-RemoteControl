# PVE Remote 与 Web 前台逐项对照

对照 [PVE Remote v0.1.5](https://github.com/ZotinColin/ProxmoxVE-RemoteControl/tree/v0.1.5) 和 [pve-manager 9.3.1](https://github.com/proxmox/pve-manager/tree/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6) 的桌面管理界面。共核对 **1,005 项**，其中 **0 项未覆盖，8 项部分覆盖**。点击下表中的模块可查看每一项的 Web 操作、判定、App 现状、具体缺口及双方源码。

| 逐项清单 | 编号 | 已覆盖 | 部分覆盖 | 未覆盖 | 合计 |
| --- | --- | ---: | ---: | ---: | ---: |
| [控制台、登录、任务与全局交互](console.md) | C01–C124 | 117 | 7 | 0 | 124 |
| [虚拟机与容器](guests.md) | G01–G246 | 246 | 0 | 0 | 246 |
| [节点与本地磁盘](node.md) | N01–N211 | 211 | 0 | 0 | 211 |
| [数据中心、权限、HA、SDN 与通知](datacenter.md) | D01–D204 | 203 | 1 | 0 | 204 |
| [存储、导入与 SAN](storage.md) | S01–S120 | 120 | 0 | 0 | 120 |
| [Ceph](ceph.md) | H01–H100 | 100 | 0 | 0 | 100 |
| **合计** | | **997** | **8** | **0** | **1,005** |

在 [GitHub Releases](https://github.com/ZotinColin/ProxmoxVE-RemoteControl/releases) 下载对应版本的 `web-comparison.html`，或在项目根目录执行 `python3 docs/audit/build.py`，[生成器](build.py)会写入 `dist/web-comparison.html`。浏览器打开后默认列出 **8 项缺口**，可按模块、覆盖状态、编号和关键字检索。查看外部源码链接需要联网。

## 发布记录

### v0.1.5 · P2 补充核对

- [C13](console.md) 加入旧 U2F 安全密钥的挑战和回传，限制同源 AppID。依赖已登记的硬件、Google Play 服务及服务端来源支持，仍按部分覆盖计算。新设备优先使用 WebAuthn。
- [C05、C28、C52](console.md) 补充常用英文标签及按实例过滤的任务历史恢复。玻璃导航支持按住拖选、移出取消和松手切换。
- 本次保留的八项差异包括中英文切换范围、OpenID 回调与状态恢复、WebAuthn 登录和注册、旧 U2F、深层页面恢复，以及应用内浮窗与系统独立窗口的区别。

### v0.1.4 · P2 集群、存储与高级管理

- [节点](node.md)增加 Open vSwitch、APT、证书、设备与存储池管理。[数据中心](datacenter.md)增加集群创建与加入、HA 规则、SDN Fabric、路由、通知及监控配置。
- [实例](guests.md)和[存储](storage.md)新增 ESXi、OVF、OVA 和磁盘镜像导入、OCI、PBS 密钥管理、SAN 路径、共享 LVM 向导与插件表单。[Ceph](ceph.md)新增安装终端、拓扑、健康与维护操作。
- [全局交互](console.md)增加可收起的应用内浮动控制台、个人安全设置、页面前进和标签恢复。英文切换仍有中文内容，旧 U2F 无签名入口。OpenID、WebAuthn、深层页面恢复和系统级独立窗口的边界请参阅逐项清单。
- 统计为源码检查。演示集群和云端模拟器只验证部分界面和安装路径，未对真实集群执行写操作。升级或初始化存储前应在测试环境验证目标节点版本与插件。


### v0.1.3 · P1 日常管理

- [资源与控制台](console.md)新增分组和表格、快捷操作、任务筛选、完整日志下载、串口、Monitor、SPICE 连接文件和图形会话设置。OpenID 和 WebAuthn 需[匹配的服务端配置](../development.md)。
- [实例](guests.md)补充创建向导、设备编辑、选项、备份文件恢复和实例级授权。[节点](node.md)补充电源权限、唤醒、系统信息和多指标历史图。
- [数据中心](datacenter.md)扩展用户、认证域同步、双因素、ACL、防火墙、备份、HA 及复制计划。[存储](storage.md)加入路径授权与备份组清理预览。
- 本批按源码核对。控制台实连、原生身份验证、备份清理及恢复仍需具备相应能力的环境验证。

### v0.1.2 · P0 操作检查

| 场景 | 变化 | 核对编号 |
| --- | --- | --- |
| 磁盘归属 | 从卷详情跳到实例，删除前复查关联客体，区分共享卷与异节点本地副本，孤立磁盘需输入标识。 | [S07–S10](storage.md) |
| 关键服务 | 根据单元状态限制可执行操作，阻止停止关键管理服务。 | [N34–N42](node.md) |
| 网络变更 | 展示节点待应用行差异，确认后重读并核对，SDN 按节点预览。 | [N82–N84](node.md)、[D143](datacenter.md) |
| 迁移、快照与删除 | 检查存储、直通、HA 和迁移能力，核对快照支持与一致性。删除实例前重读状态、配置和保护标志。 | [G83–G90、G205–G216](guests.md) |
| Ceph | 停止或销毁前查询服务安全性，OSD 销毁前检查 in/out 状态及集群告警。 | [H37、H39、H66、H70](ceph.md) |
| 磁盘健康 | 按 Web 逻辑将剩余寿命换算为磨损百分比。 | [N162](node.md) |
| SDN | 区分 EVPN、IS-IS 的专有字段与普通参数。 | [D149、D158](datacenter.md) |

### v0.1.1 · 对照基线

[首版清单](https://github.com/ZotinColin/ProxmoxVE-RemoteControl/blob/64f5a01/docs/audit/README.md)共 1,005 项，已覆盖 280 项，部分覆盖 277 项，未覆盖 448 项。

## 判定与边界

- **已覆盖** 表示从 App 现有入口和请求逻辑能完成该项。**部分覆盖** 包括仅可手填底层参数、缺字段或检查、只有部分对象能操作、需要跨页手动定位等情况。**未覆盖** 包括没有入口和表单缺少关键参数导致流程不可完成。
- 以桌面界面可操作项为单位。单个字段和完整向导的工作量、使用频率不同，数量不代表整体完成率。桌面版特有的布局偏好和交互也保留在清单中，是否移植到手机需按实际用途判断。
- 页面按上述提交及 [proxmox-widget-toolkit 5.2.24](https://github.com/proxmox/proxmox-widget-toolkit/tree/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src) 核对。noVNC 和 xterm.js 另查 Proxmox 打包版本。服务器版本、权限、硬件和插件会改变菜单。独立 PBS 管理后台、外部 SPICE 客户端内部菜单、命令行独有操作均在范围外。
- 本表为源码核对，未在真实集群逐项执行。演示数据、浏览器跳转和在终端手工敲命令不计覆盖。Android 模拟器安装与演示检查的范围见[发布流程](../development.md)。
