"""后端自检（不联网、不起服务）：.venv/bin/python test_server.py"""
import gzip
import threading
import time

import server

# load()：同一只股票并发只拉一次
calls = []


def fake_load(t):
    calls.append(t)
    time.sleep(0.2)
    return t


server._load = fake_load
ts = [threading.Thread(target=server.load, args=("AAA",)) for _ in range(3)] + [threading.Thread(target=server.load, args=("BBB",))]
[t.start() for t in ts]
[t.join() for t in ts]
assert sorted(calls) == ["AAA", "AAA", "AAA", "BBB"]  # 串行等锁（真实 _load 第二次会命中 5 分钟缓存）
assert server._TLOCKS["AAA"] is not server._TLOCKS["BBB"]

# detail()：单项失败为 null，至少有 quote 或 hist
def boom(t):
    raise RuntimeError("x")


server.quote = lambda t: {"sym": t, "price": 1}
server.history = boom
server.fundamentals = lambda t: None
d = server.detail("QQQ")
assert d["quote"] and d["hist"] is None and d["info"] is None and [m["sym"] for m in d["mkt"]] == ["VOO"]
server.quote = boom
assert server.detail("NVDA") is None

# 静态文件：gzip 结果按 mtime 缓存，可还原
f = server.STATIC / "app.js"
a = server.static_file(f)
assert server.static_file(f) is a and a[2] and gzip.decompress(a[2]) == a[1] and a[3].startswith('W/"')
# 静态文件头：sw.js 必须能随时更新、允许根作用域；index.html no-cache（304 走 ETag）
ct, cc, extra = server.file_meta(server.STATIC / "sw.js")
assert ct.startswith("application/javascript") and cc == "no-cache" and ("Service-Worker-Allowed", "/") in extra
assert server.file_meta(server.STATIC / "index.html")[:2] == ("text/html", "no-cache")
assert server.file_meta(server.STATIC / "lwc.js")[1].startswith("public, max-age=")
assert server.file_meta(server.STATIC / "app.js")[2] == []
print("server ok")

# peek_quote：没有本地 parquet 时不触发 load（也就不会去 Yahoo）
import tempfile
from pathlib import Path as _P
_old_cache = server.CACHE
server.CACHE = _P(tempfile.mkdtemp())
_loads = []
_orig_load = server.load
server.load = lambda t: (_loads.append(t), (_orig_load(t) if False else None))[1] if False else (_loads.append(t) or None)
try:
    assert server.peek_quote("NOSUCHSYM") is None
    assert _loads == []
finally:
    server.load = _orig_load
    server.CACHE = _old_cache

# home_board：只用 peek_quote / news 的已有数据，涨跌分离、不编造
_orig_peek, _orig_news = server.peek_quote, server.news
def _pk(t):
    table = {
        "QQQ": {"sym": "QQQ", "name": "Invesco QQQ", "date": "2026-11-27", "price": 650.0, "pct": 2.6, "spark": [1, 2, 3]},
        "AAPL": {"sym": "AAPL", "name": "Apple", "date": "2026-11-27", "price": 270.0, "pct": 1.2, "chg": 3.0, "spark": [1, 2, 3, 4]},
        "MSFT": {"sym": "MSFT", "name": "Microsoft", "date": "2026-11-27", "price": 490.0, "pct": 0.5, "spark": [4, 5]},
        "NVDA": {"sym": "NVDA", "name": "NVIDIA", "date": "2026-11-27", "price": 150.0, "pct": 0.8, "spark": [8, 9]},
        "TSLA": {"sym": "TSLA", "name": "Tesla", "date": "2026-11-27", "price": 400.0, "pct": -2.1, "spark": [3, 2]},
        "XOM": {"sym": "XOM", "name": "Exxon", "date": "2026-11-27", "price": 110.0, "pct": -3.4, "spark": []},
        "OLD": {"sym": "OLD", "name": "Stale", "date": "2026-11-26", "price": 1.0, "pct": 9.9, "spark": []},
    }
    return table.get(t)
server.peek_quote = _pk
server.news = lambda t: [{"t": f"Headline {t}", "u": f"https://example.com/{t}", "p": "Yahoo", "ts": "2026-11-27T12:00:00Z"}] if t in ("QQQ", "VOO") else []
# memo 可能有旧值
server._MEM.pop("home_board", None)
b = server.home_board()
assert b["date"] == "2026-11-27" and b["n"] >= 4
assert b["up"][0]["s"] == "AAPL" and b["up"][0]["pct"] == 1.2
assert all(x["pct"] > 0 for x in b["up"]) and all(x["pct"] < 0 for x in b["down"])
assert b["down"][0]["pct"] <= b["down"][-1]["pct"]  # 跌幅从大到小（更负在前）
assert "OLD" not in [x["s"] for x in b["up"] + b["down"]]  # 不同交易日不进榜
assert [x["s"] for x in b["mag7"]] == ["AAPL", "MSFT", "NVDA", "TSLA"]
assert len(b["news"]) == 2 and b["news"][0]["u"].startswith("https://")
server.peek_quote, server.news = _orig_peek, _orig_news
server._MEM.pop("home_board", None)
print("board ok")

