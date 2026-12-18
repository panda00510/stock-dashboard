# 美股看盘仪表盘（项目记忆）

权威方案：`PLAN.md`（第 9 节 v2 架构，第 10 节 v4 无登录方案）。改动涉及其范围时同步更新；用法与部署写在 `README.md`。

## 结构（v2）
- `server.py`：标准库 ThreadingHTTPServer；行情拉取/缓存、每 IP 限流、静态文件。无登录、不存用户数据。
- `calc.py`：纯指标函数（clean / add_cols / rsi_series / macd / pos52 / buy_zone），`test_calc.py` 自检；`test_server.py` 后端自检（不联网）。自检要用 `.venv/bin/python`（系统 python3 没装 pandas）。建议买入区 `buy_zone()`：至少 60 个交易日；区间为 min(50日均线, 20日最低价)~max(...)；止损为下限×0.94（低 6%）；数据不足返回 None，界面显示「数据不足」，不编造数字。
- `static/index.html`（样式）+ `static/app.js`（hash 路由：`#/` 自选、`#/sectors/键` 板块排行、`#/s/代码/标签` 详情；专业页签 daily/ind/cmp）+ `static/sectors.json`（板块名单，tools/refresh_sectors.py 生成）+ `static/about.json`（{代码:{d 官网域名, z 中文简介}}，公司卡片用）+ `static/lwc.js`（Lightweight Charts，勿手改）。
- `data/`（gitignore）：只有 `cache/`。浏览器 localStorage：`me`（自选/分组/颜色）、`ui`（界面偏好，含 `secr` 最近看过的板块）、`pfr`（上次整轮预取时间）、`theme`（auto/light/dark，原样字符串）；自选**按行业分组，不再有长线/短线**：`static/app.js` 的 `STOCK`（代码 → [行业分组, 一句话简介]）、`GROUP_ORDER`（行业分组顺序）、`DEF_GROUP='其他'`（不认识的股票进这里）。卡片上的简介来自 `STOCK`，没收录的股票不显示简介——新增常用股票就往 `STOCK` 里加一行（分组名 ≤8 字且要在 `GROUP_ORDER` 里，`test_watch.js` 会检查）。站长自己的分组 `janet`（HIMS/ORCL/SOFI）不分大小写识别，按行业整理时原样保留。默认自选 `DEFAULT_WATCH` = `STOCK` 的全部键（约 110 只，每个行业 5–12 只，站长要求“尽量都放进去”），`janet` 三只例外：浏览器没存自选时直接显示；已存自选的浏览器在 `ui.reg !== REG_VER` 时执行一次：把缺的默认股票补进去再 `regroup()`（之后不再动，用户自己改的不会被覆盖），并弹提示。**以后想给所有已有浏览器再补一批默认股票：往 `STOCK` 加条目并把 `REG_VER` 加 1**。新增股票先用 `/api/quotes` 确认代码有行情（改名的要用新代码，如 Pure Storage 已改为 Everpure，代码 `P`）；`warm_list()` 会读 `app.js` 里 `STOCK` 的键做预热。SK 海力士、三星、铠侠不在美股，没收录。站长只有一人，**不做跨设备同步**（谷歌登录、同步码+GitHub 都评估后放弃），改常用列表就改 `DEFAULT_WATCH`。`me` 只在本浏览器，可能被浏览器清掉（Safari 7 天不访问会清脚本写入的存储）或被另一个旧标签页覆盖：所以有 `storage` 事件多标签同步、启动时 `navigator.storage.persist()`、设置里「复制自选备份链接」（`#/restore/<URL 编码的 ME JSON>`，打开后确认即恢复，经 `cleanMe` 校验）；接口数据都在 IndexedDB 缓存层（见下“缓存与预取”）。`static/sw.js`：外壳 Service Worker。
- 运行：`.venv/bin/python server.py` → http://localhost:8501；`HOST=0.0.0.0` 临时开放局域网；公网经 Cloudflare 隧道 https://stock.smartpanda.sg。

