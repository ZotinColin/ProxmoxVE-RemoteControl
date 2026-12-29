# 开发与签名

## 项目结构

- `src/` 保存 React、TypeScript 和 CSS。资源、任务、控制台、登录与管理共用组件和查询逻辑。控制台依赖按需加载。
- `app/src/main/java/com/zotincolin/pveremote/` 保存 Kotlin 原生层。WebViewAssetLoader 加载随包分发的静态界面，AndroidX WebKit 消息桥只接受本地来源的主框架消息。
- `PveSession.kt` 处理 HTTPS、票据、CSRF 和令牌。`Certificate.kt` 处理证书固定，`Vault.kt` 使用 Android Keystore 保护本地连接。WebSocket 通过原生连接转发，文件上传从 Android 文件选择器流式读取。
- `src/demo.ts` 提供演示资源与只读接口。演示样本不需要服务器或用户凭据。

## 局部指标与重试

[界面查询](../src/query.ts)在同一会话中合并参数相同、仍在等待结果的读取。请求结束后移除，切换会话或写入成功后开始新的分组。手动操作前的独立检查直接走 API。

[原生请求](../app/src/main/java/com/zotincolin/pveremote/PveSession.kt)对 15 秒内出现的网络读写中断和 HTTP 408、502、503、504，错开 160 至 359 毫秒后用独立连接池再读一次，第二次最多等待 12 秒。限普通 JSON GET，跳过登录发现、文件恢复、存储扫描、URL 元数据探测、TLS 错误和服务端要求延后重试的响应。写操作和控制台票据均不在重试范围内。曲线刷新持续失败时标注上次成功时间，权限改变或数据无效时清除旧曲线。

## 控制台桥接

