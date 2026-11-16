import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils/cn";
import GoogleIcon from "@/components/icons/GoogleIcon";
import { getGoogleReviews } from "@/lib/testimonials/google";
import styles from "./TestimonialsHero.module.css";

export default async function TestimonialsHero() {
  const t = await getTranslations("pages");
  const tc = await getTranslations("common");
  const google = await getGoogleReviews();
  const rating = google.rating.toFixed(1);

  return (
    <section className={styles.hero}>
      <div className={styles.bg}>
        <Image
          src="/images/testimonials/hero.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className={styles.img}
        />
      </div>
      <div className={cn("container", styles.inner)}>
        <p className={cn("eyebrow", styles.eyebrow)}>{tc("testimonials")}</p>
        <h1 className={styles.h1}>
          {t("testimonials.hero.titleLine1")}
          <br />
          <span className={styles.muted}>
            {t("testimonials.hero.titleLine2")}
          </span>
        </h1>
        <p className={styles.lead}>
          {t("testimonials.hero.lead", {
            count: google.count,
            rating,
          })}
        </p>
        <div className={styles.ratingBadge}>
          <GoogleIcon size={16} />
          <span className={styles.ratingValue}>{rating}</span>
          <span className={styles.ratingStars} aria-hidden="true">★★★★★</span>
          <span className={styles.ratingDot} aria-hidden="true">·</span>
          <span className={styles.ratingCount}>
            {t("testimonials.hero.reviewsCount", { count: google.count })}
          </span>
        </div>
      </div>
    </section>
  );
}
