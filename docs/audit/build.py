"""Run python3 docs/audit/build.py to generate a self-contained comparison page."""

import os
import re
from html import escape
from pathlib import Path
from string import Template
from urllib.parse import urljoin


HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parents[1] / "dist" / "web-comparison.html"
VERSION = re.search(r'PVE Remote v([\d.]+)', (HERE / 'README.md').read_text())[1]
REF = os.environ.get("GITHUB_SHA", "v" + VERSION)
BASE = "https://github.com/ZotinColin/ProxmoxVE-RemoteControl/blob/" + REF + "/"
AREAS = {
    "C": ("console.md", "控制台与全局交互"),
    "D": ("datacenter.md", "数据中心"),
    "G": ("guests.md", "虚拟机与容器"),
    "N": ("node.md", "节点管理"),
    "S": ("storage.md", "存储与 SAN"),
    "H": ("ceph.md", "Ceph"),
}
STATES = {"未覆盖": "missing", "部分覆盖": "partial", "已覆盖": "covered"}

# The audit tables use inline code, reference links and ordinary Markdown links.
INLINE = re.compile(r"`([^`]+)`|\[([^\]]+)\](?:\[([^\]]+)\]|\(([^)]+)\))")


def render(text, refs):
    out = []
    start = 0
    for match in INLINE.finditer(text):
        out.append(escape(text[start:match.start()]))
        code, label, ref, target = match.groups()
        if code:
            out.append(f"<code>{escape(code)}</code>")
        else:
            url = urljoin(BASE + "docs/audit/", refs[ref] if ref else target)
            if not url.startswith("https://"):
                raise ValueError(f"Unexpected link {url}")
            label = re.sub(r"`([^`]+)`", r"<code>\1</code>", escape(label))
            out.append(f'<a href="{escape(url)}" target="_blank" rel="noopener noreferrer">{label}</a>')
        start = match.end()
    out.append(escape(text[start:]))
    return "".join(out)


def read_table(prefix, area, path):
    text = path.read_text(encoding="utf-8")
    refs = dict(re.findall(r"^\[([^\]]+)\]:\s*(\S+)", text, re.M))
    section = ""
    seen = set()
    for num, line in enumerate(text.splitlines(), 1):
        if line.startswith("## "):
            section = line[3:].strip()
        if not re.match(r"^\|\s*[A-Z]\d", line):
            continue
        cells = [c.strip().replace(r"\|", "|")
                 for c in re.split(r"(?<!\\)\|", line.strip().strip("|"))]
        if len(cells) != 4 or not re.fullmatch(prefix + r"\d+", cells[0]) or cells[0] in seen:
            raise ValueError(f"{path.name}:{num} invalid row: {line}")
        ident, action, state, note = cells
        seen.add(ident)
        yield section, (
            f'<tr data-state="{STATES[state]}"><td class="id">{ident}</td>'
            f'<td class="action">{render(action, refs)}</td>'
            f'<td class="status"><span>{state}</span></td>'
            f'<td class="note">{render(note, refs)}</td></tr>'
        )
    if not seen:
        raise ValueError(f"No comparison rows in {path.name} ({area})")


def build():
    options, table = [], []
    total = 0
    for prefix, (filename, area) in AREAS.items():
        path = HERE / filename
        previous = None
        count = 0
        for section, row in read_table(prefix, area, path):
            if section != previous:
                if previous is not None:
                    table.append("</tbody>")
                table.append(f'<tbody data-area="{prefix}"><tr><th colspan="4" scope="rowgroup">'
                             f'<span>{area}</span> {escape(section)} <small></small></th></tr>')
                previous = section
            table.append(row)
            count += 1
        table.append("</tbody>")
        options.append(f'<option value="{prefix}">{area} · {count}</option>')
        total += count
    page = PAGE.substitute(options="".join(options), rows="\n".join(table), total=total, base=BASE, version=VERSION)
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(page, encoding="utf-8")
    print(f"{total} entries → {OUTPUT}")


