import { render, screen } from '@testing-library/react';
import { Badge, Avatar, ProgressBar } from '../Display';

describe('Badge', () => {
  const types = ['hot', 'new', 'live', 'success', 'warning', 'error'] as const;

  types.forEach(type => {
    it(`renders "${type}" badge`, () => {
      render(<Badge type={type}>label</Badge>);
      const el = screen.getByText('label');
      expect(el).toHaveClass(`badge--${type}`);
    });
  });
});

describe('Avatar', () => {
  it('renders image when src provided', () => {
    render(<Avatar name="John Doe" src="/avatar.png" />);
    expect(screen.getByRole('img')).toHaveAttribute('src', '/avatar.png');
  });

  it('renders initials when no src', () => {
    render(<Avatar name="John Doe" />);
    expect(screen.getByText('JD')).toBeInTheDocument();
  });

  it('applies correct size class', () => {
    const { container } = render(<Avatar name="A" size="lg" />);
    expect(container.firstChild).toHaveClass('avatar--lg');
  });

  it('defaults to md size', () => {
    const { container } = render(<Avatar name="A" />);
    expect(container.firstChild).toHaveClass('avatar--md');
  });
});

describe('ProgressBar', () => {
  it('renders correct width', () => {
    const { container } = render(<ProgressBar percent={60} />);
    const fill = container.querySelector('.progress-fill') as HTMLElement;
    expect(fill.style.width).toBe('60%');
  });

  it('clamps to 0%', () => {
    const { container } = render(<ProgressBar percent={-20} />);
    const fill = container.querySelector('.progress-fill') as HTMLElement;
    expect(fill.style.width).toBe('0%');
  });

  it('clamps to 100%', () => {
    const { container } = render(<ProgressBar percent={150} />);
    const fill = container.querySelector('.progress-fill') as HTMLElement;
    expect(fill.style.width).toBe('100%');
  });
});
