import { render, screen, fireEvent } from '@testing-library/react';
import { GameCard, EmptyState } from '../Cards';

describe('GameCard', () => {
  const props = { id: 'g1', name: 'Slots X', logo: '/slots.png', vendor: 'ProviderA', onPlay: vi.fn() };

  beforeEach(() => props.onPlay.mockClear());

  it('renders image, name, and vendor', () => {
    render(<GameCard {...props} />);
    expect(screen.getByRole('img')).toHaveAttribute('src', '/slots.png');
    expect(screen.getByText('Slots X')).toBeInTheDocument();
    expect(screen.getByText('ProviderA')).toBeInTheDocument();
  });

  it('calls onPlay with id on click', () => {
    render(<GameCard {...props} />);
    fireEvent.click(screen.getByText('ProviderA').closest('.game-card')!);
    expect(props.onPlay).toHaveBeenCalledWith('g1');
  });

  it('shows fallback on image error', () => {
    render(<GameCard {...props} />);
    fireEvent.error(screen.getByRole('img'));
    expect(document.querySelector('.game-card__fallback')).toHaveTextContent('Slots X');
    expect(screen.queryByRole('img')).toBeNull();
  });
});

describe('EmptyState', () => {
  it('renders icon, title, and subtitle', () => {
    render(<EmptyState icon="search" title="No results" subtitle="Try again" />);
    const icon = document.querySelector('.empty-state__icon') as HTMLImageElement;
    expect(icon).toHaveAttribute('src', '/illustrations/empty-search.svg');
    expect(screen.getByText('No results')).toBeInTheDocument();
    expect(screen.getByText('Try again')).toBeInTheDocument();
  });
});
