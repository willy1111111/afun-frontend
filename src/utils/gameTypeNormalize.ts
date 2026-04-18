/**
 * Canonical game-type normalizer.
 *
 * Backend reality (see master-spec §6.8 + DB catalog):
 *   `t_game.type_name` carries legacy labels (`SLOT`, `FH`, `EGAME`, ...),
 *   while `t_game_type.type_no` exposes the clean catalog taxonomy
 *   (`SLOTS`, `FISH`, `ARCADE`, ...). The UI must tolerate both so a
 *   category chip click ("SLOTS") still matches games whose `type_name`
 *   arrives as `SLOT`.
 *
 * Contract: return a member of the canonical union so downstream code
 * can switch exhaustively. Unknown inputs bucket into `SLOTS` (the most
 * common category) rather than throwing — a dead game is worse than a
 * mis-bucketed one during the backend-catalog cleanup.
 */
export type CanonicalGameType =
  | 'SLOTS'
  | 'LIVE'
  | 'FISH'
  | 'TABLE'
  | 'ARCADE'
  | 'BINGO'
  | 'POKER';

export function normalizeType(raw: string | null | undefined): CanonicalGameType {
  if (!raw) return 'SLOTS';
  const u = String(raw).toUpperCase().trim();
  if (['SLOT', 'SLOTS', 'EGAME'].includes(u)) return 'SLOTS';
  if (['FH', 'FISH', 'FISHING'].includes(u)) return 'FISH';
  if (['LIVE', 'LIVECASINO', 'LIVE_CASINO'].includes(u)) return 'LIVE';
  if (['TABLE', 'TABLES'].includes(u)) return 'TABLE';
  if (['ARCADE', 'MINIGAME'].includes(u)) return 'ARCADE';
  if (['BINGO', 'LOTTO'].includes(u)) return 'BINGO';
  if (['POKER'].includes(u)) return 'POKER';
  return 'SLOTS';
}

/** Pretty display label for a canonical type — used on chip rails. */
export function typeLabel(t: CanonicalGameType): string {
  switch (t) {
    case 'SLOTS': return 'Slots';
    case 'LIVE': return 'Live';
    case 'FISH': return 'Fish';
    case 'TABLE': return 'Table';
    case 'ARCADE': return 'Arcade';
    case 'BINGO': return 'Bingo';
    case 'POKER': return 'Poker';
  }
}
