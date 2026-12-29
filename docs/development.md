# 开发与签名

## 项目结构

- `src/` 保存 React、TypeScript 和 CSS。资源、任务、控制台、登录与管理共用组件和查询逻辑。控制台依赖按需加载。
- `app/src/main/java/com/zotincolin/pveremote/` 保存 Kotlin 原生层。WebViewAssetLoader 加载随包分发的静态界面，AndroidX WebKit 消息桥只接受本地来源的主框架消息。
- `PveSession.kt` 处理 HTTPS、票据、CSRF 和令牌。`Certificate.kt` 处理证书固定，`Vault.kt` 使用 Android Keystore 保护本地连接。WebSocket 通过原生连接转发，文件上传从 Android 文件选择器流式读取。
- `src/demo.ts` 提供演示资源与只读接口。演示样本不需要服务器或用户凭据。

## 界面开发

使用 Node.js 24。第一次运行先执行 `npm ci`。

```sh
npm run dev
npm test
npm run check
npm run build
```

普通浏览器可预览演示集群。网络通信、凭据保存、文件选择和远程控制台需要 Android 原生层。最后一条命令只构建静态界面，产物写入 `app/src/main/assets/www/`，该路径不进入版本控制。

## GitHub Actions 构建与发布

[Android APK](https://github.com/ZotinColin/ProxmoxVE-RemoteControl/actions/workflows/android.yml) 在推送至 `main` 时自动运行，也可在该分支手动触发。仅更新 README 和 docs 时跳过。构建由 GitHub 托管运行器完成。[工作流](../.github/workflows/android.yml)按分支串行执行。

1. **构建**　按 [version.py](../.github/scripts/version.py) 确定版本。用锁文件安装依赖，执行前端测试、类型检查与打包。用 JDK 17、Gradle 8.13 和 Android SDK 36 运行原生单元测试，构建未签名 APK 并做 ZIP 对齐。测试覆盖 HTTPS、票据、TOTP、表单、令牌请求头和 WebSocket。
2. **签名**　独立作业用 [sign.sh](../.github/scripts/sign.sh) 签名，检查证书指纹、签名有效性、ZIP 对齐、包名、两个版本字段及内置界面入口。签名产物保留 30 天。仅本步骤接收签名私钥。
3. **验证升级**　下载上一正式版，首次发布则单独构建一个低版本号同签名测试包。在 Android 15 模拟器中先安装旧包，再用 `adb install -r` 覆盖安装待发布的包。检查版本号确实上升，启动并通过[无障碍树检查](../.github/scripts/smoke.sh)登录、演示集群、实例和硬件页面，保留截图 7 天。首次测试包仅用于覆盖安装验证，不作为 Release 附件。
4. **发布**　仅发布作业获得仓库内容写权限。校验上一步所用安装包的 SHA-256，通过仓库自带的 GitHub 令牌创建版本标签及 [Release](https://github.com/ZotinColin/ProxmoxVE-RemoteControl/releases)，上传 `PVE-Remote.apk`、`SHA256SUMS` 及同提交生成的 `web-comparison.html`。前序作业失败时跳过发布。

### 版本规则

- [package.json](../package.json) 的 `version` 是起始版本或版本下限。新版本取该下限和最高稳定标签（`v主.次.修订`）的下一修订版中较高者。日常发布不需要手动改版本或打标签。提升版本下限时同步更新 lockfile 和本地开发默认显示值。
- 工作流向界面和 Android 注入相同版本名。`versionCode = 主 × 1,000,000 + 次 × 1,000 + 修订`。例如 v0.1.1 对应 1001，v0.1.2 对应 1002。每段次版本和修订号取 0–999。稳定版标签保留给自动发布。

## 签名与恢复

- 正式包名为 `com.zotincolin.pveremote`。签名使用 RSA 3072，公开证书为 [release-cert.pem](../.github/release-cert.pem)。证书 SHA-256 指纹为 `75:D1:50:FE:EC:E4:6E:DF:A6:42:69:25:CC:6E:F9:4C:DB:31:32:00:C3:30:66:00:4F:D2:26:57:65:11:74:FD`。这是签名者的长期标识，单个 APK 的哈希随版本变化。
- 仓库只需要一个 [Actions Secret](https://github.com/ZotinColin/ProxmoxVE-RemoteControl/settings/secrets/actions)，名称为 `PVE_SIGNING_KEY`，值是与上述证书配对的未加密 PEM 私钥全文，含首尾行和换行。签名步骤在运行器临时目录创建仅当前用户可读的 PKCS#8 文件，结束时删除。密钥缺失或与证书不匹配将阻止发布。
- 在仓库外安全备份原私钥及公开证书，建议另存一份离线加密备份。恢复发布时用原私钥重新设置同名 Secret。保持原包名和签名身份，新版才可直接更新现有安装。临时签名的预览版需要先卸载。
- 在有 Android SDK Build Tools 的环境可运行 `apksigner verify --verbose --print-certs PVE-Remote.apk` 检查签名。可用 `openssl x509 -in .github/release-cert.pem -noout -sha256 -fingerprint` 核对证书。详见 [Android 应用签名](https://developer.android.com/studio/publish/app-signing)与 [GitHub Actions Secrets](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions)。


## 同步功能清单

每批功能更新后，在 [docs/audit](audit/README.md) 对应表格保留原编号，逐行核定状态、使用入口、剩余缺口及源码引用。用 `python3 docs/audit/update.py X.Y.Z` 更新版本和各表汇总，再运行 `python3 docs/audit/build.py` 生成离线对照表。构建作业会将表中的客户端链接指向本次提交。