## 数据坑
- yfinance 最新一行可能 OHLC 全 NaN → `clean()` 里 `dropna(subset=["Close"])`。
- 新股（SPCX 2026-06-12 上市）不足 52 周 / 50 日，按可用数据算并标注。
- 日线日期是美股交易日，不做时区换算；时间戳才用 Asia/Singapore。
- 拉 `auto_adjust=False`、2 年；指标在完整历史上算完再截取区间。缓存按文件 mtime 5 分钟。
- Yahoo 原始数据偶有异常跳变（如 NVDA 2026-11-20 收 125.53、11-23 收 165.05），页面如实显示，不做修正。

## 约定
- 界面中文；价格/百分比 2 位小数；数字用等宽字体；涨跌色走 CSS 变量 `--up/--dn`（JS 里 `colors()`）。
- 只看数据：不接券商、不下单、（公网只走现有 Cloudflare 隧道）、**不做持仓**（已整体移除，别加回来）。**不做登录**（v4 已移除，别加回来）；公开接口靠代码白名单 + 每 IP 限流 + 5 分钟缓存防滥用。
- Lightweight Charts：pane 的右侧刻度别设 `visible:false`（报 Value is null），用叠加刻度 `priceScaleId`。
- 外壳（顶栏 + 手机底栏 + 首屏骨架）写死在 `index.html`，JS 只换 `<main>`（`shell()`）。底栏 <768px 显示、≥768px 换成顶栏导航；新增固定在底部的东西要避开 `--tab` + `safe-area-inset-bottom`。
- 加载一律用骨架（`sk()` / `skCards` 等），不写“加载中…”纯文字；失败用 `errBox()`（带“重试”）。`api()` 25 秒超时 + 自动重试一次。
- 数据走 stale-while-revalidate：一律经 `swr()` / `quotesSWR()`，先用缓存同步画，再后台刷新；顶栏角落 `upd()` 显示“更新中… / 服务器刚醒来… / x 分钟前更新 / 显示的是 x 前的数据，更新失败”。重画用 `setHtml()`（内容没变不动 DOM）。
- 缺数据就不渲染：首页卡片、板块行、指标卡里不出现 “—”/NaN/空卡片；判断数值用 `ok()`。云上 `/api/info` 可能 `partial:true`，只显示行情算出来的指标并加一句小字。
- 样式：间距 4/8/12/16/24；字号 20–22 / 16 / 15 / 13 / 12；说明文字不低于 `--mute`(#98a0b2)。标签色语义固定（`.tg.good/ok/warn/low/bad`），与涨跌色无关。白话为主、术语放括号里。
- 简易走势图一页只建一次，切范围只 `setData`（不闪白）；切页时 `route()` 统一 `chart.remove()`。
- 简易图交互（`sChart`/`bindTouch`/`hover`）：触摸事件在 `#schart` 捕获阶段截下、不交给图表库（`touch-action:pan-y`，竖划翻页，横划>8px 或按住 150ms 出十字线，双指缩放平移，双击复原）；鼠标走库自带十字线，滚轮只在 Ctrl/⌘ 时缩放。crosshair 回调只记下标，rAF 合并、只改文本节点；时间→下标用 `pack()` 建的 Map。顶部大价格悬停时临时改，松手用 `heroHtml` 恢复。
- 简易图请求用 `me.stok` 计数防竞态（只认最后一次）；加载时旧图半透明 + `.cwrap.loading` 细条，不清空。
- 对比大盘：`me.cmpOn/me.mkt`（不持久化，默认关），归一化成相对起点 %；大盘线固定灰蓝 `MKC`，本股按涨跌色。失败自动关掉并 toast。
- 详情页数据走 `/api/detail`（`getDetail()`，`DP` 防重复请求），结果经 `absorb()` 拆进 Q/H/INFO（只覆盖比自己旧的），缓存键 `det:代码`（90 秒内不再请求，3 天内的拿来先画）。失败且有 HTTP 状态时退回分步请求。改详情加载逻辑要同时顾到这两条路径。
- 悬停预取只挂在 `[data-go^="#/s/"]` 上（`pfStart`/`prefetch`）；后台预取全走 `pq()` 队列（同时 1 个、≥1.5 秒、板块间 4.5 秒、429 退避 60 秒），别绕过它直接批量请求，免得把 Yahoo 打爆。
- 缓存与预取：缓存键、fresh/maxAge 表、预取顺序、SW 范围与升级方式写在 README“缓存与预取策略”，改这些时同步更新那里。后台刷新到达时若用户正按着十字线（`me.hv`），用 `later()` 等松手再画。
- 首页「今日市场」`drawMkt()`（`#mkt` 卡片 + `#heat` 热力图）：板块平均由 `secAvgs()` 从 Q 现算，只认与 QQQ 同 `date` 的报价；缺的经 `fillSec()` → `pq(secTask)` 补，`secTask` 完成后会重画热力图。DIA 只为这张卡并进 `allSyms()`。引导 `tour()`/`tourEnd()`，标记 localStorage `tour`。免责小字由 `shell()` 统一追加（`.disc`），别在页面里再写。
- 后端 `load()` 每只股票一把锁；静态文件 gzip/ETag 缓存在 `_STATIC`，`lwc.js` max-age 一周（升级 lwc 时用户最多晚一周拿到新版，必要时改文件名）。
- 主题：颜色一律走 CSS 变量，`:root` 是深色、`[data-theme=light]` 是浅色（文字对比度 ≥4.5:1）；新增颜色两套都要给。JS 里图表颜色用 `cv('--变量')` 读，涨跌色用 `colors()`（按主题取 `PAL`，再由 `applyColors()` 写到 html 上）。切主题走 `applyTheme()` → `retheme()`：简易图 `sTheme()` + `renderSimple` 重设，专业图 `drawAll()` 重建；新增图表要能被这里重画。logo 一律放白底方块。
- 详情页右栏 `.dside`：公司卡片 `drawCo()`（`#co`，无简介整张隐藏）、新闻 `loadNews/drawNews`（`#news`，失败/空隐藏，**不要放进预取队列**）、`#sum`。分享 `ACT.share` → `shareCard()`（canvas 固定深色，数据用 `CUR.d` 和简易图当前的 `CUR.sv`，不用 lwc），下载走 `save()`。
- 1天：服务端拉 5 天 5 分钟线取最后一个交易日，返回 `day`、`prev`（日线昨收）；时间戳是美东墙钟当 UTC 秒，前端直接按 UTC 格式化，不做换算。
- 设计令牌与品牌（`static/index.html`）：色板取自 smartpanda.sg（墨绿 ink、纸色 paper、竹绿 bamboo、琥珀 ember）。基础令牌在 `:root` / `[data-theme=light]`（`--bg/--card/--card2/--line/--text/--hi/--mute/--accent/--accent2/--ember/--up/--dn`），文件靠后的“设计升级层”（`--fs-*` 字阶、`--sp-*` 间距、`--r/--r2/--r3` 圆角、`--e1/--e2/--e3` 层次阴影、毛玻璃顶栏/底栏、微交互）覆盖基础样式——改外观先改令牌，别在组件里写死颜色。数字统一系统无衬线 + tabular-nums（`--mono` 指向 `--sans`）。
- Logo 用 smartpanda.sg 官方熊猫矢量（同 `static/favicon.svg`，路径内联在 index.html 的 `<symbol id=pandamark>`，分享卡也读它），不要重画；PWA 图标 `icon-192/512.png`、`apple-touch-icon.png`、`manifest.webmanifest`。
- 微交互：`setHtml()` 对带 `data-pk` 的价格做滚动数字 + 涨跌色闪一下（`roll()`）；路由切换 `main.enter`；详情图首次 `.drawin` 从左到右画出；热力图是 squarified treemap（`treemap()`，面积∝板块市值^0.36）；都尊重 prefers-reduced-motion（`RM`）。
