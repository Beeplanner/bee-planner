/* Content of the units gallery.
   words: [word, Arabic meaning, sentence]. from: 'unit' = the unit's real vocabulary list,
   'title' = only the words of the unit's own title (shown as such) until the card lists are added.
   photo: optional path of a real card photo (e.g. 'photos/astro.jpg'); it replaces the drawn card. */
window.UNITS = [
  { k: 'astro', lang: 'en', name: 'Astronomy', ar: 'علم الفلك', photo: '',
    about: 'الكواكب والنجوم واستكشاف الفضاء: مفردات تصف الكون وظواهره.',
    from: 'unit', words: [
      ['Gravity', 'الجاذبية', 'Gravity keeps us on Earth.'],
      ['Eclipse', 'كسوف / خسوف', 'We watched a solar eclipse.'],
      ['Universe', 'الكون', 'The universe is expanding.'],
      ['Comet', 'مذنّب', 'A comet has a bright tail.'],
      ['Observatory', 'مرصد', 'The observatory has a big telescope.']] },
  { k: 'ethics', lang: 'en', name: 'Ethics in Business', ar: 'الأخلاقيات في عالم الأعمال', photo: '',
    about: 'النزاهة والمسؤولية في العمل، وكيف نميّز بين الربح المشروع والممارسات الخاطئة.',
    from: 'title', words: [['Ethics', 'أخلاقيات'], ['Business', 'أعمال']] },
  { k: 'ads', lang: 'en', name: 'Advertising, Consumers and Safety', ar: 'الإشهار والمستهلك والسلامة', photo: '',
    about: 'لغة الإشهار وتأثيره، وحقوق المستهلك وسلامته.',
    from: 'title', words: [['Advertising', 'إشهار'], ['Consumer', 'مستهلك'], ['Safety', 'سلامة']] },
  { k: 'ancient', lang: 'en', name: 'Ancient Civilizations', ar: 'الحضارات القديمة', photo: '',
    about: 'نشأة الحضارات وازدهارها وآثارها الباقية إلى اليوم.',
    from: 'title', words: [['Ancient', 'قديم'], ['Civilization', 'حضارة']] },
  { k: 'edu', lang: 'en', name: 'Education in the World', ar: 'التعليم في العالم', photo: '',
    about: 'المدرسة والأنظمة التعليمية، والمقارنة بينها عبر البلدان.',
    from: 'title', words: [['Education', 'تعليم'], ['World', 'عالم']] },
  { k: 'feel', lang: 'en', name: 'Feelings and Emotions', ar: 'المشاعر والعواطف', photo: '',
    about: 'كلمات تعبّر بها عن نفسك، وتصف بها ما يشعر به الآخرون.',
    from: 'title', words: [['Feeling', 'شعور'], ['Emotion', 'عاطفة']] },
  { k: 'hist', lang: 'fr', name: 'Texte historique', ar: 'النص التاريخي', photo: '',
    about: 'مفردات السرد والشهادة التي تحتاجها لفهم نص يروي أحداثاً من التاريخ.',
    from: 'title', words: [['Texte', 'نص'], ['Historique', 'تاريخي']] },
  { k: 'argu', lang: 'fr', name: 'Argumentation', ar: 'النص الحجاجي', photo: '',
    about: 'الدفاع عن رأي ومناقشة رأي مخالف: لغة الحجة والإقناع.',
    from: 'title', words: [['Argumentation', 'حِجاج']] },
  { k: 'appel', lang: 'fr', name: "L'appel", ar: 'النداء', photo: '',
    about: 'خطاب يدعو إلى التحرك والتضامن: لغة الحث والتوجيه.',
    from: 'title', words: [['Appel', 'نداء']] }
];
