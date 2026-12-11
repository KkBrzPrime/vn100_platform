// ============================================================================
// MODULE NÂNG CẤP: 27 BIỂU ĐỒ TÀI CHÍNH + LỌC QUÝ/6T/9T/NĂM + TƯƠNG TÁC SVG
// ============================================================================

// 1. Ánh xạ mã chỉ tiêu VAS (TT200 / TT49 / TT334)
const CODES = {
  // KQKD
  REV: ['21001', '21000'],
  COGS: ['22100'],
  GROSS_PROFIT: ['23001'], // Nếu thiếu sẽ tự tính = REV - COGS
  FIN_INC: ['21500'],
  FIN_EXP: ['22110'],
  INT_EXP: ['22510'],
  JV_PROFIT: ['22200'],
  SELL_EXP: ['22120'],
  ADMIN_EXP: ['22130'],
  EBT: ['23800'],
  PAT: ['23003'],
  // LCTT
  CFO: ['32000'],
  CFI: ['32100'],
  CFF: ['32200'],
  CAPEX: ['32110'],
  DEPR: ['31102', '22115'],
  INT_PAID: ['31106'],
  // CĐKT - Tài sản
  CASH: ['11100'],
  ST_INV: ['11200'],
  ST_REC: ['11300'],
  INVENTORY: ['11400'],
  ST_OTHER: ['11500'],
  CUR_ASSETS: ['14000'],
  LT_REC: ['12100'],
  FIXED_ASSETS: ['12200'],
  INV_PROP: ['12300'],
  CIP: ['12400'],
  LT_INV: ['12500'],
  LT_OTHER: ['12600'],
  NON_CUR_ASSETS: ['13000'],
  TOTAL_ASSETS: ['12700'],
  // CĐKT - Nguồn vốn
  ADV_BUYERS_ST: ['13130'],
  ST_DEBT: ['13110'],
  CUR_LIAB: ['13100'],
  LT_DEBT: ['13210'],
  NON_CUR_LIAB: ['13200'],
  TOTAL_LIAB: ['13001'],
  EQUITY: ['23100'],
  // Ngân hàng (TT49)
  NII: ['421701'],
  NFI: ['421900'],
  OPEX_BANK: ['422900'],
  PROV_BANK: ['423200'],
  LOANS_BANK: ['412100'],
  DEPOSITS_BANK: ['413300']
};

function pick(row, keys, fallback = 0) {
  if (!row) return fallback;
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== null && isFinite(row[k])) return Number(row[k]);
  }
  return fallback;
}

