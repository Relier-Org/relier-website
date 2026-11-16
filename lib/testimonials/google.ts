import {
  TESTIMONIALS,
  GOOGLE_RATING,
  GOOGLE_REVIEW_COUNT,
  type Testimonial,
} from "./data";

// Reviews en vivo de Google (Places API New). La API devuelve como máximo 5
// reviews por consulta, elegidas por Google ("most relevant"), sin paginar ni
// ordenar por fecha: acá se juntan varias consultas (ver REVIEW_LANGUAGES), se
// filtran las de 5★ y se ordenan por fecha. Si falta la env var o la
// API falla, todo cae a data.ts sin romper el render.
//
// Las cards muestran SOLO reviews de Google (Nico, 16-nov-2026). data.ts queda
// como respaldo para cuando la API no responde.
const PLACE_ID = process.env.GOOGLE_PLACE_ID ?? "ChIJj5443V1ZwokRAakfDqs58rk";
const REVALIDATE_SECONDS = 60 * 60 * 24;

interface PlaceReview {
  rating?: number;
  googleMapsUri?: string;
  publishTime?: string;
  originalText?: { text?: string; languageCode?: string };
  text?: { text?: string };
  authorAttribution?: { displayName?: string; photoUri?: string; uri?: string };
}

interface PlaceDetails {
  rating?: number;
  userRatingCount?: number;
  reviews?: PlaceReview[];
}

export interface GoogleReviewsData {
  rating: number;
  count: number;
  reviews: Testimonial[];
}

// La API devuelve 5 reviews por consulta, pero el set cambia según
// `languageCode`: consultando en varios idiomas y sumando sin repetir se
// juntan más (16-nov-2026: en+es+pt = 11 reviews 5★ vs 5 con una sola).
// `regionCode` no cambia el set. Solo se muestran las escritas en estos
// idiomas (de/ar/etc. quedarían raras en el sitio).
const REVIEW_LANGUAGES = ["en", "es", "pt"] as const;

async function fetchPlace(languageCode: string): Promise<PlaceDetails | null> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return null;
  try {
    const url = `https://places.googleapis.com/v1/places/${PLACE_ID}?languageCode=${languageCode}`;
    const res = await fetch(url, {
      headers: {
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "rating,userRatingCount,reviews",
      },
      next: { revalidate: REVALIDATE_SECONDS, tags: ["google-reviews"] },
    });
    if (!res.ok) {
      console.error(`[google-reviews] Places API ${res.status}`);
      return null;
    }
    return (await res.json()) as PlaceDetails;
  } catch (err) {
    console.error("[google-reviews] fetch failed", err);
    return null;
  }
}

function toTestimonial(r: PlaceReview): Testimonial | null {
  const name = r.authorAttribution?.displayName?.trim();
  // Texto original: las reviews son citas textuales, nunca traducidas.
  const quote = (r.originalText?.text ?? r.text?.text ?? "").replace(/\s+/g, " ").trim();
  if (!name || !quote) return null;
  return {
    initial: name.charAt(0).toUpperCase(),
    name,
    quote,
    source: "google",
    photo: r.authorAttribution?.photoUri,
    url: r.googleMapsUri ?? r.authorAttribution?.uri,
  };
}

export async function getGoogleReviews(): Promise<GoogleReviewsData> {
  const places = await Promise.all(REVIEW_LANGUAGES.map(fetchPlace));
  const place = places.find((p) => p !== null) ?? null;

  const byAuthor = new Map<string, PlaceReview>();
  for (const p of places) {
    for (const r of p?.reviews ?? []) {
      const key = r.googleMapsUri ?? r.authorAttribution?.displayName;
      if (key && !byAuthor.has(key)) byAuthor.set(key, r);
    }
  }

  const live = [...byAuthor.values()]
    .filter((r) => r.rating === 5)
    .filter((r) => {
      const lang = r.originalText?.languageCode;
      return !lang || REVIEW_LANGUAGES.some((l) => lang.startsWith(l));
    })
    .sort((a, b) => (b.publishTime ?? "").localeCompare(a.publishTime ?? ""))
    .map(toTestimonial)
    .filter((t): t is Testimonial => t !== null);

  return {
    rating: place?.rating ?? GOOGLE_RATING,
    count: place?.userRatingCount ?? GOOGLE_REVIEW_COUNT,
    reviews: live,
  };
}

/** Solo reviews de Google; las de data.ts únicamente si la API no trajo nada.
 *  Las largas se recortan en la card con "Read more" (TestimonialsView). */
export function pickTestimonials(live: Testimonial[], limit: number): Testimonial[] {
  return (live.length ? live : TESTIMONIALS).slice(0, limit);
}
