/**
 * Shared types for the BankCards feature.
 *
 * The backend (`/member/bank/list`) returns `PaymentAccountDTO` rows; this
 * interface is the camelCase view the React tree sees.
 */

export type AccountType =
  | 'bank'
  | 'gcash'
  | 'maya'
  | 'usdt-trc20'
  | 'usdt-erc20';

export interface BankAccount {
  id?: number | string;
  /** Account number / card number / wallet address / phone (storage-neutral). */
  account?: string;
  realName?: string;
  bankNo?: string;
  bankName?: string;
  /** Acts as discriminator for type. See `AccountType`. */
  productNo?: string;
  productName?: string;
  backgroundUrl?: string;
  createTime?: number;
  /** Set by `/member/bank/list`; true for the member's current default card. */
  isDefault?: boolean;
}

export interface BankDictEntry {
  bankNo: string;
  bankName: string;
  sort?: number;
}
