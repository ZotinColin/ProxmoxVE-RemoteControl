"""UI path against an isolated HTTPS fixture. Nothing contacts a real PVE node."""
from pathlib import Path
import subprocess
import sys
import tempfile
import time


def run(package, adb, hierarchy, tap, bounds, verify):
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
            verify('19-wire', ['127.0.0.1', 'WireTest'], 'WireTest')
            verify('20-resource', ['WireTest', '控制台'], '控制台')
            verify('21-rfb', ['WireTest', '触控板', '文本与剪贴板'])
            tap((432, 810))
            verify('22-tap', ['触控板'], '组合键')
            verify('23-key', ['Ctrl', 'Alt', 'Shift'], 'Ctrl+Shift+Esc')
            verify('24-clipboard', ['文本与剪贴板'], '文本与剪贴板')
            verify('25-text', ['远端剪贴板', 'wire-clipboard'], '关闭')
            verify('26-switch', ['连接方式', 'noVNC'], '连接方式')
            verify('27-serial', ['串口终端', '图形控制台'], '串口终端')
            verify('28-confirm', ['断开并切换'], '断开并切换')
            verify('29-term', ['编辑命令', '回看输出'], '编辑命令')
            verify('30-type', ['仅输入', '常用命令'], 'pwd')
            verify('31-enter', ['pwd'], '输入并回车')
            verify('32-read', ['回看输出'], '回看输出')
            verify('33-echo', ['终端连接正常', '/home/wire'], '关闭')
            for name in ('rfb-click', 'rfb-esc', 'term-resize', 'term-paste', 'term-enter'):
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
