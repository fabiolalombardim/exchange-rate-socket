import { io, Socket } from 'socket.io-client';
import './styles.css';

type Account = { _id: string; name: string; category: string; tag: string; balance: number; available_balance: number; seq?: number };
type Transaction = { confirmed_date: string; order_id: string; tx_type: string; debit: number; credit: number; balance: number };
type BalanceUpdate = { accountId: string; seq: number; order_id: string; debit: number; credit: number; newAvailableBalance: number };

const API_URL = 'http://localhost:3000/api';
const SOCKET_URL = 'http://localhost:3000';
const app = document.querySelector<HTMLElement>('#app')!;
let accounts: Account[] = [];
let exchangeRate = 0;
let selectedAccount: Account | null = null;
let statusMessage = '';
let maxFrameMs = 0;
let longTaskCount = 0;

const money = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
const btc = (value: number) => `${Number(value).toFixed(2)} BTC`;
const escapeHtml = (value: string) => value.replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[char]!);

function render(): void {
  const total = accounts.reduce((sum, account) => sum + account.balance, 0);
  app.innerHTML = `<section class="shell">
    <header class="topbar"><div><p class="eyebrow">REAL-TIME LEDGER</p><h1>Resilience Lab</h1><p class="subtitle">Observe balances recover from unreliable event delivery.</p></div>
      <div class="rate-card"><span>BTC reference rate</span><strong>${money(exchangeRate)}</strong><small>Live via Socket.IO</small></div></header>
    <section class="telemetry"><span>Accounts <strong>${accounts.length}</strong></span><span>Total balance <strong>${btc(total)}</strong></span><span>Max frame <strong>${maxFrameMs.toFixed(1)} ms</strong></span><span>Long tasks <strong>${longTaskCount}</strong></span><span class="connection" id="connection">Connecting…</span></section>
    ${statusMessage ? `<div class="notice">${escapeHtml(statusMessage)}</div>` : ''}
    <section class="actions"><button data-action="burst">Burst 3,000</button><button data-action="faulty">Faulty burst</button><button data-action="disconnect">Force disconnect</button><button class="secondary" data-action="reset">Reset ledger</button></section>
    <section class="content-grid"><div class="panel"><div class="panel-heading"><div><p class="eyebrow">AUTHORITATIVE ACCOUNTS</p><h2>Live balances</h2></div><span class="hint">Select an account for its ledger</span></div><div class="account-list">${renderAccounts()}</div></div><aside class="panel detail-panel">${renderDetails()}</aside></section>
  </section>`;
  bindActions();
  updateConnection();
}

function renderAccounts(): string {
  if (!accounts.length) return '<div class="empty">Waiting for the ledger…</div>';
  return accounts.map((account) => `<button class="account-row ${selectedAccount?._id === account._id ? 'selected' : ''}" data-account="${account._id}"><span class="account-icon">${escapeHtml(account.tag || '?')}</span><span class="account-name"><strong>${escapeHtml(account.name)}</strong><small>${escapeHtml(account.category)}</small></span><span class="account-balance"><strong>${btc(account.balance)}</strong><small>${money(account.balance * exchangeRate)}</small></span><span class="seq">seq ${account.seq ?? 0}</span></button>`).join('');
}

function renderDetails(): string {
  if (!selectedAccount) return '<div class="empty detail-empty"><span>↗</span><h2>Choose an account</h2><p>Click a balance to inspect its transaction history.</p></div>';
  return `<div class="panel-heading"><div><p class="eyebrow">ACCOUNT DETAIL</p><h2>${escapeHtml(selectedAccount.name)}</h2><span class="tag">${escapeHtml(selectedAccount.tag)}</span></div></div><div class="big-balance">${btc(selectedAccount.balance)}<small>${money(selectedAccount.balance * exchangeRate)}</small></div><div id="transactions" class="transactions"><div class="empty">Loading transactions…</div></div>`;
}

