import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../apis/services';
import { useFetch } from '../../hooks/useFetch';
import AmountChipRow, { AmountChip } from '../../components/AmountChipRow';
import DepositMethodGrid, { PaymentMethod } from '../../components/DepositMethodGrid';
import { track } from '../../utils/track';
import './Deposit.scss';

/**
 * PRD §10.3 B — first-deposit presets. Kept at 4 buttons so the row stays in
 * a single readable stripe on mobile (thumb-zone friendly per §12.4).
 */
const AMOUNT_CHIPS: AmountChip[] = [
  { value: 100 },
  { value: 300 },
  { value: 500 },
  { value: 1000 },
];

/** Default pick for first-deposit users — PRD §10.3 B calls out ₱500 as the ARPU anchor. */
const FIRST_DEPOSIT_DEFAULT = 500;

/** Hardcoded limits (spec §6.10 min/max). Overridden if BE returns a config. */
const DEFAULT_MIN = 100;
const DEFAULT_MAX = 100000;

/** Preferred PH-first method order. Unknown methods retain upstream order. */
const METHOD_RANK: Record<string, number> = {
  gcash: 0,
  maya: 1,
  'usdt-trc20': 2,
  usdt: 2,
  bank: 4,
  card: 5,
  visa: 5,
};

/** Channel name → recommended? Only GCash gets the gold star (PRD §10.3 C). */
const RECOMMENDED_KEYS = ['gcash'];

/**
 * Normalised product / channel DTO. The BE exposes two sibling lists:
 *   - `products[]` — the user-visible catalog (GCash, Maya, USDT). What the
 *     grid actually renders. Carries modeId + logo + modeName.
 *   - `channels[]` — the merchant-routing layer under each product. Carries
 *     `payId` (the true `paymentMerchantId` the create-order endpoint needs),
 *     plus per-channel min/max/fixAmounts. We index these by modeId at
 *     submit time.
 * The old shape (bare array / list / records) had everything in one row, so
 * this DTO is a superset that tolerates both.
 */
interface ChannelDTO {
  paymentMerchantId?: number | string;
  /** Channel row: primary key of p_payment_merchant — the real merchant id. */
  payId?: number | string;
  id?: number | string;
  modeId?: number | string;
  modeNo?: number | string;
  modeName?: string;
  name?: string;
  channelName?: string;
  paymentName?: string;
  icon?: string;
  iconUrl?: string;
  logoUrl?: string;
  logo?: string;
  feeRate?: number;
  rate?: number;
  fee?: number;
  processingTime?: string;
  minAmount?: number;
  maxAmount?: number;
  fixAmounts?: number[];
  enabled?: boolean;
  status?: number | string;
}

interface PayConfigPayload {
  min?: number;
  max?: number;
  minAmount?: number;
  maxAmount?: number;
}

interface FirstDepositBonusPayload {
  active?: boolean;
  enabled?: boolean;
  percent?: number;
  rate?: number;
}

interface CreateOrderResponse {
  payUrl?: string;
  url?: string;
  redirectUrl?: string;
  orderNo?: string;
}

/**
 * Heuristic for "fast" channels. USDT and wallet top-ups typically settle in
 * seconds; bank cards and wires are normal-speed. When BE sends a
 * processingTime we trust it; otherwise we infer from the channel name so the
 * copy is never blank.
 */
function pickArrivalCopy(name: string, processing: string | undefined, t: (k: string) => string): { fast: boolean; label: string } {
  const n = name.toLowerCase();
  const fastHint = /usdt|crypto|wallet|gcash|maya|ewallet/.test(n);
  // Explicit processing overrides inference
  if (processing && /instant|即时|即時|seconds|0 ?min|1 ?min/i.test(processing)) {
    return { fast: true, label: t('deposit.methodArrivalFast') };
  }
  if (processing) {
    return { fast: fastHint, label: `${t('deposit.methodArrivalNormal')} · ${processing}` };
  }
  return fastHint
    ? { fast: true, label: t('deposit.methodArrivalFast') }
    : { fast: false, label: t('deposit.methodArrivalNormal') };
}

