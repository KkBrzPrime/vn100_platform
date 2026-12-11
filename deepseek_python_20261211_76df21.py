"""
VN100 FINANCIAL INTELLIGENCE PLATFORM — single-file build
==========================================================

SETUP (2 files only):
  1. app.py             ← this file (save as-is)
  2. requirements.txt   ← create new file, paste exactly:

       streamlit==1.40.0
       pandas==2.2.3
       numpy==2.1.3
       plotly==5.24.1

RUN LOCAL:
  pip install -r requirements.txt
  streamlit run app.py

DEPLOY STREAMLIT CLOUD:
  push both files to GitHub → share.streamlit.io → New app → Deploy

⚠️ FINANCIAL DATA IS SYNTHETIC (deterministic per ticker for demo purposes).
   The calculation engine (ratios, P/E, P/B, FCF, growth) is REAL.
   To plug real data: replace class `DataLoader` methods with DB queries
   using the same return signatures.
"""

from __future__ import annotations

from typing import Optional

import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

# ============================================================
# SECTION 1 — DATA LAYER (replace for production)
# ============================================================

DEMO_DISCLAIMER = (
    "⚠️ **Dữ liệu demo** — Số liệu tài chính là synthetic, không phải báo cáo thật. "
    "Calculation engine là real và deterministic."
)

