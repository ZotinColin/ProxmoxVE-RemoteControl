# PVE Remote 与 Web 前台逐项对照

对照 [PVE Remote v0.1.2](https://github.com/ZotinColin/ProxmoxVE-RemoteControl/tree/v0.1.2) 和 [pve-manager 9.3.1](https://github.com/proxmox/pve-manager/tree/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6) 的桌面管理界面。共核对 **1,005 项**，其中 **407 项未覆盖，249 项部分覆盖**。点击下表中的模块可查看每一项的 Web 操作、判定、App 现状、具体缺口及双方源码。

| 逐项清单 | 编号 | 已覆盖 | 部分覆盖 | 未覆盖 | 合计 |
| --- | --- | ---: | ---: | ---: | ---: |
| [控制台、登录、任务与全局交互](console.md) | C01–C124 | 25 | 43 | 56 | 124 |
| [虚拟机与容器](guests.md) | G01–G246 | 89 | 97 | 60 | 246 |
| [节点与本地磁盘](node.md) | N01–N211 | 93 | 33 | 85 | 211 |
| [数据中心、权限、HA、SDN 与通知](datacenter.md) | D01–D204 | 80 | 40 | 84 | 204 |
| [存储、导入与 SAN](storage.md) | S01–S120 | 23 | 16 | 81 | 120 |
| [Ceph](ceph.md) | H01–H100 | 39 | 20 | 41 | 100 |
| **合计** | | **349** | **249** | **407** | **1,005** |

在 [GitHub Releases](https://github.com/ZotinColin/ProxmoxVE-RemoteControl/releases) 下载对应版本的 `web-comparison.html`，或在项目根目录执行 `python3 docs/audit/build.py`，[生成器](build.py)会写入 `dist/web-comparison.html`。浏览器打开后默认列出 **656 项缺口**，可按模块、覆盖状态、编号和关键字检索。查看外部源码链接需要联网。

## 发布记录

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
