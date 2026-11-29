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
httpd.shutdown()
print("noindex ok")