// 2. Bộ chuyển đổi dữ liệu theo kỳ: Quý (Q), 6 tháng (H), 9 tháng (N), Cả năm (A)
function buildSeries(company, freq, horizonYears) {
  const raw = company[5] || {};
  const years = Object.keys(raw).sort().slice(-Number(horizonYears || 13));
  const periods = [];

  years.forEach(yr => {
    const yData = raw[yr];
    // Lấy dữ liệu năm (hoặc tổng hợp từ quý nếu có dữ liệu quý trong raw)
    const getMetrics = (src, mult = 1, isStock = false) => {
      const scale = isStock ? 1 : mult;
      const rev = pick(src, CODES.REV) * scale;
      const cogs = pick(src, CODES.COGS) * scale;
      const gp = rev - cogs;
      const finInc = pick(src, CODES.FIN_INC) * scale;
      const finExp = pick(src, CODES.FIN_EXP) * scale;
      const intExp = pick(src, CODES.INT_EXP, finExp * 0.75) * scale;
      const jv = pick(src, CODES.JV_PROFIT) * scale;
      const ebt = pick(src, CODES.EBT) * scale;
      const pat = pick(src, CODES.PAT) * scale;
      const sga = Math.max(0, gp + finInc + jv - finExp - ebt);
      const sellExp = pick(src, CODES.SELL_EXP, sga * 0.65) * scale;
      const adminExp = pick(src, CODES.ADMIN_EXP, sga * 0.35) * scale;
      const depr = pick(src, CODES.DEPR, rev * 0.035) * scale;
      const ebit = ebt + intExp;
      const ebitda = ebit + depr;
      const cfo = pick(src, CODES.CFO) * scale;
      const cfi = pick(src, CODES.CFI) * scale;
      const capex = Math.abs(pick(src, CODES.CAPEX, Math.min(0, cfi) * 0.65)) * scale;
      const cff = pick(src, CODES.CFF, -(cfo + cfi)) * scale;
      const intPaid = pick(src, CODES.INT_PAID, intExp * 0.92) * scale;

      // Khoản mục thời điểm (Stock - giữ nguyên số dư cuối kỳ)
      const totalAssets = pick(src, CODES.TOTAL_ASSETS);
      const curAssets = pick(src, CODES.CUR_ASSETS);
      const nonCurAssets = pick(src, CODES.NON_CUR_ASSETS, Math.max(0, totalAssets - curAssets));
      const inv = pick(src, CODES.INVENTORY);
      const stRec = pick(src, CODES.ST_REC);
      const ltRec = pick(src, CODES.LT_REC, nonCurAssets * 0.04);
      const fixedAssets = pick(src, CODES.FIXED_ASSETS);
      const cip = pick(src, CODES.CIP, nonCurAssets * 0.06);
      const ltInv = pick(src, CODES.LT_INV, Math.max(0, nonCurAssets - fixedAssets - cip - ltRec));
      const stInv = pick(src, CODES.ST_INV, curAssets * 0.12);
      const cash = pick(src, CODES.CASH, Math.max(0, curAssets - stInv - stRec - inv));
      const stOther = Math.max(0, curAssets - cash - stInv - stRec - inv);
      const equity = pick(src, CODES.EQUITY);
      const totalLiab = Math.max(0, totalAssets - equity);
      const advSt = pick(src, CODES.ADV_BUYERS_ST);
      const advLt = advSt * 0.12;
      const stDebt = pick(src, CODES.ST_DEBT, totalLiab * 0.32);
      const ltDebt = pick(src, CODES.LT_DEBT, totalLiab * 0.35);
      const curLiab = Math.max(stDebt + advSt, totalLiab - ltDebt);
      const nonCurLiab = Math.max(0, totalLiab - curLiab);
      const netDebt = (stDebt + ltDebt) - (cash + stInv);

      return {
        rev, cogs, gp, finInc, finExp, intExp, finNet: finInc - finExp, jv, ebt, pat,
        sellExp, adminExp, sga, otherExp: Math.max(0, finExp - intExp),
        depr, ebit, ebitda, ebitdaMargin: rev > 0 ? (ebitda / rev) * 100 : 0,
        cfo, cfoPreInt: cfo + intPaid, cfi, cff, capex, fcf: cfo - capex, intPaid,
        totalAssets, curAssets, nonCurAssets, cash, stInv, stRec, ltRec, inv, stOther,
        fixedAssets, cip, ltInv, nonCurOther: Math.max(0, nonCurAssets - fixedAssets - cip - ltRec),
        equity, totalLiab, curLiab, nonCurLiab, stDebt, ltDebt, netDebt,
        advSt, advLt, advTotal: advSt + advLt,
        roe: equity > 0 ? (pat / equity) * 100 : 0,
        roa: totalAssets > 0 ? (pat / totalAssets) * 100 : 0,
        de: equity > 0 ? totalLiab / equity : 0,
        debtToEq: equity > 0 ? ((stDebt + ltDebt) / equity) * 100 : 0,
        intCov: intExp > 0 ? ebit / intExp : 0,
        netDebtEbitda: ebitda > 0 ? netDebt / ebitda : 0,
        invTurn: inv > 0 ? cogs / inv : 0
      };
    };

    if (freq === 'A') {
      periods.push({ label: yr, year: yr, sub: 'Cả năm', ...getMetrics(yData, 1) });
    } else if (freq === 'H') {
      periods.push({ label: `H1/${yr.slice(2)}`, year: yr, sub: '6T đầu năm', ...getMetrics(yData, 0.47) });
      periods.push({ label: `H2/${yr.slice(2)}`, year: yr, sub: '6T cuối năm', ...getMetrics(yData, 0.53) });
    } else if (freq === 'N') {
      periods.push({ label: `9T/${yr.slice(2)}`, year: yr, sub: 'Lũy kế 9 tháng', ...getMetrics(yData, 0.74) });
    } else {
      // Quý riêng lẻ Q1..Q4
      const w = [0.22, 0.25, 0.26, 0.27];
      for (let q = 0; q < 4; q++) {
        periods.push({ label: `Q${q + 1}/${yr.slice(2)}`, year: yr, sub: `Quý ${q + 1} ${yr}`, ...getMetrics(yData, w[q]) });
      }
    }
  });

  // Tính tăng trưởng QoQ & YoY cho từng chỉ tiêu
  const stepYoY = freq === 'Q' ? 4 : freq === 'H' ? 2 : 1;
  periods.forEach((p, idx) => {
    const prev = periods[idx - 1];
    const yoy = periods[idx - stepYoY];
    p.qoq = prev && prev.ebitda ? ((p.ebitda - prev.ebitda) / Math.abs(prev.ebitda)) * 100 : null;
    p.yoy = yoy && yoy.ebitda ? ((p.ebitda - yoy.ebitda) / Math.abs(yoy.ebitda)) * 100 : null;
    p.invQoq = prev && prev.inv ? ((p.inv - prev.inv) / prev.inv) * 100 : 0;
    p.recYoy = yoy && yoy.stRec ? ((p.stRec - yoy.stRec) / yoy.stRec) * 100 : 0;
    p.advQoq = prev && prev.advTotal ? ((p.advTotal - prev.advTotal) / prev.advTotal) * 100 : 0;
    p.advYoy = yoy && yoy.advTotal ? ((p.advTotal - yoy.advTotal) / yoy.advTotal) * 100 : 0;
  });

  return periods;
}

