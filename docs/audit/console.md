# 控制台与全局交互差异

基准为 [pve-manager 9.3.1][manager] 的 Ext JS 桌面前台、[proxmox-widget-toolkit 5.2.24][toolkit]、[pve-xtermjs 6.0.0-4][xversion] 和 [novnc-pve 1.7.0-3][vversion]。对照 [PVE Remote 0.1.1][build] 的页面、事件处理器与原生连接代码。判定反映源码提供的操作，未在真实 PVE 节点上验证。权限、认证域、客户机配置和服务器安装的组件版本都可能改变可见入口。App 的演示模式和“在浏览器打开 PVE”均不算功能覆盖。

**noVNC 的核验范围。** [pveproxy][proxy] 选择 Proxmox 打包后的模板。本次核对了[官方 trixie 软件包][deb]中的 `index.html.tpl` 和 `app.js`，并逐项比对[补丁顺序][patches]。该包 SHA-256 为 `ec0a9dc0a2d693cfd5daf613e97ab7abf6fbaa12a79a7baf0ef9ffd99eaa041c`。App 仅引入 [noVNC 的 RFB 客户端][console]，有无具体控件以实际页面为准。

- [PVE 补丁][vbase]隐藏共享模式与整个高级设置组。画质、压缩级别、中继器、WebSocket 地址与加密、自动重连及延时、无光标时显示圆点、调试日志不计为桌面常规操作。连接地址和路径另由[同源补丁][origin]指定。
- [连接按钮][style]和[断开按钮][hidden]也会隐藏。断线后迁移检测、手动重载、可见的本地光标设置分别核对。剪贴板受运行状态返回值和只读模式影响。
- SPICE 的 Web 交付边界是[生成连接文件][viewer]。外部 remote-viewer 自己提供的菜单不在本表。QEMU Monitor 是独立功能，串口终端、图形控制台和节点 Shell 分别计算。

## 登录与会话

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| C01 | [用户名与密码登录][login] | 已覆盖 | [连接页][alogin]接受完整用户 ID，原生层[申请票据并附带 CSRF 凭据][session]。 |
| C02 | [从服务器列出可登录的认证域][realm] | 部分覆盖 | [连接页][alogin]能手填 `user@realm`，缺域名、域说明和可选列表。 |
| C03 | [优先使用上次选择的域或服务器默认域][realm] | 部分覆盖 | [已保存连接][alogin]保留完整 ID。新连接预填 `root@pam`，不读取默认域。 |
| C04 | [记住用户名][login] | 已覆盖 | [本地档案][vault]保存用户名，是否同时保存密钥或密码可单独决定。 |
| C05 | [登录页选择界面语言][login] | 未覆盖 | [登录界面][alogin]固定中文。 |
| C06 | [查看服务器配置的登录声明并确认][login] | 未覆盖 | [登录流程][alogin]没有读取和呈现服务器声明的步骤。首次证书核对用途不同。 |
| C07 | [OpenID Connect 重定向、回调并恢复原页面][login] | 未覆盖 | [认证域管理][aextra]可以配置 OpenID，[登录流程][session]只处理密码和 API 令牌。 |
| C08 | [按挑战选择可用的第二因素][tfa] | 未覆盖 | [动态验证码输入框][alogin]始终提交 TOTP，不能选择其他方式。 |
| C09 | [输入 TOTP 完成第二步][tfa] | 已覆盖 | [原生认证][session]保留挑战票据，提交 `totp:` 响应，并允许验证码错误后重试。 |
| C10 | [使用 WebAuthn 验证器][tfa] | 未覆盖 | [登录代码][session]无 WebAuthn 挑战与凭据返回流程。 |
| C11 | [查看可用恢复码编号、余量警告并用恢复码登录][tfa] | 未覆盖 | [连接页][alogin]无恢复码输入和余量提示。 |
| C12 | [使用 Yubico OTP 登录][tfa] | 未覆盖 | [原生认证][session]无 Yubico OTP 响应类型。 |
| C13 | [旧环境的 U2F 验证][tfa] | 未覆盖 | Web 保留兼容分支，依赖认证配置及浏览器能力。[App][session]没有此分支。 |
| C14 | [以有效票据恢复当前 Web 会话][workspace] | 未覆盖 | [启动页][main]重新选择本地连接并登录，保存密码不会恢复先前的运行中会话。 |
| C15 | [每 15 分钟使用旧票据续签][workspace] | 未覆盖 | [票据处理][session]登录成功后沿用原凭据，缺主动续签。此项针对密码登录。 |
| C16 | [反复收到 401 后自动回到登录窗口][workspace] | 部分覆盖 | [请求处理][session]报告失效，[连接设置][main]可手动断开，缺自动重新认证。 |
| C17 | [登录成功后检查订阅并按状态提示][workspace] | 部分覆盖 | [节点订阅][aextra]可手动查看和在线检查，登录时不触发。 |
| C18 | [退出并清除当前会话和资源视图][workspace] | 已覆盖 | [断开并切换服务器][main]卸载会话视图，[原生层][bridge]关闭套接字和网络会话。 |