VN100_COMPANIES = [
    {"ticker": "VCB", "name": "Vietcombank", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "BID", "name": "BIDV", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "CTG", "name": "VietinBank", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "TCB", "name": "Techcombank", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "VPB", "name": "VPBank", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "MBB", "name": "MB Bank", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "ACB", "name": "ACB", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "STB", "name": "Sacombank", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "LPB", "name": "LPBank", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "HDB", "name": "HDBank", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "SHB", "name": "SHB", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "TPB", "name": "TPBank", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "VIB", "name": "VIB", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "MSB", "name": "MSB", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "OCB", "name": "OCB", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "EIB", "name": "Eximbank", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "SSB", "name": "SeABank", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "NAB", "name": "Nam A Bank", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "BAB", "name": "Bac A Bank", "sector": "Ngân hàng", "exchange": "HNX"},
    {"ticker": "KLB", "name": "KienlongBank", "sector": "Ngân hàng", "exchange": "HOSE"},
    {"ticker": "VHM", "name": "Vinhomes", "sector": "Bất động sản", "exchange": "HOSE"},
    {"ticker": "VIC", "name": "Vingroup", "sector": "Bất động sản", "exchange": "HOSE"},
    {"ticker": "VRE", "name": "Vincom Retail", "sector": "Bất động sản", "exchange": "HOSE"},
    {"ticker": "BCM", "name": "Becamex IDC", "sector": "Bất động sản", "exchange": "HOSE"},
    {"ticker": "KDH", "name": "Khang Dien House", "sector": "Bất động sản", "exchange": "HOSE"},
    {"ticker": "NVL", "name": "Novaland", "sector": "Bất động sản", "exchange": "HOSE"},
    {"ticker": "PDR", "name": "Phat Dat Real Estate", "sector": "Bất động sản", "exchange": "HOSE"},
    {"ticker": "DXG", "name": "Dat Xanh Group", "sector": "Bất động sản", "exchange": "HOSE"},
    {"ticker": "DIG", "name": "DIC Corp", "sector": "Bất động sản", "exchange": "HOSE"},
    {"ticker": "CEO", "name": "CEO Group", "sector": "Bất động sản", "exchange": "HNX"},
    {"ticker": "NLG", "name": "Nam Long Group", "sector": "Bất động sản", "exchange": "HOSE"},
    {"ticker": "HDG", "name": "Ha Do Group", "sector": "Bất động sản", "exchange": "HOSE"},
    {"ticker": "KBC", "name": "Kinh Bac City", "sector": "Bất động sản", "exchange": "HOSE"},
    {"ticker": "SJS", "name": "Song Da Urban", "sector": "Bất động sản", "exchange": "HNX"},
    {"ticker": "ITA", "name": "Tan Tao Investment", "sector": "Bất động sản", "exchange": "HOSE"},
    {"ticker": "HPG", "name": "Hoa Phat Group", "sector": "Thép & VLXD", "exchange": "HOSE"},
    {"ticker": "HSG", "name": "Hoa Sen Group", "sector": "Thép & VLXD", "exchange": "HOSE"},
    {"ticker": "NKG", "name": "Nam Kim Steel", "sector": "Thép & VLXD", "exchange": "HOSE"},
    {"ticker": "TLH", "name": "Tien Len Steel", "sector": "Thép & VLXD", "exchange": "HOSE"},
    {"ticker": "POM", "name": "Pomina Steel", "sector": "Thép & VLXD", "exchange": "HOSE"},
    {"ticker": "HT1", "name": "Ha Tien Cement", "sector": "Thép & VLXD", "exchange": "HOSE"},
    {"ticker": "BCC", "name": "Bim Son Cement", "sector": "Thép & VLXD", "exchange": "HNX"},
    {"ticker": "DHA", "name": "Hoa An Stone", "sector": "Thép & VLXD", "exchange": "HOSE"},
    {"ticker": "MWG", "name": "Mobile World", "sector": "Bán lẻ", "exchange": "HOSE"},
    {"ticker": "FRT", "name": "FPT Retail", "sector": "Bán lẻ", "exchange": "HOSE"},
    {"ticker": "PNJ", "name": "Phu Nhuan Jewelry", "sector": "Bán lẻ", "exchange": "HOSE"},
    {"ticker": "DGW", "name": "Digiworld", "sector": "Bán lẻ", "exchange": "HOSE"},
    {"ticker": "MSN", "name": "Masan Group", "sector": "Tiêu dùng", "exchange": "HOSE"},
    {"ticker": "VNM", "name": "Vinamilk", "sector": "Tiêu dùng", "exchange": "HOSE"},
    {"ticker": "SAB", "name": "Sabeco", "sector": "Tiêu dùng", "exchange": "HOSE"},
    {"ticker": "BHN", "name": "Hanoi Beer", "sector": "Tiêu dùng", "exchange": "HOSE"},
    {"ticker": "KDC", "name": "KIDO Group", "sector": "Tiêu dùng", "exchange": "HOSE"},
    {"ticker": "QNS", "name": "Quang Ngai Sugar", "sector": "Tiêu dùng", "exchange": "UPCOM"},
    {"ticker": "MCH", "name": "Masan Consumer", "sector": "Tiêu dùng", "exchange": "UPCOM"},
    {"ticker": "SBT", "name": "TTC Sugar", "sector": "Tiêu dùng", "exchange": "HOSE"},
    {"ticker": "FPT", "name": "FPT Corporation", "sector": "Công nghệ", "exchange": "HOSE"},
    {"ticker": "CMG", "name": "CMC Corp", "sector": "Công nghệ", "exchange": "HOSE"},
    {"ticker": "VGI", "name": "Viettel Global", "sector": "Công nghệ", "exchange": "UPCOM"},
    {"ticker": "ELC", "name": "Elcom Corp", "sector": "Công nghệ", "exchange": "HOSE"},
    {"ticker": "ITD", "name": "ITD Corp", "sector": "Công nghệ", "exchange": "HOSE"},
    {"ticker": "GAS", "name": "PV Gas", "sector": "Năng lượng", "exchange": "HOSE"},
    {"ticker": "PLX", "name": "Petrolimex", "sector": "Năng lượng", "exchange": "HOSE"},
    {"ticker": "POW", "name": "PV Power", "sector": "Năng lượng", "exchange": "HOSE"},
    {"ticker": "PVD", "name": "PV Drilling", "sector": "Năng lượng", "exchange": "HOSE"},
    {"ticker": "PVS", "name": "PV Technical Services", "sector": "Năng lượng", "exchange": "HNX"},
    {"ticker": "BSR", "name": "Binh Son Refining", "sector": "Năng lượng", "exchange": "UPCOM"},
    {"ticker": "OIL", "name": "PV Oil", "sector": "Năng lượng", "exchange": "UPCOM"},
    {"ticker": "GEX", "name": "Gelex Group", "sector": "Năng lượng", "exchange": "HOSE"},
    {"ticker": "NT2", "name": "Nhon Trach 2 Power", "sector": "Năng lượng", "exchange": "HOSE"},
    {"ticker": "GVR", "name": "Vietnam Rubber Group", "sector": "Công nghiệp", "exchange": "HOSE"},
    {"ticker": "DPR", "name": "Dong Phu Rubber", "sector": "Công nghiệp", "exchange": "HOSE"},
    {"ticker": "PHR", "name": "Phuoc Hoa Rubber", "sector": "Công nghiệp", "exchange": "HOSE"},
    {"ticker": "GMD", "name": "Gemadept", "sector": "Công nghiệp", "exchange": "HOSE"},
    {"ticker": "HAH", "name": "Hai An Transport", "sector": "Công nghiệp", "exchange": "HOSE"},
    {"ticker": "VSC", "name": "Vietnam Container Shipping", "sector": "Công nghiệp", "exchange": "HOSE"},
    {"ticker": "SGN", "name": "Saigon Ground Services", "sector": "Công nghiệp", "exchange": "HOSE"},
    {"ticker": "SCS", "name": "Saigon Cargo Service", "sector": "Công nghiệp", "exchange": "HOSE"},
    {"ticker": "PVT", "name": "PV Transport", "sector": "Công nghiệp", "exchange": "HOSE"},
    {"ticker": "SIP", "name": "Sai Gon VRG", "sector": "Công nghiệp", "exchange": "HOSE"},
    {"ticker": "VJC", "name": "Vietjet Air", "sector": "Hàng không", "exchange": "HOSE"},
    {"ticker": "HVN", "name": "Vietnam Airlines", "sector": "Hàng không", "exchange": "HOSE"},
    {"ticker": "ACV", "name": "Airports Corp of Vietnam", "sector": "Hàng không", "exchange": "UPCOM"},
    {"ticker": "AST", "name": "SATSCO", "sector": "Hàng không", "exchange": "HOSE"},
    {"ticker": "TCT", "name": "Tay Ninh Cable Car", "sector": "Hàng không", "exchange": "HOSE"},
    {"ticker": "DHG", "name": "DHG Pharma", "sector": "Dược phẩm", "exchange": "HOSE"},
    {"ticker": "IMP", "name": "Imexpharm", "sector": "Dược phẩm", "exchange": "HOSE"},
    {"ticker": "DMC", "name": "Domesco", "sector": "Dược phẩm", "exchange": "HOSE"},
    {"ticker": "TRA", "name": "Traphaco", "sector": "Dược phẩm", "exchange": "HOSE"},
    {"ticker": "DBD", "name": "Binh Dinh Pharma", "sector": "Dược phẩm", "exchange": "HOSE"},
    {"ticker": "SSI", "name": "SSI Securities", "sector": "Chứng khoán", "exchange": "HOSE"},
    {"ticker": "VCI", "name": "Vietcap", "sector": "Chứng khoán", "exchange": "HOSE"},
    {"ticker": "HCM", "name": "HSC", "sector": "Chứng khoán", "exchange": "HOSE"},
    {"ticker": "VND", "name": "VNDirect", "sector": "Chứng khoán", "exchange": "HOSE"},
    {"ticker": "BVH", "name": "Bao Viet Holdings", "sector": "Bảo hiểm", "exchange": "HOSE"},
    {"ticker": "BMI", "name": "Bao Minh Insurance", "sector": "Bảo hiểm", "exchange": "HOSE"},
    {"ticker": "PVI", "name": "PVI Holdings", "sector": "Bảo hiểm", "exchange": "HNX"},
    {"ticker": "REE", "name": "REE Corp", "sector": "Đa ngành", "exchange": "HOSE"},
    {"ticker": "HAG", "name": "Hoang Anh Gia Lai", "sector": "Nông nghiệp", "exchange": "HOSE"},
    {"ticker": "HNG", "name": "HAGL Agrico", "sector": "Nông nghiệp", "exchange": "HOSE"},
    {"ticker": "DPM", "name": "PetroVietnam Fertilizer", "sector": "Hóa chất", "exchange": "HOSE"},
    {"ticker": "DCM", "name": "PetroVietnam Cà Mau", "sector": "Hóa chất", "exchange": "HOSE"},
]


