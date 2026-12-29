# 控制台与全局交互差异

基准为 [pve-manager 9.3.1][manager] 的 Ext JS 桌面前台、[proxmox-widget-toolkit 5.2.24][toolkit]、[pve-xtermjs 6.0.0-4][xversion] 和 [novnc-pve 1.7.0-3][vversion]。对照 [PVE Remote 0.1.15][build] 的页面、事件处理器与原生连接代码。判定反映源码提供的操作，未在真实 PVE 节点上验证。权限、认证域、客户机配置和服务器安装的组件版本都可能改变可见入口。App 的演示模式和“在浏览器打开 PVE”均不算功能覆盖。

**noVNC 的核验范围。** [pveproxy][proxy] 选择 Proxmox 打包后的模板。本次核对了[官方 trixie 软件包][deb]中的 `index.html.tpl` 和 `app.js`，并逐项比对[补丁顺序][patches]。该包 SHA-256 为 `ec0a9dc0a2d693cfd5daf613e97ab7abf6fbaa12a79a7baf0ef9ffd99eaa041c`。App 仅引入 [noVNC 的 RFB 客户端][console]，有无具体控件以实际页面为准。

- [PVE 补丁][vbase]隐藏共享模式与整个高级设置组。画质、压缩级别、中继器、WebSocket 地址与加密、自动重连及延时、无光标时显示圆点、调试日志不计为桌面常规操作。连接地址和路径另由[同源补丁][origin]指定。
- [连接按钮][style]和[断开按钮][hidden]也会隐藏。断线后迁移检测、手动重载、可见的本地光标设置分别核对。剪贴板受运行状态返回值和只读模式影响。
- SPICE 的 Web 交付边界是[生成连接文件][viewer]。外部 remote-viewer 自己提供的菜单不在本表。QEMU Monitor 是独立功能，串口终端、图形控制台和节点 Shell 分别计算。

## 登录与会话

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| C01 | [用户名与密码登录][login] | 已覆盖 | [连接页][alogin]接受完整用户 ID，原生层[申请票据并附带 CSRF 凭据][session]。 |
| C02 | [从服务器列出可登录的认证域][realm] | 已覆盖 | [原生发现][session]在发送账号凭据前读取 access/domains，[连接页][alogin]显示域名和说明，可选择目标域。 |
| C03 | [优先使用上次选择的域或服务器默认域][realm] | 已覆盖 | [已保存连接][alogin]沿用原账户的域。新连接[优先取服务器默认域][loginflow]，缺省优先 pam。 |
| C04 | [记住用户名][login] | 已覆盖 | [本地档案][vault]保存完整用户 ID。是否加密保存密码、票据或令牌密钥可单独决定。 |
| C05 | [登录页选择界面语言][login] | 部分覆盖 | [连接页][alogin]提供中文和英文切换并保留偏好。原生错误提示与登录后的管理页面仍以中文为主。 |
| C06 | [查看服务器配置的登录声明并确认][login] | 已覆盖 | [原生层][session]从 PVE 首页读取并解码 ConsentText。[登录页][alogin]以纯文本呈现，勾选同意后才能继续。 |
| C07 | [OpenID Connect 重定向、回调并恢复原页面][login] | 部分覆盖 | 身份提供商须允许环回回调。会话过期后可恢复同服务器的资源页，未保留表单或会话连接。 [实现](../../src/main.tsx) |
| C08 | [按挑战选择可用的第二因素][tfa] | 已覆盖 | [登录流程][loginflow]按挑战列出可用的 TOTP、恢复码、Yubico OTP 和 WebAuthn，支持切换。旧 U2F 分支见 C13。 |
| C09 | [输入 TOTP 完成第二步][tfa] | 已覆盖 | [原生认证][session]保留挑战票据，以 totp 前缀提交第二步响应。验证失败可重试。 |
| C10 | [使用 WebAuthn 验证器][tfa] | 部分覆盖 | [登录页][alogin]通过 [Android 凭据管理器][activity]申请公钥凭据。需要[域名关联及 Android 来源支持][authenv]，普通自托管 PVE 的浏览器凭据未必可用。 |
| C11 | [查看可用恢复码编号、余量警告并用恢复码登录][tfa] | 已覆盖 | [二次验证][alogin]展示可用编号，余量不超过 3 时提示。用完后不允许选择恢复码。 |
| C12 | [使用 Yubico OTP 登录][tfa] | 已覆盖 | [连接页][alogin]可选择服务器提供的 Yubico OTP，[原生层][session]提交 yubico 响应。 |
| C13 | [旧环境的 U2F 验证][tfa] | 部分覆盖 | 可调用 [Google Play 服务的旧 U2F 接口](../../app/src/main/java/com/zotincolin/pveremote/LegacySecurityKey.kt)请求已登记的安全密钥，并提交 [PVE 二次验证](../../app/src/main/java/com/zotincolin/pveremote/PveSession.kt)。仅限同源 AppID，受设备服务、可信应用来源和旧接口可用性限制，未实测硬件。 |
| C14 | [以有效票据恢复当前 Web 会话][workspace] | 已覆盖 | 选择保存密码和会话后，[本地加密记录][vault]保留有效期内的票据。[恢复入口][alogin]由[原生层][bridge]向原服务器续签后进入，主动退出清除会话。 |
| C15 | [每 15 分钟使用旧票据续签][workspace] | 已覆盖 | [认证队列][bridge]每 15 分钟用[现有票据][session]申请新票据并同步替换 CSRF 凭据。令牌连接不续签。 |
| C16 | [反复收到 401 后自动回到登录窗口][workspace] | 已覆盖 | [原生请求][bridge]连续收到六次 401 或续签被拒绝后发出会话失效事件，[应用][main]断开并回到登录页。 |
| C17 | [登录成功后检查订阅并按状态提示][workspace] | 已覆盖 | [登录页][alogin]在认证成功后读取当前节点订阅。订阅无效或查询失败时提示用户，可继续进入。 |
| C18 | [退出并清除当前会话和资源视图][workspace] | 已覆盖 | [断开并切换服务器][main]卸载会话视图，[原生层][bridge]关闭套接字和网络会话。 |

