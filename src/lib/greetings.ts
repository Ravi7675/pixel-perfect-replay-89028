import { translatedGreetings, type MealLanguage } from "./mealLanguages";

export function firstName(fullName: string | null | undefined) {
  const name = fullName?.trim().split(/\s+/)[0];
  return name || "Foodie";
}

/** Rotating header greetings for the given local time. */
export function greetingsFor(date: Date, name: string, language: MealLanguage = "en"): string[] {
  if (language !== "en") return translatedGreetings(date, name, language);
  const minutes = date.getHours() * 60 + date.getMinutes();
  const sunday = date.getDay() === 0;
  const between = (start: number, end: number) => minutes >= start && minutes < end;
  if (between(7 * 60 + 30, 11 * 60))
    return [
      `Good morning, ${name}! Soft idlis are steaming hot ☀️`,
      `Crispy ghee dosa for breakfast, ${name}?`,
      `Start your day right, ${name} — idli, vada & chutney await!`,
    ];
  if (between(12 * 60, 15 * 60))
    return sunday
      ? [`Hey ${name}, your Sunday Biryani is waiting!`, `Sunday feast mode, ${name} — biryani & raita time 🍗`]
      : [
          `Lunch time, ${name}! A homestyle thali is ready for you`,
          `Missing ghar ka khana, ${name}? Order a fresh thali`,
          `Dal, sabzi, roti & rice — your thali awaits, ${name}`,
        ];
  if (between(16 * 60, 18 * 60 + 30))
    return [
      `Evening cravings, ${name}? Burgers & pizzas are calling 🍔`,
      `Snack break, ${name}! Grab a cheesy pizza or a juicy burger`,
      `Chai-time hunger, ${name}? Try burgers, pizzas & more`,
    ];
  if (between(19 * 60 + 30, 22 * 60 + 30))
    return [
      `Hey ${name}, comfort dinner is just a tap away 🌙`,
      `Long day, ${name}? Warm rajma chawal or curd rice tonight`,
      `Dinner sorted, ${name} — fresh homestyle meals near you`,
    ];
  return [`Hi ${name}! Fresh home-style tiffins near you`, `Hungry, ${name}? Kitchens are cooking for you`];
}
