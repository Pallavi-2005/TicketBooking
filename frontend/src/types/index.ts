export type UserRole = 'USER' | 'ADMIN';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface EventItem {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  description: string | null;
  event_date: string;
  ticket_price: string;
  total_seats: number;
  available_seats: number;
  created_at: string;
  updated_at: string;
}

export interface EventSearchParams {
  name?: string;
  venue?: string;
  category?: string;
  start_date?: string;
  end_date?: string;
  min_price?: string;
  max_price?: string;
}

export interface EventPayload {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  description?: string | null;
  event_date: string;
  ticket_price: string;
  total_seats: number;
}

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface BookingEventSummary {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  event_date: string;
  is_deleted: boolean;
}

export interface BookingItem {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  ticket_price_at_booking: string;
  total_price: string;
  booking_date: string;
  status: BookingStatus;
  event: BookingEventSummary;
}
