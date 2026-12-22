/**
 * مخطط قاعدة D1 (SQLite) — نسخة من supabase/schema.sql بلا RLS ولا auth.users،
 * مع جدولَي المصادقة auth_users/auth_sessions اللذين يستبدلان GoTrue.
 * تُنشأ الجداول من الخادم عند أول استخدام (Sites: أنشئ المخطط في كود الخادم).
 */

export const SCHEMA_STATEMENTS: string[] = [
  `create table if not exists auth_users (
    id text primary key,
    email text not null unique,
    password_hash text not null,
    created_at text not null
  )`,
  `create table if not exists auth_sessions (
    access_token text primary key,
    refresh_token text not null unique,
    user_id text not null references auth_users(id) on delete cascade,
    expires_at text not null,
    created_at text not null
  )`,
  `create index if not exists auth_sessions_user_idx on auth_sessions (user_id)`,
  `create index if not exists auth_sessions_expires_idx on auth_sessions (expires_at)`,
  `create table if not exists profiles (
    id text primary key references auth_users(id) on delete cascade,
    email text not null,
    full_name text,
    whatsapp text,
    role text not null default 'student',
    created_at text not null
  )`,
  `create table if not exists courses (
    id text primary key,
    slug text not null unique,
    title_ar text not null,
    title_en text,
    title_zh text,
    subtitle_ar text,
    subtitle_en text,
    subtitle_zh text,
    kind text not null default 'main',
    sort integer not null default 0,
    cover_url text,
    is_new integer not null default 1,
    is_published integer not null default 0,
    relation text not null default 'sequential',
    price_cents integer,
    stripe_price_id text,
    is_free integer not null default 0,
    is_free_preview integer not null default 0,
    created_at text not null
  )`,
  `create table if not exists levels (
    id text primary key,
    course_id text not null references courses(id) on delete cascade,
    title_ar text not null,
    title_en text,
    title_zh text,
    description_ar text,
    description_en text,
    description_zh text,
    sort integer not null default 0,
    relation text not null default 'sequential',
    price_cents integer,
    is_free integer not null default 0
  )`,
  `create table if not exists lessons (
    id text primary key,
    level_id text not null references levels(id) on delete cascade,
    subsection text not null default 'exercises',
    title_ar text not null,
    title_en text,
    title_zh text,
    kind text not null default 'video',
    sort integer not null default 0,
    duration_seconds integer,
    bunny_video_id text,
    drive_url text,
    body_ar text,
    body_en text,
    body_zh text,
    is_free_preview integer not null default 0,
    langs text
  )`,
  `create table if not exists lesson_videos (
    id text primary key,
    lesson_id text not null references lessons(id) on delete cascade,
    lang text not null,
    bunny_video_id text not null,
    duration_seconds integer,
    unique (lesson_id, lang)
  )`,
  `create table if not exists progress (
    user_id text not null references auth_users(id) on delete cascade,
    lesson_id text not null references lessons(id) on delete cascade,
    completed integer not null default 0,
    updated_at text not null,
    primary key (user_id, lesson_id)
  )`,
  `create table if not exists access (
    id text primary key,
    user_id text not null references auth_users(id) on delete cascade,
    course_id text references courses(id) on delete cascade,
    level_id text references levels(id) on delete cascade,
    source text not null default 'manual',
    granted_at text not null,
    unique (user_id, course_id, level_id)
  )`,
  `create table if not exists packages (
    id text primary key,
    title_ar text not null,
    title_en text,
    description_ar text,
    description_en text,
    price_cents integer not null,
    course_ids text,
    all_courses integer not null default 0,
    stripe_price_id text,
    is_active integer not null default 1,
    sort integer not null default 0
  )`,
  `create table if not exists coupons (
    code text primary key,
    discount_type text not null default 'percent',
    percent_off integer,
    amount_off_cents integer,
    max_uses integer,
    used_count integer not null default 0,
    starts_at text,
    expires_at text,
    status text not null default 'active'
  )`,
  `create table if not exists coupon_redemptions (
    id text primary key,
    code text not null references coupons(code) on delete cascade,
    user_id text references auth_users(id) on delete set null,
    order_kind text not null,
    order_id text not null,
    list_amount_cents integer not null,
    discount_cents integer not null default 0,
    status text not null default 'reserved',
    created_at text not null,
    unique (code, order_kind, order_id)
  )`,
  `create index if not exists coupon_redemptions_code_idx on coupon_redemptions (code, status)`,
  `create table if not exists manual_orders (
    id text primary key,
    user_id text references auth_users(id) on delete set null,
    email text not null,
    full_name text,
    package_id text references packages(id) on delete set null,
    course_id text references courses(id) on delete set null,
    level_id text references levels(id) on delete set null,
    amount integer,
    list_amount integer,
    discount_cents integer not null default 0,
    coupon_code text references coupons(code) on delete set null,
    proof_url text not null,
    whatsapp text not null,
    status text not null default 'pending',
    note text,
    reviewed_by text references auth_users(id) on delete set null,
    reviewed_at text,
    created_at text not null
  )`,
  `create table if not exists payment_methods (
    id text primary key,
    key text not null unique,
    enabled integer not null default 1,
    instructions_ar text,
    instructions_en text
  )`,
  `create table if not exists testimonials (
    id text primary key,
    student_name text not null,
    avatar_url text,
    rating integer not null default 5,
    body_ar text not null,
    body_en text,
    approved integer not null default 0,
    created_at text not null
  )`,
  `create table if not exists top_students (
    id text primary key,
    student_name text not null,
    avatar_url text,
    reason_ar text,
    reason_en text,
    sort integer not null default 0
  )`,
  `create table if not exists student_works (
    id text primary key,
    student_name text not null,
    image_url text not null,
    caption_ar text,
    caption_en text,
    approved integer not null default 0,
    created_at text not null
  )`,
  `create table if not exists faqs (
    id text primary key,
    question_ar text not null,
    question_en text,
    answer_ar text not null,
    answer_en text,
    video_lesson_id text references lessons(id) on delete set null,
    sort integer not null default 0
  )`,
  `create table if not exists consult_requests (
    id text primary key,
    name text not null,
    email text not null,
    phone text,
    message text not null,
    status text not null default 'new',
    created_at text not null
  )`,
  `create table if not exists donations (
    id text primary key,
    name text,
    email text,
    amount_cents integer not null,
    source text not null default 'stripe',
    created_at text not null
  )`,
  `create table if not exists vip_config (
    id integer primary key default 1,
    enabled integer not null default 0,
    title_ar text,
    title_en text,
    starts_at text,
    join_url text,
    description_ar text,
    description_en text
  )`,
  `create table if not exists site_settings (
    key text primary key,
    value text not null
  )`,
  `create table if not exists playback_tickets (
    token text primary key,
    user_id text not null references auth_users(id) on delete cascade,
    lesson_id text not null references lessons(id) on delete cascade,
    lang text not null default 'ar',
    expires_at text not null,
    used integer not null default 0
  )`,
  `create table if not exists admin_audit_logs (
    id integer primary key autoincrement,
    actor_id text references auth_users(id) on delete set null,
    actor_email text not null,
    action text not null,
    entity_type text not null,
    entity_id text,
    before_data text,
    after_data text,
    created_at text not null
  )`,
  `create index if not exists admin_audit_logs_created_at_idx on admin_audit_logs (created_at desc)`,
  `create table if not exists consultation_types (
    id text primary key,
    title_ar text not null,
    title_en text,
    description_ar text,
    description_en text,
    duration_minutes integer not null,
    price_cents integer not null,
    is_active integer not null default 1,
    sort integer not null default 0,
    created_at text not null
  )`,
  `create table if not exists consultation_slots (
    id text primary key,
    type_id text not null references consultation_types(id) on delete cascade,
    starts_at text not null,
    status text not null default 'open',
    created_at text not null,
    unique (type_id, starts_at)
  )`,
  `create index if not exists consultation_slots_open_idx on consultation_slots (status, starts_at)`,
  `create table if not exists consultation_bookings (
    id text primary key,
    slot_id text not null references consultation_slots(id) on delete restrict,
    type_id text references consultation_types(id) on delete set null,
    user_id text not null references auth_users(id) on delete cascade,
    name text not null,
    email text not null,
    whatsapp text not null,
    note text,
    list_amount_cents integer not null,
    discount_cents integer not null default 0,
    amount_cents integer not null,
    coupon_code text references coupons(code) on delete set null,
    status text not null default 'pending',
    admin_note text,
    created_at text not null,
    updated_at text not null
  )`,
  `create index if not exists consultation_bookings_status_idx on consultation_bookings (status, created_at desc)`,
];

