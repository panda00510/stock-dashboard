"""美股看盘后端：python server.py  →  http://localhost:8501
标准库 http.server + yfinance；前端是 static/ 下的静态文件。只看数据，不接券商。
无登录、不存任何用户数据（自选/分组/颜色在访客浏览器 localStorage）。
公开接口只有 GET /api/quotes、/api/history、/api/series、/api/info：代码白名单正则、每 IP 限流、缓存 5 分钟，只拉 yfinance。
"""
import functools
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

from calc import add_cols, clean, macd, pos52, rsi_series

ROOT = Path(__file__).parent
DATA = ROOT / "data"
CACHE = DATA / "cache"
STATIC = ROOT / "static"
TTL = 300                       # 行情缓存 5 分钟
SYM = re.compile(r"^\^?[A-Z0-9][A-Z0-9.\-=]{0,11}$")
HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8501"))
POOL = ThreadPoolExecutor(8)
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
def load(t: str):
    """返回 (日线, 缓存时间, 是否过期)。5 分钟内读本地；拉失败退回旧缓存。"""
    CACHE.mkdir(parents=True, exist_ok=True)
    f = CACHE / f"{t}.parquet"
    if f.exists() and time.time() - f.stat().st_mtime < TTL:
        return pd.read_parquet(f), f.stat().st_mtime, False
    try:
        raw = yf.Ticker(t).history(period="2y", interval="1d", auto_adjust=False)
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


def quote(t: str):
    df, ts, stale = load(t)
    if df.empty:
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
    }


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
class H(BaseHTTPRequestHandler):
    def send(self, code, body, ctype="application/json; charset=utf-8", headers=(), cache="no-store"):
        if not isinstance(body, bytes):
            body = json.dumps(body, ensure_ascii=False, allow_nan=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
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
        if not u.path.startswith("/api/"):
            return self.static(u.path)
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
        self.send(404, {"error": "not found"})

    def static(self, path):
        f = (STATIC / ("index.html" if path == "/" else path.lstrip("/"))).resolve()
        if not f.is_file() or STATIC.resolve() not in f.parents:
            return self.send(404, b"not found", "text/plain")
        # no-cache + Last-Modified：每次都向服务器确认，没改动就回 304，lwc.js 等不用重下
        mtime = int(f.stat().st_mtime)
        try:
            if int(parsedate_to_datetime(self.headers.get("If-Modified-Since", "")).timestamp()) >= mtime:
                self.send_response(304)
                self.end_headers()
                return
        except (TypeError, ValueError, AttributeError):
            pass
        self.send(200, f.read_bytes(), mimetypes.guess_type(f.name)[0] or "application/octet-stream",
                  headers=[("Last-Modified", formatdate(mtime, usegmt=True))], cache="no-cache")

    def log_message(self, fmt, *args):
        if "/api/" in self.path and not self.path.startswith("/api/quotes"):
            sys.stderr.write(f"{self.log_date_time_string()} {fmt % args}\n")


if __name__ == "__main__":
    print(f"打开 http://localhost:{PORT}  （监听 {HOST}，Ctrl+C 停止）")
    ThreadingHTTPServer((HOST, PORT), H).serve_forever()