function bindActions(): void {
  document.querySelectorAll<HTMLElement>('[data-account]').forEach((element) => { element.onclick = () => selectAccount(element.dataset.account!); });
  document.querySelector<HTMLButtonElement>('[data-action="burst"]')!.onclick = () => trigger('/simulate/burst', { accountId: accounts[0]?._id, count: 3000, intervalMs: 0 });
  document.querySelector<HTMLButtonElement>('[data-action="faulty"]')!.onclick = () => trigger('/simulate/burst', { accountId: accounts[0]?._id, count: 100, intervalMs: 5, duplicates: 10, outOfOrder: true, dropCount: 3 });
  document.querySelector<HTMLButtonElement>('[data-action="disconnect"]')!.onclick = () => trigger('/simulate/disconnect', { accountId: accounts[0]?._id, durationMs: 1500, burstDuringDisconnect: 15 });
  document.querySelector<HTMLButtonElement>('[data-action="reset"]')!.onclick = async () => { await fetch(`${API_URL}/simulate/reset`, { method: 'POST' }); statusMessage = 'Ledger reset to its deterministic seed.'; await loadAccounts(); };
}

async function selectAccount(id: string): Promise<void> {
  selectedAccount = accounts.find((account) => account._id === id) ?? null;
  render();
  if (!selectedAccount) return;
  const response = await fetch(`${API_URL}/transactions/${id}`);
  const data = await response.json() as { txs: Transaction[] } | null;
  const target = document.querySelector('#transactions');
  if (!target) return;
  target.innerHTML = data?.txs?.length ? data.txs.slice().reverse().map((tx) => `<div class="transaction"><span class="dot ${tx.tx_type === '1' ? 'credit' : 'debit'}"></span><span><strong>${tx.tx_type === '1' ? 'Credit' : 'Debit'}</strong><small>${escapeHtml(tx.order_id)} · ${new Date(tx.confirmed_date).toLocaleString()}</small></span><strong class="amount ${tx.tx_type === '1' ? 'positive' : 'negative'}">${tx.tx_type === '1' ? '+' : '-'}${btc(tx.tx_type === '1' ? tx.credit : tx.debit)}</strong></div>`).join('') : '<div class="empty">No transactions found.</div>';
}

async function trigger(path: string, body: unknown): Promise<void> {
  try { const response = await fetch(`${API_URL}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const result = await response.json(); statusMessage = `Scenario completed · last sequence ${result.lastSeq ?? 'n/a'} · expected balance ${result.expectedBalance ?? 'n/a'}`; render(); } catch { statusMessage = 'Scenario request failed.'; render(); }
}

async function loadAccounts(): Promise<void> {
  const response = await fetch(`${API_URL}/accounts`);
  accounts = await response.json() as Account[];
  if (selectedAccount) selectedAccount = accounts.find((account) => account._id === selectedAccount?._id) ?? null;
  render();
  if (selectedAccount) await selectAccount(selectedAccount._id);
}

const socket: Socket = io(SOCKET_URL);
function updateConnection(): void { const element = document.querySelector('#connection'); if (element) element.textContent = socket.connected ? '● Connected' : '○ Reconnecting'; }
function applyUpdate(update: BalanceUpdate): void { const account = accounts.find((item) => item._id === update.accountId); if (!account || update.seq <= (account.seq ?? 0)) return; account.balance = update.newAvailableBalance; account.available_balance = update.newAvailableBalance; account.seq = update.seq; if (selectedAccount?._id === account._id) selectedAccount = account; render(); }
socket.on('connect', updateConnection);
socket.on('disconnect', updateConnection);
socket.on('exchangeRate', (rate: number) => { exchangeRate = rate; render(); });
socket.on('balanceUpdate', applyUpdate);
setInterval(() => { if (!document.hidden) loadAccounts().catch(() => undefined); }, 2000);
let lastFrame = 0;
requestAnimationFrame(function frame(now) { if (lastFrame && !document.hidden) maxFrameMs = Math.max(maxFrameMs, now - lastFrame); lastFrame = now; requestAnimationFrame(frame); });
if (typeof PerformanceObserver !== 'undefined') { try { new PerformanceObserver((list) => { longTaskCount += list.getEntries().length; }).observe({ entryTypes: ['longtask'] }); } catch { /* unsupported */ } }
loadAccounts().catch(() => { statusMessage = 'Backend unavailable. Start NestJS on port 3000.'; render(); });
