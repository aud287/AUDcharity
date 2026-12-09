حط ملفات خط Montserrat Arabic هنا بالأسماء دي بالظبط (الأفضل woff2 لأنه أخف وأسرع. لو معاك otf/ttf حوّله لـ woff2 الأول):

  MontserratArabic-Regular    MontserratArabic-Medium    MontserratArabic-SemiBold    MontserratArabic-Bold

مثال: fonts/MontserratArabic-Bold.woff2
مهم: الموقع بيدوّر على woff2 بس (عشان ما يعملش طلبات فاشلة بتبطّأ التحميل)؛ لو الامتداد مختلف غيّره في أول سطور css/style.css.
لو أسماء الملفات اللي نزلتها مختلفة، غيّر الأسماء أو عدّل أول سطور css/style.css (@font-face).
لحد ما تحطهم، الموقع بيشتغل بـ Montserrat (للأرقام والحروف اللاتينية) + Tajawal للعربي، والاتنين بيتحملوا من Google Fonts (شوف index.html).
