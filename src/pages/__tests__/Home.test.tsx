import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../apis/services', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

import api from '../../apis/services';
import Home from '../Home';

const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

const mockGames = [
  { id: 1, gameId: '1', gameName: 'Sweet Bonanza', logo: '/g1.png', platformName: 'PP', platformNo: 'PP' },
  { id: 2, gameId: '2', gameName: 'Gates of Olympus', logo: '/g2.png', platformName: 'PP', platformNo: 'PP' },
];
const mockPlatforms = [{ id: 1, platformName: 'Pragmatic', platformNo: 'PP', logo: '/p1.png' }];
const mockGameTypes = [
  { typeId: 10, typeNo: 'SLOTS', typeName: 'Slots' },
  { typeId: 20, typeNo: 'LIVE', typeName: 'Live Casino' },
  { typeId: 30, typeNo: 'FISH', typeName: 'Fishing' },
];

beforeEach(() => {
  vi.mocked(api.post).mockResolvedValue({ code: 0, data: mockGames, message: 'ok' });
  vi.mocked(api.get).mockImplementation((url: string) => {
    if (url.includes('queryGameTypeList')) {
      return Promise.resolve({ code: 0, data: mockGameTypes, message: 'ok' });
    }
    if (url.includes('queryPlatformList')) {
      return Promise.resolve({ code: 0, data: mockPlatforms, message: 'ok' });
    }
    return Promise.resolve({ code: 0, data: null, message: 'ok' });
  });
});

describe('Home page', () => {
  it('renders banner carousel with 3 dots', async () => {
    wrap(<Home />);
    await waitFor(() => expect(screen.getByText('Welcome Bonus')).toBeInTheDocument());
    const dots = document.querySelectorAll('.banner__dots .dot');
    expect(dots).toHaveLength(3);
  });

  it('renders quick action buttons', async () => {
    wrap(<Home />);
    await waitFor(() => expect(screen.getByText('Deposit')).toBeInTheDocument());
    expect(screen.getByText('Withdraw')).toBeInTheDocument();
    expect(screen.getByText('VIP')).toBeInTheDocument();
    expect(screen.getByText('Invite')).toBeInTheDocument();
  });

  it('renders live winners ticker', async () => {
    wrap(<Home />);
    await waitFor(() => {
      const items = screen.getAllByText(/won/);
      expect(items.length).toBeGreaterThanOrEqual(1);
    });
  });

  it('renders game type tabs from API', async () => {
    wrap(<Home />);
    // "Hot" is always first (added by component), then API types
    await waitFor(() => expect(screen.getByText('Hot')).toBeInTheDocument());
    await waitFor(() => {
      expect(screen.getByText('Slots')).toBeInTheDocument();
      expect(screen.getByText('Live Casino')).toBeInTheDocument();
      expect(screen.getByText('Fishing')).toBeInTheDocument();
    });
  });

  it('renders fallback tabs when API returns empty', async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url.includes('queryGameTypeList')) {
        return Promise.resolve({ code: 0, data: [], message: 'ok' });
      }
      return Promise.resolve({ code: 0, data: [], message: 'ok' });
    });
    wrap(<Home />);
    await waitFor(() => expect(screen.getByText('Hot')).toBeInTheDocument());
    // Fallback types should show
    expect(screen.getByText('Slots')).toBeInTheDocument();
    expect(screen.getByText('Arcade')).toBeInTheDocument();
  });

  it('calls API for game types, platforms, and game list', async () => {
    wrap(<Home />);
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/game/wap/home/p/queryGameTypeList');
      expect(api.get).toHaveBeenCalledWith('/game/wap/home/queryPlatformList');
      expect(api.post).toHaveBeenCalledWith('/game/wap/home/p/queryIndexGameList', {
        typeNo: undefined,
        pageSize: 60,
      });
    });
  });

  it('clicking a tab fetches games with the selected typeNo', async () => {
    const user = userEvent.setup();
    wrap(<Home />);
    await waitFor(() => expect(screen.getByText('Slots')).toBeInTheDocument());

    await user.click(screen.getByText('Slots'));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/game/wap/home/p/queryIndexGameList', {
        typeNo: 'SLOTS',
        pageSize: 60,
      });
    });
  });

  it('clicking "Hot" tab resets filter to all games', async () => {
    const user = userEvent.setup();
    wrap(<Home />);
    await waitFor(() => expect(screen.getByText('Hot')).toBeInTheDocument());

    // Click Slots first
    await user.click(screen.getByText('Slots'));
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/game/wap/home/p/queryIndexGameList',
        expect.objectContaining({ typeNo: 'SLOTS' }));
    });

    // Click Hot to reset
    await user.click(screen.getByText('Hot'));
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/game/wap/home/p/queryIndexGameList',
        expect.objectContaining({ typeNo: undefined }));
    });
  });

  it('active tab has active class', async () => {
    const user = userEvent.setup();
    wrap(<Home />);
    await waitFor(() => expect(screen.getByText('Hot')).toBeInTheDocument());

    // Hot should be active by default
    expect(screen.getByText('Hot').className).toContain('active');

    await user.click(screen.getByText('Slots'));
    expect(screen.getByText('Slots').className).toContain('active');
    expect(screen.getByText('Hot').className).not.toContain('active');
  });

  it('banner auto-rotates after 3 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    wrap(<Home />);

    expect(screen.getByText('Welcome Bonus')).toBeInTheDocument();
    await act(async () => { vi.advanceTimersByTime(3000); });
    expect(screen.getByText('Daily Cashback 5%')).toBeInTheDocument();
    await act(async () => { vi.advanceTimersByTime(3000); });
    expect(screen.getByText('Invite & Earn')).toBeInTheDocument();
    await act(async () => { vi.advanceTimersByTime(3000); });
    expect(screen.getByText('Welcome Bonus')).toBeInTheDocument();

    vi.useRealTimers();
  });

  it('clicking a banner dot updates the active slide', async () => {
    const user = userEvent.setup();
    wrap(<Home />);
    await waitFor(() => expect(screen.getByText('Welcome Bonus')).toBeInTheDocument());

    const dots = document.querySelectorAll('.banner__dots .dot');
    expect(dots).toHaveLength(3);
    await user.click(dots[2]);
    expect(screen.getByText('Invite & Earn')).toBeInTheDocument();
  });

  it('renders games from API in grid', async () => {
    wrap(<Home />);
    await waitFor(() => expect(screen.getByText('Sweet Bonanza')).toBeInTheDocument());
    expect(screen.getByText('Gates of Olympus')).toBeInTheDocument();
  });

  it('shows "No games found" when game list is empty', async () => {
    vi.mocked(api.post).mockResolvedValue({ code: 0, data: [], message: 'ok' });
    wrap(<Home />);
    await waitFor(() => expect(screen.getByText('No games found')).toBeInTheDocument());
  });

  it('renders provider cards', async () => {
    wrap(<Home />);
    await waitFor(() => expect(screen.getByText('Game Providers')).toBeInTheDocument());
  });
});
