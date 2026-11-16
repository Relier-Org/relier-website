import { getGoogleReviews, pickTestimonials } from "@/lib/testimonials/google";
import TestimonialsView, { type TestimonialsProps } from "./TestimonialsView";

type Props = Omit<TestimonialsProps, "rating" | "count"> & {
  /** Cantidad de cards cuando no se pasan `testimonials` explícitas. */
  limit?: number;
};

// Wrapper de servidor: trae rating, cantidad y reviews en vivo de Google y se
// los pasa a la vista (client, por GSAP). Si se pasan `testimonials`
// explícitas (ej. Airports), se respetan y solo el rating viene en vivo.
export default async function Testimonials({ limit = 6, testimonials, ...props }: Props = {}) {
  const google = await getGoogleReviews();
  return (
    <TestimonialsView
      {...props}
      testimonials={testimonials ?? pickTestimonials(google.reviews, limit)}
      rating={google.rating}
      count={google.count}
    />
  );
}
