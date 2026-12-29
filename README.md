# PVE Remote

管理 Proxmox VE 的中文 Android 客户端。可切换多台服务器，在手机或平板上查看负载、管理虚拟机和容器、打开控制台、跟踪任务及处理集群配置。

<p>
  <img src="docs/images/login.png" width="30%" alt="连接 PVE 服务器">
  <img src="docs/images/overview.png" width="30%" alt="演示集群概览和节点负载">
  <img src="docs/images/guest.png" width="30%" alt="虚拟机硬件与启动顺序">
</p>

## 安装

支持 Android 8.0 起的设备。请将 Android System WebView 或系统使用的 Chrome 更新到 105 或更高版本。

1. 从 [最新正式版](https://github.com/ZotinColin/ProxmoxVE-RemoteControl/releases/latest) 下载 [PVE-Remote.apk](https://github.com/ZotinColin/ProxmoxVE-RemoteControl/releases/latest/download/PVE-Remote.apk)。需要校验时将同一版本的 [SHA256SUMS](https://github.com/ZotinColin/ProxmoxVE-RemoteControl/releases/latest/download/SHA256SUMS) 放在同一目录，运行 `sha256sum -c SHA256SUMS`。
2. 安装并打开应用。第一次可以点「体验演示集群」，无需联网和账号。演示模式不提交写操作。

**升级**　从 v0.1.1 起使用[固定签名](.github/release-cert.pem)，下载新版直接覆盖安装。若已安装早期临时签名预览版，请先记下服务器、用户名和偏好，并确认有可用的登录凭据。首次换到正式版需要卸载预览版，这会清除其本地数据。

## 连接

- **地址**　填写 `192.168.1.10` 时默认连接 HTTPS 8006。通过反向代理访问时可填 `https://pve.example.org`，默认端口 443。地址不含 Web 管理路径、查询串或账号密码。
- **认证**　连接后选择认证域，再填写用户名。支持 TOTP、恢复码等二次验证，OpenID 与 WebAuthn 另见[部署要求](docs/development.md)。令牌登录需要完整 ID，例如 `admin@pve!mobile`，并单独填入密钥。
- **证书**　使用系统信任的证书可直接登录。自签证书首次连接时，在可信的 PVE 管理端核对节点证书 SHA-256 指纹后再信任。证书更换后需重新核对并添加连接。
- **凭据**　默认只保留连接资料。勾选保存后，密码或令牌由 Android Keystore 密钥加密保存。可在登录页的「连接选项」中移除服务器。

手机需能访问目标节点。外网使用建议通过已有的 VPN 访问管理网。实际能看到哪些资源、能执行哪些操作取决于 PVE 版本、服务配置和账户权限。

## 界面

向上滑动概览，负载曲线会从顶栏下穿过。滑到浅色列表时，顶栏图标跟着切换明暗。点已选中的「概览」可回到顶部。按住底栏左右滑动，松开切换页面，滑出导航再松手可取消。平板竖排导航支持上下滑动。[查看滚动与拖动演示](docs/images/glass-motion.webp)

偏好实色时，点概览顶部的服务器名称，在「连接与外观」打开「降低透明度」。系统开启减少动态效果时，界面会减少过渡动画。表单正文、远程桌面和终端文字始终保持清晰。实例控制台可缩为应用内浮窗，同时查阅任务和资源。

从详情页返回后，列表保留原来的滚动位置。在管理界面，外接键盘可用 Alt + ← 后退、Alt + → 前进。开启底部任务栏后，点「任务与日志」可展开完整面板。查看[玻璃和实色对比、窄屏及浮窗审计截图](docs/layout-audit.md)。

[手机控制台操作指南](docs/console.md) · 图形桌面支持竖屏触控板、指针放大镜、直接触摸和双指缩放。终端可横滑移动光标、暂存命令、搜索输出和查看宽表格。可自定常用按键，在两个会话间切换，或用系统画中画查看进度。登录页提供离线练习。

## 操作入口

| 页面 | 常用操作 |
| --- | --- |
| 概览 | 切换节点、查看 CPU 曲线和内存、根分区用量，打开置顶实例和最近任务 |
| 资源 | 按名称、ID、标签或节点搜索，切换分组与横向比较，长按打开快捷操作，创建 QEMU 和 LXC，管理存储内容 |
| 任务 | 查看集群近期任务或指定节点历史，筛选异常、读取日志、停止运行中任务 |
| 管理 | 搜索集群、备份、权限、防火墙、HA、复制、Ceph、SDN、认证与通知设置 |

在资源详情右上角置顶，常用对象会出现在概览页。点概览左上角服务器名称可以切换主题、设置资源刷新间隔或断开连接。

[与 PVE Web 逐项对照](docs/audit/README.md) · [功能明细与限制](docs/features.md) · [开发、构建与签名](docs/development.md) · [官方 API 浏览器](https://pve.proxmox.com/pve-docs/api-viewer/)

## 许可

本项目原创部分采用 [MIT + NO CLAUDE License 1.0（MITNC-1.0）](LICENSE)。[第三方组件](app/src/main/assets/notices.txt)保留各自的许可条件。本项目为独立客户端。
