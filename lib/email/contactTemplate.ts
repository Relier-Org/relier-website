// Internal notification sent to info@relier.com when someone submits the
// /contact form. Table-based with inline styles: that is what survives Gmail,
// Outlook and Apple Mail. Brand accents only — legibility comes first, the
// concierge team reads these to reply, not to admire them.

import type { ContactPayload } from "@/lib/contact/schema";
import { DECLARED_LABELS, type DetectedSource } from "@/lib/contact/source";
import { LEGAL_LAST_UPDATED } from "@/lib/legal/entity";

/** Datos que pone el servidor (no el cliente) al registrar el envío. */
export type ContactRecord = {
  /** ISO 8601 del servidor al aceptar el envío. */
  consentAt: string;
  /** Fuente detectada, calculada en el servidor (no editable por el visitante). */
  source: DetectedSource;
};

/** Lo que la persona contestó en "How did you hear about us?" (aparte de la detectada). */
function declaredLabel(payload: ContactPayload) {
  return payload.declaredSource
    ? DECLARED_LABELS[payload.declaredSource]
    : "Not answered";
}

/**
 * Registro del consentimiento informado: qué versión de la Privacy Policy se
 * aceptó y cuándo. Solo se arma cuando el payload trae `privacyConsent: true`
 * (el endpoint rechaza antes cualquier otro caso).
 */
export function consentLine(payload: ContactPayload, record: ContactRecord) {
  return payload.privacyConsent === true
    ? `Privacy consent: accepted · ${record.consentAt} · policy version ${LEGAL_LAST_UPDATED}`
    : "Privacy consent: NOT RECORDED";
}

const OBSIDIAN = "#0A0A0A";
const CHAMPAGNE = "#C9A961";

