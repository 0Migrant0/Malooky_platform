import type { D1Like } from "./env";

/**
 * بيانات تجريبية كاملة للعرض: كورسات مجانية ومدفوعة بأسعار مختلفة (مسلسلة ومستقلة)،
 * مستويات بأسعار فردية، كورس مسودة، باقات (كل الكورسات/مختارة/موقوفة)، كوبونات بكل الحالات،
 * طلبات دفع يدوي معلقة/مقبولة/مرفوضة، تبرعات، استشارات ومواعيد وحجوزات، آراء وأعمال
 * وأسئلة شائعة وسجل تغييرات. تُضاف برقم إصدار حتى تستفيد القواعد الموجودة من الإضافات الجديدة،
 * ومع insert or ignore لا تُلمس أي بيانات موجودة.
 */

type Statement = { sql: string; params: unknown[] };
type Triple = [string, string, string];
type Pair = [string, string];

type DemoCourse = {
  id: string;
  slug: string;
  title: Triple;
  subtitle: Triple;
  cover: string;
  relation: "sequential" | "unrelated";
  price: number;
  free: boolean;
  isNew: boolean;
  published?: boolean;
};

type DemoLesson = {
  id: string;
  title: Triple;
  kind: "video" | "text";
  duration: number | null;
  preview: boolean;
  body: Triple;
};

type DemoLevel = {
  id: string;
  course: string;
  title: Triple;
  description: Triple;
  relation: "sequential" | "unrelated";
  price?: number | null;
  free?: boolean;
  lessons: DemoLesson[];
};

const DEMO_VERSION = "2";

const insert = (table: string, row: Record<string, unknown>): Statement => {
  const columns = Object.keys(row);
  return {
    sql: `insert or ignore into "${table}" (${columns.map((column) => `"${column}"`).join(", ")}) values (${columns.map(() => "?").join(", ")})`,
    params: Object.values(row).map((value) => (typeof value === "boolean" ? (value ? 1 : 0) : value)),
  };
};

const COURSES: DemoCourse[] = [
  {
    id: "demo-foundations",
    slug: "demo-foundations",
    title: ["أساسيات الحرف العربي", "Arabic Lettering Foundations", "阿拉伯字母基础"],
    subtitle: [
      "ابدأ من القلم والنسب وابنِ حرفاً متوازناً خطوة بخطوة.",
      "Start with the pen and proportions, then build a balanced letter step by step.",
      "从笔具与比例开始，逐步构建协调的字母。",
    ],
    cover: "/demo/cover-foundations.jpg",
    relation: "sequential",
    price: 0,
    free: true,
    isNew: true,
  },
  {
    id: "demo-art",
    slug: "demo-calligraffiti-art",
    title: ["فن الكاليجرافيتي الحديث", "Modern Calligraffiti Art", "现代书法涂鸦艺术"],
    subtitle: [
      "حوّل الحرف إلى تكوين جرافيكي جريء يمتزج فيه الخط بالشكل.",
      "Turn letters into bold graphic compositions where script meets form.",
      "将字母转化为大胆的平面构图，让书写与造型交融。",
    ],
    cover: "/demo/cover-art.jpg",
    relation: "sequential",
    price: 4900,
    free: false,
    isNew: true,
  },
  {
    id: "demo-pens",
    slug: "demo-pen-and-ink",
    title: ["ورشة القلم والحبر", "Pen and Ink Workshop", "笔与墨工作坊"],
    subtitle: [
      "اعرف أدواتك: القلم، الحبر، الورق، وكيف تحافظ عليها.",
      "Know your tools: pen, ink, paper, and how to care for them.",
      "了解你的工具：笔、墨、纸，以及如何保养它们。",
    ],
    cover: "/demo/cover-pens.jpg",
    relation: "unrelated",
    price: 2900,
    free: false,
    isNew: false,
  },
  {
    id: "demo-digital",
    slug: "demo-digital-lettering",
    title: ["الخط العربي الرقمي", "Digital Arabic Lettering", "数字阿拉伯书法"],
    subtitle: [
      "انقل الحرف من الورق إلى الشاشة وابنِ عملاً رقمياً متكاملاً.",
      "Move the letter from paper to screen and build a complete digital piece.",
      "把字母从纸面带到屏幕，完成一件完整的数字作品。",
    ],
    cover: "/demo/cover-digital.jpg",
    relation: "sequential",
    price: 7900,
    free: false,
    isNew: true,
  },
  {
    id: "demo-texture",
    slug: "demo-color-texture",
    title: ["الحرف واللون والملمس", "Letter, Color and Texture", "字母、色彩与质感"],
    subtitle: [
      "استكشف الخامات واللون والملمس لإضفاء حياة جديدة على الحرف.",
      "Explore materials, color, and texture to bring new life to letterforms.",
      "探索材料、色彩与肌理，为字母形态注入新的生命力。",
    ],
    cover: "/demo/cover-texture.jpg",
    relation: "sequential",
    price: 3900,
    free: false,
    isNew: false,
  },
  {
    id: "demo-individual",
    slug: "demo-individual-tracks",
    title: ["الخط الحر — مسارات فردية", "Free Script — Individual Tracks", "自由书写——单独路径"],
    subtitle: [
      "ثلاثة مسارات فردية بأسعار منفصلة: اختر المستوى الذي تحتاجه أو خذ الكورس كاملاً.",
      "Three individual tracks with separate prices: pick the level you need or take the full course.",
      "三条单独路径，分别定价：选择你需要的一阶，或一次学习完整课程。",
    ],
    cover: "/demo/cover-pens.jpg",
    relation: "sequential",
    price: 6900,
    free: false,
    isNew: true,
  },
  {
    id: "demo-draft",
    slug: "demo-gold-illumination-draft",
    title: ["تذهيب المصاحف — مسودة", "Gold Illumination Basics — Draft", "金箔装饰基础——草稿"],
    subtitle: [
      "كورس قيد الإعداد: يظهر للأدمن فقط ولا يظهر في الكتالوج حتى النشر.",
      "Work in progress: visible to admins only and hidden from the catalog until published.",
      "制作中的课程：仅管理员可见，发布前不在目录显示。",
    ],
    cover: "/demo/cover-texture.jpg",
    relation: "unrelated",
    price: 4500,
    free: false,
    isNew: false,
    published: false,
  },
];