## 顶栏、个人菜单与偏好

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| C19 | [查看当前登录身份][workspace] | 已覆盖 | [管理页与连接设置][main]显示用户或令牌 ID、服务器与地址。 |
| C20 | [显示 PVE 版本][workspace] | 已覆盖 | [管理页][main]读取版本，[节点概况][node]另列节点 PVE 和内核版本。 |
| C21 | [发现服务器 UI 版本变化并重载前台][workspace] | 未覆盖 | [App][main]运行 APK 内置页面，不检查 `ui-version`，资源刷新只更新数据。 |
| C22 | [打开当前版本的文档索引][workspace] | 未覆盖 | [管理页][main]能打开 PVE 根地址，缺文档按钮。 |
| C23 | [全局创建虚拟机][workspace] | 已覆盖 | [概览和资源的加号菜单][main]可进入[创建 QEMU][create]流程。此项只核对入口。 |
| C24 | [全局创建容器][workspace] | 已覆盖 | [加号菜单][main]可进入[创建 LXC][create]流程。 |
| C25 | [在个人菜单修改自己的密码][workspace] | 部分覆盖 | [用户列表][access]可选本人、填新密码和操作员密码。缺按当前域能力展示的个人入口及[新密码重复确认][password]。 |
| C26 | [从个人菜单进入双因素设置][workspace] | 部分覆盖 | [认证与证书][aextra]可查看现有因素和锁定状态，缺个人入口以及[新增、编辑、删除验证器][tfaview]。 |
| C27 | [浅色、深色或自动主题][themes] | 已覆盖 | [连接与外观][main]提供同类选择，并通知原生层更新系统栏。 |
| C28 | [登录后切换语言][workspace] | 未覆盖 | [外观设置][main]没有语言菜单。 |
| C29 | [选择仪表盘汇总哪些存储][settings] | 未覆盖 | [概览][overview]显示存储数量及当前节点根分区，没有汇总范围设置。 |
| C30 | [单独清除已记住的用户名][settings] | 部分覆盖 | [登录页][alogin]可编辑账户或移除完整档案，不能仅清除用户名并保留其他连接信息。 |
| C31 | [重置全部布局与列宽][settings] | 未覆盖 | [设置][main]没有可定制列宽和布局重置。 |
| C32 | [指定摘要使用自动或一至三列][settings] | 未覆盖 | [响应式布局][css]按屏幕宽度切换，不能固定列数。 |
| C33 | [设置客户机备注默认展开、折叠或空时折叠][settings] | 未覆盖 | [实例详情][guest]只在有描述时展示，缺展开偏好。 |
| C34 | [设置双击备注开启编辑][settings] | 未覆盖 | [实例详情][guest]没有这项交互偏好。 |
| C35 | [保存及重置 noVNC 默认缩放方式][settings] | 未覆盖 | [控制台][console]每次连接从适应屏幕开始，仅能切换本次会话。 |
| C36 | [设置与重置 xterm.js 字体、字号、字距、行高][settings] | 未覆盖 | [终端][console]字号固定为 13，其他字体参数没有设置入口。 |