## 顶栏、个人菜单与偏好

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| C19 | [查看当前登录身份][workspace] | 已覆盖 | [管理页与连接设置][main]显示用户或令牌 ID、服务器与地址。 |
| C20 | [显示 PVE 版本][workspace] | 已覆盖 | [管理页][main]读取版本，[节点概况][node]另列节点 PVE 和内核版本。 |
| C21 | [发现服务器 UI 版本变化并重载前台][workspace] | 已覆盖 | 监测在线节点 ui-version，变更后可重载内置管理页和授权。 [实现](../../src/Preferences.tsx) |
| C22 | [打开当前版本的文档索引][workspace] | 已覆盖 | 个人菜单可打开所连接 PVE 的文档索引。 [实现](../../src/Preferences.tsx) |
| C23 | [全局创建虚拟机][workspace] | 已覆盖 | [概览和资源的加号菜单][main]可进入[创建 QEMU][create]流程。此项只核对入口。 |
| C24 | [全局创建容器][workspace] | 已覆盖 | [加号菜单][main]可进入[创建 LXC][create]流程。 |
| C25 | [在个人菜单修改自己的密码][workspace] | 已覆盖 | 按认证域显示修改密码入口，要求重复新密码并支持操作员验证。 [实现](../../src/Preferences.tsx) |
| C26 | [从个人菜单进入双因素设置][workspace] | 已覆盖 | 个人菜单可直达本人的验证器管理。 [实现](../../src/Preferences.tsx) |
| C27 | [浅色、深色或自动主题][themes] | 已覆盖 | [连接与外观][main]提供同类选择，并通知原生层更新系统栏。可切换实色，[玻璃材质](../../src/glass.css)随主题调整。 |
| C28 | [登录后切换语言][workspace] | 部分覆盖 | 登录后可切换中英文，英文仅覆盖通用控件与常用页面，专业表单及原生错误仍以中文为主。 [实现](../../src/Preferences.tsx) |
| C29 | [选择仪表盘汇总哪些存储][settings] | 已覆盖 | 指定概览存储范围，共享存储只汇总一次。 [实现](../../src/Preferences.tsx) |
| C30 | [单独清除已记住的用户名][settings] | 已覆盖 | 登录页可清除账号及关联凭据，保留地址和证书。 [实现](../../src/Login.tsx) |
| C31 | [重置全部布局与列宽][settings] | 已覆盖 | 可重置布局、资源表首列宽度、图表与会话偏好。 [实现](../../src/Preferences.tsx) |
| C32 | [指定摘要使用自动或一至三列][settings] | 已覆盖 | 宽屏可设置概览一至三列，窄屏保留单列。 [实现](../../src/Preferences.tsx) |
| C33 | [设置客户机备注默认展开、折叠或空时折叠][settings] | 已覆盖 | 可设置空时收起、默认展开或默认收起。 [实现](../../src/Preferences.tsx) |
| C34 | [设置双击备注开启编辑][settings] | 已覆盖 | 可按偏好双击备注进入编辑。 [实现](../../src/Preferences.tsx) |
| C35 | [保存及重置 noVNC 默认缩放方式][settings] | 已覆盖 | 会话设置可记忆缩放模式并恢复默认。 [实现](../../src/Console.tsx) |
| C36 | [设置与重置 xterm.js 字体、字号、字距、行高][settings] | 已覆盖 | 终端样式可修改字体、字号、字距和行高，支持恢复默认。 [实现](../../src/console/Shell.tsx) |

