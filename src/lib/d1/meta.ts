/** وصف الجداول: المفاتيح، الأعمدة المنطقية، أعمدة JSON، وأعمدة الوقت. */

export type TableMeta = {
  /** المفتاح الأساسي بالترتيب (يُستخدم في upsert و in). */
  pk: string[];
  /** أعمدة boolean تُخزَّن 0/1 وتُعاد true/false. */
  bools?: string[];
  /** أعمدة json تُخزَّن نصاً وتُعاد محلَّلة. */
  json?: string[];
  /** أعمدة وقت تُضبط تلقائياً عند الإدراج إن غابت. */
  times?: string[];
};

export const TABLES: Record<string, TableMeta> = {
  auth_users: { pk: ["id"], times: ["created_at"] },
  auth_sessions: { pk: ["access_token"], times: ["created_at"] },
  profiles: { pk: ["id"], times: ["created_at"] },
  courses: {
    pk: ["id"],
    bools: ["is_new", "is_published", "is_free", "is_free_preview"],
    times: ["created_at"],
  },
  levels: { pk: ["id"], bools: ["is_free"] },
  lessons: { pk: ["id"], bools: ["is_free_preview"], json: ["langs"] },
  lesson_videos: { pk: ["id"] },
  progress: { pk: ["user_id", "lesson_id"], bools: ["completed"], times: ["updated_at"] },
  access: { pk: ["id"], times: ["granted_at"] },
  packages: { pk: ["id"], bools: ["all_courses", "is_active"], json: ["course_ids"] },
  coupons: { pk: ["code"] },
  coupon_redemptions: { pk: ["id"], times: ["created_at"] },
  manual_orders: { pk: ["id"], times: ["created_at"] },
  payment_methods: { pk: ["id"], bools: ["enabled"] },
  testimonials: { pk: ["id"], bools: ["approved"], times: ["created_at"] },
  top_students: { pk: ["id"] },
  student_works: { pk: ["id"], bools: ["approved"], times: ["created_at"] },
  faqs: { pk: ["id"] },
  consult_requests: { pk: ["id"], times: ["created_at"] },
  donations: { pk: ["id"], times: ["created_at"] },
  vip_config: { pk: ["id"], bools: ["enabled"] },
  site_settings: { pk: ["key"], json: ["value"] },
  playback_tickets: { pk: ["token"], bools: ["used"] },
  admin_audit_logs: { pk: ["id"], json: ["before_data", "after_data"], times: ["created_at"] },
  consultation_types: { pk: ["id"], bools: ["is_active"], times: ["created_at"] },
  consultation_slots: { pk: ["id"], times: ["created_at"] },
  consultation_bookings: { pk: ["id"], times: ["created_at", "updated_at"] },
};

export function tableMeta(table: string): TableMeta {
  return TABLES[table] ?? { pk: ["id"] };
}
