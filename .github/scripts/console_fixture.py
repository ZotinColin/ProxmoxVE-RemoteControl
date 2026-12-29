"""Loopback-only console transport fixture for the disposable Actions emulator."""
import argparse
from pathlib import Path
import ssl
import struct

from aiohttp import web, WSMsgType

NODE = dict(type="node", id="node/lab", node="lab", status="online", maxcpu=4,
            maxmem=8*1024**3, mem=1024**3, maxdisk=128*1024**3, disk=4*1024**3, cpu=.1)
GUEST = dict(type="qemu", id="qemu/201", vmid=201, name="WireTest", node="lab", status="running",
             serial=1, clipboard="vnc", mem=1024**3, maxmem=4*1024**3, maxcpu=2, cpu=.02)
BASE = "/nodes/lab/qemu/201"
TICKET = "mock:+/="


async def desktop(ws, mark):
    # RFB 3.8, None inside the test TLS channel. Raw pixels cross the native bridge.
    await ws.send_bytes(b'RFB 003.008\n')
    assert await ws.receive_bytes() == b'RFB 003.008\n'
    await ws.send_bytes(b'\1\1')
    assert await ws.receive_bytes() == b'\1'
    await ws.send_bytes(b'\0\0\0\0')
    assert len(await ws.receive_bytes()) == 1
    w, h = 640, 400
    fmt = struct.pack('>HHBBBBHHHBBB3xI', w, h, 32, 24, 0, 1, 255, 255, 255, 0, 8, 16, 3)
    await ws.send_bytes(fmt + b'lab')
    painted = False
    async for packet in ws:
        assert packet.type == WSMsgType.BINARY
        data = packet.data
        if data[0] == 3 and not painted:
            header = struct.pack('>BBHHHHHI', 0, 0, 1, 0, 0, w, h, 0)
            pixels = b''.join(color * (w*h//4) for color in
                              (b'\x21\x34\x46\xff', b'\x32\x53\x78\xff',
                               b'\xc0\x5d\x25\xff', b'\x4a\x86\x73\xff'))
            payload = header + pixels
            # Split a rectangle across WS messages, including a non-aligned byte.
            for i in range(0, len(payload), 65519):
                await ws.send_bytes(payload[i:i+65519])
            text = b'wire-clipboard'
            await ws.send_bytes(struct.pack('>B3xI', 3, len(text))+text)
            painted = True
        elif data[0] == 5:
            _, mask, x, y = struct.unpack('>BBHH', data)
            if (mask, x, y) == (1, 320, 200):
                mark("rfb-click")
        elif data[0] == 4 and data[1] == 1 and data[4:] == b'\x00\x00\xff\x1b':
            mark("rfb-esc")


async def terminal(ws, mark):
    assert await ws.receive_bytes() == f'root@pam:{TICKET}\n'.encode()
    await ws.send_bytes(b'O')
    await ws.send_bytes(b'K\x1b[?2004h' + '终端连接正常\r\nlab$ '.encode())
    async for packet in ws:
        assert packet.type == WSMsgType.BINARY
        frame = packet.data
        if frame.startswith(b'1:'):
            _, cols, rows, _ = frame.split(b':')
            if int(cols) > 0 and int(rows) > 0:
                mark("term-resize")
        elif frame.startswith(b'0:'):
            _, length, value = frame.split(b':', 2)
            assert len(value) == int(length)
            if value == b'\x1b[200~pwd\x1b[201~':
                mark("term-paste")
                await ws.send_bytes(b'pwd')
            if value == b'\r':
                mark("term-enter")
                await ws.send_bytes(b'\r\n/home/wire\r\nlab$ ')


async def api(request):
    path = request.path.removeprefix('/api2/json')
    def mark(name):
        (request.app[results] / name).touch()
        print(f'wire OK: {name}', flush=True)
    def reply(obj):
        return web.json_response({'data': obj})
    if path == '/':
        return web.Response(text='<html></html>', content_type='text/html')
    if path == '/access/domains':
        return reply([dict(realm='pam', type='pam', default=1)])
    if path == '/access/ticket':
        assert request.method == 'POST'
        assert (await request.post()).get('username') == 'root@pam'
        return reply(dict(ticket='fixture-cookie', CSRFPreventionToken='fixture-csrf', username='root@pam'))
    if request.cookies.get('PVEAuthCookie') != 'fixture-cookie':
        raise web.HTTPUnauthorized()
    if request.method == 'POST':
        assert request.headers.get('CSRFPreventionToken') == 'fixture-csrf'
        if path in (BASE+'/vncproxy', BASE+'/termproxy'):
            vnc = path.endswith('/vncproxy')
            if vnc:
                assert (await request.post()).get('websocket') == '1'
            return reply(dict(port=5900 if vnc else 5901, ticket=TICKET, user='root@pam'))
        raise web.HTTPMethodNotAllowed('POST', ['GET'])
    if path == BASE+'/vncwebsocket':
        assert request.query['vncticket'] == TICKET
        ws = web.WebSocketResponse(protocols=('binary',), compress=False)
        await ws.prepare(request)
        assert ws.ws_protocol == 'binary'
        await (desktop if request.query['port'] == '5900' else terminal)(ws, mark)
        return ws
    payloads = {
        '/nodes/localhost/subscription': {'status': 'active'},
        '/cluster/resources': [NODE, GUEST],
        '/access/permissions': {'/': {'VM.Console': 1, 'VM.Audit': 1, 'Sys.Audit': 1}},
        '/cluster/options': {'console': 'html5'},
        '/nodes/lab/version': {'version': '9.1'},
        BASE+'/status/current': GUEST,
        BASE+'/config': {'name': 'WireTest', 'cores': 2, 'memory': 4096, 'serial0': 'socket'},
    }
    return reply(payloads.get(path, []))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    work = parser.parse_args().directory
    tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    tls.load_cert_chain(work/'cert.pem', work/'key.pem')
    results = web.AppKey("results", Path)
    app = web.Application()
    app[results] = work
    app.router.add_route('*', '/{any:.*}', api)
    web.run_app(app, host='127.0.0.1', port=18006, ssl_context=tls, access_log=None, shutdown_timeout=2)
