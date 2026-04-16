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
});