## 导航、资源树与查找

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| C37 | [选中数据中心、节点、VM、CT、存储进入详情][workspace] | 已覆盖 | [资源列表][overview]打开节点、实例和存储，[管理页][main]进入数据中心。 |
| C38 | [按节点展开服务器视图][views] | 部分覆盖 | [节点资源页][node]分组展示本节点客户机和存储。[资源页][overview]支持节点筛选，没有跨节点可展开树。 |
| C39 | [按对象类型展开文件夹视图][views] | 部分覆盖 | [分类标签][overview]可切换四种资源，未提供池、网络等文件夹和同时展开多组。 |
| C40 | [按资源池浏览实例][views] | 部分覆盖 | [资源池管理][cluster]可看成员，[搜索][overview]可匹配池名，缺可展开的池视图。 |
| C41 | [按标签分组，同一对象出现在多个标签下][views] | 部分覆盖 | [资源搜索][overview]匹配标签，无法按标签形成分组和多重归属。 |
| C42 | [从树中进入 SDN 与网络资源][workspace] | 部分覆盖 | [高级管理][extensions]和[节点网络][node]提供单独入口，未纳入资源树及全局资源列表。 |
| C43 | [按 VMID 或名称排序并记忆设置][treesettings] | 部分覆盖 | [资源列表][overview]可切换 ID 或名称，排序状态随列表组件销毁而重置。 |
| C44 | [将模板集中排列][treesettings] | 部分覆盖 | [筛选器][overview]可单看模板，但无法将模板整体排在普通实例之后。 |
| C45 | [配置 VM 与 CT 是否分组][treesettings] | 部分覆盖 | [类型筛选][overview]可分别查看，两类并列时不能指定分组。 |
| C46 | [开启或关闭嵌套资源池][treesettings] | 未覆盖 | [资源池][cluster]为列表，没有树级嵌套偏好。 |
| C47 | [在树行显示标签颜色、存储使用量和集群名][tree] | 部分覆盖 | [资源行][overview]显示名称、状态、节点等。容量和集群名需转到其他页面，行内不渲染标签和容量条。 |
| C48 | [资源更新后同步对象位置和状态][tree] | 部分覆盖 | [资源轮询][main]支持手动或定时更新，[实例详情][guest]能提示迁移并跳转。没有树选中项与移动、删除同步机制。 |
| C49 | [从资源树或表格打开对象快捷命令][tree] | 未覆盖 | [资源行][overview]直接进入详情，没有行级菜单。管理动作需在详情内执行。 |
| C50 | [双击非模板客户机直接开默认控制台][viewer] | 未覆盖 | [列表][overview]先打开实例，用户还要点控制台。 |
| C51 | [调整导航与日志区域大小、收起日志][workspace] | 未覆盖 | [App][main]采用页面切换，没有可调分栏。 |
| C52 | [页面后退、前进及通过 URL 恢复对象和标签页][history] | 部分覆盖 | [页面栈][main]和[系统返回键][activity]支持回退及恢复滚动位置。没有前进操作和 URL 深链接。 |
| C53 | [切换视图后记住上次资源树模式][views] | 未覆盖 | [概览][overview]记住所选节点，不保存服务器、文件夹、池或标签视图。 |
| C54 | [用名称、VMID、类型、节点、池名或标签搜索实例][search] | 已覆盖 | [资源搜索][overview]对这些字段做不区分大小写的子串匹配。 |
| C55 | [全局检索节点、存储和资源池对象并跳转][search] | 部分覆盖 | [资源列表][overview]支持节点和存储。池名只能匹配成员，池对象本身不在结果中。 |
| C56 | [按完整 UID 精确查找资源][search] | 未覆盖 | [匹配字段][overview]不含 `uid`。VMID 与此处的 UID 是不同字段。 |
| C57 | [多词拆分、精确匹配加权、按相关度排序][search] | 未覆盖 | [搜索][overview]将整段输入作为一个子串，按置顶和用户选定字段排序。 |
| C58 | [全局快捷键唤起搜索、方向键选项、回车跳转或 Esc 关闭][search] | 未覆盖 | [概览搜索按钮][main]切到资源页并聚焦输入框，没有该套键盘交互。 |
| C59 | [对当前树组的全部子项做范围搜索][grid] | 部分覆盖 | [资源页][overview]可组合节点、类型、状态和文本，不能限定任意树分组。 |
| C60 | [用资源表横向比较容量、负载、网络、HA、锁和标签][columns] | 部分覆盖 | [资源页][overview]可按 CPU 和内存排序。列表不提供这些指标列或可选列，须逐个打开详情。 |

