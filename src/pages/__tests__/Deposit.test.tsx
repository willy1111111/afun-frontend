import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../apis/services', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

import api from '../../apis/services';
import Deposit from '../Deposit';

const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

beforeEach(() => {
  vi.mocked(api.get).mockResolvedValue({ code: 0, data: { balance: 5000 }, message: 'ok' });
});

describe('Deposit page', () => {
  it('renders payment methods', async () => {
    wrap(<Deposit />);
    await waitFor(() => expect(screen.getByText('GCash')).toBeInTheDocument());
    expect(screen.getByText('Maya')).toBeInTheDocument();
    expect(screen.getByText('Bank')).toBeInTheDocument();
    expect(screen.getByText('Coins.ph')).toBeInTheDocument();
  });

  it('renders quick amount buttons', async () => {
    wrap(<Deposit />);
    for (const amt of [100, 300, 500, 1000, 3000, 5000]) {
      const label = `\u20B1${amt.toLocaleString()}`;
      await waitFor(() => expect(screen.getByText(label)).toBeInTheDocument());
    }
  });

  it('selecting a payment method highlights it', async () => {
    const user = userEvent.setup();
    wrap(<Deposit />);
    await waitFor(() => expect(screen.getByText('Maya')).toBeInTheDocument());
    await user.click(screen.getByText('Maya'));
    const mayaCard = screen.getByText('Maya').closest('.deposit__method');
    expect(mayaCard?.classList.contains('active')).toBe(true);
  });

  it('selecting an amount updates the active button', async () => {
    const user = userEvent.setup();
    wrap(<Deposit />);
    const btn500 = await waitFor(() => screen.getByText('\u20B1500'));
    await user.click(btn500);
    expect(btn500.classList.contains('active')).toBe(true);
  });

  it('deposit button exists', async () => {
    wrap(<Deposit />);
    await waitFor(() => expect(screen.getByText('Deposit Now')).toBeInTheDocument());
    expect(screen.getByText('Deposit Now').tagName).toBe('BUTTON');
  });

  it('fetches balance from API on mount and displays it', async () => {
    vi.mocked(api.get).mockResolvedValue({ code: 0, data: { balance: 5000 }, message: 'ok' });
    wrap(<Deposit />);

    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/member/myInfo'));
    await waitFor(() => expect(screen.getByText(/5,000\.00/)).toBeInTheDocument());
  });

  it('deposit submit button is enabled when amount is valid', async () => {
    wrap(<Deposit />);
    await waitFor(() => expect(screen.getByText('Deposit Now')).toBeInTheDocument());
    // Default amount is 100, which is >= 50, so button should be enabled
    const btn = screen.getByText('Deposit Now');
    expect(btn).not.toBeDisabled();
  });

  it('custom amount input updates the active deposit amount', async () => {
    const user = userEvent.setup();
    wrap(<Deposit />);
    await waitFor(() => expect(screen.getByText('Deposit Now')).toBeInTheDocument());

    const input = screen.getByPlaceholderText('0.00');
    await user.type(input, '250');

    // The submit button should still be enabled for a valid custom amount
    expect(screen.getByText('Deposit Now')).not.toBeDisabled();
  });

  it('back button navigates back', async () => {
    const user = userEvent.setup();
    wrap(<Deposit />);

    const backBtn = document.querySelector('.deposit__back')!;
    await user.click(backBtn);
    expect(mockNavigate).toHaveBeenCalledWith(-1);
  });
});
