"""美股看盘后端：python server.py  →  http://localhost:8501
标准库 http.server + yfinance；前端是 static/ 下的静态文件。只看数据，不接券商。
无登录、不存任何用户数据（自选/分组/颜色在访客浏览器 localStorage）。
公开接口只有 GET /api/quotes、/api/history、/api/series、/api/info、/api/detail（详情页一次拿齐）、/api/board（首页涨跌榜/七巨头/新闻，只用本地已有缓存）：代码白名单正则、每 IP 限流、缓存 5 分钟，只拉 yfinance。
"""
import functools
import gzip
import hashlib
import json
import math
import mimetypes
import os
import re
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import timezone
from email.utils import formatdate, parsedate_to_datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import pandas as pd
import yfinance as yf

from calc import add_cols, buy_zone, clean, fill_today, macd, pos52, rsi_series

ROOT = Path(__file__).parent
DATA = ROOT / "data"
CACHE = DATA / "cache"
STATIC = ROOT / "static"
TTL = 300                       # 行情缓存 5 分钟
SYM = re.compile(r"^\^?[A-Z0-9][A-Z0-9.\-=]{0,11}$")
HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8501"))
POOL = ThreadPoolExecutor(8)
DPOOL = ThreadPoolExecutor(6)      # 详情页专用：不和批量报价（板块 20 只）抢线程，用户点开的股票不排队
print = functools.partial(print, flush=True)  # 后台运行时日志立即可见
LOCK = threading.Lock()


def jload(p: Path, default):
    try:
        return json.loads(p.read_text())
    except Exception:
        return default


def jsave(p: Path, obj):
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=1))
    tmp.replace(p)  # 原子替换，写一半崩溃不会损坏


# ---------- 行情 ----------
_TLOCKS = {}


def load(t: str):
    """返回 (日线, 缓存时间, 是否过期)。5 分钟内读本地；拉失败退回旧缓存。
    每只股票一把锁：quote()/history() 并发拉同一只未缓存的股票时，先到的拉 yfinance，后到的等它写完直接读缓存。"""
    with LOCK:
        lk = _TLOCKS.setdefault(t, threading.Lock())  # ponytail: 锁永不回收，代码有白名单，数量有限
    with lk:
        return _load(t)


def _load(t: str):
    CACHE.mkdir(parents=True, exist_ok=True)
    f = CACHE / f"{t}.parquet"
    if f.exists() and time.time() - f.stat().st_mtime < TTL:
        return pd.read_parquet(f), f.stat().st_mtime, False
    try:
        tk = yf.Ticker(t)
        raw = tk.history(period="2y", interval="1d", auto_adjust=False)
        if len(raw) and pd.isna(raw["Close"].iloc[-1]):  # 盘中当天一行为空：用实时价补
            try:
                fi = tk.fast_info
                raw = fill_today(raw, fi["last_price"], fi["open"], fi["day_high"], fi["day_low"])
            except Exception:
                pass  # 补不上就照旧丢掉这行，显示上一交易日
        df = clean(raw) if len(raw) else raw
        if df.empty:
            raise ValueError("无数据")
        df.to_parquet(f)
        return df, f.stat().st_mtime, False
    except Exception:
        if f.exists():
            return pd.read_parquet(f), f.stat().st_mtime, True
        return pd.DataFrame(), 0, True


@functools.lru_cache(maxsize=1)
def seed_names() -> dict:
    """板块名单里自带公司名（static/sectors.json），省掉首次逐只查 yfinance。"""
    d = jload(STATIC / "sectors.json", {})
    return {x["s"]: x["n"] for sec in d.get("sectors", []) for x in sec["list"]}


def name(t: str) -> str:
    """公司名，只在第一次查 yfinance，之后读 names.json。"""
    p = CACHE / "names.json"
    with LOCK:
        names = jload(p, {})
    if t in names:
        return names[t]
    if t in seed_names():
        return seed_names()[t]
    n = None
    try:
        info = yf.Ticker(t).info
        n = info.get("shortName") or info.get("longName")
    except Exception:
        pass
    if not n:  # 云服务器 IP 上 quoteSummary 常被 Yahoo 拦，退回走 chart 接口的元数据
        try:
            tk = yf.Ticker(t)
            tk.history(period="1d")
            m = tk.history_metadata or {}
            n = m.get("shortName") or m.get("longName")
        except Exception:
            pass
    if not n:
        return t  # 不缓存失败，下次再试
    with LOCK:
        names = jload(p, {})
        names[t] = n
        jsave(p, names)
    return n


