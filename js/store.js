(function (global) {
  function hashPin(pin) { let h = 5381; const str = `mangir_pin_salt_${String(pin || '')}`; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0; return h.toString(16); }
  const DEFAULT_PIN_HASH = hashPin('1453');
  const STORAGE_KEY = 'midaspay_portfolio_v4';

  function createDemoState() {
    const fxRate = 51.4536, amdTotalQty = 1.170620873, amdPrice = 515.20, nvdaTotalQty = 0.706324645, nvdaPrice = 145.24, cashTryTotal = 0.34;
    const totalAssetsTry = (amdTotalQty * amdPrice + nvdaTotalQty * nvdaPrice) * fxRate;
    const costScale = (27629.0 - cashTryTotal) / totalAssetsTry;
    const amdAvgCost = Number((amdPrice * costScale).toFixed(4)), nvdaAvgCost = Number((nvdaPrice * costScale).toFixed(4));
    const sibAmdQty = Number((5000.0 / (amdAvgCost * fxRate)).toFixed(8)), meAmdQty = Number((amdTotalQty - sibAmdQty).toFixed(8));
    return {
      isDemo: false, adminPinHash: DEFAULT_PIN_HASH, fxRate, displayCurrency: 'TRY',
      names: { me: 'Ben', sibling: 'Kardeşim' },
      netInvestedTry: { me: 22629.0, sibling: 5000.0 },
      cash: { me: { TRY: cashTryTotal, USD: 0 }, sibling: { TRY: 0, USD: 0 } },
      realizedPnl: { me: { TRY: 0, USD: 0 }, sibling: { TRY: 0, USD: 0 } },
      assets: [
        { id: 'ast_amd', symbol: 'AMD', name: 'Advanced Micro Devices (Ortak)', market: 'US', currency: 'USD', price: amdPrice, holdings: { me: { qty: meAmdQty, avgCost: amdAvgCost }, sibling: { qty: sibAmdQty, avgCost: amdAvgCost } } },
        { id: 'ast_nvda', symbol: 'NVDA', name: 'NVIDIA Corp. (Sadece Ben)', market: 'US', currency: 'USD', price: nvdaPrice, holdings: { me: { qty: nvdaTotalQty, avgCost: nvdaAvgCost }, sibling: { qty: 0, avgCost: 0 } } },
      ],
      transactions: [
        { id: 'tx_init_me', date: '2026-12-21', owner: 'me', type: 'deposit', currency: 'TRY', amount: 22629.0, note: 'Başlangıç sermayesi (NVDA %100 + AMD ortak)' },
        { id: 'tx_init_sibling', date: '2026-12-21', owner: 'sibling', type: 'deposit', currency: 'TRY', amount: 5000.0, note: 'Başlangıç sermayesi (Sadece AMD)' },
      ],
      history: [
        { date: 'Başlangıç', totalTry: 27629.0, meTry: 22629.0, siblingTry: 5000.0, fxRate },
        { date: '2026-12-21', totalTry: 36310.65, meTry: 29739.52, siblingTry: 6571.13, fxRate },
      ],
    };
  }

  function createEmptyState(existingNames = { me: 'Ben', sibling: 'Kardeşim' }, fxRate = 51.45) { return { isDemo: false, adminPinHash: DEFAULT_PIN_HASH, fxRate, displayCurrency: 'TRY', names: { ...existingNames }, netInvestedTry: { me: 0, sibling: 0 }, cash: { me: { TRY: 0, USD: 0 }, sibling: { TRY: 0, USD: 0 } }, realizedPnl: { me: { TRY: 0, USD: 0 }, sibling: { TRY: 0, USD: 0 } }, assets: [], transactions: [], history: [] }; }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY); if (!raw) return createDemoState();
      const parsed = JSON.parse(raw); if (!parsed || !Array.isArray(parsed.assets)) return createDemoState();
      parsed.realizedPnl = parsed.realizedPnl || { me: { TRY: 0, USD: 0 }, sibling: { TRY: 0, USD: 0 } };
      parsed.cash = parsed.cash || { me: { TRY: 0, USD: 0 }, sibling: { TRY: 0, USD: 0 } };
      parsed.netInvestedTry = parsed.netInvestedTry || { me: 0, sibling: 0 };
      parsed.names = parsed.names || { me: 'Ben', sibling: 'Kardeşim' };
      parsed.transactions = Array.isArray(parsed.transactions) ? parsed.transactions : [];
      parsed.history = Array.isArray(parsed.history) ? parsed.history : [];
      parsed.fxRate = Number(parsed.fxRate) > 0 ? Number(parsed.fxRate) : 51.45;
      parsed.displayCurrency = parsed.displayCurrency === 'USD' ? 'USD' : 'TRY';
      parsed.adminPinHash = parsed.adminPinHash || DEFAULT_PIN_HASH;
      return parsed;
    } catch { return createDemoState(); }
  }

  function saveState(state) { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  function convertAmount(amount, fromCurrency, toCurrency, fxRate) { if (fromCurrency === toCurrency) return amount; if (fromCurrency === 'USD' && toCurrency === 'TRY') return amount * fxRate; if (fromCurrency === 'TRY' && toCurrency === 'USD') return fxRate > 0 ? amount / fxRate : 0; return amount; }

  function computePortfolioSummary(state, targetCurrency = state.displayCurrency, fxRate = state.fxRate) {
    const owners = ['me', 'sibling'];
    const summary = { currency: targetCurrency, fxRate, totalValue: 0, totalAssetsValue: 0, totalCashValue: 0, totalNetInvested: 0, totalPnl: 0, totalPnlPct: 0, persons: {}, assetRows: [] };
    for (const owner of owners) {
      const cashTry = Number(state.cash[owner]?.TRY || 0), cashUsd = Number(state.cash[owner]?.USD || 0);
      const cashInTarget = convertAmount(cashTry, 'TRY', targetCurrency, fxRate) + convertAmount(cashUsd, 'USD', targetCurrency, fxRate);
      summary.persons[owner] = { owner, name: state.names[owner] || (owner === 'me' ? 'Ben' : 'Kardeşim'), cashTry, cashUsd, cashValue: cashInTarget, assetsValue: 0, assetsCost: 0, unrealizedPnl: 0, totalValue: cashInTarget, totalPnl: 0, netInvestedTry: Number(state.netInvestedTry?.[owner] ?? 0), netInvested: 0, pnlPct: 0, sharePct: 0 };
    }
    for (const asset of state.assets) {
      const price = Number(asset.price) || 0, meQty = Number(asset.holdings?.me?.qty) || 0, meAvg = Number(asset.holdings?.me?.avgCost) || 0, sibQty = Number(asset.holdings?.sibling?.qty) || 0, sibAvg = Number(asset.holdings?.sibling?.avgCost) || 0;
      const meNativeVal = meQty * price, meNativeCost = meQty * meAvg, sibNativeVal = sibQty * price, sibNativeCost = sibQty * sibAvg;
      const meTargetVal = convertAmount(meNativeVal, asset.currency, targetCurrency, fxRate), meTargetCost = convertAmount(meNativeCost, asset.currency, targetCurrency, fxRate), sibTargetVal = convertAmount(sibNativeVal, asset.currency, targetCurrency, fxRate), sibTargetCost = convertAmount(sibNativeCost, asset.currency, targetCurrency, fxRate);
      summary.persons.me.assetsValue += meTargetVal; summary.persons.me.assetsCost += meTargetCost; summary.persons.me.unrealizedPnl += meTargetVal - meTargetCost;
      summary.persons.sibling.assetsValue += sibTargetVal; summary.persons.sibling.assetsCost += sibTargetCost; summary.persons.sibling.unrealizedPnl += sibTargetVal - sibTargetCost;
      const totalQty = meQty + sibQty, totalTargetVal = meTargetVal + sibTargetVal;
      summary.assetRows.push({ ...asset, totalQty, meNativeVal, meNativePnl: meNativeVal - meNativeCost, meNativePnlPct: meNativeCost > 0 ? ((meNativeVal - meNativeCost) / meNativeCost) * 100 : 0, sibNativeVal, sibNativePnl: sibNativeVal - sibNativeCost, sibNativePnlPct: sibNativeCost > 0 ? ((sibNativeVal - sibNativeCost) / sibNativeCost) * 100 : 0, meTargetVal, sibTargetVal, totalTargetVal, meSharePct: totalTargetVal > 0 ? (meTargetVal / totalTargetVal) * 100 : 0, sibSharePct: totalTargetVal > 0 ? (sibTargetVal / totalTargetVal) * 100 : 0 });
    }
    for (const owner of owners) {
      const p = summary.persons[owner]; p.totalValue = p.assetsValue + p.cashValue;
      const fixedTry = Number(state.netInvestedTry?.[owner]);
      if (Number.isFinite(fixedTry) && (fixedTry > 0 || state.transactions.length > 0)) { p.netInvested = targetCurrency === 'TRY' ? fixedTry : convertAmount(fixedTry, 'TRY', 'USD', fxRate); p.totalPnl = p.totalValue - p.netInvested; }
      else { p.netInvested = p.assetsCost + p.cashValue; p.totalPnl = p.unrealizedPnl; }
      p.pnlPct = p.netInvested > 0 ? (p.totalPnl / p.netInvested) * 100 : 0;
      summary.totalAssetsValue += p.assetsValue; summary.totalCashValue += p.cashValue; summary.totalValue += p.totalValue; summary.totalPnl += p.totalPnl; summary.totalNetInvested += p.netInvested;
    }
    for (const owner of owners) summary.persons[owner].sharePct = summary.totalValue > 0 ? (summary.persons[owner].totalValue / summary.totalValue) * 100 : 0;
    summary.totalPnlPct = summary.totalNetInvested > 0 ? (summary.totalPnl / summary.totalNetInvested) * 100 : 0;
    return summary;
  }

  function recordDailySnapshot(state) {
    const sumTry = computePortfolioSummary(state, 'TRY', state.fxRate); if (sumTry.totalValue <= 0) return;
    const today = new Date().toISOString().slice(0, 10); state.history = Array.isArray(state.history) ? state.history : [];
    const entry = { date: today, totalTry: Number(sumTry.totalValue.toFixed(2)), meTry: Number(sumTry.persons.me.totalValue.toFixed(2)), siblingTry: Number(sumTry.persons.sibling.totalValue.toFixed(2)), fxRate: Number(state.fxRate) };
    const idx = state.history.findIndex((h) => h.date === today);
    if (idx !== -1) state.history[idx] = entry; else { state.history.push(entry); if (state.history.length > 365) state.history = state.history.slice(-365); }
  }

  function formatMoney(value, currency = 'TRY', showSign = false) { const num = Number(value) || 0, formatted = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(num)); return `${num < 0 ? '-' : showSign && num > 0 ? '+' : ''}${currency === 'USD' ? '$' : '₺'}${formatted}`; }
  function formatQty(value) { return new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 6 }).format(Number(value) || 0); }
  function formatPct(value, showSign = false) { const num = Number(value) || 0; return `${showSign && num > 0 ? '+' : ''}%${num.toFixed(2).replace('.', ',')}`; }

  function generateCsvReport(state) {
    const summary = computePortfolioSummary(state, 'TRY', state.fxRate), meName = state.names.me, sibName = state.names.sibling;
    const rows = [['mangır — akıllı para yönetimi | Portföy Raporu', `USD/TRY Kuru: ${state.fxRate}`], [], ['Kişi', 'Toplam Değer (TL)', 'Pay (%)', 'Sabit Yatırılan (TL)', 'Kâr/Zarar (TL)', 'Nakit TL', 'Nakit USD'], [meName, summary.persons.me.totalValue.toFixed(2), summary.persons.me.sharePct.toFixed(2), summary.persons.me.netInvested.toFixed(2), summary.persons.me.totalPnl.toFixed(2), summary.persons.me.cashTry.toFixed(2), summary.persons.me.cashUsd.toFixed(2)], [sibName, summary.persons.sibling.totalValue.toFixed(2), summary.persons.sibling.sharePct.toFixed(2), summary.persons.sibling.netInvested.toFixed(2), summary.persons.sibling.totalPnl.toFixed(2), summary.persons.sibling.cashTry.toFixed(2), summary.persons.sibling.cashUsd.toFixed(2)], [], ['Sembol', 'Varlık Adı', 'Piyasa', 'Para Birimi', 'Güncel Fiyat', `${meName} Adet`, `${meName} Maliyet`, `${meName} Değer`, `${sibName} Adet`, `${sibName} Maliyet`, `${sibName} Değer`, 'Toplam Değer (TL)']];
    for (const row of summary.assetRows) rows.push([row.symbol, row.name || '', row.market, row.currency, row.price, row.holdings.me.qty, row.holdings.me.avgCost, row.meNativeVal.toFixed(2), row.holdings.sibling.qty, row.holdings.sibling.avgCost, row.sibNativeVal.toFixed(2), row.totalTargetVal.toFixed(2)]);
    return '\uFEFF' + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
  }

  global.MidasPay = global.MidasPay || {};
  global.MidasPay.Store = { createDemoState, createEmptyState, loadState, saveState, convertAmount, computePortfolioSummary, recordDailySnapshot, formatMoney, formatQty, formatPct, generateCsvReport, hashPin };
})(window);
