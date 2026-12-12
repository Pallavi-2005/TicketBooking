import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Calendar,
  CheckCircle2,
  MapPin,
  RotateCcw,
  Search,
  Ticket,
  Users,
} from 'lucide-react';
import { eventsApi } from '../api/events';
import { extractApiError } from '../api/client';
import { BookingModal } from '../components/BookingModal';
import type { BookingItem, EventItem, EventSearchParams } from '../types';
import {
  categoryBadgeClass,
  formatCurrency,
  formatDateTime,
  isPastEvent,
} from '../utils/format';

const CATEGORIES = ['', 'concert', 'conference', 'sports', 'theatre'];

export function EventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const [filters, setFilters] = useState<EventSearchParams>({
    name: '',
    venue: '',
    category: '',
    min_price: '',
    max_price: '',
    start_date: '',
    end_date: '',
  });

  const loadEvents = useCallback(async (searchParams?: EventSearchParams) => {
    setLoading(true);
    setError(null);
    try {
      const hasFilters =
        searchParams &&
        Object.values(searchParams).some((v) => v !== undefined && v !== '');
      const data = hasFilters
        ? await eventsApi.search(searchParams)
        : await eventsApi.listUpcoming();
      setEvents(data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load events'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const params: EventSearchParams = {
      ...filters,
      start_date: filters.start_date
        ? new Date(filters.start_date).toISOString()
        : undefined,
      end_date: filters.end_date
        ? new Date(filters.end_date).toISOString()
        : undefined,
    };
    loadEvents(params);
  };

  const handleReset = () => {
    const empty: EventSearchParams = {
      name: '',
      venue: '',
      category: '',
      min_price: '',
      max_price: '',
      start_date: '',
      end_date: '',
    };
    setFilters(empty);
    loadEvents();
  };

  const handleBookingSuccess = (booking: BookingItem) => {
    setSelectedEvent(null);
    setSuccessMsg(
      `Booking #${booking.id} confirmed for ${booking.tickets} ticket(s) to "${booking.event.name}" (${formatCurrency(booking.total_price)}).`
    );
    loadEvents();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Upcoming Events
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Discover concerts, conferences, sports, and live performances.
          </p>
        </div>
      </div>

      {successMsg && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button
            onClick={() => setSuccessMsg(null)}
            className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <form
        onSubmit={handleSearch}
        className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="filter-name" className="block text-xs font-medium text-slate-600 mb-1">
              Event Name
            </label>
            <input
              id="filter-name"
              type="text"
              placeholder="Search by name..."
              value={filters.name || ''}
              onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-venue" className="block text-xs font-medium text-slate-600 mb-1">
              Venue
            </label>
            <input
              id="filter-venue"
              type="text"
              placeholder="City or venue..."
              value={filters.venue || ''}
              onChange={(e) => setFilters((f) => ({ ...f, venue: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-category" className="block text-xs font-medium text-slate-600 mb-1">
              Category
            </label>
            <select
              id="filter-category"
              value={filters.category || ''}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat || 'all'} value={cat}>
                  {cat ? cat.charAt(0).toUpperCase() + cat.slice(1) : 'All Categories'}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="filter-min-price" className="block text-xs font-medium text-slate-600 mb-1">
                Min Price ($)
              </label>
              <input
                id="filter-min-price"
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
                value={filters.min_price || ''}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, min_price: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
              />
            </div>
            <div>
              <label htmlFor="filter-max-price" className="block text-xs font-medium text-slate-600 mb-1">
                Max Price ($)
              </label>
              <input
                id="filter-max-price"
                type="number"
                min="0"
                step="0.01"
                placeholder="500"
                value={filters.max_price || ''}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, max_price: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:max-w-md w-full">
            <div>
              <label htmlFor="filter-start-date" className="block text-xs font-medium text-slate-600 mb-1">
                From Date
              </label>
              <input
                id="filter-start-date"
                type="datetime-local"
                value={filters.start_date || ''}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, start_date: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 outline-none"
              />
            </div>
            <div>
              <label htmlFor="filter-end-date" className="block text-xs font-medium text-slate-600 mb-1">
                To Date
              </label>
              <input
                id="filter-end-date"
                type="datetime-local"
                value={filters.end_date || ''}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, end_date: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-sm font-semibold text-white shadow-xs cursor-pointer"
            >
              <Search className="h-4 w-4" />
              Search
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 rounded-2xl bg-white border border-slate-200 p-6 animate-pulse space-y-4"
            >
              <div className="h-4 w-24 bg-slate-200 rounded" />
              <div className="h-6 w-3/4 bg-slate-200 rounded" />
              <div className="h-4 w-1/2 bg-slate-200 rounded" />
              <div className="h-10 w-full bg-slate-200 rounded-xl mt-8" />
            </div>
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <Calendar className="h-10 w-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-semibold text-slate-900">No upcoming events found</h3>
          <p className="text-sm text-slate-500">
            Try adjusting your search filters or check back later.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((ev) => {
            const soldOut = ev.available_seats <= 0;
            const past = isPastEvent(ev.event_date);
            const disabled = soldOut || past;
            const seatPct =
              ev.total_seats > 0
                ? Math.round((ev.available_seats / ev.total_seats) * 100)
                : 0;

            return (
              <article
                key={ev.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between p-6"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${categoryBadgeClass(
                        ev.category
                      )}`}
                    >
                      {ev.category}
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      {ev.event_code}
                    </span>
                  </div>

                  <div>
                    <h2 className="text-lg font-bold text-slate-900 line-clamp-1">
                      {ev.name}
                    </h2>
                    {ev.description && (
                      <p className="text-sm text-slate-600 mt-1 line-clamp-2">
                        {ev.description}
                      </p>
                    )}
                  </div>

                  <div className="text-sm text-slate-600 space-y-1.5 pt-1">
                    <p className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                      <span className="truncate">{ev.venue}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                      <span>{formatDateTime(ev.event_date)}</span>
                    </p>
                  </div>
                </div>

                <div className="pt-5 mt-5 border-t border-slate-100 space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1 text-slate-600 font-medium">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        {ev.available_seats} / {ev.total_seats} seats left
                      </span>
                      <span className="text-base font-bold text-slate-900">
                        {formatCurrency(ev.ticket_price)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          soldOut ? 'bg-rose-500' : 'bg-indigo-600'
                        }`}
                        style={{ width: `${seatPct}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => setSelectedEvent(ev)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <Ticket className="h-4 w-4" />
                    {past ? 'Event Started' : soldOut ? 'Sold Out' : 'Book Tickets'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedEvent && (
        <BookingModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onSuccess={handleBookingSuccess}
        />
      )}
    </div>
  );
}