const LEVELS: DemoLevel[] = [
  {
    id: "demo-foundations-l1",
    course: "demo-foundations",
    title: ["المستوى الأول: القلم والنسب", "Level One: Pen and Proportions", "第一阶段：笔具与比例"],
    description: [
      "القلم، زاوية مسكه، والنسب الأساسية للحرف.",
      "The pen, its angle, and the basic proportions of the letter.",
      "笔具、握笔角度，以及字母的基本比例。",
    ],
    relation: "sequential",
    lessons: [
      {
        id: "demo-foundations-v1",
        title: ["مقدمة إلى القلم والخط", "Introduction to Pen and Script", "笔具与书写入门"],
        kind: "video",
        duration: 180,
        preview: true,
        body: [
          "تعرّف على القلم وزاوية مسكه وأول حركة للحرف.",
          "Meet the pen, its angle, and the first movement of the letter.",
          "认识笔具、握笔角度，以及字母的第一个笔画动作。",
        ],
      },
      {
        id: "demo-foundations-v2",
        title: ["بناء الحرف: النسب والفراغ", "Building the Letter: Proportion and Space", "构建字母：比例与留白"],
        kind: "video",
        duration: 240,
        preview: false,
        body: [
          "اضبط النسب ووزّع الفراغ قبل إضافة أي زخرفة.",
          "Set the proportions and balance the space before adding any decoration.",
          "在添加装饰之前，先确定比例并平衡留白。",
        ],
      },
      {
        id: "demo-foundations-t1",
        title: ["تمرين: ارسم حرف الحاء", "Exercise: Draw the Letter Haa", "练习：书写字母哈"],
        kind: "text",
        duration: null,
        preview: false,
        body: [
          "ارسم الحرف خمس مرات بقلم رصاص، ثم مرة واحدة بالحبر. قارن النسب بين المحاولات.",
          "Draw the letter five times in pencil, then once in ink. Compare the proportions across attempts.",
          "用铅笔书写该字母五次，再用墨水书写一次。比较各次的比例。",
        ],
      },
    ],
  },
  {
    id: "demo-foundations-l2",
    course: "demo-foundations",
    title: ["المستوى الثاني: أول تكوين", "Level Two: First Composition", "第二阶段：第一个构图"],
    description: [
      "اجمع حرفين في تكوين متوازن واختبر الاتجاه.",
      "Put two letters into a balanced composition and test direction.",
      "将两个字母组合成平衡构图，尝试不同方向。",
    ],
    relation: "sequential",
    lessons: [
      {
        id: "demo-foundations-v3",
        title: ["تكوين من حرفين", "Composing Two Letters", "两个字母的构图"],
        kind: "video",
        duration: 210,
        preview: false,
        body: [
          "اختر حرفين وابنِ بينهما علاقة بصرية واضحة.",
          "Choose two letters and build a clear visual relationship between them.",
          "选择两个字母，在它们之间建立清晰的视觉关系。",
        ],
      },
      {
        id: "demo-foundations-t2",
        title: ["قائمة مراجعة قبل التمرين", "Checklist Before Practice", "练习前检查清单"],
        kind: "text",
        duration: null,
        preview: false,
        body: [
          "هل الحبر جاهز؟ هل الورق مناسب؟ هل حددت حجم التكوين قبل البدء؟",
          "Is the ink ready? Is the paper right? Did you set the composition size before starting?",
          "墨水准备好了吗？纸张合适吗？开始前确定构图尺寸了吗？",
        ],
      },
    ],
  },
  {
    id: "demo-art-l1",
    course: "demo-art",
    title: ["المستوى الأول: من الخط إلى الشارع", "Level One: From Script to Street", "第一阶段：从书写到街头"],
    description: [
      "تحويل الخط إلى تكوين حديث جريء.",
      "Turning script into a bold modern composition.",
      "将书写转化为大胆的现代构图。",
    ],
    relation: "sequential",
    lessons: [
      {
        id: "demo-art-v1",
        title: ["من الكلمة إلى التكوين", "From Word to Composition", "从词语到构图"],
        kind: "video",
        duration: 200,
        preview: true,
        body: [
          "ابدأ بكلمة واحدة وحوّلها إلى تكوين جرافيكي.",
          "Start with one word and turn it into a graphic composition.",
          "从一个词开始，把它转化为图形构图。",
        ],
      },
      {
        id: "demo-art-v2",
        title: ["التكوين والطبقات", "Composition and Layers", "构图与层次"],
        kind: "video",
        duration: 260,
        preview: false,
        body: [
          "ابنِ الطبقات ووزّع الكتلة داخل الإطار.",
          "Build layers and balance the visual mass inside the frame.",
          "构建层次，在画面内平衡视觉重量。",
        ],
      },
    ],
  },
  {
    id: "demo-art-l2",
    course: "demo-art",
    title: ["المستوى الثاني: الأسلوب الشخصي", "Level Two: Personal Style", "第二阶段：个人风格"],
    description: [
      "طوّر أسلوبك من خلال سلسلة أعمال قصيرة.",
      "Develop your style through a series of short pieces.",
      "通过一系列短作品发展自己的风格。",
    ],
    relation: "sequential",
    lessons: [
      {
        id: "demo-art-v3",
        title: ["بناء الأسلوب", "Building Your Style", "建立个人风格"],
        kind: "video",
        duration: 300,
        preview: false,
        body: [
          "اختر ثلاثة عناصر بصرية والتزم بها في كل أعمالك.",
          "Pick three visual elements and keep them in all your work.",
          "选择三个视觉元素，并在所有作品中坚持使用。",
        ],
      },
      {
        id: "demo-art-t1",
        title: ["أخطاء شائعة في التكوين", "Common Composition Mistakes", "构图中的常见错误"],
        kind: "text",
        duration: null,
        preview: false,
        body: [
          "تجنّب ازدحام الحروف في الزاوية، واترك الفراغ يتنفس.",
          "Avoid crowding letters in a corner; let the negative space breathe.",
          "避免字母拥挤在角落，让留白有呼吸的空间。",
        ],
      },
    ],
  },
  {
    id: "demo-pens-l1",
    course: "demo-pens",
    title: ["الأدوات والتحضير", "Tools and Setup", "工具与准备"],
    description: [
      "اختيار القلم والحبر والورق المناسب.",
      "Choose the right pen, ink, and paper.",
      "选择合适的笔、墨与纸。",
    ],
    relation: "unrelated",
    lessons: [
      {
        id: "demo-pens-v1",
        title: ["اختيار القلم والحبر", "Choosing a Pen and Ink", "选择笔与墨"],
        kind: "video",
        duration: 150,
        preview: true,
        body: [
          "قارن بين أنواع الأقلام وسماكة الحبر قبل الشراء.",
          "Compare pen types and ink thickness before you buy.",
          "购买前先比较笔的类型与墨水的浓稠度。",
        ],
      },
      {
        id: "demo-pens-t1",
        title: ["تمارين إحماء", "Warm-up Exercises", "热身练习"],
        kind: "text",
        duration: null,
        preview: false,
        body: [
          "ارسم خطوطاً مستقيمة ودوائر خفيفة لمدة خمس دقائق.",
          "Draw straight lines and light circles for five minutes.",
          "画五分钟的直线和轻圆圈。",
        ],
      },
    ],
  },
  {
    id: "demo-pens-l2",
    course: "demo-pens",
    title: ["العناية بالأدوات", "Tool Care", "工具保养"],
    description: [
      "تنظيف الأقلام وحفظها بعد كل جلسة.",
      "Clean and store your pens after every session.",
      "每次练习后清洁并存放好笔具。",
    ],
    relation: "unrelated",
    lessons: [
      {
        id: "demo-pens-v2",
        title: ["غسل الأقلام والعناية بها", "Washing and Caring for Pens", "清洗与保养笔具"],
        kind: "video",
        duration: 120,
        preview: false,
        body: [
          "اغسل ريشة القلم بماء فاتر فوراً بعد الاستخدام.",
          "Rinse the nib with warm water right after use.",
          "使用后立即用温水冲洗笔尖。",
        ],
      },
    ],
  },
  {
    id: "demo-digital-l1",
    course: "demo-digital",
    title: ["من الورق إلى الشاشة", "From Paper to Screen", "从纸面到屏幕"],
    description: [
      "رقمنة الرسمة وتجهيز الفرش والطبقات.",
      "Digitize your drawing and set up brushes and layers.",
      "数字化手稿，准备画笔与图层。",
    ],
    relation: "sequential",
    lessons: [
      {
        id: "demo-digital-v1",
        title: ["الرقمنة الأساسية", "Basic Digitizing", "基础数字化"],
        kind: "video",
        duration: 220,
        preview: true,
        body: [
          "صوّر الرسمة بإضاءة متساوية ثم ارفعها إلى البرنامج.",
          "Photograph the drawing in even light, then bring it into the app.",
          "在均匀光线下拍摄手稿，然后导入软件。",
        ],
      },
      {
        id: "demo-digital-v2",
        title: ["الطبقات والفرش", "Layers and Brushes", "图层与画笔"],
        kind: "video",
        duration: 250,
        preview: false,
        body: [
          "افصل الرسمة عن الخلفية وابنِ الفرشة الخاصة بك.",
          "Separate the drawing from the background and build your own brush.",
          "将画稿与背景分离，并创建自己的画笔。",
        ],
      },
    ],
  },
  {
    id: "demo-digital-l2",
    course: "demo-digital",
    title: ["الحركة والتصدير", "Motion and Export", "动效与导出"],
    description: [
      "أضف حركة خفيفة وصدّر الملف بأفضل جودة.",
      "Add light motion and export the file at the best quality.",
      "添加轻微动效，并以最佳质量导出文件。",
    ],
    relation: "sequential",
    lessons: [
      {
        id: "demo-digital-v3",
        title: ["تحريك الحرف", "Animating the Letter", "为字母添加动效"],
        kind: "video",
        duration: 280,
        preview: false,
        body: [
          "حرّك مسار الكتابة خطوة بخطوة مع إيقاع هادئ.",
          "Animate the writing path step by step with a calm rhythm.",
          "以平缓的节奏逐步动画化书写路径。",
        ],
      },
      {
        id: "demo-digital-t1",
        title: ["إعداد الملفات للنشر", "Preparing Files for Publishing", "准备发布的文件"],
        kind: "text",
        duration: null,
        preview: false,
        body: [
          "صدّر نسخة عالية الجودة للأرشيف ونسخة أصغر للشبكة.",
          "Export a high-quality file for archive and a smaller one for the web.",
          "导出一份高质量归档文件，以及一份较小的网络用文件。",
        ],
      },
    ],
  },
  {
    id: "demo-texture-l1",
    course: "demo-texture",
    title: ["الخامات واللون", "Materials and Color", "材料与色彩"],
    description: [
      "تجربة الخامات واللون والملمس على الحرف.",
      "Experiment with materials, color, and texture on the letter.",
      "在字母上尝试材料、色彩与肌理。",
    ],
    relation: "sequential",
    lessons: [
      {
        id: "demo-texture-v1",
        title: ["مقدمة الخامات", "Introduction to Materials", "材料入门"],
        kind: "video",
        duration: 180,
        preview: true,
        body: [
          "تعرّف على الجص والرمل والحبر على أسطح مختلفة.",
          "Meet gesso, sand, and ink on different surfaces.",
          "了解石膏、沙粒与墨水在不同表面上的效果。",
        ],
      },
      {
        id: "demo-texture-t1",
        title: ["تجربة لونية", "Color Study", "色彩实验"],
        kind: "text",
        duration: null,
        preview: false,
        body: [
          "جرّب ثلاثة ألوان فقط مع الحرف نفسه ولاحظ الفرق.",
          "Try only three colors with the same letter and notice the difference.",
          "只用三种颜色书写同一个字母，观察差异。",
        ],
      },
    ],
  },
  {
    id: "demo-individual-l1",
    course: "demo-individual",
    title: ["المستوى الأول: أساس الحركة الحرة", "Level One: Free Movement Basics", "第一阶段：自由动作基础"],
    description: [
      "ابدأ من حركة اليد الحرة وابنِ خطاً واثقاً بلا قوالب.",
      "Start from loose hand movement and build a confident line without templates.",
      "从自由手部动作开始，建立不依赖模板的自信线条。",
    ],
    relation: "sequential",
    price: null,
    lessons: [
      {
        id: "demo-individual-v1",
        title: ["الإحماء وحركة اليد", "Warm-up and Hand Movement", "热身与手部动作"],
        kind: "video",
        duration: 190,
        preview: true,
        body: [
          "تمارين إحماء قصيرة تحرّر المعصم وتجهّز الخط للتكوين.",
          "Short warm-ups free the wrist and prepare the line for composition.",
          "简短热身放松手腕，为构图做好准备。",
        ],
      },
      {
        id: "demo-individual-t1",
        title: ["تمرين: خط واحد بثلاث سرعات", "Exercise: One Line at Three Speeds", "练习：三种速度画一条线"],
        kind: "text",
        duration: null,
        preview: false,
        body: [
          "ارسم الخط نفسه ثلاث مرات: بطيء، متوسط، وسريع. لاحظ كيف يتغير الوزن.",
          "Draw the same line three times: slow, medium, and fast. Notice how the weight changes.",
          "用慢、中、快三种速度画同一条线，观察粗细变化。",
        ],
      },
    ],
  },
  {
    id: "demo-individual-l2",
    course: "demo-individual",
    title: ["المستوى الثاني: تكوين فردي", "Level Two: Individual Composition", "第二阶段：独立构图"],
    description: [
      "مستوى مستقل يُفتح مباشرة مع وصول الكورس أو عند شرائه منفرداً.",
      "An independent level that opens right away with course access or when bought alone.",
      "独立阶段：拥有课程权限或单独购买后立即开放。",
    ],
    relation: "unrelated",
    price: 2900,
    lessons: [
      {
        id: "demo-individual-v2",
        title: ["بناء تكوين من كلمة واحدة", "Building from One Word", "从一个词构建构图"],
        kind: "video",
        duration: 230,
        preview: false,
        body: [
          "اختر كلمة واحدة ووزّع كتلتها على مساحة الورق بحرية.",
          "Choose one word and balance its mass freely across the page.",
          "选择一个词，在纸面上自由安排它的体量。",
        ],
      },
    ],
  },
  {
    id: "demo-individual-l3",
    course: "demo-individual",
    title: ["المستوى الثالث: مشروع شخصي", "Level Three: Personal Project", "第三阶段：个人项目"],
    description: [
      "أنهِ مشروعاً شخصياً كاملاً بمراجعة خطوة بخطوة.",
      "Finish a full personal piece with step-by-step review.",
      "逐步点评，完成一件完整的个人作品。",
    ],
    relation: "sequential",
    price: 3900,
    lessons: [
      {
        id: "demo-individual-v3",
        title: ["من المسودة إلى العمل النهائي", "From Sketch to Final Piece", "从草稿到成品"],
        kind: "video",
        duration: 260,
        preview: false,
        body: [
          "تابع مراحل المشروع من الفكرة الأولى إلى اللمسة الأخيرة.",
          "Follow the project stages from first idea to final touch.",
          "跟随项目从初稿到最后一笔的全过程。",
        ],
      },
      {
        id: "demo-individual-t2",
        title: ["قائمة تقييم المشروع", "Project Review Checklist", "项目检查清单"],
        kind: "text",
        duration: null,
        preview: false,
        body: [
          "راجع التوازن والفراغ والوزن قبل تسليم المشروع.",
          "Review balance, negative space, and weight before delivering the project.",
          "提交前检查平衡、留白和视觉重量。",
        ],
      },
    ],
  },
  {
    id: "demo-draft-l1",
    course: "demo-draft",
    title: ["المستوى الأول: أساسيات التذهيب", "Level One: Illumination Basics", "第一阶段：金箔装饰基础"],
    description: [
      "مقدمة إلى أدوات التذهيب وورق التصميم.",
      "Introduction to illumination tools and design paper.",
      "介绍金箔装饰工具与设计纸。",
    ],
    relation: "sequential",
    lessons: [
      {
        id: "demo-draft-v1",
        title: ["الأدوات والورق", "Tools and Paper", "工具与纸张"],
        kind: "video",
        duration: 170,
        preview: true,
        body: [
          "تعرّف على الأدوات الأساسية قبل بدء أول قطعة مذهّبة.",
          "Meet the basic tools before starting your first gilded piece.",
          "开始第一件金箔作品前，先认识基础工具。",
        ],
      },
    ],
  },
];

