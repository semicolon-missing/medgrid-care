/**
 * Free quote letter in the patient's language (report §2.8.1, test T7).
 *
 * Fixed, reviewed templates — no machine translation and no AI. Treatment,
 * hospital and record names stay in English, because the prototype does not
 * translate provider content (report §2.4, Language constraint).
 */

interface Template {
  dir: "ltr" | "rtl";
  title: string;
  greeting: (name: string) => string;
  intro: (treatment: string) => string;
  hospital: (h: string) => string;
  estimate: (amount: string, low: string, high: string) => string;
  stay: (days: number) => string;
  validity: (days: number) => string;
  next: string;
  note: string;
  missing: string;
}

const T: Record<string, Template> = {
  English: {
    dir: "ltr",
    title: "Your free quote",
    greeting: (n) => `Dear ${n},`,
    intro: (t) => `Thank you for your enquiry about ${t}.`,
    hospital: (h) => `Hospital: ${h}.`,
    estimate: (a, l, h) => `Estimated cost: ${a}. Agreed cost band: ${l} to ${h}.`,
    stay: (d) => `Expected stay in India: about ${d} days.`,
    validity: (d) => `This quote is valid for ${d} days.`,
    next: "Next step: a teleconsultation with the treating doctor, who will confirm whether the treatment is suitable for you.",
    note: "This is an estimate, not a final bill. It is free and carries no obligation.",
    missing: "Before we can issue your free quote, please send these records:",
  },
  Hindi: {
    dir: "ltr",
    title: "आपका निःशुल्क कोटेशन",
    greeting: (n) => `प्रिय ${n},`,
    intro: (t) => `${t} के बारे में आपकी पूछताछ के लिए धन्यवाद।`,
    hospital: (h) => `अस्पताल: ${h}।`,
    estimate: (a, l, h) => `अनुमानित लागत: ${a}। तय लागत सीमा: ${l} से ${h}।`,
    stay: (d) => `भारत में अनुमानित ठहराव: लगभग ${d} दिन।`,
    validity: (d) => `यह कोटेशन ${d} दिनों के लिए मान्य है।`,
    next: "अगला कदम: इलाज करने वाले डॉक्टर के साथ टेली-परामर्श, जो पुष्टि करेंगे कि यह इलाज आपके लिए उपयुक्त है या नहीं।",
    note: "यह एक अनुमान है, अंतिम बिल नहीं। यह निःशुल्क है और इसमें कोई बाध्यता नहीं है।",
    missing: "आपका निःशुल्क कोटेशन जारी करने से पहले, कृपया ये रिकॉर्ड भेजें:",
  },
  French: {
    dir: "ltr",
    title: "Votre devis gratuit",
    greeting: (n) => `Bonjour ${n},`,
    intro: (t) => `Merci pour votre demande concernant : ${t}.`,
    hospital: (h) => `Hôpital : ${h}.`,
    estimate: (a, l, h) => `Coût estimé : ${a}. Fourchette de coût convenue : de ${l} à ${h}.`,
    stay: (d) => `Séjour prévu en Inde : environ ${d} jours.`,
    validity: (d) => `Ce devis est valable ${d} jours.`,
    next: "Prochaine étape : une téléconsultation avec le médecin traitant, qui confirmera si le traitement vous convient.",
    note: "Il s'agit d'une estimation et non d'une facture définitive. Ce devis est gratuit et sans engagement.",
    missing: "Avant de pouvoir émettre votre devis gratuit, merci de nous envoyer ces documents :",
  },
  Arabic: {
    dir: "rtl",
    title: "عرض السعر المجاني الخاص بك",
    greeting: (n) => `عزيزي/عزيزتي ${n}،`,
    intro: (t) => `شكرًا لاستفسارك عن ${t}.`,
    hospital: (h) => `المستشفى: ${h}.`,
    estimate: (a, l, h) => `التكلفة التقديرية: ${a}. نطاق التكلفة المتفق عليه: من ${l} إلى ${h}.`,
    stay: (d) => `مدة الإقامة المتوقعة في الهند: حوالي ${d} يومًا.`,
    validity: (d) => `هذا العرض صالح لمدة ${d} يومًا.`,
    next: "الخطوة التالية: استشارة عن بُعد مع الطبيب المعالج، الذي سيؤكد ما إذا كان العلاج مناسبًا لك.",
    note: "هذا تقدير وليس فاتورة نهائية. العرض مجاني ولا يترتب عليه أي التزام.",
    missing: "قبل أن نتمكن من إصدار عرض السعر المجاني، يرجى إرسال هذه السجلات:",
  },
  Russian: {
    dir: "ltr",
    title: "Ваше бесплатное предложение",
    greeting: (n) => `Уважаемый(ая) ${n},`,
    intro: (t) => `Благодарим вас за запрос о процедуре: ${t}.`,
    hospital: (h) => `Больница: ${h}.`,
    estimate: (a, l, h) =>
      `Ориентировочная стоимость: ${a}. Согласованный диапазон стоимости: от ${l} до ${h}.`,
    stay: (d) => `Ожидаемое пребывание в Индии: около ${d} дн.`,
    validity: (d) => `Предложение действительно в течение ${d} дн.`,
    next: "Следующий шаг: телеконсультация с лечащим врачом, который подтвердит, подходит ли вам это лечение.",
    note: "Это предварительная оценка, а не окончательный счёт. Предложение бесплатное и ни к чему не обязывает.",
    missing:
      "Чтобы мы могли подготовить бесплатное предложение, пришлите, пожалуйста, следующие документы:",
  },
  Swahili: {
    dir: "ltr",
    title: "Nukuu yako ya bure",
    greeting: (n) => `Mpendwa ${n},`,
    intro: (t) => `Asante kwa ombi lako kuhusu ${t}.`,
    hospital: (h) => `Hospitali: ${h}.`,
    estimate: (a, l, h) =>
      `Gharama inayokadiriwa: ${a}. Kiwango cha gharama kilichokubaliwa: ${l} hadi ${h}.`,
    stay: (d) => `Muda wa kukaa India unaotarajiwa: takriban siku ${d}.`,
    validity: (d) => `Nukuu hii ni halali kwa siku ${d}.`,
    next: "Hatua inayofuata: mashauriano ya mtandaoni na daktari atakayekutibu, ambaye atathibitisha kama matibabu haya yanakufaa.",
    note: "Haya ni makadirio, si bili ya mwisho. Ni bure na haikulazimishi chochote.",
    missing: "Kabla hatujatoa nukuu yako ya bure, tafadhali tuma rekodi hizi:",
  },
  Bengali: {
    dir: "ltr",
    title: "আপনার বিনামূল্যে কোটেশন",
    greeting: (n) => `প্রিয় ${n},`,
    intro: (t) => `${t} সম্পর্কে আপনার জিজ্ঞাসার জন্য ধন্যবাদ।`,
    hospital: (h) => `হাসপাতাল: ${h}।`,
    estimate: (a, l, h) => `আনুমানিক খরচ: ${a}। সম্মত খরচের সীমা: ${l} থেকে ${h}।`,
    stay: (d) => `ভারতে আনুমানিক থাকার সময়: প্রায় ${d} দিন।`,
    validity: (d) => `এই কোটেশনটি ${d} দিনের জন্য বৈধ।`,
    next: "পরবর্তী ধাপ: চিকিৎসকের সঙ্গে টেলি-পরামর্শ, যিনি নিশ্চিত করবেন এই চিকিৎসা আপনার জন্য উপযুক্ত কি না।",
    note: "এটি একটি আনুমানিক হিসাব, চূড়ান্ত বিল নয়। এটি বিনামূল্যে এবং কোনো বাধ্যবাধকতা নেই।",
    missing: "আপনার বিনামূল্যে কোটেশন দেওয়ার আগে, অনুগ্রহ করে এই রেকর্ডগুলি পাঠান:",
  },
};

export const QUOTE_LANGUAGES = Object.keys(T);

function template(language: string): Template {
  return T[language] ?? T["English"]!;
}

const usd = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);

export function quoteLetter(args: {
  language: string;
  name: string;
  treatmentName: string;
  hospitalName: string;
  amountUSD: number;
  bandLowUSD: number;
  bandHighUSD: number;
  stayDays: number;
  validDays: number;
}): { title: string; dir: "ltr" | "rtl"; lines: string[] } {
  const t = template(args.language);
  return {
    title: t.title,
    dir: t.dir,
    lines: [
      t.greeting(args.name),
      t.intro(args.treatmentName),
      t.hospital(args.hospitalName),
      t.estimate(usd(args.amountUSD), usd(args.bandLowUSD), usd(args.bandHighUSD)),
      t.stay(args.stayDays),
      t.validity(args.validDays),
      t.next,
      t.note,
    ],
  };
}

export function missingFilesMessage(language: string): { text: string; dir: "ltr" | "rtl" } {
  const t = template(language);
  return { text: t.missing, dir: t.dir };
}
