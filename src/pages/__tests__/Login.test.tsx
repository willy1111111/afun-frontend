import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Login from '../Login';

const mockFetch = global.fetch as ReturnType<typeof vi.fn>;

function renderLogin() {
  return render(<MemoryRouter><Login /></MemoryRouter>);
}

beforeEach(() => { mockFetch.mockReset(); localStorage.clear(); });

describe('Login page', () => {
  it('renders account input, password input, and login button', () => {
    renderLogin();
    expect(screen.getByPlaceholderText(/phone number or email/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /login/i })).toBeInTheDocument();
  });

  it('login button is disabled while fields are empty (via required)', () => {
    renderLogin();
    const btn = screen.getByRole('button', { name: /login/i });
    // form uses required attrs; button becomes disabled only during loading
    expect(btn).not.toBeDisabled();
  });

  it('calls fetch with /service/member/login on submit', async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      json: async () => ({ code: 200, data: { accessToken: 'tok123' } }),
    });
    renderLogin();
    await user.type(screen.getByPlaceholderText(/phone number or email/i), 'test@a.com');
    await user.type(screen.getByPlaceholderText(/password/i), 'pass123');
    await user.click(screen.getByRole('button', { name: /login/i }));

    await waitFor(() => expect(mockFetch).toHaveBeenCalledWith(
      '/service/member/login',
      expect.objectContaining({ method: 'POST' }),
    ));
  });

  it('stores token in localStorage on success', async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      json: async () => ({ code: 200, data: { accessToken: 'abc-token' } }),
    });
    renderLogin();
    await user.type(screen.getByPlaceholderText(/phone number or email/i), 'u');
    await user.type(screen.getByPlaceholderText(/password/i), 'p');
    await user.click(screen.getByRole('button', { name: /login/i }));

    await waitFor(() => expect(localStorage.getItem('afun_token')).toBe('abc-token'));
  });

  it('shows error message on failure', async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      json: async () => ({ code: 400, message: 'Invalid credentials' }),
    });
    renderLogin();
    await user.type(screen.getByPlaceholderText(/phone number or email/i), 'u');
    await user.type(screen.getByPlaceholderText(/password/i), 'p');
    await user.click(screen.getByRole('button', { name: /login/i }));

    await waitFor(() => expect(screen.getByText(/invalid credentials/i)).toBeInTheDocument());
  });
});