## 导航、资源树与查找

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| C37 | [选中数据中心、节点、VM、CT、存储进入详情][workspace] | 已覆盖 | [资源列表][overview]打开节点、实例和存储，[管理页][main]进入数据中心。 |
| C38 | [按节点展开服务器视图][views] | 已覆盖 | 选择按节点分组，可展开节点下的对象。 [实现](../../src/Overview.tsx) |
| C39 | [按对象类型展开文件夹视图][views] | 已覆盖 | 按类型组织为可收起的对象组。 [实现](../../src/Overview.tsx) |
| C40 | [按资源池浏览实例][views] | 已覆盖 | 按资源池展开成员，未分配资源单独成组。 [实现](../../src/Overview.tsx) |
| C41 | [按标签分组，同一对象出现在多个标签下][views] | 已覆盖 | 按标签展开，多标签实例在各组重复显示。 [实现](../../src/Overview.tsx) |
| C42 | [从树中进入 SDN 与网络资源][workspace] | 已覆盖 | 可从区域和网络资源直达对应 SDN 管理入口。 [实现](../../src/Overview.tsx) |
| C43 | [按 VMID 或名称排序并记忆设置][treesettings] | 已覆盖 | 可保存 ID、名称或用量排序。 [实现](../../src/Overview.tsx) |
| C44 | [将模板集中排列][treesettings] | 已覆盖 | 筛选中可将模板统一放在末尾。 [实现](../../src/Overview.tsx) |
| C45 | [配置 VM 与 CT 是否分组][treesettings] | 已覆盖 | 可切换 VM 和 CT 合并或分别排列。 [实现](../../src/Overview.tsx) |
| C46 | [开启或关闭嵌套资源池][treesettings] | 已覆盖 | 可切换平铺或嵌套的资源池布局。 [实现](../../src/Overview.tsx) |
| C47 | [在树行显示标签颜色、存储使用量和集群名][tree] | 已覆盖 | 展示集群名、存储占用、带色点的标签。颜色由标签名生成。 [实现](../../src/Overview.tsx) |
| C48 | [资源更新后同步对象位置和状态][tree] | 已覆盖 | 资源轮询后重新计算各组和排序。 [实现](../../src/Overview.tsx) |
| C49 | [从资源树或表格打开对象快捷命令][tree] | 已覆盖 | 行尾菜单和长按均可打开对象操作。 [实现](../../src/Overview.tsx) |
| C50 | [双击非模板客户机直接开默认控制台][viewer] | 已覆盖 | 非模板客户机支持双击打开默认控制台。 [实现](../../src/Overview.tsx) |
| C51 | [调整导航与日志区域大小、收起日志][workspace] | 已覆盖 | 平板可调整侧栏宽度，任务与日志可调高度及收起。短屏时点日志标题打开完整面板。 [布局偏好](../../src/Preferences.tsx) · [日志面板][main] |
| C52 | [页面后退、前进及通过 URL 恢复对象和标签页][history] | 部分覆盖 | 顶栏保留返回。管理页面可用外接键盘 Alt 加左右方向键后退和前进。URL 片段可恢复节点、实例、存储、主标签以及按实例过滤的历史任务。尚未覆盖全部子页，也未注册系统级外部深链。 [实现](../../src/main.tsx) |
| C53 | [切换视图后记住上次资源树模式][views] | 已覆盖 | 记住资源分组模式、表格模式及筛选偏好。 [实现](../../src/Overview.tsx) |
| C54 | [用名称、VMID、类型、节点、池名或标签搜索实例][search] | 已覆盖 | [资源搜索][overview]对这些字段做不区分大小写的子串匹配。 |
| C55 | [全局检索节点、存储和资源池对象并跳转][search] | 已覆盖 | 可搜索节点、存储和资源池并访问对应详情。 [实现](../../src/Overview.tsx) |
| C56 | [按完整 UID 精确查找资源][search] | 已覆盖 | 检索完整 UID 时精确结果置顶。 [实现](../../src/Overview.tsx) |
| C57 | [多词拆分、精确匹配加权、按相关度排序][search] | 已覆盖 | 按空白拆词，所有词均命中后按精确度排序。 [实现](../../src/Overview.tsx) |
| C58 | [全局快捷键唤起搜索、方向键选项、回车跳转或 Esc 关闭][search] | 已覆盖 | 按 / 或 Ctrl+Shift+F 唤起，方向键选择，回车进入，Esc 清空。 [实现](../../src/Overview.tsx) |
| C59 | [对当前树组的全部子项做范围搜索][grid] | 已覆盖 | 组标题的搜索按钮可限定组内资源。 [实现](../../src/Overview.tsx) |
| C60 | [用资源表横向比较容量、负载、网络、HA、锁和标签][columns] | 已覆盖 | 对照表固定对象列，横向比较 CPU、内存、磁盘、网络、HA、锁和标签。 [实现](../../src/Overview.tsx) |