class DataLoader:
    """Demo data source. Replace with PostgreSQL-backed implementation for prod."""

    @staticmethod
    def _seed_for(ticker: str) -> int:
        return sum(ord(c) for c in ticker) * 7919

    @staticmethod
    def companies() -> pd.DataFrame:
        return pd.DataFrame(VN100_COMPANIES)

    @staticmethod
    def financials(ticker: str, years: int = 5) -> pd.DataFrame:
        rng = np.random.default_rng(DataLoader._seed_for(ticker))
        company = next((c for c in VN100_COMPANIES if c["ticker"] == ticker), None)
        if not company:
            return pd.DataFrame()

        sector = company["sector"]
        base_rev = rng.uniform(2_000, 50_000)
        base_margin = rng.uniform(0.05, 0.35)

        if sector == "Ngân hàng":
            base_rev *= 3
            base_margin = rng.uniform(0.20, 0.45)
        elif sector == "Bất động sản":
            base_margin = rng.uniform(0.15, 0.40)
        elif sector == "Thép & VLXD":
            base_margin = rng.uniform(0.03, 0.15)
        elif sector == "Bán lẻ":
            base_margin = rng.uniform(0.02, 0.08)

        rows = []
        rev = base_rev
        for i in range(years):
            year = 2025 - years + 1 + i
            rev *= (1 + rng.normal(0.10, 0.15))
            rev = max(rev, base_rev * 0.3)

            margin = max(base_margin + rng.normal(0, 0.02), 0.01)
            gross_profit = rev * margin
            opex_ratio = rng.uniform(0.10, 0.25)
            ebit = gross_profit - rev * opex_ratio
            interest = rev * rng.uniform(0.005, 0.03)
            ebt = ebit - interest
            net_income = ebt - max(ebt, 0) * 0.20

            equity = rev * rng.uniform(0.4, 0.8)
            total_assets = equity * rng.uniform(2, 8)
            total_debt = total_assets - equity * rng.uniform(1.2, 1.8)

            da = total_assets * rng.uniform(0.02, 0.06)
            capex = da * rng.uniform(0.8, 2.0)
            cfo = net_income + da - rng.uniform(-1, 1) * rev * 0.03
            shares = rev * 1_000 / rng.uniform(15, 60)

            rows.append({
                "year": year,
                "revenue": round(rev, 1),
                "gross_profit": round(gross_profit, 1),
                "ebit": round(ebit, 1),
                "interest": round(interest, 1),
                "net_income": round(net_income, 1),
                "total_assets": round(total_assets, 1),
                "equity": round(equity, 1),
                "total_debt": round(total_debt, 1),
                "depreciation": round(da, 1),
                "capex": round(capex, 1),
                "cfo": round(cfo, 1),
                "shares_outstanding": round(shares, 1),
                "eps": round(net_income * 1_000 / shares, 0) if shares else 0,
            })

        return pd.DataFrame(rows)

    @staticmethod
    def market(ticker: str) -> dict:
        rng = np.random.default_rng(DataLoader._seed_for(ticker) + 42)
        price = rng.uniform(10_000, 150_000)
        shares = rng.uniform(100, 5000) * 1_000_000
        return {
            "ticker": ticker,
            "price": round(price, 0),
            "market_cap": round(price * shares / 1e9, 1),
            "shares_outstanding": round(shares / 1e6, 1),
            "volume_avg_20d": round(rng.uniform(100_000, 5_000_000), 0),
            "week_52_high": round(price * rng.uniform(1.05, 1.35), 0),
            "week_52_low": round(price * rng.uniform(0.65, 0.95), 0),
        }