PAGE = Template(r"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Web 功能对照 · PVE Remote</title>
<style>
:root {
  color-scheme:light dark;
  --bg:#f5f6f7; --sheet:#fff; --ink:#1d2228; --sub:#59636f; --line:#dfe3e7; --shade:#f0f2f4;
  --accent:#b5410a; --tint:#fff1e7; --link:#225990; --missing:#af3038; --partial:#925600; --covered:#087456;
  font:16px/1.6 system-ui,"PingFang SC","Noto Sans CJK SC","Microsoft Yahei",sans-serif;
  font-variant-numeric:tabular-nums;
}
@media(prefers-color-scheme:dark) {
  :root {
    --bg:#121417; --sheet:#1c1f24; --ink:#f1f2f3; --sub:#b5bec9; --line:#363e48; --shade:#262c33;
    --accent:#ffac78; --tint:#47281b; --link:#92c2fa; --missing:#ff9095; --partial:#edb759; --covered:#6ddab3;
  }
}
* {box-sizing:border-box}
body {max-width:1192px;margin:0 auto;padding:0 26px 76px;background:var(--bg);color:var(--ink);overflow-wrap:anywhere}
a {color:var(--link);text-underline-offset:.2em;text-decoration-thickness:1px}
a:hover {color:var(--accent)}
header {padding:32px 0 12px}
header p {margin:5px 0;color:var(--sub);font-size:.9rem}
header p:first-child {display:flex;align-items:center;gap:7px;font-weight:700;color:var(--accent);letter-spacing:.04em}
h1 {font-size:clamp(1.65rem,4vw,2.1rem);margin:0;line-height:1.4}
input,select,button {font:inherit;color:inherit;border:1px solid var(--line);background:var(--sheet);border-radius:10px;min-width:0}
input,select {padding:9px 12px;width:100%}
button,select {cursor:pointer}
button:hover,select:hover {border-color:var(--sub)}
:focus-visible {outline:3px solid var(--link);outline-offset:2px}
#filters {position:sticky;top:0;z-index:1;background:var(--bg);padding:12px 0}
.bar {display:grid;gap:10px;grid-template-columns:16rem auto max-content}
#reset {padding:0 16px;font-size:.92rem}
#states {display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-top:10px}
#states button {display:flex;align-items:center;justify-content:center;gap:10px;padding:8px;font-size:.9rem}
#states b {font-size:1.15rem}
[aria-pressed=true] {color:var(--accent);background:var(--tint);border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent);font-weight:650}
#summary {display:flex;justify-content:space-between;align-items:center;color:var(--sub);font-size:.88rem;margin:4px 0 10px}
#summary b {color:var(--ink)}
[hidden] {display:none!important}
table {border-spacing:0;width:100%;table-layout:fixed;font-size:.925rem;border:1px solid var(--line);border-radius:12px;background:var(--sheet);overflow:hidden}
td,th {padding:13px 16px;text-align:left;vertical-align:top}
thead th {font-size:.83rem;color:var(--sub)}
tbody th {background:var(--shade);font-size:.95rem}
tbody th span {margin-right:10px;font-weight:500;color:var(--sub)}
small {font-weight:500;color:var(--sub);margin-left:6px}
tbody tr+tr td {border-top:1px solid var(--line)}
tbody tr:hover td {background:var(--bg)}
.id {color:var(--sub);font:.88rem/1.75 ui-monospace,monospace}
.action a {text-decoration:underline dotted var(--line);color:var(--ink);font-weight:600}
.action a:hover {text-decoration:underline;color:var(--accent)}
.action a+a {font-size:.85rem;font-weight:400;color:var(--sub)}
code {background:var(--shade);border-radius:4px;padding:1px 4px;font-size:.88em}
.status {font-size:.86rem;font-weight:650}
.status span:before {content:"";display:inline-block;border-radius:50%;width:.55em;height:.55em;background:currentColor;margin-right:6px;vertical-align:.1em}
[data-state=missing] .status {color:var(--missing)}
[data-state=partial] .status {color:var(--partial)}
[data-state=covered] .status {color:var(--covered)}
#empty {text-align:center;margin-top:64px;color:var(--sub)}
#up {position:fixed;right:16px;bottom:18px;width:44px;height:44px;border-radius:50%;font-size:1.35rem;box-shadow:0 2px 12px #0002}
@media(min-width:841px) {td a {scroll-margin-top:150px}}
@media(max-width:840px) {
  body {padding:0 14px 72px}
  header {padding:18px 0 4px}
  .bar {grid-template-columns:1fr max-content;gap:8px}
  input {grid-column:1/-1;grid-row:1}
  #states {gap:5px;margin-top:8px}
  #states button {flex-direction:column-reverse;gap:0;font-size:.78rem;padding:5px 0}
  #states b {line-height:1.4;font-size:1.05rem}
  #filters {position:static}
  table,tbody {display:block}
  table {border:0;background:none}
  colgroup,thead {display:none}
  tbody>tr:first-child {display:block;margin:14px 0 8px}
  tbody th {display:block;padding:0;background:none}
  tbody tr+tr {display:grid;grid-template-columns:1fr auto;gap:5px 8px;background:var(--sheet);border:1px solid var(--line);border-radius:12px;padding:13px 15px;margin:8px 0}
  tbody tr+tr td {padding:0;border:none;min-width:0}
  tbody tr:hover td {background:none}
  .status {grid-column:2;grid-row:1}
  .action,.note {grid-column:1/-1}
  .action {font-size:1.03rem}
  .note {color:var(--sub)}
  #summary {font-size:.8rem}
}
</style>
</head>
<body>
<header>
  <p><svg viewBox="22 22 64 64" width="24" height="24" fill="#ea5c1d" aria-hidden="true">
    <path d="M26 43 51 30Q54 28.4 57 30L82 43Q85.5 45 82 47L57 60Q54 61.6 51 60L26 47Q22.5 45 26 43Z"/>
    <path d="M26 61 35 56.3 51 64.6Q54 66.2 57 64.6L73 56.3 82 61Q85.5 63 82 65L57 78Q54 79.6 51 78L26 65Q22.5 63 26 61Z"/>
  </svg>PVE Remote</p>
  <h1>Web 功能对照</h1>
  <p>pve-manager 9.3.1 桌面版 · App <a href="${base}package.json" target="_blank" rel="noopener">$version</a> · 共 $total 项</p>
  <p>按源码核对，未做实机验证。缺口包含未覆盖和部分覆盖的操作。</p>
