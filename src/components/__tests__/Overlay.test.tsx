import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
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

  it('calls onClose when Escape key is pressed', () => {
    render(<Modal open title="T" onClose={onClose}>Body</Modal>);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not call onClose on non-Escape key', () => {
    render(<Modal open title="T" onClose={onClose}>Body</Modal>);
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('removes keydown listener when closed', () => {
    const { rerender } = render(<Modal open title="T" onClose={onClose}>Body</Modal>);
    rerender(<Modal open={false} title="T" onClose={onClose}>Body</Modal>);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('has a close button', () => {
    render(<Modal open title="T" onClose={onClose}>Body</Modal>);
    const closeBtn = document.querySelector('.modal-close');
    expect(closeBtn).toBeInTheDocument();
    fireEvent.click(closeBtn!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Toast', () => {
  it('exports success, error, and info methods', () => {
    expect(typeof Toast.success).toBe('function');
    expect(typeof Toast.error).toBe('function');
    expect(typeof Toast.info).toBe('function');
  });

  it('Toast.success creates a visible toast element', async () => {
    act(() => { Toast.success('Operation succeeded'); });
    await waitFor(() => {
      const toast = document.querySelector('.toast.toast--success');
      expect(toast).not.toBeNull();
      expect(toast!.textContent).toBe('Operation succeeded');
    });
  });

  it('Toast.error creates a visible toast with error style', async () => {
    act(() => { Toast.error('Something failed'); });
    await waitFor(() => {
      const toast = document.querySelector('.toast.toast--error');
      expect(toast).not.toBeNull();
      expect(toast!.textContent).toBe('Something failed');
    });
  });

  it('Toast.info creates a visible toast with info style', async () => {
    act(() => { Toast.info('Heads up'); });
    await waitFor(() => {
      const toast = document.querySelector('.toast.toast--info');
      expect(toast).not.toBeNull();
      expect(toast!.textContent).toBe('Heads up');
    });
  });

  it('creates a toast-container in the document body', async () => {
    act(() => { Toast.success('Test container'); });
    await waitFor(() => {
      const container = document.querySelector('.toast-container');
      expect(container).not.toBeNull();
      expect(document.body.contains(container)).toBe(true);
    });
  });

  it('Toast.success renders toast with correct message text', async () => {
    const msg = `unique-success-${Date.now()}`;
    act(() => { Toast.success(msg); });
    await waitFor(() => {
      const all = Array.from(document.querySelectorAll('.toast--success'));
      expect(all.some(t => t.textContent === msg)).toBe(true);
    });
  });

  it('can show multiple toasts at once', async () => {
    act(() => {
      Toast.success('Multi-A');
      Toast.error('Multi-B');
      Toast.info('Multi-C');
    });
    await waitFor(() => {
      expect(document.querySelector('.toast--success')).not.toBeNull();
      expect(document.querySelector('.toast--error')).not.toBeNull();
      expect(document.querySelector('.toast--info')).not.toBeNull();
    });
  });
});
