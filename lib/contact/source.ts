// Fuente de cada lead (dic-2026). Dos datos separados que nunca se pisan:
//
// 1. Fuente DETECTADA: la calcula el servidor a partir de la atribución de la
//    sesión (UTM, click IDs, referrer, página de entrada). El visitante no la
//    ve ni la edita. El cliente usa la misma función solo para decidir si
//    mostrar la pregunta; el valor que llega al lead lo recalcula el servidor.
// 2. Fuente DECLARADA: "¿Cómo nos conociste?", opcional. Se guarda aparte.
//
// Regla: no atribuir a Google o Meta sin evidencia. Un referrer de google.com
// sin gclid puede ser orgánico o un anuncio sin auto-tagging, y se dice así.
// Sin datos de la sesión el resultado es "unknown", nunca "direct".
//
// `classifySource` es idéntico en relier-website, drkalsow-website y
// Dr-Kalsow-Landing-Page: si se cambia en uno, copiarlo a los otros. La lista
// de respuestas declaradas (abajo) es propia de cada proyecto.

export type SourceSignals = {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
  fbclid?: string;
  msclkid?: string;
  /** Origin del referrer externo (vacío si la visita no trajo referrer). */
  referrer?: string;
  /** Página de entrada: si está, la captura corrió en el navegador. */
  landingPage?: string;
};

export type SourceChannel =
  | "google_ads"
  | "google_search"
  | "meta_ads"
  | "meta_social"
  | "other_paid"
  | "other_campaign"
  | "other_search"
  | "referral"
  | "direct"
  | "unknown";

export type DetectedSource = {
  channel: SourceChannel;
  /** Etiqueta para el equipo (inglés, va al mail del lead). */
  label: string;
  /** Evidencia concreta en una línea: qué parámetro o referrer lo decidió. */
  evidence: string;
  /** false = la detección no alcanza para saber de dónde vino: se pregunta. */
  certain: boolean;
};

export const CHANNEL_LABELS: Record<SourceChannel, string> = {
  google_ads: "Google Ads",
  google_search: "Google (organic, or an ad without auto-tagging)",
  meta_ads: "Meta Ads (Facebook / Instagram)",
  meta_social: "Meta (Facebook / Instagram, not marked as an ad)",
  other_paid: "Other paid campaign",
  other_campaign: "Other tagged campaign",
  other_search: "Other search engine (organic)",
  referral: "Referral (another website)",
  direct: "Direct (typed URL, bookmark or untagged link)",
  unknown: "Unknown (campaign data not available, see evidence)",
};

const GOOGLE_SOURCES = /^(google|adwords|googleads|google[_-]?ads|gads|youtube|yt|gmb|google[_-]?business)$/;
const META_SOURCES = /^(facebook|fb|instagram|ig|meta|an|msg|messenger|threads|facebook[_-]?ads|meta[_-]?ads|ig[_-]?ads)$/;
const PAID_MEDIUMS = /^(cpc|ppc|paid|paid[_-]?(search|social|media)|paidsocial|paidsearch|cpm|cpv|cpa|sem|display|ads?|ad|banner|retargeting|remarketing|pmax|video[_-]?ads?)$/;

const GOOGLE_HOST = /(^|\.)google\.[a-z.]+$/;
const META_HOST = /(^|\.)(facebook\.com|fb\.com|fb\.me|instagram\.com|threads\.net|messenger\.com)$/;
const SEARCH_HOST = /(^|\.)(bing\.com|duckduckgo\.com|search\.yahoo\.com|yahoo\.com|ecosia\.org|yandex\.[a-z.]+|baidu\.com|search\.brave\.com|startpage\.com|qwant\.com|perplexity\.ai)$/;