## 任务与集群日志

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| C61 | [在任意工作区下方切换任务和集群日志并记住标签][statusbar] | 已覆盖 | 可从详情工具栏或主导航访问任务与集群日志，记住上次选择。 [实现](../../src/main.tsx) |
| C62 | [查看集群最近任务并自动刷新][ctasks] | 已覆盖 | [任务页][tasks]每 10 秒刷新，概览取最近三条并每 30 秒刷新。 |
| C63 | [对照任务的起止时间、用户、节点、操作和状态][ctasks] | 已覆盖 | 列表显示任务起止时间、用户、节点、状态和操作。 [实现](../../src/Tasks.tsx) |
| C64 | [查看指定节点的任务历史][ntasks] | 已覆盖 | [任务页][tasks]选定节点后请求节点历史，并可扩大已加载范围。 |
| C65 | [从 VM 或 CT 直接查看按 VMID 预筛选的历史][vm] | 已覆盖 | 实例任务入口带节点与 VMID。 [实现](../../src/Tasks.tsx) |
| C66 | [指定起止日期过滤任务][ntasks] | 已覆盖 | 节点历史可按起止日期过滤。 [实现](../../src/Tasks.tsx) |
| C67 | [按任务类型筛选][ntasks] | 已覆盖 | 支持节点历史任务类型筛选。 [实现](../../src/Tasks.tsx) |
| C68 | [按用户名筛选任务历史][ntasks] | 已覆盖 | 支持按用户名筛选。 [实现](../../src/Tasks.tsx) |
| C69 | [在节点历史按 VMID 筛选][wnode] | 已覆盖 | 支持按 VMID 筛选。 [实现](../../src/Tasks.tsx) |
| C70 | [多选成功、未知、警告或错误结果][ntasks] | 已覆盖 | 支持多选任务结果，交由节点筛选。 [实现](../../src/Tasks.tsx) |
| C71 | [显示筛选项计数并一键清除][ntasks] | 已覆盖 | 筛选按钮显示条件数，可清除条件。 [实现](../../src/Tasks.tsx) |
| C72 | [从任务记录打开输出与状态详情][taskviewer] | 已覆盖 | [任务详情][tasks]同页展示状态和日志，提交返回 UPID 的操作后[自动打开][main]。 |
| C73 | [查看任务 UPID、执行用户、开始时间、耗时与退出结果][taskviewer] | 已覆盖 | [详情][tasks]读取任务状态，显示 UPID 以及执行信息。 |
| C74 | [查看任务 PID、任务 ID、令牌身份和结束时间][taskviewer] | 已覆盖 | 详情可见进程号、任务 ID、令牌身份和结束时间。 [实现](../../src/Tasks.tsx) |
| C75 | [停止运行中任务][taskviewer] | 已覆盖 | [详情][tasks]提供停止操作，确认后提交并刷新状态。 |
| C76 | [跟踪实时日志并在任务停止时更新尾部][taskviewer] | 已覆盖 | 分页读取日志，可跟随尾部，停止时再拉取最后一批。 [实现](../../src/Tasks.tsx) |
| C77 | [从任务历史或查看器下载完整日志][ntasks] | 已覆盖 | 通过系统文件选择器下载完整任务日志。 [实现](../../src/Tasks.tsx) |
| C78 | [查看集群日志的时间、节点和消息][clog] | 已覆盖 | [管理中的集群日志][cluster]请求最多 200 条并允许本地搜索。 |
| C79 | [查看集群日志的操作用户][clog] | 已覆盖 | 日志显示 user 或 uid。 [实现](../../src/Tasks.tsx) |
| C80 | [查看服务、PID、严重性并突出严重错误][clog] | 已覆盖 | 按优先级标记严重错误并提供服务与 PID。 [实现](../../src/Tasks.tsx) |
| C81 | [激活集群日志标签后自动更新][clog] | 已覆盖 | 进入集群日志后每 5 秒刷新。 [实现](../../src/Tasks.tsx) |

