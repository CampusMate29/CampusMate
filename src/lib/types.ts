export type UserRole = "student" | "admin";
export type RequestStatus =
  | "submitted"
  | "under_review"
  | "price_confirmed"
  | "awaiting_advance"
  | "in_progress"
  | "review"
  | "completed"
  | "awaiting_final_payment"
  | "delivered"
  | "rejected"
  | "cancelled";
export type PriorityLevel = "standard" | "priority" | "urgent";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type PaymentType = "advance" | "final";
export type ResourceVisibility = "free" | "paid";
export type AdjustmentType = "complexity" | "feature" | "urgency" | "other";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  avatar_url: string | null;
  is_blocked: boolean;
  blocked_at: string | null;
  blocked_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface Service {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  description: string | null;
  base_price: number;
  is_active: boolean;
  sort_order: number;
  pricing_mode: "flat" | "per_page";
  per_page_rate: number | null;
  advance_percent: number;
}

export interface PriorityRule {
  id: string;
  level: PriorityLevel;
  label: string;
  fixed_charge: number;
  description: string | null;
  is_active: boolean;
}

export interface PricingAdjustment {
  id: string;
  request_id: string;
  type: AdjustmentType;
  label: string;
  amount: number;
  created_at: string;
}

export interface Request {
  id: string;
  user_id: string;
  service_id: string;
  title: string;
  description: string;
  topic: string | null;
  technology: string | null;
  features: string | null;
  pages: string | null;
  page_count: number | null;
  copy_format: "softcopy" | "hardcopy" | null;
  formatting: string | null;
  college_requirements: string | null;
  deadline: string | null;
  budget: number | null;
  priority: PriorityLevel;
  status: RequestStatus;
  is_negotiation: boolean;
  price_low: number | null;
  price_high: number | null;
  final_price: number | null;
  admin_notes: string | null;
  cancellation_reason?: string | null;
  cancelled_at?: string | null;
  negotiation_note?: string | null;
  advance_percent: number;
  quote_confirmed_at?: string | null;
  quote_rejected_at?: string | null;
  completed_at?: string | null;
  delivered_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface RequestFile {
  id: string;
  request_id: string;
  uploaded_by: string;
  file_name: string;
  storage_bucket?: string;
  storage_path: string;
  file_size: number | null;
  mime_type: string | null;
  is_deliverable: boolean;
  created_at: string;
}

export interface RequestMessage {
  id: string;
  request_id: string;
  sender_id: string;
  body: string;
  is_from_admin: boolean;
  read_at: string | null;
  created_at: string;
}

export interface StatusHistory {
  id: string;
  request_id: string;
  status: RequestStatus;
  note: string | null;
  changed_by: string | null;
  created_at: string;
}

export interface Payment {
  id: string;
  request_id: string;
  user_id: string;
  type: PaymentType;
  amount: number;
  status: PaymentStatus;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  razorpay_signature: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface University {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface Course {
  id: string;
  university_id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface Branch {
  id: string;
  course_id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface Semester {
  id: string;
  branch_id: string;
  name: string;
  slug: string;
  sort_order: number;
}

export interface Subject {
  id: string;
  semester_id: string;
  name: string;
  slug: string;
  code: string | null;
  description: string | null;
}

export interface Resource {
  id: string;
  subject_id: string;
  title: string;
  slug: string;
  description: string | null;
  type: string;
  visibility: ResourceVisibility;
  price: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface ResourcePurchase {
  id: string;
  resource_id: string;
  user_id: string;
  amount: number;
  status: "pending" | "paid" | "failed" | "refunded";
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  razorpay_signature: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResourceFile {
  id: string;
  resource_id: string;
  file_name: string;
  storage_path: string;
  file_size: number | null;
  mime_type: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  type: string | null;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface RequestWithRelations extends Request {
  service?: Service;
  pricing_adjustments?: PricingAdjustment[];
  payments?: Payment[];
}

export interface ResourceWithFiles extends Resource {
  resource_files?: ResourceFile[];
  subject?: Subject;
}
