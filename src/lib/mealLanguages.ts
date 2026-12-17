export const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "kn", label: "ಕನ್ನಡ (Kannada)" },
  { code: "te", label: "తెలుగు (Telugu)" },
  { code: "ta", label: "தமிழ் (Tamil)" },
  { code: "hi", label: "हिन्दी (Hindi)" },
] as const;
export type MealLanguage = typeof LANGUAGES[number]["code"];
export type MealPeriod = "breakfast" | "lunch" | "sunday" | "snack" | "dinner" | "general";

export function parseLanguage(value: unknown): MealLanguage | null {
  return LANGUAGES.find(({ code, label }) => value === code || value === label)?.code ?? null;
}

export function mealPeriod(date: Date): MealPeriod {
  const minutes = date.getHours() * 60 + date.getMinutes();
  if (minutes >= 450 && minutes < 660) return "breakfast";
  if (minutes >= 720 && minutes < 900) return date.getDay() === 0 ? "sunday" : "lunch";
  if (minutes >= 960 && minutes < 1110) return "snack";
  if (minutes >= 1170 && minutes < 1350) return "dinner";
  return "general";
}

const greetings: Record<Exclude<MealLanguage, "en">, Record<MealPeriod, readonly string[]>> = {
  kn: {
    breakfast: ["ಶುಭೋದಯ, {name}! ಬಿಸಿ ಬಿಸಿ ಮೃದುವಾದ ಇಡ್ಲಿಗಳು ಸಿದ್ಧ ☀️", "{name}, ಬೆಳಗಿನ ತಿಂಡಿಗೆ ತುಪ್ಪದ ಗರಿಗರಿ ದೋಸೆ ಹೇಗಿದೆ?"],
    lunch: ["{name}, ಊಟದ ಸಮಯ! ಮನೆಯ ರುಚಿಯ ತಾಳಿ ನಿಮಗಾಗಿ ಸಿದ್ಧ", "{name}, ಮನೆಯ ಊಟ ನೆನಪಾಗುತ್ತಿದೆಯಾ? ಬಿಸಿ ತಾಳಿ ತರಿಸಿಕೊಳ್ಳಿ"],
    sunday: ["{name}, ನಿಮ್ಮ ಭಾನುವಾರದ ಬಿರಿಯಾನಿ ಕಾಯುತ್ತಿದೆ!", "{name}, ಭಾನುವಾರದ ವಿಶೇಷ ಊಟ — ಬಿರಿಯಾನಿ ಮತ್ತು ರೈತಾ 🍗"],
    snack: ["{name}, ಸಂಜೆ ಹಸಿವಾಯಿತಾ? ಬರ್ಗರ್ ಮತ್ತು ಪಿಜ್ಜಾ ಪ್ರಯತ್ನಿಸಿ 🍔", "{name}, ಚಹಾ ಜೊತೆ ಏನಾದರೂ ತಿನ್ನೋಣವೇ? ಪಿಜ್ಜಾ ಅಥವಾ ಬರ್ಗರ್ ಹೇಗಿದೆ?"],
    dinner: ["{name}, ಮನೆಯ ರುಚಿಯ ರಾತ್ರಿ ಊಟ ಒಂದೇ ಟ್ಯಾಪ್ ದೂರದಲ್ಲಿದೆ 🌙", "{name}, ದಿನವಿಡೀ ಕೆಲಸ ಮಾಡಿ ದಣಿದಿರಾ? ರಾಜ್ಮಾ ಅನ್ನ ಅಥವಾ ಮೊಸರನ್ನ ತರಿಸಿಕೊಳ್ಳಿ"],
    general: ["ನಮಸ್ಕಾರ, {name}! ನಿಮ್ಮ ಹತ್ತಿರವೇ ಮನೆಯ ರುಚಿಯ ತಾಜಾ ಊಟ", "{name}, ಹಸಿವಾಯಿತಾ? ಅಡುಗೆಮನೆಗಳಲ್ಲಿ ನಿಮಗಾಗಿ ಊಟ ಸಿದ್ಧವಾಗುತ್ತಿದೆ"],
  },
  te: {
    breakfast: ["శుభోదయం, {name}! వేడి వేడి మెత్తని ఇడ్లీలు సిద్ధం ☀️", "{name}, అల్పాహారానికి కరకరలాడే నెయ్యి దోశ ఎలా ఉంటుంది?"],
    lunch: ["{name}, భోజనం వేళైంది! ఇంటి రుచి థాలీ మీ కోసం సిద్ధం", "{name}, ఇంటి భోజనం గుర్తొస్తోందా? తాజా థాలీ ఆర్డర్ చేయండి"],
    sunday: ["{name}, మీ ఆదివారం బిర్యానీ ఎదురుచూస్తోంది!", "{name}, ఆదివారం విందు — బిర్యానీ, రైతాతో ఆనందించండి 🍗"],
    snack: ["{name}, సాయంత్రం ఆకలిగా ఉందా? బర్గర్, పిజ్జా ట్రై చేయండి 🍔", "{name}, టీతో ఏదైనా తిందామా? చీజీ పిజ్జా లేదా బర్గర్ ఎలా ఉంటుంది?"],
    dinner: ["{name}, ఇంటి రుచి రాత్రి భోజనం ఒక్క ట్యాప్ దూరంలోనే 🌙", "{name}, రోజంతా అలసిపోయారా? రాజ్మా అన్నం లేదా పెరుగన్నం తెప్పించుకోండి"],
    general: ["హాయ్ {name}! మీ దగ్గరే తాజా ఇంటి రుచి భోజనం", "{name}, ఆకలిగా ఉందా? వంటింట్లో మీ కోసం భోజనం సిద్ధమవుతోంది"],
  },
  ta: {
    breakfast: ["காலை வணக்கம், {name}! சூடான மென்மையான இட்லிகள் தயார் ☀️", "{name}, காலை உணவுக்கு மொறுமொறுப்பான நெய் தோசை சாப்பிடலாமா?"],
    lunch: ["{name}, மதிய உணவு நேரம்! வீட்டு ருசியில் சாப்பாடு தயார்", "{name}, வீட்டு சாப்பாடு நினைவுக்கு வருதா? சூடான உணவை ஆர்டர் செய்யுங்கள்"],
    sunday: ["{name}, உங்கள் ஞாயிறு பிரியாணி காத்திருக்கிறது!", "{name}, ஞாயிறு விருந்து — பிரியாணியும் தயிர் பச்சடியும் 🍗"],
    snack: ["{name}, மாலைப் பசியா? பர்கர், பீட்சா சாப்பிடலாமா 🍔", "{name}, தேநீருடன் ஏதாவது சாப்பிடலாமா? சீஸ் பீட்சா அல்லது பர்கர் எப்படி?"],
    dinner: ["{name}, வீட்டு ருசியில் இரவு உணவு ஒரு தட்டலில் தயார் 🌙", "{name}, நாள் முழுக்கக் களைப்பா? ராஜ்மா சாதம் அல்லது தயிர் சாதம் வரவழையுங்கள்"],
    general: ["வணக்கம், {name}! அருகிலேயே புதிய வீட்டு ருசி உணவு", "{name}, பசிக்கிறதா? உங்களுக்காக உணவு தயாராகிறது"],
  },
  hi: {
    breakfast: ["सुप्रभात, {name}! गरमागरम मुलायम इडली तैयार हैं ☀️", "{name}, नाश्ते में कुरकुरा घी डोसा हो जाए?"],
    lunch: ["{name}, खाने का समय हो गया! घर जैसी थाली तैयार है", "{name}, घर का खाना याद आ रहा है? ताज़ी थाली मँगाइए"],
    sunday: ["{name}, आपकी रविवार वाली बिरयानी इंतज़ार कर रही है!", "{name}, रविवार की दावत — बिरयानी और रायता 🍗"],
    snack: ["{name}, शाम की भूख लगी? बर्गर और पिज़्ज़ा हो जाए 🍔", "{name}, चाय के साथ कुछ खाएँ? चीज़ी पिज़्ज़ा या बर्गर कैसा रहेगा?"],
    dinner: ["{name}, घर जैसा सुकून भरा डिनर बस एक टैप दूर है 🌙", "{name}, दिन भर थक गए? गरम राजमा चावल या दही चावल मँगाइए"],
    general: ["नमस्ते, {name}! आपके पास ही ताज़ा घर जैसा खाना", "{name}, भूख लगी है? रसोई में आपके लिए खाना बन रहा है"],
  },
};

