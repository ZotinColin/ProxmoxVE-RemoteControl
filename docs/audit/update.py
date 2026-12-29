"""Refresh the index and module counts for a release after editing individual rows."""
from collections import Counter
from pathlib import Path
import re
import sys

HERE = Path(__file__).resolve().parent
MODULES = [
    ('console', '控制台、登录、任务与全局交互'),
    ('guests', '虚拟机与容器'),
    ('node', '节点与本地磁盘'),
    ('datacenter', '数据中心、权限、HA、SDN 与通知'),
    ('storage', '存储、导入与 SAN'),
    ('ceph', 'Ceph'),
]
STATES = ('已覆盖', '部分覆盖', '未覆盖')


def update(version):
    if not re.fullmatch(r'\d+\.\d+\.\d+', version):
        raise ValueError('Expected X.Y.Z')
    rows, totals = [], Counter()
    for name, title in MODULES:
        path = HERE / (name + '.md')
        text = path.read_text()
        checks = re.findall(r'^\| ([A-Z])(\d+) \| .*? \| (\S+) \| ', text, re.M)
        count = Counter(status for _, _, status in checks)
        prefix = checks[0][0]
        assert all(p == prefix and int(n) == i and s in STATES
                   for i, (p, n, s) in enumerate(checks, 1)), path
        totals.update(count)
        stats = f'共核对 **{len(checks)} 项**，' + '、'.join(f'{s} {count[s]} 项' for s in STATES)
        text = re.sub(r'共核对 \*\*\d+ 项\*\*，已覆盖 \d+ 项、部分覆盖 \d+ 项、未覆盖 \d+ 项', stats, text)
        text = re.sub(r'PVE Remote \d+\.\d+\.\d+', 'PVE Remote ' + version, text)
        path.write_text(text)
        rows.append(f'| [{title}]({path.name}) | {prefix}01–{prefix}{len(checks)} | '
                    + ' | '.join(str(count[s]) for s in STATES) + f' | {len(checks)} |')
    total = sum(totals.values())
    rows.append('| **合计** | | ' + ' | '.join(f'**{totals[s]}**' for s in STATES) + f' | **{total:,}** |')
    index = HERE / 'README.md'
    text = index.read_text()
    text = re.sub(r'PVE Remote v[\d.]+\]\([^)]+\)', f'PVE Remote v{version}](https://github.com/ZotinColin/ProxmoxVE-RemoteControl/tree/v{version})', text)
    text = re.sub(r'共核对 .*?。', f"共核对 **{total:,} 项**，其中 **{totals['未覆盖']} 项未覆盖，{totals['部分覆盖']} 项部分覆盖**。", text, count=1)
    text = re.sub(r'\| \[控制台.*?\| \*\*合计\*\*[^\n]+', '\n'.join(rows), text, flags=re.S)
    text = re.sub(r'\*\*\d+ 项缺口\*\*', f"**{total - totals['已覆盖']} 项缺口**", text)
    index.write_text(text)
    print(version, totals)


if __name__ == '__main__':
    update(sys.argv[1])
