(function (global) {
  const { createDemoState, createEmptyState, loadState, saveState, convertAmount, computePortfolioSummary, recordDailySnapshot, formatMoney, formatQty, formatPct, generateCsvReport, hashPin } = global.MidasPay.Store;
  const { escapeHtml, renderShareDonut, renderAssetBreakdown, renderHistoryChart } = global.MidasPay.Charts;

  let state = loadState(), toastTimer = null, autoRefreshInterval = null, isFetchingLive = false;
  let isAdminUnlocked = sessionStorage.getItem('mangir_admin_unlocked') === '1';
  const API_BASE = window.location.protocol === 'http:' || window.location.protocol === 'https:' ? '' : 'http://127.0.0.1:3847';
  const $ = (id) => document.getElementById(id);

  function showToast(msg) { const el = $('toast'); el.textContent = msg; el.classList.remove('hidden'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add('hidden'), 3200); }
  function pnlClass(val) { if (val > 0.005) return 'pnl-pos'; if (val < -0.005) return 'pnl-neg'; return 'pnl-neutral'; }
  function marketBadge(m) { const map = { BIST: { label: 'BIST', cls: 'badge-bist' }, US: { label: 'ABD', cls: 'badge-us' }, FUND: { label: 'FON', cls: 'badge-fund' }, CRYPTO: { label: 'KRİPTO/EMTİA', cls: 'badge-crypto' } }; const x = map[m] || { label: m, cls: 'badge-info' }; return `<span class="badge ${x.cls}">${x.label}</span>`; }

  function applyAdminUi() {
    document.body.classList.toggle('readonly-mode', !isAdminUnlocked);
    const btn = $('adminLockBtn');
    if (btn) { if (isAdminUnlocked) { btn.textContent = '🔓 Yönetici (Kilitle)'; btn.className = 'btn btn-admin-unlocked'; } else { btn.textContent = '🔒 Yönetici Girişi'; btn.className = 'btn btn-outline'; } }
    const fxInput = $('fxRateInput'); if (fxInput) fxInput.readOnly = !isAdminUnlocked;
  }

  function persistAndRender() { recordDailySnapshot(state); saveState(state); renderAll(); }

  function renderAll() {
    const summary = computePortfolioSummary(state, state.displayCurrency, state.fxRate);
    const otherCurrency = state.displayCurrency === 'TRY' ? 'USD' : 'TRY';
    const otherSummary = computePortfolioSummary(state, otherCurrency, state.fxRate);
    $('fxRateInput').value = state.fxRate;
    $('demoBanner').classList.toggle('hidden', !state.isDemo);
    document.querySelectorAll('.toggle-btn').forEach((btn) => btn.classList.toggle('active', btn.dataset.currency === state.displayCurrency));
    updatePersonLabels();
    $('totalPortfolioValue').textContent = formatMoney(summary.totalValue, summary.currency);
    $('totalSecondaryValue').textContent = `≈ ${formatMoney(otherSummary.totalValue, otherCurrency)}`;
    $('totalNetInvested').textContent = formatMoney(summary.totalNetInvested, summary.currency);
    $('totalCashValue').textContent = formatMoney(summary.totalCashValue, summary.currency);
    const pnlEl = $('totalPnl'); pnlEl.textContent = `${formatMoney(summary.totalPnl, summary.currency, true)} (${formatPct(summary.totalPnlPct, true)})`; pnlEl.className = pnlClass(summary.totalPnl);
    renderShareDonut($('shareDonutContainer'), summary); renderAssetBreakdown($('assetBreakdownChart'), summary); renderHistoryChart($('historyChartContainer'), state.history, state.names);
    renderPersonCards(summary, otherSummary); renderCashStrip(summary); renderAssetsTable(summary); renderTransactionsTable(); syncSimulatorOptions(); renderSimulation();
  }

  function updatePersonLabels() {
    const me = state.names.me, sib = state.names.sibling;
    $('thPersonA').textContent = `${me} Payı`; $('thPersonB').textContent = `${sib} Payı`;
    $('assetModalPersonALabel').textContent = `${me} Payı`; $('assetModalPersonBLabel').textContent = `${sib} Payı`;
    $('txSharedMeLabel').textContent = `${me} Payı (%)`; $('txSharedSibLabel').textContent = `${sib} Payı (%)`;
    ['txOwner', 'txFilterOwner', 'simCashOwner'].forEach((id) => { const s = $(id); if (!s) return; for (const o of s.options) { if (o.value === 'me') o.textContent = me; if (o.value === 'sibling') o.textContent = sib; } });
  }

  function renderPersonCards(summary, otherSummary) {
    const cur = summary.currency, otherCur = otherSummary.currency;
    $('personCardsContainer').innerHTML = ['me', 'sibling'].map((owner) => {
      const p = summary.persons[owner], pO = otherSummary.persons[owner], isMe = owner === 'me';
      return `<div class="card person-card ${isMe ? 'person-me' : 'person-sibling'}"><div class="person-header"><div class="person-identity"><span class="person-dot" style="background: ${isMe ? 'var(--me-color)' : 'var(--sib-color)'}"></span><h3 class="card-title">${escapeHtml(p.name)}</h3></div><span class="person-share-badge">${formatPct(p.sharePct)}</span></div><div class="person-value">${formatMoney(p.totalValue, cur)}</div><div class="person-secondary">≈ ${formatMoney(pO.totalValue, otherCur)}</div><div class="person-stats"><div class="metric-item"><span class="metric-label">Sabit Ana Para</span><strong>${formatMoney(p.netInvested, cur)}</strong></div><div class="metric-item"><span class="metric-label">Net Kâr / Zarar</span><strong class="${pnlClass(p.totalPnl)}">${formatMoney(p.totalPnl, cur, true)}<span style="display:block;font-size:0.75rem">${formatPct(p.pnlPct, true)}</span></strong></div><div class="metric-item"><span class="metric-label">Varlık / Nakit</span><strong>${formatMoney(p.assetsValue, cur)}<span class="cell-sub" style="display:block">Nakit: ${formatMoney(p.cashValue, cur)}</span></strong></div></div></div>`;
    }).join('');
  }

  function renderCashStrip(summary) {
    $('cashStripContainer').innerHTML = ['me', 'sibling'].map((owner) => { const p = summary.persons[owner], isMe = owner === 'me'; return `<div class="cash-card"><div><span class="badge ${isMe ? 'badge-me' : 'badge-sib'}">${escapeHtml(p.name)} Nakit</span><div class="cell-sub" style="margin-top:4px">Toplam: ${formatMoney(p.cashValue, summary.currency)}</div></div><div class="cash-balances"><span>${formatMoney(p.cashTry, 'TRY')}</span><span>${formatMoney(p.cashUsd, 'USD')}</span></div></div>`; }).join('');
  }

  function renderAssetsTable(summary) {
    const filter = $('assetFilterMarket').value, rows = summary.assetRows.filter((r) => filter === 'ALL' || r.market === filter), tbody = $('assetsTableBody'), emptyEl = $('assetsEmptyState');
    if (rows.length === 0) { tbody.innerHTML = ''; emptyEl.classList.remove('hidden'); return; }
    emptyEl.classList.add('hidden');
    tbody.innerHTML = rows.map((row) => { const cur = row.currency; return `<tr><td><div class="asset-cell"><div class="asset-symbol-row"><span class="asset-symbol">${escapeHtml(row.symbol)}</span>${marketBadge(row.market)}</div><span class="asset-name">${escapeHtml(row.name || '—')}</span></div></td><td class="num"><div style="display:inline-flex;align-items:center;gap:4px"><span class="cell-sub">${cur === 'USD' ? '$' : '₺'}</span><input type="number" class="inline-price-input" step="any" min="0" value="${row.price}" data-price-id="${row.id}" /></div>${typeof row.dailyChangePct === 'number' ? `<div class="cell-sub ${pnlClass(row.dailyChangePct)}" style="margin-top:3px">${row.isExtended ? '☀ ' : ''}Günlük: ${formatPct(row.dailyChangePct, true)}</div>` : ''}</td><td class="num"><div class="cell-main">${formatQty(row.holdings.me.qty)} adet</div><div class="cell-sub">${formatMoney(row.meNativeVal, cur)} (${row.meSharePct.toFixed(1)}%)</div><div class="cell-sub ${pnlClass(row.meNativePnl)}">${formatMoney(row.meNativePnl, cur, true)} (${formatPct(row.meNativePnlPct, true)})</div></td><td class="num"><div class="cell-main">${formatQty(row.holdings.sibling.qty)} adet</div><div class="cell-sub">${formatMoney(row.sibNativeVal, cur)} (${row.sibSharePct.toFixed(1)}%)</div><div class="cell-sub ${pnlClass(row.sibNativePnl)}">${formatMoney(row.sibNativePnl, cur, true)} (${formatPct(row.sibNativePnlPct, true)})</div></td><td class="num"><div class="cell-main">${formatMoney(row.totalTargetVal, summary.currency)}</div><div class="cell-sub">${formatQty(row.totalQty)} adet toplam</div></td><td class="actions-col"><button type="button" class="btn btn-sm btn-ghost admin-only" data-edit-asset="${row.id}">Düzenle</button><button type="button" class="btn btn-sm btn-danger admin-only" data-delete-asset="${row.id}">✕</button></td></tr>`; }).join('');
  }

  function renderTransactionsTable() {
    const ownerFilter = $('txFilterOwner').value, typeFilter = $('txFilterType').value;
    const filtered = [...state.transactions].sort((a, b) => (b.date || '').localeCompare(a.date || '') || String(b.id).localeCompare(String(a.id))).filter((t) => (ownerFilter === 'ALL' || t.owner === ownerFilter || t.owner === 'both') && (typeFilter === 'ALL' || t.type === typeFilter));
    const tbody = $('txTableBody'), emptyEl = $('txEmptyState');
    if (filtered.length === 0) { tbody.innerHTML = ''; emptyEl.classList.remove('hidden'); return; }
    emptyEl.classList.add('hidden');
    const typeLabels = { deposit: { text: 'Para Girişi', cls: 'pnl-pos' }, withdraw: { text: 'Para Çıkışı', cls: 'pnl-neg' }, fx_convert: { text: 'Döviz Çevir', cls: 'badge-info' }, buy: { text: 'Varlık Alımı', cls: 'badge-bist' }, sell: { text: 'Varlık Satışı', cls: 'badge-crypto' }, dividend: { text: 'Temettü', cls: 'pnl-pos' } };
    tbody.innerHTML = filtered.map((tx) => {
      const ownerName = tx.owner === 'both' ? 'Ortak' : state.names[tx.owner] || tx.owner, ownerCls = tx.owner === 'both' ? 'badge-info' : tx.owner === 'me' ? 'badge-me' : 'badge-sib', meta = typeLabels[tx.type] || { text: tx.type, cls: '' };
      let detail = escapeHtml(tx.note || 'Nakit hareketi'), qtyPrice = '—';
      if (tx.type === 'buy' || tx.type === 'sell') { detail = `<strong>${escapeHtml(tx.assetSymbol || '—')}</strong>${tx.commission > 0 ? ` · Kom: ${formatMoney(tx.commission, tx.currency)}` : ''}${tx.note ? ` · ${escapeHtml(tx.note)}` : ''}`; qtyPrice = `${formatQty(tx.qty)} × ${formatMoney(tx.unitPrice, tx.currency)}`; }
      else if (tx.type === 'fx_convert') { detail = `${tx.fxDir === 'TRY_TO_USD' ? 'TL → USD' : 'USD → TL'} @ ₺${tx.fxRate}`; qtyPrice = `${formatMoney(tx.fromAmount, tx.fromCurrency)} → ${formatMoney(tx.toAmount, tx.toCurrency)}`; }
      else if (tx.type === 'dividend') { detail = `<strong>${escapeHtml(tx.assetSymbol || '—')}</strong> temettü`; qtyPrice = `${escapeHtml(state.names.me)}: ${formatMoney(tx.meShare || 0, tx.currency)} · ${escapeHtml(state.names.sibling)}: ${formatMoney(tx.sibShare || 0, tx.currency)}`; }
      const sign = tx.type === 'withdraw' ? '-' : tx.type === 'deposit' || tx.type === 'dividend' ? '+' : '', amountCls = tx.type === 'deposit' || tx.type === 'dividend' ? 'pnl-pos' : tx.type === 'withdraw' ? 'pnl-neg' : '';
      const undoBtn = tx.undoData ? `<button type="button" class="btn btn-sm btn-outline admin-only" data-undo-tx="${tx.id}">↩ Geri Al</button>` : '';
      return `<tr><td>${escapeHtml(tx.date || '—')}</td><td><span class="badge ${ownerCls}">${escapeHtml(ownerName)}</span></td><td><strong class="${meta.cls}">${meta.text}</strong></td><td>${detail}</td><td class="num">${qtyPrice}</td><td class="num"><strong class="${amountCls}">${sign}${formatMoney(tx.amount, tx.currency)}</strong></td><td class="actions-col">${undoBtn}<button type="button" class="btn btn-sm btn-ghost admin-only" data-delete-tx="${tx.id}">Sil</button></td></tr>`;
    }).join('');
  }

  function copyWhatsappSummary() {
    const sum = computePortfolioSummary(state, 'TRY', state.fxRate), me = sum.persons.me, sib = sum.persons.sibling;
    const nowStr = new Date().toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const assetLines = state.assets.map((a) => `• ${a.symbol}: ${formatMoney(a.price, a.currency)}${typeof a.dailyChangePct === 'number' ? ` (${formatPct(a.dailyChangePct, true)})` : ''}`).join('\n');
    const text = [`📊 *mangır — Portföy Özeti* (${nowStr})`, `💵 Dolar Kuru: ₺${state.fxRate.toFixed(4).replace('.', ',')}`, ``, `💰 *Toplam:* ${formatMoney(sum.totalValue, 'TRY')} (${formatMoney(sum.totalPnl, 'TRY', true)} / ${formatPct(sum.totalPnlPct, true)})`, `👤 *${me.name} (${formatPct(me.sharePct)}):* ${formatMoney(me.totalValue, 'TRY')} (${formatMoney(me.totalPnl, 'TRY', true)} / ${formatPct(me.pnlPct, true)})`, `🤝 *${sib.name} (${formatPct(sib.sharePct)}):* ${formatMoney(sib.totalValue, 'TRY')} (${formatMoney(sib.totalPnl, 'TRY', true)} / ${formatPct(sib.pnlPct, true)})`, ``, `📈 *Güncel Fiyatlar:*`, assetLines].join('\n');
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => showToast('WhatsApp özeti kopyalandı!'), () => fallbackCopy(text)); else fallbackCopy(text);
  }
  function fallbackCopy(text) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); showToast('Kopyalandı!'); }

  function syncSimulatorOptions() {
    const sel = $('simTargetAsset'), prev = sel.value || 'ALL';
    sel.innerHTML = `<option value="ALL">Tüm Varlıklar (Genel Piyasa)</option>`;
    for (const a of state.assets) sel.innerHTML += `<option value="${a.id}">${escapeHtml(a.symbol)} — ${escapeHtml(a.name || a.market)}</option>`;
    if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
    const fxSlider = $('simFxSlider'); if (!fxSlider.dataset.userTouched) { fxSlider.min = Math.max(10, Math.floor(state.fxRate * 0.5)); fxSlider.max = Math.ceil(state.fxRate * 2.0); fxSlider.value = state.fxRate; }
    $('simFxLabel').textContent = formatMoney(Number(fxSlider.value), 'TRY');
  }

  function renderSimulation() {
    const cur = state.displayCurrency, baseSummary = computePortfolioSummary(state, cur, state.fxRate);
    const targetAsset = $('simTargetAsset').value, pctChange = Number($('simPriceChange').value) || 0, cashOwner = $('simCashOwner').value, cashDir = $('simCashDirection').value, cashAmount = Math.max(0, Number($('simCashAmount').value) || 0), cashCurrency = $('simCashCurrency').value, simFx = Number($('simFxSlider').value) || state.fxRate;
    $('simPriceChangeLabel').textContent = `${pctChange > 0 ? '+' : ''}%${pctChange}`; $('simFxLabel').textContent = formatMoney(simFx, 'TRY');
    const simState = JSON.parse(JSON.stringify(state)), factor = 1 + pctChange / 100;
    for (const asset of simState.assets) if (targetAsset === 'ALL' || asset.id === targetAsset) asset.price = Math.max(0, Number(asset.price) * factor);
    if (cashAmount > 0) { const signed = cashDir === 'withdraw' ? -cashAmount : cashAmount; simState.cash[cashOwner][cashCurrency] = (Number(simState.cash[cashOwner][cashCurrency]) || 0) + signed; simState.netInvestedTry[cashOwner] = (Number(simState.netInvestedTry[cashOwner]) || 0) + convertAmount(signed, cashCurrency, 'TRY', simFx); }
    const simSummary = computePortfolioSummary(simState, cur, simFx), totalDiff = simSummary.totalValue - baseSummary.totalValue;
    $('simResultsContainer').innerHTML = `<div class="sim-compare-card"><div class="card-header-row" style="margin-bottom:4px"><span class="card-kicker">TOPLAM PORTFÖY</span><span class="sim-delta-pill ${pnlClass(totalDiff)}" style="background:rgba(255,255,255,0.05)">Fark: ${formatMoney(totalDiff, cur, true)}</span></div><div class="sim-compare-grid"><div><div class="cell-sub">Mevcut</div><strong style="font-size:1.15rem">${formatMoney(baseSummary.totalValue, cur)}</strong></div><div class="sim-arrow">→</div><div style="text-align:right"><div class="cell-sub">Senaryo Sonrası</div><strong style="font-size:1.25rem">${formatMoney(simSummary.totalValue, cur)}</strong></div></div></div>${['me', 'sibling'].map((owner) => { const b = baseSummary.persons[owner], s = simSummary.persons[owner], valDiff = s.totalValue - b.totalValue, shareDiff = s.sharePct - b.sharePct, isMe = owner === 'me'; return `<div class="sim-compare-card" style="border-left: 3px solid ${isMe ? 'var(--me-color)' : 'var(--sib-color)'}"><div class="card-header-row" style="margin-bottom:4px"><strong>${escapeHtml(b.name)}</strong><span class="badge ${isMe ? 'badge-me' : 'badge-sib'}">Pay: ${formatPct(b.sharePct)} → ${formatPct(s.sharePct)} (${shareDiff >= 0 ? '+' : ''}${shareDiff.toFixed(2)} puan)</span></div><div class="sim-compare-grid"><div><div class="cell-sub">Mevcut Değer</div><strong>${formatMoney(b.totalValue, cur)}</strong></div><div class="sim-arrow">→</div><div style="text-align:right"><div class="cell-sub">Yeni Değer</div><strong style="font-size:1.15rem">${formatMoney(s.totalValue, cur)}</strong><div class="cell-sub ${pnlClass(valDiff)}">${formatMoney(valDiff, cur, true)}</div></div></div></div>`; }).join('')}`;
  }

  function openModal(id) { $(id).classList.remove('hidden'); }
  function closeModal(id) { $(id).classList.add('hidden'); }
  function openAddAssetModal(editId = null) { $('assetForm').reset(); $('assetEditId').value = editId || ''; if (editId) { const a = state.assets.find((x) => x.id === editId); if (!a) return; $('assetModalTitle').textContent = `${a.symbol} Düzenle`; $('assetSymbol').value = a.symbol; $('assetName').value = a.name || ''; $('assetMarket').value = a.market; $('assetCurrency').value = a.currency; $('assetPrice').value = a.price; $('assetMyQty').value = a.holdings.me.qty; $('assetMyAvgCost').value = a.holdings.me.avgCost; $('assetSibQty').value = a.holdings.sibling.qty; $('assetSibAvgCost').value = a.holdings.sibling.avgCost; } else { $('assetModalTitle').textContent = 'Yeni Varlık Ekle'; $('assetCurrency').value = 'TRY'; } openModal('assetModal'); }
  function handleAssetSubmit(e) { e.preventDefault(); const editId = $('assetEditId').value, symbol = $('assetSymbol').value.trim().toUpperCase(); if (!symbol) return; const payload = { id: editId || `ast_${Date.now()}`, symbol, name: $('assetName').value.trim(), market: $('assetMarket').value, currency: $('assetCurrency').value, price: Number($('assetPrice').value) || 0, holdings: { me: { qty: Math.max(0, Number($('assetMyQty').value) || 0), avgCost: Math.max(0, Number($('assetMyAvgCost').value) || 0) }, sibling: { qty: Math.max(0, Number($('assetSibQty').value) || 0), avgCost: Math.max(0, Number($('assetSibAvgCost').value) || 0) } } }; if (editId) { const idx = state.assets.findIndex((a) => a.id === editId); if (idx !== -1) state.assets[idx] = payload; } else { state.assets.push(payload); state.isDemo = false; } closeModal('assetModal'); persistAndRender(); showToast(`${symbol} kaydedildi.`); }
  function openTxModal(defaultType = 'deposit') { $('txForm').reset(); $('txDate').value = new Date().toISOString().slice(0, 10); $('txFxRate').value = state.fxRate; const opts = state.assets.length > 0 ? state.assets.map((a) => `<option value="${a.id}">${escapeHtml(a.symbol)} (${a.currency}) — Güncel: ${a.price}</option>`).join('') : `<option value="">Önce varlık ekleyin</option>`; $('txAssetId').innerHTML = opts; $('txDivAssetId').innerHTML = opts; setTxType(defaultType); syncTxAssetPrice(); updateTxPreview(); openModal('txModal'); }
  function setTxType(type) { $('txType').value = type; document.querySelectorAll('.tx-type-btn').forEach((b) => b.classList.toggle('active', b.dataset.txType === type)); const isCash = type === 'deposit' || type === 'withdraw', isFx = type === 'fx_convert', isTrade = type === 'buy' || type === 'sell', isDiv = type === 'dividend'; $('txCashFields').classList.toggle('hidden', !isCash); $('txFxFields').classList.toggle('hidden', !isFx); $('txAssetFields').classList.toggle('hidden', !isTrade); $('txDividendFields').classList.toggle('hidden', !isDiv); $('txOwnerGroup').classList.toggle('hidden', isDiv); $('txOwnerBothOpt').classList.toggle('hidden', type !== 'buy'); if (type !== 'buy' && $('txOwner').value === 'both') $('txOwner').value = 'me'; $('txSharedSplitBox').classList.toggle('hidden', !(type === 'buy' && $('txOwner').value === 'both')); $('txAffectCashLabel').textContent = type === 'buy' ? 'Tutarı (+ komisyonu) nakitten otomatik düş' : 'Satış net tutarını (- komisyon) nakde otomatik ekle'; if (isFx) { $('txFxRate').value = state.fxRate; updateFxDirLabel(); } updateTxPreview(); }
  function updateFxDirLabel() { $('txFxAmountLabel').textContent = $('txFxDir').value === 'TRY_TO_USD' ? 'Çevrilecek TL Tutarı *' : 'Çevrilecek USD Tutarı *'; }
  function syncTxAssetPrice() { const a = state.assets.find((x) => x.id === $('txAssetId').value); if (a) { $('txUnitPrice').value = a.price; $('txCommission').value = a.market === 'US' ? 1.5 : 0; const tq = (a.holdings.me.qty || 0) + (a.holdings.sibling.qty || 0); if (tq > 0) { const mp = Number(((a.holdings.me.qty / tq) * 100).toFixed(1)); $('txSharedMePct').value = mp; $('txSharedSibPct').value = Number((100 - mp).toFixed(1)); } } }
  function updateTxPreview() { const type = $('txType').value, owner = $('txOwner').value, ownerName = owner === 'both' ? 'Ortak' : state.names[owner] || owner, box = $('txPreviewBox'); if (type === 'deposit' || type === 'withdraw') { const amt = Number($('txAmount').value) || 0, cur = $('txCurrency').value; box.innerHTML = `<strong>Özet:</strong> ${escapeHtml(ownerName)} için <strong>${formatMoney(amt, cur)}</strong> (≈ ${formatMoney(convertAmount(amt, cur, 'TRY', state.fxRate), 'TRY')}).`; } else if (type === 'fx_convert') { const dir = $('txFxDir').value, rate = Number($('txFxRate').value) || state.fxRate, amt = Number($('txFxAmount').value) || 0, res = dir === 'TRY_TO_USD' ? (rate > 0 ? amt / rate : 0) : amt * rate; box.innerHTML = `<strong>Özet:</strong> ${formatMoney(amt, dir === 'TRY_TO_USD' ? 'TRY' : 'USD')} → ${formatMoney(res, dir === 'TRY_TO_USD' ? 'USD' : 'TRY')}`; } else if (type === 'dividend') { const a = state.assets.find((x) => x.id === $('txDivAssetId').value), amt = Number($('txDivAmount').value) || 0; if (!a) { box.innerHTML = 'Varlık seçin.'; return; } const tq = (a.holdings.me.qty || 0) + (a.holdings.sibling.qty || 0); box.innerHTML = `<strong>Temettü:</strong> ${escapeHtml(state.names.me)}: ${formatMoney(tq > 0 ? amt * (a.holdings.me.qty / tq) : 0, a.currency)} · ${escapeHtml(state.names.sibling)}: ${formatMoney(tq > 0 ? amt * (a.holdings.sibling.qty / tq) : 0, a.currency)}`; } else { const a = state.assets.find((x) => x.id === $('txAssetId').value), qty = Number($('txQty').value) || 0, p = Number($('txUnitPrice').value) || 0, c = Math.max(0, Number($('txCommission').value) || 0); if (!a) { box.innerHTML = 'Varlık seçin.'; return; } const net = type === 'buy' ? qty * p + c : Math.max(0, qty * p - c); box.innerHTML = `<strong>Özet:</strong> ${formatQty(qty)} adet ${escapeHtml(a.symbol)} · Net: <strong>${formatMoney(net, a.currency)}</strong>.`; } }

  function handleTxSubmit(e) {
    e.preventDefault(); const type = $('txType').value, owner = $('txOwner').value, date = $('txDate').value, note = $('txNote').value.trim();
    if (type === 'deposit' || type === 'withdraw') { const amount = Number($('txAmount').value), currency = $('txCurrency').value; if (!(amount > 0)) return showToast('Geçerli tutar girin.'); const delta = type === 'deposit' ? amount : -amount, deltaTry = convertAmount(delta, currency, 'TRY', state.fxRate); state.cash[owner][currency] = (Number(state.cash[owner][currency]) || 0) + delta; state.netInvestedTry[owner] = (Number(state.netInvestedTry[owner]) || 0) + deltaTry; state.transactions.push({ id: `tx_${Date.now()}`, date, owner, type, currency, amount, note, undoData: { kind: 'cash_flow', owner, currency, delta, deltaTry } }); state.isDemo = false; closeModal('txModal'); persistAndRender(); showToast('Kaydedildi.'); return; }
    if (type === 'fx_convert') { const fxDir = $('txFxDir').value, fxRate = Number($('txFxRate').value), fromAmount = Number($('txFxAmount').value); if (!(fromAmount > 0) || !(fxRate > 0)) return showToast('Geçerli tutar/kur girin.'); const fromCurrency = fxDir === 'TRY_TO_USD' ? 'TRY' : 'USD', toCurrency = fxDir === 'TRY_TO_USD' ? 'USD' : 'TRY', toAmount = fxDir === 'TRY_TO_USD' ? fromAmount / fxRate : fromAmount * fxRate; state.cash[owner][fromCurrency] = (Number(state.cash[owner][fromCurrency]) || 0) - fromAmount; state.cash[owner][toCurrency] = (Number(state.cash[owner][toCurrency]) || 0) + toAmount; state.transactions.push({ id: `tx_${Date.now()}`, date, owner, type: 'fx_convert', fxDir, fxRate, fromCurrency, toCurrency, fromAmount, toAmount, currency: toCurrency, amount: toAmount, note, undoData: { kind: 'fx_convert', owner, fromCurrency, toCurrency, fromAmount, toAmount } }); closeModal('txModal'); persistAndRender(); showToast('Döviz çevrildi.'); return; }
    if (type === 'dividend') { const a = state.assets.find((x) => x.id === $('txDivAssetId').value), amount = Number($('txDivAmount').value); if (!a || !(amount > 0)) return showToast('Geçerli tutar girin.'); const tq = (a.holdings.me.qty || 0) + (a.holdings.sibling.qty || 0); if (!(tq > 0)) return showToast('Adet yok.'); const meShare = amount * (a.holdings.me.qty / tq), sibShare = amount * (a.holdings.sibling.qty / tq); state.cash.me[a.currency] = (Number(state.cash.me[a.currency]) || 0) + meShare; state.cash.sibling[a.currency] = (Number(state.cash.sibling[a.currency]) || 0) + sibShare; state.transactions.push({ id: `tx_${Date.now()}`, date, owner: 'both', type: 'dividend', assetId: a.id, assetSymbol: a.symbol, currency: a.currency, amount, meShare, sibShare, note, undoData: { kind: 'dividend', currency: a.currency, meShare, sibShare } }); closeModal('txModal'); persistAndRender(); showToast('Temettü dağıtıldı.'); return; }
    const a = state.assets.find((x) => x.id === $('txAssetId').value); if (!a) return showToast('Varlık seçin.');
    const qty = Number($('txQty').value), unitPrice = Number($('txUnitPrice').value), commission = Math.max(0, Number($('txCommission').value) || 0), affectCash = $('txAffectCash').checked;
    if (!(qty > 0) || !(unitPrice >= 0)) return showToast('Geçerli adet/fiyat girin.');
    const prevHoldings = JSON.parse(JSON.stringify(a.holdings)), prevCash = JSON.parse(JSON.stringify(state.cash)), gross = qty * unitPrice;
    if (type === 'buy' && owner === 'both') { const mp = Math.max(0, Math.min(100, Number($('txSharedMePct').value) || 0)), sp = Math.max(0, 100 - mp); for (const s of [{ who: 'me', ratio: mp / 100 }, { who: 'sibling', ratio: sp / 100 }]) { if (s.ratio <= 0) continue; const pq = qty * s.ratio, pt = (gross + commission) * s.ratio, h = a.holdings[s.who], pc = (Number(h.qty) || 0) * (Number(h.avgCost) || 0), nq = (Number(h.qty) || 0) + pq; h.avgCost = nq > 0 ? (pc + pt) / nq : unitPrice; h.qty = Number(nq.toFixed(8)); if (affectCash) state.cash[s.who][a.currency] = (Number(state.cash[s.who][a.currency]) || 0) - pt; } }
    else if (type === 'buy') { const h = a.holdings[owner], tc = gross + commission, pq = Number(h.qty) || 0, pc = pq * (Number(h.avgCost) || 0), nq = pq + qty; h.avgCost = nq > 0 ? (pc + tc) / nq : unitPrice; h.qty = Number(nq.toFixed(8)); if (affectCash) state.cash[owner][a.currency] = (Number(state.cash[owner][a.currency]) || 0) - tc; }
    else { const h = a.holdings[owner], pq = Number(h.qty) || 0; if (qty > pq + 1e-8) return showToast('Yetersiz adet.'); h.qty = Number(Math.max(0, pq - qty).toFixed(8)); if (affectCash) state.cash[owner][a.currency] = (Number(state.cash[owner][a.currency]) || 0) + Math.max(0, gross - commission); }
    a.price = unitPrice;
    state.transactions.push({ id: `tx_${Date.now()}`, date, owner, type, assetId: a.id, assetSymbol: a.symbol, currency: a.currency, qty, unitPrice, commission, amount: type === 'buy' ? gross + commission : Math.max(0, gross - commission), affectCash, note, undoData: { kind: 'trade', assetId: a.id, prevHoldings, prevCash } });
    state.isDemo = false; closeModal('txModal'); persistAndRender(); showToast('İşlem uygulandı.');
  }

  function undoTransaction(txId) { const tx = state.transactions.find((t) => t.id === txId); if (!tx || !tx.undoData) return; const u = tx.undoData; if (u.kind === 'cash_flow') { state.cash[u.owner][u.currency] = (Number(state.cash[u.owner][u.currency]) || 0) - u.delta; state.netInvestedTry[u.owner] = (Number(state.netInvestedTry[u.owner]) || 0) - u.deltaTry; } else if (u.kind === 'fx_convert') { state.cash[u.owner][u.fromCurrency] = (Number(state.cash[u.owner][u.fromCurrency]) || 0) + u.fromAmount; state.cash[u.owner][u.toCurrency] = (Number(state.cash[u.owner][u.toCurrency]) || 0) - u.toAmount; } else if (u.kind === 'dividend') { state.cash.me[u.currency] = (Number(state.cash.me[u.currency]) || 0) - u.meShare; state.cash.sibling[u.currency] = (Number(state.cash.sibling[u.currency]) || 0) - u.sibShare; } else if (u.kind === 'trade') { const a = state.assets.find((x) => x.id === u.assetId); if (a) a.holdings = u.prevHoldings; state.cash = u.prevCash; } state.transactions = state.transactions.filter((t) => t.id !== txId); persistAndRender(); showToast('İşlem geri alındı.'); }

  function toYahooSymbol(asset) { const sym = (asset.symbol || '').trim().toUpperCase(); if (!sym) return null; if (asset.market === 'BIST') return sym.endsWith('.IS') ? sym : `${sym}.IS`; if (asset.market === 'CRYPTO') return sym.includes('-') ? sym : `${sym}-USD`; if (asset.market === 'FUND') return null; return sym; }
  function setLiveStatus(status, text) { const d = $('liveDot'), l = $('liveStatusText'); if (d) { d.classList.remove('online', 'offline'); if (status) d.classList.add(status); } if (l) l.textContent = text; }
  function updateFxBadge(online, changePct) { const d = $('fxLiveDot'), b = $('fxChangeBadge'); if (d) d.classList.toggle('online', Boolean(online)); if (b) { if (typeof changePct === 'number' && !Number.isNaN(changePct)) { b.textContent = formatPct(changePct, true); b.className = `fx-change ${pnlClass(changePct)}`; } else b.textContent = ''; } }

  async function refreshLivePrices(silent = false) {
    if (isFetchingLive) return; isFetchingLive = true;
    const btn = $('refreshLiveBtn'); if (btn) { btn.disabled = true; btn.textContent = '⏳ Güncelleniyor...'; }
    try {
      const symbolMap = new Map(); for (const a of state.assets) { const ys = toYahooSymbol(a); if (ys) symbolMap.set(ys, a); }
      const res = await fetch(`${API_BASE}/api/quotes?symbols=${encodeURIComponent([...symbolMap.keys(), 'USDTRY=X'].join(','))}`);
      if (!res.ok) throw new Error();
      const data = await res.json(), quotes = data.quotes || {};
      let updatedCount = 0;
      for (const [ys, a] of symbolMap.entries()) { const q = quotes[ys]; if (q && q.price > 0) { a.price = Number(q.price.toFixed(4)); a.dailyChangePct = q.changePct; a.isExtended = Boolean(q.isExtended); updatedCount++; } }
      const fxQ = quotes['USDTRY=X'];
      if (fxQ && fxQ.price > 0) { state.fxRate = Number(fxQ.price.toFixed(4)); state.fxChangePct = fxQ.changePct; delete $('simFxSlider').dataset.userTouched; updateFxBadge(true, fxQ.changePct); }
      persistAndRender();
      const nowStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setLiveStatus('online', `Canlı: ${updatedCount} hisse + USD/TRY ₺${state.fxRate.toFixed(4).replace('.', ',')} · Son: ${nowStr}`);
      if (!silent) showToast(`Fiyatlar ve USD/TRY (₺${state.fxRate.toFixed(4)}) güncellendi.`);
    } catch {
      const fxOk = await fetchLiveUsdTry(true);
      setLiveStatus('offline', fxOk ? `USD/TRY canlı (₺${state.fxRate.toFixed(4).replace('.', ',')}).` : 'Canlı fiyat bağlantısı bekleniyor...');
      if (!silent) showToast('Canlı fiyatlar şu an alınamadı.');
    } finally { isFetchingLive = false; if (btn) { btn.disabled = false; btn.textContent = '⚡ Canlı Güncelle'; } }
  }

  function configureAutoRefresh() { clearInterval(autoRefreshInterval); if ($('autoRefreshToggle')?.checked) autoRefreshInterval = setInterval(() => refreshLivePrices(true), Number($('refreshIntervalSelect')?.value) || 15000); }

  async function fetchLiveUsdTry(silent = false) {
    const btn = $('fetchFxBtn'); if (btn) { btn.disabled = true; btn.textContent = '…'; }
    try {
      try { const lr = await fetch(`${API_BASE}/api/quotes?symbols=USDTRY%3DX`); if (lr.ok) { const ld = await lr.json(), q = ld?.quotes?.['USDTRY=X']; if (q && q.price > 0) { state.fxRate = Number(q.price.toFixed(4)); updateFxBadge(true, q.changePct); persistAndRender(); if (!silent) showToast(`USD/TRY: ₺${state.fxRate}`); return true; } } } catch {}
      const r = await fetch('https://open.er-api.com/v6/latest/USD'), d = await r.json(), rate = Number(d?.rates?.TRY);
      if (rate > 0) { state.fxRate = Number(rate.toFixed(4)); updateFxBadge(true, null); persistAndRender(); if (!silent) showToast(`USD/TRY: ₺${state.fxRate}`); return true; }
      return false;
    } catch { return false; } finally { if (btn) { btn.disabled = false; btn.textContent = '↻'; } }
  }

  function loadLanInfo() { const box = $('lanUrlBox'), url = window.location.origin; box.innerHTML = `<code>${escapeHtml(url)}</code><button type="button" class="btn btn-sm btn-outline" id="copyLanUrlBtn">Kopyala</button>`; $('copyLanUrlBtn').addEventListener('click', () => { if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url); else fallbackCopy(url); showToast('Adres kopyalandı!'); }); }
  function downloadFile(content, filename, mimeType) { const blob = new Blob([content], { type: mimeType }), url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url); }

  function bindEvents() {
    document.querySelectorAll('.tab-btn').forEach((btn) => btn.addEventListener('click', () => { document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active')); document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active')); btn.classList.add('active'); $(`tab-${btn.dataset.tab}`).classList.add('active'); }));
    document.querySelectorAll('[data-jump-tab]').forEach((btn) => btn.addEventListener('click', () => { const t = document.querySelector(`.tab-btn[data-tab="${btn.dataset.jumpTab}"]`); if (t) t.click(); }));
    document.querySelectorAll('.toggle-btn').forEach((btn) => btn.addEventListener('click', () => { state.displayCurrency = btn.dataset.currency; persistAndRender(); }));
    $('fxRateInput').addEventListener('change', (e) => { const v = Number(e.target.value); if (v > 0) { state.fxRate = v; delete $('simFxSlider').dataset.userTouched; persistAndRender(); } });
    $('fetchFxBtn').addEventListener('click', () => fetchLiveUsdTry(false));
    $('refreshLiveBtn').addEventListener('click', () => refreshLivePrices(false));
    $('autoRefreshToggle').addEventListener('change', configureAutoRefresh);
    $('refreshIntervalSelect').addEventListener('change', configureAutoRefresh);
    $('copyWhatsappBtn').addEventListener('click', copyWhatsappSummary);
    $('adminLockBtn').addEventListener('click', () => { if (isAdminUnlocked) { isAdminUnlocked = false; sessionStorage.removeItem('mangir_admin_unlocked'); applyAdminUi(); showToast('Salt Okunur moda geçildi.'); } else { $('pinForm').reset(); openModal('pinModal'); setTimeout(() => $('pinInput').focus(), 50); } });
    $('pinForm').addEventListener('submit', (e) => { e.preventDefault(); if (hashPin($('pinInput').value) === state.adminPinHash) { isAdminUnlocked = true; sessionStorage.setItem('mangir_admin_unlocked', '1'); closeModal('pinModal'); applyAdminUi(); showToast('Yönetici modu açıldı.'); } else { showToast('Hatalı şifre!'); $('pinInput').select(); } });
    $('savePinBtn').addEventListener('click', () => { const np = $('settingNewPin').value.trim(); if (np.length < 4) return showToast('En az 4 karakter.'); state.adminPinHash = hashPin(np); $('settingNewPin').value = ''; persistAndRender(); showToast('Şifre güncellendi.'); });
    $('clearDemoBtn').addEventListener('click', () => { if (confirm('Boş başlansın mı?')) { state = createEmptyState(state.names, state.fxRate); persistAndRender(); } });
    document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal(b.dataset.close)));
    document.querySelectorAll('.modal-backdrop').forEach((bd) => bd.addEventListener('click', (e) => { if (e.target === bd) bd.classList.add('hidden'); }));
    $('openAddAssetBtn').addEventListener('click', () => openAddAssetModal());
    $('emptyAddAssetBtn').addEventListener('click', () => openAddAssetModal());
    $('assetMarket').addEventListener('change', (e) => { $('assetCurrency').value = e.target.value === 'US' || e.target.value === 'CRYPTO' ? 'USD' : 'TRY'; });
    $('assetForm').addEventListener('submit', handleAssetSubmit);
    $('assetsTableBody').addEventListener('change', (e) => { const inp = e.target.closest('[data-price-id]'); if (!inp) return; const a = state.assets.find((x) => x.id === inp.dataset.priceId), v = Number(inp.value); if (a && v >= 0) { a.price = v; persistAndRender(); } });
    $('assetsTableBody').addEventListener('click', (e) => { const eb = e.target.closest('[data-edit-asset]'); if (eb) return openAddAssetModal(eb.dataset.editAsset); const db = e.target.closest('[data-delete-asset]'); if (db) { const a = state.assets.find((x) => x.id === db.dataset.deleteAsset); if (a && confirm(`${a.symbol} silinsin mi?`)) { state.assets = state.assets.filter((x) => x.id !== a.id); persistAndRender(); } } });
    $('assetFilterMarket').addEventListener('change', renderAll);
    $('openQuickTxBtn').addEventListener('click', () => openTxModal('deposit'));
    $('openTxFromTabBtn').addEventListener('click', () => openTxModal('deposit'));
    document.querySelectorAll('.tx-type-btn').forEach((b) => b.addEventListener('click', () => setTxType(b.dataset.txType)));
    $('txOwner').addEventListener('change', () => { $('txSharedSplitBox').classList.toggle('hidden', !($('txType').value === 'buy' && $('txOwner').value === 'both')); updateTxPreview(); });
    $('txSharedMePct').addEventListener('input', () => { const v = Math.max(0, Math.min(100, Number($('txSharedMePct').value) || 0)); $('txSharedSibPct').value = Number((100 - v).toFixed(1)); updateTxPreview(); });
    $('txSharedSibPct').addEventListener('input', () => { const v = Math.max(0, Math.min(100, Number($('txSharedSibPct').value) || 0)); $('txSharedMePct').value = Number((100 - v).toFixed(1)); updateTxPreview(); });
    $('txFxDir').addEventListener('change', () => { updateFxDirLabel(); updateTxPreview(); });
    $('txAssetId').addEventListener('change', () => { syncTxAssetPrice(); updateTxPreview(); });
    ['txAmount', 'txCurrency', 'txQty', 'txUnitPrice', 'txCommission', 'txFxRate', 'txFxAmount', 'txDivAssetId', 'txDivAmount'].forEach((id) => { $(id).addEventListener('input', updateTxPreview); $(id).addEventListener('change', updateTxPreview); });
    $('txForm').addEventListener('submit', handleTxSubmit);
    $('txFilterOwner').addEventListener('change', renderTransactionsTable);
    $('txFilterType').addEventListener('change', renderTransactionsTable);
    $('txTableBody').addEventListener('click', (e) => { const ub = e.target.closest('[data-undo-tx]'); if (ub) { if (confirm('Geri alınsın mı?')) undoTransaction(ub.dataset.undoTx); return; } const db = e.target.closest('[data-delete-tx]'); if (db && confirm('Kayıt silinsin mi?')) { state.transactions = state.transactions.filter((t) => t.id !== db.dataset.deleteTx); persistAndRender(); } });
    ['simTargetAsset', 'simPriceChange', 'simCashOwner', 'simCashDirection', 'simCashAmount', 'simCashCurrency'].forEach((id) => { $(id).addEventListener('input', renderSimulation); $(id).addEventListener('change', renderSimulation); });
    $('simFxSlider').addEventListener('input', (e) => { e.target.dataset.userTouched = '1'; renderSimulation(); });
    $('resetSimBtn').addEventListener('click', () => { $('simTargetAsset').value = 'ALL'; $('simPriceChange').value = 0; $('simCashAmount').value = 0; delete $('simFxSlider').dataset.userTouched; syncSimulatorOptions(); renderSimulation(); });
    $('openSettingsBtn').addEventListener('click', () => { $('settingNameMe').value = state.names.me; $('settingNameSibling').value = state.names.sibling; $('settingInvMe').value = state.netInvestedTry?.me ?? 0; $('settingInvSib').value = state.netInvestedTry?.sibling ?? 0; loadLanInfo(); openModal('settingsModal'); });
    $('saveNamesBtn').addEventListener('click', () => { state.names = { me: $('settingNameMe').value.trim() || 'Ben', sibling: $('settingNameSibling').value.trim() || 'Kardeşim' }; state.netInvestedTry = { me: Number($('settingInvMe').value) || 0, sibling: Number($('settingInvSib').value) || 0 }; persistAndRender(); showToast('Kaydedildi.'); });
    $('exportJsonBtn').addEventListener('click', () => { downloadFile(JSON.stringify(state, null, 2), `mangir-yedek-${new Date().toISOString().slice(0, 10)}.json`, 'application/json'); });
    $('importJsonInput').addEventListener('change', (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const imp = JSON.parse(String(r.result)); if (!imp || !Array.isArray(imp.assets)) throw new Error(); state = imp; persistAndRender(); closeModal('settingsModal'); showToast('Yüklendi.'); } catch { showToast('Geçersiz JSON.'); } }; r.readAsText(f); e.target.value = ''; });
    $('exportCsvBtn').addEventListener('click', () => { downloadFile(generateCsvReport(state), `mangir-rapor-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8'); });
    $('loadDemoBtn').addEventListener('click', () => { if (confirm('Başlangıç portföyü yüklensin mi?')) { state = createDemoState(); persistAndRender(); closeModal('settingsModal'); } });
    $('wipeAllBtn').addEventListener('click', () => { if (confirm('TÜM veriler sıfırlansın mı?')) { state = createEmptyState(state.names, state.fxRate); persistAndRender(); closeModal('settingsModal'); } });
  }

  bindEvents(); applyAdminUi(); renderAll(); configureAutoRefresh(); refreshLivePrices(true);
})(window);
