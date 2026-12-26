# 参考实现

从上一级 14198 目录运行 `python -m http.server 8080 --bind 127.0.0.1`，在 Chromium 打开 [选票页](http://127.0.0.1:8080/reference/)。静态文件免编译。保留相邻的 inputs/art/ 目录，海报与标志会从那里读取。

- index.html 提供语义结构、原生按钮和对话框。style.css 定义七列网格、票根和两档布局。
- data.js 含 schedule.json 与 art/icons.json 的原样数据副本，便于直接从文件打开。若改排期，分别用这两个 JSON 替换 schedule 和 paths 的对象值。
- app.js 先按公历算月首偏移与末日，再将空位补到完整周。每月仅保存一份日期、场次下标、张数。切日先选有效场次，再按场次余票与限购量收紧张数。金额从张数即时计算。
- `?state=S01` 至 `?state=S03` 只设置打开时的月份。页面不写浏览器存储。所有确认只在当前页面显示。
- 参考页面没有参照图层，校对工具在 ../tests/compare.html 中独立装载本页面。HTML、CSS 和脚本仅使用浏览器原生功能。
