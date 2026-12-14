# Client SEO and business information worksheet

Copy this worksheet into the client’s private onboarding records. Use it for the Basic Bulgarian homepage, privacy page and search launch checklist. Keep the master configuration in demo mode and apply approved values in the separate client checkout. Store provider credentials and private customer information in their approved systems.

**Project / owner / reviewer / date** ____________________\
**Canonical domain / existing site** ____________________\
**Primary audience and inquiry that counts as qualified** ____________________\
**Business and privacy approvals / reference** ____________________

## Business facts and inputs

For each material fact record its source, public/private scope, owner and approval date. Mark facts **VERIFIED** when evidence was checked independently, **CLIENT-CONFIRMED** when the owner supplied it, **HYPOTHESIS**, **PENDING**, **OUTDATED**, or **NOT APPLICABLE** with the reason. Keep evidence links private when they contain personal information.

| Input | Approved value, evidence or open question | Owner / status / date |
| --- | --- | --- |
| Public trade name, brand signature, city and country | | |
| Storefront or service-area business, publishable address, areas served and directions | | |
| Public phone display and international number, email if offered, normal and special hours | | |
| Canonical HTTPS domain, current website, past URLs and available Search Console/Bing history | | |
| Real profiles, ownership and official links, including eligible Google Business Profile | | |
| Audience, service priorities, differentiators and actual inquiry-to-appointment steps | | |
| Packages and services, inclusions, exclusions, duration, currency and indicative price basis | | |
| For every enabled package, small/medium/large prices. For each standalone service, amount and qualifier or inspection wording | | |
| Approved brand assets, local photos, before/after pairs, alt text, rights and claim evidence | | |
| Approved logo/favicon, color tokens and optional social sharing image and alt | | |
| Approved sections, optional sections to omit, FAQ topics and default inquiry selection | | |
| Controller/contact, legal basis by purpose, recipients, retention, rights and agreed notice | | |
| Verified provider owners, activation approver, permissions to verify and dates | | |
| Public launch approval and optional search/AI crawler choices | | |

Do not publish placeholders or unsupported claims. Private residential addresses stay private where the business qualifies for a service-area listing. New domains can record historical search evidence as unavailable.

## Local research and content decisions

1. Seed terms from the approved services and actual area. Inspect commercial, local and informational searches in Bulgarian. Record the date, sampled market, device, observed organic and map features and a source link or screenshot. Search observations describe that sample.
2. Review three to five real direct competitors where available. Record their public URL, relevant offers, price clarity, proof, local information and customer action. Use real service information to identify a gap the client can address.
3. Group close variants by intent and choose one homepage theme plus a few relevant supporting clusters. Use autocomplete and questions as qualitative language, Trends as relative interest, and authorized first-party search data or existing Keyword Planner estimates where applicable. Record targeting, period and limitations. Mark unavailable volume or rankings plainly.
4. Translate findings into the existing sections below. Resolve material claims with the owner and record the selected title, description, H1, internal links and inquiry action.

| Query cluster / exact example | Intent and client value | Market / device / date | Evidence and limitations | Section / priority |
| --- | --- | --- | --- | --- |
| | | | | |
| | | | | |
| | | | | |

| Competitor / URL | Query / date / market | Observed services, pricing or proof | Content gap and verified client opportunity |
| --- | --- | --- | --- |
| | | | |
| | | | |
| | | | |

| Destination | Decision to record |
| --- | --- |
| Hero, `#studio`, `#zayavka` | Main service/location topic, H1, title, description, direction and contacts |
| `#paketi`, `#uslugi` | Priority offers, inclusions, approved cost/duration qualifiers and next action |
| `#materiali`, `#rezultati` | Supported methods, photographs and result claims with source and rights |
| `#vaprosi`, `#zayavka` | Direct customer answers, non-reservation language and inquiry flow |

**Approved title / description / H1** ____________________\
**Approved service or package terms / supporting sections** ____________________\
**Approved directions URL or service-area wording** ____________________\
**FAQ question / direct answer / relevant offer ID / source** ____________________

Apply approved public wording in `config/site.ts` and offer descriptions, qualifications and durations in `data/studio.ts`. Reuse the catalog amounts in page copy. Review the rendered draft for duplicated claims, omitted services and the inquiry-to-appointment wording.

## Inputs for the Phase 9 client adaptation prompt

Use these inputs with the [client adaptation prompt](./client-handover.md#client-adaptation-prompt). Record written approval before deploying a client release.

| Prompt input | Existing source and adaptation boundary |
| --- | --- |
| Starting revision, client checkout, languages/markets, Basic scope, preserved design and owner approvals | Record the approved template commit and separate client repo. Preserve the Bulgarian default, stable section anchors and inquiry behavior unless the owner approves a change. |
| Approved studio identity, contacts, copy, theme, hero/cards/FAQ, SEO, inquiry defaults and privacy | Apply public values in [config/site.ts](../config/site.ts). Use the same verified name, location and service facts across metadata, content and any eligible schema. |
| Enabled sections, navigation, stable IDs and omissions | Use [config/sections.ts](../config/sections.ts). Record optional items that must disappear when evidence or approval is missing. |
| Package/size price matrix, services, duration and inclusions/exclusions | Use [data/studio.ts](../data/studio.ts) as the pricing source for site, inquiry and notifications. Use the existing supported offer structures and keep reserved IDs. |
| Local asset files, dimensions/alt, permissions and allowed use | List the delivered asset paths and approved replacements under `public/`. Record owner, license and which images may be used for sharing. |
| Canonical domain, redirects if applicable, profile IDs/links, SEO metadata, locale and search/crawler decisions | Capture approved values and existing redirects/search history. Release indexing in the client project only after written approval. |
| Client-owned integrations, protected test scope, launch and rollback contacts | Give provider names, owner roles, readiness and references to [deployment prerequisites](./inquiry-deployment.md). Supply environment variable names only in the prompt. Enter secret values through the approved provider workflow. |
| Required QA evidence and remaining blockers | Record the intended protected test origin, synthetic fixture ID, expected results, ownership and rollback target. Approved live activation and publishing are separate decisions. |

Unresolved input or conflict ____________________\
Decision owner / approved resolution / date ____________________