const TESTIMONIALS = [
  {
    id: "demo-testimonial-1",
    name: "سارة ع.",
    rating: 5,
    body: [
      "أول مرة أفهم فيها لماذا يبدو الحرف الذي أرسمه غير متوازن. التمارين بسيطة ومباشرة.",
      "The first time I understood why my letters looked unbalanced. The exercises are simple and direct.",
    ],
  },
  {
    id: "demo-testimonial-2",
    name: "Omar K.",
    rating: 5,
    body: [
      "الدروس قصيرة ومركزة، والتقدم بين المستويات واضح.",
      "Lessons are short and focused, and progress between levels is clear.",
    ],
  },
  {
    id: "demo-testimonial-3",
    name: "ليلى م.",
    rating: 4,
    body: [
      "استفدت كثيراً من قسم الأخطاء الشائعة قبل أن أبدأ تكويني الأول.",
      "The common mistakes section helped me a lot before my first composition.",
    ],
  },
];

const WORKS = [
  {
    id: "demo-work-1",
    name: "سارة ع.",
    image: "/demo/work-1.jpg",
    caption: ["حرف الحاء — تجربة أولى", "Letter Haa — first study"],
  },
  {
    id: "demo-work-2",
    name: "Omar K.",
    image: "/demo/work-2.jpg",
    caption: ["تكوين حرّ بالفحم", "Loose charcoal composition"],
  },
  {
    id: "demo-work-3",
    name: "ليلى م.",
    image: "/demo/work-3.jpg",
    caption: ["حرف الراء على الجدار", "Letter Raa on the wall"],
  },
];

