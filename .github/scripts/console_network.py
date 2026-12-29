"""UI path against an isolated HTTPS fixture. Nothing contacts a real PVE node."""
from pathlib import Path
import subprocess
import sys
import tempfile
import time

from PIL import Image


def check_desktop(path):
    # Check the actual raw rectangle, not the toolbar rendered at handshake.
    # Average the middle half of each strip so the cursor and screen size don't matter.
    with Image.open(path) as shot:
        middle = shot.crop((shot.width // 4, 0, 3 * shot.width // 4, shot.height))
        strip = middle.convert('RGB').resize((1, 200), Image.Resampling.BOX)
    last = -1
    for colour in [(33, 52, 70), (50, 83, 120), (192, 93, 37), (74, 134, 115)]:
        rows = [y for y in range(last + 1, strip.height)
                if all(abs(a-b) <= 8 for a, b in zip(strip.getpixel((0, y)), colour))]
        if len(rows) < 3:
            raise RuntimeError(f'{path.name} missing RFB band {colour} after row {last}')
        last = rows[2]
    print(f'{path.name} shows all four RFB bands in order', flush=True)


def run(package, adb, hierarchy, tap, bounds, verify, out):
    def type_in_field(value, password=False):
        fields = [n for n in hierarchy().iter('node') if n.get('package') == package
                  and n.get('class') == 'android.widget.EditText' and bounds(n)
                  and (n.get('password') == 'true') == password]
        if not fields:
            raise RuntimeError('No matching sign-in field')
        tap(bounds(fields[-1]))
        time.sleep(1)
        adb('shell', 'input', 'text', value)
        adb('shell', 'input', 'keyevent', 'KEYCODE_ENTER')

    with tempfile.TemporaryDirectory(prefix='pve-wire-') as path:
        work = Path(path)
        subprocess.run(['openssl', 'req', '-x509', '-nodes', '-newkey', 'rsa:2048', '-days', '1',
                        '-subj', '/CN=WireTest', '-keyout', work/'key.pem', '-out', work/'cert.pem'],
                       check=True, stderr=subprocess.DEVNULL)
        fingerprint = subprocess.check_output(
            ['openssl', 'x509', '-in', work/'cert.pem', '-noout', '-sha256', '-fingerprint'],
            text=True).strip().split('=')[-1]
        server = subprocess.Popen([sys.executable, '-u', '.github/scripts/console_fixture.py', path])
        try:
            adb('reverse', 'tcp:8006', 'tcp:18006')
            adb('shell', 'am', 'force-stop', package)
            adb('shell', 'am', 'start', '-W', '-n', package+'/.MainActivity')
            verify('16-login', ['账号密码', '下一步'])
            if server.poll() is not None:
                raise RuntimeError('Console fixture failed to start')
            type_in_field('127.0.0.1')
            verify('17-pin', ['核对服务器证书', fingerprint], '指纹一致，信任')
            verify('18-user', ['用户名', '认证域', '显示密码'])
            type_in_field('Fixture123', password=True)
            verify('19-wire', ['127.0.0.1', 'WireTest', '峰值37.5%，最近10%'], 'WireTest')
            if not (work/'rrd-503').exists() or not (work/'rrd-retried').exists():
                raise RuntimeError('The overview did not automatically recover from HTTP 503')
            verify('20-resource', ['WireTest', '控制台'], '控制台')
            verify('21-rfb', ['WireTest', '触控板', '文本与剪贴板'])
            check_desktop(out/'21-rfb.png')
            tap((432, 810))
            verify('22-tap', ['触控板'], '组合键')
            verify('23-key', ['Ctrl', 'Alt', 'Shift'], 'Ctrl+Shift+Esc')
            verify('24-clipboard', ['文本与剪贴板'], '文本与剪贴板')
            verify('25-text', ['远端剪贴板', 'wire-clipboard'], '复制到手机')
            verify('25a-local', ['已复制到手机'], '从手机粘贴')
            verify('25b-send', ['wire-clipboard'], '写入远端剪贴板')
            verify('25c-sent', ['已发送至远端剪贴板'], '关闭')
            # No tap on the display or IME. Focus should return after a sheet is dismissed.
            time.sleep(1)
            adb('shell', 'input', 'keyevent', 'KEYCODE_X')
            verify('26-switch', ['连接方式', 'noVNC'], '连接方式')
            verify('27-serial', ['串口终端', '图形控制台', 'serial1', 'serial2'], 'serial1')
            verify('28-confirm', ['断开并切换'], '断开并切换')
            verify('29-term', ['编辑命令', '回看输出'], '编辑命令')
            verify('30-type', ['仅输入', '常用命令'], 'pwd')
            verify('31-enter', ['pwd'], '输入并回车')
            verify('32-read', ['回看输出'], '回看输出')
            verify('33-echo', ['终端连接正常', '/home/wire'], '关闭')
            time.sleep(1)
            adb('shell', 'input', 'keyevent', 'KEYCODE_Y')
            # The same shell must continue receiving traffic while the new VNC
            # connection is in front. Its peer enables VT200 mouse reporting.
            verify('34-menu', ['连接方式', '回看输出'], '连接方式')
            verify('35-retain', ['保留当前会话', '图形控制台'], '保留当前会话')
            verify('36-open', ['另开', '图形控制台'], '图形控制台')
            verify('37-dual', ['切换到WireTest', '触控板'])
            tap((432, 810))
            verify('38-back', ['触控板', '切换到WireTest'], '切换到WireTest')
            verify('39-live', ['编辑命令', '切换到WireTest'])
            tap((352, 470))
            verify('40-output', ['回看输出'], '回看输出')
            verify('41-mouse', ['/home/wire', '收到后台输出', '已收到终端点击'], '关闭')
            verify('42-interrupt', ['回看输出', '编辑命令'], 'CtrlC')
            time.sleep(4)
            verify('43-resume', ['回看输出', '终端设置'], '回看输出')
            verify('44-rejoined', ['终端已重新连接', '断线前输出'], '断线前输出')
            verify('45-snapshot', ['/home/wire', '收到后台输出', '已收到终端点击'], '关闭')
            verify('46-leave', ['断开并返回'], '断开并返回')
            verify('47-close', ['另一个会话会保留', '串口1'], '断开连接')
            verify('48-preserved', ['WireTest', '触控板', '组合键'], '连接方式')
            verify('49-monitor', ['Monitor', 'QEMU命令行'], 'QEMU命令行')
            verify('50-switch', ['断开并切换'], '断开并切换')
            verify('51-query', ['常用查询', '执行命令'], '常用查询')
            verify('52-select', ['运行状态', 'infostatus'], '运行状态')
            verify('53-run', ['infostatus', '执行命令'], '执行命令')
            verify('54-result', ['VMstatus:running', '历史'], '历史')
            verify('55-history', ['本次会话', 'infostatus'])
            for name in ('rfb-password', 'rfb-ticket', 'rfb-click', 'rfb-esc', 'rfb-clipboard',
                         'rfb-external-key', 'term-external-key', 'term-resize', 'term-paste', 'term-enter',
                         'term-serial1', 'concurrent', 'term-mouse', 'term-reconnect', 'monitor-status'):
                if not (work/name).exists():
                    raise RuntimeError(f'Fixture never received {name}')
            # Disconnect the emulator's live sockets before draining the fixture.
            # On test failure, leave the activity visible for failure.png.
            adb('shell', 'am', 'force-stop', package)
        finally:
            server.terminate()
            try:
                server.wait(timeout=10)
            finally:
                adb('reverse', '--remove', 'tcp:8006')