# ============================================================
# SECTION 2 — CALCULATION ENGINE (deterministic, no LLM)
# ============================================================

def _safe_div(numerator, denominator) -> Optional[float]:
    if numerator is None or denominator is None:
        return None
    try:
        if denominator == 0:
            return None
        return numerator / denominator
    except (TypeError, ZeroDivisionError):
        return None


def compute_ratios(fin: pd.DataFrame) -> pd.DataFrame:
    df = fin.copy()
    df["equity_avg"] = df["equity"].rolling(2).mean()
    df["assets_avg"] = df["total_assets"].rolling(2).mean()

    df["gross_margin"] = df.apply(lambda r: _safe_div(r["gross_profit"], r["revenue"]), axis=1)
    df["ebit_margin"] = df.apply(lambda r: _safe_div(r["ebit"], r["revenue"]), axis=1)
    df["net_margin"] = df.apply(lambda r: _safe_div(r["net_income"], r["revenue"]), axis=1)
    df["roe"] = df.apply(lambda r: _safe_div(r["net_income"], r["equity_avg"]), axis=1)
    df["roa"] = df.apply(lambda r: _safe_div(r["net_income"], r["assets_avg"]), axis=1)
    df["debt_to_equity"] = df.apply(lambda r: _safe_div(r["total_debt"], r["equity"]), axis=1)
    df["interest_coverage"] = df.apply(lambda r: _safe_div(r["ebit"], r["interest"]), axis=1)
    df["cfo_to_ni"] = df.apply(lambda r: _safe_div(r["cfo"], r["net_income"]), axis=1)
    df["fcf"] = df["cfo"] - df["capex"]
    df["revenue_growth"] = df["revenue"].pct_change()
    df["net_income_growth"] = df["net_income"].pct_change()
    df["eps_growth"] = df["eps"].pct_change()
    return df