const TOP_STUDENTS = [
  { id: "demo-top-1", name: "سارة ع.", reason: ["أكملت مسار الأساسيات كاملاً.", "Completed the full foundations path."] },
  { id: "demo-top-2", name: "Omar K.", reason: ["أفضل تكوين في ورشة الأسلوب.", "Best composition in the style workshop."] },
  { id: "demo-top-3", name: "ليلى م.", reason: ["تقدم سريع في المستوى الثاني.", "Fast progress in level two."] },
];

const FAQS = [
  {
    id: "demo-faq-1",
    q: ["كيف أسجّل في كورس؟", "How do I enroll in a course?"],
    a: [
      "أنشئ حساباً، اختر الكورس، ثم اضغط زر التسجيل وأكمل الدفع. يظهر الكورس في «كورساتي» فوراً.",
      "Create an account, choose a course, then press enroll and finish payment. The course appears in My Courses right away.",
    ],
  },
  {
    id: "demo-faq-2",
    q: ["هل الوصول إلى الكورس دائم؟", "Is course access permanent?"],
    a: [
      "نعم، تدفع مرة واحدة وتحصل على وصول دائم إلى كل مستويات الكورس.",
      "Yes. You pay once and get permanent access to all levels of the course.",
    ],
  },
  {
    id: "demo-faq-3",
    q: ["هل توجد دروس مجانية قبل الدفع؟", "Are there free lessons before paying?"],
    a: [
      "نعم، كل كورس مدفوع يضم درساً أو أكثر مفتوحاً للمعاينة المجانية.",
      "Yes. Every paid course has one or more lessons open as a free preview.",
    ],
  },
  {
    id: "demo-faq-4",
    q: ["كيف أستخدم كوبون الخصم؟", "How do I use a coupon?"],
    a: [
      "أدخل رمز الكوبون في صفحة الكورس قبل الدفع، وسيظهر الخصم مباشرة.",
      "Enter the coupon code on the course page before payment, and the discount appears right away.",
    ],
  },
];