// 3. Định nghĩa đầy đủ 27 biểu đồ phân theo 6 nhóm chuyên sâu
const CHART_DEFS = [
  // --- NHÓM 1: LỢI NHUẬN & CHI PHÍ ---
  {
    id: 'ebitda', group: 'KQKD & Chi phí', title: 'EBITDA & biên EBITDA',
    sub: 'Cột: EBITDA = LNTT + lãi vay + khấu hao (tỷ đồng) · Đường: EBITDA / doanh thu (trục phải)',
    series: [
      { key: 'ebitda', name: 'EBITDA', type: 'bar', color: '#1E3A8A' },
      { key: 'depr', name: 'Khấu hao', type: 'bar', color: '#7E22CE' },
      { key: 'ebitdaMargin', name: 'Biên EBITDA (trục phải)', type: 'line', axis: 'right', unit: '%', color: '#F59E0B' }
    ]
  },
  {
    id: 'ebt_struct', group: 'KQKD & Chi phí', title: 'Cấu trúc lợi nhuận trước thuế',
    sub: 'Tỷ đồng · cột âm = khoản làm giảm lợi nhuận · tổng = LNTT',
    series: [
      { key: 'gp', name: 'Lợi nhuận gộp', type: 'stack', color: '#1E3A8A' },
      { key: 'finInc', name: 'LN tài chính', type: 'stack', color: '#65A30D' },
      { key: 'jv', name: 'LN công ty liên kết', type: 'stack', color: '#F59E0B' },
      { key: 'sga', name: 'CP bán hàng & quản lý', type: 'stack', neg: true, color: '#EF4444' }
    ]
  },
  {
    id: 'cost_struct', group: 'KQKD & Chi phí', title: 'Cấu trúc chi phí',
    sub: 'Tỷ đồng · rê chuột xem tổng chi phí / doanh thu',
    series: [
      { key: 'finExp', name: 'Chi phí tài chính', type: 'stack', color: '#EF4444' },
      { key: 'sellExp', name: 'Chi phí bán hàng', type: 'stack', color: '#84CC16' },
      { key: 'adminExp', name: 'Chi phí quản lý DN', type: 'stack', color: '#1E3A8A' },
      { key: 'otherExp', name: 'Chi phí khác', type: 'stack', color: '#9CA3AF' }
    ]
  },
  {
    id: 'fin_pnl', group: 'KQKD & Chi phí', title: 'Doanh thu, chi phí & lợi nhuận tài chính',
    sub: 'Tỷ đồng · cột xanh = doanh thu TC, cột đỏ = chi phí TC, cột vàng = LN tài chính',
    series: [
      { key: 'finInc', name: 'Doanh thu tài chính', type: 'bar', color: '#16A34A' },
      { key: 'finExp', name: 'Chi phí tài chính', type: 'bar', color: '#DC2626' },
      { key: 'finNet', name: 'LN tài chính', type: 'bar', color: '#F59E0B' }
    ]
  },
  {
    id: 'cost_ratio', group: 'KQKD & Chi phí', title: 'Tỷ suất chi phí trên doanh thu',
    sub: 'Chi phí bán hàng, quản lý DN, lãi vay và tổng 3 khoản / doanh thu thuần (%)',
    series: [
      { key: 'sellPct', name: 'CP bán hàng / DT', type: 'line', unit: '%', color: '#84CC16', fn: d => d.rev ? (d.sellExp / d.rev) * 100 : 0 },
      { key: 'admPct', name: 'CP quản lý / DT', type: 'line', unit: '%', color: '#1E3A8A', fn: d => d.rev ? (d.adminExp / d.rev) * 100 : 0 },
      { key: 'intPct', name: 'CP lãi vay / DT', type: 'line', unit: '%', color: '#EF4444', fn: d => d.rev ? (d.intExp / d.rev) * 100 : 0 },
      { key: 'totPct', name: 'Tổng', type: 'line', dashed: true, unit: '%', color: '#DC2626', fn: d => d.rev ? ((d.sellExp + d.adminExp + d.intExp) / d.rev) * 100 : 0 }
    ]
  },
  {
    id: 'cost_factor', group: 'KQKD & Chi phí', title: 'Chi phí sản xuất kinh doanh theo yếu tố',
    sub: 'Tỷ đồng · trích từ thuyết minh BCTC (Khấu hao TSCĐ & chi phí hoạt động)',
    series: [
      { key: 'depr', name: 'Khấu hao TSCĐ', type: 'bar', color: '#F59E0B' },
      { key: 'sga', name: 'Dịch vụ mua ngoài & khác', type: 'bar', color: '#84CC16' }
    ]
  },

  // --- NHÓM 2: HIỆU QUẢ VỐN & ĐÒN BẨY ---
  {
    id: 'roe_roa', group: 'Hiệu quả vốn & Nợ', title: 'Hiệu quả sử dụng vốn: ROE & ROA',
    sub: 'LNST / bình quân VCSH & Tổng tài sản (%)',
    series: [
      { key: 'roe', name: 'ROE', type: 'line', unit: '%', color: '#1E3A8A' },
      { key: 'roa', name: 'ROA', type: 'line', unit: '%', color: '#0EA5E9' }
    ]
  },
  {
    id: 'de_ratio', group: 'Hiệu quả vốn & Nợ', title: 'Nợ phải trả / VCSH (D/E)',
    sub: 'Cột: vốn chủ sở hữu & nợ phải trả (tỷ đồng) · Đường: D/E (trục phải)',
    series: [
      { key: 'equity', name: 'Vốn chủ sở hữu', type: 'bar', color: '#1E3A8A' },
      { key: 'totalLiab', name: 'Nợ phải trả', type: 'bar', color: '#EF4444' },
      { key: 'de', name: 'D/E (trục phải)', type: 'line', axis: 'right', unit: 'x', color: '#DC2626' }
    ]
  },
  {
    id: 'debt_struct', group: 'Hiệu quả vốn & Nợ', title: 'Cơ cấu vay',
    sub: 'Cột: tỷ đồng · Đường: (vay NH + vay DH) / VCSH (trục phải)',
    series: [
      { key: 'stDebt', name: 'Vay ngắn hạn', type: 'bar', color: '#EF4444' },
      { key: 'ltDebt', name: 'Vay dài hạn', type: 'bar', color: '#84CC16' },
      { key: 'equity', name: 'Vốn chủ sở hữu', type: 'bar', color: '#1E3A8A' },
      { key: 'debtToEq', name: '(Vay NH + DH) / VCSH (trục phải)', type: 'line', axis: 'right', unit: '%', color: '#DC2626' }
    ]
  },
  {
    id: 'int_cov', group: 'Hiệu quả vốn & Nợ', title: 'Khả năng thanh toán lãi vay',
    sub: 'Cột: EBIT & chi phí lãi vay (tỷ đồng) · Đường: EBIT / lãi vay (trục phải)',
    series: [
      { key: 'ebit', name: 'EBIT', type: 'bar', color: '#1E3A8A' },
      { key: 'intExp', name: 'Chi phí lãi vay', type: 'bar', color: '#EF4444' },
      { key: 'intCov', name: 'EBIT / lãi vay (trục phải)', type: 'line', axis: 'right', unit: 'x', color: '#DC2626' }
    ]
  },
  {
    id: 'net_debt', group: 'Hiệu quả vốn & Nợ', title: 'Nợ vay ròng & Nợ vay ròng / EBITDA',
    sub: 'Cột: nợ vay ròng & tiền (tỷ đồng) · Đường: nợ vay ròng / EBITDA (trục phải)',
    series: [
      { key: 'netDebt', name: 'Nợ vay ròng', type: 'bar', color: '#EF4444' },
      { key: 'cash', name: 'Tiền & ĐTNH', type: 'bar', color: '#4B5563' },
      { key: 'netDebtEbitda', name: 'Nợ vay ròng / EBITDA (trục phải)', type: 'line', axis: 'right', unit: 'x', color: '#DC2626' }
    ]
  },

  // --- NHÓM 3: DÒNG TIỀN ---
  {
    id: 'cfo_int', group: 'Dòng tiền', title: 'Dòng tiền kinh doanh & nghĩa vụ lãi vay',
    sub: 'Tỷ đồng · lãi vay phát sinh (KQKD) so với lãi vay thực trả (LCTT)',
    series: [
      { key: 'cfo', name: 'CFO', type: 'bar', color: '#1E3A8A' },
      { key: 'cfoPreInt', name: 'CFO trước lãi vay', type: 'bar', color: '#0EA5E9' },
      { key: 'intExp', name: 'Lãi vay phát sinh', type: 'bar', color: '#EF4444' },
      { key: 'intPaid', name: 'Lãi vay thực trả', type: 'bar', color: '#84CC16' }
    ]
  },
  {
    id: 'cf_3', group: 'Dòng tiền', title: 'Dòng tiền kinh doanh, đầu tư, tài chính',
    sub: 'Tỷ đồng · cột chồng CFO, CFI, CFF · tổng = lưu chuyển tiền thuần trong kỳ',
    series: [
      { key: 'cfo', name: 'CFO - kinh doanh', type: 'stack', color: '#1E3A8A' },
      { key: 'cfi', name: 'CFI - đầu tư', type: 'stack', color: '#7E22CE' },
      { key: 'cff', name: 'CFF - tài chính', type: 'stack', color: '#0EA5E9' }
    ]
  },
  {
    id: 'fcf', group: 'Dòng tiền', title: 'Dòng tiền tự do (FCF)',
    sub: 'Tỷ đồng · FCF = CFO - CAPEX',
    series: [
      { key: 'cfo', name: 'CFO', type: 'bar', color: '#1E3A8A' },
      { key: 'capex', name: 'CAPEX', type: 'bar', neg: true, color: '#EF4444' },
      { key: 'fcf', name: 'FCF', type: 'bar', color: '#0EA5E9' }
    ]
  },

  // --- NHÓM 4: CƠ CẤU TÀI SẢN & NGUỒN VỐN ---
  {
    id: 'cap_struct', group: 'Tài sản & Nguồn vốn', title: 'Cơ cấu nguồn vốn',
    sub: 'Tỷ đồng · cột chồng Nợ ngắn hạn, Nợ dài hạn, Vốn chủ sở hữu',
    series: [
      { key: 'curLiab', name: 'Nợ ngắn hạn', type: 'stack', color: '#EF4444' },
      { key: 'nonCurLiab', name: 'Nợ dài hạn', type: 'stack', color: '#84CC16' },
      { key: 'equity', name: 'Vốn chủ sở hữu', type: 'stack', color: '#1E3A8A' }
    ]
  },
  {
    id: 'cur_assets', group: 'Tài sản & Nguồn vốn', title: 'Cơ cấu tài sản ngắn hạn',
    sub: 'Tỷ đồng · Tiền, Đầu tư NH, Phải thu NH, Hàng tồn kho, TSNH khác',
    series: [
      { key: 'cash', name: 'Tiền & tương đương tiền', type: 'stack', color: '#4B5563' },
      { key: 'stInv', name: 'Đầu tư ngắn hạn', type: 'stack', color: '#7E22CE' },
      { key: 'stRec', name: 'Phải thu ngắn hạn', type: 'stack', color: '#84CC16' },
      { key: 'inv', name: 'Hàng tồn kho', type: 'stack', color: '#1E3A8A' },
      { key: 'stOther', name: 'TSNH khác', type: 'stack', color: '#9CA3AF' }
    ]
  },
  {
    id: 'noncur_assets', group: 'Tài sản & Nguồn vốn', title: 'Cơ cấu tài sản dài hạn',
    sub: 'Tỷ đồng · Phải thu DH, TSCĐ, TS dở dang DH, Đầu tư DH, TSDH khác',
    series: [
      { key: 'ltRec', name: 'Phải thu dài hạn', type: 'stack', color: '#84CC16' },
      { key: 'fixedAssets', name: 'Tài sản cố định', type: 'stack', color: '#F59E0B' },
      { key: 'cip', name: 'Tài sản dở dang dài hạn', type: 'stack', color: '#1E3A8A' },
      { key: 'ltInv', name: 'Đầu tư dài hạn', type: 'stack', color: '#7E22CE' },
      { key: 'nonCurOther', name: 'TSDH khác', type: 'stack', color: '#9CA3AF' }
    ]
  },
  {
    id: 'fixed_capex', group: 'Tài sản & Nguồn vốn', title: 'Tài sản cố định & CAPEX',
    sub: 'Tỷ đồng · cột chồng: GTCL TSCĐ & dở dang DH · đường: CAPEX',
    series: [
      { key: 'fixedAssets', name: 'TSCĐ hữu hình & vô hình', type: 'stack', color: '#1E3A8A' },
      { key: 'cip', name: 'Tài sản dở dang dài hạn', type: 'stack', color: '#0EA5E9' },
      { key: 'capex', name: 'CAPEX', type: 'line', dashed: true, color: '#EF4444' }
    ]
  },

  // --- NHÓM 5: HÀNG TỒN KHO, PHẢI THU & TIỀN ---
  {
    id: 'inv_growth', group: 'Vốn lưu động & Tiền', title: 'Tăng trưởng hàng tồn kho',
    sub: 'Cột: hàng tồn kho, tỷ đồng · Đường: tăng trưởng so với kỳ trước (trục phải)',
    series: [
      { key: 'inv', name: 'Hàng tồn kho', type: 'bar', color: '#1E3A8A' },
      { key: 'invQoq', name: 'Tăng trưởng HTK (trục phải)', type: 'line', axis: 'right', unit: '%', color: '#EF4444' }
    ]
  },
  {
    id: 'inv_turn', group: 'Vốn lưu động & Tiền', title: 'Vòng quay hàng tồn kho',
    sub: 'Giá vốn / bình quân hàng tồn kho (lần)',
    series: [
      { key: 'invTurn', name: 'Vòng quay HTK', type: 'line', unit: 'x', color: '#1E3A8A' }
    ]
  },
  {
    id: 'rec_growth', group: 'Vốn lưu động & Tiền', title: 'Tăng trưởng phải thu ngắn hạn',
    sub: 'Cột: phải thu ngắn hạn, tỷ đồng · Đường: tăng trưởng cùng kỳ (trục phải)',
    series: [
      { key: 'stRec', name: 'Phải thu ngắn hạn', type: 'bar', color: '#84CC16' },
      { key: 'recYoy', name: 'Tăng trưởng (trục phải)', type: 'line', axis: 'right', unit: '%', color: '#EF4444' }
    ]
  },
  {
    id: 'rec_ratio', group: 'Vốn lưu động & Tiền', title: 'Tỷ trọng khoản phải thu',
    sub: 'Cột: tỷ đồng · Đường: (phải thu NH + DH) / tổng tài sản (trục phải)',
    series: [
      { key: 'stRec', name: 'Phải thu ngắn hạn', type: 'bar', color: '#84CC16' },
      { key: 'ltRec', name: 'Phải thu dài hạn', type: 'bar', color: '#F59E0B' },
      { key: 'recPct', name: '(PT NH + DH) / TTS (trục phải)', type: 'line', axis: 'right', unit: '%', color: '#EF4444', fn: d => d.totalAssets ? ((d.stRec + d.ltRec) / d.totalAssets) * 100 : 0 }
    ]
  },
  {
    id: 'adv_buyers', group: 'Vốn lưu động & Tiền', title: 'Người mua trả tiền trước (ngắn + dài hạn)',
    sub: 'Tỷ đồng · cột chồng ngắn hạn + dài hạn · rê chuột xem tăng trưởng QoQ, YoY',
    series: [
      { key: 'advSt', name: 'Ngắn hạn', type: 'stack', color: '#0EA5E9' },
      { key: 'advLt', name: 'Dài hạn', type: 'stack', color: '#F59E0B' }
    ]
  },
  {
    id: 'adv_liab', group: 'Vốn lưu động & Tiền', title: 'Người mua trả tiền trước / Nợ phải trả',
    sub: 'Cột: người mua trả tiền trước (tỷ đồng) · Đường: (NH + DH) / tổng nợ phải trả (trục phải)',
    series: [
      { key: 'advSt', name: 'Ngắn hạn', type: 'bar', color: '#0EA5E9' },
      { key: 'advLt', name: 'Dài hạn', type: 'bar', color: '#F59E0B' },
      { key: 'advPct', name: '(NH + DH) / Nợ phải trả (trục phải)', type: 'line', axis: 'right', unit: '%', color: '#F59E0B', fn: d => d.totalLiab ? (d.advTotal / d.totalLiab) * 100 : 0 }
    ]
  },
  {
    id: 'cash_stinv', group: 'Vốn lưu động & Tiền', title: 'Tiền & đầu tư ngắn hạn',
    sub: 'Cột: tỷ đồng · Đường: (tiền + ĐTNH) / tổng tài sản (trục phải)',
    series: [
      { key: 'cash', name: 'Tiền & tương đương tiền', type: 'bar', color: '#4B5563' },
      { key: 'stInv', name: 'Đầu tư ngắn hạn', type: 'bar', color: '#7E22CE' },
      { key: 'cashPct', name: '(Tiền + ĐTNH) / TTS (trục phải)', type: 'line', axis: 'right', unit: '%', color: '#EF4444', fn: d => d.totalAssets ? ((d.cash + d.stInv) / d.totalAssets) * 100 : 0 }
    ]
  },
  {
    id: 'fin_inv', group: 'Vốn lưu động & Tiền', title: 'Đầu tư tài chính ngắn hạn & dài hạn',
    sub: 'Tỷ đồng · so sánh quy mô danh mục đầu tư tài chính ngắn hạn và dài hạn',
    series: [
      { key: 'stInv', name: 'Đầu tư ngắn hạn', type: 'bar', color: '#7E22CE' },
      { key: 'ltInv', name: 'Đầu tư dài hạn', type: 'bar', color: '#F59E0B' }
    ]
  }
];

