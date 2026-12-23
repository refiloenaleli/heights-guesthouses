import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { motion } from "framer-motion";
import { Phone, Mail, MapPin, MessageCircle, ArrowLeft, CheckCircle } from "lucide-react";
import { useGuestHouse } from "@/lib/guest-house-context";
import { whatsappHref } from "@/lib/whatsapp";
import { PropertyMap } from "@/components/PropertyMap";
import { submitPublicForm } from "@/lib/public-form";
import { validateContactForm } from "@/lib/public-form-validation";
import { createPageHead } from "@/lib/site-seo";

export const Route = createFileRoute("/contact")({
  head: () =>
    createPageHead(
      "/contact",
      "Contact | Heights Guest Houses, Maseru",
      "Contact Greater Heights and New Heights Guest Houses to ask about stays, bookings, dining, or events in Maseru.",
    ),
  component: ContactPage,
});

function ContactPage() {
  const { houseName, email, whatsappNumbers, phoneNumber, address, activeHouse } = useGuestHouse();
  const [formData, setFormData] = useState({ name: "", email: "", subject: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [website, setWebsite] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    const validationError = validateContactForm(formData);
    if (validationError) {
      setSubmitError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      await submitPublicForm(
        "contact",
        {
          guest_house: activeHouse,
          sender_name: formData.name.trim(),
          sender_email: formData.email.trim(),
          subject: formData.subject.trim(),
          message: formData.message.trim(),
        },
        website,
      );
      setSubmitted(true);
      setFormData({ name: "", email: "", subject: "", message: "" });
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? `We couldn't save your message: ${error.message}`
          : "We couldn't save your message. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappMessage = `Hello, I would like to inquire about ${houseName}.`;

  return (
    <>
      {/* Back to Properties */}
      <div className="bg-charcoal/95 border-b border-gold/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Link
            to="/"
            className="flex items-center gap-2 text-xs tracking-[0.2em] uppercase text-gold-light/70 hover:text-gold transition-colors"
          >
            <ArrowLeft className="h-3 w-3" />
            All Properties
          </Link>
        </div>
      </div>
      <section className="bg-charcoal px-4 pb-20 pt-36 text-center">
        <span className="section-label text-gold-light">WE'D LOVE TO HEAR FROM YOU</span>
        <h1 className="section-title text-warm-white mt-2">Let's plan your stay.</h1>
        <p className="mt-3 max-w-xl mx-auto text-sm text-warm-white/60">
          Whether you're booking a room, planning an event or simply have a question, we're here to
          help.
        </p>
      </section>

      <section className="py-16 bg-background">
        <div className="mx-auto max-w-5xl px-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            {/* Contact Info */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <h2 className="font-heading text-2xl text-foreground mb-6">{houseName}</h2>
              <p className="font-accent mb-6 text-2xl text-gold-dark">
                {houseName.startsWith("Greater")
                  ? "For intimate stays and smaller gatherings."
                  : "For larger stays, conferences and events."}
              </p>
              <div className="space-y-5">
                <a
                  href={`tel:${phoneNumber.replace(/[^0-9+]/g, "")}`}
                  className="flex items-center gap-3 text-sm text-foreground hover:text-gold-dark"
                  aria-label={`Call ${houseName} at ${phoneNumber}`}
                >
                  <Phone className="h-5 w-5 text-gold-dark" /> {phoneNumber}
                </a>
                <a
                  href={`mailto:${email}`}
                  className="flex items-center gap-3 text-sm text-foreground hover:text-gold-dark"
                >
                  <Mail className="h-5 w-5 text-gold-dark" /> {email}
                </a>
                <div className="flex items-start gap-3 text-sm text-foreground">
                  <MapPin className="h-5 w-5 text-gold-dark mt-0.5" /> {address}
                </div>
              </div>

              <div className="mt-8 flex flex-wrap gap-3">
                {whatsappNumbers.map((whatsappNumber) => (
                  <a
                    key={whatsappNumber}
                    href={whatsappHref(whatsappNumber, whatsappMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 btn-gold"
                  >
                    <MessageCircle className="h-4 w-4" /> WhatsApp {whatsappNumber}
                  </a>
                ))}
              </div>

              <div className="mt-8">
                <PropertyMap activeHouse={activeHouse} houseName={houseName} />
              </div>
            </motion.div>

            {/* Contact Form */}
            <motion.form
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              onSubmit={handleSubmit}
              noValidate
              className="space-y-4"
            >
              <h2 className="font-heading text-2xl text-foreground mb-4">Send us a message</h2>
              {submitted ? (
                <div
                  role="status"
                  className="flex items-center gap-2 text-sm text-green-600 bg-green-50 border border-green-200 px-4 py-3"
                >
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  Your message was saved. We’ll get back to you soon.
                </div>
              ) : (
                <>
                  {submitError && (
                    <div
                      role="alert"
                      className="border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                    >
                      {submitError} You can also{" "}
                      <a className="underline" href={`mailto:${email}`}>
                        email us directly
                      </a>
                      .
                    </div>
                  )}
                  <div aria-hidden="true" className="absolute left-[-10000px]">
                    <label htmlFor="contact-website">Leave this field empty</label>
                    <input
                      id="contact-website"
                      name="website"
                      value={website}
                      onChange={(event) => setWebsite(event.target.value)}
                      tabIndex={-1}
                      autoComplete="off"
                    />
                  </div>
                  {(["name", "email", "subject"] as const).map((field) => (
                    <input
                      key={field}
                      type={field === "email" ? "email" : "text"}
                      maxLength={field === "name" ? 100 : field === "email" ? 254 : 150}
                      placeholder={field.charAt(0).toUpperCase() + field.slice(1)}
                      required
                      value={formData[field]}
                      onChange={(e) => setFormData((p) => ({ ...p, [field]: e.target.value }))}
                      className="w-full border border-border bg-card px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-gold-dark"
                    />
                  ))}
                  <textarea
                    placeholder="Your Message"
                    required
                    rows={5}
                    maxLength={2000}
                    value={formData.message}
                    onChange={(e) => setFormData((p) => ({ ...p, message: e.target.value }))}
                    className="w-full border border-border bg-card px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-gold-dark resize-none"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-gold w-full disabled:opacity-50"
                  >
                    {submitting ? "Sending..." : "Send Message"}
                  </button>
                </>
              )}
            </motion.form>
          </div>
        </div>
      </section>
    </>
  );
}