const CONSULT_SLOTS = ["2027-01-12T15:00:00.000Z", "2027-01-14T15:00:00.000Z", "2027-01-19T15:00:00.000Z"];

const EXTRA_TESTIMONIALS: Array<{ id: string; name: string; rating: number; body: Pair }> = [
  {
    id: "demo-testimonial-4",
    name: "أحمد ش.",
    rating: 5,
    body: [
      "باقة الكورسات وفّرت عليّ وقتاً كبيراً، والشرح في كل مستوى واضح ومباشر.",
      "The course bundle saved me a lot of time, and every level is explained clearly and directly.",
    ],
  },
  {
    id: "demo-testimonial-5",
    name: "Maya C.",
    rating: 5,
    body: [
      "جلسة مراجعة الأعمال غيرت طريقة نظري إلى التكوين قبل الطباعة.",
      "The portfolio review session changed how I look at composition before printing.",
    ],
  },
  {
    id: "demo-testimonial-6",
    name: "هدى س.",
    rating: 4,
    body: [
      "أحببت أن المستويات المستقلة تُفتح مباشرة، فبدأت من المستوى الذي أحتاجه.",
      "I liked that independent levels open right away, so I started from the level I needed.",
    ],
  },
];

const EXTRA_WORKS: Array<{ id: string; name: string; image: string; caption: Pair }> = [
  { id: "demo-work-4", name: "أحمد ش.", image: "/demo/gallery-1.jpg", caption: ["حرف الحاء — تجربة لونية", "Letter Haa — color study"] },
  { id: "demo-work-5", name: "Maya C.", image: "/demo/gallery-2.jpg", caption: ["الحروفية في الميدان", "Lettering in the field"] },
  { id: "demo-work-6", name: "هدى س.", image: "/demo/gallery-3.jpg", caption: ["لوحة «راق»", "Raq composition"] },
  { id: "demo-work-7", name: "Omar K.", image: "/demo/gallery-4.jpg", caption: ["تكوين حرّ بالرشّ", "Loose spray composition"] },
  { id: "demo-work-8", name: "ليلى م.", image: "/demo/gallery-5.jpg", caption: ["علامة ملوكي", "Malooky mark study"] },
];

const EXTRA_TOP_STUDENTS: Array<{ id: string; name: string; reason: Pair }> = [
  { id: "demo-top-4", name: "أحمد ش.", reason: ["أنجز ثلاثة مسارات فردية خلال شهر.", "Completed three individual tracks in one month."] },
  { id: "demo-top-5", name: "Maya C.", reason: ["أفضل مشروع نهائي في مسار الخط الحر.", "Best final project in the free script track."] },
];

const EXTRA_FAQS: Array<{ id: string; q: Pair; a: Pair }> = [
  {
    id: "demo-faq-5",
    q: ["هل يمكنني شراء مستوى واحد فقط؟", "Can I buy just one level?"],
    a: [
      "نعم، المستويات المستقلة لها سعر منفصل ويمكن شراؤها وحدها. المستويات المسلسلة تُفتح بعد إكمال المستوى السابق.",
      "Yes. Independent levels have their own price and can be bought alone. Sequential levels open after you complete the previous level.",
    ],
  },
  {
    id: "demo-faq-6",
    q: ["ماذا تشمل الباقات؟", "What do packages include?"],
    a: [
      "توجد باقة لكل الكورسات وباقات مختارة. عند قبول الدفع اليدوي تُفتح لك كل كورسات الباقة دفعة واحدة.",
      "There is an all-courses bundle and selected-course bundles. When a manual payment is approved, every course in the bundle opens at once.",
    ],
  },
];

const EXTRA_PACKAGES = [
  {
    id: "demo-package-modern",
    title_ar: "باقة الخط الحديث",
    title_en: "Modern Lettering Bundle",
    description_ar: "ثلاثة كورسات مدفوعة: الكاليجرافيتي الحديث، الخط الرقمي، والحرف واللون والملمس.",
    description_en: "Three paid courses: Modern Calligraffiti, Digital Lettering, and Letter, Color and Texture.",
    price_cents: 12900,
    course_ids: JSON.stringify(["demo-art", "demo-digital", "demo-texture"]),
    all_courses: false,
    is_active: true,
    sort: 2,
  },
  {
    id: "demo-package-starter",
    title_ar: "باقة البداية",
    title_en: "Starter Bundle",
    description_ar: "كورسان مختاران للأدوات والخامات بسعر مخفّض.",
    description_en: "Two selected courses for tools and materials at a lower price.",
    price_cents: 5900,
    course_ids: JSON.stringify(["demo-pens", "demo-texture"]),
    all_courses: false,
    is_active: true,
    sort: 3,
  },
  {
    id: "demo-package-legacy",
    title_ar: "باقة قديمة (موقوفة)",
    title_en: "Legacy Bundle (paused)",
    description_ar: "باقة غير مفعّلة تظهر لحالة الإيقاف في لوحة التحكم.",
    description_en: "An inactive bundle to show the paused state in the dashboard.",
    price_cents: 3900,
    course_ids: JSON.stringify(["demo-art"]),
    all_courses: false,
    is_active: false,
    sort: 4,
  },
];

type DemoCoupon = {
  code: string;
  discount_type: "percent" | "amount";
  percent_off: number | null;
  amount_off_cents: number | null;
  max_uses: number | null;
  used_count: number;
  starts_at: null;
  expires_in_days: number | null;
  starts_in_days?: number;
  status: "active" | "paused" | "stopped";
};

const EXTRA_COUPONS: DemoCoupon[] = [
  { code: "ART15", discount_type: "percent", percent_off: 15, amount_off_cents: null, max_uses: 50, used_count: 2, starts_at: null, expires_in_days: 180, status: "active" },
  { code: "RAMADAN25", discount_type: "percent", percent_off: 25, amount_off_cents: null, max_uses: 200, used_count: 12, starts_at: null, expires_in_days: null, status: "paused" },
  { code: "SPRING10", discount_type: "percent", percent_off: 10, amount_off_cents: null, max_uses: 30, used_count: 4, starts_at: null, expires_in_days: null, status: "stopped" },
  { code: "EARLYBIRD", discount_type: "percent", percent_off: 20, amount_off_cents: null, max_uses: 100, used_count: 0, starts_at: null, expires_in_days: 90, starts_in_days: 30, status: "active" },
  { code: "EXPIRED10", discount_type: "percent", percent_off: 10, amount_off_cents: null, max_uses: null, used_count: 7, starts_at: null, expires_in_days: -30, status: "active" },
  { code: "USEDUP5", discount_type: "amount", percent_off: null, amount_off_cents: 500, max_uses: 5, used_count: 5, starts_at: null, expires_in_days: null, status: "active" },
];

