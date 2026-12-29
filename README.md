# PVE Remote

用于管理 Proxmox VE 的中文 Android 客户端。Android 8.0 及以上，需 Android System WebView 105 或更新版本。

从 [Android APK](https://github.com/ZotinColin/ProxmoxVE-RemoteControl/actions/workflows/android.yml) 中选择通过的构建，下载并解压 `PVE-Remote-Android`。用 `SHA256SUMS` 校验安装包。未配置签名密钥时，每次构建使用独立证书，升级需要先卸载旧版。

在登录页填写服务器地址、完整用户名（如 `root@pam`）和密码，或使用 API 令牌。裸主机名默认走 HTTPS 8006，显式 HTTPS URL 使用 URL 指定的端口或 443。自签证书请先在可信渠道核对 SHA-256 指纹。没有服务器时可打开只读的「体验演示集群」。

## 开发

Node.js 24。执行 `npm ci`，再用 `npm run dev` 预览演示集群。普通浏览器没有 Android 网络桥。执行 `npm test` 和 `npm run build` 测试并打包内置界面。APK 由 GitHub Actions 运行 JDK 17、Gradle Wrapper 和 Android SDK 36 构建。

## 许可

本项目原创部分采用 [MITNC-1.0](LICENSE)。依赖库保留各自的许可条件。
