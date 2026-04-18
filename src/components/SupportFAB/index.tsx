import React, { useState } from 'react';
import { ChatIcon } from '../Icons';
import LiveChatSheet from '../LiveChatSheet';
import './SupportFAB.scss';

export interface SupportFABProps {
  /** Deep link to the brand's primary CS channel (Telegram / mailto / https). */
  href?: string;
  /** Label for a11y; defaults to "Contact support". */
  ariaLabel?: string;
  /** Optional nickname for the chat greeter. */
  nickname?: string;
}

/**
 * Floating support button (spec §6.1 item 8).
 *
 * Previously a dumb anchor — now opens a BC.Game-style chat bottom sheet
 * with a scripted greeter, quick-reply chips, and (if the brand's csLink is a
 * Telegram link) a "Open Telegram" shortcut for hand-off to a live agent.
 *
 * The underlying `LiveChatSheet` renders via portal so it doesn't interact
 * with the FAB's own positioning / z-index.
 */
export const SupportFAB: React.FC<SupportFABProps> = ({
  href,
  ariaLabel = 'Contact support',
  nickname,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="support-fab"
        onClick={() => setOpen(true)}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <ChatIcon />
        <span className="support-fab__pulse" aria-hidden />
      </button>
      <LiveChatSheet
        open={open}
        onClose={() => setOpen(false)}
        csLink={href}
        nickname={nickname}
      />
    </>
  );
};

export default SupportFAB;