# 防收录：所有响应带 X-Robots-Tag；/robots.txt 禁止抓取（不联网）
import http.client
from http.server import ThreadingHTTPServer

http_ready = threading.Event()
httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.H)
threading.Thread(target=lambda: (http_ready.set(), httpd.serve_forever()), daemon=True).start()
http_ready.wait(2)
host, port = httpd.server_address


def http_get(path, headers=None, method="GET"):
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    conn.request(method, path, headers=headers or {})
    resp = conn.getresponse()
    body = resp.read()
    hdrs = dict(resp.getheaders())
    conn.close()
    return resp.status, hdrs, body


st, hdrs, body = http_get("/")
assert st == 200 and hdrs.get("X-Robots-Tag") == "noindex, nofollow"
assert b'name="robots" content="noindex, nofollow"' in body
st, hdrs, body = http_get("/robots.txt")
assert st == 200 and hdrs.get("X-Robots-Tag") == "noindex, nofollow"
assert hdrs.get("Content-Type", "").startswith("text/plain")
assert body == b"User-agent: *\nDisallow: /\n"
st, hdrs, _ = http_get("/app.js")
etag = hdrs.get("ETag")
assert st == 200 and etag and hdrs.get("X-Robots-Tag") == "noindex, nofollow"
st, hdrs, body = http_get("/app.js", headers={"If-None-Match": etag})
assert st == 304 and hdrs.get("X-Robots-Tag") == "noindex, nofollow" and body == b""
st, hdrs, _ = http_get("/api/not-a-real-endpoint")
assert st == 404 and hdrs.get("X-Robots-Tag") == "noindex, nofollow"

# /api/board 形态；index.html 的 favicon 带 ?v=
import json as _json
_orig_board = server.home_board
server.home_board = lambda: {"date": "2026-11-27", "n": 2, "up": [{"s": "AAPL", "n": "Apple", "price": 1, "pct": 1}], "down": [], "mag7": [], "news": []}
st, hdrs, body = http_get("/api/board")
assert st == 200 and hdrs.get("X-Robots-Tag") == "noindex, nofollow"
jb = _json.loads(body)
assert jb["date"] == "2026-11-27" and jb["up"][0]["s"] == "AAPL"
server.home_board = _orig_board
st, hdrs, body = http_get("/")
assert st == 200 and b'href="/favicon.svg?v=' in body and b'href="/apple-touch-icon.png?v=' in body
print("board http ok")

# /api/health：廉价保活，不触发行情
st, hdrs, body = http_get("/api/health")
assert st == 200 and hdrs.get("X-Robots-Tag") == "noindex, nofollow"
hj = _json.loads(body)
assert hj.get("ok") is True and isinstance(hj.get("ts"), int)
print("health ok")

# secavg 只用 peek_quote，不走 quote()/yfinance
_calls = []
_orig_quote, _orig_peek = server.quote, server.peek_quote
server._MEM.pop(("secavg",), None)

def _q(t):
    _calls.append(("quote", t))
    return {"sym": t, "pct": 1, "date": "2026-11-27"}

def _pk(t):
    _calls.append(("peek", t))
    if t == "NOSUCH":
        return None
    return {"sym": t, "pct": 1.0, "date": "2026-11-27"}

server.quote, server.peek_quote = _q, _pk
d = server.secavg()
server.quote, server.peek_quote = _orig_quote, _orig_peek
server._MEM.pop(("secavg",), None)
assert d and d.get("date") == "2026-11-27" and d.get("avgs")
assert not any(k == "quote" for k, _ in _calls), _calls[:5]
assert any(k == "peek" for k, _ in _calls)
print("secavg peek only ok")

# 残缺结果只短缓存：先只给科技，再给全部，把缓存时间拨回 16 秒前，应重算齐
import json as _json2
_secs = _json2.loads((server.STATIC / "sectors.json").read_text())["sectors"]
_tech = {x["s"] for x in next(s["list"] for s in _secs if s["k"] == "tech")}
server._MEM.pop(("secavg",), None)
_orig_peek2 = server.peek_quote

def _pk_tech_only(t):
    if t == "QQQ" or t in _tech:
        return {"sym": t, "pct": 1.0, "date": "2026-11-27"}
    return None

server.peek_quote = _pk_tech_only
d1 = server.secavg()
assert d1 and len(d1.get("avgs") or {}) == 1 and "tech" in d1["avgs"]
# 拨回时间，模拟 16 秒后预热已补齐
ts, payload = server._MEM[("secavg",)]
server._MEM[("secavg",)] = (ts - 16, payload)
server.peek_quote = lambda t: {"sym": t, "pct": 1.0, "date": "2026-11-27"}
d2 = server.secavg()
server.peek_quote = _orig_peek2
server._MEM.pop(("secavg",), None)
assert d2 and len(d2.get("avgs") or {}) == len(_secs), d2
print("secavg partial memo ok")

httpd.shutdown()
print("noindex ok")