function host(origin: string) {
  try {
    return new URL(origin).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function norm(v?: string) {
  return (v ?? "").trim().toLowerCase();
}

function utmEvidence(s: SourceSignals) {
  return [
    s.utmSource && `utm_source=${s.utmSource}`,
    s.utmMedium && `utm_medium=${s.utmMedium}`,
    s.utmCampaign && `utm_campaign=${s.utmCampaign}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

function result(channel: SourceChannel, evidence: string): DetectedSource {
  return {
    channel,
    label: CHANNEL_LABELS[channel],
    evidence,
    certain: channel !== "direct" && channel !== "unknown" && channel !== "referral",
  };
}

/**
 * Clasifica la visita. `blockedReason` marca que la atribución no se pudo
 * guardar por una razón conocida (p. ej. sin consentimiento): queda "unknown"
 * con esa razón como evidencia, en vez de pasar por directo.
 */
export function classifySource(
  signals: SourceSignals | undefined,
  { blockedReason }: { blockedReason?: string } = {}
): DetectedSource {
  if (blockedReason) return result("unknown", blockedReason);
  const s = signals ?? {};
  const src = norm(s.utmSource);
  const medium = norm(s.utmMedium);
  const paid = PAID_MEDIUMS.test(medium);
  const utm = utmEvidence(s);

  // 1. Click IDs de Google: los agrega Google Ads con auto-tagging. Certeza alta.
  const gid = s.gclid ? "gclid" : s.gbraid ? "gbraid" : s.wbraid ? "wbraid" : "";
  if (gid) return result("google_ads", [`${gid} present`, utm].filter(Boolean).join(" · "));

  // 2. UTMs explícitos.
  if (src) {
    if (GOOGLE_SOURCES.test(src)) {
      return result(paid ? "google_ads" : "google_search", utm);
    }
    if (META_SOURCES.test(src)) {
      return result(paid ? "meta_ads" : "meta_social", [utm, s.fbclid && "fbclid present"].filter(Boolean).join(" · "));
    }
    if (s.msclkid) return result("other_paid", [utm, "msclkid present"].filter(Boolean).join(" · "));
    return result(paid ? "other_paid" : "other_campaign", utm);
  }

  // 3. Click IDs sin UTM. fbclid lo agrega Meta a TODO link saliente, orgánico
  //    o pago: sin UTM no prueba que sea un anuncio.
  if (s.fbclid) return result("meta_social", "fbclid present, no UTM");
  if (s.msclkid) return result("other_paid", "msclkid present (Microsoft Ads), no UTM");

  // 4. Referrer externo.
  const h = s.referrer ? host(s.referrer) : "";
  if (h) {
    if (GOOGLE_HOST.test(h)) return result("google_search", `referrer ${s.referrer}, no gclid`);
    if (META_HOST.test(h)) return result("meta_social", `referrer ${s.referrer}, no UTM`);
    if (SEARCH_HOST.test(h)) return result("other_search", `referrer ${s.referrer}`);
    return result("referral", `referrer ${s.referrer}`);
  }

  // 5. Hubo captura (hay página de entrada) y no trajo nada: directo.
  //    Sin captura no se sabe: desconocido.
  if (s.landingPage) return result("direct", `entry ${s.landingPage}, no referrer or campaign tags`);
  return result("unknown", "no session attribution reached the server");
}

/** Respuestas de "¿Cómo nos conociste?". El orden es el de la UI. */
export const DECLARED_SOURCES = [
  "google",
  "instagram_facebook",
  "linkedin",
  "referral",
  "event",
  "returning",
  "other",
] as const;
export type DeclaredSource = (typeof DECLARED_SOURCES)[number];

export const DECLARED_LABELS: Record<DeclaredSource, string> = {
  google: "Google",
  instagram_facebook: "Instagram / Facebook",
  linkedin: "LinkedIn",
  referral: "Recommendation (friend, colleague or advisor)",
  event: "Event",
  returning: "Returning client",
  other: "Other",
};

export function parseDeclaredSource(value: unknown): DeclaredSource | undefined {
  return typeof value === "string" && (DECLARED_SOURCES as readonly string[]).includes(value)
    ? (value as DeclaredSource)
    : undefined;
}