/** القيم الافتراضية — نفس افتراضيات supabase/schema.sql. */
export const SEED_STATEMENTS: string[] = [
  `insert into vip_config (id, enabled) values (1, 0) on conflict (id) do nothing`,
  `insert into site_settings (key, value) values
     ('payments_enabled', 'true'),
     ('whatsapp', '""'),
     ('donations_note', '"شكراً لدعمك!"')
   on conflict (key) do nothing`,
  // الدفع عبر Stripe هو الافتراضي؛ التحويل اليدوي يبقى صفاً موقوفاً يمكن للأدمن تفعيله من لوحة التحكم.
  `insert into payment_methods (id, key, enabled, instructions_ar, instructions_en) values
     ('pm-stripe', 'stripe', 1, 'الدفع الآمن بالبطاقة عبر Stripe.', 'Secure card payment via Stripe.'),
     ('pm-whatsapp', 'whatsapp_transfer', 0,
      'حوّل المبلغ ثم ارفع صورة إثبات التحويل وسنتواصل معك على واتساب لتفعيل الوصول.',
      'Transfer the amount, upload the receipt screenshot, and we will activate your access via WhatsApp.')
   on conflict (key) do nothing`,
  // ترقية لمرة واحدة للقواعد القديمة: تفعيل Stripe وإيقاف التحويل اليدوي. العلامة تُحذف فوراً
  // حتى لا تُلغى تغييرات الأدمن من لوحة التحكم عند إعادة تشغيل الـ Worker.",
  `insert into site_settings (key, value) values ('stripe_default_once', '1') on conflict (key) do nothing`,
  `update payment_methods set enabled = 1
   where key = 'stripe' and exists (select 1 from site_settings where key = 'stripe_default_once' and value = '1')`,
  `update payment_methods set enabled = 0
   where key = 'whatsapp_transfer' and exists (select 1 from site_settings where key = 'stripe_default_once' and value = '1')`,
  `delete from site_settings where key = 'stripe_default_once'`,
];
