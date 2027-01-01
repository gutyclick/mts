import Link from "next/link";
import { Plus } from "lucide-react";
import { ArrowLink } from "./ui";
import { dictionaries, pathFor, type Locale } from "@/lib/i18n";

/** The doubts that most often stop a purchase, answered on the home page. */
export function FAQ({ locale }: { locale: Locale }) {
  const t = dictionaries[locale];
  const es = locale === "es";
  return (
    <section className="container faq-section">
      <div className="faq-intro">
        <h2>{es ? "Antes de comprar" : "Before you buy"}</h2>
        <p>{t.faqDescription}</p>
        <ArrowLink href={pathFor(locale, "faq")}>
          {es ? "Todas las preguntas" : "All questions"}
        </ArrowLink>
      </div>
      <div className="faq-list">
        {t.faqs.map((faq, index) => (
          <details key={faq.question}>
            <summary>
              {faq.question}
              <Plus size={19} aria-hidden="true" />
            </summary>
            <div className="faq-answer">
              <p>{faq.answer}</p>
              {index === 0 && (
                <p>
                  <Link href={pathFor(locale, "compatibility")}>
                    {es ? "Comprobar mi teléfono" : "Check my phone"}
                  </Link>
                </p>
              )}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
