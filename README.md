# PVE Remote

管理 Proxmox VE 的中文 Android 客户端。可切换多台服务器，在手机或平板上查看负载、管理虚拟机和容器、打开控制台、跟踪任务及处理集群配置。

<p>
  <img src="docs/images/login.png" width="30%" alt="连接 PVE 服务器">
  <img src="docs/images/overview.png" width="30%" alt="演示集群概览和节点负载">
  <img src="docs/images/guest.png" width="30%" alt="深色模式下的虚拟机硬件配置">
</p>

## 安装

支持 Android 8.0 起的设备。请将 Android System WebView 或系统使用的 Chrome 更新到 105 或更高版本。

1. 登录 GitHub，打开 [Android APK 构建记录](https://github.com/ZotinColin/ProxmoxVE-RemoteControl/actions/workflows/android.yml)，选择通过的构建。
2. 下载 Artifacts 下的 **PVE-Remote-Android** 并解压。压缩包包含 `PVE-Remote.apk` 和 `SHA256SUMS`。可以在解压目录执行 `sha256sum -c SHA256SUMS`。
3. 安装 APK。第一次可以点「体验演示集群」，无需联网和账号。演示模式不提交写操作。

未配置固定签名的构建使用一次性证书。安装不同签名的新版时需先卸载旧版，原有连接资料、保存的凭据和偏好也会被清除。

## 连接

- **地址**　填写 `192.168.1.10` 时默认连接 HTTPS 8006。通过反向代理访问时可填 `https://pve.example.org`，默认端口 443。地址不含 Web 管理路径、查询串或账号密码。
- **认证**　用户名需包含认证域，例如 `admin@pve`。支持 TOTP 动态验证码。令牌登录需要完整 ID，例如 `admin@pve!mobile`，并单独填入密钥。
- **证书**　使用系统信任的证书可直接登录。自签证书首次连接时，在可信的 PVE 管理端核对节点证书 SHA-256 指纹后再信任。证书更换后需重新核对并添加连接。
- **凭据**　默认只保留连接资料。勾选保存后，密码或令牌由 Android Keystore 密钥加密保存。可在登录页的「连接选项」中移除服务器。

手机需能访问目标节点。外网使用建议通过已有的 VPN 访问管理网。实际能看到哪些资源、能执行哪些操作取决于 PVE 版本、服务配置和账户权限。

## 操作入口

| 页面 | 常用操作 |
| --- | --- |
| 概览 | 切换节点、查看 CPU 曲线和内存、根分区用量，打开置顶实例和最近任务 |
| 资源 | 按名称、ID、标签或节点搜索，按状态筛选，创建 QEMU 和 LXC，管理存储内容 |
| 任务 | 查看集群近期任务或指定节点历史，筛选异常、读取日志、停止运行中任务 |
| 管理 | 搜索集群、备份、权限、防火墙、HA、复制、Ceph、SDN、认证与通知设置 |

在资源详情右上角置顶，常用对象会出现在概览页。点概览左上角服务器名称可以切换主题、设置资源刷新间隔或断开连接。

[功能明细与限制](docs/features.md) · [开发、构建与签名](docs/development.md) · [官方 API 浏览器](https://pve.proxmox.com/pve-docs/api-viewer/)

## 许可

本项目原创部分采用 [MIT + NO CLAUDE License 1.0（MITNC-1.0）](LICENSE)。[第三方组件](app/src/main/assets/notices.txt)保留各自的许可条件。本项目为独立客户端。
