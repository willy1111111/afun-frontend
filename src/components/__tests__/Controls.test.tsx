import { render, screen, fireEvent } from '@testing-library/react';
import { Toggle, Tabs, Chips } from '../Controls';

describe('Toggle', () => {
  it('renders off state', () => {
    render(<Toggle checked={false} onChange={vi.fn()} />);
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
  });

  it('renders on state', () => {
    render(<Toggle checked onChange={vi.fn()} />);
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  });

  it('calls onChange on click', () => {
    const fn = vi.fn();
    render(<Toggle checked={false} onChange={fn} />);
    fireEvent.click(screen.getByRole('switch'));
    expect(fn).toHaveBeenCalledWith(true);
  });

  it('shows label', () => {
    render(<Toggle checked={false} onChange={vi.fn()} label="Dark mode" />);
    expect(screen.getByText('Dark mode')).toBeInTheDocument();
  });
});

describe('Tabs', () => {
  const items = ['Home', 'Profile', 'Settings'];

  it('renders all items', () => {
    render(<Tabs items={items} active={0} onChange={vi.fn()} />);
    items.forEach((t) => expect(screen.getByText(t)).toBeInTheDocument());
  });

  it('highlights active tab', () => {
    render(<Tabs items={items} active={1} onChange={vi.fn()} />);
    expect(screen.getByText('Profile')).toHaveClass('tabs__item--active');
    expect(screen.getByText('Home')).not.toHaveClass('tabs__item--active');
  });

  it('calls onChange on click', () => {
    const fn = vi.fn();
    render(<Tabs items={items} active={0} onChange={fn} />);
    fireEvent.click(screen.getByText('Settings'));
    expect(fn).toHaveBeenCalledWith(2);
  });
});

describe('Chips', () => {
  const items = ['BTC', 'ETH', 'USDT'];

  it('renders all items', () => {
    render(<Chips items={items} active="BTC" onChange={vi.fn()} />);
    items.forEach((c) => expect(screen.getByText(c)).toBeInTheDocument());
  });

  it('highlights active chip', () => {
    render(<Chips items={items} active="ETH" onChange={vi.fn()} />);
    expect(screen.getByText('ETH')).toHaveClass('chips__item--active');
    expect(screen.getByText('BTC')).not.toHaveClass('chips__item--active');
  });

  it('calls onChange on click', () => {
    const fn = vi.fn();
    render(<Chips items={items} active="BTC" onChange={fn} />);
    fireEvent.click(screen.getByText('USDT'));
    expect(fn).toHaveBeenCalledWith('USDT');
  });
});