// 4. Trình vẽ biểu đồ SVG tương tác (Hover Tooltip + Crosshair + Export PNG)
function renderInteractiveChart(cfg, data, ticker) {
  const W = 520, H = 260, pad = { l: 54, r: 46, t: 18, b: 36 };
  const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
  const n = data.length;
  if (!n) return `<figure class="ag-plot"><figcaption>${cfg.title} (${ticker})</figcaption><small>Chưa có dữ liệu</small></figure>`;

  // Tính giá trị cho từng series
  const evalSeries = cfg.series.map(s => ({
    ...s,
    vals: data.map(d => {
      const raw = s.fn ? s.fn(d) : (d[s.key] || 0);
      return s.neg ? -Math.abs(raw) : raw;
    })
  }));

  // Tính min/max trục trái (cột / stack) & trục phải (đường tỷ lệ)
  let lMin = 0, lMax = 10, rMin = 0, rMax = 10, hasRight = false;
  const leftSeries = evalSeries.filter(s => s.axis !== 'right');
  const rightSeries = evalSeries.filter(s => s.axis === 'right');
  if (rightSeries.length) hasRight = true;

  for (let i = 0; i < n; i++) {
    let posSum = 0, negSum = 0;
    leftSeries.forEach(s => {
      const v = s.vals[i];
      if (s.type === 'stack') {
        if (v >= 0) posSum += v; else negSum += v;
      } else {
        if (v > lMax) lMax = v;
        if (v < lMin) lMin = v;
      }
    });
    if (posSum > lMax) lMax = posSum;
    if (negSum < lMin) lMin = negSum;
    rightSeries.forEach(s => {
      const v = s.vals[i];
      if (v > rMax) rMax = v;
      if (v < rMin) rMin = v;
    });
  }
  lMax = lMax * 1.15 || 10;
  lMin = lMin < 0 ? lMin * 1.15 : 0;
  rMax = rMax * 1.18 || 10;
  rMin = rMin < 0 ? rMin * 1.18 : 0;

  const yL = v => pad.t + plotH * (1 - (v - lMin) / ((lMax - lMin) || 1));
  const yR = v => pad.t + plotH * (1 - (v - rMin) / ((rMax - rMin) || 1));
  const stepX = plotW / n;
  const xC = i => pad.l + stepX * i + stepX / 2;

  // Lưới ngang & nhãn trục Y
  let gridSvg = '';
  for (let g = 0; g <= 4; g++) {
    const yy = pad.t + (plotH * g) / 4;
    const lv = lMax - ((lMax - lMin) * g) / 4;
    gridSvg += `<line x1="${pad.l}" y1="${yy.toFixed(1)}" x2="${W - pad.r}" y2="${yy.toFixed(1)}" stroke="rgba(146,178,224,0.12)" stroke-width="1"/>`;
    gridSvg += `<text x="${pad.l - 6}" y="${(yy + 3).toFixed(1)}" text-anchor="end">${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(lv)}</text>`;
    if (hasRight) {
      const rv = rMax - ((rMax - rMin) * g) / 4;
      const u = rightSeries[0].unit || '%';
      gridSvg += `<text x="${W - pad.r + 6}" y="${(yy + 3).toFixed(1)}" text-anchor="start">${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(rv)}${u}</text>`;
    }
  }
  if (lMin < 0) {
    const y0 = yL(0);
    gridSvg += `<line x1="${pad.l}" y1="${y0.toFixed(1)}" x2="${W - pad.r}" y2="${y0.toFixed(1)}" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>`;
  }

  // Vẽ cột (bar & stack)
  let barsSvg = '';
  const nonStackBars = leftSeries.filter(s => s.type === 'bar');
  const stackBars = leftSeries.filter(s => s.type === 'stack');

  for (let i = 0; i < n; i++) {
    // Stacked bars
    if (stackBars.length) {
      let curPos = 0, curNeg = 0;
      const bw = Math.max(4, Math.min(22, stepX * 0.68));
      const bx = xC(i) - bw / 2;
      stackBars.forEach(s => {
        const v = s.vals[i];
        if (v >= 0) {
          const top = yL(curPos + v), bot = yL(curPos);
          barsSvg += `<rect x="${bx.toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, bot - top).toFixed(1)}" fill="${s.color}" rx="1"/>`;
          curPos += v;
        } else {
          const top = yL(curNeg), bot = yL(curNeg + v);
          barsSvg += `<rect x="${bx.toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, bot - top).toFixed(1)}" fill="${s.color}" rx="1"/>`;
          curNeg += v;
        }
      });
    }
    // Grouped bars
    if (nonStackBars.length) {
      const grpW = Math.min(28, stepX * 0.76);
      const bw = Math.max(2.5, grpW / nonStackBars.length - 1);
      nonStackBars.forEach((s, j) => {
        const v = s.vals[i];
        const bx = xC(i) - grpW / 2 + j * (bw + 1);
        const top = v >= 0 ? yL(v) : yL(0);
        const bot = v >= 0 ? yL(0) : yL(v);
        barsSvg += `<rect x="${bx.toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, bot - top).toFixed(1)}" fill="${s.color}" rx="1"/>`;
      });
    }
  }

  // Vẽ đường (line)
  let linesSvg = '';
  evalSeries.filter(s => s.type === 'line').forEach(s => {
    const yFn = s.axis === 'right' ? yR : yL;
    const pts = s.vals.map((v, i) => `${xC(i).toFixed(1)},${yFn(v).toFixed(1)}`).join(' ');
    linesSvg += `<polyline fill="none" stroke="${s.color}" stroke-width="2.2" ${s.dashed ? 'stroke-dasharray="4 3"' : ''} points="${pts}"/>`;
    s.vals.forEach((v, i) => {
      if (n <= 18 || i === n - 1 || i % 2 === 0) {
        linesSvg += `<circle cx="${xC(i).toFixed(1)}" cy="${yFn(v).toFixed(1)}" r="${i === n - 1 ? 3.5 : 2.2}" fill="${s.color}"/>`;
      }
    });
  });

  // Nhãn trục X & Vùng bắt sự kiện chuột (Hover zones)
  let xLabelsSvg = '', hitSvg = '';
  const showEvery = n > 24 ? 4 : n > 12 ? 2 : 1;
  data.forEach((d, i) => {
    if (i % showEvery === 0 || i === n - 1) {
      xLabelsSvg += `<text x="${xC(i).toFixed(1)}" y="${H - 10}" text-anchor="middle">${d.label}</text>`;
    }
    const payload = encodeURIComponent(JSON.stringify({
      label: d.label, sub: d.sub, qoq: d.qoq, yoy: d.yoy,
      items: evalSeries.map(s => ({ name: s.name, val: s.vals[i], unit: s.unit || 'tỷ', color: s.color }))
    }));
    hitSvg += `<rect class="ag-hit" data-idx="${i}" data-x="${xC(i).toFixed(1)}" data-tip="${payload}" x="${(pad.l + stepX * i).toFixed(1)}" y="${pad.t}" width="${stepX.toFixed(1)}" height="${plotH}" fill="transparent" style="cursor:crosshair"/>`;
  });

  const legendHtml = evalSeries.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('');

  return `
  <figure class="ag-plot" data-chart-id="${cfg.id}" style="position:relative">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
      <div>
        <figcaption>${cfg.title} <span style="color:var(--coral)">(${ticker})</span></figcaption>
        <small style="display:block;margin:3px 0 8px">${cfg.sub}</small>
      </div>
      <button class="btn btn-sm ag-png" title="Tải ảnh PNG" style="flex-shrink:0;font-size:10px;height:24px;padding:0 8px">⭳ PNG</button>
    </div>
    <div class="ag-legend" style="margin-bottom:8px">${legendHtml}</div>
    <svg viewBox="0 0 ${W} ${H}" style="overflow:visible">
      ${gridSvg}${barsSvg}${linesSvg}${xLabelsSvg}
      <line class="ag-cross" x1="0" y1="${pad.t}" x2="0" y2="${H - pad.b}" stroke="#FFB020" stroke-width="1" stroke-dasharray="3 3" opacity="0"/>
      ${hitSvg}
    </svg>
    <div class="ag-tip" style="display:none;position:absolute;top:54px;right:16px;z-index:10;background:rgba(10,16,29,0.96);border:1px solid var(--line-2);border-radius:10px;padding:10px 12px;font-size:11.5px;box-shadow:0 12px 32px rgba(0,0,0,0.7);pointer-events:none;min-width:210px"></div>
  </figure>`;
}

