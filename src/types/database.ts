export type UserRole = 'admin' | 'staff' | 'customer';
export type BookingSource = 'web' | 'voice' | 'whatsapp' | 'walk_in';
export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'in_chair'
  | 'completed'
  | 'cancelled'
  | 'no_show';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';
export type PaymentMethod = 'cash' | 'upi' | 'razorpay' | 'card';

export interface ServiceItem {
  id: string;
  name: string;
  name_gu: string | null;
  description: string | null;
  category: string;
  price: number;
  duration_minutes: number;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface StaffMember {
  id: string;
  profile_id: string | null;
  name: string;
  specialty: string;
  bio: string | null;
  experience_years: number;
  avatar_url: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface Appointment {
  id: string;
  booking_code: string;
  customer_id: string | null;
  customer_name: string;
  customer_phone: string;
  service_id: string;
  staff_id: string | null;
  coupon_id: string | null;
  booking_date: string;
  start_time: string;
  end_time: string;
  total_amount: number;
  discount_amount: number;
  final_amount: number;
  booking_source: BookingSource;
  status: AppointmentStatus;
  payment_status: PaymentStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface SalonSettings {
  id: number;
  salon_name: string;
  tagline: string;
  phone: string;
  whatsapp_number: string;
  address: string;
  map_embed_url: string | null;
  open_time: string;
  close_time: string;
  weekly_off_day: number | null;
  total_chairs: number;
  slot_interval_minutes: number;
  is_emergency_closed: boolean;
  closure_reason: string | null;
  updated_at: string;
}

export interface ScreenAd {
  id: string;
  title: string;
  subtitle: string | null;
  ad_type: 'promo' | 'service' | 'wedding' | 'video' | 'live_queue';
  media_url: string | null;
  badge_text: string | null;
  price_tag: string | null;
  duration_seconds: number;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface ReviewItem {
  id: string;
  customer_name: string;
  service_name: string | null;
  rating: number;
  comment: string;
  is_featured: boolean;
  created_at: string;
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  discount_type: 'flat' | 'percent';
  discount_value: number;
  min_order_amount: number;
  valid_until: string | null;
  is_active: boolean;
  created_at: string;
}
