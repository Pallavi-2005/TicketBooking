import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bookingsApi } from '../api/bookings';
import { eventsApi } from '../api/events';
import { AuthProvider } from '../contexts/AuthContext';
import { AdminDashboardPage } from '../pages/AdminDashboardPage';
import { MyBookingsPage } from '../pages/MyBookingsPage';
import { AdminRoute, ProtectedRoute } from '../routes/ProtectedRoute';

vi.mock('../api/bookings', () => ({
  bookingsApi: {
    getMyBookings: vi.fn(),
    cancel: vi.fn(),
  },
}));

vi.mock('../api/events', () => ({
  eventsApi: {
    listAllAdmin: vi.fn(),
  },
}));

const futureDate = new Date(Date.now() + 86_400_000 * 5).toISOString();

describe('Bookings, Protected Routes, and Admin Access', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('redirects unauthenticated users from protected routes to /login', () => {
    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<div>Login Screen</div>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/bookings" element={<div>Protected Bookings</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Login Screen')).toBeInTheDocument();
  });

  it('blocks normal USER from admin route', () => {
    localStorage.setItem('auth_token', 'fake-token');
    localStorage.setItem(
      'auth_user',
      JSON.stringify({
        id: 1,
        name: 'Normal User',
        email: 'user@example.com',
        role: 'USER',
        created_at: futureDate,
      })
    );

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider>
          <Routes>
            <Route path="/events" element={<div>Events Redirect</div>} />
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<div>Admin Panel</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Events Redirect')).toBeInTheDocument();
  });

  it('requires confirmation before cancelling a booking on MyBookingsPage', async () => {
    const user = userEvent.setup();
    vi.mocked(bookingsApi.getMyBookings).mockResolvedValue([
      {
        id: 42,
        user_id: 1,
        event_id: 10,
        tickets: 2,
        ticket_price_at_booking: '35.00',
        total_price: '70.00',
        booking_date: futureDate,
        status: 'CONFIRMED',
        event: {
          id: 10,
          event_code: 'CONF-42',
          name: 'Cloud Summit',
          venue: 'Expo Hall',
          category: 'conference',
          event_date: futureDate,
          is_deleted: false,
        },
      },
    ]);
    vi.mocked(bookingsApi.cancel).mockResolvedValue({
      id: 42,
      user_id: 1,
      event_id: 10,
      tickets: 2,
      ticket_price_at_booking: '35.00',
      total_price: '70.00',
      booking_date: futureDate,
      status: 'CANCELLED',
      event: {
        id: 10,
        event_code: 'CONF-42',
        name: 'Cloud Summit',
        venue: 'Expo Hall',
        category: 'conference',
        event_date: futureDate,
        is_deleted: false,
      },
    });

    render(
      <MemoryRouter>
        <MyBookingsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Cloud Summit')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    expect(screen.getByText(/cancel booking\?/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /yes, cancel booking/i }));
    await waitFor(() => {
      expect(bookingsApi.cancel).toHaveBeenCalledWith(42);
    });
    expect(await screen.findByText('CANCELLED')).toBeInTheDocument();
  });

  it('renders AdminDashboardPage for ADMIN users', async () => {
    vi.mocked(eventsApi.listAllAdmin).mockResolvedValue([]);
    render(
      <MemoryRouter>
        <AdminDashboardPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Admin Dashboard')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create event/i })).toBeInTheDocument();
  });
});
