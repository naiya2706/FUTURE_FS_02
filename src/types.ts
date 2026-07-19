export type LeadSource = 'Booking' | 'Inquiry';
export type LeadStatus = 'New' | 'Contacted' | 'Confirmed';

export interface Lead {
  id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  source: LeadSource;
  status: LeadStatus;
  notes: string;
  created_at: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface AuthResponse {
  success: boolean;
  token?: string;
  error?: string;
}
