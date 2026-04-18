/**
 * Wire-compatible response types for the Daily Rewards feature.
 * Kept in a dedicated file so the Home widget can reuse them without
 * importing the heavy page module.
 */

export interface SigningDetailItem {
  id: number;
  dayNum: number | null;
  depositNum?: number | null;
  depositTotal?: number | null;
  /** Reward amount in cents. */
  normalAward?: number | null;
  specialAward?: number | null;
}

export interface SigningCycleItem {
  cycleNum?: number | null;
  cycleFinished?: boolean | null;
  signingDayNum?: number | null;
  remainingReSigningTimes?: number | null;
  signingTimes?: number | null;
  awardTotal?: number | null;
}

export interface SigningConfigItem {
  id: number;
  configName?: string | null;
  configStatus?: number | null;
  days?: number | null;
  cycle?: boolean | null;
  reSigningSwitch?: boolean | null;
  reSigningLimit?: number | null;
}

export interface SigningInfoResp {
  config: SigningConfigItem | null;
  cycle: SigningCycleItem | null;
  todaySigned: boolean;
  details: SigningDetailItem[];
}

export interface SigningSignResp {
  dayNum: number;
  /** Reward amount in cents. */
  awardAmount: number;
  awardType: number;
}

export interface WheelSegment {
  segmentIdx: number;
  label: string;
  /** 0=empty, 1=cash, 2=bonus, 3=free-spin, 4=re-spin */
  prizeType: number;
  /** Cents for cash/bonus; count for free-spin; unused for empty/respin. */
  prizeAmount: number;
  weight?: number;
}

export interface WheelStatusResp {
  segments: WheelSegment[];
  canSpin: boolean;
  lastSegmentIdx: number | null;
  lastPrizeType: number | null;
  lastPrizeAmount: number | null;
  lastSpunAt: number | null;
  nextSpinAt: number;
}

export interface WheelSpinResp {
  segmentIdx: number;
  label: string;
  prizeType: number;
  prizeAmount: number;
  alreadySpun: boolean;
}