_MEM = {}


def memo(key, ttl, fn):
    """进程内小缓存：ttl 秒内同一 key 不重复拉；拉失败退回旧值。"""
    with LOCK:
        hit = _MEM.get(key)
    if hit and time.time() - hit[0] < ttl:
        return hit[1]
    try:
        v = fn()
    except Exception:
        return hit[1] if hit else None
    if v is not None:
        with LOCK:
            _MEM[key] = (time.time(), v)
    return v


def series(t: str, r: str):
    """简易走势图数据：1d=最近一个交易日的 5 分钟线（美东墙钟时间当 UTC 秒，day=该日，prev=前一交易日收盘），
    5y=5 年日线。拉 5 天再取最后一天：盘前/周末/休市时也能显示最近一个交易日。"""
    def go():
        if r == "1d":
            raw = yf.Ticker(t).history(period="5d", interval="5m", auto_adjust=False)
            raw = raw.dropna(subset=["Close"])
            if raw.empty:
                return None
            idx = raw.index.tz_convert("America/New_York").tz_localize(None) if raw.index.tz is not None else raw.index
            day = idx[-1].normalize()
            keep = idx.normalize() == day
            raw, idx = raw[keep], idx[keep]
            ts = [int(x.replace(tzinfo=timezone.utc).timestamp()) for x in idx.to_pydatetime()]
            daily, _, _ = load(t)  # 昨收用日线收盘价（5 分钟线最后一根不一定等于官方收盘）
            before = daily[daily.index < day] if not daily.empty else daily  # clean() 后日线索引已是无时区的日期
            prev = r2(before["Close"].iloc[-1]) if not before.empty else None
            return {"sym": t, "r": r, "day": f"{day:%Y-%m-%d}", "prev": prev, "t": ts, "c": [r2(x) for x in raw["Close"]]}
        raw = yf.Ticker(t).history(period="5y", interval="1d", auto_adjust=False)
        df = clean(raw) if len(raw) else raw
        if df.empty:
            return None
        return {"sym": t, "r": r, "t": [f"{d:%Y-%m-%d}" for d in df.index], "c": [r2(x) for x in df["Close"]]}
    return memo(("series", t, r), TTL, go)


def fundamentals(t: str):
    """基本面（市值、市盈率等），缓存 6 小时；ETF/指数很多字段为空，前端会自动略过。
    云服务器 IP 上 quoteSummary 可能被 Yahoo 拦成空：退回 fast_info（走 chart 接口，只有市值/类型），
    结果标 partial，只缓存 10 分钟，前端不会把它当成“公司没有市盈率”。"""
    keys = ["quoteType", "marketCap", "trailingPE", "forwardPE", "beta", "dividendYield", "profitMargins",
            "revenueGrowth", "sector", "industry", "averageVolume", "priceToBook"]
    hit = _MEM.get(("info", t))
    if hit and time.time() - hit[0] < hit[2]:
        return hit[1]
    out = None
    try:
        i = yf.Ticker(t).info
        if i.get("quoteType") or i.get("marketCap"):
            out = {"sym": t, **{k: fin(i.get(k)) for k in keys}}
            sm = (i.get("longBusinessSummary") or "").strip()  # 没有中文简介的股票用英文简介第一句兜底
            out["summary"] = (sm.split(". ")[0][:200] + ("…" if len(sm) > 200 else "")) if sm else None
            out["website"] = i.get("website") if str(i.get("website") or "").startswith("http") else None
    except Exception:
        pass
    ttl = 6 * 3600
    if out is None:
        ttl = 600
        out = {"sym": t, **{k: None for k in keys}, "partial": True}
        try:
            fi = yf.Ticker(t).fast_info
            out["marketCap"] = r2(fi["market_cap"])
            out["quoteType"] = fi["quote_type"]
        except Exception:
            pass
    with LOCK:
        _MEM[("info", t)] = (time.time(), out, ttl)
    return out