</header>
<main>
  <noscript><style>#filters {display:none}</style>浏览器未启用 JavaScript，以下列出全部操作。</noscript>
  <div id="filters">
    <div class="bar">
      <select id="area" aria-label="领域"><option value="">全部领域 · $total</option>$options</select>
      <input type="search" id="query" aria-label="搜索编号、操作或说明" placeholder="搜索编号、操作或说明" autocomplete="off">
      <button id="reset">重置</button>
    </div>
    <div id="states" role="group" aria-label="覆盖状态">
      <button value="gaps" aria-pressed="true">缺口<b></b></button>
      <button value="missing">未覆盖<b></b></button>
      <button value="partial">部分覆盖<b></b></button>
      <button value="covered">已覆盖<b></b></button>
      <button value="all">全部<b></b></button>
    </div>
  </div>
  <div id="summary"><span role="status" aria-live="polite">显示 <b id="count">$total</b> 项</span><span>点击链接查看源码，需联网</span></div>
  <p id="empty" hidden>没有符合条件的操作，请调整筛选或重置。</p>
  <table aria-label="功能对照清单">
    <colgroup><col style="width:5rem"><col style="width:30%"><col style="width:7.5rem"><col></colgroup>
    <thead><tr><th>编号</th><th>Web 操作</th><th>判定</th><th>App 现状与缺口</th></tr></thead>
    $rows
  </table>
</main>
<button id="up" hidden aria-label="返回顶部">↑</button>
<script>
const get = id => document.getElementById(id);
const query = get('query'), area = get('area'), up = get('up');
const buttons = [...get('states').children];
const table = document.querySelector('table');
const groups = [...table.tBodies].map(body => ({
  body, count: body.querySelector('small'),
  rows: [...body.rows].slice(1).map(row => ({
    row, state: row.dataset.state,
    text: (body.rows[0].textContent + ' ' + row.textContent).toLowerCase()
  }))
}));
let active = 'gaps';
function filter() {
  const terms = query.value.toLowerCase().trim().split(/\s+/);
  const totals = {covered:0, missing:0, partial:0};
  for (const group of groups) {
    const matchesArea = !area.value || group.body.dataset.area === area.value;
    let count = 0;
    for (const {row, state, text} of group.rows) {
      const match = matchesArea && terms.every(term => text.includes(term));
      if (match) totals[state]++;
      const show = match && (active === 'all' || active === state || (active === 'gaps' && state !== 'covered'));
      if (show) count++;
      row.hidden = !show;
    }
    group.body.hidden = !count;
    group.count.textContent = count + ' 项';
  }
  totals.gaps = totals.missing + totals.partial;
  totals.all = totals.gaps + totals.covered;
  for (const button of buttons) {
    button.setAttribute('aria-pressed', button.value === active);
    button.querySelector('b').textContent = totals[button.value];
  }
  get('count').textContent = totals[active];
  get('empty').hidden = !!totals[active];
  table.hidden = !totals[active];
}
function change() {
  const main = document.querySelector('main');
  const scrolled = main.getBoundingClientRect().top < 0;
  filter();
  if (scrolled) main.scrollIntoView();
}
for (const button of buttons) button.onclick = () => { active = button.value; change(); };
query.oninput = area.onchange = change;
get('reset').onclick = () => { query.value = area.value = ''; active = 'gaps'; change(); };
up.onclick = () => window.scrollTo(0, 0);
window.addEventListener('scroll', () => { up.hidden = window.scrollY < 500; }, {passive:true});
filter();
</script>
</body>
</html>
""")


if __name__ == "__main__":
    build()
