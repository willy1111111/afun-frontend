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
});