## 控制台入口和协议

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| C82 | [从 VM 的 Console 页打开内嵌 noVNC][vm] | 已覆盖 | [实例][guest]调用 `vncproxy` 并经[原生 WebSocket][sockets]传输 RFB。H.264 检测在后台运行。[图形控制台](../../src/console/Desktop.tsx)区分启动、申请票据、连接和握手超时。 |
| C83 | [从 CT 的 Console 页打开 xterm.js][ct] | 已覆盖 | [控制台][console]对运行中的 LXC 调用 `termproxy`，使用 xterm.js 交互。 |
| C84 | [从节点 Shell 页打开 xterm.js][wnode] | 已覆盖 | [节点概况与更新页][node]都提供[节点终端][console]。 |
| C85 | [通过分裂按钮切换可用的控制台类型][split] | 已覆盖 | 点顶部名称选择连接方式，可保留原连接另开会话，或直接另开当前节点的 Shell。 [实现](../../src/Console.tsx) |
| C86 | [按数据中心默认值、实例 SPICE 和串口能力回退选择][viewer] | 已覆盖 | 依据集群偏好、串口与 SPICE 能力选择，缺失时回退。 [实现](../../src/Console.tsx) |
| C87 | [将 noVNC 或 xterm.js 弹出为独立窗口][viewer] | 部分覆盖 | 可保留两个应用内会话，提供可交互的应用内[浮窗](../../src/Floating.tsx)和跨应用只读[画中画](../../src/console/preview.ts)。无法作为独立、可交互的 Android 任务窗口。 |
| C88 | [按 VM.Console 和 Sys.Console 权限隐藏或禁用入口][vm] | 已覆盖 | 按 VM.Console 或 Sys.Console 控制入口和连接方式。 [实现](../../src/Console.tsx) |
| C89 | [有串口能力时打开 QEMU 的 xterm.js 串口终端][vm] | 已覆盖 | 按当前配置列出 serial0 至 serial3 的 socket 端口，优先选用显示设备指定的串口。无法读取配置时按运行状态使用 PVE 默认串口。 [实现](../../src/Console.tsx) |
| C90 | [为支持 SPICE 的 QEMU 生成 virt-viewer 连接文件][viewer] | 已覆盖 | 可为配置 SPICE 的 QEMU 保存 .vv 文件。 [实现](../../src/Console.tsx) |
| C91 | [为 LXC 生成 SPICE 连接文件][viewer] | 已覆盖 | 可为容器保存 SPICE 连接文件。 [实现](../../src/Console.tsx) |
| C92 | [为节点 Shell 生成 SPICE 连接文件][viewer] | 已覆盖 | 节点 Shell 使用 spiceshell 获取连接文件。 [实现](../../src/Console.tsx) |
| C93 | [选择 noVNC 连接 LXC][vbase] | 已覆盖 | LXC 支持 noVNC 图形连接。 [实现](../../src/Console.tsx) |
| C94 | [选择 noVNC 打开节点 Shell][vbase] | 已覆盖 | 节点可通过 noVNC 打开 Shell。 [实现](../../src/Console.tsx) |
| C95 | [为特定应用容器显示控制台兼容性提醒][embedded] | 已覆盖 | 自定义入口的应用容器显示兼容性提示。 [实现](../../src/Console.tsx) |
| C96 | [从更新页启动系统升级控制台][wnode] | 已覆盖 | 更新页核对后启动 upgrade 交互终端。 [实现](../../src/Console.tsx) |
| C97 | [在 Ceph 安装向导中运行带参数的安装终端][ceph] | 已覆盖 | 安装向导可按版本和软件仓库启动 ceph_install 终端。 [实现](../../src/ceph/Setup.tsx) |
| C98 | [进入 QEMU Monitor、执行命令与回看历史][monitor] | 已覆盖 | 独立 [Monitor](../../src/console/Monitor.tsx) 支持查询预填、执行命令、历史回填、搜索与复制。 |

