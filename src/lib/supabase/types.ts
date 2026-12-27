export type AccountRole = 'consumer' | 'vendor';

export type ListingStatus =
  | 'draft'
  | 'active'
  | 'paused'
  | 'sold_out'
  | 'expired'
  | 'removed';

export type ReservationStatus =
  | 'reserved'
  | 'confirmed'
  | 'collected'
  | 'cancelled'
  | 'expired';

export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export interface Profile {
  id: string;
  role: AccountRole;
  display_name: string;
  avatar_url: string | null;
  home_location: string | null;
  dietary_preferences: string[];
  created_at: string;
  updated_at: string;
}

export interface Business {
  id: string;
  owner_id: string;
  name: string;
  category: string;
  description: string | null;
  logo_url: string | null;
  cover_url: string | null;
  address: string;
  latitude: number;
  longitude: number;
  phone: string | null;
  opening_hours: Record<string, unknown>;
  verification_status: VerificationStatus;
  created_at: string;
  updated_at: string;
}

export interface FoodListing {
  id: string;
  business_id: string;
  title: string;
  description: string;
  category: string;
  image_urls: string[];
  quantity_total: number;
  quantity_available: number;
  unit: string;
  original_price: number | null;
  offer_price: number;
  is_free: boolean;
  pickup_start: string;
  pickup_end: string;
  ingredients: string | null;
  allergens: string[];
  handling_notes: string | null;
  status: ListingStatus;
  created_at: string;
  updated_at: string;
}

export interface DiscoveredListing {
  id: string;
  business_id: string;
  title: string;
  description: string;
  category: string;
  image_urls: string[];
  quantity_total: number;
  quantity_available: number;
  unit: string;
  original_price: number | null;
  offer_price: number;
  is_free: boolean;
  pickup_start: string;
  pickup_end: string;
  ingredients: string | null;
  allergens: string[];
  handling_notes: string | null;
  status: ListingStatus;
  created_at: string;
  business_name: string;
  business_category: string;
  business_address: string;
  business_latitude: number;
  business_longitude: number;
  business_logo_url: string | null;
  business_verification_status: VerificationStatus;
  distance_km: number | null;
}

export interface Reservation {
  id: string;
  listing_id: string;
  consumer_id: string;
  quantity: number;
  reservation_code: string;
  status: ReservationStatus;
  reserved_at: string;
  expires_at: string;
  collected_at: string | null;
  cancelled_at: string | null;
  created_at: string;
}

export interface Review {
  id: string;
  consumer_id: string;
  business_id: string;
  reservation_id: string;
  rating: number;
  body: string | null;
  vendor_reply: string | null;
  vendor_replied_at: string | null;
  created_at: string;
}

export interface Favorite {
  id: string;
  consumer_id: string;
  business_id: string | null;
  listing_id: string | null;
  created_at: string;
}

export interface Report {
  id: string;
  reporter_id: string;
  target_type: 'listing' | 'business' | 'post';
  target_id: string;
  reason: string;
  status: ReportStatus;
  created_at: string;
  resolved_at: string | null;
}

export interface ImpactSummary {
  completed_reservations: number;
  portions_collected: number;
  businesses_participating: number;
}

export interface BusinessImpact {
  business_id: string;
  completed_reservations: number;
  portions_collected: number;
  recovered_value: number;
  active_listings: number;
  pending_reservations: number;
  total_listings: number;
  unsold_expired_portions: number;
  average_rating: number | null;
  review_count: number;
}