## 任务与集群日志

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| C61 | [在任意工作区下方切换任务和集群日志并记住标签][statusbar] | 部分覆盖 | [任务与管理][main]都有对应入口，详情下方没有常驻面板和标签记忆。 |
| C62 | [查看集群最近任务并自动刷新][ctasks] | 已覆盖 | [任务页][tasks]每 10 秒刷新，概览取最近三条并每 30 秒刷新。 |
| C63 | [对照任务的起止时间、用户、节点、操作和状态][ctasks] | 部分覆盖 | [任务行][tasks]展示开始时间、用户、节点、操作和状态，缺结束时间和活动控制台的专用标识。 |
| C64 | [查看指定节点的任务历史][ntasks] | 已覆盖 | [任务页][tasks]选定节点后请求节点历史，并可扩大已加载范围。 |
| C65 | [从 VM 或 CT 直接查看按 VMID 预筛选的历史][vm] | 部分覆盖 | [任务页][tasks]可输入 ID，但[实例详情][guest]没有独立历史入口，不能保证精确匹配。[CT 前台][ct]也提供该入口。 |
| C66 | [指定起止日期过滤任务][ntasks] | 未覆盖 | [任务查询][tasks]不提交 `since` 和 `until`。 |
| C67 | [按任务类型筛选][ntasks] | 部分覆盖 | [任务搜索][tasks]匹配已加载任务的原始类型及部分中文名称，无服务端类型选择。 |
| C68 | [按用户名筛选任务历史][ntasks] | 部分覆盖 | [搜索][tasks]可匹配用户文本，范围限于已加载记录，不能只匹配用户字段。 |
| C69 | [在节点历史按 VMID 筛选][wnode] | 部分覆盖 | [搜索][tasks]在多个字段中查找子串，缺独立的服务端 VMID 参数。 |
| C70 | [多选成功、未知、警告或错误结果][ntasks] | 部分覆盖 | [状态标签][tasks]一次选一种，警告显示单独图标但筛选归入异常，缺未知和警告独立筛选。 |
| C71 | [显示筛选项计数并一键清除][ntasks] | 未覆盖 | [任务页][tasks]需分别清空搜索和切回全部状态。 |
| C72 | [从任务记录打开输出与状态详情][taskviewer] | 已覆盖 | [任务详情][tasks]同页展示状态和日志，提交返回 UPID 的操作后[自动打开][main]。 |
| C73 | [查看任务 UPID、执行用户、开始时间、耗时与退出结果][taskviewer] | 已覆盖 | [详情][tasks]读取任务状态，显示 UPID 以及执行信息。 |
| C74 | [查看任务 PID、任务 ID、令牌身份和结束时间][taskviewer] | 部分覆盖 | [任务行及详情][tasks]部分操作附 ID，未将进程 ID、令牌 ID 和结束时刻拆成字段。 |
| C75 | [停止运行中任务][taskviewer] | 已覆盖 | [详情][tasks]提供停止操作，确认后提交并刷新状态。 |
| C76 | [跟踪实时日志并在任务停止时更新尾部][taskviewer] | 部分覆盖 | [日志视图][tasks]轮询并可逐步增加行数，长日志先显示前 500 行，没有自动跟随末尾。 |
| C77 | [从任务历史或查看器下载完整日志][ntasks] | 未覆盖 | [任务详情][tasks]只有页面阅读和刷新，没有保存文件的操作。 |
| C78 | [查看集群日志的时间、节点和消息][clog] | 已覆盖 | [管理中的集群日志][cluster]请求最多 200 条并允许本地搜索。 |
| C79 | [查看集群日志的操作用户][clog] | 未覆盖 | [App 行模板][cluster]显示 `uid`。[Web 数据模型][logmodel]用它和节点拼接记录 ID，实际用户名来自 `user`。 |
| C80 | [查看服务、PID、严重性并突出严重错误][clog] | 未覆盖 | [集群日志行][cluster]未展示 `tag`、`pid`、`pri`，也未高亮严重条目。 |
| C81 | [激活集群日志标签后自动更新][clog] | 部分覆盖 | [列表组件][records]进入时加载并提供手动刷新，当前入口未设置轮询间隔。 |

