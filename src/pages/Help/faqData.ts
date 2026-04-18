// Curated FAQ content for the Help Center.
// Written to resemble the real help content on top-tier crypto casinos
// (BC.Game, Stake, Roobet) adapted to AFUN's PH-focused operations.
// Each category ships 12-15 Q&As with 3-5 sentence answers.

export interface FaqEntry {
  q: string;
  a: string;
}

export interface FaqCategory {
  key: string;
  label: string;
  icon: string;
  items: FaqEntry[];
}

export const FAQ_CATEGORIES: FaqCategory[] = [
  {
    key: 'account',
    label: 'Account',
    icon: '👤',
    items: [
      {
        q: 'How do I reset my password?',
        a: 'Go to the login screen and tap "Forgot Password". Enter the email or mobile number on file and we will send a 6-digit OTP. Enter the code, set a new password (min 8 characters with one number and one symbol), and you will be signed in automatically. The old password is invalidated immediately on every device.',
      },
      {
        q: 'How do I change my registered email?',
        a: 'Open Settings → Account Security → Email. You will need to verify your current email first, then enter the new address. A confirmation link is sent to the new inbox and it must be clicked within 30 minutes. For security, you cannot withdraw funds for 24 hours after an email change.',
      },
      {
        q: 'Why can\'t I log in even with the correct password?',
        a: 'The most common cause is that the device you are on has been rate-limited after 5 failed attempts; wait 15 minutes and try again. If that is not it, check whether your account has 2FA enabled — without the authenticator code you will be blocked. If you still cannot log in, contact Live Support and we will manually verify your identity.',
      },
      {
        q: 'Can I have more than one account?',
        a: 'No. Our Terms of Service permit one account per person, per household, and per device. Duplicate accounts are detected by device fingerprint, IP history, and payment method and will be frozen on discovery. If you share a device with family, you must let support know before registering a second user.',
      },
      {
        q: 'How do I close my account?',
        a: 'Write to support from your registered email with the subject "Account Closure". We will withdraw any remaining balance to your verified payment method and permanently disable the account within 48 hours. Closed accounts cannot be reopened — you would have to register fresh. If you want a temporary break instead, use the self-exclusion options in Responsible Gaming.',
      },
      {
        q: 'How do I enable 2FA?',
        a: 'Settings → Security → Two-Factor Authentication. Scan the QR code with Google Authenticator or Authy, then enter the 6-digit code to confirm. We will show you 8 backup codes — save them somewhere offline; they are the only way back in if you lose your phone. Enabling 2FA adds a 10% faster withdrawal SLA.',
      },
      {
        q: 'What details can I change after registration?',
        a: 'You can freely update your avatar, nickname, password, and notification preferences. Legal name, date of birth, and country of residence can only be corrected once by support, and only after you submit a government-issued ID. This is a regulatory requirement, not a platform choice.',
      },
      {
        q: 'Why was my account suspended?',
        a: 'Accounts are suspended automatically for three reasons: suspected duplicate registration, payment chargeback, or bonus abuse. You will receive an email within 24 hours with the specific trigger. Reply to that email with any supporting documents and our risk team reviews within two business days.',
      },
      {
        q: 'How do I verify my identity (KYC)?',
        a: 'KYC is required before your first withdrawal. In the app, go to Profile → Identity Verification and upload a clear photo of a government ID (passport, driver\'s licence, or UMID) plus a selfie holding the same ID. Most verifications complete in under 30 minutes; complex cases take up to 24 hours.',
      },
      {
        q: 'I never received my signup email. What do I do?',
        a: 'Check Spam and Promotions folders first — activation emails often end up there. If you still cannot find it after 10 minutes, request a resend from the login screen. If three resends fail, your mail provider may be blocking us; contact support to switch to SMS verification.',
      },
      {
        q: 'Can someone else deposit or withdraw using my account?',
        a: 'No, never. Your payment methods must be in your own name and match your verified identity exactly. Third-party deposits are reversed and the funds returned; third-party withdrawals are forbidden and may trigger an account review. This rule is non-negotiable under PAGCOR AML guidelines.',
      },
      {
        q: 'How do I update my phone number?',
        a: 'Settings → Account Security → Phone Number. Enter your current password, then the new number, and we will send an SMS OTP to both the old and the new number. Confirm both codes to complete the switch. Withdrawals are locked for 24 hours after a phone change.',
      },
    ],
  },
  {
    key: 'deposit',
    label: 'Deposit',
    icon: '💳',
    items: [
      {
        q: 'My deposit is pending — what do I do?',
        a: 'Most deposits clear in under 2 minutes. If it has been pending longer than 15 minutes, first confirm that the money actually left your bank or e-wallet — screenshot the confirmation. Then tap the pending transaction in Wallet → History → "Help with this deposit" and our finance bot will match the payment automatically. 99% of pending cases are resolved this way.',
      },
      {
        q: 'What is the minimum deposit?',
        a: 'The minimum is ₱100 for GCash, Maya, and GrabPay, and ₱500 for direct bank transfer. Crypto deposits (USDT-TRC20, BTC, ETH) have no minimum on our side, but network fees make deposits under $5 uneconomical. There is no daily or monthly deposit cap for verified accounts.',
      },
      {
        q: 'Which payment methods can I use?',
        a: 'We support GCash, Maya, GrabPay, ShopeePay, InstaPay to any Philippine bank, and six cryptocurrencies (BTC, ETH, USDT, USDC, BNB, SOL). Credit and debit cards are not supported due to high chargeback rates. All methods are instant except bank transfers, which can take up to 30 minutes during off-hours.',
      },
      {
        q: 'I deposited but the money never arrived.',
        a: 'First, wait 30 minutes — during peak hours, payment rails queue briefly. If it still has not arrived, open the deposit in History and tap "Report Missing". Attach the proof-of-payment screenshot showing the reference number. We investigate with the payment provider and credit the account the same business day.',
      },
      {
        q: 'Are there deposit fees?',
        a: 'AFUN does not charge deposit fees on any method. Your e-wallet or bank may charge its own fee (GCash cash-in fees, for example) but we never take a cut of your deposit. The amount you send is the amount you play with.',
      },
      {
        q: 'Why was my deposit declined?',
        a: 'The three main reasons are: insufficient funds on the sender side, exceeding the daily limit on your e-wallet, or a mismatch between the account name and your AFUN profile name. Check your e-wallet transaction history for the specific decline reason. If the name mismatch is the issue, complete KYC so we can whitelist the account.',
      },
      {
        q: 'Can I deposit from a friend\'s account?',
        a: 'No. Per PAGCOR rules, the payment source must be in the exact name on your AFUN profile. Third-party deposits are automatically refunded within 24 hours — you lose any fees your bank charged for the original transaction. Always use your own GCash, Maya, or bank account.',
      },
      {
        q: 'How do I get the deposit bonus?',
        a: 'The first-deposit bonus (100% up to ₱5000) is opt-in. Before confirming the deposit, toggle "Claim bonus" on the deposit screen. Bonuses cannot be claimed retroactively, so if you forgot to toggle it, the funds go straight to cash. Future deposit bonuses work the same way.',
      },
      {
        q: 'What is the reference number for and should I keep it?',
        a: 'The reference is a unique ID that ties the incoming payment to your account. Always screenshot the deposit screen before leaving the app — if the payment goes to the wrong account or disappears, the reference is how we trace it. Without a reference, missing-deposit recovery can take several days longer.',
      },
      {
        q: 'Can I deposit in USD or other foreign currencies?',
        a: 'All fiat deposits are settled in PHP. If you deposit crypto (USDT, BTC, etc.) we convert at the live mid-market rate at the moment of credit, with zero spread. You can choose to keep your wallet balance in USDT instead of PHP from Settings → Wallet Currency.',
      },
      {
        q: 'How long before my deposit is available for withdrawal?',
        a: 'Cash deposits are immediately available for play but cannot be withdrawn until they are "rolled over" at least once — this is an AML rule, not a bonus rule. If you deposit ₱1000 and do not play, we return the ₱1000 to the same source minus any fees. Rolled-over funds are withdrawable normally.',
      },
      {
        q: 'Can I cancel a deposit after sending?',
        a: 'No. Once the payment has left your e-wallet or bank, it cannot be cancelled — only refunded after it arrives on our side. If you sent money by mistake, contact support with the reference number and we will initiate a refund to the source account within 24 hours.',
      },
      {
        q: 'Why is the deposit screen not loading?',
        a: 'This is almost always a browser cache or ad-blocker issue. Hard-refresh (Ctrl+Shift+R or long-press reload on mobile), disable ad-blockers for afun.com, and try again. If it still fails, switch to mobile data — some ISPs block payment gateway calls. Contact support if none of the above work.',
      },
    ],
  },
  {
    key: 'withdraw',
    label: 'Withdraw',
    icon: '💸',
    items: [
      {
        q: 'Why is my withdrawal taking 24 hours?',
        a: 'Withdrawals queue for review when (a) it is your first withdrawal, (b) the amount is over ₱50,000, or (c) your account flagged anti-fraud heuristics. During review we re-check your KYC documents and payment method ownership. Once approved, the payout itself is instant to e-wallets and 30-60 minutes to banks.',
      },
      {
        q: 'What is the minimum withdrawal amount?',
        a: 'The minimum is ₱500 for GCash/Maya, ₱1000 for direct bank transfer, and $20 equivalent for crypto. There is no maximum per transaction, but totals over ₱100,000 per day require an extra phone verification call. These limits apply per calendar day, Manila time.',
      },
      {
        q: 'How do I cancel a pending withdrawal?',
        a: 'Go to Wallet → Transactions, find the pending request, and tap "Cancel". The money returns to your main balance immediately. You can only cancel while the request is in the "Pending" state — once it moves to "Processing" it cannot be reversed, even if nothing has left our system yet.',
      },
      {
        q: 'My withdrawal was rejected. Why?',
        a: 'The three most common reasons are: the payment method is not in your registered legal name, KYC has expired (every 12 months we re-verify), or you have active bonus wagering that is incomplete. The rejection email lists the specific reason. Address it and resubmit — no funds are lost on a rejection.',
      },
      {
        q: 'Can I withdraw to a different account than I deposited with?',
        a: 'Generally no — this is AML policy. The first withdrawal of any new session must go back to the deposit source. Additional verified payment methods can be added after KYC is complete and you have made at least 5 deposits. Each new method takes 24 hours of cool-down before you can withdraw to it.',
      },
      {
        q: 'Are there withdrawal fees?',
        a: 'No fees on e-wallet (GCash, Maya, GrabPay) and bank withdrawals — AFUN absorbs the InstaPay and PESONet charges. Crypto withdrawals pay the network gas fee, which we show transparently before you confirm. There is no hidden spread or commission layered on top.',
      },
      {
        q: 'How many withdrawals can I make per day?',
        a: 'Up to 5 withdrawals per day for standard accounts and unlimited for VIP Gold and above. Each withdrawal must be at least 5 minutes after the previous one to allow our risk system to batch them. If you hit the limit, additional requests queue and auto-release after midnight Manila time.',
      },
      {
        q: 'What is a wagering requirement?',
        a: 'When you take a bonus, you agree to wager the bonus (and sometimes the deposit) a set number of times before it becomes withdrawable. A "30x wagering requirement" on a ₱500 bonus means you must place ₱15,000 in total bets across qualifying games before the bonus + winnings can be withdrawn.',
      },
      {
        q: 'Does the withdrawal go directly to my bank?',
        a: 'Yes — we never route through a third party. E-wallet withdrawals arrive in the destination wallet the same minute we approve them. Bank withdrawals use InstaPay for amounts under ₱50,000 (arrival within 30 minutes) and PESONet for larger amounts (arrival next business day).',
      },
      {
        q: 'Can I withdraw during weekends and holidays?',
        a: 'E-wallet and crypto withdrawals run 24/7/365. Bank withdrawals over PESONet pause on weekends and bank holidays because the interbank rails are closed. If you need cash over a holiday weekend, use GCash or Maya for same-minute payout.',
      },
      {
        q: 'Why did the withdrawal amount change?',
        a: 'Two possible reasons: incomplete wagering was deducted (your bonus balance was removed), or a crypto network fee was deducted at confirmation time. Every change is itemized in the transaction detail view. If the math still does not add up, raise a support ticket with the transaction ID.',
      },
      {
        q: 'Do I need to complete KYC to withdraw?',
        a: 'Yes, always. Even a single-peso withdrawal requires a fully verified KYC file — this is a regulatory requirement, not a platform policy. If you try to withdraw before KYC, the request is held and you will receive an in-app prompt to upload documents. Once approved, the pending withdrawal auto-processes.',
      },
      {
        q: 'How do VIP users get faster withdrawals?',
        a: 'VIP Silver and above skip the standard review queue and enter a priority lane that targets 2-minute approvals on e-wallets. VIP Diamond accounts have a dedicated payments specialist reachable from the VIP menu. All VIP payouts also have higher daily ceilings.',
      },
    ],
  },
  {
    key: 'games',
    label: 'Game Rules',
    icon: '🎮',
    items: [
      {
        q: 'Why did my game crash mid-spin?',
        a: 'Game provider disconnections are almost always network-related — usually a brief drop between your device and the provider\'s server. Your bet and any winning outcome are safe; the round completes server-side even if your screen never reconnects. Reopen the game and the result appears in your bet history with the balance adjusted.',
      },
      {
        q: 'What is RTP and where can I check it?',
        a: 'RTP (Return to Player) is the theoretical percentage of total wagers that a game pays back over millions of spins. On AFUN, every slot shows its RTP in the info panel — tap the ℹ️ icon inside any game. We publish provider-certified RTP ranges and never operate adjusted low-RTP versions.',
      },
      {
        q: 'Are the games fair?',
        a: 'Yes. Every game uses a provider-certified RNG (Random Number Generator) tested by independent labs such as GLI and eCOGRA. We also provide "provably fair" verification on in-house crash and dice games — you can verify every outcome cryptographically using the seed and nonce. Certification badges are visible in the footer.',
      },
      {
        q: 'Why did my bet not pay out on a winning combination?',
        a: 'Check the paytable for that specific game — winning lines often require the symbols to land on the payline from left to right starting at reel 1. Scatter symbols pay anywhere, but line symbols do not. If the payline logic checks out and you still disagree, include the round ID in a support ticket; we pull the server log and resolve within 4 hours.',
      },
      {
        q: 'What happens if I disconnect during a live casino game?',
        a: 'Your seat is held for 30 seconds while we try to reconnect. If the hand completes without you (e.g. in Blackjack), the dealer plays out your hand following standard house rules — stand on 17+, hit on 16 and under. Any winnings are automatically credited. Disconnection policies for each live studio are documented inside the game info panel.',
      },
      {
        q: 'Can I play games for free?',
        a: 'Yes. Almost every slot has a demo mode — tap the game tile and select "Demo" instead of "Play". Demo mode uses virtual credits and does not affect your real balance. Live casino, sportsbook, and jackpot games do not support demo mode because of provider licensing restrictions.',
      },
      {
        q: 'What is a "provably fair" game?',
        a: 'In a provably fair game, both the player and the server contribute a cryptographic seed before each round. After the round, you can combine the seeds and nonce to independently recompute the outcome and verify the server did not cheat. On AFUN, this applies to Crash, Dice, Plinko, and Mines — tap the shield icon inside each game to see the verification tool.',
      },
      {
        q: 'Why do some games have maximum bet limits when I use bonuses?',
        a: 'Most bonus promotions cap your bet at ₱200 per spin to prevent bonus abuse — placing large bets to "rush" through the wagering requirement. The cap is listed in the bonus terms. Exceeding it forfeits the bonus and any winnings from that spin, so always check before loading a game with a bonus active.',
      },
      {
        q: 'Can I play on mobile and desktop at the same time?',
        a: 'You can be logged in on multiple devices, but only one active game session is allowed at a time. Starting a game on a second device automatically ends the first. Your balance updates instantly across devices, so you can deposit on your phone and play on your laptop.',
      },
      {
        q: 'Why do some games not contribute 100% to wagering?',
        a: 'Live casino and table games typically contribute 10-20% to bonus wagering, while slots contribute 100%. This is a standard industry rule because table games have lower house edge — a player could "grind out" wagering with almost no risk otherwise. Contribution percentages are shown in every bonus terms screen.',
      },
      {
        q: 'What are the highest-paying slots on AFUN?',
        a: 'Hit-frequency and RTP vary, but popular high-RTP slots (>96.5%) on our platform include Sweet Bonanza, Starlight Princess, and Book of Dead. Jackpot games like Mega Moolah have a lower base RTP but offer multi-million peso progressive pools. Browse by "Top RTP" in the Casino page to filter.',
      },
      {
        q: 'Are there bet size limits?',
        a: 'Minimum and maximum bet sizes are set per-game by the provider. Most slots accept bets from ₱1 to ₱5000 per spin. Live blackjack tables run from ₱25 minimum up to ₱100,000 at high-roller tables. Sportsbook single bets go up to ₱250,000 depending on the event.',
      },
      {
        q: 'Can my bet be voided after the fact?',
        a: 'Yes, but only in clearly defined edge cases: game provider errors, duplicate rounds, or bets placed at obviously incorrect odds (so-called "palpable errors"). If that happens, the stake is returned and you are notified in your bet history. This happens to less than 0.01% of rounds.',
      },
    ],
  },
  {
    key: 'vip',
    label: 'VIP',
    icon: '👑',
    items: [
      {
        q: 'What are the VIP benefits?',
        a: 'VIP tiers unlock weekly cashback (3-15%), higher withdrawal limits, priority support with dedicated managers at Gold and above, exclusive tournaments, birthday bonuses, and free spins drops. Higher tiers also get faster withdrawal SLAs and invitations to offline events. The full benefits matrix is on the VIP page.',
      },
      {
        q: 'How do I level up VIP tiers?',
        a: 'Wager any real-money bet to earn VIP points — 1 point per ₱100 wagered on slots, less on table games. Each tier has a lifetime wagering threshold; once crossed, the upgrade is permanent. There is no pay-to-upgrade shortcut. VIP progress is visible in real-time on your profile.',
      },
      {
        q: 'Do I lose VIP status if I stop playing?',
        a: 'VIP Bronze and Silver are permanent. Gold and above have a 90-day activity requirement (at least one bet per quarter) to keep all perks active. If you lapse, you are not demoted — you simply lose access to the tier-specific bonuses until you wager again. Come back any time.',
      },
      {
        q: 'How does weekly cashback work?',
        a: 'Every Monday at 06:00 Manila time, we calculate your net losses across slots for the previous Monday-Sunday period. Your tier cashback percentage applies, and the cash is credited with zero wagering requirement. If you were net positive for the week, no cashback is due.',
      },
      {
        q: 'Can I gift VIP status to someone?',
        a: 'No, VIP status is non-transferable because tiers are tied to a verified identity. However, our Referral program lets you share signup bonuses that help friends climb the initial tiers faster. Use your referral code from the Invite page.',
      },
      {
        q: 'What is the birthday bonus?',
        a: 'On the calendar date of birth in your KYC profile, VIP members receive a free-play credit (₱200 for Bronze up to ₱50,000 for Diamond) with 1x wagering. The bonus is available for 7 days after your birthday and is auto-credited at 00:00 Manila time on the day itself.',
      },
      {
        q: 'Who is my VIP manager and how do I reach them?',
        a: 'Gold and above get a named VIP account manager whose contact (Telegram, WhatsApp, or email) is pinned in your VIP dashboard. They handle personalized bonuses, dispute escalations, and event invites. Response time SLA is 15 minutes during business hours and 1 hour overnight.',
      },
      {
        q: 'Are VIP bonuses better than public promotions?',
        a: 'Usually yes — VIP bonuses have lower wagering (typically 10x vs 30x), higher caps, and no max-win limits that public promos impose. They are also more frequent — expect one personalized bonus every 1-2 weeks at Silver and above.',
      },
      {
        q: 'Can I join VIP tournaments?',
        a: 'VIP-only tournaments run monthly with prize pools from ₱500,000 up to ₱5,000,000 for Diamond. Entry is automatic if your tier qualifies — no signup needed. Leaderboards and real-time ranks are in the VIP dashboard. Prizes are paid as cash within 24 hours of tournament close.',
      },
      {
        q: 'What is the highest VIP tier?',
        a: 'The publicly listed tiers go Bronze → Silver → Gold → Platinum → Diamond. Beyond Diamond there is an invite-only "Black" tier with bespoke benefits negotiated per member. Diamond requires ₱25M+ lifetime wager; Black is capped at 50 members globally.',
      },
      {
        q: 'Does VIP status transfer between devices?',
        a: 'Yes — your VIP status lives on your account, not the device. Log in on any device (mobile, tablet, desktop) and your tier, cashback rate, and benefits are identical. The VIP dashboard looks the same across surfaces.',
      },
      {
        q: 'How do I see my progress toward the next tier?',
        a: 'The VIP page shows a progress bar with your current wagering and the threshold for the next tier in pesos remaining. Tap the bar for a breakdown by game type. The bar updates live as you play.',
      },
    ],
  },
  {
    key: 'bonus',
    label: 'Bonus',
    icon: '🎁',
    items: [
      {
        q: 'How do I claim my welcome bonus?',
        a: 'The welcome bonus is claimed on your first deposit. Toggle "Claim bonus" on the deposit screen before confirming — you will see the expected bonus amount update live. Once the deposit lands, the bonus is credited automatically. Wagering requirements and max-win are shown in the bonus details panel.',
      },
      {
        q: 'Can I combine promotions?',
        a: 'No — only one active bonus at a time is allowed to prevent stacking abuse. If you have a deposit bonus in progress and try to claim free spins, you will be asked to either forfeit the first or queue the second. Queued bonuses activate automatically when the prior one completes or expires.',
      },
      {
        q: 'What is a wagering requirement?',
        a: 'The number of times you must wager the bonus before it becomes withdrawable. "30x wagering" on a ₱500 bonus means ₱15,000 in qualifying bets. Only certain games count (usually slots at 100%), and maximum bet per spin is often capped at ₱200. Check the bonus terms for the precise rules.',
      },
      {
        q: 'Why did my bonus disappear?',
        a: 'Bonuses expire if the wagering is not met within the time window (usually 7-30 days depending on promotion). They are also forfeited if you withdraw before completing wagering, or if you place a bet exceeding the per-spin cap. The exact reason is logged in the bonus history view.',
      },
      {
        q: 'How do I use a bonus code?',
        a: 'Go to Wallet → Rewards → "Enter Promo Code". Paste the code and tap Apply. If the code is valid, it activates either immediately or on your next deposit depending on the promo type. Codes are case-sensitive and single-use unless stated otherwise.',
      },
      {
        q: 'Can I withdraw my bonus without wagering it?',
        a: 'No. Bonuses without completed wagering are forfeited the moment you initiate a withdrawal, and the withdrawal processes using only your real-money cash balance. If you want to keep the bonus, finish the wagering first. The system warns you on the withdrawal screen before you confirm.',
      },
      {
        q: 'What are free spins and how do I use them?',
        a: 'Free spins let you spin a specific slot at a fixed bet size without using your real balance. Open the designated game (listed in the promo) and the "Free Spins" counter appears above the reels. Winnings from free spins go into a bonus balance subject to wagering — typically 30x.',
      },
      {
        q: 'Why is my bonus less than expected?',
        a: 'Two things can reduce the credited amount: (a) the deposit was below the bonus eligibility threshold and received a pro-rated match, or (b) partial wagering from a previous bonus was carried over as a deduction. The credited amount appears with a line-by-line math breakdown in the bonus history.',
      },
      {
        q: 'Do bonuses expire?',
        a: 'Yes. Every bonus has a "valid until" date in the terms — if the wagering is not met by that date, the bonus and any winnings from it are removed. Standard welcome bonuses run 14 days; reload bonuses often run 7 days; free-spin wins typically have a 3-day expiry.',
      },
      {
        q: 'What is a no-deposit bonus?',
        a: 'A no-deposit bonus is a free credit (usually ₱50-₱200 or a handful of free spins) given without requiring a deposit. They carry higher wagering (50x is common) and strict max-win caps (typically ₱500-₱1000) to prevent abuse. Claim from the Promo page.',
      },
      {
        q: 'Can I play any game with bonus money?',
        a: 'Slots are always 100% eligible. Live casino contributes 10-20%, and some games (most video poker, all jackpot slots, and specific titles on the excluded list) contribute 0% — meaning bets on them do not count toward wagering at all. The excluded list is in the bonus terms.',
      },
      {
        q: 'What is the max win on a bonus?',
        a: 'Most welcome and reload bonuses cap max win at 10x the bonus amount — a ₱500 bonus can cash out a maximum of ₱5000 of bonus-derived winnings. Any winnings above the cap are removed when wagering completes. The cap is always disclosed in the terms screen before you claim.',
      },
      {
        q: 'Why is my cashback lower than I expected?',
        a: 'Cashback is calculated on net losses, not gross wagering. If you had ₱20,000 of losses and ₱15,000 of wins in a week, your net loss is ₱5000 and 10% cashback = ₱500. Sportsbook and live casino losses sometimes weight less. The math is itemized on the cashback credit transaction.',
      },
    ],
  },
  {
    key: 'security',
    label: 'Security',
    icon: '🔒',
    items: [
      {
        q: 'Is my money safe on AFUN?',
        a: 'Yes. Player funds are held in segregated trust accounts separate from operational funds, so they cannot be used for any business purpose and are protected even in the unlikely event of platform insolvency. We are licensed and audited by PAGCOR (Philippines) with quarterly external audits published in the footer.',
      },
      {
        q: 'How do you protect my personal data?',
        a: 'All data is encrypted in transit with TLS 1.3 and at rest with AES-256. Sensitive fields (ID numbers, payment details) are tokenized — we never store raw card numbers. Access is restricted to a small number of audited employees. Our full privacy policy is linked in the footer.',
      },
      {
        q: 'Should I use 2FA?',
        a: 'Yes, always. 2FA blocks account takeover even if your password is stolen. Use an authenticator app (Google Authenticator, Authy) over SMS — SIM-swap attacks can defeat SMS 2FA. Enabling 2FA also qualifies you for a 10% faster withdrawal SLA.',
      },
      {
        q: 'I received a suspicious email claiming to be AFUN.',
        a: 'All official emails come from @afun.com — never from lookalikes like afun-support.net or afun.co. We never ask for your password, OTP, or full card number over email. Forward the suspicious email to phishing@afun.com and delete it. Never click links in unverified emails.',
      },
      {
        q: 'Can someone else hack into my account?',
        a: 'Account takeover is rare but possible if your password is weak or reused on a breached third-party site. Protect yourself with a unique 12+ character password, 2FA enabled, and login notifications (Settings → Security → Alerts). We will also email you whenever a new device logs in.',
      },
      {
        q: 'What do I do if I think my account was compromised?',
        a: 'Immediately: (1) log out of all sessions in Settings → Security → Active Sessions, (2) change your password and enable 2FA, (3) email compromise@afun.com with your account email. We will lock the account within 5 minutes and reverse any unauthorized transactions within 24 hours.',
      },
      {
        q: 'Why am I asked for KYC documents?',
        a: 'KYC (Know Your Customer) is a legal requirement under Philippine AML law. It confirms you are the person you claim to be, that you are 21+, and that the payment methods are genuinely yours. Without KYC, we cannot legally process withdrawals. Your documents are stored encrypted and accessed only for verification.',
      },
      {
        q: 'Are you licensed?',
        a: 'Yes. AFUN operates under a PAGCOR Interactive Gaming License (license number in the footer) which mandates player-fund segregation, RNG certification, dispute resolution, and anti-money-laundering procedures. Our annual audit reports are public.',
      },
      {
        q: 'Can I set spending limits?',
        a: 'Yes. In Settings → Responsible Gaming, you can set daily, weekly, and monthly deposit limits. Lowering a limit is instant; raising it requires a 24-hour cooling-off period to prevent impulse decisions. Loss limits, wager limits, and session-time limits are also available.',
      },
      {
        q: 'What is self-exclusion and how does it work?',
        a: 'Self-exclusion lets you block access to your own account for 1 week, 1 month, 6 months, or permanently. During the period you cannot log in, deposit, or play. Reversing a self-exclusion always requires a 24-hour waiting period — this is a regulatory safeguard we cannot bypass.',
      },
      {
        q: 'Is it safe to play on public WiFi?',
        a: 'Our site enforces HTTPS so data cannot be read in transit, but public WiFi increases the risk of attacks like fake captive portals. If you must play on public WiFi, use a reputable VPN and always log out afterward. Mobile data is safer than public WiFi for any financial activity.',
      },
      {
        q: 'How do I review my login history?',
        a: 'Settings → Security → Active Sessions lists every active device with IP, approximate location, and last-active time. "Login History" below it shows the last 90 days of logins. If you see anything you do not recognize, log that session out and change your password.',
      },
    ],
  },
  {
    key: 'other',
    label: 'Other',
    icon: '💬',
    items: [
      {
        q: 'How do I contact support?',
        a: 'Tap the floating chat bubble on any page — live support is available 24/7 via in-app chat, Telegram, and email (support@afun.com). Average first-response time is under 2 minutes on chat. Complex issues are assigned to a ticket with updates every few hours.',
      },
      {
        q: 'What languages do you support?',
        a: 'English and Filipino are fully supported in-app and on support channels. Agents speaking Cebuano, Ilocano, and Hiligaynon are available during PH business hours — request them at the start of your chat. Emails are replied to in the language you wrote them in.',
      },
      {
        q: 'Do you have a mobile app?',
        a: 'Yes. Download from our website (we cannot list casino apps on Google Play or the App Store due to store policies). The APK for Android and the PWA instructions for iPhone are on the "Download" link in the footer. The web version is fully feature-complete if you prefer not to install.',
      },
      {
        q: 'How do I refer a friend?',
        a: 'Each account has a unique referral code visible in the Invite page. Share your link; when a friend signs up and makes their first ₱500+ deposit, you earn a 30% commission on their lifetime losses. Referrals are paid weekly and there is no cap on how many you can refer.',
      },
      {
        q: 'Does AFUN offer responsible gaming tools?',
        a: 'Yes. Deposit limits, loss limits, wagering limits, session time limits, reality checks (pop-ups every X minutes), cooling-off periods, and self-exclusion are all available in Settings → Responsible Gaming. We partner with GAMBAN and PasGOL.ph for external blocking software.',
      },
      {
        q: 'Can I play if I am under 21?',
        a: 'No. Philippine law requires a minimum age of 21 for online gambling. Attempting to register underage is a legal offence and any account opened under false age declarations is frozen, funds returned, and KYC documents retained. We actively age-verify using government ID.',
      },
      {
        q: 'What happens to my account if I pass away?',
        a: 'A verified executor can request account closure and disbursement of remaining funds. We require a certified death certificate, proof of executor status, and the executor\'s own KYC. Funds are paid to the estate within 30 days. Contact estates@afun.com for the full process.',
      },
      {
        q: 'Do you share my data with third parties?',
        a: 'We share only what is strictly necessary: payment processors for deposit/withdrawal, KYC providers for identity verification, and regulators on legal request. We do not sell personal data to advertisers or third-party marketers. The full list of processors is in our Privacy Policy.',
      },
      {
        q: 'How do I provide feedback?',
        a: 'In Settings → Feedback you can submit feature requests, bug reports, or general comments. Product read every submission weekly; popular requests make the public roadmap. Critical bugs go straight to engineering and are usually fixed within 24 hours.',
      },
      {
        q: 'Can I play from outside the Philippines?',
        a: 'AFUN is licensed for Philippine players only. We geo-block countries where we are not licensed and do not accept signups from those regions. If you travel abroad, you can still log in to manage your account, but game access may be restricted depending on local law. Using a VPN to bypass geo-blocks is a TOS violation.',
      },
      {
        q: 'Do you offer a desktop experience?',
        a: 'Yes — the same site at afun.com runs on desktop, mobile web, and the installable PWA. Desktop adds multi-window support and keyboard shortcuts. All features (deposits, withdrawals, live casino, sportsbook) are identical across surfaces.',
      },
      {
        q: 'Where can I read the full Terms of Service?',
        a: 'The Terms of Service, Privacy Policy, Bonus Terms, and Responsible Gaming Policy are linked in the footer and also at /terms. We version-control these documents — a link to the full change history is at the bottom of each. Material changes are announced via in-app notice 14 days before taking effect.',
      },
    ],
  },
];