def fin(v):
    """Yahoo 偶尔给 NaN/Infinity（如亏损公司的 PE）：JSON 不允许，当成缺失。"""
    return None if isinstance(v, float) and not math.isfinite(v) else v


def r2(x):
    return None if x is None or pd.isna(x) else round(float(x), 4)


_RC = {}  # (函数名, 代码) → (parquet 的 mtime, 算好的结果)：同一份缓存数据只算一次（Render 免费版 CPU 很弱，批量报价/详情重复计算很慢）


def rcache(fn):
    def w(t):
        f = CACHE / f"{t}.parquet"
        try:
            m = f.stat().st_mtime
        except OSError:
            m = 0
        hit = _RC.get((fn.__name__, t))
        if hit and m and hit[0] == m and time.time() - m < TTL:
            return hit[1]
        v = fn(t)
        try:
            m2 = f.stat().st_mtime
        except OSError:
            m2 = 0
        if v is not None and m2:
            _RC[(fn.__name__, t)] = (m2, v)
        return v
    w.__name__ = fn.__name__
    return w


def _quote_body(t, df, ts, stale):
    if df is None or getattr(df, "empty", True):
        return None
    f = add_cols(df)
    last = f.iloc[-1]
    yr = f[f.index > f.index[-1] - pd.Timedelta(days=365)]
    hi, lo = yr["High"].max(), yr["Low"].min()
    c = f["Close"]
    return {
        "sym": t, "name": name(t), "date": f"{f.index[-1]:%Y-%m-%d}", "ts": ts, "stale": stale,
        "price": r2(last["Close"]), "chg": r2(last["涨跌额"]), "pct": r2(last["涨跌幅%"]),
        "m1": r2((c.iloc[-1] / c.iloc[-22] - 1) * 100) if len(c) > 21 else None,
        "spark": [r2(x) for x in c.tail(22)],
        "rsi": r2(rsi_series(c).iloc[-1]),
        "hi52": r2(hi), "lo52": r2(lo), "pos52": r2(pos52(last["Close"], lo, hi)),
        "short": bool(f.index[0] > f.index[-1] - pd.Timedelta(days=365)),
        "buy": buy_zone(f),
    }


@rcache
def quote(t: str):
    df, ts, stale = load(t)
    return _quote_body(t, df, ts, stale)


def peek_quote(t: str):
    """只用本地已有行情（内存结果或 parquet），不触发 yfinance。首页榜单避免把冷门股票临时拉一遍。"""
    f = CACHE / f"{t}.parquet"
    try:
        m = f.stat().st_mtime
    except OSError:
        m = 0
    hit = _RC.get(("quote", t))
    if hit and (not m or hit[0] == m):
        return hit[1]
    if not m:
        return None
    try:
        df = pd.read_parquet(f)
    except Exception:
        return hit[1] if hit else None
    v = _quote_body(t, df, m, time.time() - m >= TTL)
    if v is not None:
        _RC[("quote", t)] = (m, v)
    return v


MAG7 = (("AAPL", "苹果"), ("MSFT", "微软"), ("NVDA", "英伟达"), ("AMZN", "亚马逊"),
        ("GOOGL", "谷歌"), ("META", "Meta"), ("TSLA", "特斯拉"))


def _row(q, zh=None):
    if not q or q.get("pct") is None:
        return None
    out = {"s": q["sym"], "n": q.get("name") or q["sym"], "price": q.get("price"), "pct": q["pct"],
           "chg": q.get("chg"), "spark": [x for x in (q.get("spark") or []) if x is not None]}
    if zh:
        out["zh"] = zh
    return out