## 控制台入口和协议

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| C82 | [从 VM 的 Console 页打开内嵌 noVNC][vm] | 已覆盖 | [实例][guest]可打开[内置图形控制台][console]，调用 `vncproxy` 并经原生 WebSocket 传输 RFB。 |
| C83 | [从 CT 的 Console 页打开 xterm.js][ct] | 已覆盖 | [控制台][console]对运行中的 LXC 调用 `termproxy`，使用 xterm.js 交互。 |
| C84 | [从节点 Shell 页打开 xterm.js][wnode] | 已覆盖 | [节点概况与更新页][node]都提供[节点终端][console]。 |
| C85 | [通过分裂按钮切换可用的控制台类型][split] | 未覆盖 | [App][console]固定 QEMU 使用 noVNC、LXC 和节点使用 xterm.js。 |
| C86 | [按数据中心默认值、实例 SPICE 和串口能力回退选择][viewer] | 未覆盖 | [数据中心][cluster]能修改服务器默认控制台值，[打开会话][console]时没有应用该值，也没有能力回退逻辑。 |
| C87 | [将 noVNC 或 xterm.js 弹出为独立窗口][viewer] | 未覆盖 | [控制台页][main]占用当前导航栈，不能在独立窗口保留会话并继续管理。 |
| C88 | [按 VM.Console 和 Sys.Console 权限隐藏或禁用入口][vm] | 部分覆盖 | [节点][node]和[实例][guest]会呈现后端拒绝结果。缺 Web 的权限预判，[节点前台][wnode]也做了权限判断。 |
| C89 | [有串口能力时打开 QEMU 的 xterm.js 串口终端][vm] | 未覆盖 | [QEMU 分支][console]只建立图形连接。Web 根据 `status/current.serial` 启用入口，[终端代码][xterm]走 QEMU 的 `termproxy`。 |
| C90 | [为支持 SPICE 的 QEMU 生成 virt-viewer 连接文件][viewer] | 未覆盖 | [App][console]未调用 VM 的 `spiceproxy` 或导出 `.vv`。Web 受[实例运行状态的 SPICE 标志][vm]限制。 |
| C91 | [为 LXC 生成 SPICE 连接文件][viewer] | 未覆盖 | [CT 分支][console]没有容器 `spiceproxy` 及文件交接。 |
| C92 | [为节点 Shell 生成 SPICE 连接文件][viewer] | 未覆盖 | [节点终端][console]没有 `spiceshell` 和外部客户端交接。 |
| C93 | [选择 noVNC 连接 LXC][vbase] | 未覆盖 | [容器][console]没有基于 LXC `vncproxy` 的备选连接。 |
| C94 | [选择 noVNC 打开节点 Shell][vbase] | 未覆盖 | [节点][console]未实现 `vncshell` 分支。 |
| C95 | [为特定应用容器显示控制台兼容性提醒][embedded] | 未覆盖 | Web 检查非默认 `entrypoint` 与 `cmode=console`，[App][console]未读取这两个条件。 |
| C96 | [从更新页启动系统升级控制台][wnode] | 部分覆盖 | [更新页][node]提供普通终端，缺 Web 受 `root@pam` 限制的升级命令入口。 |
| C97 | [在 Ceph 安装向导中运行带参数的安装终端][ceph] | 未覆盖 | [Ceph 面板][disks]有初始化等管理操作，[终端][console]没有 `ceph_install` 命令及参数传递。 |
| C98 | [进入 QEMU Monitor、执行命令与回看历史][monitor] | 未覆盖 | Web 在[有 Sys.Audit 且非模板时][vm]显示独立 Monitor。[实例][guest]没有对应面板。 |

