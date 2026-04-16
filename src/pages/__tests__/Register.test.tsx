import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Register from '../Register';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

const mockFetch = global.fetch as ReturnType<typeof vi.fn>;

function renderRegister() {
  return render(<MemoryRouter><Register /></MemoryRouter>);
}

beforeEach(() => { mockFetch.mockReset(); mockNavigate.mockReset(); });

describe('Register page', () => {
  it('renders username, password, confirm password, and phone inputs', () => {
    renderRegister();
    expect(screen.getByPlaceholderText(/username/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Password')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/confirm password/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/phone/i)).toBeInTheDocument();
  });

  it('shows error when passwords do not match', async () => {
    const user = userEvent.setup();
    renderRegister();
    await user.type(screen.getByPlaceholderText(/username/i), 'testuser');
    await user.type(screen.getByPlaceholderText('Password'), 'abc123');
    await user.type(screen.getByPlaceholderText(/confirm password/i), 'xyz999');
    await user.click(screen.getByRole('button', { name: /register/i }));

    await waitFor(() => expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument());
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('calls fetch with /service/member/register on valid submit', async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ code: 200, data: null, message: 'ok' }),
    });
    renderRegister();
    await user.type(screen.getByPlaceholderText(/username/i), 'newuser');
    await user.type(screen.getByPlaceholderText('Password'), 'pass1');
    await user.type(screen.getByPlaceholderText(/confirm password/i), 'pass1');
    await user.click(screen.getByRole('button', { name: /register/i }));

    await waitFor(() => expect(mockFetch).toHaveBeenCalledWith(
      '/service/member/register',
      expect.objectContaining({ method: 'POST' }),
    ));
  });

  it('navigates to /login on success', async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ code: 200, data: null }),
    });
    renderRegister();
    await user.type(screen.getByPlaceholderText(/username/i), 'u');
    await user.type(screen.getByPlaceholderText('Password'), 'p');
    await user.type(screen.getByPlaceholderText(/confirm password/i), 'p');
    await user.click(screen.getByRole('button', { name: /register/i }));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/login'));
  });

  it('shows network error message when fetch rejects', async () => {
    const user = userEvent.setup();
    mockFetch.mockRejectedValueOnce(new Error('Network error'));
    renderRegister();
    await user.type(screen.getByPlaceholderText(/username/i), 'user1');
    await user.type(screen.getByPlaceholderText('Password'), 'pass1');
    await user.type(screen.getByPlaceholderText(/confirm password/i), 'pass1');
    await user.click(screen.getByRole('button', { name: /register/i }));

    await waitFor(() => expect(screen.getByText(/network error/i)).toBeInTheDocument());
  });

  it('shows API error response message', async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ message: 'Username already exists' }),
    });
    renderRegister();
    await user.type(screen.getByPlaceholderText(/username/i), 'existinguser');
    await user.type(screen.getByPlaceholderText('Password'), 'pass1');
    await user.type(screen.getByPlaceholderText(/confirm password/i), 'pass1');
    await user.click(screen.getByRole('button', { name: /register/i }));

    await waitFor(() => expect(screen.getByText(/username already exists/i)).toBeInTheDocument());
  });

  it('toggles password visibility when Show/Hide button is clicked', async () => {
    const user = userEvent.setup();
    renderRegister();
    const pwdInput = screen.getByPlaceholderText('Password');
    const confirmInput = screen.getByPlaceholderText(/confirm password/i);
    const toggleBtn = screen.getByRole('button', { name: /show/i });

    // Initially password type
    expect(pwdInput).toHaveAttribute('type', 'password');
    expect(confirmInput).toHaveAttribute('type', 'password');

    // Click to show
    await user.click(toggleBtn);
    expect(pwdInput).toHaveAttribute('type', 'text');
    expect(confirmInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: /hide/i })).toBeInTheDocument();
  });

  it('accepts phone number input', async () => {
    const user = userEvent.setup();
    renderRegister();
    const phoneInput = screen.getByPlaceholderText(/phone/i);
    await user.type(phoneInput, '09171234567');
    expect(phoneInput).toHaveValue('09171234567');
  });
});