def home_board():
    """首页下方模块：220 只板块股票的涨跌前 5、七巨头一览、QQQ/VOO 相关新闻。全部来自已有缓存。"""
    def go():
        qqq = peek_quote("QQQ")
        day = qqq.get("date") if qqq else None
        rows = []
        for t in seed_names():
            q = peek_quote(t)
            if not q or q.get("pct") is None:
                continue
            if day and q.get("date") != day:
                continue
            r = _row(q)
            if r:
                rows.append(r)
        rows.sort(key=lambda x: x["pct"], reverse=True)
        up = [x for x in rows if x["pct"] > 0][:5]
        down = [x for x in reversed(rows) if x["pct"] < 0][:5]
        mag = []
        for s, zh in MAG7:
            q = peek_quote(s)
            r = _row(q, zh) if q else None
            if r:
                mag.append(r)
        news_out, seen = [], set()
        for s in ("QQQ", "VOO"):
            for n in (news(s) or []):
                u = n.get("u") or ""
                if u in seen:
                    continue
                seen.add(u)
                news_out.append(n)
                if len(news_out) == 5:
                    break
            if len(news_out) == 5:
                break
        return {"date": day, "n": len(rows), "up": up, "down": down, "mag7": mag, "news": news_out}
    return memo("home_board", 180, go)


@rcache
def history(t: str):
    df, ts, stale = load(t)
    if df.empty:
        return None
    f = add_cols(df)
    f["RSI"] = rsi_series(f["Close"])
    f["DIF"], f["DEA"], f["MACD"] = macd(f["Close"])
    cols = {"o": "Open", "h": "High", "l": "Low", "c": "Close", "v": "Volume", "chg": "涨跌额",
            "pct": "涨跌幅%", "amp": "振幅%", "amt": "成交额", "ma5": "MA5", "ma20": "MA20",
            "ma50": "MA50", "rsi": "RSI", "dif": "DIF", "dea": "DEA", "macd": "MACD"}
    return {
        "sym": t, "name": name(t), "ts": ts, "stale": stale,
        "short": bool(f.index[0] > f.index[-1] - pd.Timedelta(days=365)),
        "d": [f"{d:%Y-%m-%d}" for d in f.index],
        **{k: [r2(x) for x in f[v]] for k, v in cols.items()},
    }


def detail(t: str):
    """详情页一次拿齐：quote/info/hist 和大盘（QQQ、VOO，排除自己）的 quote 并行取，单项失败为 null。
    至少有 quote 或 hist 才算成功。"""
    def get(f, wait=None):
        try:
            return f.result(wait)
        except Exception:
            return None
    fs = {k: DPOOL.submit(fn, t) for k, fn in (("quote", quote), ("info", fundamentals), ("hist", history))}
    mk = [DPOOL.submit(quote, m) for m in ("QQQ", "VOO") if m != t]
    out = {"sym": t, **{k: get(f, 1.5 if k == "info" else None) for k, f in fs.items()}, "mkt": [x for x in map(get, mk) if x]}
    return out if out["quote"] or out["hist"] else None


def secavg():
    """11 个板块（前 20 名）的当日平均涨跌，一次请求给齐：首页热力图用，免得手机逐个板块拉 20 只报价。
    只用本地已有缓存（peek_quote，不触发 yfinance）。过半成员有数才给数。
    11 个板块都齐时缓存 5 分钟；刚部署还没预热完时只缓存 15 秒，免得一份残缺结果卡满 5 分钟。
    后台预热负责刷新行情；保活探测请打 /api/health，不要打本接口。"""
    def go():
        secs = jload(STATIC / "sectors.json", {}).get("sectors", [])
        qqq = peek_quote("QQQ")
        day = (qqq or {}).get("date")
        out = {}
        for sec in secs:
            ps = [q["pct"] for q in (peek_quote(x["s"]) for x in sec["list"])
                  if q and q.get("date") == day and q.get("pct") is not None]
            if day and len(ps) * 2 >= len(sec["list"]):
                out[sec["k"]] = {"avg": round(sum(ps) / len(ps), 3), "n": len(ps)}
        return {"date": day, "avgs": out} if day else None, bool(day and secs and len(out) >= len(secs))

    key = ("secavg",)
    now = time.time()
    with LOCK:
        hit = _MEM.get(key)
    if hit:
        ts, payload = hit
        # 兼容旧缓存形态（直接是 dict）
        if isinstance(payload, tuple):
            val, complete = payload
        else:
            val, complete = payload, bool(payload and payload.get("avgs"))
        if now - ts < (300 if complete else 15):
            return val
    val, complete = go()
    if val is not None:
        with LOCK:
            _MEM[key] = (time.time(), (val, complete))
    return val


