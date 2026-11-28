"""刷新板块排行榜名单：python tools/refresh_sectors.py
从下面的大市值候选池里，用 yfinance 查市值和板块，每个板块取市值前 20，写入 static/sectors.json。
前端只读这个静态文件（行情再走 /api/quotes），所以名单需要偶尔重跑一次（建议每季度）。
"""
import json
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import yfinance as yf

POOL = """
AAPL MSFT NVDA AVGO ORCL CRM AMD CSCO ADBE IBM QCOM TXN INTU NOW AMAT MU ANET LRCX KLAC ADI PANW SNPS CDNS CRWD
PLTR INTC APH MSI FTNT ADSK ROP NXPI MCHP WDAY DELL HPQ HPE ANSS TEL GLW SMCI NTAP STX WDC FICO TYL PTC GDDY
LLY JNJ ABBV UNH MRK TMO ABT ISRG AMGN DHR PFE BSX SYK GILD VRTX MDT BMY ELV CI REGN ZTS CVS HCA MCK BDX
EW IDXX A IQV RMD HUM COR GEHC DXCM MTD ALGN BIIB ILMN
BRK-B JPM V MA BAC WFC GS MS AXP C SCHW BLK SPGI PGR CB MMC FI COF USB PNC TFC BX KKR CME ICE AON MCO
AJG TRV AFL MET PRU ALL AIG BK COIN APO HOOD MSCI NDAQ DFS STT FITB
AMZN TSLA HD MCD BKNG LOW TJX NKE SBUX ORLY CMG MAR HLT GM F ABNB ROST AZO YUM DHI LEN RCL EBAY LULU DRI
ULTA TSCO POOL BBY CCL NCLH EXPE DPZ GRMN LVS MGM WYNN APTV
WMT COST PG KO PEP PM MDLZ MO CL TGT KMB KR GIS STZ SYY KDP HSY MNST EL CHD CLX ADM TSN KHC HRL MKC
XOM CVX COP EOG SLB WMB PSX MPC OKE VLO KMI OXY HES BKR FANG DVN CTRA TRGP HAL EQT APA
GE CAT RTX UNP HON DE BA LMT UPS ETN ADP WM GD NOC ITW EMR PH TT MMM CSX NSC FDX CARR JCI PCAR CTAS CPRT
URI PWR AXON ODFL FAST CMI LHX GWW OTIS VRSK RSG TDG HWM WAB
LIN SHW APD ECL FCX NEM CTVA DD DOW NUE MLM VMC PPG STLD IFF ALB LYB MOS CF
NEE SO DUK CEG SRE AEP D EXC XEL PEG ED WEC VST PCG ETR DTE AEE FE PPL CNP ES
PLD AMT EQIX WELL SPG PSA O DLR CCI VICI CBRE AVB EXR EQR IRM SBAC INVH ARE
GOOGL META NFLX TMUS DIS CMCSA VZ T CHTR EA TTWO WBD OMC LYV IPG MTCH FOXA NWSA PARA
TKO PINS SNAP RBLX ROKU NYT WMG TTD APP Z SATS LBRDK FWONK
TPL EXE OVV CHRD AR RRC DINO LNG WES ET EPD MPLX PBA NFG
AVY BALL PKG AMCR SW RS CE EMN IP FMC
VTR WY MAA ESS KIM UDR HST REG CPT DOC FRT
BNY FISV MRSH SYF AMP RJF NTRS CBOE
""".split()
SECTORS = {  # 雅虎板块名 → (键, 中文名)
    "Technology": ("tech", "科技"), "Healthcare": ("health", "医疗保健"), "Financial Services": ("fin", "金融"),
    "Consumer Cyclical": ("disc", "可选消费"), "Consumer Defensive": ("staples", "必需消费"), "Energy": ("energy", "能源"),
    "Industrials": ("ind", "工业"), "Basic Materials": ("mat", "原材料"), "Utilities": ("util", "公用事业"),
    "Real Estate": ("re", "房地产"), "Communication Services": ("comm", "通信服务"),
}


def info(t):
    for _ in range(3):
        try:
            i = yf.Ticker(t).info
            if i.get("marketCap"):
                return t, i
        except Exception:
            time.sleep(1)
    return t, None


def main():
    out = {k: [] for k, _ in SECTORS.values()}
    with ThreadPoolExecutor(8) as ex:
        res = list(ex.map(info, dict.fromkeys(POOL)))
    miss = [t for t, i in res if not i]
    for t, i in res:
        if i and i.get("sector") in SECTORS:
            out[SECTORS[i["sector"]][0]].append(
                {"s": t, "n": i.get("shortName") or t, "mc": round(i["marketCap"] / 1e9, 1)})
    secs = []
    for yname, (k, cn) in SECTORS.items():
        top = sorted(out[k], key=lambda x: -x["mc"])[:20]
        secs.append({"k": k, "cn": cn, "en": yname, "list": top})
    data = {"updated": time.strftime("%Y-%m-%d"), "note": "市值单位：十亿美元，来自 yfinance 快照", "sectors": secs}
    p = Path(__file__).resolve().parent.parent / "static" / "sectors.json"
    p.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    print("写入", p, "；没查到:", miss)
    for s in secs:
        print(s["cn"], len(s["list"]), [x["s"] for x in s["list"]])


if __name__ == "__main__":
    main()
