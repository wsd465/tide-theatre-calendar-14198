# 海上来信 · 潮汐剧场选票日历

[题包说明](14198/README.md)　·　[两轮需求](14198/brief/)　·　[设计输入](14198/inputs/)　·　[网页源码](14198/reference/)　·　[验收表](14198/rubric/验收表.md)　·　[来源与授权](14198/SOURCES.md)

设计稿像素级复刻题 #05187。三个月共 92 天的日历共用一张票根。换月后恢复当月上次所选的日期、场次和票数。单场库存不足时，票数随之收紧。

![桌面实作](14198/rubric/proof/S01-1440.png)

## 运行与复验

下载仓库后，可直接打开 14198/reference/index.html。运行完整检查页时，从仓库根目录执行以下命令，然后在本地服务打开 /reference/、/tests/ 或 /tests/compare.html。

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory 14198
```

下列记录来自 Windows 中文字体环境，在仓库根目录执行。自动复验使用已安装的 Node.js、Playwright、Chrome 和 Python，详见[环境说明](14198/README.md)。脚本启动临时服务并读取当次实测截图，无需手动启动上面的服务。

```sh
node 14198/tests/verify.cjs
```

```text
win32 10.0.19045 x64 | Python 3.11.9 | Node v24.24.0 | Playwright 1.62.1
SHA256 verified: 48 files; schedule and icons match
Chrome 159.0.8154.113 | DPR 1 | 1440x900, 390x844
Replay: 184 passed, 0 failed; rounds identical; max edge delta 0 px
Negative control: 4 of 4 injected 3px errors detected
S01-1440 1486/1296000 0.1147% PASS
S02-1440 1458/1296000 0.1125% PASS
S03-1440 2792/1296000 0.2154% PASS
S01-390 526/329160 0.1598% PASS
S02-390 526/329160 0.1598% PASS
S03-390 1953/329160 0.5933% PASS
Layouts: 33 | overlays: 6 | keyboard: PASS | browser errors: 0
PASS
```

错误对照只将第一列的预期左边缘移动 3 px。两档宽度各测两次，四次均应被检出。像素统计以任一 RGB 通道绝对差大于 24 为差异，每帧限值为 1.5%。[逐项数据](14198/rubric/results.json)与[对照图](14198/rubric/实测.md)随题包提供。
