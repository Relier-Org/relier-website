"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { currentAttribution } from "@/lib/contact/attribution";
import {
  classifySource,
  DECLARED_SOURCES,
  type DeclaredSource,
} from "@/lib/contact/source";
import styles from "./SourceQuestion.module.css";

/**
 * "How did you hear about us?" (dic-2026). Opcional, un toque, y solo cuando la
 * detección automática no alcanza (directo, referido o sin datos de sesión):
 * a quien llegó por un anuncio etiquetado no se le pide nada.
 *
 * La decisión corre después de montar (lee sessionStorage), así que el server
 * no la renderiza. La respuesta viaja como `declaredSource`, separada de la
 * fuente detectada, que el servidor calcula por su cuenta.
 */
export default function SourceQuestion({
  idPrefix,
  value,
  onChange,
}: {
  idPrefix: string;
  value: DeclaredSource | undefined;
  onChange: (value: DeclaredSource | undefined) => void;
}) {
  const t = useTranslations("pages.contact.form.source");
  const [show, setShow] = useState(false);

  useEffect(() => {
    setShow(!classifySource(currentAttribution()).certain);
  }, []);

  if (!show) return null;

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>
        {t("label")} <span className={styles.optional}>{t("optional")}</span>
      </legend>
      <div className={styles.options}>
        {DECLARED_SOURCES.map((option) => {
          const id = `${idPrefix}-source-${option}`;
          return (
            <span key={option} className={styles.option}>
              <input
                type="radio"
                id={id}
                name={`${idPrefix}-declaredSource`}
                value={option}
                checked={value === option}
                onChange={() => onChange(option)}
                // Volver a tocar la opción elegida la quita: el dato es opcional.
                onClick={() => {
                  if (value === option) onChange(undefined);
                }}
                className={styles.input}
              />
              <label htmlFor={id} className={styles.pill}>
                {t(`options.${option}`)}
              </label>
            </span>
          );
        })}
      </div>
    </fieldset>
  );
}
