/* ===== إعدادات الموقع (عدّلها من هنا) ===== */
window.CHARITY = {
  /* رابط الباك إند (Google Apps Script Web App). لو سيبته فاضي الموقع بيشتغل في "وضع تجريبي" على جهازك فقط (مفتاح الأدمن: demo) */
  backend: "https://script.google.com/macros/s/AKfycbzcJ-VPf_sriQoYwk1_K8DrSGXfjFIUgdJTQjf0fUUqMGdbFeqUKn6Xu1V7gPe0Uf675w/exec",

  title: "المشروع الخيري للدفعة",
  subtitle: "طب الأزهر دمياط · دفعة 28 بنين 7 بنات",
  goalLine: "لسرير عناية مركزة متكامل بمستشفى الأزهر دمياط الجديدة",

  /* الجمل العايمة حوالين المجسّم (3 أو 4 جمل منفصلة) */
  chips: [
    "الصدقة لا تُنقص المال، بل تزيده بركةً وأجرًا.",
    "قد تكون مساهمتك سببًا في إنقاذ حياة.",
    "صدقة جارية: أجرٌ مستمر وأثرٌ باقٍ.",
    "كل مساهمة، مهما كانت بسيطة، بتفرق."
  ],

  /* أرقام التبرع. brand: vf = فودافون كاش · ip = إنستا باي */
  pay: [
    { name: "Vodafone Cash", num: "01025696317", brand: "vf" },
    { name: "Vodafone Cash", num: "01019092741", brand: "vf" },
    { name: "InstaPay (1)", num: "01025696317", brand: "ip" },
    { name: "InstaPay (2)", num: "01274187463", brand: "ip" }
  ],

  pollSeconds: 20   /* كل كام ثانية الصفحة تجيب الرقم الجديد */
};
