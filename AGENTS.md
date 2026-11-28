# 美股看盘仪表盘（项目记忆）

权威方案：`PLAN.md`（第 9 节 v2 架构，第 10 节 v4 无登录方案）。改动涉及其范围时同步更新；用法与部署写在 `README.md`。

## 结构（v2）
- `server.py`：标准库 ThreadingHTTPServer；行情拉取/缓存、每 IP 限流、静态文件。无登录、不存用户数据。
- `calc.py`：纯指标函数（clean / add_cols / rsi_series / macd / pos52），`test_calc.py` 自检。
- `static/index.html`（样式）+ `static/app.js`（hash 路由：`#/` 自选、`#/sectors/键` 板块排行、`#/s/代码/标签` 详情；专业页签 daily/ind/cmp）+ `static/sectors.json`（板块名单，tools/refresh_sectors.py 生成）+ `static/lwc.js`（Lightweight Charts，勿手改）。
- `data/`（gitignore）：只有 `cache/`。自选/分组/颜色在访客浏览器 `localStorage.me`。
- `app.py`：v1 Streamlit 旧版，保留未删，不再维护。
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
