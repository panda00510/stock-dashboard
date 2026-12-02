"""指标计算（纯函数，无界面依赖，test_calc.py 覆盖）。"""
import pandas as pd


def fill_today(df: pd.DataFrame, px, o=None, h=None, l=None) -> pd.DataFrame:
    """交易时段 Yahoo 日线的当天一行 OHLC 全是 NaN（只有成交量），clean() 会把它丢掉，
    页面就一直停在上一交易日。用实时价（fast_info）补上最后一行；缺开/高/低时用现价代替。"""
    if df.empty or px is None or pd.isna(px) or pd.notna(df["Close"].iloc[-1]):
        return df
    df = df.copy()
    i = df.index[-1]
    df.loc[i, "Close"] = px
    if "Adj Close" in df:
        df.loc[i, "Adj Close"] = px
    df.loc[i, "Open"] = o if o and pd.notna(o) else px
    df.loc[i, "High"] = max(px, h) if h and pd.notna(h) else px
    df.loc[i, "Low"] = min(px, l) if l and pd.notna(l) else px
    return df


def clean(df: pd.DataFrame) -> pd.DataFrame:
    """丢掉 OHLC 全 NaN 的未完成 K 线；日期去时区（美股交易日，不换算）。"""
    df = df.dropna(subset=["Close"]).copy()
    df.index = pd.DatetimeIndex(df.index).tz_localize(None).normalize()
    return df


def rsi_series(close: pd.Series, n: int = 14) -> pd.Series:
    """Wilder 平滑 RSI 序列；只涨不跌时为 100。"""
    d = close.diff()
    up = d.clip(lower=0).ewm(alpha=1 / n, adjust=False).mean()
    dn = (-d.clip(upper=0)).ewm(alpha=1 / n, adjust=False).mean()
    return (100 - 100 / (1 + up / dn)).where(dn != 0, 100.0)


def rsi(close: pd.Series, n: int = 14) -> float:
    """Wilder 平滑 RSI，返回最后一个值。"""
    return float(rsi_series(close, n).iloc[-1])


def macd(close: pd.Series, fast=12, slow=26, sig=9):
    """返回 (DIF, DEA, 柱)，柱 = DIF − DEA（不乘 2，和 TradingView 一致）。"""
    dif = close.ewm(span=fast, adjust=False).mean() - close.ewm(span=slow, adjust=False).mean()
    dea = dif.ewm(span=sig, adjust=False).mean()
    return dif, dea, dif - dea


def pos52(close: float, lo: float, hi: float) -> float:
    """现价在 52 周区间中的位置，0=最低，100=最高。"""
    return 50.0 if hi == lo else (close - lo) / (hi - lo) * 100


def add_cols(df: pd.DataFrame) -> pd.DataFrame:
    """在完整历史上算涨跌、振幅、均线（先算再截取区间，保证首行有前收和预热）。"""
    o = df.copy()
    prev = o["Close"].shift(1)
    o["涨跌额"] = o["Close"] - prev
    o["涨跌幅%"] = o["涨跌额"] / prev * 100
    o["振幅%"] = (o["High"] - o["Low"]) / prev * 100
    o["成交额"] = o["Volume"] * o["Close"]
    for n in (5, 20, 50):
        o[f"MA{n}"] = o["Close"].rolling(n).mean()
    o["相对MA20%"] = (o["Close"] - o["MA20"]) / o["MA20"] * 100
    return o


def buy_zone(df: pd.DataFrame):
    """建议买入区（只用真实日线，纯规则，不是预测）。

    需要至少 60 个交易日的收盘价，否则返回 None（界面显示「数据不足」，不编造数字）。

    公式：
    - 50 日均线 = 最近 50 个交易日收盘价的算术平均
    - 20 日最低价 = 最近 20 个交易日最低价（Low）的最小值
    - 买入区间 = [min(50日均线, 20日最低价), max(50日均线, 20日最低价)]
      把中期均线（趋势/成本参照）和近月低点（近期支撑）之间视为合理接回区间
    - 止损价 = 买入区下限 × 0.94（比下限低 6%）

    返回 {lo, hi, stop, ma50, low20, stop_pct}，价格保留 2 位小数；stop_pct 固定为 6。
    """
    min_bars, stop_pct = 60, 6
    if df is None or "Close" not in getattr(df, "columns", []):
        return None
    c = df["Close"].dropna()
    if len(c) < min_bars:
        return None
    lows = df["Low"].dropna() if "Low" in df.columns else None
    if lows is None or len(lows) < 20:
        return None
    ma50 = float(c.tail(50).mean())
    low20 = float(lows.tail(20).min())
    if not (ma50 > 0 and low20 > 0) or pd.isna(ma50) or pd.isna(low20):
        return None
    lo, hi = (low20, ma50) if low20 <= ma50 else (ma50, low20)
    stop = lo * (1 - stop_pct / 100)
    r = lambda x: round(float(x), 2)
    return {"lo": r(lo), "hi": r(hi), "stop": r(stop), "ma50": r(ma50), "low20": r(low20), "stop_pct": stop_pct}