export function translatedGreetings(date: Date, name: string, language: Exclude<MealLanguage, "en">): string[] {
  return greetings[language][mealPeriod(date)].map(line => line.replaceAll("{name}", name));
}

export const mealAlertCopy: Record<MealLanguage, { welcome: string; body: string; title: string; enabled: string; off: string; unsupported: string; failed: string }> = {
  en: { welcome: "Welcome to TiffinBlend 🍛", body: "{name}, we'll remind you at mealtimes to explore home-style meals nearby.", title: "Time for a tasty meal 🍛", enabled: "Meal alerts turned on", off: "Meal alerts are off — you can enable them in browser settings", unsupported: "Notifications aren't supported in this browser", failed: "Couldn't show the alert. Please check browser notification settings." },
  kn: { welcome: "TiffinBlend‌ಗೆ ಸ್ವಾಗತ 🍛", body: "{name}, ಊಟದ ಸಮಯದಲ್ಲಿ ಹತ್ತಿರದ ಮನೆಯ ರುಚಿಯ ಊಟವನ್ನು ನೆನಪಿಸುತ್ತೇವೆ.", title: "ರುಚಿಯಾದ ಊಟದ ಸಮಯ 🍛", enabled: "ಊಟದ ಸೂಚನೆಗಳನ್ನು ಆನ್ ಮಾಡಲಾಗಿದೆ", off: "ಊಟದ ಸೂಚನೆಗಳು ಆಫ್ ಆಗಿವೆ — ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಆನ್ ಮಾಡಬಹುದು", unsupported: "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಸೂಚನೆಗಳು ಲಭ್ಯವಿಲ್ಲ", failed: "ಸೂಚನೆ ತೋರಿಸಲು ಆಗಲಿಲ್ಲ. ಬ್ರೌಸರ್ ಸೂಚನೆಗಳ ಸೆಟ್ಟಿಂಗ್‌ಗಳನ್ನು ಪರಿಶೀಲಿಸಿ." },
  te: { welcome: "TiffinBlend‌కు స్వాగతం 🍛", body: "{name}, భోజనం వేళ మీ దగ్గరలోని ఇంటి రుచి భోజనాన్ని గుర్తు చేస్తాం.", title: "రుచికరమైన భోజనం వేళ 🍛", enabled: "భోజన సూచనలు ఆన్ అయ్యాయి", off: "భోజన సూచనలు ఆఫ్‌లో ఉన్నాయి — బ్రౌజర్ సెట్టింగ్‌లలో ఆన్ చేయవచ్చు", unsupported: "ఈ బ్రౌజర్‌లో సూచనలు అందుబాటులో లేవు", failed: "సూచన చూపించలేకపోయాం. బ్రౌజర్ సూచనల సెట్టింగ్‌లు చూడండి." },
  ta: { welcome: "TiffinBlend-க்கு வரவேற்கிறோம் 🍛", body: "{name}, உணவு நேரத்தில் அருகிலுள்ள வீட்டு ருசி உணவை நினைவூட்டுவோம்.", title: "சுவையான உணவுக்கான நேரம் 🍛", enabled: "உணவு அறிவிப்புகள் இயக்கப்பட்டன", off: "உணவு அறிவிப்புகள் அணைக்கப்பட்டுள்ளன — உலாவி அமைப்புகளில் இயக்கலாம்", unsupported: "இந்த உலாவியில் அறிவிப்புகள் கிடைக்காது", failed: "அறிவிப்பைக் காட்ட முடியவில்லை. உலாவி அறிவிப்பு அமைப்புகளைச் சரிபாருங்கள்." },
  hi: { welcome: "TiffinBlend में आपका स्वागत है 🍛", body: "{name}, खाने के समय हम आपको पास के घर जैसे खाने की याद दिलाएँगे।", title: "स्वादिष्ट खाने का समय 🍛", enabled: "खाने के अलर्ट चालू हैं", off: "खाने के अलर्ट बंद हैं — ब्राउज़र सेटिंग में चालू कर सकते हैं", unsupported: "इस ब्राउज़र में सूचनाएँ उपलब्ध नहीं हैं", failed: "अलर्ट नहीं दिखा सके। ब्राउज़र की सूचना सेटिंग जाँचें।" },
};

/** Only notify when the open app crosses into a meal window, never on reload. */
export function mealNudgeKey(previous: Date, current: Date): string | null {
  const period = mealPeriod(current);
  if (period === "general" || mealPeriod(previous) === period) return null;
  return `${current.getFullYear()}-${current.getMonth()}-${current.getDate()}-${period}`;
}