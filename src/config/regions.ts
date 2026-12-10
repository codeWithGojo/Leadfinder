/**
 * Supported regions. Africa is first-class: these countries and cities drive the
 * research location suggestions and the sample data. Add a city here and it shows
 * up in suggestions everywhere.
 */
export interface Region {
  country: string;
  code: string;
  flag: string;
  dial: string;
  cities: string[];
  /** Preferred first-contact channel in this market. */
  channel: "whatsapp" | "email";
}

export const AFRICA: Region[] = [
  { country: "Nigeria", code: "NG", flag: "🇳🇬", dial: "+234", cities: ["Lagos", "Abuja", "Port Harcourt", "Ibadan", "Kano"], channel: "whatsapp" },
  { country: "Ghana", code: "GH", flag: "🇬🇭", dial: "+233", cities: ["Accra", "Kumasi", "Takoradi", "Tamale"], channel: "whatsapp" },
  { country: "Kenya", code: "KE", flag: "🇰🇪", dial: "+254", cities: ["Nairobi", "Mombasa", "Kisumu", "Nakuru"], channel: "whatsapp" },
  { country: "South Africa", code: "ZA", flag: "🇿🇦", dial: "+27", cities: ["Johannesburg", "Cape Town", "Durban", "Pretoria"], channel: "whatsapp" },
  { country: "Egypt", code: "EG", flag: "🇪🇬", dial: "+20", cities: ["Cairo", "Alexandria", "Giza"], channel: "whatsapp" },
];

export const OTHER_REGIONS: Region[] = [
  { country: "United Kingdom", code: "GB", flag: "🇬🇧", dial: "+44", cities: ["London", "Manchester"], channel: "email" },
  { country: "United Arab Emirates", code: "AE", flag: "🇦🇪", dial: "+971", cities: ["Dubai", "Abu Dhabi"], channel: "whatsapp" },
  { country: "United States", code: "US", flag: "🇺🇸", dial: "+1", cities: ["New York", "Houston"], channel: "email" },
];

export const REGIONS = [...AFRICA, ...OTHER_REGIONS];

/** "City, Country" strings for location autocomplete, Africa first. */
export const LOCATION_SUGGESTIONS: string[] = REGIONS.flatMap((r) => r.cities.map((c) => `${c}, ${r.country}`));

export const POPULAR_AFRICA = ["Lagos, Nigeria", "Accra, Ghana", "Nairobi, Kenya", "Johannesburg, South Africa", "Cairo, Egypt"];