/** Normalise product/channel DTO → grid input.
 *
 * `row` is typically a product from `products[]` (has modeName/modeId/logo)
 * but also works for flat legacy rows that carry everything inline. The
 * grid key is keyed on modeId so `handleSubmit` can look up the right
 * routing channel by modeId against `channelsByMode`.
 */
function toMethod(row: ChannelDTO, idx: number, t: (k: string) => string): PaymentMethod {
  const name =
    row.modeName ?? row.channelName ?? row.name ?? row.paymentName ?? `Channel ${idx + 1}`;
  const key = name.toLowerCase();
  const arrival = pickArrivalCopy(name, row.processingTime, t);
  return {
    key: `m:${row.modeId ?? row.modeNo ?? idx}`,
    name,
    logoUrl: row.logo ?? row.logoUrl ?? row.iconUrl ?? row.icon,
    feeRate: row.feeRate ?? row.rate ?? row.fee,
    processingTime: row.processingTime ?? '1-3 min',
    arrivalLabel: arrival.label,
    recommended: RECOMMENDED_KEYS.some(r => key.includes(r)),
    disabled: row.enabled === false || row.status === 0 || row.status === 'DOWN',
    raw: row,
  };
}

function methodSortKey(name: string): number {
  const k = name.toLowerCase();
  for (const key in METHOD_RANK) if (k.includes(key)) return METHOD_RANK[key];
  return 99;
}

