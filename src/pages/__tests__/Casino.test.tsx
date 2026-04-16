import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Casino from '../Casino';

vi.mock('../../apis/services', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));
vi.mock('../../components/Skeleton', () => ({
  SkeletonGrid: () => <div data-testid="skeleton" />,
}));

import api from '../../apis/services';
const mockGet = api.get as ReturnType<typeof vi.fn>;
const mockPost = api.post as ReturnType<typeof vi.fn>;

const games = [
  { gameId: '1', gameName: 'Lucky Spin', logo: '', platformNo: 'PG', platformName: 'PG Soft' },
  { gameId: '2', gameName: 'Big Bass', logo: '', platformNo: 'PP', platformName: 'Pragmatic' },
];

beforeEach(() => {
  mockGet.mockResolvedValue({ data: [] });
  mockPost.mockResolvedValue({ data: games });
});

function renderCasino() {
  return render(<MemoryRouter><Casino /></MemoryRouter>);
}

describe('Casino page', () => {
  it('renders category tabs', async () => {
    renderCasino();
    for (const label of ['All', 'Slots', 'Live Casino', 'Table Games', 'Fishing']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it('renders search input', () => {
    renderCasino();
    expect(screen.getByPlaceholderText(/search games/i)).toBeInTheDocument();
  });

  it('renders games returned from API', async () => {
    renderCasino();
    await waitFor(() => expect(screen.getByText('Lucky Spin')).toBeInTheDocument());
    expect(screen.getByText('Big Bass')).toBeInTheDocument();
  });

  it('clicking a tab updates active state and re-fetches', async () => {
    const user = userEvent.setup();
    renderCasino();
    await waitFor(() => expect(mockPost).toHaveBeenCalled());

    const slotsTab = screen.getByText('Slots');
    await user.click(slotsTab);

    expect(slotsTab.className).toContain('active');
    expect(screen.getByText('All').className).not.toContain('active');
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        '/game/wap/home/p/queryIndexGameList',
        expect.objectContaining({ typeNo: 'SLOTS' }),
      ),
    );
  });

  it('search filters games client-side', async () => {
    const user = userEvent.setup();
    renderCasino();
    await waitFor(() => expect(screen.getByText('Lucky Spin')).toBeInTheDocument());

    const input = screen.getByPlaceholderText(/search games/i);
    await user.type(input, 'Lucky');

    expect(screen.getByText('Lucky Spin')).toBeInTheDocument();
    expect(screen.queryByText('Big Bass')).not.toBeInTheDocument();
  });

  it('clicking vendor chip filters games by platNo', async () => {
    const platforms = [
      { platformNo: 'PG', platformName: 'PG Soft' },
      { platformNo: 'PP', platformName: 'Pragmatic' },
    ];
    mockGet.mockResolvedValue({ data: platforms });
    const user = userEvent.setup();
    renderCasino();
    await waitFor(() => {
      const chips = document.querySelectorAll('.casino-vendors .chip');
      expect(chips.length).toBeGreaterThan(1);
    });

    // Click the vendor chip (inside .casino-vendors), not the badge
    const vendorChips = document.querySelectorAll('.casino-vendors .chip');
    const pgChip = Array.from(vendorChips).find(el => el.textContent === 'PG Soft')!;
    await user.click(pgChip);

    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        '/game/wap/home/p/queryIndexGameList',
        expect.objectContaining({ platformNo: 'PG' }),
      ),
    );
  });

  it('launch game opens new tab via window.open', async () => {
    mockPost.mockImplementation((url: string) => {
      if (url.includes('launchGame')) {
        return Promise.resolve({ data: { gameUrl: 'https://game.example.com/play' } });
      }
      return Promise.resolve({ data: games });
    });
    const user = userEvent.setup();
    renderCasino();
    await waitFor(() => expect(screen.getByText('Lucky Spin')).toBeInTheDocument());

    const card = screen.getByText('Lucky Spin').closest('.game-card')!;
    await user.click(card);

    await waitFor(() =>
      expect(window.open).toHaveBeenCalledWith('https://game.example.com/play', '_blank'),
    );
  });

  it('game card image error handler hides the image', async () => {
    mockPost.mockResolvedValue({
      data: [{ gameId: '99', gameName: 'ErrorGame', logo: '/bad.png', platformNo: 'X', platformName: 'X' }],
    });
    renderCasino();
    await waitFor(() => expect(screen.getByText('ErrorGame')).toBeInTheDocument());

    const img = screen.getByAltText('ErrorGame') as HTMLImageElement;
    // Simulate the image error
    img.dispatchEvent(new Event('error', { bubbles: true }));

    expect(img.style.display).toBe('none');
  });

  it('shows "No games found" when filtered list is empty', async () => {
    mockPost.mockResolvedValue({ data: [] });
    renderCasino();
    await waitFor(() => expect(screen.getByText('No games found')).toBeInTheDocument());
  });

  it('clicking "All Providers" resets the vendor filter', async () => {
    const platforms = [
      { platformNo: 'PG', platformName: 'PG Soft' },
    ];
    mockGet.mockResolvedValue({ data: platforms });
    const user = userEvent.setup();
    renderCasino();
    await waitFor(() => {
      const chips = document.querySelectorAll('.casino-vendors .chip');
      expect(chips.length).toBeGreaterThan(1);
    });

    // First select a vendor
    const pgChip = Array.from(document.querySelectorAll('.casino-vendors .chip')).find(el => el.textContent === 'PG Soft')!;
    await user.click(pgChip);
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        '/game/wap/home/p/queryIndexGameList',
        expect.objectContaining({ platformNo: 'PG' }),
      ),
    );

    // Then click All Providers to reset
    await user.click(screen.getByText('All Providers'));
    expect(screen.getByText('All Providers').className).toContain('active');
  });
});
