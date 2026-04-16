import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../apis/services', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

import api from '../../apis/services';
import Home from '../Home';

const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

const mockGames = [
  { id: 1, gameName: 'Sweet Bonanza', logo: '/g1.png', platformName: 'PP' },
  { id: 2, gameName: 'Gates of Olympus', logo: '/g2.png', platformName: 'PP' },
];
const mockPlatforms = [{ id: 1, name: 'Pragmatic', logo: '/p1.png' }];

beforeEach(() => {
  vi.mocked(api.post).mockResolvedValue({ code: 0, data: mockGames, message: 'ok' });
  vi.mocked(api.get).mockResolvedValue({ code: 0, data: mockPlatforms, message: 'ok' });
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

  it('renders category tabs', async () => {
    wrap(<Home />);
    await waitFor(() => expect(screen.getByText('Hot')).toBeInTheDocument());
    expect(screen.getByText('Slots')).toBeInTheDocument();
    expect(screen.getByText('Live')).toBeInTheDocument();
    expect(screen.getByText('Sports')).toBeInTheDocument();
  });

  it('calls API for game list and platform list', async () => {
    wrap(<Home />);
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/game/wap/home/p/queryIndexGameList', {});
      expect(api.get).toHaveBeenCalledWith('/game/wap/home/queryPlatformList');
    });
  });
});
