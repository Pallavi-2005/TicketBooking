import { apiClient } from './client';
import type { EventItem, EventPayload, EventSearchParams } from '../types';

export const eventsApi = {
  async listUpcoming(): Promise<EventItem[]> {
    const { data } = await apiClient.get<EventItem[]>('/events');
    return data;
  },

  async listAllAdmin(): Promise<EventItem[]> {
    const { data } = await apiClient.get<EventItem[]>('/events/all');
    return data;
  },

  async search(params: EventSearchParams): Promise<EventItem[]> {
    const cleaned = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await apiClient.get<EventItem[]>('/events/search', {
      params: cleaned,
    });
    return data;
  },

  async create(payload: EventPayload): Promise<EventItem> {
    const { data } = await apiClient.post<EventItem>('/events', payload);
    return data;
  },

  async update(id: number, payload: Partial<EventPayload>): Promise<EventItem> {
    const { data } = await apiClient.put<EventItem>(`/events/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<{ message: string }> {
    const { data } = await apiClient.delete<{ message: string }>(`/events/${id}`);
    return data;
  },

  async addSeats(id: number, seats: number): Promise<EventItem> {
    const { data } = await apiClient.post<EventItem>(`/events/${id}/add-seats`, { seats });
    return data;
  },
};
