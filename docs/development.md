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

## GitHub Actions

[工作流](../.github/workflows/android.yml)在推送代码到 main 时运行，也可手动触发。仅更新 README 和 docs 时跳过。

1. 安装锁定的 JS 依赖，运行参数与演示测试、类型检查并打包静态资源。
2. 使用 JDK 17、Gradle 8.13 Wrapper、Android SDK 36 运行 JVM 端测试和 Release 构建。原生测试用 MockWebServer 验证 TLS、登录、TOTP、表单编码、请求头与 WebSocket。
3. 使用 apksigner 验签并检查 APK 内的入口文件，生成 SHA-256 校验清单。构建产物保留 30 天。
4. 独立作业在 Android 15 模拟器安装同一份 APK，通过 Android 无障碍树查找控件，进入演示集群和虚拟机页面，保存截图及诊断信息。模拟器产物保留 7 天。

## 固定签名

若需要从多个构建连续覆盖升级，首次分发前在仓库的 Actions Secrets 配置以下三项。建议妥善备份密钥库。请勿将密钥库、密钥或密码加入 Git。

| Secret | 内容 |
| --- | --- |
| `PVE_KEYSTORE_BASE64` | PKCS#12 签名密钥库的 Base64 内容 |
| `PVE_SIGN_ALIAS` | 密钥别名 |
| `PVE_SIGN_PASSWORD` | 密钥库与密钥共用的密码 |

工作流仅在构建期间把密钥库写到运行器临时目录。缺少密钥库时生成一次性签名。Android 的版本号取工作流运行编号。
