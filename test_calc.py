"""指标计算自检：python test_calc.py"""
import numpy as np
import pandas as pd

from calc import add_cols, buy_zone, clean, fill_today, macd, pos52, rsi, rsi_series


def close(a, b):
    assert abs(a - b) < 1e-9, (a, b)


idx = pd.date_range("2026-01-05", periods=4, tz="America/New_York")
raw = pd.DataFrame({
    "Open": [10, 10.5, 11, np.nan], "High": [11, 12, 12.1, np.nan], "Low": [9, 10, 10.5, np.nan],
    "Close": [10, 11, 12, np.nan], "Volume": [100, 200, 300, np.nan]}, index=idx)
df = clean(raw)
assert len(df) == 3 and df.index.tz is None  # NaN 行被丢弃、日期无时区
assert str(df.index[0].date()) == "2026-01-05"  # 不做时区换算
o = add_cols(df)
close(o["涨跌额"].iloc[1], 1)
close(o["涨跌幅%"].iloc[1], 10)
close(o["振幅%"].iloc[1], (12 - 10) / 10 * 100)  # (高-低)/前收
close(o["振幅%"].iloc[2], (12.1 - 10.5) / 11 * 100)
close(o["成交额"].iloc[1], 200 * 11)
assert np.isnan(o["涨跌幅%"].iloc[0])

# MA 与相对 MA20：20 天等差数列
s = pd.DataFrame({"Open": 1., "High": 1., "Low": 1., "Close": np.arange(1., 21.), "Volume": 1.},
                 index=pd.date_range("2026-01-01", periods=20))
m = add_cols(s)
close(m["MA5"].iloc[-1], 18)
close(m["MA20"].iloc[-1], 10.5)
close(m["相对MA20%"].iloc[-1], (20 - 10.5) / 10.5 * 100)
assert np.isnan(m["MA50"].iloc[-1])

# RSI：单边上涨=100；手算 n=2 序列 10,11,10,12
assert rsi(pd.Series(np.arange(20.))) == 100.0
c = pd.Series([10., 11., 10., 12.])
u, d = 1.0, 0.0  # 涨跌幅 +1,-1,+2；alpha=0.5 递推，首值作种子
for x in (-1, 2):
    u, d = (u + max(x, 0)) / 2, (d + max(-x, 0)) / 2
close(rsi(c, 2), 100 - 100 / (1 + u / d))
assert rsi_series(c, 2).iloc[1] == 100.0  # 首日只涨不跌

# MACD：常数序列全 0；单步跳升后 DIF>0、柱>0
dif, dea, hist = macd(pd.Series([5.] * 40))
assert abs(dif).max() < 1e-12 and abs(hist).max() < 1e-12
dif, dea, hist = macd(pd.Series([5.] * 30 + [6.] * 3))
assert dif.iloc[-1] > 0 and hist.iloc[-1] > 0
close(hist.iloc[-1], dif.iloc[-1] - dea.iloc[-1])

close(pos52(15, 10, 20), 50)
close(pos52(20, 10, 20), 100)
close(pos52(7, 7, 7), 50)

# 建议买入区：至少 60 个交易日；区间 = min(MA50, 20日低) ~ max(...)；止损 = 下限 × 0.94
n = 80
up = pd.DataFrame({"Close": np.linspace(100, 160, n), "Low": np.linspace(99, 158, n)})
b = buy_zone(up)
ma = float(up["Close"].tail(50).mean())
low = float(up["Low"].tail(20).min())
lo, hi = (low, ma) if low <= ma else (ma, low)
assert b["ma50"] == round(ma, 2) and b["low20"] == round(low, 2)
assert b["lo"] == round(lo, 2) and b["hi"] == round(hi, 2)
assert b["stop"] == round(lo * 0.94, 2) and b["stop_pct"] == 6 and b["stop"] < b["lo"] <= b["hi"]
# 下跌序列：20 日低通常低于 50 日均线
dn = pd.DataFrame({"Close": np.linspace(160, 100, n), "Low": np.linspace(158, 98, n)})
b = buy_zone(dn)
ma = float(dn["Close"].tail(50).mean())
low = float(dn["Low"].tail(20).min())
assert b["lo"] == round(low, 2) and b["hi"] == round(ma, 2) and b["stop"] == round(low * 0.94, 2)
# 刚好 60 根可以算，59 根不够；缺列或空表不编造
ok60 = pd.DataFrame({"Close": np.linspace(10, 69, 60), "Low": np.linspace(9, 68, 60)})
assert buy_zone(ok60) is not None
assert buy_zone(ok60.head(59)) is None
assert buy_zone(pd.DataFrame({"Close": np.arange(80.)})) is None  # 没有 Low
assert buy_zone(pd.DataFrame()) is None and buy_zone(None) is None

# 公开接口防滥用：代码白名单正则 + 每 IP 限流
# 盘中当天一行 OHLC 为空：用实时价补上，不再停在昨收
nan = float("nan")
raw = pd.DataFrame({"Open": [10., nan], "High": [11., nan], "Low": [9., nan], "Close": [10., nan], "Volume": [100, 50]},
                   index=pd.to_datetime(["2026-11-27", "2026-11-30"]))
f = fill_today(raw, 12.0, 10.5, 12.5, 10.2)
assert list(f.loc["2026-11-30", ["Open", "High", "Low", "Close"]]) == [10.5, 12.5, 10.2, 12.0]
assert f.loc["2026-11-30", "Volume"] == 50 and pd.isna(raw["Close"].iloc[-1])  # 不改原表
f = fill_today(raw, 12.0)  # 开高低缺失时用现价
assert list(f.iloc[-1][["Open", "High", "Low", "Close"]]) == [12.0] * 4
close(add_cols(clean(f))["涨跌幅%"].iloc[-1], 20)
assert fill_today(raw.iloc[:1], 99.0).equals(raw.iloc[:1])  # 最后一行完整时不动
assert len(clean(fill_today(raw, None))) == 1               # 拿不到实时价：照旧丢掉

import server
from server import RATE, SYM, allow
for ok in ("NVDA", "BRK-B", "BRK.B", "^VIX", "EURUSD=X", "SPCX"):
    assert SYM.match(ok), ok
for bad in ("", "nvda", "http://x.com", "../etc", "A B", "NVDA,QQQ", "A" * 13, "^", "-X"):
    assert not SYM.match(bad), bad
t = 1_000_000 * 60
assert all(allow("1.1.1.1", t) for _ in range(RATE))
assert not allow("1.1.1.1", t + 30)       # 同一分钟第 61 次被拒
assert allow("2.2.2.2", t + 30)           # 别的 IP 不受影响
assert allow("1.1.1.1", t + 60)           # 下一分钟恢复
assert not hasattr(server, "clean_user")  # 服务端不再存任何用户数据
print("test_calc OK")