const EXTRA_CONSULT_TYPES = [
  {
    id: "demo-consult-type-2",
    title_ar: "جلسة فردية: مراجعة حرف",
    title_en: "1:1 Letter Clinic",
    description_ar: "جلسة قصيرة لمراجعة حرف واحد وتحسين بنيته.",
    description_en: "A short session to review one letter and improve its structure.",
    duration_minutes: 30,
    price_cents: 2500,
    is_active: true,
    sort: 2,
  },
  {
    id: "demo-consult-type-3",
    title_ar: "استشارة مسار تعليمي",
    title_en: "Learning Path Advisory",
    description_ar: "جلسة مجانية موقوفة لاختيار المسار المناسب.",
    description_en: "A paused free session for choosing the right learning path.",
    duration_minutes: 20,
    price_cents: 0,
    is_active: false,
    sort: 3,
  },
];

type DemoConsultRequest = {
  id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  status: "new" | "contacted" | "closed";
  hours_ago?: number;
  days_ago?: number;
};

const CONSULT_REQUESTS: DemoConsultRequest[] = [
  { id: "demo-consult-request-1", name: "Reem A.", email: "reem@example.test", phone: "+966500000201", message: "أريد معرفة المستوى المناسب للبدء.", status: "new", hours_ago: 3 },
  { id: "demo-consult-request-2", name: "Yousef M.", email: "yousef@example.test", phone: "+971500000202", message: "هل توجد جلسات مسائية؟", status: "contacted", days_ago: 4 },
  { id: "demo-consult-request-3", name: "Dana S.", email: "dana@example.test", phone: "+201000000203", message: "شكراً، تمت الإجابة على سؤالي.", status: "closed", days_ago: 12 },
];