NEWS_SKIP = re.compile(r"\b(buy|sell|should you|best stocks?|top stocks?|price target|undervalued|overvalued|upgrade|downgrade|forecast|predict)", re.I)


def news(t: str):
    """最近 1~2 条相关新闻（Yahoo 原标题 + 链接 + 来源 + 时间），缓存 15 分钟。
    只转述原标题，不加评价；带明显买卖/目标价字眼的标题直接丢掉。"""
    def go():
        out = []
        for n in yf.Ticker(t).news or []:
            c = n.get("content") or {}
            title = (c.get("title") or "").strip()
            url = (c.get("canonicalUrl") or c.get("clickThroughUrl") or {}).get("url") or ""
            if not title or not url.startswith("https://") or NEWS_SKIP.search(title):
                continue
            out.append({"t": title[:160], "u": url, "p": (c.get("provider") or {}).get("displayName") or "", "ts": c.get("pubDate") or ""})
            if len(out) == 2:
                break
        return out
    return memo(("news", t), 900, go)


# ---------- 限流 ----------
RATE = 60                       # 每 IP 每分钟最多 60 次 /api/ 请求
_win, _hits = 0, {}


def allow(ip: str, now=None) -> bool:
    # ponytail: 固定 1 分钟窗口，窗口交界处最多瞬时 2×RATE；需要更平滑再换滑动窗口
    global _win
    w = int((now or time.time()) // 60)
    with LOCK:
        if w != _win:
            _win = w
            _hits.clear()
        _hits[ip] = _hits.get(ip, 0) + 1
        return _hits[ip] <= RATE


# ---------- HTTP ----------
GZ_EXT = {".html", ".js", ".css", ".json", ".svg", ".txt"}
_STATIC = {}  # 路径 → ((mtime_ns, size), 原文, gzip 后或 None, ETag)


def build_ver() -> str:
    """版本号：Render 上用提交哈希；本地用 app.js / index.html / lwc.js / sw.js 的 mtime 摘要。写进 index.html 的资源链接 ?v=，改一次代码就换一个地址，手机不会再吃旧 JS。"""
    c = os.environ.get("RENDER_GIT_COMMIT", "")[:7]
    if c:
        return c
    h = hashlib.md5()
    for n in ("app.js", "index.html", "lwc.js", "sw.js"):
        try:
            st = (STATIC / n).stat()
            h.update(f"{n}{st.st_mtime_ns}{st.st_size}".encode())
        except OSError:
            pass
    return h.hexdigest()[:7]


def static_file(f: Path):
    """静态文件和它的 gzip 结果按 (路径, mtime, size[, 版本]) 缓存在内存，文件改了才重读重压。
    index.html 里的 /app.js、/lwc.js、favicon 和 apple-touch 会被改写成带 ?v=版本 的地址，并带上 <meta name=build>。"""
    st = f.stat()
    ver = build_ver() if f.name == "index.html" else ""
    sig = (st.st_mtime_ns, st.st_size, ver) if ver else (st.st_mtime_ns, st.st_size)
    hit = _STATIC.get(f)
    if hit and hit[0] == sig:
        return hit
    raw = f.read_bytes()
    if ver:
        for n in ("app.js", "lwc.js", "favicon.svg", "apple-touch-icon.png"):
            raw = raw.replace(f'"/{n}"'.encode(), f'"/{n}?v={ver}"'.encode())
        raw = raw.replace(b"<head>", f'<head><meta name="build" content="{ver}">'.encode(), 1)
    gz = gzip.compress(raw, 9, mtime=0) if f.suffix in GZ_EXT and len(raw) > 1024 else None
    hit = _STATIC[f] = (sig, raw, gz, f'W/"{sig[0]:x}-{sig[1]:x}{"-" + ver if ver else ""}"')
    return hit


def file_meta(f: Path, versioned=False):
    """静态文件的 (Content-Type, Cache-Control, 额外响应头)。
    lwc.js（第三方库，基本不变）缓存一周；其余 no-cache + ETag/Last-Modified：每次确认，没改动回 304。
    sw.js 必须 no-cache（Service Worker 要能随时更新），并允许根作用域。"""
    ctype = ("application/javascript; charset=utf-8" if f.suffix == ".js" else "application/manifest+json" if f.suffix == ".webmanifest"
             else mimetypes.guess_type(f.name)[0] or "application/octet-stream")
    cache = "public, max-age=300, stale-while-revalidate=86400" if f.name in ("sectors.json", "about.json") \
        else "public, max-age=86400" if f.suffix in (".svg", ".png", ".webmanifest") \
        else "public, max-age=31536000, immutable" if versioned and f.suffix == ".js" and f.name != "sw.js" else "public, max-age=604800" if f.name == "lwc.js" else "no-cache"
    return ctype, cache, [("Service-Worker-Allowed", "/")] if f.name == "sw.js" else []


class H(BaseHTTPRequestHandler):
    def gz_ok(self):
        return "gzip" in self.headers.get("Accept-Encoding", "")

    def send(self, code, body, ctype="application/json; charset=utf-8", headers=(), cache="no-store", gz=None):
        """gz：静态文件预先压好的内容；JSON 超过 1KB 时现压（level 5）。"""
        if not isinstance(body, bytes):
            body = json.dumps(body, ensure_ascii=False, allow_nan=False).encode()
        headers = list(headers)
        if gz is not None or ctype.startswith("application/json"):
            headers.append(("Vary", "Accept-Encoding"))
            if self.gz_ok() and (gz is not None or len(body) > 1024):
                body = gz if gz is not None else gzip.compress(body, 5)
                headers.append(("Content-Encoding", "gzip"))
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        for k, v in headers:
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def ip(self):
        # 经 Cloudflare 隧道时 cloudflared 从本机连进来，真实 IP 在 CF-Connecting-IP（由 Cloudflare 覆盖写入）
        peer = self.client_address[0]
        if os.environ.get("TRUST_XFF") == "1":  # 部署在 Render 等反向代理后面：取最近一跳代理看到的客户端 IP（最右一项，不可伪造）
            xf = self.headers.get("X-Forwarded-For", "").split(",")[-1].strip()
            if xf:
                return xf
        return self.headers.get("CF-Connecting-IP", peer) if peer in ("127.0.0.1", "::1") else peer

    def syms(self, q):
        s = [x.strip().upper() for x in q.get("s", [""])[0].split(",")]
        return [x for x in dict.fromkeys(s) if SYM.match(x)][:60]

    def do_GET(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        if u.path == "/robots.txt":
            return self.send(200, b"User-agent: *\nDisallow: /\n", "text/plain; charset=utf-8")
        if not u.path.startswith("/api/"):
            return self.static(u.path, "v" in q)
        LAST_HIT[0] = time.time()
        if u.path == "/api/health":
            return self.send(200, {"ok": True, "ts": int(time.time())}, cache="no-store")
        if not allow(self.ip()):
            return self.send(429, {"error": "请求太频繁，请稍后再试"}, headers=[("Retry-After", "60")])
        if u.path == "/api/quotes":
            return self.send(200, [x for x in POOL.map(quote, self.syms(q)) if x])
        if u.path == "/api/history":
            s = self.syms(q)
            d = history(s[0]) if s else None
            return self.send(200, d) if d else self.send(404, {"error": "找不到该代码的数据"})
        if u.path == "/api/series":
            s = self.syms(q)
            r = q.get("r", ["5y"])[0]
            d = series(s[0], r) if s and r in ("1d", "5y") else None
            return self.send(200, d) if d else self.send(404, {"error": "找不到该代码的数据"})
        if u.path == "/api/info":
            s = self.syms(q)
            d = fundamentals(s[0]) if s else None
            return self.send(200, d) if d else self.send(404, {"error": "找不到该代码的数据"})
        if u.path == "/api/secavg":
            d = secavg()
            return self.send(200, d, cache="private, max-age=60") if d else self.send(404, {"error": "暂无数据"})
        if u.path == "/api/news":
            s = self.syms(q)
            return self.send(200, news(s[0]) or [] if s else [], cache="private, max-age=300")
        if u.path == "/api/board":
            d = home_board()
            return self.send(200, d or {"date": None, "n": 0, "up": [], "down": [], "mag7": [], "news": []},
                             cache="private, max-age=60, stale-while-revalidate=300")
        if u.path == "/api/detail":
            s = self.syms(q)
            d = detail(s[0]) if s else None
            return self.send(200, d) if d else self.send(404, {"error": "找不到该代码的数据"})
        self.send(404, {"error": "not found"})

    def static(self, path, versioned=False):
        f = (STATIC / ("index.html" if path == "/" else path.lstrip("/"))).resolve()
        if not f.is_file() or STATIC.resolve() not in f.parents:
            return self.send(404, b"not found", "text/plain")
        sig, raw, gz, etag = static_file(f)
        mtime = sig[0] // 10**9
        ctype, cache, extra = file_meta(f, versioned)
        hdrs = [("ETag", etag), ("Last-Modified", formatdate(mtime, usegmt=True)), *extra]
        inm = self.headers.get("If-None-Match")
        fresh = False
        if inm is not None:  # 有 If-None-Match 时以它为准（弱比较）
            fresh = inm.strip() == "*" or etag.removeprefix("W/") in {x.strip().removeprefix("W/") for x in inm.split(",")}
        else:
            try:
                fresh = int(parsedate_to_datetime(self.headers.get("If-Modified-Since", "")).timestamp()) >= mtime
            except (TypeError, ValueError, AttributeError):
                pass
        if fresh:
            self.send_response(304)
            for k, v in hdrs + [("Cache-Control", cache), ("X-Robots-Tag", "noindex, nofollow")] + ([("Vary", "Accept-Encoding")] if gz is not None else []):
                self.send_header(k, v)
            self.end_headers()
            return
        self.send(200, raw, ctype, headers=hdrs, cache=cache, gz=gz)

    def log_message(self, fmt, *args):
        if "/api/" in self.path and not self.path.startswith("/api/quotes"):
            sys.stderr.write(f"{self.log_date_time_string()} {fmt % args}\n")


# ---------- 后台预热 ----------
LAST_HIT = [0.0]  # 最近一次 /api/ 访问时间


def warm_list():
    """默认自选 + 大盘 + 11 个板块的前 20 名：这些是用户最常点开的，提前拉好放进缓存。"""
    first = ["NVDA", "QQQ", "TSLA", "VOO", "AMD", "MU", "GOOGL", "AVGO", "MRVL", "^VIX", "DIA"]
    # 默认自选 = static/app.js 里 STOCK 的键（单一数据源，不另存一份）；读不到就只用上面这些
    try:
        first += re.findall(r"^  ([A-Z0-9.\-]+): \['", (STATIC / "app.js").read_text(), re.M)
    except OSError:
        pass
    d = jload(STATIC / "sectors.json", {})
    rest = [x["s"] for sec in d.get("sectors", []) for x in sec["list"]]
    return list(dict.fromkeys(first + rest))


def warmer():
    """启动后立刻预热一轮；之后只要最近 15 分钟有人访问，就每 4 分钟把过期的行情刷新一遍（缓存 5 分钟，所以用户拿到的基本都是热的）。
    4 线程、不抢请求线程池；只在 WARM=1 时启用（Render 上开，本地默认不开）。"""
    first_round = True
    pool = ThreadPoolExecutor(4)
    while True:
        if first_round or time.time() - LAST_HIT[0] < 900:
            t0 = time.time()
            list(pool.map(lambda t: (load(t), quote(t), history(t)), warm_list()))  # 连算好的报价/日线 JSON 一起预热
            list(pool.map(fundamentals, warm_list()))  # 基本面（市盈率等）也预热：Yahoo 慢，单独排在行情之后
            print(f"预热一轮完成：{len(warm_list())} 只，用时 {time.time() - t0:.0f}s")
            first_round = False
        time.sleep(240)


if __name__ == "__main__":
    print(f"打开 http://localhost:{PORT}  （监听 {HOST}，Ctrl+C 停止）")
    if os.environ.get("WARM") == "1":
        threading.Thread(target=warmer, daemon=True).start()
    ThreadingHTTPServer((HOST, PORT), H).serve_forever()
