import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../../apis/services';
import { Toast } from '../Overlay';
import './FavoriteButton.scss';

/**
 * Shared heart-toggle used on `GameTile` and `GameDetail`.
 *
 * Behavior:
 *   - Guest users never see the button (parent opts out via `loggedIn={false}`
 *     or by omitting the component entirely); when present, we still render
 *     nothing if there's no auth token so a race-condition re-render stays
 *     safe.
 *   - Optimistic UI: click flips local state immediately; a failed request
 *     rolls back + toasts. Successful POST/DELETE show a success toast.
 *   - Prevents the tile's pointer-up from firing (which would launch the
 *     game) by stopping propagation + preventing default on pointer events.
 */

export interface FavoriteButtonProps {
  gameNo: string;
  /** Used to populate `t_customer_favorite.platform_no` / `game_name` / `logo`. */
  platformNo?: string;
  gameName?: string;
  logo?: string;
  /** Initial favorite flag (typically sourced from the server listing). */
  initial?: boolean;
  /** Optional side-effect on state flip; receives the new value. */
  onChange?: (next: boolean) => void;
  /** Visual size preset. `md` is the GameTile default; `lg` is GameDetail. */
  size?: 'sm' | 'md' | 'lg';
  /** Render position hint — passed to `className` for parent layout styling. */
  className?: string;
}

/** Minimal inline SVG to avoid another icon import. 24x24 viewBox. */
const HeartIcon: React.FC<{ filled: boolean }> = ({ filled }) => (
  <svg
    className="favorite-btn__icon"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    aria-hidden
  >
    <path
      d="M12 21s-7.5-4.6-9.5-9.2C1 8.1 3.4 4.5 7 4.5c1.8 0 3.5 1 5 2.5 1.5-1.5 3.2-2.5 5-2.5 3.6 0 6 3.6 4.5 7.3C19.5 16.4 12 21 12 21z"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);

export const FavoriteButton: React.FC<FavoriteButtonProps> = ({
  gameNo,
  platformNo,
  gameName,
  logo,
  initial = false,
  onChange,
  size = 'md',
  className,
}) => {
  const { t } = useTranslation();
  const [favorite, setFavorite] = useState<boolean>(!!initial);
  const [busy, setBusy] = useState(false);

  // Re-sync when upstream `initial` flips (e.g. list refetch landed a fresh
  // server truth). Guard against no-op sets to avoid thrashing.
  useEffect(() => {
    setFavorite(!!initial);
  }, [initial]);

  const hasToken =
    typeof window !== 'undefined' && !!window.localStorage.getItem('afun_token');

  const toggle = useCallback(
    async (e: React.PointerEvent | React.MouseEvent | React.KeyboardEvent) => {
      // Tiles fire launch on pointer-up — swallow the event so the heart
      // doesn't also navigate the player into the game.
      e.stopPropagation();
      if ('preventDefault' in e) e.preventDefault();
      if (!hasToken || busy || !gameNo) return;

      const next = !favorite;
      setFavorite(next); // optimistic
      setBusy(true);
      try {
        if (next) {
          const r = await api.post('/member/favorite/add', {
            gameNo,
            platformNo,
            gameName,
            logo,
          });
          if (r && typeof r.code === 'number' && r.code !== 0 && r.code !== 200) {
            throw new Error(r.message || `code=${r.code}`);
          }
          Toast.success(t('common.addedToFavorites'));
        } else {
          // `api.post` doesn't cover DELETE, so we hit `/service/...`
          // directly. Response shape matches the Java `R<T>` envelope.
          const token = window.localStorage.getItem('afun_token');
          const resp = await fetch(
            `/service/member/favorite/${encodeURIComponent(gameNo)}`,
            {
              method: 'DELETE',
              headers: token ? { Authorization: `Bearer ${token}` } : {},
            },
          );
          if (!resp.ok) {
            throw new Error(`HTTP ${resp.status}`);
          }
          Toast.success(t('common.removedFromFavorites'));
        }
        onChange?.(next);
      } catch (err) {
        // Roll back the optimistic flip and surface the failure.
        setFavorite(!next);
        Toast.error((err as Error)?.message || t('common.error'));
      } finally {
        setBusy(false);
      }
    },
    [busy, favorite, gameName, gameNo, hasToken, logo, onChange, platformNo, t],
  );

  // Guests never see the heart — the backend would 401 and the UI would
  // needlessly offer a broken interaction.
  if (!hasToken) return null;

  return (
    <button
      type="button"
      className={[
        'favorite-btn',
        `favorite-btn--${size}`,
        favorite ? 'favorite-btn--active' : '',
        busy ? 'favorite-btn--busy' : '',
        className || '',
      ].filter(Boolean).join(' ')}
      onClick={toggle}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      aria-pressed={favorite}
      aria-label={
        favorite ? t('common.removedFromFavorites') : t('common.addedToFavorites')
      }
      disabled={busy}
    >
      <HeartIcon filled={favorite} />
    </button>
  );
};

export default FavoriteButton;