## noVNC 的画面、输入与会话

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| C99 | [使用代理返回的密码并兼容旧票据][vpass] | 已覆盖 | [QEMU 控制台][console]优先用 `proxy.password`，缺省回退 `proxy.ticket`，WebSocket 参数另传票据。[隔离夹具](../../.github/scripts/console_fixture.py)校对两种 RFB 响应。 |
| C100 | [在未运行实例的控制台内启动并重新加载][vstart] | 已覆盖 | 停机时可在控制台启动，轮询运行状态后重连。 [实现](../../src/Console.tsx) |
| C101 | [收起及移动 noVNC 控制条][deb] | 已覆盖 | 工具栏可置顶，按键栏可收起。全屏可隐藏工具栏，通过右侧把手重新展开。 [实现](../../src/Floating.tsx) |
| C102 | [用本地缩放适应窗口或恢复原尺寸][vbase] | 已覆盖 | 支持双指捏合、缩放滑块、适应屏幕及原始尺寸。 [实现](../../src/console/Desktop.tsx) |
| C103 | [裁剪到窗口并单独控制拖动画面][deb] | 已覆盖 | 移动画面模式只平移视口。也可直接触摸、双击拖动与锁定拖动。竖屏可在留白处显示可调高度的触控板与独立滚动区，双指可横向或纵向滚动。 [实现](../../src/console/surface.ts) |
| C104 | [请求远端桌面跟随窗口调整分辨率][settings] | 已覆盖 | 在本次连接中主动开启，需远端支持。软键盘、后台会话与浮窗暂停调整。 [实现](../../src/console/Desktop.tsx) |
| C105 | [按远端帧缓冲变化自动调整弹窗尺寸][vbase] | 已覆盖 | 在浮窗的连接菜单中开启。按远端画面、工具栏实高和可用空间调整窗口。拖动、展开和旋转后限制整窗边界，返回时恢复原缩放。 [实现](../../src/Floating.tsx) |
| C106 | [全屏切换并调整缩放][fullscreen] | 已覆盖 | 支持沉浸全屏、手动横屏及系统返回退出全屏。切换时保留原通道，可选择前台保持亮屏。 [实现](../../src/Floating.tsx) |
| C107 | [切换本地光标][cursor] | 已覆盖 | 触控板显示本地指针，可启用移动放大镜。直接触摸可切换本地指针。 [实现](../../src/console/Desktop.tsx) |
| C108 | [只读查看并禁用输入][deb] | 已覆盖 | 仅查看禁用键鼠输入，仍可平移缩放。 [实现](../../src/console/Desktop.tsx) |
| C109 | [显示触摸键盘并向远端输入][deb] | 已覆盖 | 支持输入法、重复按键和带换行确认的分批文本输入。关闭面板后恢复前台会话的物理键盘焦点。 [实现](../../src/console/Desktop.tsx) |
| C110 | [发送 Tab、Esc 与 Ctrl+Alt+Del][deb] | 已覆盖 | 提供常用组合键、导航键、编辑键、F1 至 F12。桌面键盘及终端可分别[自定快捷键栏](../../src/console/KeyLayout.tsx)。 [实现](../../src/console/Desktop.tsx) |
| C111 | [锁定 Ctrl、Alt、Windows 修饰键并组合后续输入][deb] | 已覆盖 | 单击修饰下一次输入，双击锁定，切后台或收起时释放。 [实现](../../src/console/Desktop.tsx) |
| C112 | [向客户机发送剪贴板文本][clipboard] | 已覆盖 | 可预览文本，再按需写入支持剪贴板的客户机。中文等字符的传输取决于扩展剪贴板协商。 [实现](../../src/console/Desktop.tsx) |
| C113 | [在剪贴板面板接收远端文本][clipboard] | 已覆盖 | 可查看远端剪贴板并手动复制至手机。[原生层][bridge]为手动复制的内容设置敏感文本标记。 |
| C114 | [在 PVE 命令面板启动、关机或强制停止 VM 和 CT][commands] | 已覆盖 | 电源菜单按状态提供启动、关机和强制停止。 [实现](../../src/Console.tsx) |
| C115 | [在会话内强制重置、暂停或恢复 QEMU][vbase] | 已覆盖 | QEMU 电源菜单提供重置、暂停与恢复。 [实现](../../src/Console.tsx) |
| C116 | [手动重载 noVNC][commands] | 已覆盖 | 可手动重建当前图形连接。 [实现](../../src/Console.tsx) |
| C117 | [断线后检测迁移并重新定位节点][vbase] | 已覆盖 | 断线时检查集群中的实例位置并重新连接。 [实现](../../src/Console.tsx) |