export default function Deposit() {
  const nav = useNavigate();
  const { t } = useTranslation();
  const [amount, setAmount] = useState('');
  const [customOpen, setCustomOpen] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // === Balance + first-deposit detection. PRD §10.3 A uses availableAmount
  // === 0 as the first-deposit heuristic.
  const { data: me } = useFetch<{ availableAmount?: number; balance?: number }>(
    '/member/myInfo',
    { method: 'GET' },
  );
  const balance = useMemo(() => {
    const raw = (me as any)?.availableAmount ?? (me as any)?.balance ?? 0;
    const n = typeof raw === 'string' ? parseFloat(raw) : Number(raw);
    return isFinite(n) && n > 0 ? n : 0;
  }, [me]);
  const isFirstDeposit = balance === 0;

  // === Deposit channels (spec §6.10 D2)
  //
  // BE returns {products:[], channels:[]}. `products` is the mode catalog
  // (GCash / Maya / USDT-TRC20) the FE must render as selectable cards —
  // that's the user-visible thing. `channels` is the merchant-routing
  // layer under each product (min/max/rate + the real `payId` = merchant
  // PK the create-order endpoint wants) used at submit time. Legacy
  // shapes (bare array / list / records) are still accepted as fallback.
  const channelResp = useFetch<
    | { products?: ChannelDTO[]; channels?: ChannelDTO[]; list?: ChannelDTO[]; records?: ChannelDTO[] }
    | ChannelDTO[]
  >(
    '/pay/wap/deposit/queryChannels',
    { method: 'GET' },
  );

  // Products drive the grid; channels are a lookup index keyed by modeId so
  // handleSubmit can resolve the selected product → its merchant `payId`.
  const { productList, channelsByMode } = useMemo(() => {
    const raw = channelResp.data;
    if (Array.isArray(raw)) {
      // Legacy flat-list shape: each row carries everything inline.
      const byMode = new Map<string, ChannelDTO>();
      raw.forEach(r => {
        const k = String(r.modeId ?? r.modeNo ?? '');
        if (k && !byMode.has(k)) byMode.set(k, r);
      });
      return { productList: raw, channelsByMode: byMode };
    }
    const products = raw?.products ?? raw?.list ?? raw?.records ?? [];
    const channels = raw?.channels ?? [];
    const byMode = new Map<string, ChannelDTO>();
    channels.forEach(c => {
      const k = String(c.modeId ?? c.modeNo ?? '');
      // Prefer the first (lowest sort) active channel for each mode.
      if (k && !byMode.has(k)) byMode.set(k, c);
    });
    // Fallback: if there are no products (older tenants) but there are
    // channels, render channels directly so the grid isn't empty.
    const list = products.length ? products : channels;
    return { productList: list, channelsByMode: byMode };
  }, [channelResp.data]);

  const methods: PaymentMethod[] = useMemo(() => {
    const mapped = productList.map((row, idx) => toMethod(row, idx, t));
    return [...mapped].sort((a, b) => methodSortKey(a.name) - methodSortKey(b.name));
  }, [productList, t]);

  // === Pay config (min/max). Endpoint is best-effort; brief permits fallback.
  const { data: cfg } = useFetch<PayConfigPayload>('/pay/wap/config', { method: 'GET' });
  const minAmount = cfg?.min ?? cfg?.minAmount ?? DEFAULT_MIN;
  const maxAmount = cfg?.max ?? cfg?.maxAmount ?? DEFAULT_MAX;

  // === First-deposit bonus (optional — absent endpoint → no badge)
  const { data: bonus } = useFetch<FirstDepositBonusPayload>(
    '/activity/wap/first-deposit/status',
    { method: 'GET' },
  );
  const bonusPercent = useMemo(() => {
    if (!bonus) return 0;
    const active = bonus.active !== false && bonus.enabled !== false;
    if (!active) return 0;
    const raw = bonus.percent ?? bonus.rate ?? 0;
    const n = Number(raw);
    return isFinite(n) && n > 0 ? (n <= 1 ? Math.round(n * 100) : Math.round(n)) : 0;
  }, [bonus]);
  // When the BE doesn't expose a percent we still want to advertise the
  // headline 100% reward so the hero copy isn't empty. Capped at 100%.
  const displayBonusPercent = bonusPercent > 0 ? bonusPercent : 100;

  // Auto-pick the first enabled method when the list loads.
  useEffect(() => {
    if (!selectedKey && methods.length) {
      const first = methods.find(m => m.recommended && !m.disabled)
        ?? methods.find(m => !m.disabled)
        ?? methods[0];
      setSelectedKey(first.key);
    }
  }, [methods, selectedKey]);

  // First-time default amount for first-deposit users.
  useEffect(() => {
    if (isFirstDeposit && !amount) {
      setAmount(String(FIRST_DEPOSIT_DEFAULT));
    }
    // Only runs on the first time isFirstDeposit resolves true, then never again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFirstDeposit]);

  // Page-view track — fires once per mount.
  useEffect(() => {
    track('deposit_entry_view', { firstDeposit: isFirstDeposit });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // === Submit
  const active = Number(amount);
  const valid = isFinite(active) && active >= minAmount && active <= maxAmount && !!selectedKey && !channelResp.loading;
  const amountError =
    !amount ? null :
    !isFinite(active) ? t('wallet.enterValidNumber') :
    active < minAmount ? t('wallet.minDeposit', { min: `\u20B1${minAmount.toLocaleString()}` }) :
    active > maxAmount ? t('wallet.maxDeposit', { max: `\u20B1${maxAmount.toLocaleString()}` }) :
    null;

  const handleAmountChange = useCallback((next: string) => {
    setAmount(next);
    const n = Number(next);
    if (next && isFinite(n)) {
      const custom = !AMOUNT_CHIPS.some(
        c => typeof c.value === 'number' && c.value === n,
      );
      track('deposit_select_amount', { amount: n, custom });
    }
  }, []);

  const handleMethodSelect = useCallback((m: PaymentMethod) => {
    setSelectedKey(m.key);
    const raw = (m.raw ?? {}) as ChannelDTO;
    track('deposit_select_channel', {
      channel: m.name,
      modeNo: raw.modeNo ?? raw.modeId,
    });
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!valid || submitting) return;
    const selected = methods.find(m => m.key === selectedKey);
    const product = (selected?.raw ?? {}) as ChannelDTO;
    // Selected row is a product (modeId only). Resolve the merchant-routing
    // channel for that mode to get the real `payId` / `paymentMerchantId`.
    const modeKey = String(product.modeId ?? product.modeNo ?? '');
    const channel = channelsByMode.get(modeKey);
    // paymentMerchantId = channel.payId (p_payment_merchant PK). If the BE
    // returned a legacy flat list, fall back to the row's own id.
    const paymentMerchantId =
      channel?.payId ?? channel?.paymentMerchantId ?? channel?.id
        ?? product.paymentMerchantId ?? product.payId ?? product.id;
    const modeId = product.modeId ?? product.modeNo ?? channel?.modeId ?? channel?.modeNo;

    track('deposit_click_cta', { amount: active, channel: selected?.name });
    track('deposit_submit', { amount: active, channel: selected?.name, modeNo: modeId });

    if (paymentMerchantId == null) {
      setError(t('wallet.depositFailed'));
      track('deposit_submit_fail', { reason: 'no_merchant' });
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      // BE accepts amount in PHP pesos (see `CreateDepositReq.amount: f64`) —
      // the wallet column stores pesos too, so the ledger and the balance
      // endpoint stay in the same unit the user sees on screen.
      const payload = {
        amount: active,
        paymentMerchantId,
        modeId,
      };
      const r = await api.post<CreateOrderResponse>('/pay/wap/trade/pay', payload);
      if (r.code !== 200 && r.code !== 0) {
        track('deposit_submit_fail', { code: r.code, message: r.message });
        setError(r.message || t('wallet.depositFailed'));
        return;
      }
      // Fire-and-forget click log.
      api.post('/pay/wap/trade/clickLog', { paymentMerchantId: payload.paymentMerchantId }).catch(() => {});
      track('deposit_submit_success', {
        amount: active,
        channel: selected?.name,
        orderNo: r.data?.orderNo,
      });
      const payUrl = r.data?.payUrl ?? r.data?.url ?? r.data?.redirectUrl;
      if (payUrl) {
        window.location.assign(payUrl);
      } else {
        // No redirect URL — fall back to success page.
        nav('/payment/success');
      }
    } catch (err: any) {
      track('deposit_submit_fail', { reason: 'network', message: err?.message });
      setError(t('wallet.networkError'));
    } finally {
      setSubmitting(false);
    }
  }, [valid, submitting, methods, selectedKey, active, nav, t, channelsByMode]);

  return (
    <div className="deposit-page">
      <header className="deposit-page__hdr">
        <button className="deposit-page__back" aria-label={t('common.back')} onClick={() => nav(-1)}>&larr;</button>
        <h1>{t('common.deposit')}</h1>
      </header>

      {/* PRD §10.3 A — top reward hint. Gold strip sticks to the hero for
          first-deposit users; already-funded users get a neutral line so the
          page isn't lying about the promo. */}
      <div
        className={`deposit-page__reward-hint${isFirstDeposit ? ' is-first' : ''}`}
        role="note"
        aria-live="polite"
      >
        <span className="deposit-page__reward-hint-icon" aria-hidden>🎁</span>
        <span className="deposit-page__reward-hint-body">
          <span className="deposit-page__reward-hint-title">
            {isFirstDeposit
              ? t('deposit.rewardHintTitle', { percent: displayBonusPercent })
              : t('deposit.rewardHintReturningTitle')}
          </span>
          {isFirstDeposit && (
            <span className="deposit-page__reward-hint-sub">{t('deposit.rewardHintSub')}</span>
          )}
        </span>
      </div>

      <div className="deposit-page__balance">
        <span className="deposit-page__balance-label">{t('wallet.currentBalance')}</span>
        <span className="deposit-page__balance-amount">
          <span className="deposit-page__currency">{'\u20B1'}</span>
          {balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      </div>

      {/* PRD §10.3 B — preset amount row + optional custom input. */}
      <section className="deposit-page__section">
        <h2 className="deposit-page__section-title">{t('deposit.amountPreset')}</h2>
        <AmountChipRow
          chips={AMOUNT_CHIPS}
          value={amount}
          onChange={handleAmountChange}
          bonusPercent={isFirstDeposit ? displayBonusPercent : 0}
        />
        <button
          type="button"
          className="deposit-page__custom-toggle"
          onClick={() => setCustomOpen(v => !v)}
          aria-expanded={customOpen}
        >
          {t('deposit.amountCustom')}
          <span className="deposit-page__custom-toggle-caret" aria-hidden>{customOpen ? '▴' : '▾'}</span>
        </button>
        {customOpen && (
          <div className="deposit-page__custom">
            <div className="deposit-page__input-wrap">
              <span className="deposit-page__input-currency">{'\u20B1'}</span>
              <input
                className="deposit-page__input"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={e => handleAmountChange(e.target.value.replace(/[^\d.]/g, ''))}
              />
            </div>
            <div className="deposit-page__limits">
              {t('wallet.minMax', {
                min: `\u20B1${minAmount.toLocaleString()}`,
                max: `\u20B1${maxAmount.toLocaleString()}`,
              })}
            </div>
          </div>
        )}
        {amountError && <div className="deposit-page__inline-error">{amountError}</div>}
      </section>

      {/* PRD §10.3 C — payment methods with recommended + arrival copy. */}
      <section className="deposit-page__section">
        <h2 className="deposit-page__section-title">{t('wallet.paymentMethod')}</h2>
        {channelResp.error ? (
          <div className="deposit-page__banner deposit-page__banner--error">
            {t('wallet.couldntLoadMethods')}
            <button type="button" onClick={channelResp.refetch}>{t('common.retry')}</button>
          </div>
        ) : (
          <DepositMethodGrid
            methods={methods}
            selectedKey={selectedKey}
            onSelect={handleMethodSelect}
            loading={channelResp.loading}
            recommendedLabel={t('deposit.methodRecommended')}
          />
        )}
        {!channelResp.loading && !channelResp.error && !methods.length && (
          <p className="deposit-page__empty">
            {t('wallet.depositsConfiguring')}{' '}
            <a href="/support">{t('common.contactSupport')}</a>.
          </p>
        )}
      </section>

      {error && <div className="deposit-page__banner deposit-page__banner--error">{error}</div>}

      {/* §10 #21: bonus-locked chip above submit CTA. Shows in real-time as
          user types a valid amount, with the computed bonus value. */}
      {valid && bonusPercent > 0 && (
        <div className="deposit-page__bonus-chip" aria-live="polite">
          <span className="deposit-page__bonus-chip-sparkle" aria-hidden>✨</span>
          + {'\u20B1'}{Math.round(active * bonusPercent / 100).toLocaleString('en-PH')}
          <span className="deposit-page__bonus-chip-hint">{t('wallet.bonusLocked')}</span>
        </div>
      )}

      <button
        className="deposit-page__submit"
        disabled={!valid || submitting}
        onClick={handleSubmit}
      >
        {submitting ? (
          <span className="deposit-page__submit-busy">
            <span className="deposit-page__spinner" aria-hidden />
            {t('deposit.continueProcessing')}
          </span>
        ) : (
          <>
            {t('deposit.continueCta')}
            {bonusPercent > 0 && (
              <span className="deposit-page__bonus-tag">{t('wallet.bonusTag', { percent: bonusPercent })}</span>
            )}
          </>
        )}
      </button>

      {/* PRD §10.3 D — trust strip. Tiny + iconic, sits under the CTA. */}
      <ul className="deposit-page__trust" aria-label="Security">
        <li className="deposit-page__trust-item">
          <span className="deposit-page__trust-icon" aria-hidden>🔒</span>
          <span>{t('deposit.secureEncrypted')}</span>
        </li>
        <li className="deposit-page__trust-item">
          <span className="deposit-page__trust-icon" aria-hidden>✅</span>
          <span>{t('deposit.officialChannel')}</span>
        </li>
        <li className="deposit-page__trust-item">
          <span className="deposit-page__trust-icon" aria-hidden>📋</span>
          <span>{t('deposit.recordSearchable')}</span>
        </li>
      </ul>
    </div>
  );
}
