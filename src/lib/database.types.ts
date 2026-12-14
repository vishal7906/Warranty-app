/**
 * Hand-written mirror of `supabase/schema.sql`. Regenerate with:
 *   npx supabase gen types typescript --project-id <ref> > src/lib/database.types.ts
 */

export type PurchaseRow = {
  id: string;
  user_id: string;
  product_name: string;
  brand: string | null;
  category: string | null;
  price: number | null;
  currency: string;
  purchase_date: string;
  seller: string | null;
  warranty_months: number | null;
  warranty_start: string | null;
  warranty_end: string | null;
  /** Days the shop allows for returns; `return_by` is derived from it. */
  return_days: number | null;
  return_by: string | null;
  invoice_number: string | null;
  serial_number: string | null;
  notes: string | null;
  /** The product's photo in the `receipts` bucket; shown instead of the category icon. */
  image_path: string | null;
  created_at: string;
  updated_at: string;
};

/** `id` and `created_at` have defaults, but the app sets them for purchases made offline. */
export type PurchaseInsert = Omit<PurchaseRow, 'id' | 'created_at' | 'updated_at' | 'image_path'> & Partial<Pick<PurchaseRow, 'id' | 'created_at' | 'image_path'>>;
export type PurchaseUpdate = Partial<Omit<PurchaseRow, 'id' | 'user_id' | 'created_at'>>;

export type ReceiptRow = {
  id: string;
  purchase_id: string;
  user_id: string;
  file_path: string;
  file_type: string | null;
  created_at: string;
};

export type ReminderRow = {
  id: string;
  purchase_id: string;
  user_id: string;
  reminder_date: string;
  reminder_type: string;
  /** The date this reminder counts down to: warranty end, or last return day. */
  warranty_end: string | null;
  is_sent: boolean;
  /** Set only on reminders that were delivered; these make up the inbox. */
  title: string | null;
  body: string | null;
  read_at: string | null;
  created_at: string;
};

export type ProfileRow = {
  id: string;
  email: string | null;
  name: string | null;
  default_currency: string;
  /** IANA zone, e.g. `Asia/Kolkata`. */
  timezone: string;
  notifications_enabled: boolean;
  /** Days before expiry that get a reminder; 0 is the day itself. */
  reminder_days: number[];
  /** Local hour (0–23) reminders are sent at. */
  reminder_hour: number;
  /** Profile picture in the `receipts` bucket; initials are shown without one. */
  avatar_path: string | null;
  created_at: string;
};

export type ClaimKind = 'repair' | 'replacement' | 'refund' | 'service';
export type ClaimStatus = 'open' | 'in_progress' | 'resolved' | 'rejected';

export type ClaimRow = {
  id: string;
  purchase_id: string;
  user_id: string;
  issue: string;
  kind: ClaimKind;
  status: ClaimStatus;
  reference_number: string | null;
  service_center: string | null;
  opened_on: string;
  resolved_on: string | null;
  cost: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type CategoryRow = {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
};

export type DevicePushTokenRow = {
  id: string;
  user_id: string;
  token: string;
  platform: string;
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: Partial<ProfileRow> & { id: string };
        Update: Partial<ProfileRow>;
        Relationships: [];
      };
      purchases: {
        Row: PurchaseRow;
        Insert: PurchaseInsert;
        Update: PurchaseUpdate;
        Relationships: [];
      };
      receipts: {
        Row: ReceiptRow;
        Insert: Omit<ReceiptRow, 'id' | 'created_at'>;
        Update: Partial<ReceiptRow>;
        Relationships: [];
      };
      claims: {
        Row: ClaimRow;
        Insert: Omit<ClaimRow, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<ClaimRow, 'id' | 'user_id' | 'created_at'>>;
        Relationships: [];
      };
      categories: {
        Row: CategoryRow;
        Insert: Omit<CategoryRow, 'id' | 'created_at'>;
        Update: Partial<CategoryRow>;
        Relationships: [];
      };
      reminders: {
        Row: ReminderRow;
        Insert: Omit<ReminderRow, 'id' | 'created_at' | 'title' | 'body' | 'read_at'> &
          Partial<Pick<ReminderRow, 'title' | 'body' | 'read_at'>>;
        Update: Partial<ReminderRow>;
        Relationships: [];
      };
      device_push_tokens: {
        Row: DevicePushTokenRow;
        Insert: Omit<DevicePushTokenRow, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<DevicePushTokenRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      upsert_push_token: {
        Args: { p_token: string; p_platform: string };
        Returns: undefined;
      };
    };
  };
};