## xterm.js 终端交互

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| C118 | [终端认证、收发 UTF-8 字符并保持连接][xterm] | 已覆盖 | [连接](../../src/console/useTerminal.ts)识别分段 OK，按[字节长度][model]发送输入，保留二进制鼠标报告，每 30 秒保活。支持横滑光标、快捷键、[临时草稿及发送预览](../../src/console/Composer.tsx)、[搜索回看和按行复制](../../src/console/Output.tsx)。横屏高度不足时合并标题和操作栏。 |
| C119 | [尺寸变化后调整终端行列并通知远端][xterm] | 已覆盖 | [终端](../../src/console/useTerminal.ts)根据可视区域调整行列，支持至少 80 列与横向查看，按 `1:` 帧通知远端。进入[画中画](../../src/console/TerminalPreview.tsx)时保留原终端尺寸。 |
| C120 | [连接成功后自动聚焦终端][xterm] | 已覆盖 | 握手、切回已有会话及关闭回看等面板后，聚焦当前终端。浮窗和画中画不自动接管键盘。 [实现](../../src/console/Shell.tsx) |
| C121 | [终端中启动停机客户机并重新连接][xterm] | 已覆盖 | 停机实例在当前页面启动并等待重新连接。 [实现](../../src/Console.tsx) |
| C122 | [识别迁移锁、迁移目标或容器重启后重连][xterm] | 已覆盖 | 检测迁移锁与节点变化，支持容器重启后重连。异常断线触发自动重连时保留上次输出末尾 400 行供回看。 [实现](../../src/Console.tsx) |
| C123 | [区分连接失败、会话关闭与重连中，显示错误码][xterm] | 已覆盖 | 反馈失败、重连或关闭状态并转发 WebSocket 关闭码。 [实现](../../src/Console.tsx) |
| C124 | [离开活动终端前请求确认][xterm] | 已覆盖 | 确认框显示目标与连接方式，只断开当前会话。切换到另一个已打开的会话保留原终端。 [实现](../../src/main.tsx) |

