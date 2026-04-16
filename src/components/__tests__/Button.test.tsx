import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from '../Button';

describe('Button', () => {
  it('renders primary variant by default', () => {
    render(<Button>Click</Button>);
    expect(screen.getByRole('button')).toHaveClass('btn--primary');
  });

  it('renders outline variant', () => {
    render(<Button variant="outline">OK</Button>);
    expect(screen.getByRole('button')).toHaveClass('btn--outline');
  });

  it('renders ghost variant', () => {
    render(<Button variant="ghost">OK</Button>);
    expect(screen.getByRole('button')).toHaveClass('btn--ghost');
  });

  it.each(['sm', 'md', 'lg'] as const)('renders %s size', (size) => {
    render(<Button size={size}>OK</Button>);
    expect(screen.getByRole('button')).toHaveClass(`btn--${size}`);
  });

  it('shows spinner when loading', () => {
    const { container } = render(<Button loading>OK</Button>);
    expect(container.querySelector('.btn-spinner')).toBeInTheDocument();
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('disables on disabled=true', () => {
    render(<Button disabled>OK</Button>);
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('calls onClick when clicked', () => {
    const fn = vi.fn();
    render(<Button onClick={fn}>OK</Button>);
    fireEvent.click(screen.getByRole('button'));
    expect(fn).toHaveBeenCalledOnce();
  });

  it('renders icon and text', () => {
    render(<Button icon={<span data-testid="ico" />}>Go</Button>);
    expect(screen.getByTestId('ico')).toBeInTheDocument();
    expect(screen.getByText('Go')).toBeInTheDocument();
  });

  it('applies fullWidth class', () => {
    render(<Button fullWidth>OK</Button>);
    expect(screen.getByRole('button')).toHaveClass('btn--full');
  });
});