def compute_market_ratios(fin: pd.DataFrame, market: dict) -> dict:
    out = dict(market)
    if fin.empty:
        return out
    latest = fin.iloc[-1]

    pe = _safe_div(out["price"], latest["eps"]) if latest["eps"] and latest["eps"] > 0 else None
    bvps = _safe_div(latest["equity"] * 1_000, out["shares_outstanding"])
    pb = _safe_div(out["price"], bvps) if bvps and bvps > 0 else None

    out["pe_ttm"] = round(pe, 1) if pe else None
    out["pb"] = round(pb, 2) if pb else None
    out["bvps"] = round(bvps, 0) if bvps else None
    return out


# ============================================================
# SECTION 3 — STREAMLIT UI
# ============================================================

st.set_page_config(
    page_title="VN100 Financial Intelligence",
    page_icon="📈",
    layout="wide",
    initial_sidebar_state="expanded",
)


@st.cache_data(ttl=3600)
def load_all_financials():
    companies = DataLoader.companies()
    frames = []
    for _, row in companies.iterrows():
        fin = DataLoader.financials(row["ticker"])
        if fin.empty:
            continue
        fin = compute_ratios(fin)
        fin["ticker"] = row["ticker"]
        fin["name"] = row["name"]
        fin["sector"] = row["sector"]
        frames.append(fin)
    return (pd.concat(frames, ignore_index=True) if frames else pd.DataFrame()), companies


@st.cache_data(ttl=3600)
def load_market_cached(ticker: str):
    return DataLoader.market(ticker)


# Sidebar
with st.sidebar:
    st.title("📈 VN100 FI")
    st.caption("Financial Intelligence Platform")
    st.divider()
    page = st.radio(
        "Điều hướng",
        ["🔍 Tìm kiếm", "📊 Screener", "🏢 Chi tiết", "⚖️ So sánh"],
        label_visibility="collapsed",
    )
    st.divider()
    st.caption(DEMO_DISCLAIMER)
    st.divider()
    st.caption(f"Universe: **{len(VN100_COMPANIES)} cổ phiếu**")

all_fin, companies = load_all_financials()

if all_fin.empty:
    st.error("Không load được dữ liệu. Kiểm tra `DataLoader`.")
    st.stop()


# ---------- PAGE 1: SEARCH ----------
if page == "🔍 Tìm kiếm":
    st.header("🔍 Tìm kiếm cổ phiếu VN100")
    st.caption("Tìm theo mã, tên công ty, hoặc ngành")

    col_q, col_s = st.columns([3, 1])
    with col_q:
        query = st.text_input(
            "Từ khóa",
            placeholder="VD: VCB, ngân hàng, thép, bất động sản...",
            label_visibility="collapsed",
        )
    with col_s:
        sectors = ["Tất cả ngành"] + sorted(companies["sector"].unique().tolist())
        sector_pick = st.selectbox("Ngành", sectors, label_visibility="collapsed")

    mask = pd.Series([True] * len(companies))
    if query:
        q = query.lower().strip()
        mask &= (
            companies["ticker"].str.lower().str.contains(q)
            | companies["name"].str.lower().str.contains(q)
            | companies["sector"].str.lower().str.contains(q)
        )
    if sector_pick != "Tất cả ngành":
        mask &= companies["sector"] == sector_pick

    results = companies[mask]
    st.markdown(f"**{len(results)} kết quả**")

    if results.empty:
        st.info("Không tìm thấy. Thử: VCB, ngân hàng, thép...")
    else:
        for _, row in results.iterrows():
            t = row["ticker"]
            fin_t = all_fin[all_fin["ticker"] == t]
            if fin_t.empty:
                continue
            market = load_market_cached(t)
            mr = compute_market_ratios(fin_t, market)

            with st.container(border=True):
                c1, c2, c3, c4, c5 = st.columns([1.5, 4, 2, 1.5, 1.5])
                c1.markdown(f"### {t}")
                c2.markdown(f"**{row['name']}**  \n{row['sector']} · {row['exchange']}")
                c3.metric("Giá", f"{market['price']:,.0f}đ")
                c4.metric("P/E", f"{mr['pe_ttm']}" if mr["pe_ttm"] else "N/A")
                c5.metric("P/B", f"{mr['pb']}" if mr["pb"] else "N/A")


