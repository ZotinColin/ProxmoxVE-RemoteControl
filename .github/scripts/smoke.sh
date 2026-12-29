#!/usr/bin/env bash
# Run inside android-emulator-runner with the already signed release APK.
set -euo pipefail

apk=output/PVE-Remote.apk
package=com.zotincolin.pveremote
out=/tmp/pve-smoke
mkdir -p "$out"
test -s "$apk"
[[ "$(adb shell getprop ro.boot.qemu | tr -d '\r')" == 1 ||
   "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" == 1 ]] || {
  echo "Android smoke tests require an emulator." >&2
  exit 1
}

# Keep a filtered log on the runner even if the emulator drops off ADB.
adb logcat -T 1 AndroidRuntime:E chromium:E ActivityManager:W SurfaceFlinger:E \
  OpenGLRenderer:E HWUI:E libEGL:E Watchdog:E libc:F '*:S' > "$out/logcat.txt" &
log_pid=$!
finish_smoke() {
  local status=$?
  if (( status != 0 )); then
    timeout 3s adb devices -l || true
    timeout 8s adb exec-out screencap -p > "$out/failure.png" || true
    tail -60 "$out/logcat.txt"
  fi
  kill "$log_pid" 2>/dev/null || true
  timeout 5s adb shell am force-stop "$package" || true
  exit "$status"
}
trap finish_smoke EXIT

# Keep the demo button within reach on small default AVD profiles.
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard
adb shell cmd statusbar collapse
adb shell settings put system accelerometer_rotation 0
adb shell settings put system user_rotation 0
adb shell wm user-rotation lock 0
adb shell settings put system font_scale 1.0
adb shell wm size 864x2016
adb shell wm density 320
# Never uninstall or allow a downgrade. The first run uses a lower-code fixture.
adb install upgrade-test.apk
installed_code() {
  adb shell dumpsys package "$package" | sed -n 's/^ *versionCode=\([0-9]*\).*/\1/p' | head -1
}
old_code=$(installed_code)
[[ "$old_code" =~ ^[0-9]+$ && "$old_code" -lt "$CODE" ]]
adb install -r "$apk"
[[ "$(installed_code)" == "$CODE" ]]
echo "Upgrade OK · $old_code -> $CODE"
adb shell am start -W -n "$package/.MainActivity"

python3 - "$out" "$package" <<'PY'
import pathlib
import re
import struct
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from PIL import Image, ImageChops, ImageStat

out = pathlib.Path(sys.argv[1])
package = sys.argv[2]

def adb(*args, timeout=15):
    return subprocess.check_output(['adb', *args], timeout=timeout)

def label(node):
    return ''.join(node.get(key, '') for key in ('text', 'content-desc', 'hint'))

def rect(node):
    coords = list(map(int, re.findall(r'-?\d+', node.get('bounds', ''))))
    if len(coords) == 4:
        left, top, right, bottom = coords
        if right > left and bottom > top:
            return left, top, right, bottom
    return None

def bounds(node):
    box = rect(node)
    if box:
        left, top, right, bottom = box
        return (left + right) // 2, (top + bottom) // 2

def named_box(nodes, name):
    return next((rect(n) for n in nodes if label(n).strip() == name and rect(n)), None)

def scroll_area(nodes, target):
    # The main scrollport extends behind the glass. Its accessibility bounds
    # include rows that would tap a toolbar button instead of the wanted row.
    boxes = [rect(n) for n in nodes if n.get('scrollable') == 'true' and rect(n)
             and (target is None or (n is not target and target in n.iter('node')))]
    if not boxes:
        return None
    left, top, right, bottom = boxes[-1] if target is not None else max(boxes, key=lambda r: r[3] - r[1])
    nav = named_box(nodes, '主导航')
    if nav and top < nav[1] < bottom:
        bottom = nav[1] - (nav[3] - nav[1]) // 10
    toolbar = (named_box(nodes, '搜索') or named_box(nodes, '刷新')) if nav else named_box(nodes, '任务与日志')
    if toolbar and top <= toolbar[1] < toolbar[3] < bottom and toolbar[1] - top < toolbar[3] - toolbar[1]:
        top = toolbar[3] + (toolbar[3] - toolbar[1]) // 4
    return left, top, right, bottom

def tap(point):
    adb('shell', 'input', 'tap', *map(str, point))

