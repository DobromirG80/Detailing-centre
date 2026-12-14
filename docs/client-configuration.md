# Configure DocDetail

DocDetail starts as a Bulgarian-language demo with sample prices and template imagery. Confirm the business details and asset rights before publication. The owner handles repository, hosting and provider setup using the [client handover guide](./client-handover.md).

Collect approved business facts, keyword research and asset/launch inputs in the [client SEO and business information worksheet](./client-seo-worksheet.md).

| What to change | Where |
|---|---|
| Business identity and copy | [config/site.ts](../config/site.ts) contains the name, short signature, city, country, description, footer tagline, inquiry copy and section headings. |
| Logo, favicon and photos | Put authorized files under `public/` and reference them with paths such as `/images/studio.webp`. Set `studio.logo` for the wordmark image and `studio.seo.icon` for the favicon. The default mark appears when `logo` is null. Give each hero slide, material and gallery pair a stable ID and descriptive alt text. A hero photo can list matching WebP variants in `sources` as `{ src, width }` entries. Use each file's actual pixel width, keep the same framing and include the original at its full width. With no variants, the hero uses its configured `src`. |
| Branding | Change the `theme` CSS variables in `config/site.ts`. Adjust the accent, accent text, hover and selected states together. The original Manrope font, responsive layout and component sizing remain defined in [app/globals.css](../app/globals.css) and [app/studio.css](../app/studio.css). |
| Contacts, hours and social links | Set public `contact` and `social` fields in `config/site.ts`. Provide a phone display label and international number, public email and hours as available. Use `contact.address` for an approved public studio address and `contact.serviceArea` for areas actually served. An optional local `contact.mapPreview` supplies an image and alt text. An approved HTTPS `contact.mapUrl` adds a directions link. In studio mode, `contact.mapEmbedUrl` can add a click-to-load Google Maps embed. The `inquiry.demoContact` fallback is for demo mode. |
| Hero, materials, results and about | Edit the corresponding content in `config/site.ts`. Supply at least one hero photo. Optional owner and guarantee fields can be omitted. Results and testimonial entries marked `demoOnly` appear only in demo mode. Testimonials appear inside their result cards. |
| Packages and individual services | [data/studio.ts](../data/studio.ts) owns the catalog. Set package amounts for `small`, `medium` and `large`, estimated durations, inclusions, and whether a card is featured. An individual service can use `from` and an optional `suffix`, or `quote` for inspection and other non-numeric prices. An omitted service price falls back to «След оглед». Use an optional `duration` only where there is a known estimate. |
| Vehicle sizes and icon choices | Edit size labels and descriptions in the catalog and keep the three stable size IDs for the price matrix and the existing icons. Reordering sizes or service categories preserves their icons. Packages, categories and services can use one of the catalog icon keys, with a generic fallback. |
| Sections and navigation | [config/sections.ts](../config/sections.ts) owns order, anchors, header/footer labels and `sectionSettings`. Disabled sections lose their links and related inquiry choices. Empty optional sections are omitted. The remaining section numbers, including the required `#zayavka` section, close the gap. |
| Inquiry and privacy | Choose stable `groupId` and `serviceId` values via `inquiry.defaultSelection`. Missing or disabled choices fall back to «Не съм сигурен». Use synthetic data when testing. Set `inquiry.simulateFailure` in a local test checkout to exercise the retryable demo error. Demo mode simulates locally. Client mode uses a ready production backend or shows that online inquiries are unavailable. The form and footer link to the privacy page. Use `privacy.summary` for an optional introduction and complete `privacy.production` with the approved controller, contact, purpose, legal basis, retention, recipients and rights. |
| FAQ and SEO | Edit FAQ entries and `studio.seo` in `config/site.ts`. Package and duration answers use visible packages. The starting-price answer uses `studio.priceNote`. A `requiresService` ID limits an answer to clients displaying that service. Keep the demo and studio inquiry answers distinct. Set an accurate `seo.title` and optionally a client-specific `seo.description`. An omitted SEO description uses `studio.description`. Demo metadata and Open Graph descriptions include the demo wording. Follow [Search indexing and crawler preferences](#search-indexing-and-crawler-preferences) for client launch. |

Use unique lowercase IDs with hyphens. Package and service IDs share a namespace with the reserved `unsure` value. A package can reference another package by ID with `includesPackage`; the name comes from that package. Public TypeScript configuration is used by browser components. Keep integration credentials, notification recipients and other secrets in server-side configuration in the client-owned hosting project. The production build validates required content, paths, public URLs, theme formats, IDs and prices.

Keep `mode: 'demo'` and `seo.index: false` in the master template and fictional checkouts. For a live client, use `mode: 'studio'` only in the client checkout and follow the [inquiry deployment guide](./inquiry-deployment.md). Verify the studio phone and privacy copy with the client. A studio checkout with no complete production configuration displays the unavailable form.

For an approved public location in the client checkout, paste the iframe's `https://www.google.com/maps/embed?pb=…` URL into `contact.mapEmbedUrl`. Set `contact.mapUrl` to the separate Google Maps place or directions link from the same location. The external link is available immediately. The site loads the iframe only when the visitor chooses «Зареди карта от Google Maps». Verify both URLs and review the provider's requests and storage before client release. [Google Maps sharing instructions](https://support.google.com/maps/answer/7101463#zippy=%2Cshare-a-map-or-location-with-others)

Studio configurations use Google Maps place or directions links for `contact.mapUrl`, Instagram links on `instagram.com` or `www.instagram.com`, and Facebook links on `facebook.com`, `www.facebook.com`, `m.facebook.com`, `web.facebook.com` or `fb.me`. Leave unused fields unset.

## Client privacy decisions before activation

Record each decision, its evidence, the approving owner and the approval date in the client's private worksheet. Unconfirmed values stay pending there. Use only approved public wording in `studio.privacy.production` and keep live inquiries inactive until the client approves the notice and processing setup.

| Confirm with the client | Where to record the approved public wording |
| --- | --- |
| Controller identity, monitored privacy contact, inquiry purpose and legal basis for each distinct purpose | `controller`, `contactEmail`, `purpose`, `legalBasis`. Confirm the basis with the client. Where relying on legitimate interests, record the interest and assessment privately. |
| Retention periods or criteria and recipients for the private Sheet, Apps Script, mail, inbox, logs and backups | `retention`, `recipients`. Confirm who can access and delete each copy, actual provider terms and roles, and the receiving inbox provider. |
| Applicable rights, including objection or withdrawal where relevant, how to submit a request, and the right to complain | `rights`, `rightsRequests`, `complaints`. Confirm the applicable authority and request owner. |
| Provider locations and any applicable international transfers and safeguards | `transfers`. Confirm account terms and safeguards before making publication claims. |
| Hosting logs, authentication, Firewall, Turnstile, and browser cookies/storage before and after interaction | `technicalProcessing`, `browserStorage`. Verify settings on the actual protected client deployment. Confirm the need for any consent and the applicable Bulgarian rules with the client and legal reviewer as needed. |

For the production privacy draft, include the required email address, the confirmation purpose, the stored confirmation status and how those records and mailbox copies are retained. Confirm which providers and operator inboxes receive inquiry data before approving the production wording.

The template explains the form's required fields and supports these additional disclosures. Missing optional fields are omitted from the page. That omission does not approve the client notice or change the inquiry activation rules. Keep optional tracking absent by default. Confirm the workflow for access, correction and deletion across the Sheet, mailbox, Apps Script records and any authorized export. [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng) · [EDPB guidance on device storage/access](https://www.edpb.europa.eu/documents/guideline/guidelines-22023-on-technical-scope-of-art-53-of-eprivacy-directive_en)

## Search indexing and crawler preferences

1. Keep `studio.seo.index: false` through protected testing. At the approved public client launch, confirm the publishable name, city, country, street address or actual service area, and a public phone or email against the client worksheet. Use the approved bare HTTPS origin for `seo.siteUrl`. It must match Vercel’s `VERCEL_PROJECT_PRODUCTION_URL` hostname and omit credentials, paths, query and fragment. Vercel reports its shortest production custom domain when several are assigned. Confirm this matches the approved canonical before release.
2. Set `seo.index: true` only with owner approval. The production build requires `studio.mode: 'studio'`, `VERCEL=1`, `VERCEL_ENV=production`, `VERCEL_TARGET_ENV=production` and the matching project domain. These are Vercel system variables. Keep them enabled and rebuild after changing the indexing flag, origin, environment or SEO settings. This decision is independent of `INQUIRY_MODE`. Keep Deployment Protection for the master and private previews.
3. If the owner approved a sharing image for the public site, use `seo.openGraphImage: { image, alt, width, height }` with a local public asset, meaningful alt and actual pixel dimensions. For a verified, publicly displayed storefront, opt in with `seo.localBusiness: { type, countryCode, postalCode? }`. Use `LocalBusiness` or `AutomotiveBusiness` as applicable and the verified two-letter ISO country code. Put only the public street line in `contact.address` and keep `studio.city` as the locality. A service-area site can use `contact.serviceArea` alone and will omit address-dependent markup.
4. Standard search bots can read indexing directives on pages they can access. Optional `seo.crawlers.openAiSearch`, `openAiTraining` and `googleExtended` are separate client choices for OAI-SearchBot, GPTBot and Google-Extended. Each defaults to off and applies only when the homepage is eligible. Google-Extended is a separate Google AI-use control. These preferences complement the existing access protections.
5. After authorized deployment, test the actual domain and its redirects, inspect HTML and response headers for conflicting indexing directives, confirm the sitemap contains only the homepage, and verify any image or JSON-LD against approved content. Keep `/poveritelnost` linked and non-indexable. See the [7C verification evidence](./phase7-baseline.md#task-7c-implementation-evidence) for the local matrix. [Vercel system variables](https://vercel.com/docs/environment-variables/system-environment-variables) · [Google crawler controls](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers) · [OpenAI crawlers](https://developers.openai.com/api/docs/bots)

## Historical example for a fictional client

In the client checkout only, rename `export const studio: StudioConfig` to `const gloss: StudioConfig` in an isolated copy of the Master Template’s original `config/site.ts`. Add the following after that object. The example uses existing demo imagery for private local testing. Replace it with authorized client assets before publication.

```ts
export const studio: StudioConfig = {
  ...gloss,
  name: 'СЕВЕРЕН БЛЯСЪК',
  signature: 'Авто студио',
  city: 'Русе',
  footerTagline: 'Автомобилна грижа · Русе',
  description: 'Примерно студио за грижа за салона и лаковото покритие.',
  aboutText: 'Северен Блясък е измислено студио за тази демонстрация.',
  owner: undefined,
  guarantee: undefined,
  logo: '/icon.svg',
  inquiry: { ...gloss.inquiry, defaultSelection: { groupId: 'packages', serviceId: 'interior' } },
  contact: {
    address: 'Русе · демонстрационен адрес',
    email: 'studio@example.com',
    hours: [{ days: 'Понеделник – Петък', time: '10:00–18:00' }],
  },
  seo: {
    ...gloss.seo,
    title: 'СЕВЕРЕН БЛЯСЪК — Автомобилна грижа в Русе',
    description: 'Примерни услуги за салона и лаковото покритие в Русе.',
    index: false,
  },
  theme: {
    ...gloss.theme,
    '--primary': '#75ddd0',
    '--primary-hover': '#acfff2',
    '--primary-foreground': '#102723',
    '--selection-surface': '#203635',
    '--selection-border': '#509d93',
    '--feature-border': '#48776f',
  },
  hero: { ...gloss.hero, headline: ['Грижа за', 'твоя автомобил', 'в Русе'], photos: [gloss.hero.photos[0], gloss.hero.photos[1]] },
}
```

In `config/sections.ts`, set `materials: false`, `results: false` and `guarantee: false`. In `data/studio.ts`, rename the existing `interior` package to «Градски салон» and set its prices to `{ small: 95, medium: 115, large: 135 }`. Build and open the site locally with `INQUIRY_MODE=demo` and no provider credentials. The packages, services, studio, FAQ and inquiry sections should number 01–05. The package card, default inline selection and generated FAQ should use «Градски салон». Small is selected initially, so the package card and inquiry form should both show «от 95 €». The medium and large quotes are «от 115 €» and «от 135 €». The footer should link to the enabled services, FAQ and privacy page, and the hero should show a total of 02. Use the [dry-run record](./client-handover.md#configuration-only-dry-run) for the observed results.