# ---------- PAGE 2: SCREENER ----------
elif page == "📊 Screener":
    st.header("📊 Screener — Lọc cổ phiếu theo tiêu chí")

    c1, c2, c3, c4 = st.columns(4)
    with c1:
        sectors = ["Tất cả"] + sorted(companies["sector"].unique().tolist())
        f_sector = st.selectbox("Ngành", sectors)
    with c2:
        exchanges = ["Tất cả"] + sorted(companies["exchange"].unique().tolist())
        f_exchange = st.selectbox("Sàn", exchanges)
    with c3:
        f_min_cap = st.number_input("MCap tối thiểu (tỷ VND)", min_value=0, value=0, step=1000)
    with c4:
        f_max_pe = st.number_input("P/E tối đa (0 = bỏ qua)", min_value=0.0, value=0.0, step=1.0)

    rows = []
    for _, row in companies.iterrows():
        t = row["ticker"]
        fin_t = all_fin[all_fin["ticker"] == t]
        if fin_t.empty:
            continue
        latest = fin_t.iloc[-1]
        market = load_market_cached(t)
        mr = compute_market_ratios(fin_t, market)

        if f_sector != "Tất cả" and row["sector"] != f_sector:
            continue
        if f_exchange != "Tất cả" and row["exchange"] != f_exchange:
            continue
        if market["market_cap"] < f_min_cap:
            continue
        if f_max_pe > 0 and (mr["pe_ttm"] is None or mr["pe_ttm"] > f_max_pe):
            continue

        rows.append({
            "Ticker": t,
            "Tên": row["name"],
            "Ngành": row["sector"],
            "Sàn": row["exchange"],
            "Giá": market["price"],
            "MCap (tỷ)": market["market_cap"],
            "P/E": mr["pe_ttm"],
            "P/B": mr["pb"],
            "ROE (%)": round(latest["roe"] * 100, 1) if pd.notna(latest["roe"]) else None,
            "ROA (%)": round(latest["roa"] * 100, 1) if pd.notna(latest["roa"]) else None,
            "Net Margin (%)": round(latest["net_margin"] * 100, 1) if pd.notna(latest["net_margin"]) else None,
            "D/E": round(latest["debt_to_equity"], 2) if pd.notna(latest["debt_to_equity"]) else None,
            "Rev Growth (%)": round(latest["revenue_growth"] * 100, 1) if pd.notna(latest["revenue_growth"]) else None,
        })

    df_screen = pd.DataFrame(rows)
    if df_screen.empty:
        st.warning("Không có cổ phiếu nào khớp bộ lọc.")
    else:
        st.caption(f"**{len(df_screen)} cổ phiếu** — click cột để sắp xếp")
        st.dataframe(
            df_screen.sort_values("MCap (tỷ)", ascending=False),
            use_container_width=True,
            hide_index=True,
            height=600,
        )
        st.download_button(
            "📥 Tải CSV",
            df_screen.to_csv(index=False).encode("utf-8-sig"),
            file_name="vn100_screener.csv",
            mime="text/csv",
        )