[password]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/PasswordEdit.js#L25-L62
[manager]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/debian/changelog#L1
[proxy]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/PVE/Service/pveproxy.pm#L251-L323
[login]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/LoginWindow.js
[workspace]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/Workspace.js
[viewer]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/Utils.js#L1504-L1666
[settings]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/Settings.js
[views]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/form/ViewSelector.js
[tree]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/tree/ResourceTree.js
[treesettings]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/window/TreeSettingsEdit.js
[search]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/form/GlobalSearchField.js
[grid]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/grid/ResourceGrid.js
[columns]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/data/ResourceStore.js#L85-L359
[history]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/StateProvider.js
[statusbar]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/panel/StatusPanel.js
[ctasks]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/Tasks.js
[clog]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/dc/Log.js
[split]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/button/ConsoleButton.js
[embedded]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/VNCConsole.js
[vm]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Config.js
[ct]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/lxc/Config.js
[wnode]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/node/Config.js
[ceph]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/ceph/CephInstallWizard.js#L488-L525
[monitor]: https://github.com/proxmox/pve-manager/blob/ca3bcb0f76d464d365294baa4e571388a6f21912/www/manager6/qemu/Monitor.js
[toolkit]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/debian/changelog#L1
[realm]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/form/RealmComboBox.js
[tfa]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/TfaWindow.js
[tfaview]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/panel/TfaView.js#L250-L307
[themes]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/Utils.js#L127-L150
[ntasks]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/node/Tasks.js
[taskviewer]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/window/TaskViewer.js
[logmodel]: https://github.com/proxmox/proxmox-widget-toolkit/blob/b78504d0d5cd34f80df337620ec1cc7aa7f6f285/src/data/ProxmoxProxy.js#L73-L98
[xterm]: https://github.com/proxmox/pve-xtermjs/blob/57c1ad7c6937b7a6e42733c4938330866c36ba5c/xterm.js/src/main.js
[xversion]: https://github.com/proxmox/pve-xtermjs/blob/57c1ad7c6937b7a6e42733c4938330866c36ba5c/xterm.js/debian/changelog#L1
[vversion]: https://git.proxmox.com/?p=novnc-pve.git;a=blob;f=debian/changelog;hb=25ef2ee4a26e6aa2c1c91e7b644c7297cc17894a
[patches]: https://git.proxmox.com/?p=novnc-pve.git;a=blob;f=debian/patches/series;hb=25ef2ee4a26e6aa2c1c91e7b644c7297cc17894a
[vbase]: https://git.proxmox.com/?p=novnc-pve.git;a=blob;f=debian/patches/0001-add-PVE-specific-JS-code.patch;hb=25ef2ee4a26e6aa2c1c91e7b644c7297cc17894a
[origin]: https://git.proxmox.com/?p=novnc-pve.git;a=blob;f=debian/patches/0024-always-connect-the-websocket-to-the-page-s-origin.patch;hb=25ef2ee4a26e6aa2c1c91e7b644c7297cc17894a
[vpass]: https://git.proxmox.com/?p=novnc-pve.git;a=blob;f=debian/patches/0020-use-generated-password.patch;hb=25ef2ee4a26e6aa2c1c91e7b644c7297cc17894a
[clipboard]: https://git.proxmox.com/?p=novnc-pve.git;a=blob;f=debian/patches/0019-show-clipboard-button.patch;hb=25ef2ee4a26e6aa2c1c91e7b644c7297cc17894a
[hidden]: https://git.proxmox.com/?p=novnc-pve.git;a=blob;f=debian/patches/0015-create-own-class-for-hidden-buttons.patch;hb=25ef2ee4a26e6aa2c1c91e7b644c7297cc17894a
[hidefull]: https://git.proxmox.com/?p=novnc-pve.git;a=blob;f=debian/patches/0016-hide-fullscreen-button-on-isFullscreen-get-variable.patch;hb=25ef2ee4a26e6aa2c1c91e7b644c7297cc17894a
[fullscreen]: https://git.proxmox.com/?p=novnc-pve.git;a=blob;f=debian/patches/0003-change-scaling-when-toggling-fullscreen.patch;hb=25ef2ee4a26e6aa2c1c91e7b644c7297cc17894a
[cursor]: https://git.proxmox.com/?p=novnc-pve.git;a=blob;f=debian/patches/0011-add-localCursor-setting-to-rfb.patch;hb=25ef2ee4a26e6aa2c1c91e7b644c7297cc17894a
[style]: https://git.proxmox.com/?p=novnc-pve.git;a=blob;f=debian/patches/0004-add-pve-style.patch;hb=25ef2ee4a26e6aa2c1c91e7b644c7297cc17894a
[vstart]: https://git.proxmox.com/?p=novnc-pve.git;a=blob;f=debian/patches/0018-show-start-button-on-not-running-vm-ct.patch;hb=25ef2ee4a26e6aa2c1c91e7b644c7297cc17894a
[commands]: https://git.proxmox.com/?p=novnc-pve.git;a=blob;f=debian/patches/0007-add-pve-vnc-commands.patch;hb=25ef2ee4a26e6aa2c1c91e7b644c7297cc17894a
[deb]: https://download.proxmox.com/debian/pve/dists/trixie/pve-no-subscription/binary-amd64/novnc-pve_1.7.0-3_all.deb
[alogin]: ../../src/Login.tsx
[aextra]: ../../src/AccessExtras.tsx
[main]: ../../src/main.tsx
[create]: ../../src/guest/create.tsx
[node]: ../../src/infra/NodeDetail.tsx
[guest]: ../../src/guest/index.tsx
[access]: ../../src/infra/Access.tsx
[overview]: ../../src/Overview.tsx
[cluster]: ../../src/infra/index.tsx
[records]: ../../src/infra/shared.tsx
[css]: ../../src/app.css
[extensions]: ../../src/Extensions.tsx
[tasks]: ../../src/Tasks.tsx
[console]: ../../src/Console.tsx
[model]: ../../src/model.ts
[disks]: ../../src/Disks.tsx
[build]: ../../app/build.gradle.kts
[session]: ../../app/src/main/java/com/zotincolin/pveremote/PveSession.kt
[vault]: ../../app/src/main/java/com/zotincolin/pveremote/Vault.kt
[bridge]: ../../app/src/main/java/com/zotincolin/pveremote/Bridge.kt
[activity]: ../../app/src/main/java/com/zotincolin/pveremote/MainActivity.kt
[sockets]: ../../app/src/main/java/com/zotincolin/pveremote/ConsoleSockets.kt

[loginflow]: ../../src/loginFlow.ts
[openidapp]: ../../app/src/main/java/com/zotincolin/pveremote/OpenId.kt
[authenv]: ../development.md#认证环境
