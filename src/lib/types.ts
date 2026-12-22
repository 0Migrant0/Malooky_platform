import type { VideoLang } from "./i18n";

export type CourseKind = "main" | "vip" | "consult";
/** sequential: يُفتح بعد إكمال السابق — unrelated: مستقل يُفتح مباشرة */
export type CourseRelation = "sequential" | "unrelated";
export type LessonKind = "video" | "drive" | "text";
/** الأقسام الفرعية لكل مستوى */
export type SubsectionKey =
  | "exercises" // تمارين: فيديوهات + روابط درايف
  | "writing" // طريقة كتابة توضيحية
  | "mistakes" // الأخطاء الشائعة
  | "feedback" // الفيد باك: فيديو + بروفايل + نجوم
  | "faq"; // الأسئلة الأكثر شيوعاً: فيديو + كتابة

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: "admin" | "student";
  whatsapp: string | null;
  created_at: string;
}

export interface Course {
  id: string;
  slug: string;
  title_ar: string;
  title_en: string | null;
  title_zh: string | null;
  subtitle_ar: string | null;
  subtitle_en: string | null;
  subtitle_zh: string | null;
  kind: CourseKind;
  sort: number;
  cover_url: string | null;
  /** شارة «جديد» — تُستخدم عند تعدد الكورسات */
  is_new: boolean;
  is_published: boolean;
  /** علاقة الكورس: متسلسل أو مستقل */
  relation: CourseRelation;
  price_cents: number | null;
  stripe_price_id: string | null;
  is_free: boolean;
  created_at: string;
}

export interface Level {
  id: string;
  course_id: string;
  title_ar: string;
  title_en: string | null;
  title_zh: string | null;
  description_ar: string | null;
  description_en: string | null;
  description_zh: string | null;
  sort: number;
  /** علاقة المستوى داخل الكورس */
  relation: CourseRelation;
  price_cents: number | null;
  is_free: boolean;
}

export interface Lesson {
  id: string;
  level_id: string;
  subsection: SubsectionKey;
  title_ar: string;
  title_en: string | null;
  title_zh: string | null;
  kind: LessonKind;
  sort: number;
  duration_seconds: number | null;
  bunny_video_id: string | null;
  drive_url: string | null;
  body_ar: string | null;
  body_en: string | null;
  body_zh: string | null;
  is_free_preview: boolean;
  /** اللغات المتوفرة لهذا الدرس (كل لغة = فيديو مرفوع منفصل) */
  langs: VideoLang[] | null;
}

export type PublicCourse = Pick<Course, "id" | "slug" | "title_ar" | "title_en" | "title_zh" | "subtitle_ar" | "subtitle_en" | "subtitle_zh" | "price_cents" | "is_free">;
export type PublicCourseLevel = Pick<Level, "id" | "course_id" | "title_ar" | "title_en" | "title_zh" | "description_ar" | "description_en" | "description_zh" | "sort" | "is_free" | "price_cents">;
export type PublicCourseLesson = Pick<Lesson, "id" | "level_id" | "subsection" | "title_ar" | "title_en" | "title_zh" | "is_free_preview" | "kind">;

export interface Progress {
  user_id?: string;
  lesson_id: string;
  completed: boolean;
  updated_at: string;
}

export interface Access {
  id: string;
  user_id: string;
  course_id: string | null;
  level_id: string | null;
  /** purchase | manual | grant | free | vip */
  source: string;
  granted_at: string;
}

export interface Package {
  id: string;
  title_ar: string;
  title_en: string | null;
  description_ar: string | null;
  description_en: string | null;
  price_cents: number;
  /** null = كل الكورسات */
  course_ids: string[] | null;
  all_courses: boolean;
  stripe_price_id: string | null;
  is_active: boolean;
  sort: number;
}

export type DiscountType = "percent" | "amount";
export type CouponStatus = "active" | "paused" | "stopped";

export interface Coupon {
  code: string;
  discount_type: DiscountType;
  percent_off: number | null;
  amount_off_cents: number | null;
  max_uses: number | null;
  used_count: number;
  starts_at: string | null;
  expires_at: string | null;
  status: CouponStatus;
}

export interface ManualOrder {
  id: string;
  user_id: string | null;
  email: string;
  full_name: string | null;
  package_id: string | null;
  course_id: string | null;
  level_id: string | null;
  /** Final amount after discount. */
  amount: number | null;
  list_amount: number | null;
  discount_cents: number;
  coupon_code: string | null;
  proof_url: string;
  whatsapp: string;
  status: "pending" | "approved" | "rejected";
  note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface ConsultationType {
  id: string;
  title_ar: string;
  title_en: string | null;
  description_ar: string | null;
  description_en: string | null;
  duration_minutes: number;
  price_cents: number;
  is_active: boolean;
  sort: number;
  created_at: string;
}

export type ConsultationSlotStatus = "open" | "booked" | "closed";

export interface ConsultationSlot {
  id: string;
  type_id: string;
  starts_at: string;
  status: ConsultationSlotStatus;
  created_at: string;
}

export type ConsultationBookingStatus = "pending" | "confirmed" | "cancelled" | "completed";

export interface ConsultationBooking {
  id: string;
  slot_id: string;
  type_id: string | null;
  user_id: string;
  name: string;
  email: string;
  whatsapp: string;
  note: string | null;
  list_amount_cents: number;
  discount_cents: number;
  amount_cents: number;
  coupon_code: string | null;
  status: ConsultationBookingStatus;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentMethodRow {
  id: string;
  key: string;
  enabled: boolean;
  instructions_ar: string | null;
  instructions_en: string | null;
}

export interface Testimonial {
  id: string;
  student_name: string;
  avatar_url: string | null;
  rating: number;
  body_ar: string;
  body_en: string | null;
  approved: boolean;
  created_at: string;
}

export interface TopStudent {
  id: string;
  student_name: string;
  avatar_url: string | null;
  reason_ar: string | null;
  reason_en: string | null;
  sort: number;
}

export interface StudentWork {
  id: string;
  student_name: string;
  image_url: string;
  caption_ar: string | null;
  caption_en: string | null;
  approved: boolean;
  created_at: string;
}

export interface Faq {
  id: string;
  question_ar: string;
  question_en: string | null;
  answer_ar: string;
  answer_en: string | null;
  video_lesson_id: string | null;
  sort: number;
}

export interface ConsultRequest {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  status: "new" | "contacted" | "closed";
  created_at: string;
}

export interface Donation {
  id: string;
  name: string | null;
  email: string | null;
  amount_cents: number;
  source: "stripe" | "manual";
  created_at: string;
}

export interface VipConfig {
  enabled: boolean;
  title_ar: string | null;
  title_en: string | null;
  starts_at: string | null;
  join_url: string | null;
  description_ar: string | null;
  description_en: string | null;
}