## noVNC 的画面、输入与会话

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| C99 | [使用代理返回的密码并兼容旧票据][vpass] | 已覆盖 | [QEMU 控制台][console]优先用 `proxy.password`，缺省回退 `proxy.ticket`，WebSocket 参数另传票据。 |
| C100 | [在未运行实例的控制台内启动并重新加载][vstart] | 部分覆盖 | [实例页][guest]能先启动再手动进入。停机时按钮禁用，缺控制台内启动流程。 |
| C101 | [收起及移动 noVNC 控制条][deb] | 未覆盖 | [工具栏][console]固定在画面下方，不可移动或折叠。 |
| C102 | [用本地缩放适应窗口或恢复原尺寸][vbase] | 已覆盖 | [缩放按钮][console]切换适应屏幕和原始大小。 |
| C103 | [裁剪到窗口并单独控制拖动画面][deb] | 部分覆盖 | [原始大小模式][console]同时打开裁剪和拖动，不能在同一倍率下独立切换拖动。 |
| C104 | [请求远端桌面跟随窗口调整分辨率][settings] | 未覆盖 | [RFB 配置][console]固定 `resizeSession=false`。Web 的实际调整效果取决于远端支持。 |
| C105 | [按远端帧缓冲变化自动调整弹窗尺寸][vbase] | 未覆盖 | [App][console]没有独立弹窗和自动改变窗口尺寸的选项。Web 还受缩放、裁剪、全屏及浏览器权限约束。 |
| C106 | [全屏切换并调整缩放][fullscreen] | 未覆盖 | [页面布局][css]扩大控制台区域，未提供全屏开关。Web 在浏览器支持时显示，指定[已全屏参数][hidefull]时隐藏。 |
| C107 | [切换本地光标][cursor] | 未覆盖 | [App][console]没有 Proxmox 的 `localCursor` 设置。 |
| C108 | [只读查看并禁用输入][deb] | 未覆盖 | [图形控制台][console]未提供 `viewOnly` 切换。演示模式无法建立真实只读会话。 |
| C109 | [显示触摸键盘并向远端输入][deb] | 部分覆盖 | [发送按键][console]可调起软键盘，提交后逐字符发送，缺 Web 软键盘的即时输入流程。 |
| C110 | [发送 Tab、Esc 与 Ctrl+Alt+Del][deb] | 已覆盖 | [快捷键区][console]提供三种按键并附加方向键、退格与回车。 |
| C111 | [锁定 Ctrl、Alt、Windows 修饰键并组合后续输入][deb] | 未覆盖 | [按键映射][console]只有预设组合和普通字符，不能单独按下或释放修饰键。 |
| C112 | [向客户机发送剪贴板文本][clipboard] | 未覆盖 | [发送按键][console]采用键盘事件，未调用 RFB 剪贴板写入。Web 对 QEMU 仅在 `clipboard=vnc` 且非只读时开放。 |
| C113 | [在剪贴板面板接收远端文本][clipboard] | 未覆盖 | [App][console]未监听剪贴板事件，无法用面板取回远端文本。对 QEMU 同样受剪贴板配置限制。 |
| C114 | [在 PVE 命令面板启动、关机或强制停止 VM 和 CT][commands] | 部分覆盖 | [实例电源按钮][guest]可完成，需退出控制台。Web 的 [PVE 处理器][vbase]按对象类型绑定命令。 |
| C115 | [在会话内强制重置、暂停或恢复 QEMU][vbase] | 部分覆盖 | [实例电源菜单][guest]按运行状态提供这些操作，控制台内没有对应按钮。 |
| C116 | [手动重载 noVNC][commands] | 部分覆盖 | [控制台][console]出错后可重试，连接正常时只能返回再进入。 |
| C117 | [断线后检测迁移并重新定位节点][vbase] | 部分覆盖 | [实例页][guest]能提示位置已变，但[控制台重试][console]沿用原节点路径，不能自动跳到目标节点。 |

## xterm.js 终端交互

| 编号 | Web 操作 | 判定 | App 现状与缺口 |
| --- | --- | --- | --- |
| C118 | [终端认证、收发 UTF-8 字符并保持连接][xterm] | 已覆盖 | [终端][console]提交代理用户和票据，识别 OK 握手，按[字节长度][model]发送输入，每 30 秒发送保活。 |
| C119 | [尺寸变化后调整终端行列并通知远端][xterm] | 已覆盖 | [App][console]用 FitAddon 与 ResizeObserver 调整尺寸，通过 `1:` 帧发送列数和行数。 |
| C120 | [连接成功后自动聚焦终端][xterm] | 部分覆盖 | [终端][console]可点击输入，快捷键后会聚焦，握手完成时未主动聚焦。 |
| C121 | [终端中启动停机客户机并重新连接][xterm] | 部分覆盖 | [实例页][guest]可先启动容器，[终端页][console]无启动提示，且未提供 QEMU 串口入口。 |
| C122 | [识别迁移锁、迁移目标或容器重启后重连][xterm] | 未覆盖 | [终端][console]只提供手动重试。Web 针对客户机会话执行检测，短连接、Shell、升级命令或关闭码 1011 等另行处理。 |
| C123 | [区分连接失败、会话关闭与重连中，显示错误码][xterm] | 部分覆盖 | [App][console]报告握手失败、断开和部分 HTTP 状态。原生[关闭事件][sockets]没有传回实际 WebSocket 关闭码。 |
| C124 | [离开活动终端前请求确认][xterm] | 未覆盖 | [页面返回][main]直接卸载[终端组件][console]并关闭连接。Web 使用浏览器卸载提示，是否显示受浏览器控制。 |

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
[disks]: ../../src/Disks.tsx#L157
[build]: ../../app/build.gradle.kts
[session]: ../../app/src/main/java/com/zotincolin/pveremote/PveSession.kt
[vault]: ../../app/src/main/java/com/zotincolin/pveremote/Vault.kt
[bridge]: ../../app/src/main/java/com/zotincolin/pveremote/Bridge.kt
[activity]: ../../app/src/main/java/com/zotincolin/pveremote/MainActivity.kt
[sockets]: ../../app/src/main/java/com/zotincolin/pveremote/ConsoleSockets.kt
