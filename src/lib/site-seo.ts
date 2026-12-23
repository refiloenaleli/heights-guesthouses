export const SITE_URL = "https://www.staywithheights.co.ls";
export const SOCIAL_PREVIEW_URL = `${SITE_URL}/social-preview.webp`;

export function createPageHead(path: string, title: string, description: string) {
  const canonicalUrl = `${SITE_URL}${path}`;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:site_name", content: "Greater Heights & New Heights Guest Houses" },
      { property: "og:type", content: "website" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: canonicalUrl },
      { property: "og:image", content: SOCIAL_PREVIEW_URL },
      { property: "og:image:alt", content: "Greater Heights and New Heights Guest Houses" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: SOCIAL_PREVIEW_URL },
    ],
    links: [{ rel: "canonical", href: canonicalUrl }],
  };
}

export const guestHouseStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "LodgingBusiness",
      "@id": `${SITE_URL}/#greater-heights`,
      name: "Greater Heights Guest House",
      url: SITE_URL,
      email: "greaterheightsbnb@gmail.com",
      telephone: "+266 2232 0655",
      priceRange: "M600-M850 per night",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Monokots'oai St., Katlehong",
        addressLocality: "Maseru",
        postalCode: "100",
        addressCountry: "LS",
      },
    },
    {
      "@type": "LodgingBusiness",
      "@id": `${SITE_URL}/#new-heights`,
      name: "New Heights Guest House",
      url: SITE_URL,
      email: "newheightsguesthouse@gmail.com",
      telephone: "+266 22320656",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Maseru",
        addressCountry: "LS",
      },
    },
  ],
};
