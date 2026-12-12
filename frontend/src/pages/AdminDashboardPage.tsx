import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Edit3,
  Plus,
  PlusCircle,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { eventsApi } from '../api/events';
import { extractApiError } from '../api/client';
import { ConfirmModal } from '../components/ConfirmModal';
import type { EventItem, EventPayload } from '../types';
import { categoryBadgeClass, formatCurrency, formatDateTime } from '../utils/format';

interface EventFormState {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  description: string;
  event_date: string;
  ticket_price: string;
  total_seats: string;
}

function toLocalDatetimeInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

const emptyForm: EventFormState = {
  event_code: '',
  name: '',
  venue: '',
  category: 'concert',
  description: '',
  event_date: '',
  ticket_price: '',
  total_seats: '',
};

export function AdminDashboardPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [formState, setFormState] = useState<EventFormState>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [seatsTarget, setSeatsTarget] = useState<EventItem | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState('25');
  const [seatsError, setSeatsError] = useState<string | null>(null);
  const [addingSeats, setAddingSeats] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await eventsApi.listAllAdmin();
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

  const openCreateModal = () => {
    setEditingEvent(null);
    setFormState(emptyForm);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (ev: EventItem) => {
    setEditingEvent(ev);
    setFormState({
      event_code: ev.event_code,
      name: ev.name,
      venue: ev.venue,
      category: ev.category,
      description: ev.description || '',
      event_date: toLocalDatetimeInput(ev.event_date),
      ticket_price: ev.ticket_price,
      total_seats: String(ev.total_seats),
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formState.event_date) {
      setFormError('Event date and time are required.');
      return;
    }

    const totalSeatsNum = Number(formState.total_seats);
    if (!Number.isInteger(totalSeatsNum) || totalSeatsNum < 1) {
      setFormError('Total seats must be a whole number of at least 1.');
      return;
    }

    const payload: EventPayload = {
      event_code: formState.event_code.trim(),
      name: formState.name.trim(),
      venue: formState.venue.trim(),
      category: formState.category.trim(),
      description: formState.description.trim() || null,
      event_date: new Date(formState.event_date).toISOString(),
      ticket_price: Number(formState.ticket_price).toFixed(2),
      total_seats: totalSeatsNum,
    };

    setSaving(true);
    try {
      if (editingEvent) {
        await eventsApi.update(editingEvent.id, payload);
        setSuccessMsg(`Event "${payload.name}" updated.`);
      } else {
        await eventsApi.create(payload);
        setSuccessMsg(`Event "${payload.name}" created.`);
      }
      setFormOpen(false);
      await loadEvents();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to save event'));
    } finally {
      setSaving(false);
    }
  };

  const handleAddSeatsSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!seatsTarget) return;
    setSeatsError(null);

    const parsed = Number(seatsToAdd);
    if (!Number.isInteger(parsed) || parsed < 1) {
      setSeatsError('Seats to add must be a whole number of at least 1.');
      return;
    }

    setAddingSeats(true);
    try {
      const updated = await eventsApi.addSeats(seatsTarget.id, parsed);
      setSuccessMsg(
        `Added ${parsed} seat(s) to "${updated.name}" (${updated.available_seats} available).`
      );
      setSeatsTarget(null);
      await loadEvents();
    } catch (err) {
      setSeatsError(extractApiError(err, 'Failed to add seats'));
    } finally {
      setAddingSeats(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await eventsApi.remove(deleteTarget.id);
      setSuccessMsg(`Event "${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
      await loadEvents();
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete event'));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const totalSeatsSum = events.reduce((acc, e) => acc + e.total_seats, 0);
  const availableSeatsSum = events.reduce((acc, e) => acc + e.available_seats, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Admin Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Create, update, delete events, and manage seat capacities.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Create Event
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Active Events
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{events.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Total Capacity
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{totalSeatsSum}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Available Seats
          </p>
          <p className="text-2xl font-bold text-indigo-600 mt-1">{availableSeatsSum}</p>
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

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading events...</div>
        ) : events.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-base font-semibold text-slate-900">No events created yet</p>
            <p className="text-sm text-slate-500">
              Click &quot;Create Event&quot; to publish your first event.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Code</th>
                  <th className="py-3.5 px-4">Event</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Date &amp; Time</th>
                  <th className="py-3.5 px-4">Price</th>
                  <th className="py-3.5 px-4">Seats</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                      {ev.event_code}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900">{ev.name}</p>
                      <p className="text-xs text-slate-500">{ev.venue}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold border capitalize ${categoryBadgeClass(
                          ev.category
                        )}`}
                      >
                        {ev.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {formatDateTime(ev.event_date)}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      {formatCurrency(ev.ticket_price)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        {ev.available_seats} / {ev.total_seats}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSeatsTarget(ev);
                            setSeatsToAdd('25');
                            setSeatsError(null);
                          }}
                          title="Add seats"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          Seats
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(ev)}
                          title="Edit event"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ev)}
                          title="Delete event"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">
                {editingEvent ? 'Edit Event' : 'Create Event'}
              </h2>
              <button
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {formError && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Event Code
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="CONF-2026"
                    value={formState.event_code}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, event_code: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={formState.category}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, category: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white outline-none focus:border-indigo-500"
                  >
                    <option value="concert">Concert</option>
                    <option value="conference">Conference</option>
                    <option value="sports">Sports</option>
                    <option value="theatre">Theatre</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Event Name
                </label>
                <input
                  required
                  type="text"
                  placeholder="Global Developer Summit"
                  value={formState.name}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, name: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Venue
                </label>
                <input
                  required
                  type="text"
                  placeholder="Bengaluru Convention Center"
                  value={formState.venue}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, venue: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Brief overview of the event..."
                  value={formState.description}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, description: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Price ($)
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="49.99"
                    value={formState.ticket_price}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, ticket_price: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Total Seats
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    step="1"
                    placeholder="200"
                    value={formState.total_seats}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, total_seats: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Date &amp; Time
                  </label>
                  <input
                    required
                    type="datetime-local"
                    value={formState.event_date}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, event_date: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving...' : editingEvent ? 'Save Changes' : 'Create Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {seatsTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 border border-slate-200 space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Add Seats — {seatsTarget.name}
            </h3>
            <p className="text-xs text-slate-500">
              Current capacity: {seatsTarget.available_seats} available /{' '}
              {seatsTarget.total_seats} total
            </p>
            {seatsError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                {seatsError}
              </div>
            )}
            <form onSubmit={handleAddSeatsSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Additional Seats
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={seatsToAdd}
                  onChange={(e) => setSeatsToAdd(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSeatsTarget(null)}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingSeats}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {addingSeats ? 'Adding...' : 'Add Seats'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Delete Event?"
          message={`Are you sure you want to delete "${deleteTarget.name}" (${deleteTarget.event_code})? Historical bookings will still be preserved.`}
          confirmLabel="Delete Event"
          isLoading={deleting}
          onConfirm={handleDeleteConfirm}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
