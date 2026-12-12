import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { eventsApi } from '../api/events';
import { EventsPage } from '../pages/EventsPage';
import type { EventItem } from '../types';

vi.mock('../api/events', () => ({
  eventsApi: {
    listUpcoming: vi.fn(),
    search: vi.fn(),
  },
}));

const futureDate = new Date(Date.now() + 86_400_000 * 5).toISOString();
const pastDate = new Date(Date.now() - 86_400_000).toISOString();

const mockEvents: EventItem[] = [
  {
    id: 1,
    event_code: 'CONC-01',
    name: 'Indie Rock Night',
    venue: 'Skyline Arena',
    category: 'concert',
    description: 'Live music festival',
    event_date: futureDate,
    ticket_price: '50.00',
    total_seats: 100,
    available_seats: 25,
    created_at: futureDate,
    updated_at: futureDate,
  },
  {
    id: 2,
    event_code: 'SOLD-01',
    name: 'Sold Out Gala',
    venue: 'Grand Hall',
    category: 'theatre',
    description: null,
    event_date: futureDate,
    ticket_price: '100.00',
    total_seats: 50,
    available_seats: 0,
    created_at: futureDate,
    updated_at: futureDate,
  },
  {
    id: 3,
    event_code: 'PAST-01',
    name: 'Started Summit',
    venue: 'Expo Center',
    category: 'conference',
    description: null,
    event_date: pastDate,
    ticket_price: '20.00',
    total_seats: 50,
    available_seats: 10,
    created_at: pastDate,
    updated_at: pastDate,
  },
];

describe('EventsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(eventsApi.listUpcoming).mockResolvedValue(mockEvents);
    vi.mocked(eventsApi.search).mockResolvedValue([mockEvents[0]]);
  });

  it('renders events and disables booking for sold-out and past events', async () => {
    render(
      <MemoryRouter>
        <EventsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /book tickets/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /event started/i })).toBeDisabled();
  });

  it('triggers search with filters and opens booking modal with live total', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <EventsPage />
      </MemoryRouter>
    );

    await screen.findByText('Indie Rock Night');
    await user.type(screen.getByLabelText(/event name/i), 'Indie');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Indie' })
      );
    });

    await user.click(screen.getByRole('button', { name: /book tickets/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const qtyInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '3');
    expect(screen.getByText('$150.00')).toBeInTheDocument();
  });
});
