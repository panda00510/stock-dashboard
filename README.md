# Panda 看盘 v5

手机优先的美股看盘网页（smartpanda.sg），面向非专业用户：
**自选总览 → 板块排行（11 个板块各取市值前 20）→ 个股详情（大字价格、一句话看懂、每项指标带中文解释和标签、简易走势图；K 线等专业图表折叠在“专业图表”里）。**
Python 标准库 HTTP 服务 + yfinance（免费、延迟数据）+ 原生 JS + TradingView Lightweight Charts。
**只看数据：不连券商、不下单、没有持仓功能；无需登录**，自选/分组/颜色只存在访客自己的浏览器（localStorage），服务端不存任何用户数据。

## 启动

```bash
python -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python server.py        # 打开 http://localhost:8501
.venv/bin/python test_calc.py     # 自检
```

环境变量：`HOST`（默认 127.0.0.1）、`PORT`（默认 8501）、`TRUST_XFF=1`（在反向代理后面时按 X-Forwarded-For 限流）。

## 部署（Render 免费版，GitHub 自动部署）

仓库带 `render.yaml`。在 Render 选 New → Blueprint → 选这个仓库即可；之后每次 push 自动部署。
自定义域名：在 Render 服务的 Settings → Custom Domains 加 `stock.smartpanda.sg`，再到 Cloudflare 把 `stock` 的 CNAME 指向 Render 给的 `*.onrender.com`（代理状态先设“仅 DNS”）。
注意：免费实例闲置会休眠，首次访问要等几十秒；部署后先测 Yahoo 在 Render 的 IP 上能否拉到数据（有些云 IP 会被 Yahoo 限流）。

## 页面

- **自选**（`#/`）：搜索加入、分组、卡片/表格视图、大盘条 QQQ / VOO / VIX。
- **板块**（`#/sectors/<key>`）：科技、医疗保健、金融、可选消费、必需消费、能源、工业、原材料、公用事业、房地产、通信服务；每个板块市值前 20，显示现价与当日涨跌，可按市值/涨跌排序，点一行进详情。
  名单是静态文件 `static/sectors.json`，用 `python tools/refresh_sectors.py` 重新生成（建议每季度一次）；行情仍走 `/api/quotes`（一个板块 20 只 = 一次请求）。
- **个股详情**（`#/s/代码`）：大字现价 + 涨跌箭头；“一句话看懂”自动摘要（今天、近 1 个月 vs 大盘 QQQ/VOO、离 52 周高点、波动、估值）；
  简易面积图（1天/1月/3月/1年/5年，大字号）；关键指标卡片（市值、PE、预期 PE、波动率、Beta、RSI、利润率、收入增长、股息率、成交量、52 周区间条），每项一句中文解释 + 偏低/正常/偏高 或 好/一般/差 标签；
  “专业图表”折叠区：K 线 + 成交量 + MA、统计卡、日线表（可导出 CSV）、RSI/MACD、多股对比。
- **设置**（⚙）：绿涨红跌 / 红涨绿跌。

## 接口（公开、只读）

`GET /api/quotes?s=A,B`、`/api/history?s=X`（2 年日线）、`/api/series?s=X&r=1d|5y`（简易图）、`/api/info?s=X`（基本面，缓存 6 小时）。
代码白名单 `^\^?[A-Z0-9][A-Z0-9.\-=]{0,11}$`，一次最多 60 只；每 IP 每分钟 60 次（超出 429）；行情缓存 5 分钟，所有访客共用。

## 数据说明

- 每只股票拉 2 年日线（`auto_adjust=False`），缓存到 `data/cache/{代码}.parquet`，**5 分钟**内读本地；多只股票并发拉取（8 线程）。拉取失败退回旧缓存并在详情页提示。
- 公司名只查一次，存 `data/cache/names.json`。
- “现价” = 最新一根有效日线的收盘价（免费延迟数据，不是实时价）。
- 涨跌幅、振幅（(高−低)/前收）、MA、RSI（Wilder）、MACD(12,26,9) 都在完整历史上算完再截取区间。
- 区间按交易日数截取：5/21/63/126/252。新上市股票（如 SPCX）52 周高低按可用数据计算并标 *。
- 日线日期是美股交易日，**不做时区换算**；“更新于”时间显示为新加坡时间。
