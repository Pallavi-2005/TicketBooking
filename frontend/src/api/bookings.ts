import { apiClient } from './client';
import type { BookingItem } from '../types';

export const bookingsApi = {
  async book(eventId: number, tickets: number): Promise<BookingItem> {
    const { data } = await apiClient.post<BookingItem>(`/events/${eventId}/book`, {
      tickets,
    });
    return data;
  },

  async getMyBookings(): Promise<BookingItem[]> {
    const { data } = await apiClient.get<BookingItem[]>('/bookings/me');
    return data;
  },

  async cancel(bookingId: number): Promise<BookingItem> {
    const { data } = await apiClient.post<BookingItem>(`/bookings/${bookingId}/cancel`);
    return data;
  },
};