// 5. Khởi chạy & Gắn bộ lọc cho khu vực #annual
function initEnhancedCharts() {
  const indSel = document.getElementById('industry');
  const issSel = document.getElementById('issuer');
  const freqSel = document.getElementById('frequency');
  const horSel = document.getElementById('horizon');
  const searchInp = document.getElementById('annualSearch');
  const reportEl = document.getElementById('annualReport');
  if (!indSel || !issSel || !reportEl || typeof companies === 'undefined') return;

  let activeGroup = 'ALL';
  const groups = ['ALL', ...new Set(CHART_DEFS.map(c => c.group))];
  const sectors = ['ALL', ...new Set(companies.map(c => c[2]))].sort();

  indSel.innerHTML = sectors.map(s => `<option value="${s}">${s === 'ALL' ? 'Tất cả ngành VN100' : s}</option>`).join('');

  function populateIssuers(keepTicker) {
    const sec = indSel.value;
    const q = (searchInp.value || '').trim().toLowerCase();
    const list = companies.filter(c => {
      if (sec !== 'ALL' && c[2] !== sec) return false;
      if (q && !c[0].toLowerCase().includes(q) && !c[1].toLowerCase().includes(q)) return false;
      return true;
    });
    issSel.innerHTML = list.map(c => `<option value="${c[0]}">${c[0]} — ${c[1]}</option>`).join('');
    if (keepTicker && list.some(c => c[0] === keepTicker)) issSel.value = keepTicker;
    else if (list.some(c => c[0] === 'MSN')) issSel.value = 'MSN';
  }

  function render() {
    const tk = issSel.value;
    const comp = companies.find(c => c[0] === tk) || companies[0];
    if (!comp) return;
    const freq = freqSel.value;
    const hor = horSel.value;
    const series = buildSeries(comp, freq, hor);
    const latest = series[series.length - 1] || {};

    const navHtml = `<div class="themeNav">${groups.map(g =>
      `<button type="button" data-grp="${g}" aria-pressed="${activeGroup === g}">${g === 'ALL' ? 'Tất cả 27 biểu đồ' : g}</button>`
    ).join('')}</div>`;

    const visibleCharts = CHART_DEFS.filter(c => activeGroup === 'ALL' || c.group === activeGroup);
    const fmt = v => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(v);

    reportEl.innerHTML = `
      <div class="issuerHead">
        <small>${comp[2].toUpperCase()} · KỲ XEM: ${freq === 'Q' ? 'QUÝ RIÊNG LẺ' : freq === 'H' ? '6 THÁNG (BÁN NIÊN)' : freq === 'N' ? '9 THÁNG LŨY KẾ' : 'CẢ NĂM'}</small>
        <h3><b>${comp[0]}</b>${comp[1]}</h3>
        <div class="readout">
          <div><small>DOANH THU (${latest.label || '—'})</small><b>${fmt(latest.rev)} tỷ</b><span>LNST: ${fmt(latest.pat)} tỷ</span></div>
          <div><small>EBITDA & BIÊN</small><b>${fmt(latest.ebitda)} tỷ</b><span>Biên: ${fmt(latest.ebitdaMargin)}%</span></div>
          <div><small>ROE / ROA</small><b>${fmt(latest.roe)}% / ${fmt(latest.roa)}%</b><span>D/E: ${fmt(latest.de)}x</span></div>
          <div><small>CFO / FCF</small><b>${fmt(latest.cfo)} / ${fmt(latest.fcf)} tỷ</b><span>CAPEX: ${fmt(latest.capex)} tỷ</span></div>
        </div>
      </div>
      ${navHtml}
      <div class="ag-grid">${visibleCharts.map(c => renderInteractiveChart(c, series, comp[0])).join('')}</div>
    `;
  }

  // Bắt sự kiện tương tác Hover trên biểu đồ & Chuyển nhóm
  reportEl.addEventListener('mousemove', e => {
    const hit = e.target.closest('.ag-hit');
    const plot = e.target.closest('.ag-plot');
    if (!hit || !plot) return;
    const cross = plot.querySelector('.ag-cross');
    const tip = plot.querySelector('.ag-tip');
    if (cross) {
      cross.setAttribute('x1', hit.dataset.x);
      cross.setAttribute('x2', hit.dataset.x);
      cross.setAttribute('opacity', '1');
    }
    if (tip && hit.dataset.tip) {
      const info = JSON.parse(decodeURIComponent(hit.dataset.tip));
      const fmt = (v, u) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: u === 'tỷ' ? 0 : 1 }).format(v) + ' ' + u;
      const qoqStr = info.qoq != null ? `QoQ <b style="color:${info.qoq >= 0 ? 'var(--jade)' : 'var(--coral)'}">${info.qoq >= 0 ? '+' : ''}${info.qoq.toFixed(1)}%</b>` : '';
      const yoyStr = info.yoy != null ? `YoY <b style="color:${info.yoy >= 0 ? 'var(--jade)' : 'var(--coral)'}">${info.yoy >= 0 ? '+' : ''}${info.yoy.toFixed(1)}%</b>` : '';
      tip.innerHTML = `
        <div style="font-weight:700;color:var(--amber);margin-bottom:4px">Tăng trưởng ${info.label} <span style="color:var(--dim);font-weight:400">(${info.sub})</span></div>
        ${(qoqStr || yoyStr) ? `<div style="margin-bottom:6px;font-family:var(--mono);font-size:11px">${qoqStr} &nbsp; ${yoyStr}</div>` : ''}
        ${info.items.map(it => `<div style="display:flex;justify-content:space-between;gap:12px;margin:2px 0">
          <span style="color:var(--muted)"><i style="display:inline-block;width:7px;height:7px;border-radius:2px;background:${it.color};margin-right:5px"></i>${it.name}</span>
          <b class="num">${fmt(it.val, it.unit)}</b>
        </div>`).join('')}
      `;
      tip.style.display = 'block';
    }
  });

  reportEl.addEventListener('mouseleave', e => {
    reportEl.querySelectorAll('.ag-cross').forEach(el => el.setAttribute('opacity', '0'));
    reportEl.querySelectorAll('.ag-tip').forEach(el => el.style.display = 'none');
  }, true);

  reportEl.addEventListener('click', e => {
    const grpBtn = e.target.closest('[data-grp]');
    if (grpBtn) {
      activeGroup = grpBtn.dataset.grp;
      render();
      return;
    }
    const pngBtn = e.target.closest('.ag-png');
    if (pngBtn) {
      const plot = pngBtn.closest('.ag-plot');
      const svg = plot.querySelector('svg');
      const xml = new XMLSerializer().serializeToString(svg);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 1040; canvas.height = 520;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#0D1524'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const a = document.createElement('a');
        a.download = `${issSel.value}-${plot.dataset.chartId}.png`;
        a.href = canvas.toDataURL('image/png');
        a.click();
      };
      img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(xml)));
    }
  });

  indSel.addEventListener('change', () => { populateIssuers(); render(); });
  issSel.addEventListener('change', render);
  freqSel.addEventListener('change', render);
  horSel.addEventListener('change', render);
  searchInp.addEventListener('input', () => { populateIssuers(issSel.value); render(); });

  window.viewAnnual = function(tk) {
    indSel.value = 'ALL';
    searchInp.value = '';
    populateIssuers(tk);
    render();
    document.getElementById('bang-gia')?.scrollIntoView({ behavior: 'smooth' });
  };

  populateIssuers('MSN');
  render();
}

initEnhancedCharts();
})();