def hierarchy():
    # A unique path avoids treating a stale dump as the next page after a failed command.
    path = f'/data/local/tmp/pve-{time.monotonic_ns()}.xml'
    raw = adb('shell', f'uiautomator dump {path} && cat {path} && rm {path}', timeout=20)
    xml = raw[raw.find(b'<hierarchy'):raw.rfind(b'</hierarchy>') + len(b'</hierarchy>')]
    (out / 'last.xml').write_bytes(xml)
    return ET.fromstring(xml)

def dismiss_system_dialog(nodes):
    # Android displays this tutorial on the first immersive session. Only click
    # its own OK control when the system's full-screen title is present.
    immersive = any(n.get('resource-id') == 'android:id/immersive_cling_title' for n in nodes)
    for n in nodes:
        if n.get('package') not in ('android', 'com.android.systemui', 'com.google.android.apps.nexuslauncher'):
            continue
        resource = n.get('resource-id', '')
        if (immersive and resource == 'android:id/ok') or resource.endswith(':id/aerr_wait') or (
            resource.endswith(':id/button1') and label(n).lower() in ('ok', 'got it', '确定', '知道了')
        ):
            if bounds(n):
                tap(bounds(n))
                return True
    return False

def verify(stage, expected, target=None):
    deadline = time.monotonic() + 60
    context = 'No accessibility tree'
    scrolled = False
    available = next(s for s in pathlib.Path('/proc/meminfo').read_text().splitlines() if s.startswith('MemAvailable:'))
    print(f'{stage} · runner {available}', flush=True)
    while time.monotonic() < deadline:
        time.sleep(1)
        try:
            tree = hierarchy()
        except (ET.ParseError, subprocess.SubprocessError) as exc:
            context = str(exc)
            continue
        nodes = list(tree.iter('node'))
        if dismiss_system_dialog(nodes):
            continue
        # Chromium can merge child text into a button name or split it across virtual views.
        if not any(n.get('package') == package for n in nodes):
            context = 'Foreground packages ' + str({n.get('package') for n in nodes})
            continue
        visible = [n for n in nodes if bounds(n) and n.get('visible-to-user') != 'false']
        text = re.sub(r'\s+', '', ' '.join(map(label, visible)))
        context = text[:450]
        if stage in ('09-home', '14-back-to-tabs') and any(label(n).strip() == '前进' for n in visible):
            raise RuntimeError('Unexpected forward action in the app bar')
        # The markers may leave the viewport after scrolling down to find the button.
        if not scrolled and not all(marker in text for marker in expected):
            continue
        point = None
        if target:
            matches = [n for n in visible if target in re.sub(r'\s+', '', label(n))]
            # Prefer the most specific virtual view to a container aggregating all text.
            match = min(matches, key=lambda n: len(label(n)), default=None)
            point = bounds(match) if match is not None else None
            area = scroll_area(visible, match)
            if not point or (area and not area[1] < point[1] < area[3]):
                if not scrolled:
                    if area:
                        left, top, right, bottom = area
                        x, step = (left + right) // 2, (bottom - top) // 4
                        start, end = bottom - step, top + step
                        if point and point[1] < top:
                            start, end = end, start
                        if stage == '15b-compact':
                            (out / '15b-header.png').write_bytes(adb('exec-out', 'screencap', '-p'))
                        print(f'{stage} scrolling in {area} for {target}', flush=True)
                        adb('shell', 'input', 'swipe', str(x), str(start), str(x), str(end), '550')
                    else:
                        adb('shell', 'input', 'swipe', '430', '1420', '430', '890', '450')
                    scrolled = True
                continue
        # The WebView accessibility tree can lead the emulator's software compositor.
        time.sleep(2)
        if target == '体验演示集群':
            # A late Pixel Launcher dialog can take focus after the tree was read.
            focus = adb('shell', 'dumpsys window | grep mCurrentFocus || true').decode()
            if focus and package not in focus:
                context = focus.strip()
                continue
        image = adb('exec-out', 'screencap', '-p')
        if not image.startswith(b'\x89PNG\r\n\x1a\n'):
            raise RuntimeError('Invalid screen capture')
        (out / f'{stage}.png').write_bytes(image)
        print(f'{stage} OK · {" / ".join(expected)}', flush=True)
        if point:
            tap(point)
        return
    raise RuntimeError(f'{stage} failed, expected {expected} and {target!r}. Last UI: {context}')