const LOCALE_LABELS: Record<string, string> = {
  en: "English",
  es: "Español",
  pt: "Português",
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Etiqueta de la sección en el asunto y el cuerpo: es lo que el equipo (y el
// CRM, si filtra por asunto) usa para saber de qué landing vino el lead.
const SEGMENT_LABELS: Record<string, string> = {
  events: "Events & Productions",
  corporate: "Corporate Accounts",
  affiliates: "Affiliates",
  travelAdvisors: "Travel Advisors",
};

export function segmentLabel(payload: ContactPayload) {
  return payload.segment ? SEGMENT_LABELS[payload.segment] : "General contact";
}

function campaign(payload: ContactPayload) {
  const a = payload.attribution;
  if (!a) return "—";
  const utm = [a.utmSource, a.utmMedium, a.utmCampaign, a.utmTerm, a.utmContent]
    .filter(Boolean)
    .join(" / ");
  const ids = (["gclid", "gbraid", "wbraid", "fbclid", "msclkid"] as const)
    .filter((k) => a[k])
    .map((k) => `${k} ${a[k]}`);
  // Sin etiquetas no es "directo" ni "orgánico": eso lo dice la fuente detectada.
  return [utm, ...ids].filter(Boolean).join(" · ") || "—";
}

/** Sin saltos de línea ni tabs: el asunto es una cabecera de una sola línea. */
function singleLine(value: string | undefined) {
  return (value ?? "").replace(/[\r\n\t]+/g, " ").trim();
}

function fullName(payload: ContactPayload) {
  return [singleLine(payload.firstName), singleLine(payload.lastName)]
    .filter(Boolean)
    .join(" ")
    .trim();
}

export function contactSubject(payload: ContactPayload) {
  const name = fullName(payload) || "Website visitor";
  const locale = payload.locale && payload.locale !== "en" ? payload.locale : "";
  const tag = `[${segmentLabel(payload)}] `;
  return locale
    ? `${tag}New website enquiry — ${name} (${locale.toUpperCase()})`
    : `${tag}New website enquiry — ${name}`;
}

export function contactText(payload: ContactPayload, record: ContactRecord) {
  const lines = [
    "New enquiry from the relier.com contact form.",
    "",
    `Lead source (detected): ${record.source.label}`,
    `  Evidence: ${record.source.evidence}`,
    `Lead source (declared): ${declaredLabel(payload)}`,
    "",
    `Section: ${segmentLabel(payload)}`,
    `Name:    ${fullName(payload) || "—"}`,
    `Company: ${payload.company || "—"}`,
    `Email:   ${payload.email || "—"}`,
    `Phone:   ${payload.phone || "—"}`,
    `Language: ${LOCALE_LABELS[payload.locale ?? "en"] ?? payload.locale ?? "—"}`,
    consentLine(payload, record),
    "",
    "Message:",
    payload.message || "—",
    "",
    `Page:     ${payload.attribution?.page || "—"}`,
    `Entry page: ${payload.attribution?.landingPage || "—"}`,
    `Campaign: ${campaign(payload)}`,
    `Referrer: ${payload.attribution?.referrer || "—"}`,
    "",
    "Reply directly to this email to answer the sender.",
  ];
  return lines.join("\n");
}

function row(label: string, value: string, isLink?: "mailto" | "tel") {
  const safe = escapeHtml(value);
  const rendered = isLink
    ? `<a href="${isLink}:${safe}" style="color:${OBSIDIAN};text-decoration:none;border-bottom:1px solid ${CHAMPAGNE};">${safe}</a>`
    : safe;

  return `
        <tr>
          <td style="padding:0 0 4px;font:500 11px/1.4 Helvetica,Arial,sans-serif;letter-spacing:0.14em;text-transform:uppercase;color:#8A8A8A;">${escapeHtml(label)}</td>
        </tr>
        <tr>
          <td style="padding:0 0 22px;font:400 16px/1.5 Helvetica,Arial,sans-serif;color:${OBSIDIAN};">${rendered}</td>
        </tr>`;
}

export function contactHtml(payload: ContactPayload, record: ContactRecord) {
  const name = fullName(payload) || "Website visitor";
  const language =
    LOCALE_LABELS[payload.locale ?? "en"] ?? payload.locale ?? "English";
  const message = escapeHtml(payload.message || "—").replace(/\n/g, "<br />");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(contactSubject(payload))}</title>
</head>
<body style="margin:0;padding:0;background:#F4F2EE;">
  <div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(name)} — ${escapeHtml(payload.email)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F2EE;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border:1px solid #E4E0D8;">
          <tr>
            <td style="background:${OBSIDIAN};padding:26px 32px;">
              <p style="margin:0;font:400 15px/1 Helvetica,Arial,sans-serif;letter-spacing:0.3em;text-transform:uppercase;color:#FFFFFF;">Relier</p>
              <p style="margin:8px 0 0;font:400 11px/1.4 Helvetica,Arial,sans-serif;letter-spacing:0.16em;text-transform:uppercase;color:${CHAMPAGNE};">New website enquiry</p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 32px 8px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${row("Lead source (detected)", record.source.label)}
${row("Detection evidence", record.source.evidence)}
${row("Lead source (declared by visitor)", declaredLabel(payload))}
${row("Section", segmentLabel(payload))}
${row("Name", name)}
${payload.company ? row("Company", payload.company) : ""}
${row("Email", payload.email || "—", payload.email ? "mailto" : undefined)}
${row("Phone", payload.phone || "—", payload.phone ? "tel" : undefined)}
${row("Language", language)}
${row("Privacy consent", consentLine(payload, record).replace(/^Privacy consent: /, ""))}
                <tr>
                  <td style="padding:0 0 4px;font:500 11px/1.4 Helvetica,Arial,sans-serif;letter-spacing:0.14em;text-transform:uppercase;color:#8A8A8A;">Message</td>
                </tr>
                <tr>
                  <td style="padding:0;font:400 16px/1.6 Helvetica,Arial,sans-serif;color:${OBSIDIAN};border-left:2px solid ${CHAMPAGNE};padding-left:16px;">${message}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 32px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #E4E0D8;padding-top:18px;">
${row("Page", payload.attribution?.page || "—")}
${row("Entry page", payload.attribution?.landingPage || "—")}
${row("Campaign", campaign(payload))}
${row("Referrer", payload.attribution?.referrer || "—")}
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px 32px;">
              <p style="margin:0;font:400 13px/1.6 Helvetica,Arial,sans-serif;color:#6E6E6E;border-top:1px solid #E4E0D8;padding-top:18px;">
                Sent from the contact form at relier.com. Reply to this email to answer ${escapeHtml(name)} directly.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