# ---------- PAGE 3: DETAIL ----------
elif page == "🏢 Chi tiết":
    st.header("🏢 Phân tích chi tiết doanh nghiệp")

    tickers = companies["ticker"].tolist()
    default_ticker = st.session_state.get("selected_ticker", "VCB")
    default_idx = tickers.index(default_ticker) if default_ticker in tickers else 0

    ticker = st.selectbox(
        "Chọn cổ phiếu",
        options=tickers,
        index=default_idx,
        format_func=lambda t: f"{t} — {companies[companies['ticker'] == t]['name'].iloc[0]}",
    )
    st.session_state["selected_ticker"] = ticker

    company = companies[companies["ticker"] == ticker].iloc[0]
    fin = all_fin[all_fin["ticker"] == ticker].copy()
    market = load_market_cached(ticker)
    mr = compute_market_ratios(fin, market)
    latest = fin.iloc[-1]

    st.markdown(f"## {ticker} — {company['name']}")
    st.caption(f"{company['sector']} · {company['exchange']}")

    c1, c2, c3, c4, c5, c6 = st.columns(6)
    c1.metric("Giá", f"{market['price']:,.0f}đ")
    c2.metric("Market Cap", f"{market['market_cap']:,.0f} tỷ")
    c3.metric("P/E TTM", f"{mr['pe_ttm']}" if mr["pe_ttm"] else "N/A")
    c4.metric("P/B", f"{mr['pb']}" if mr["pb"] else "N/A")
    c5.metric("ROE", f"{latest['roe'] * 100:.1f}%" if pd.notna(latest["roe"]) else "N/A")
    c6.metric("D/E", f"{latest['debt_to_equity']:.2f}" if pd.notna(latest["debt_to_equity"]) else "N/A")

    st.divider()

    tab1, tab2, tab3, tab4 = st.tabs(
        ["📈 Doanh thu & LN", "💰 Hiệu quả", "🏦 Cân đối", "💵 Dòng tiền"]
    )

    with tab1:
        fig = go.Figure()
        fig.add_bar(x=fin["year"], y=fin["revenue"], name="Doanh thu", marker_color="#3b82f6")
        fig.add_bar(x=fin["year"], y=fin["net_income"], name="LNST", marker_color="#10b981")
        fig.update_layout(barmode="group", height=400, title="Doanh thu & LNST (tỷ VND)")
        st.plotly_chart(fig, use_container_width=True)

        fig2 = px.line(
            fin, x="year", y=["revenue_growth", "net_income_growth"],
            markers=True, title="Tăng trưởng (%)",
        )
        fig2.update_yaxes(tickformat=".1%")
        fig2.update_layout(height=350)
        st.plotly_chart(fig2, use_container_width=True)

    with tab2:
        fig = go.Figure()
        for metric, color, label in [
            ("roe", "#ef4444", "ROE"),
            ("roa", "#f59e0b", "ROA"),
            ("net_margin", "#8b5cf6", "Net Margin"),
            ("gross_margin", "#06b6d4", "Gross Margin"),
        ]:
            fig.add_trace(go.Scatter(
                x=fin["year"], y=fin[metric] * 100,
                mode="lines+markers", name=label, line=dict(color=color),
            ))
        fig.update_layout(height=400, title="Hiệu quả sinh lời (%)", yaxis_title="%")
        st.plotly_chart(fig, use_container_width=True)

    with tab3:
        fig = go.Figure()
        fig.add_bar(x=fin["year"], y=fin["total_assets"], name="Tổng tài sản", marker_color="#3b82f6")
        fig.add_bar(x=fin["year"], y=fin["equity"], name="Vốn chủ", marker_color="#10b981")
        fig.add_bar(x=fin["year"], y=fin["total_debt"], name="Nợ", marker_color="#ef4444")
        fig.update_layout(barmode="group", height=400, title="Cơ cấu vốn (tỷ VND)")
        st.plotly_chart(fig, use_container_width=True)

        fig2 = px.line(fin, x="year", y="debt_to_equity", markers=True, title="D/E Ratio")
        fig2.update_layout(height=300)
        st.plotly_chart(fig2, use_container_width=True)

    with tab4:
        fig = go.Figure()
        fig.add_bar(x=fin["year"], y=fin["cfo"], name="CFO", marker_color="#10b981")
        fig.add_bar(x=fin["year"], y=fin["capex"], name="CAPEX", marker_color="#ef4444")
        fig.add_trace(go.Scatter(
            x=fin["year"], y=fin["fcf"], mode="lines+markers",
            name="FCF", line=dict(color="#3b82f6", width=3),
        ))
        fig.update_layout(height=400, title="Dòng tiền (tỷ VND)")
        st.plotly_chart(fig, use_container_width=True)

        fig2 = px.bar(
            fin, x="year", y="cfo_to_ni",
            title="Chất lượng lợi nhuận: CFO / Net Income (nên > 1.0)",
            color="cfo_to_ni", color_continuous_scale="RdYlGn", color_continuous_midpoint=1.0,
        )
        fig2.add_hline(y=1.0, line_dash="dash", line_color="black", annotation_text="Ngưỡng 1.0")
        fig2.update_layout(height=350)
        st.plotly_chart(fig2, use_container_width=True)

    st.divider()
    st.subheader("📋 Bảng số liệu chi tiết")
    display = fin[[
        "year", "revenue", "gross_profit", "ebit", "net_income",
        "total_assets", "equity", "total_debt", "cfo", "fcf", "eps",
        "roe", "roa", "net_margin", "debt_to_equity",
    ]].copy()
    for col in ["roe", "roa", "net_margin"]:
        display[col] = (display[col] * 100).round(1)
    display.columns = [
        "Năm", "Doanh thu", "LN gộp", "EBIT", "LNST",
        "Tổng TS", "Vốn CSH", "Nợ", "CFO", "FCF", "EPS",
        "ROE (%)", "ROA (%)", "Net Margin (%)", "D/E",
    ]
    st.dataframe(display, use_container_width=True, hide_index=True)


