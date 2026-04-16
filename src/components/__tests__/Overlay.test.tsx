import { render, screen, fireEvent } from '@testing-library/react';
import { Modal, Toast } from '../Overlay';

describe('Modal', () => {
  const onClose = vi.fn();

  beforeEach(() => onClose.mockClear());

  it('renders content when open', () => {
    render(<Modal open title="Confirm" onClose={onClose}>Body</Modal>);
    expect(screen.getByText('Confirm')).toBeInTheDocument();
    expect(screen.getByText('Body')).toBeInTheDocument();
  });

  it('renders nothing when closed', () => {
    const { container } = render(<Modal open={false} title="X" onClose={onClose}>Body</Modal>);
    expect(container.innerHTML).toBe('');
  });

  it('calls onClose on backdrop click', () => {
    render(<Modal open title="T" onClose={onClose}>Body</Modal>);
    fireEvent.click(screen.getByText('Body').closest('.modal-backdrop')!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not close when clicking modal content', () => {
    render(<Modal open title="T" onClose={onClose}>Body</Modal>);
    fireEvent.click(screen.getByText('Body').closest('.modal-content')!);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('shows title text', () => {
    render(<Modal open title="My Title" onClose={onClose}>x</Modal>);
    expect(screen.getByText('My Title')).toHaveClass('modal-title');
  });
});

describe('Toast', () => {
  it('exports success, error, and info methods', () => {
    expect(typeof Toast.success).toBe('function');
    expect(typeof Toast.error).toBe('function');
    expect(typeof Toast.info).toBe('function');
  });
});