function buildStatements(firstUserId: string | null = null): Statement[] {
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const isoOffset = (days = 0, hours = 0) => new Date(nowMs - days * 86_400_000 - hours * 3_600_000).toISOString();
  const isoFuture = (days: number) => new Date(nowMs + days * 86_400_000).toISOString();
  const statements: Statement[] = [];

  COURSES.forEach((course, index) => {
    statements.push(
      insert("courses", {
        id: course.id,
        slug: course.slug,
        title_ar: course.title[0],
        title_en: course.title[1],
        title_zh: course.title[2],
        subtitle_ar: course.subtitle[0],
        subtitle_en: course.subtitle[1],
        subtitle_zh: course.subtitle[2],
        kind: "main",
        sort: index + 1,
        cover_url: course.cover,
        is_new: course.isNew,
        is_published: course.published !== false,
        relation: course.relation,
        price_cents: course.price,
        stripe_price_id: null,
        is_free: course.free,
        is_free_preview: false,
        created_at: now,
      }),
    );
  });

  const levelCounts: Record<string, number> = {};
  LEVELS.forEach((level) => {
    const sort = (levelCounts[level.course] = (levelCounts[level.course] ?? 0) + 1);
    statements.push(
      insert("levels", {
        id: level.id,
        course_id: level.course,
        title_ar: level.title[0],
        title_en: level.title[1],
        title_zh: level.title[2],
        description_ar: level.description[0],
        description_en: level.description[1],
        description_zh: level.description[2],
        sort,
        relation: level.relation,
        price_cents: level.price ?? null,
        is_free: level.free ?? false,
      }),
    );
    level.lessons.forEach((lesson, lessonIndex) => {
      statements.push(
        insert("lessons", {
          id: lesson.id,
          level_id: level.id,
          subsection: lessonIndex === 0 ? "exercises" : "writing",
          title_ar: lesson.title[0],
          title_en: lesson.title[1],
          title_zh: lesson.title[2],
          kind: lesson.kind,
          sort: lessonIndex + 1,
          duration_seconds: lesson.duration,
          bunny_video_id: null,
          drive_url: null,
          body_ar: lesson.body[0],
          body_en: lesson.body[1],
          body_zh: lesson.body[2],
          is_free_preview: lesson.preview,
          langs: null,
        }),
      );
    });
  });

  TESTIMONIALS.forEach((review) => {
    statements.push(
      insert("testimonials", {
        id: review.id,
        student_name: review.name,
        avatar_url: null,
        rating: review.rating,
        body_ar: review.body[0],
        body_en: review.body[1],
        approved: true,
        created_at: now,
      }),
    );
  });

  WORKS.forEach((work) => {
    statements.push(
      insert("student_works", {
        id: work.id,
        student_name: work.name,
        image_url: work.image,
        caption_ar: work.caption[0],
        caption_en: work.caption[1],
        approved: true,
        created_at: now,
      }),
    );
  });

  TOP_STUDENTS.forEach((student, index) => {
    statements.push(
      insert("top_students", {
        id: student.id,
        student_name: student.name,
        avatar_url: null,
        reason_ar: student.reason[0],
        reason_en: student.reason[1],
        sort: index + 1,
      }),
    );
  });

  FAQS.forEach((faq, index) => {
    statements.push(
      insert("faqs", {
        id: faq.id,
        question_ar: faq.q[0],
        question_en: faq.q[1],
        answer_ar: faq.a[0],
        answer_en: faq.a[1],
        video_lesson_id: null,
        sort: index + 1,
      }),
    );
  });

  EXTRA_TESTIMONIALS.forEach((review, index) => {
    statements.push(
      insert("testimonials", {
        id: review.id,
        student_name: review.name,
        avatar_url: null,
        rating: review.rating,
        body_ar: review.body[0],
        body_en: review.body[1],
        approved: true,
        created_at: isoOffset(index + 2),
      }),
    );
  });

  EXTRA_WORKS.forEach((work, index) => {
    statements.push(
      insert("student_works", {
        id: work.id,
        student_name: work.name,
        image_url: work.image,
        caption_ar: work.caption[0],
        caption_en: work.caption[1],
        approved: true,
        created_at: isoOffset(index + 1),
      }),
    );
  });

  EXTRA_TOP_STUDENTS.forEach((student, index) => {
    statements.push(
      insert("top_students", {
        id: student.id,
        student_name: student.name,
        avatar_url: null,
        reason_ar: student.reason[0],
        reason_en: student.reason[1],
        sort: TOP_STUDENTS.length + index + 1,
      }),
    );
  });

  EXTRA_FAQS.forEach((faq, index) => {
    statements.push(
      insert("faqs", {
        id: faq.id,
        question_ar: faq.q[0],
        question_en: faq.q[1],
        answer_ar: faq.a[0],
        answer_en: faq.a[1],
        video_lesson_id: null,
        sort: FAQS.length + index + 1,
      }),
    );
  });

  statements.push(
    insert("packages", {
      id: "demo-package-all",
      title_ar: "الباقة الشاملة — جميع الكورسات",
      title_en: "All-Access Bundle — Every Course",
      description_ar: "افتح كل الكورسات الحالية والمستقبلية بسعر واحد.",
      description_en: "Unlock every current and future course for one price.",
      price_cents: 14900,
      course_ids: null,
      all_courses: true,
      stripe_price_id: null,
      is_active: true,
      sort: 1,
    }),
  );

  EXTRA_PACKAGES.forEach((pack) => {
    statements.push(
      insert("packages", {
        ...pack,
        stripe_price_id: null,
      }),
    );
  });

  statements.push(
    insert("coupons", {
      code: "WELCOME10",
      discount_type: "percent",
      percent_off: 10,
      amount_off_cents: null,
      max_uses: 100,
      used_count: 0,
      starts_at: null,
      expires_at: null,
      status: "active",
    }),
  );
  statements.push(
    insert("coupons", {
      code: "SAVE20",
      discount_type: "amount",
      percent_off: null,
      amount_off_cents: 2000,
      max_uses: 50,
      used_count: 0,
      starts_at: null,
      expires_at: null,
      status: "active",
    }),
  );

  EXTRA_COUPONS.forEach((coupon) => {
    statements.push(
      insert("coupons", {
        code: coupon.code,
        discount_type: coupon.discount_type,
        percent_off: coupon.percent_off,
        amount_off_cents: coupon.amount_off_cents,
        max_uses: coupon.max_uses,
        used_count: coupon.used_count,
        starts_at: coupon.starts_in_days != null ? isoFuture(coupon.starts_in_days) : null,
        expires_at: coupon.expires_in_days != null ? new Date(nowMs + coupon.expires_in_days * 86_400_000).toISOString() : null,
        status: coupon.status,
      }),
    );
  });

  statements.push(
    insert("consultation_types", {
      id: "demo-consult-type",
      title_ar: "جلسة نقد أعمال",
      title_en: "Portfolio Review Session",
      description_ar: "مراجعة فردية لأعمالك مع ملاحظات مباشرة من الأستاذ.",
      description_en: "One-to-one review of your work with direct feedback from the instructor.",
      duration_minutes: 45,
      price_cents: 3500,
      is_active: true,
      sort: 1,
      created_at: now,
    }),
  );
  EXTRA_CONSULT_TYPES.forEach((type) => {
    statements.push(
      insert("consultation_types", {
        ...type,
        created_at: now,
      }),
    );
  });
  CONSULT_SLOTS.forEach((startsAt, index) => {
    statements.push(
      insert("consultation_slots", {
        id: `demo-consult-slot-${index + 1}`,
        type_id: "demo-consult-type",
        starts_at: startsAt,
        status: "open",
        created_at: now,
      }),
    );
  });

  const extraSlots = [
    { id: "demo-consult-slot-4", type_id: "demo-consult-type-2", starts_at: "2027-01-20T15:00:00.000Z", status: firstUserId ? "booked" : "open" },
    { id: "demo-consult-slot-5", type_id: "demo-consult-type-2", starts_at: "2027-01-26T15:00:00.000Z", status: "open" },
    { id: "demo-consult-slot-6", type_id: "demo-consult-type-2", starts_at: "2027-01-27T15:00:00.000Z", status: "closed" },
    { id: "demo-consult-slot-7", type_id: "demo-consult-type", starts_at: "2026-12-10T15:00:00.000Z", status: "booked" },
    { id: "demo-consult-slot-8", type_id: "demo-consult-type", starts_at: "2027-01-15T15:00:00.000Z", status: "open" },
  ];
  extraSlots.forEach((slot) => {
    statements.push(
      insert("consultation_slots", {
        ...slot,
        created_at: now,
      }),
    );
  });

  if (firstUserId) {
    statements.push(
      insert("consultation_bookings", {
        id: "demo-booking-pending",
        slot_id: "demo-consult-slot-4",
        type_id: "demo-consult-type-2",
        user_id: firstUserId,
        name: "نور الحربي",
        email: "noor@example.test",
        whatsapp: "+966500000101",
        note: "أريد مراجعة حرف الباء قبل تسليم المشروع.",
        list_amount_cents: 2500,
        discount_cents: 250,
        amount_cents: 2250,
        coupon_code: "WELCOME10",
        status: "pending",
        admin_note: null,
        created_at: isoOffset(0, 0.5),
        updated_at: isoOffset(0, 0.5),
      }),
    );
    statements.push(
      insert("consultation_bookings", {
        id: "demo-booking-completed",
        slot_id: "demo-consult-slot-7",
        type_id: "demo-consult-type",
        user_id: firstUserId,
        name: "Omar Khalid",
        email: "omar@example.test",
        whatsapp: "+201000000103",
        note: null,
        list_amount_cents: 3500,
        discount_cents: 0,
        amount_cents: 3500,
        coupon_code: null,
        status: "completed",
        admin_note: "تمت الجلسة.",
        created_at: isoOffset(12),
        updated_at: isoOffset(10),
      }),
    );
    statements.push(
      insert("consultation_bookings", {
        id: "demo-booking-cancelled",
        slot_id: "demo-consult-slot-8",
        type_id: "demo-consult-type",
        user_id: firstUserId,
        name: "ليلى منصور",
        email: "layla@example.test",
        whatsapp: "+971500000102",
        note: "أفضل موعداً لاحقاً.",
        list_amount_cents: 3500,
        discount_cents: 0,
        amount_cents: 3500,
        coupon_code: null,
        status: "cancelled",
        admin_note: "طلب الطالب التأجيل.",
        created_at: isoOffset(3),
        updated_at: isoOffset(2),
      }),
    );
  }

  CONSULT_REQUESTS.forEach((request) => {
    statements.push(
      insert("consult_requests", {
        id: request.id,
        name: request.name,
        email: request.email,
        phone: request.phone,
        message: request.message,
        status: request.status,
        created_at: isoOffset(request.days_ago ?? 0, request.hours_ago ?? 0),
      }),
    );
  });

  const demoOrders = [
    {
      id: "demo-order-pending-course",
      user_id: null,
      email: "noor@example.test",
      full_name: "نور الحربي",
      package_id: null,
      course_id: "demo-art",
      level_id: null,
      amount: 4410,
      list_amount: 4900,
      discount_cents: 490,
      coupon_code: "WELCOME10",
      proof_url: "demo-proof-1.svg",
      whatsapp: "+966500000101",
      status: "pending",
      note: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: isoOffset(0, 2),
    },
    {
      id: "demo-order-pending-package",
      user_id: null,
      email: "layla@example.test",
      full_name: "ليلى منصور",
      package_id: "demo-package-all",
      course_id: null,
      level_id: null,
      amount: 12900,
      list_amount: 14900,
      discount_cents: 2000,
      coupon_code: "SAVE20",
      proof_url: "demo-proof-2.svg",
      whatsapp: "+971500000102",
      status: "pending",
      note: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: isoOffset(0, 5),
    },
    {
      id: "demo-order-pending-level",
      user_id: null,
      email: "omar@example.test",
      full_name: "Omar Khalid",
      package_id: null,
      course_id: null,
      level_id: "demo-individual-l2",
      amount: 2900,
      list_amount: 2900,
      discount_cents: 0,
      coupon_code: null,
      proof_url: "demo-proof-3.svg",
      whatsapp: "+201000000103",
      status: "pending",
      note: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: isoOffset(1),
    },
    {
      id: "demo-order-approved",
      user_id: null,
      email: "sara@example.test",
      full_name: "سارة عبدالله",
      package_id: null,
      course_id: "demo-pens",
      level_id: null,
      amount: 2610,
      list_amount: 2900,
      discount_cents: 290,
      coupon_code: "WELCOME10",
      proof_url: "demo-proof-4.svg",
      whatsapp: "+966500000104",
      status: "approved",
      note: "تم التحقق من الإيصال وتفعيل الكورس.",
      reviewed_by: null,
      reviewed_at: isoOffset(2),
      created_at: isoOffset(3),
    },
    {
      id: "demo-order-rejected",
      user_id: null,
      email: "huda@example.test",
      full_name: "هدى سالم",
      package_id: null,
      course_id: "demo-texture",
      level_id: null,
      amount: 3900,
      list_amount: 3900,
      discount_cents: 0,
      coupon_code: null,
      proof_url: "demo-proof-5.svg",
      whatsapp: "+966500000105",
      status: "rejected",
      note: "الإيصال غير واضح — أعد رفع صورة أوضح.",
      reviewed_by: null,
      reviewed_at: isoOffset(4),
      created_at: isoOffset(5),
    },
  ];
  demoOrders.forEach((order) => statements.push(insert("manual_orders", order)));

  const demoRedemptions = [
    { id: "demo-redemption-1", code: "WELCOME10", order_kind: "course", order_id: "demo-order-pending-course", list_amount_cents: 4900, discount_cents: 490, status: "reserved", created_at: isoOffset(0, 2) },
    { id: "demo-redemption-2", code: "SAVE20", order_kind: "package", order_id: "demo-order-pending-package", list_amount_cents: 14900, discount_cents: 2000, status: "reserved", created_at: isoOffset(0, 5) },
    { id: "demo-redemption-3", code: "WELCOME10", order_kind: "course", order_id: "demo-order-approved", list_amount_cents: 2900, discount_cents: 290, status: "applied", created_at: isoOffset(3) },
  ];
  if (firstUserId) {
    demoRedemptions.push({
      id: "demo-redemption-4",
      code: "WELCOME10",
      order_kind: "consultation",
      order_id: "demo-booking-pending",
      list_amount_cents: 2500,
      discount_cents: 250,
      status: "reserved",
      created_at: isoOffset(0, 0.5),
    });
  }
  demoRedemptions.forEach((redemption) => {
    statements.push(
      insert("coupon_redemptions", {
        ...redemption,
        user_id: null,
      }),
    );
  });
  statements.push({
    sql: `update "coupons" set "used_count" = max("used_count", (select count(*) from "coupon_redemptions" where "coupon_redemptions"."code" = "coupons"."code" and "coupon_redemptions"."status" in ('reserved', 'applied'))) where "code" in ('WELCOME10', 'SAVE20')`,
    params: [],
  });

  [
    { id: "demo-donation-1", name: "أحمد الشمري", email: "ahmad@example.test", amount_cents: 2500, source: "stripe", days_ago: 1 },
    { id: "demo-donation-2", name: "Maya Chen", email: "maya@example.test", amount_cents: 1000, source: "manual", days_ago: 4 },
    { id: "demo-donation-3", name: "فاطمة الزهراء", email: "fatima@example.test", amount_cents: 5000, source: "stripe", days_ago: 10 },
  ].forEach((donation) => {
    statements.push(
      insert("donations", {
        id: donation.id,
        name: donation.name,
        email: donation.email,
        amount_cents: donation.amount_cents,
        source: donation.source,
        created_at: isoOffset(donation.days_ago),
      }),
    );
  });

  [
    { id: -1, action: "upsertCoupon", entity_type: "coupon", entity_id: "ART15", after_data: { code: "ART15", discount_type: "percent", percent_off: 15, status: "active" }, days_ago: 2 },
    { id: -2, action: "upsertPackage", entity_type: "package", entity_id: "demo-package-modern", after_data: { id: "demo-package-modern", price_cents: 12900, is_active: true }, days_ago: 3 },
    { id: -3, action: "approveOrder", entity_type: "manual_order", entity_id: "demo-order-approved", after_data: { id: "demo-order-approved", status: "approved", amount: 2610 }, days_ago: 2 },
    { id: -4, action: "setCoursePublished", entity_type: "course", entity_id: "demo-individual", after_data: { id: "demo-individual", slug: "demo-individual-tracks", is_published: true, price_cents: 6900 }, days_ago: 1 },
  ].forEach((log) => {
    statements.push(
      insert("admin_audit_logs", {
        id: log.id,
        actor_id: null,
        actor_email: "admin@malooky.test",
        action: log.action,
        entity_type: log.entity_type,
        entity_id: log.entity_id,
        before_data: null,
        after_data: JSON.stringify(log.after_data),
        created_at: isoOffset(log.days_ago),
      }),
    );
  });

  return statements;
}

/** يضيف بيانات العرض الخاصة بالإصدار الحالي؛ لا يلمس الصفوف الموجودة. */
export async function ensureDemoData(db: D1Like): Promise<void> {
  const marker = await db.prepare(`select "value" from "site_settings" where "key" = 'demo_data_version'`).first<{ value: string }>();
  if (marker && Number(marker.value) >= Number(DEMO_VERSION)) return;
  const firstUser = await db.prepare(`select "id" from "auth_users" order by "created_at" limit 1`).first<{ id: string }>();
  const statements = buildStatements(firstUser?.id ?? null);
  await db.batch(statements.map((statement) => db.prepare(statement.sql).bind(...statement.params)));
  await db
    .prepare(`insert into "site_settings" ("key", "value") values ('demo_data_version', ?) on conflict("key") do update set "value" = excluded."value"`)
    .bind(DEMO_VERSION)
    .run();
}