def preview(stage):
    verify(stage+'-menu', ['系统画中画'], '系统画中画')
    # Verify the system's pinned task, independently of the WebView labels.
    deadline = time.monotonic() + 12
    while time.monotonic() < deadline:
        time.sleep(1)
        tasks = adb('shell', 'dumpsys', 'activity', 'activities').decode(errors='replace')
        pinned = re.finditer(r'^.*mode=pinned', tasks, re.IGNORECASE | re.MULTILINE)
        if any(package in tasks[m.start():m.end()+1800] for m in pinned):
            break
    else:
        raise RuntimeError(f'{stage} did not pin the console task')
    # The task changes to pinned before the launcher's first frame is drawn.
    # Wait for the emulator's software compositor to finish that animation.
    time.sleep(5)
    if b'mode=pinned' not in adb('shell', 'dumpsys', 'activity', 'activities').lower():
        raise RuntimeError(f'{stage} closed before the Android transition finished')
    (out / (stage+'-pinned.png')).write_bytes(adb('exec-out', 'screencap', '-p'))
    print(f'{stage}-pinned OK · Android PiP', flush=True)
    adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.MAIN',
        '-c', 'android.intent.category.LAUNCHER', '-n', package+'/.MainActivity')

pip = b'feature:android.software.picture_in_picture' in adb('shell', 'pm', 'list', 'features')
verify('01-login', ['账号密码', 'API令牌'], '体验演示集群')
verify('02-overview', ['HomeLab', 'pve-01', 'CPU使用率'])

