import { useState, type FormEvent } from 'react';
import { Calendar, MapPin, Ticket, X } from 'lucide-react';
import { bookingsApi } from '../api/bookings';
import { extractApiError } from '../api/client';
import type { BookingItem, EventItem } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

interface BookingModalProps {
  event: EventItem;
  onClose: () => void;
  onSuccess: (booking: BookingItem) => void;
}

export function BookingModal({ event, onClose, onSuccess }: BookingModalProps) {
  const [tickets, setTickets] = useState<string>('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedTickets = Number(tickets);
  const isValidQuantity =
    Number.isInteger(parsedTickets) &&
    parsedTickets >= 1 &&
    parsedTickets <= event.available_seats;

  const estimatedTotal = isValidQuantity
    ? parsedTickets * parseFloat(event.ticket_price)
    : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!Number.isInteger(parsedTickets) || parsedTickets < 1) {
      setError('Please enter a whole number of at least 1 ticket.');
      return;
    }
    if (parsedTickets > event.available_seats) {
      setError(`Only ${event.available_seats} seat(s) available.`);
      return;
    }

    setSubmitting(true);
    try {
      const booking = await bookingsApi.book(event.id, parsedTickets);
      onSuccess(booking);
    } catch (err) {
      setError(extractApiError(err, 'Failed to complete booking'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden border border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 id="booking-modal-title" className="text-lg font-bold text-slate-900">
            Book Tickets
          </h2>
          <button
            onClick={onClose}
            aria-label="Close booking dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="bg-slate-50 rounded-xl p-4 space-y-2 border border-slate-200/70">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                {event.event_code}
              </span>
              <span className="text-sm font-semibold text-slate-900">
                {formatCurrency(event.ticket_price)} / ticket
              </span>
            </div>
            <h3 className="font-bold text-slate-900 text-base">{event.name}</h3>
            <div className="text-xs text-slate-600 space-y-1">
              <p className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {event.venue}
              </p>
              <p className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                {formatDateTime(event.event_date)}
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="ticket-quantity"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Number of Tickets (Max: {event.available_seats})
            </label>
            <input
              id="ticket-quantity"
              type="number"
              min={1}
              max={event.available_seats}
              step={1}
              value={tickets}
              onChange={(e) => setTickets(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
            />
          </div>

          <div className="flex items-center justify-between py-3 px-4 rounded-xl bg-indigo-50 border border-indigo-100">
            <span className="text-sm font-medium text-indigo-900">Total Price</span>
            <span className="text-xl font-bold text-indigo-700">
              {formatCurrency(estimatedTotal)}
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 shadow-sm cursor-pointer"
            >
              <Ticket className="h-4 w-4" />
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
