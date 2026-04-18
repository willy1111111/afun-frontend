/**
 * V11 P0-4 · Activity skeleton barrel.
 *
 * Single import surface for the 8 skeleton components + their types, so
 * adapter / page code just does
 *   `import { PromoLayout, PromoHero, ... } from '@/components/promo';`
 */

export { default as PromoLayout, PromoSkeleton, PromoError } from './PromoLayout';
export { default as PromoHero }        from './PromoHero';
export { default as PromoProgress }    from './PromoProgress';
export { default as PromoCTA }         from './PromoCTA';
export { default as PromoTierTable }   from './PromoTierTable';
export { default as PromoRules }       from './PromoRules';
export { default as PromoRecords }     from './PromoRecords';
export { default as PromoFooterLinks } from './PromoFooterLinks';

export type {
  PromoAction,
  PromoAdapter,
  PromoCta,
  PromoFooterLink,
  PromoHero as PromoHeroData,
  PromoPageData,
  PromoProgress as PromoProgressData,
  PromoRecord,
  PromoRecordTone,
  PromoRule,
  PromoStatus,
  PromoTier,
} from './types';