# Measure the interior of each bar in physical pixels. Anchor the upper sample
# to the gap before Search, clear of the server clock and button icons.
overview = list(ET.parse(out / 'last.xml').iter('node'))
left, top, right, bottom = scroll_area(overview, None)
centre = (left + right) // 2
sx, sy, ex, ey = named_box(overview, '搜索')
mid_y = (sy + ey) // 2
header_band = (sx - (ex - sx), sy + (ey - sy) // 4, sx, ey - (ey - sy) // 4)
nx, ny, nr, nb = named_box(overview, '主导航')
nav_band = (nx + (nr - nx) // 8, ny + (nb - ny) // 4, nr - (nr - nx) // 8, nb - (nb - ny) // 4)

# A faulty GPU tile can repeat the top of the card over the gauges even
# though both labels are still present in the accessibility tree.
missing_gauges = []
def check_gauges(stage):
    nodes = list(ET.parse(out / 'last.xml').iter('node'))
    with Image.open(out / (stage + '.png')) as image:
        # The copper cover must not reappear behind the chart. The gaps
        # between gauge labels and values should not contain another title.
        graph = next(rect(n) for n in nodes if '峰值' in label(n) and rect(n))
        plot = image.crop(graph).convert('RGB')
        copper = sum(count for count, (r, g, b) in plot.getcolors(plot.width*plot.height)
                     if r > 140 and g < 117 and b < 58)
        if copper > plot.width*plot.height*.035:
            raise RuntimeError(f'Repeated cover in the CPU graph on {stage}')
        for name in ['内存', '根分区']:
            position = next(rect(n) for n in nodes if label(n).strip() == name and rect(n))
            x, y = position[0], position[3]
            gauge = image.crop((x, y, x + 100, y + 28)).convert('RGB')
            fill = sum(count for count, (r, g, b) in gauge.getcolors(2800)
                       if r > 215 and 85 < g < 185 and b < 135)
            if fill < 100:
                missing_gauges.append((stage, name, position))
            gap = image.crop((x + 92, position[1], x + 180, y)).convert('RGB')
            if sum(count for count, rgb in gap.getcolors(gap.width*gap.height) if min(rgb) > 200) > 60:
                raise RuntimeError(f'Repeated title next to {name} on {stage}')

check_gauges('02-overview')

def colour_change(before, after, region):
    def band(stage):
        with Image.open(out / (stage + '.png')) as image:
            return image.crop(region).convert('RGB')
    return sum(ImageStat.Stat(ImageChops.difference(band(before), band(after))).mean) / 3

# Swipe in the whitespace between the Guests heading and its All resources
# button. Correct for dropped motion events or inertia using the measured
# movement of that heading. Any point from CPU to the gauges is a valid stop.
def heading_y(nodes):
    box = named_box(nodes, '实例')
    return (box[1] + box[3]) // 2 if box else 0

origin = heading_y(overview)
low = named_box(overview, 'CPU 使用率')[1] - mid_y
high = named_box(overview, '内存')[3] - mid_y
goal = origin - (low + high) // 2
start = origin
for attempt in range(3):
    if not top < start < bottom:
        tap(next(bounds(n) for n in overview if label(n).strip() == '概览' and bounds(n)))
        time.sleep(1)
        start = origin
    adb('shell', 'input', 'swipe', str(centre), str(start), str(centre), str(goal), str(1000 + attempt * 300))
    time.sleep(1)
    at_card = list(hierarchy().iter('node'))
    if named_box(at_card, '搜索') != (sx, sy, ex, ey):
        raise RuntimeError('The fixed toolbar accessibility coordinates moved during a swipe')
    start = heading_y(at_card)
    print(f'WebView card moved {origin - start}px, expected {low}..{high}', flush=True)
    if low <= origin - start <= high:
        break
else:
    raise RuntimeError('Could not position the load card behind the toolbar')
verify('02a-card', ['HomeLab', '实例', '全部资源'])

# The software renderer can drop motion events. Wait for the last task to
# reach the actual scrollport, not merely the WebView accessibility tree.
for _ in range(3):
    x = str(left + (right - left) * 3 // 5)
    adb('shell', 'input', 'swipe', x, str(bottom - 90), x, str(top + 90), '650')
    time.sleep(1)
    if any('VNC 控制台' in label(n) and rect(n) and top < rect(n)[1] < rect(n)[3] <= bottom
           for n in hierarchy().iter('node')):
        break
else:
    raise RuntimeError('The last demo task did not scroll into view')
verify('02a-scroll', ['HomeLab', '最近任务', 'VNC控制台'], '概览')
flow = colour_change('02-overview', '02a-card', header_band)
contrast = colour_change('02a-card', '02a-scroll', header_band)
navigation = colour_change('02-overview', '02a-scroll', nav_band)
print(f'WebView glass header {header_band}: flow {flow:.2f}, dark to light {contrast:.2f}', flush=True)
print(f'WebView glass navigation {nav_band}: top to bottom {navigation:.2f}', flush=True)
if contrast <= 8 or flow <= 1:
    raise RuntimeError('Android toolbar interior did not track the load card and list')
if navigation <= 0.5:
    raise RuntimeError('Android navigation interior did not change with scrolling')
# Reselecting the active tab returns the list to its top.
verify('02b-top', ['HomeLab', 'CPU使用率', '过去一小时'], 'HomeLab')
# WebView can report checkable=false even for a checked control. Verify
# the rendered preference and the return to the original appearance.
for mode in ['solid', 'glass']:
    verify('02c-' + mode, ['连接与外观', '降低透明度'], '降低透明度')
    verify('02d-' + mode, ['连接与外观', '降低透明度'], '关闭')
    verify('02e-' + mode, ['HomeLab', 'pve-01'], 'HomeLab' if mode == 'solid' else 'OpenWrt')
    check_gauges('02e-' + mode)
for surface, band, minimum in [('header', header_band, 5), ('navigation', nav_band, 0.5)]:
    solid = colour_change('02b-top', '02e-solid', band)
    restored = colour_change('02b-top', '02e-glass', band)
    print(f'WebView glass {surface} switch {solid:.2f}, restored {restored:.2f}', flush=True)
    if solid <= minimum or restored >= solid / 3:
        raise RuntimeError(f'Transparency setting did not change and restore the rendered {surface}')
if missing_gauges:
    raise RuntimeError(f'Missing capacity gauges: {missing_gauges}')
verify('03-openwrt', ['OpenWrt', 'QEMU100', '控制台', '快照'], '配置')
verify('04-hardware', ['计算与内存', '启动顺序', 'Cloud-Init'], '控制台')
verify('05-console', ['OpenWrt', '触控板', '离线练习', '组合键'])
# Send a tap through the actual phone touch surface. The local RFB peer must receive
# the button + framebuffer coordinates. Hold for a secondary click at the same pixel.
tap((432, 810))
verify('05b-pointer', ['左键·384,240'])
adb('shell', 'input', 'swipe', '432', '810', '432', '810', '620')
verify('05c-right', ['右键·384,240'], '组合键')
verify('05d-chords', ['Ctrl', 'Alt', 'Shift'], 'Ctrl+Shift+Esc')
if pip:
    verify('05da-preview', ['收到按键·Esc'], '连接方式')
    preview('05db-desktop')
verify('05e-key', ['收到按键·Esc'], '画面缩放')
verify('05f-zoom', ['768×480', '适应屏幕'], '原始尺寸')
verify('05g-pixels', ['画面缩放·100%'], '画面缩放')
verify('05ga-rotate', ['横屏显示'], '横屏显示')
verify('05gb-zoom', ['画面缩放'], '关闭')
verify('05gc-wide', ['画面缩放·100%', '触控板'], '全屏')
verify('05h-full', ['展开会话工具'], '展开会话工具')
with (out / '05h-full.png').open('rb') as capture:
    w, h = struct.unpack('>II', capture.read(24)[16:])
    if w <= h:
        raise RuntimeError('The remote desktop did not rotate into landscape')
verify('05i-tools', ['隐藏会话工具', '退出全屏', '触控板'], '退出全屏')
verify('05j-restored', ['悬浮窗口', '触控板'], '悬浮窗口')
verify('06-floating', ['OpenWrt', '返回全屏会话', '收起'], '收起')
with (out / '06-floating.png').open('rb') as capture:
    w, h = struct.unpack('>II', capture.read(24)[16:])
    if w >= h:
        print(adb('shell', 'wm', 'user-rotation').decode(), flush=True)
        display = adb('shell', 'dumpsys', 'window', 'displays').decode(errors='replace')
        for line in display.splitlines():
            if any(tag in line for tag in ('mLastOrientation', 'mUserRotation', 'mCurrentAppOrientation', 'mRotation=')):
                print(line.strip(), flush=True)
        raise RuntimeError('Floating mode did not restore the original orientation')
verify('07-minimized', ['展开', '计算与内存', '启动顺序'], '展开')
verify('07b-resume', ['触控板', '返回全屏会话'], '返回全屏会话')
verify('07c-modes', ['连接方式', 'noVNC'], '连接方式')
verify('07d-serial', ['串口终端', '图形控制台'], '串口终端')
verify('07e-shell', ['离线练习', '编辑命令', '回看输出'], '编辑命令')
verify('07f-compose', ['常用命令', '仅输入', '输入并回车'], 'pwd')
verify('07g-send', ['pwd', '输入并回车'], '输入并回车')
verify('07h-enter', ['收到回车', '终端设置'], 'CtrlC')
verify('07i-break', ['收到Ctrl+C'], '屏幕键盘')
# Exercise the keyboard proxy using Android key events, including deletion.
time.sleep(2)
adb('shell', 'input', 'text', 'uptimz')
adb('shell', 'input', 'keyevent', 'KEYCODE_DEL')
adb('shell', 'input', 'text', 'e')
adb('shell', 'input', 'keyevent', 'KEYCODE_ENTER')
verify('07j-keyboard', ['收到回车'], '回看输出')
verify('07k-replay', ['区分大小写', '/home/demo', 'loadaverage', '复制全文'])
# Empty search inputs have no text in WebView's accessibility dump. Exercise the
# search field directly and require a real match in the terminal snapshot.
search_fields = [bounds(n) for n in hierarchy().iter('node') if n.get('package') == package
                 and n.get('class') == 'android.widget.EditText' and bounds(n)]
if len(search_fields) != 1:
    raise RuntimeError('Expected one output search field')
tap(search_fields[0])
time.sleep(1)
adb('shell', 'input', 'text', 'uptime')
adb('shell', 'input', 'keyevent', 'KEYCODE_ENTER')
verify('07ka-match', ['1/1', '区分大小写', 'loadaverage'], '选择匹配行')
verify('07ka1-anchor', ['复制选区', '送到编辑器', '点末行可多选'], 'loadaverage')
verify('07ka2-range', ['再点可重选'], '复制选区')
verify('07ka3-copy', ['已复制选区'], '送到编辑器')
verify('07ka4-insert', ['发送文本', 'uptime', 'loadaverage'], '发送文本')
verify('07ka5-review', ['核对发送内容', '确认发送', '末尾不加回车'], '返回编辑')
verify('07ka6-cancel', ['输入并回车'], '关闭')
if pip:
    verify('07kb-preview', ['终端设置'], '连接方式')
    preview('07kc-terminal')
verify('07l-settings', ['终端设置', '编辑命令'], '终端设置')
verify('07m-layout', ['横屏显示', '80列', '配色'], '80列')
verify('07n-wide', ['80×'], '关闭')
verify('07o-ready', ['80×', '终端设置'], '编辑命令')
verify('07oa-draft', ['暂存', '方向左', '方向右'], 'df-h')
verify('07ob-stage', ['df-h', '仅输入'], '暂存')
verify('07oc-unsent', ['有草稿', '收到回车'], '连接方式')
verify('07p-open', ['另开节点终端', '保留当前会话'], '另开节点终端')
verify('07q-node', ['pve-01', '切换到OpenWrt', '编辑命令'], '切换到OpenWrt')
verify('07r-swap', ['切换到pve-01', '收到回车', '有草稿'], '回看输出')
verify('07s-kept', ['/home/demo', 'loadaverage'], '关闭')
verify('07s1-resume', ['有草稿'], '有草稿')
verify('07s2-erase', ['df-h', '清除草稿'], '清除草稿')
verify('07sa-config', ['终端设置'], '终端设置')
verify('07sb-awake', ['前台会话保持亮屏'], '前台会话保持亮屏')
verify('07sc-custom', ['终端设置'], '自定快捷键栏')
verify('07sd-preset', ['编辑布局', '位置1·Esc'], '编辑布局')
verify('07se-key', ['位置1·Esc', '位置6·CtrlR'], '选用退格')
verify('07sf-save', ['位置1·退格', '位置6·CtrlR'], '保存布局')
verify('07sg-chord', ['CtrlR', 'CtrlW'], 'CtrlC')
verify('07sh-result', ['收到Ctrl+C', 'CtrlW'])
verify('07t-close', ['切换到pve-01', '终端设置'], '断开并返回')
verify('07u-last', ['pve-01', '编辑命令', '终端设置'], '断开并返回')
verify('08-restored', ['计算与内存', '启动顺序'], '返回')
verify('09-home', ['HomeLab', 'pve-01'], '管理')
verify('10-management', ['数据中心', '存储配置'], '存储配置')
verify('11-storage', ['SAN与共享LVM', '集群存储'], 'SAN与共享LVM')
verify('12-san', ['存储区域网络', 'home-shared', '创建共享LVM'], '关闭')
verify('13-close-san', ['SAN与共享LVM', '集群存储'], '返回')
verify('14-back-to-tabs', ['数据中心', '存储配置', '概览'])
# Drag the selected segment from Manage to Tasks. A single tap would miss the gesture path.
visible = [n for n in hierarchy().iter('node') if n.get('package') == package and bounds(n)]
def nav_point(name):
    matches = [bounds(n) for n in visible if n.get('class') == 'android.widget.Button'
               and label(n).strip() == name and n.get('clickable') == 'true']
    if not matches:
        raise RuntimeError(f'Missing navigation button {name!r}')
    return max(matches, key=lambda p: p[1])
start, end = nav_point('管理'), nav_point('任务')
print(f'Navigation drag {start} to {end}', flush=True)
adb('shell', 'input', 'swipe', *map(str, (*start, *end)), '500')
# WebView exposes the collapsed node selector by its accessible name.
verify('15-drag', ['任务记录', '集群日志', '任务节点', '刷新任务'])

# Exercise actual Android font scaling and a narrow WebView, then restore the
# dimensions used for the coordinate-based HTTPS fixture.
adb('shell', 'am', 'force-stop', package)
try:
    adb('shell', 'wm', 'size', '640x1560')
    adb('shell', 'settings', 'put', 'system', 'font_scale', '1.25')
    adb('shell', 'am', 'start', '-W', '-n', package+'/.MainActivity')
    verify('15a-login', ['账号密码', 'API令牌'], '体验演示集群')
    verify('15b-compact', ['HomeLab', 'pve-01'], 'OpenWrt')
    verify('15c-actions', ['OpenWrt', '控制台', '更多电源选项'], '控制台')
    verify('15d-vnc', ['触控板', '组合键'], '悬浮窗口')
    verify('15e-floating', ['收起', '返回全屏会话', '触控板'], '收起')
    verify('15f-mini', ['展开', '返回全屏会话', 'OpenWrt'])
finally:
    adb('shell', 'am', 'force-stop', package)
    adb('shell', 'settings', 'put', 'system', 'font_scale', '1.0')
    adb('shell', 'wm', 'size', '864x2016')

sys.path.insert(0, '.github/scripts')
from console_network import run
run(package, adb, hierarchy, tap, bounds, verify, out)
PY
