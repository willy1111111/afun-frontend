/**
 * Navigation Integration Tests
 *
 * Verifies that all clickable navigation elements (buttons, links, menu items)
 * actually trigger correct route transitions via a full App render with MemoryRouter.
 * All pages are lazy-loaded, so we waitFor content before interacting.
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---- Global mocks ----
vi.mock('../apis/services', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ code: 0, data: null, message: 'ok' }),
    post: vi.fn().mockResolvedValue({ code: 0, data: [], message: 'ok' }),
  },
}));

import api from '../apis/services';
import App from '../App';

// Location spy rendered alongside App
function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function renderAt(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <LocationDisplay />
    </MemoryRouter>,
  );
}

// Wait for Suspense to resolve (lazy-loaded pages)
async function waitForPage() {
  await waitFor(() => {
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
  }, { timeout: 3000 });
}

function getLocation() {
  return screen.getByTestId('location').textContent;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.get).mockResolvedValue({ code: 0, data: null, message: 'ok' });
  vi.mocked(api.post).mockResolvedValue({ code: 0, data: [], message: 'ok' });
  localStorage.clear();
});

// -----------------------------------------------------------------------
// 1. Bottom Navigation Bar (Layout)
// -----------------------------------------------------------------------
describe('Bottom nav navigation', () => {
  it('Home tab navigates to /', async () => {
    const user = userEvent.setup();
    renderAt('/casino');
    await waitForPage();

    const homeNav = Array.from(document.querySelectorAll('.afun-bottom-nav__item'))
      .find(el => el.textContent?.includes('Home'))!;
    await user.click(homeNav);
    await waitFor(() => expect(getLocation()).toBe('/'));
  });

  it('Casino tab navigates to /casino', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await waitForPage();

    const casinoNav = Array.from(document.querySelectorAll('.afun-bottom-nav__item'))
      .find(el => el.textContent?.includes('Casino'))!;
    await user.click(casinoNav);
    await waitFor(() => expect(getLocation()).toBe('/casino'));
  });

  it('Sports tab navigates to /sports', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await waitForPage();

    const sportsNav = Array.from(document.querySelectorAll('.afun-bottom-nav__item'))
      .find(el => el.textContent?.includes('Sports'))!;
    await user.click(sportsNav);
    await waitFor(() => expect(getLocation()).toBe('/sports'));
  });

  it('Promo tab navigates to /promo', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await waitForPage();

    const promoNav = Array.from(document.querySelectorAll('.afun-bottom-nav__item'))
      .find(el => el.textContent?.includes('Promo'))!;
    await user.click(promoNav);
    await waitFor(() => expect(getLocation()).toBe('/promo'));
  });

  it('Account tab navigates to /profile', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await waitForPage();

    const accountNav = Array.from(document.querySelectorAll('.afun-bottom-nav__item'))
      .find(el => el.textContent?.includes('Account'))!;
    await user.click(accountNav);
    await waitFor(() => expect(getLocation()).toBe('/profile'));
  });
});

// -----------------------------------------------------------------------
// 2. Header Navigation (Layout)
// -----------------------------------------------------------------------
describe('Header navigation', () => {
  it('Logo click navigates to /', async () => {
    const user = userEvent.setup();
    renderAt('/casino');
    await waitForPage();

    const logo = document.querySelector('.afun-header__logo')!;
    await user.click(logo);
    await waitFor(() => expect(getLocation()).toBe('/'));
  });

  it('Search button navigates to /search', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await waitForPage();

    const searchBtn = screen.getByLabelText('Search');
    await user.click(searchBtn);
    await waitFor(() => expect(getLocation()).toBe('/search'));
  });

  it('Login button navigates to /login (when not logged in)', async () => {
    const user = userEvent.setup();
    localStorage.removeItem('afun_token');
    renderAt('/');
    await waitForPage();

    // Header Login button (inside .afun-header__actions)
    const headerActions = document.querySelector('.afun-header__actions')!;
    const loginBtn = Array.from(headerActions.querySelectorAll('button'))
      .find(b => b.textContent === 'Login')!;
    await user.click(loginBtn);
    await waitFor(() => expect(getLocation()).toBe('/login'));
  });

  it('Register button navigates to /register (when not logged in)', async () => {
    const user = userEvent.setup();
    localStorage.removeItem('afun_token');
    renderAt('/');
    await waitForPage();

    const headerActions = document.querySelector('.afun-header__actions')!;
    const regBtn = Array.from(headerActions.querySelectorAll('button'))
      .find(b => b.textContent === 'Register')!;
    await user.click(regBtn);
    await waitFor(() => expect(getLocation()).toBe('/register'));
  });

  it('My Account button navigates to /profile (when logged in)', async () => {
    const user = userEvent.setup();
    localStorage.setItem('afun_token', 'fake-jwt');
    renderAt('/casino');
    await waitForPage();

    const headerActions = document.querySelector('.afun-header__actions')!;
    const accountBtn = Array.from(headerActions.querySelectorAll('button'))
      .find(b => b.textContent === 'My Account')!;
    await user.click(accountBtn);
    await waitFor(() => expect(getLocation()).toBe('/profile'));
  });
});

// -----------------------------------------------------------------------
// 3. Home Quick Actions (Deposit / Withdraw / VIP / Invite)
// -----------------------------------------------------------------------
describe('Home quick action navigation', () => {
  const actions = [
    { label: 'Deposit', path: '/deposit' },
    { label: 'Withdraw', path: '/withdraw' },
    { label: 'VIP', path: '/vip' },
    { label: 'Invite', path: '/invite' },
  ];

  actions.forEach(({ label, path }) => {
    it(`${label} button navigates to ${path}`, async () => {
      const user = userEvent.setup();
      renderAt('/');
      await waitForPage();
      // Wait for Home page content to render (API mock resolves)
      await waitFor(() => expect(document.querySelector('.actions')).toBeTruthy());

      const card = Array.from(document.querySelectorAll('.actions__card'))
        .find(el => el.textContent?.includes(label))!;
      expect(card).toBeTruthy();
      await user.click(card);
      await waitFor(() => expect(getLocation()).toBe(path));
    });
  });
});

// -----------------------------------------------------------------------
// 4. Profile Page Navigation
// -----------------------------------------------------------------------
describe('Profile page navigation', () => {
  beforeEach(() => {
    localStorage.setItem('afun_token', 'fake-jwt');
    vi.mocked(api.get).mockResolvedValue({
      code: 0,
      data: { id: 1, nickname: 'Tester', account: 'test01', balance: 1000 },
      message: 'ok',
    });
  });

  const quickActions = [
    { label: 'Deposit', path: '/deposit' },
    { label: 'Withdraw', path: '/withdraw' },
    { label: 'Transactions', path: '/transactions' },
    { label: 'Bet History', path: '/bet-history' },
  ];

  quickActions.forEach(({ label, path }) => {
    it(`quick action "${label}" navigates to ${path}`, async () => {
      const user = userEvent.setup();
      renderAt('/profile');
      await waitForPage();
      await waitFor(() => expect(screen.getByText(label)).toBeInTheDocument());

      const item = screen.getByText(label).closest('.profile-actions__item')!;
      await user.click(item);
      await waitFor(() => expect(getLocation()).toBe(path));
    });
  });

  const menuItems = [
    { label: 'VIP Club', path: '/vip' },
    { label: 'Invite Friends', path: '/invite' },
    { label: 'Security', path: '/security' },
    { label: 'Help Center', path: '/help' },
    { label: 'Settings', path: '/settings' },
  ];

  menuItems.forEach(({ label, path }) => {
    it(`menu item "${label}" navigates to ${path}`, async () => {
      const user = userEvent.setup();
      renderAt('/profile');
      await waitForPage();
      await waitFor(() => expect(screen.getByText(label)).toBeInTheDocument());

      const item = screen.getByText(label).closest('.profile-menu__item')!;
      await user.click(item);
      await waitFor(() => expect(getLocation()).toBe(path));
    });
  });

  it('Log Out clears token and navigates to /login', async () => {
    const user = userEvent.setup();
    renderAt('/profile');
    await waitForPage();
    await waitFor(() => expect(screen.getByText('Log Out')).toBeInTheDocument());

    await user.click(screen.getByText('Log Out'));
    expect(localStorage.getItem('afun_token')).toBeNull();
    await waitFor(() => expect(getLocation()).toBe('/login'));
  });
});

// -----------------------------------------------------------------------
// 5. Login/Register cross-navigation
// -----------------------------------------------------------------------
describe('Auth page cross-navigation', () => {
  it('Login page has link to Register', async () => {
    renderAt('/login');
    await waitForPage();

    // Find a register link/text that is NOT in the header
    const links = screen.getAllByText(/register/i).filter(el => !el.closest('.afun-header'));
    expect(links.length).toBeGreaterThanOrEqual(1);
  });

  it('Register page has link to Login', async () => {
    renderAt('/register');
    await waitForPage();

    const links = screen.getAllByText(/login/i).filter(el => !el.closest('.afun-header'));
    expect(links.length).toBeGreaterThanOrEqual(1);
  });
});

// -----------------------------------------------------------------------
// 6. 404 Not Found
// -----------------------------------------------------------------------
describe('404 routing', () => {
  it('unknown route renders NotFound page', async () => {
    renderAt('/this-path-does-not-exist');
    await waitForPage();

    expect(document.querySelector('.not-found')).toBeTruthy();
    expect(screen.getByText('404')).toBeInTheDocument();
  });
});

// -----------------------------------------------------------------------
// 7. Active state indicators on bottom nav
// -----------------------------------------------------------------------
describe('Bottom nav active state', () => {
  it('Home tab is active on / route', async () => {
    renderAt('/');
    await waitForPage();

    const homeItem = Array.from(document.querySelectorAll('.afun-bottom-nav__item'))
      .find(el => el.textContent?.includes('Home'));
    expect(homeItem?.className).toContain('active');
  });

  it('Casino tab is active on /casino route', async () => {
    renderAt('/casino');
    await waitForPage();

    const casinoItem = Array.from(document.querySelectorAll('.afun-bottom-nav__item'))
      .find(el => el.textContent?.includes('Casino'));
    expect(casinoItem?.className).toContain('active');
  });

  it('only one tab is active at a time', async () => {
    renderAt('/');
    await waitForPage();

    const activeItems = document.querySelectorAll('.afun-bottom-nav__item.active');
    expect(activeItems).toHaveLength(1);
  });
});

// -----------------------------------------------------------------------
// 8. Deposit page back button
// -----------------------------------------------------------------------
describe('Deposit back navigation', () => {
  it('back arrow goes to previous page', async () => {
    const user = userEvent.setup();
    // Start at home, then navigate to deposit
    renderAt('/');
    await waitForPage();

    // Navigate to deposit via quick action
    await waitFor(() => expect(document.querySelector('.actions')).toBeTruthy());
    const depositCard = Array.from(document.querySelectorAll('.actions__card'))
      .find(el => el.textContent?.includes('Deposit'))!;
    await user.click(depositCard);

    await waitFor(() => expect(getLocation()).toBe('/deposit'));
    await waitForPage();

    // Click back arrow
    const backBtn = document.querySelector('.deposit__back')!;
    await user.click(backBtn);
    await waitFor(() => expect(getLocation()).toBe('/'));
  });
});
