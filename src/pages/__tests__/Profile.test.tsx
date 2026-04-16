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
import Profile from '../Profile';

const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

const mockInfo = { id: 42, nickname: 'TestUser', account: 'test01', balance: 12500.5 };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.get).mockResolvedValue({ code: 0, data: mockInfo, message: 'ok' });
  localStorage.setItem('afun_token', 'fake-jwt');
});

describe('Profile page', () => {
  it('renders user info when logged in', async () => {
    wrap(<Profile />);
    await waitFor(() => expect(screen.getByText('TestUser')).toBeInTheDocument());
    expect(screen.getByText('ID: 42')).toBeInTheDocument();
  });

  it('renders quick actions grid', async () => {
    wrap(<Profile />);
    await waitFor(() => expect(screen.getByText('Deposit')).toBeInTheDocument());
    expect(screen.getByText('Withdraw')).toBeInTheDocument();
    expect(screen.getByText('Transactions')).toBeInTheDocument();
    expect(screen.getByText('Bet History')).toBeInTheDocument();
  });

  it('renders menu items', async () => {
    wrap(<Profile />);
    await waitFor(() => expect(screen.getByText('VIP Club')).toBeInTheDocument());
    expect(screen.getByText('Invite Friends')).toBeInTheDocument();
    expect(screen.getByText('Security')).toBeInTheDocument();
    expect(screen.getByText('Help Center')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  it('logout clears token and navigates to /login', async () => {
    const user = userEvent.setup();
    wrap(<Profile />);
    await waitFor(() => expect(screen.getByText('Log Out')).toBeInTheDocument());
    await user.click(screen.getByText('Log Out'));
    expect(localStorage.getItem('afun_token')).toBeNull();
    expect(mockNavigate).toHaveBeenCalledWith('/login');
  });

  it('balance displays formatted amount with peso sign and decimals', async () => {
    wrap(<Profile />);
    // mockInfo.balance = 12500.5 -> should display as "₱12,500.50"
    await waitFor(() => {
      const balanceEl = screen.getByText(/12,500\.50/);
      expect(balanceEl).toBeInTheDocument();
      expect(balanceEl.textContent).toContain('₱');
    });
  });

  it('shows skeleton when info has not loaded yet', () => {
    // Make the API hang (never resolve)
    vi.mocked(api.get).mockReturnValue(new Promise(() => {}));
    wrap(<Profile />);
    // Balance section should show skeleton, not the amount
    expect(screen.queryByText(/12,500/)).not.toBeInTheDocument();
  });
});