部分 Android WebView 的 H.264 解码探测可能永不结束，见 [noVNC #2034](https://github.com/novnc/noVNC/issues/2034)。[构建配置](../vite.config.ts)对 1.7.0 回移了[上游异步探测修复](https://github.com/novnc/noVNC/commit/7834e667335fe33cc8f95f5694764514437aa69f)，探测成功前只协商其他编码。升级 noVNC 时复核此补丁。[浏览器验收](../.github/scripts/layout.mjs)让解码检测一直等待，并核对实际桌面像素。[图形控制台](../src/console/Desktop.tsx)在加载模块之前启动超时计时，申请票据、连接 WebSocket 和 RFB 握手分别计时，超时或退出后忽略迟到的票据。

[QEMU termproxy](https://github.com/proxmox/qemu-server/blob/master/src/PVE/API2/Qemu.pm#L3193-L3259) 的 `serial` 参数由连接菜单选择。模拟服务同时列出设备直通和两个 socket，要求 APK 实际提交所选的 `serial1`。验收还会中断一次模拟连接，检查重连后的新输出及断线前的快照，最后通过 Monitor 提交 `info status` 并核对命令历史。

应用内的「复制到手机」及终端输出复制会设置 [Android 敏感文本标记](https://developer.android.com/develop/ui/views/touch-and-input/copy-paste)。VNC 剪贴板的字符范围取决于 [noVNC 的扩展格式协商](https://github.com/novnc/noVNC/blob/v1.7.0/core/rfb.js#L500-L534)。网络验收使用 ASCII 测试字符串，验证接收、手动复制、手动粘贴和写回。

[Android 消息桥](https://developer.android.com/develop/ui/views/layout/webapps/native-api-access-jsbridge)支持 ArrayBuffer 时，[原生层](../app/src/main/java/com/zotincolin/pveremote/ConsoleSockets.kt)按顺序发送二进制消息。开头四字节是大端通道编号，再用一个字节区分连接、数据、失败和关闭。前端写入仅带通道编号。旧 WebView 使用原 JSON 与 Base64 通道。两种方式都沿用当前登录的原生 HTTPS 与 WebSocket 会话。

模拟器完成演示检查后，对[隔离服务](../.github/scripts/console_fixture.py)运行[网络验收](../.github/scripts/console_network.py)。服务只绑定运行器的回环地址，经 adb reverse 连接，临时密钥存放在截图目录之外。首次读取 CPU 曲线返回 503，检查 10 秒内自动重读且显示正确峰值。测试校对临时证书指纹、Cookie、CSRF、WebSocket 子协议和票据，再从截图核对分段传输的四条色带，并验证按键、剪贴板及终端粘贴和回显。

测试端在 TLS 内执行 [RFB 3.8 类型 2 握手](https://www.rfc-editor.org/rfc/rfc6143.html#section-7.2.2)，分别校对 [QEMU vncproxy](https://github.com/proxmox/qemu-server/blob/master/src/PVE/API2/Qemu.pm#L2994-L3078) 返回独立密码和仅返回票据时 noVNC 的响应。两组固定向量只供模拟器验证互操作性。离线练习仍使用内存中的 RFB None。两者均未连接真实 QEMU、来宾驱动或终端进程。

[系统画中画](https://developer.android.com/develop/ui/views/picture-in-picture)只在用户主动选择时进入。应用隐藏操作键，暂停远端尺寸调整。图形会话本地缩放，终端按光标位置从现有缓冲区提取少量文本，不创建新的终端。支持画中画的云端模拟器会核对 Android 的 pinned 任务和展开后的原会话。[亮屏](https://developer.android.com/develop/background-work/background-tasks/awake/screen-on)使用当前活动视图的 `keepScreenOn`，不申请唤醒锁。

回看输出的[行选区](../src/console/lines.ts)使用逻辑行号，前端只为当前页创建按钮。模拟器从搜索命中行开始选择，复制后送入编辑器，检查多行提示并取消。隔离服务还会分别核对关闭 VNC 剪贴板和终端回看面板后的 Android 按键事件。实体键盘布局和输入法差异仍需真机验证。

[会话切换](../src/console/sessions.ts)保留两个有独立编号的通道。模拟器还会让一个 RFB 点击触发另一个通道的输出，切回终端后检查原有内容、后台消息及 VT200 鼠标上报。触摸长按使用 [Android 触感反馈](https://developer.android.com/develop/ui/views/haptics/haptics-apis)。仅控制台的 [OkHttp 客户端](https://github.com/square/okhttp/blob/parent-4.12.0/okhttp/src/main/kotlin/okhttp3/OkHttpClient.kt)启用 30 秒 WebSocket Ping，[PVE HTTP Server](https://github.com/proxmox/pve-http-server/blob/master/src/PVE/APIServer/AnyEvent.pm) 响应 Pong。终端保留应用层保活。

## 界面开发

使用 Node.js 24。第一次运行先执行 `npm ci`。

```sh
npm run dev
npm test
npm run check
npm run build
```

普通浏览器可预览演示集群。网络通信、凭据保存、文件选择和远程控制台需要 Android 原生层。最后一条命令只构建静态界面，产物写入 `app/src/main/assets/www/`，该路径不进入版本控制。

### 布局验收

工作流在静态界面构建后运行 [布局检查](../.github/scripts/layout.mjs)。它通过 Playwright Core 驱动运行器自带的 Chrome，打开本地演示集群，检查 320 像素窄屏、125% 字号、常规竖屏、横屏、平板和键盘弹出后的短视口。检查项包括相邻控件重叠、页面与按钮溢出、浮窗拖动和画面边界，另核对返回路径、双层圆角及中英文布局。截图及 `report.json` 保存在 Actions 的 `layout` 附件中。已有 Chrome、中文字体和静态产物的开发环境可运行 `npm run test:layout` 复查。

短横屏下还会点开日志栏、搜索终端输出、选择匹配行，并测量标题、操作键、输入框、符号栏及结果区的位置。320 像素和 125% 字号另有叠加测试，涵盖存储内容、日期筛选、快捷键布局和两种控制台浮窗。

Android 模拟器另外以 320 dp 宽度和系统字号 1.25 验证登录、概览、实例操作、桌面和浮窗，随后恢复常规视口进行网络验收。浏览器检查只运行离线演示，真实设备的挖孔与厂商输入法还需单独核验。

### 玻璃材质

[滚动与合成](../src/GlassOptic.tsx)依据顶栏、底栏的实际高度扩展滚动区。等量的内边距保留首尾控件的原位置，`scroll-padding` 给焦点定位留出空间。浮窗使用扣除导航后的区域。平板侧栏单独布局，应用底部有任务日志时正文在日志上方结束。

[概览封面](../src/overview-light.svg)属于手机端的负载卡片，会随图表一起离开屏幕。栏内的颜色来自 WebView 当帧的背景。深色负载卡片和日志经过栏位时，根据相交面积切换前景明暗。深浅内容同时经过时，短暂增强底色以保护文字对比度。应用不截取窗口，也不读取表单、终端或桌面像素。

[透镜](../src/refraction.ts)把曲面截面离散成 256 个采样点，按折射角和厚度计算偏移量，再沿圆角边框的法线生成二维位移图。四边向内采样，中间平坦，控件文字和图标独立绘制。位移图最长边 512 像素，只在形状变化时生成。背景先由 `backdrop-filter` 柔化，再对玻璃层单独应用 SVG 位移。

[导航手势](../src/glass.ts)根据指尖位置调整边缘高光，拖动速度决定选中块沿滑动轴的伸展和垂直轴的收缩。选中块的小透镜只在按压和拖动期间绘制，位于图标和标签下方，避免横屏时图标变形。松手后回到目标位置，滑出再松手可取消。系统减少动态效果时仍能拖动切换。开启「降低透明度」后卸载透镜并恢复实色。

设计参考 [Apple 的滚动边缘与可读性演示](https://developer.apple.com/videos/play/wwdc2025/219/)、[AndroidLiquidGlass 的底栏手势](https://github.com/Kyant0/AndroidLiquidGlass/blob/kmp/app/src/commonMain/kotlin/com/kyant/backdrop/catalog/components/LiquidBottomTabs.kt)和[曲面着色器](https://github.com/Kyant0/AndroidLiquidGlass/blob/kmp/backdrop/src/commonMain/kotlin/com/kyant/backdrop/internal/Shaders.kt)，以及 [Kube 的曲面折射实验](https://kube.io/blog/liquid-glass-css-svg/)。实现沿用 React 与 WebView，无新增运行时依赖。

[浏览器验收](../.github/scripts/glass.mjs)对照真实列表滚动、切换实色和人工斜纹三类画面。分别以 1、2、3 倍像素密度渲染整屏，取出同一区域比较 RGB 通道差值。差值用于发现退化，不能换算成透光率。设置 `GLASS_RECORD=1` 会把滚动与拖动的逐帧截图存到 `dist/glass-frames/`。工作流用 Pillow 将这些截图打包成演示动画。

[Android 验收](../.github/scripts/smoke.sh)在签名 APK 中实际滑动，用「实例」标题的位置核对图表是否滚到顶栏后面。分别取顶栏中间的空白和底栏中心带，对比首屏、负载卡片和实例列表的画面。再开关「降低透明度」，核对两栏是否恢复，并检查概览的内存和根分区用量条。参见[材质对照图](layout-audit.md)。

## GitHub Actions 构建与发布

[Android APK](https://github.com/ZotinColin/ProxmoxVE-RemoteControl/actions/workflows/android.yml) 在推送至 `main` 时自动运行，也可在该分支手动触发。仅更新 README 和 docs 时跳过。构建由 GitHub 托管运行器完成。[工作流](../.github/workflows/android.yml)按分支串行执行。若在发布前发现候选包存在问题，可在修复提交中加上 `[替换候选]`，让新构建取消同一分支上尚在运行的旧构建。

1. **构建**　按 [version.py](../.github/scripts/version.py) 确定版本。用锁文件安装依赖，执行前端测试、类型检查与打包。用 JDK 17、Gradle 8.13 和 Android SDK 36 运行原生单元测试，构建未签名 APK 并做 ZIP 对齐。测试覆盖 HTTPS、票据、TOTP、表单、令牌请求头和 WebSocket。
2. **签名**　独立作业用 [sign.sh](../.github/scripts/sign.sh) 签名，检查证书指纹、签名有效性、ZIP 对齐、包名、两个版本字段及内置界面入口。签名产物保留 30 天。仅本步骤接收签名私钥。
3. **验证升级**　下载上一正式版，首次发布则单独构建一个低版本号同签名测试包。在 Android 15 模拟器中先安装旧包，再用 `adb install -r` 覆盖安装待发布的包。检查版本号确实上升，启动并通过[无障碍树检查](../.github/scripts/smoke.sh)登录、演示集群、实例和硬件页面，保留截图 7 天。首次测试包仅用于覆盖安装验证，不作为 Release 附件。
4. **发布**　仅发布作业获得仓库内容写权限。校验上一步所用安装包的 SHA-256，通过仓库自带的 GitHub 令牌创建版本标签及 [Release](https://github.com/ZotinColin/ProxmoxVE-RemoteControl/releases)，上传 `PVE-Remote.apk`、`SHA256SUMS` 及同提交生成的 `web-comparison.html`。前序作业失败时跳过发布。

模拟器验收失败时，在 `Android-smoke` 附件中查看最后一张有效截图、`last.xml` 的无障碍节点和 `logcat.txt` 的错误记录。脚本在启动应用前就开始采集日志。即使 ADB 中途断开，已有日志仍保留在运行器上，退出时的截图和清理命令也会限时结束。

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

## 认证环境

- **连接与登录声明**　服务器地址填主机和端口。省略协议时默认 HTTPS 8006，反向代理可填完整的 HTTPS 来源。登录前会访问同一来源的 `/api2/json/access/domains` 与 `/`，反向代理需允许这两项匿名读取。App 只读取[桌面模板](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/index.html.tpl#L51)中的登录声明，按纯文本展示。请先从可信管理端独立核对自签证书指纹。
- **密码与会话**　选择认证域后填用户名。只有勾选保存时，Android Keystore 加密的本地档案才会记录密码与票据。可在原服务器和原账号下选择恢复上次会话，过期或被拒绝时重新登录。连接期间每 15 分钟续签，主动断开时清除已保存的票据。删除本地档案可同时移除已保存的密码或密钥。API 令牌无需票据续签。
- **OpenID Connect**　身份提供商需要在 PVE 使用的客户端上额外登记精确回调 `http://127.0.0.1:47419/callback`，同时保留桌面前台原有回调。授权页面须使用 HTTPS。App 使用系统浏览器，临时监听设备本机 IPv4 环回地址，核对 state 后把授权码交回同一台 PVE。看到返回提示后切回 App。若身份提供商禁止环回回调、端口被占用、系统清理后台应用或三分钟内未完成授权，本次登录无法继续。参考 [RFC 8252 的原生应用回调](https://datatracker.ietf.org/doc/html/rfc8252#section-7.3)。
- **WebAuthn**　使用 Android 凭据管理器[注册公钥](https://developer.android.com/reference/kotlin/androidx/credentials/CreatePublicKeyCredentialResponse)和登录需 Android 9 或更新版本、支持公钥凭据的提供方，且登录主机名与 RP ID 相同。域名管理员须按 [Android Digital Asset Links](https://developer.android.com/identity/credential-manager/prerequisites) 配置 `https://<域名>/.well-known/assetlinks.json`，关联正式包名及上文的签名证书指纹。服务器也须认可该签名对应的 Android 应用来源。只允许浏览器 HTTPS 来源的环境无法直接使用原生凭据。请保留可用的 TOTP、恢复码等方式，避免关闭来源校验。旧版 U2F 单独使用下述兼容入口。
- **旧 U2F**　仅处理已经登记的安全密钥。登录收到 [PVE 的旧挑战](https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/TfaWindow.js#L238-L275)时，核对 AppID 的 HTTPS 主机、端口与登记密钥，调用 [Google Play 服务](https://developers.google.com/android/reference/com/google/android/gms/fido/u2f/U2fApiClient)并原样返回签名响应。Google 已弃用这套接口。若提供方不支持、服务器只允许浏览器来源或 AppID 与连接地址不同，请使用已登记的其他验证方式。CI 只验证来源约束和请求格式，不代替安全密钥、可信来源与设备实测。
- **文件访问**　读取密钥与证书文本、保存连接文件、下载备份文件或任务日志均使用 Android 系统文档选择器，不申请整个存储空间的访问权限。SPICE 连接文件可能包含短期凭据，请保存到可信位置并在用后删除。
- **上传**　原生层按 [PVE 桌面端](https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/UploadToStorage.js)顺序发送内容类型、可选的校验算法与校验值、文件名及数据。文件须有已知大小，云端文档未显示大小时请先保存到设备。对于 `.img`，选择格式只确定上传文件的扩展名，文件内容按原样传输。上传进度到达 100% 后仍需查看 PVE 任务结果。

OpenID 与 WebAuthn 的兼容性还需在采用相应认证配置的真实节点和 Android 设备上验证。

## 云端界面验收

GitHub Actions 在 Android 模拟器上从上一版覆盖安装，使用只读演示集群检查登录、概览、实例配置、离线 RFB 桌面左键、长按右键、组合键、缩放、控制台悬浮与收起、串口切换、命令输入与删除、输出回看、80 列布局、返回原页、存储和 SAN 入口、返回管理页与跨标签拖动。每步保留截图供排查。测试定义见 [smoke.sh](../.github/scripts/smoke.sh)。资源受限的工作机可直接交由 Actions 运行界面构建与验收。
