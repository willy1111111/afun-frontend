import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../apis/services';
import { useFetch } from '../../hooks/useFetch';
import BottomSheet from '../../components/BottomSheet';
import { Toast } from '../../components/Overlay';
import BankCardDisplay from './BankCardDisplay';
import BankCardForm, { type BankCardFormValues } from './BankCardForm';
import type { BankAccount } from './types';
import './BankCards.scss';

/**
 * Bank Cards page — `/profile/bank-cards`.
 *
 * The Withdraw page links here when the user has no cards yet, so this route
 * MUST exist for the withdraw flow to function end-to-end.
 *
 * Endpoints:
 *   - GET  /member/bank/list           (aliased to queryPaymentAccountList)
 *   - POST /member/bank/add
 *   - POST /member/bank/delete/{id}
 *   - POST /member/bank/setDefault/{id}
 *
 * The server decorates the `isDefault` flag on list results (Redis-backed —
 * no schema change required on `t_customer_payment_account`).
 */

interface MyInfo { telephone?: string; mobile?: string; phone?: string }

export default function BankCards() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  // V6 PRD §10.2.C — when we're entered from the Withdraw flow we should
  // return there on successful add, not dump the user back at Profile.
  // Whitelist the path to avoid an open-redirect footgun.
  const returnTo = (() => {
    const r = sp.get('returnTo') ?? '';
    return r === '/withdraw' ? '/withdraw' : null;
  })();
  const [sheetOpen, setSheetOpen] = useState(false);

  const { data: list, loading, refetch } = useFetch<BankAccount[] | { list?: BankAccount[] }>(
    '/member/bank/list',
  );
  const cards: BankAccount[] = useMemo(() => {
    const raw = list as any;
    return Array.isArray(raw) ? raw : (raw?.list ?? raw?.records ?? []);
  }, [list]);

  // Used to prefill the phone-number field when adding GCash/Maya.
  const { data: me } = useFetch<MyInfo>('/member/myInfo');
  const phone = me?.telephone || me?.mobile || me?.phone;

  const handleAdd = useCallback(async (values: BankCardFormValues) => {
    const r = await api.post('/member/bank/add', values);
    if (r && r.code !== 0 && r.code !== 200) {
      throw new Error(r.message || 'Add card failed');
    }
    Toast.success(t('bank.added'));
    setSheetOpen(false);
    refetch();
    // V6 §10.2.C — after adding from the withdraw flow, take the user
    // straight back to /withdraw so they can finish what they started.
    if (returnTo) {
      // Delay a beat so the user sees the toast before the route jumps.
      window.setTimeout(() => nav(returnTo, { replace: true }), 600);
    }
  }, [refetch, t, returnTo, nav]);

  const handleDelete = useCallback(async (id: number | string) => {
    if (!window.confirm(t('bank.deleteConfirm'))) return;
    try {
      const r = await api.post(`/member/bank/delete/${id}`);
      if (r && r.code !== 0 && r.code !== 200) {
        Toast.error(r.message || 'Delete failed');
        return;
      }
      Toast.success(t('bank.deleted'));
      refetch();
    } catch {
      Toast.error('Network error');
    }
  }, [refetch, t]);

  const handleSetDefault = useCallback(async (id: number | string) => {
    try {
      const r = await api.post(`/member/bank/setDefault/${id}`);
      if (r && r.code !== 0 && r.code !== 200) {
        Toast.error(r.message || 'Failed');
        return;
      }
      Toast.success(t('bank.defaultSet'));
      refetch();
    } catch {
      Toast.error('Network error');
    }
  }, [refetch, t]);

  return (
    <div className="bank-cards">
      <header className="bank-cards__hdr">
        <button
          className="bank-cards__back"
          aria-label={t('common.back')}
          onClick={() => nav(-1)}
        >
          {'\u2190'}
        </button>
        <h1 className="bank-cards__title">{t('bank.title')}</h1>
      </header>

      {loading ? (
        <div className="bank-cards__empty">{t('common.loading')}</div>
      ) : cards.length === 0 ? (
        <div className="bank-cards__empty">
          <p>{t('bank.emptyTitle')}</p>
          <p>{t('bank.emptyHint')}</p>
        </div>
      ) : (
        <div className="bank-cards__list">
          {cards.map(c => (
            <BankCardDisplay
              key={String(c.id)}
              card={c}
              onDelete={handleDelete}
              onSetDefault={handleSetDefault}
            />
          ))}
        </div>
      )}

      <button
        type="button"
        className="bank-cards__fab"
        aria-label={t('bank.addCard')}
        onClick={() => setSheetOpen(true)}
      >
        +
      </button>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t('bank.addCard')}
      >
        {sheetOpen && (
          <BankCardForm onSubmit={handleAdd} defaultPhone={phone} />
        )}
      </BottomSheet>
    </div>
  );
}