# ---------- PAGE 4: COMPARE ----------
elif page == "⚖️ So sánh":
    st.header("⚖️ So sánh cổ phiếu")

    tickers_all = companies["ticker"].tolist()
    default = [t for t in ["VCB", "BID", "CTG"] if t in tickers_all]
    picked = st.multiselect(
        "Chọn 2–5 cổ phiếu",
        options=tickers_all,
        default=default,
        max_selections=5,
    )

    if len(picked) < 2:
        st.info("Chọn ít nhất 2 cổ phiếu để so sánh.")
    else:
        rows = []
        for t in picked:
            fin_t = all_fin[all_fin["ticker"] == t]
            if fin_t.empty:
                continue
            market = load_market_cached(t)
            mr = compute_market_ratios(fin_t, market)
            latest = fin_t.iloc[-1]
            rows.append({
                "Ticker": t,
                "Tên": companies[companies["ticker"] == t]["name"].iloc[0],
                "Ngành": companies[companies["ticker"] == t]["sector"].iloc[0],
                "Giá": market["price"],
                "MCap (tỷ)": market["market_cap"],
                "P/E": mr["pe_ttm"],
                "P/B": mr["pb"],
                "ROE (%)": round(latest["roe"] * 100, 1) if pd.notna(latest["roe"]) else None,
                "Net Margin (%)": round(latest["net_margin"] * 100, 1) if pd.notna(latest["net_margin"]) else None,
                "D/E": round(latest["debt_to_equity"], 2) if pd.notna(latest["debt_to_equity"]) else None,
                "Rev Growth (%)": round(latest["revenue_growth"] * 100, 1) if pd.notna(latest["revenue_growth"]) else None,
            })
        df = pd.DataFrame(rows)
        st.dataframe(df, use_container_width=True, hide_index=True)

        st.subheader("📊 So sánh đa chiều")
        metrics = ["P/E", "P/B", "ROE (%)", "Net Margin (%)", "Rev Growth (%)"]
        fig = go.Figure()
        for _, row in df.iterrows():
            values = [row[m] if pd.notna(row[m]) else 0 for m in metrics]
            fig.add_trace(go.Scatterpolar(
                r=values, theta=metrics, fill="toself", name=row["Ticker"],
            ))
        fig.update_layout(height=450, polar=dict(radialaxis=dict(visible=True)))
        st.plotly_chart(fig, use_container_width=True)

        st.subheader("📈 Xu hướng doanh thu 5 năm")
        fig2 = go.Figure()
        for t in picked:
            fin_t = all_fin[all_fin["ticker"] == t]
            fig2.add_trace(go.Scatter(
                x=fin_t["year"], y=fin_t["revenue"], mode="lines+markers", name=t,
            ))
        fig2.update_layout(height=400, yaxis_title="Doanh thu (tỷ VND)")
        st.plotly_chart(fig2, use_container_width=True)

        st.subheader("📉 So sánh ROE")
        fig3 = go.Figure()
        for t in picked:
            fin_t = all_fin[all_fin["ticker"] == t]
            fig3.add_trace(go.Bar(x=fin_t["year"], y=fin_t["roe"] * 100, name=t))
        fig3.update_layout(barmode="group", height=400, yaxis_title="ROE (%)")
        st.plotly_chart(fig3, use_container_width=True)


# Footer
st.divider()
st.caption(
    "VN100 Financial Intelligence Platform · Prototype v0.1 · "
    "Demo data only · Deterministic calculation engine"
)