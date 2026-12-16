# BioPhotonix website

A rebuild of [biophotonix.co.uk](https://www.biophotonix.co.uk) on Next.js,
replacing the Wix build. It keeps the company's copy, portraits and device
renders, and adds what Wix could not do: a dark, high-tech design aimed at
optometrists, ophthalmologists and investors, animated diagrams of how Revolux
delivers light and how photobiomodulation reaches the retina, a scroll-driven
development roadmap, a practice revenue calculator, drawn data visualisations
of the dry AMD burden, a dedicated investors page with a data-room request
form, and a contact form that lands in your inbox.

Built the same way as the RevolutionEyes site, so the two can be maintained
together.

## Running it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm start        # serve the production build
npm run typecheck
```

Node 20 or newer.

## How it is put together

| Path | What it holds |
|---|---|
| `src/content/site.ts` | Every piece of copy, plus contact details, statistics, roadmap and team |
| `src/content/posts.ts` | News articles, as typed blocks rather than raw HTML, merged with the weekly insights |
| `src/content/insights.json` | The weekly insights, appended by `scripts/add-insight.mjs`; checked by `src/content/insights.ts` |
| `src/content/privacy.ts` | The privacy notice |
| `src/app/(site)/` | The pages. The group wraps them in the header and footer |
| `src/app/api/contact/` | The form handler (contact, clinic registration, data-room request) |
| `src/app/` | The document shell, health check, sitemap, robots and icons |
| `src/components/` | Shared UI and the interactive pieces |
| `public/images/` | Web-sized portraits, renders and the brand mark |
| `scripts/build-images.mjs` | Turns originals in `source-images/` into `public/images/` |
| `scripts/test/browser/` | The browser regression suite |

**To change wording, edit `src/content/site.ts`.** You should not need to touch
a component. Adding a company article means appending an entry to
`src/content/posts.ts` and picking one of the four drawn cover motifs.

### Weekly insights

The news section also carries a weekly research digest that arrives by
automation rather than by hand. The pipeline lives in
`BioPhotonix/Social-Media-and-Blog-Creator-`: a scheduled run drafts one,
Adail approves it on the review page, and the publish run adds it here with

```bash
npm run insight:add path/to/insight.json     # validates, then appends to src/content/insights.json
npm run typecheck && npm run build
```

and pushes to `main`. `src/content/insights.json` is the only file that
changes. `src/content/insights.ts` re-checks every entry at build time, so a
malformed one fails the build with the field named rather than shipping a
broken page. Insights carry `series: "insight"`, which puts a "Weekly
insight" label on the card and the article, a Sources list under the body,
and the standing note that it is a digest, not clinical advice. Their covers
are the six motifs added for them in `PostArt`: `imaging`, `evidence`,
`world`, `signal`, `survey` and `binocular`, on the listing cards. On the article itself an insight
opens with a figure instead: `InsightFigure` draws an animated panel from a
small spec in the JSON (`figure`: one to three blocks of six kinds, checked
at build time by `src/content/figure.ts`), so the automation never puts
markup on the page. An insight can also carry a photograph
(`image`, added by `npm run insight:add ... -- --image photo.jpg --linkedin-image post.jpg` into
`public/images/insights/`); it is not shown in the article but becomes the
article's social card, with the site's band and no credit, so only work
that needs none is accepted. `/feed.xml` is an RSS feed of every article;
the old Wix `/blog-feed.xml` redirects to it.

An insight is written to be found. Its JSON carries `seo` (`keyword`,
`metaTitle`, `metaDescription`): the title tag is used as is, without the
site name the template appends, and the description is the meta
description; the headline stays the headline. `keyPoints` (two to four)
render as "In brief" under the figure; `faq` (`[{ q, a }]`) renders as
"Questions this raises" before the sources and as FAQPage markup beside the
BlogPosting markup. Any paragraph, point or answer may carry an inline link
written `[words](/path)` or `[words](https://...)`: `RichText` renders it,
and `posts.ts` fails the build if an internal path is not a page of the site
(`src/content/routes.json` plus the article slugs). "More reading" under an
article prefers the two articles that share most topics with it. After a
deployment is live, `npm run insight:ping -- <url>` tells the IndexNow
engines (Bing and those that read it) about the new page; the key is the
32-character file in `public/`, and Google reads the sitemap instead.

### Pages

**Say it in the most obvious place, and avoid repeating it.** On advice the
company received, each topic has one home, the page a visitor would look on
first, and other pages point to it instead of copying it. The site is an
introduction to the company, not a reference: it should read easily. A first
pass took this literally and cut every restatement; the company found that
version bare, so the site now sits between the two. The rule of thumb: a
whole section, card set or list is never repeated on a second page, and a
page does not answer in one section what the section above it just said; but
a page may say in a sentence what its reader needs to follow it, even if
another page says more. Before adding copy, check whether the site already
says it, and prefer a link or a sentence to a second full telling.

| Topic | Its home |
|---|---|
| Why dry AMD care needs to change | `/` (the problem, and "Stop monitoring. Start treating.") |
| What the light does, how the device delivers it, what it is made of | `/technology` |
| How Revolux is kept safe and regulated | `/technology#safety` |
| Who it is for, the course, supervision, what a practice pays and earns, the FAQ | `/clinics` |
| The market, how the company earns, the roadmap | `/investors` |
| The belief, the founder, advisers and partners | `/about` |
| Awards (two-time Scottish EDGE winner) | `/`, one line under the hero's buttons, linking to Scottish EDGE; amounts are not stated |
| The contact form | `/contact` (the footer carries the phone, email and address on every page, as is standard) |

**Positioning: used anywhere, not "out of the hospital".** Dry AMD is not
managed in hospital, so the site must not say Revolux takes its care out of
one. What is true, and one of the main selling points: Revolux is being
developed so that any clinician can use it wherever they see patients, in
practice or on a domiciliary visit. Avoid "hospital-grade", "hospital
console", "into the community clinic" and "inside your consulting room" in
new copy. (The four older company articles in `posts.ts` still use that
framing; they are dated articles and were left as written.)

Kept out since the first pass: the scrolling strip of standards, the facts
strip and three highlight cards under the technology hero, three of the six
clinics cards, the two FAQ questions the sections directly above the FAQ
already answer (the schedule and earnings), and About's two-paragraph origin
section, which is now three sentences beside the belief. An audit script
(every sentence of every page compared with every other, reworded repeats
included) found 48 repeated pairs outside News and the privacy policy on the
published site and none in the bare version; re-run one before a large copy
change.

| URL | What is on it |
|---|---|
| `/` | The front door: the problem (facts gallery, growth figure), the shift from watching to treating (pathway diagram), then pointers to Revolux, clinics, investors, the team, the latest articles and contact |
| `/technology` | Four sections in reading order: the mechanism (retina diagram), delivery (the five-tab explainer), the device part by part, and safety and regulation (three cards). Carries the MedicalDevice structured data |
| `/vision` | The vision simulator: what a patient sees at each stage of dry AMD. First item in the main nav |
| `/clinics` | Three value cards, the five-step clinical pathway, the treatment course, practice economics (the revenue calculator), a four-question FAQ with its FAQPage structured data, and registration, which opens the contact form as a practice enquiry |
| `/about` | The belief and origin, four values, the founder, the team and partners |
| `/investors` | The thesis and market funnel, business model and regulatory strategy, the roadmap. Points to the team on `/about` and to safety and regulation on `/technology`; the data-room request opens the contact form as an investor enquiry |
| `/news`, `/news/[slug]` | The four articles from the Wix blog and the weekly insights |
| `/feed.xml` | RSS of every article |
| `/contact` | Contact details and the site's only form. `?as=clinic` or `?as=investor` preselects the role |
| `/privacy-policy` | The privacy notice |

## The interactive pieces

All in `src/components`:

- **PhotonField** draws photons drifting towards a focal point behind a hero,
  on a canvas. It pauses off screen and shows a single still frame under
  `prefers-reduced-motion`. **DevicePhotons** is the form both heroes use, on
  the landing and technology pages: it aims the field between the eyepieces
  of the Revolux device in the same section, measured from the device on
  screen, so the dots gather on it at every screen size.
- **PortraitCrowd** is how many people AMD reaches, told with people, on the
  landing page only: one older person's face, then well over a thousand as the
  view widens over four and a half seconds, then the crowd turns grey and a
  central scotoma spreads over most of the picture with the message in its
  middle, about eight seconds in all. Drawn on a canvas so every face is
  sharp at every step of the zoom. There are 112 different people; the 48
  faces round the first are all different, and no face repeats within two
  places of itself. It plays once when half on screen. Replay runs the
  ending backwards first (message, then scotoma, then colour, then the zoom
  back to the first face) and plays again from there. Under reduced motion
  it shows the finished picture. A small frame, such as a phone's, fetches a
  smaller set of the photographs (see Imagery).
- **FactsGallery** shows the AMD facts that nothing else on the site says
  (four: the worldwide count, its growth and the share that is dry were taken
  out because the growth figure and the intro say them). It shows up to three
  at a time and never more than half of them, so with four it is two at a
  time on a tablet or laptop and one on a phone. Every few seconds the set
  changes with a focus pull, in the site's own manner: the facts on screen
  soften and fade, and the next come into focus as they rise into place, a
  box at a time. A thin teal line along the bottom fills over the time a set
  is shown and stands still whenever the gallery does. Each change moves on by
  as many facts as are showing, wrapping round, so the row is always full. (A
  red laser sweep was tried first and did not suit the site.) It has a pause button, takes a sideways
  swipe, holds while a mouse is over it or keyboard focus is in its controls
  (not on a tap: a phone never reports the finger leaving, so holding on
  touch froze it), never starts on its own under reduced motion, and gives
  screen readers every fact as one list.
- **RevoluxDevice** takes an optional `label`, the device's name printed on
  its control box. The landing and technology heroes both set it, so the two
  show the same device. It is placed and set
  as a maker would print it: in the clear band under the box's round button
  (the position is measured from the render, as the eyepiece glows are), in
  Montserrat SemiBold spaced capitals, in teal ink lit a shade lighter at the
  top, with edges softened to match the render. The name is drawn as
  outlines in an SVG over the render, not set as text: text snaps to whole
  pixels and slipped against the floating device. To change the word or the
  font, regenerate the outlines with `scripts/wordmark-outline.py`.
- **PathwayDiagram** lights up the care pathway as it is, then the pathway
  with Revolux.
- **RevoluxExplainer** is a tablist with five drawings of the binocular head:
  geometry, soft-start, wavelengths, interlocks, reporting. It advances on its
  own until someone touches it. On a phone the tabs are a horizontal row of
  short labels above the diagram, so the drawing is on screen as soon as a tab
  is chosen; a vertical list of full titles pushed it more than a screen down.
  The tabs keep their full title as their accessible name at every width.
- **RetinaExplainer3D** is the mechanism graphic on the technology page: a
  see-through eye that turns slowly while light crosses the pupil and reaches
  the macula. It is on the page from the first paint as a still (the
  "poster"), with its labels as ordinary text over it. The moving version,
  drawn with three.js by `retina-scene.ts`, is fetched only when the graphic
  is within a screen of the viewport, starts on the very frame the poster
  shows, and fades in over it, so the picture begins to move rather than
  appearing. On a mid-range phone on slow 4G there is a picture about two
  seconds into a visit; before the poster, the space stood empty for eight.
  The poster is also the whole graphic with reduced motion (three.js is then
  never fetched), without JavaScript, where the browser has no WebGL 2 or
  reports that it could only draw in software, and if the 3D set-up fails.
  The box is taller than wide on a phone so that the eye is about two thirds
  of the screen's width there, and the labels are at least 14px.
  three.js is pinned at 0.160.0 and is a chunk of about 118 KB that only this
  page downloads; the scene imports the classes it uses by name so that the
  bundler can drop the rest, and draws straight to the canvas with no
  post-processing. **The posters and the label positions are made from the
  scene**: after any change to `retina-scene.ts` or to the framing, run
  `npm run build && npm start &`, then `npm run build:mechanism`, then build
  again. It writes `public/images/mechanism/poster-*.webp` and
  `src/content/mechanism.json`. The three steps under the graphic come from
  `retina.steps` in `site.ts`.
- **Roadmap** is the development stages with a rail that fills on scroll.
  Statuses are set in `roadmap.stages` in `site.ts`.
- **RevenueCalculator** is the slider on the clinics page. Its numbers are
  fitted to the company's worked examples, shown under its chart (see below).
- **RevoluxAnatomy** shows the prototype from five angles with numbered
  markers over the front view, keyed to the list beside it; hovering either
  emphasises both. The markers arrive one at a time and then stay. The overlay
  is one 960x700 coordinate space with the front render occupying x 318 to 642
  inside it, so the markers never drift. Views and marker coordinates live in
  `anatomy.views` and `anatomy.parts` in `site.ts`. **Every label is limited to
  what the company has already published**; do not add internal detail there
  without a source. Markers are anchored to the front view only, so the other
  angles carry a caption instead.
- **TreatmentCourse** fills the nine sessions week by week with the treatment
  time counting up. Used on `/technology` and `/clinics`.
- **CardMark** draws the small marks on the cards that would otherwise carry
  only a number and a paragraph. Eighteen motifs, each named in `site.ts` by
  the `mark` key on its item, all built from the same 2px stroked line as the
  larger diagrams.
- **RevoluxDevice** is the front render with therapy light rising from both
  eyepieces, used in the two heroes. The glow is anchored to the apertures
  rather than eyeballed: their centres were found by detecting the teal-rimmed
  openings in the render itself, at 29.4%/22.3% and 70.5%/22.4% of its
  305x660 pixels. The wrapper carries the render's aspect ratio so those
  percentages land on the apertures at any size. **If the render is replaced,
  re-measure them** — nothing infers the position at runtime. The light builds
  over five seconds and holds, rather than pulsing, because that is what a
  session does.
- **CountUp** counts a figure written as text, used for the investor
  headlines. It animates only a value containing exactly one number, so
  "200M" counts while "85-90%" and "Class IIa" are left alone.
- **MarketFunnel** draws TAM, SAM and SOM as three nested squares. The side
  of each is the square root of its share of the total, so the ratio is
  carried by **area**. That is what keeps it honest: the obtainable market is
  0.066% of the total by value, which as a bar would be a hairline beside a
  full-width bar, and on a log scale would be flattered. Nesting is also true
  to the meaning — each tier is a subset of the one outside it.

  The squares, the tier rows and the readout are one control surface: hover,
  click, tap and keyboard all select the same tier, and the population figures
  sit on the rows at rest rather than only in the readout, because a touch
  screen has no hover.

  The United States is deliberately absent from the model — it is the largest
  AMD market in the GlobalData forecast, and the patent position there is not
  open to the company. The figure says so in its resting state rather than
  leaving a reader to assume an oversight.

  This slot previously held a world choropleth and then a cartogram of the
  seven markets. Both were replaced because the question the section actually
  asks is not "where are the patients" but "how much of this is reachable".

- **PhotonField** drifts photons towards the device behind the hero. The
  convergence point follows the pointer part of the way — partial on purpose,
  so the light keeps looking like it belongs to the device rather than
  chasing a cursor — and particles already in flight steer towards it so the
  field bends instead of snapping. Mouse and trackpad only; a pointer that
  exists only during a tap would make it lurch.

- **VisionSimulator** shows what a patient sees at each stage of dry AMD,
  over three photographs and an Amsler grid. It is drawn to a canvas by
  `vision-engine.ts`, and the first version is worth knowing about because it
  was wrong in an instructive way: it used CSS backdrop-filters over live DOM
  and argued itself into subtlety. Backdrop-filter can blur and desaturate,
  but it cannot bend a straight line, cannot give the lost area a ragged
  edge, and cannot move without re-running the filters every frame. The
  result read as "some loss of contrast", which understates the disease far
  more than a dark patch overstates it.

  The engine renders the three things dry AMD actually is: metamorphopsia (a
  smooth noise field displaces the scene, so straight lines bend), a scotoma
  with a lobed, ragged edge, and a surround that loses colour and light before
  it loses detail. The lost area follows the pointer, because a scotoma is on
  the retina and goes wherever the eye goes; that is the one thing a static
  picture cannot convey. On touch it takes a tap, so the page still scrolls.

  Performance: the expensive work (warp, desaturate, blur, and the ragged
  blob) is done once per stage at half resolution, which the blur hides, and
  cached; the other stages are built one per idle slot. Each frame is then
  four `drawImage` calls, so following a mouse costs almost nothing. The
  stage numbers in `STAGES` were tuned by eye against the simulations the
  Macular Society and the US National Eye Institute publish; the Amsler grid
  bends more and blurs less than the photographs, because distortion is what
  the grid exists to show. The lost area is drawn dark so it can be seen, and
  the caveat says that patients more often describe grey or absence.

  The scenes are a book seen from the reader's own eyeline, a street crossing,
  a grandchild between her grandparents, and an Amsler grid. The book is
  deliberately first-person — an earlier version used a photograph of somebody
  else reading a newspaper, which puts the viewer outside the experience the
  simulator is trying to hand them.

  The photographs are from Pexels, whose licence is free for commercial use
  and requires no attribution. `scripts/build-images.mjs` fetches them by
  photo ID, so the source stays on record in the repo even though nothing is
  credited on the page.

- **PageTransition** cross-fades between routes and carries the device
  between the home and technology heroes (`.vt-device`). It drives the View
  Transitions API directly: React ships a `<ViewTransition>` component and
  Next has an `experimental.viewTransition` flag, but on React 19.3 stable the
  export is absent at runtime, so that route builds cleanly and then does
  nothing. It only ever intercepts a plain left-click on a same-origin anchor
  to a different path, takes the click in the capture phase so Next never
  pushes the route twice, and bounds every transition with a timeout so a
  navigation that does not complete cannot leave the page frozen.

Nothing on the site is a photograph of a patient or a treatment outcome. The
article covers are drawn in code (`PostArt`) rather than being the
AI-generated illustrations the Wix site used.

## Checking a change did not break anything

```bash
npm run typecheck
npm run build && npm start &
npm run test:site
```

`test:site` loads every page at desktop and phone width, with and without
`prefers-reduced-motion`, scrolling three different ways, and fails on a
section left invisible by a reveal animation that never fired, sideways
scroll, a skipped heading level, an image with no alt text, text under 14px,
a second `<main>` or `<h1>`, or anything in the console. It also checks that
every page in the sitemap has a social card and that the card was drawn when
the site was built (see "Social cards" below). It needs Playwright,
which is deliberately not a dependency: `npm i -g playwright && npx playwright
install chromium`.

## Deploying

**This is live.** `www.biophotonix.co.uk` serves this site from Vercel, the
apex redirects to `www`, the contact form sends, and the Wix subscription has
been cancelled. What follows describes how it is wired, not work still to do —
an earlier version of this section read as a to-do list long after it was
done, and that is how you talk yourself into re-solving a solved problem.

The site is a standard Next.js app on Vercel with no configuration: `main`
builds and deploys on push.

- **DNS** is at IONOS (`ui-dns` nameservers), which is also where the domain
  is registered. The apex and `www` both A-record to Vercel. Mail is Google
  Workspace, and those MX records have nothing to do with Vercel — leave them
  alone when touching anything else in that zone.
- **`site.url`** in `site.ts` is `https://www.biophotonix.co.uk`. Canonical
  URLs, Open Graph tags, the social cards and the sitemap are all built from
  it, so it is the one value to change if the domain ever does.
- **Verifying it from outside:** `curl -sI https://www.biophotonix.co.uk`
  should show `server: Vercel`, and `/api/health` should report
  `{"ok":true,"email":"ok"}`. Both are quicker than reading this file.

### Environment variables

| Variable | Required | What it does |
|---|---|---|
| `RESEND_API_KEY` | Yes | API key from resend.com. Without it every form tells people to email instead of failing silently. |
| `CONTACT_FROM` | Yes | Sender on a domain verified with Resend, e.g. `BioPhotonix <info@biophotonix.co.uk>`. Without it the form refuses to send: Resend's shared test sender only reaches the account owner, so enquiries would look sent and never arrive. |
| `CONTACT_TO` | No | Where enquiries are delivered. Defaults to the address in `site.ts`. |

Resend is set up and sending: the `send` subdomain and its DKIM record are on
the domain, the variables are in the Vercel project, and `/api/health` reports
`"email": "ok"`. If it is ever rebuilt, do not turn on Resend's "Enable
Receiving": it replaces the root MX record and stops
`info@biophotonix.co.uk` receiving mail.

Each submission sends two emails: the enquiry to you, with reply-to set to the
sender and a subject that says whether it is a general enquiry, a clinic
registration or a data-room request, and an acknowledgement to the sender that
repeats none of their message.

## Search rankings

The Wix blog lived at `/post/<slug>`. `next.config.ts` redirects those, and
`/blog`, permanently to `/news`, so the ranking follows; both still answer 308
on the live domain.

Still outstanding: confirm the Google Search Console property is
`https://www.biophotonix.co.uk` — the one the canonicals name, not an older
Wix-era variant; two `google-site-verification` records sit on the domain, so
something is already registered — then submit
`https://www.biophotonix.co.uk/sitemap.xml`.

Each page carries a unique title, a description under the ~155 characters
Google shows, and a canonical URL. The structured data is an Organization and
a WebSite joined by `@id`, a BreadcrumbList on every page below the home page,
MedicalDevice on `/technology`, FAQPage on `/clinics` (where the FAQ is), and
BlogPosting on each article.

**Social cards.** `src/app/_og/card.tsx` draws the 1200x630 image every page
shares, and the line of copy on each one is in `ogCards` in
`src/content/site.ts`. They are generated at build time, so they cost nothing
at runtime. **They have to be**: a card is drawn from files in the repo (the
two faces, the mark, an article's photograph), the function Vercel would run
to draw one on request does not carry those files, and the result is a server
error that never shows locally. Each news article's card was being drawn on
request for that reason, because its address has two parts that vary (the
article and the image's id) and `generateStaticParams` named only one: every
article's link preview was broken, and Google Search Console reported the
cards as "Server error (5xx)". A new card route under a `[param]` folder must
list every address in `generateStaticParams`, with `dynamicParams = false`;
the build's route table should show each one under it, and `npm run
test:site` fails if any page's card is not among the prerendered routes. The
two TrueType faces beside the component are committed
deliberately: the generator cannot use the woff2 that `next/font` emits, and a
build that phones Google Fonts to draw an image is a build that breaks when
that call fails. Both are SIL OFL 1.1, which permits redistribution.

**Titles are query-led; headings are not.** The `<title>` is what appears in
a search result, the `<h1>` is what someone reads on arrival, and they are
allowed to differ. `/technology`, `/vision` and `/clinics` lead with what a
person actually types — photobiomodulation for dry AMD, what dry AMD looks
like, photobiomodulation for optometry practices — while the pages keep their
own headlines. Each lands inside the ~65 characters Google displays.

They describe the mechanism rather than promising an outcome, and that is
deliberate: Revolux is a Class IIa device in development, not CE or UKCA
marked. "Dry AMD treatment" is the higher-traffic phrasing and it is also a
claim the company is not yet in a position to make, so the wording stays
where the rest of the site's copy already sits. Ask the regulatory adviser
before strengthening it.

**Sitemap dates need a hand.** `src/app/sitemap.ts` holds a real `updated`
date per page. Change a page's content, change its date. It used to send
today's date for every page on every crawl, which is worse than sending none:
a lastmod that is always "now" teaches Google to ignore the field. Articles
look after themselves, because a post carries its own date, and so do the two
pages that list them. The home page's "Latest insights" shows the newest three
articles (`latestPosts` in `src/content/posts.ts`), so its date is the later
of its hand-kept one and the newest of those three, worked out at build time;
a weekly insight moves it with no edit to the sitemap. `/news` does the same
with every article. Change anything else on either page and its hand-kept date
still needs changing.

## Typography

Headlines are Source Serif 4 and everything else is Source Sans 3, a pair
designed to work together and long used in scientific and medical publishing.
There is deliberately no monospace face anywhere: section labels are the sans
in letterspaced capitals, and figures use its tabular numerals only where
numbers align in columns. Both faces load through `next/font` in
`src/app/layout.tsx`; the roles are mapped in `globals.css`.

## Imagery

`public/images/` holds web-sized copies made by `npm run build:images` from
originals in `source-images/`, which is not committed. The originals are the
founder portrait and clinic photograph, the brand
mark, and the five Revolux V2 renders.

The team's portraits in `public/images/team/` are the exception: they were cut
from the team slide of the company's investor deck (December 2026), the only
copies it supplied, and are 256px across, which is why the About page shows
them small and round. Replace each with an original of the same file name when
the company has one. People are added to `team` in `site.ts` only once the
company has confirmed that they agree to be named and pictured, and where the
company's fact register has approved wording for someone, their line is that
wording as written. The four study clinicians are all titled "Dr", on the
company's instruction (December 2026).

The V2 renders arrive on a transparent background inside a fixed landscape
frame, so sharp's `trim` cannot find the device: it compares RGB and the
invisible pixels are not a uniform colour. `build-images.mjs` crops to the
**alpha** bounding box instead. If you add a render, drop it in
`source-images/` and add a line to the `views` list in that script. To add a photograph, drop the
original in `source-images/`, add a line to `scripts/build-images.mjs` and
run it.

The portraits in the landing page's growth figure are stock photographs from
Pexels, built by `npm run build:portraits` into two sheets of 56 faces (256px
tiles for the faces drawn largest, round the opening one, and 160px for the
rest) and a 1200px copy of the opening face, about 660 KB in all, loaded only
as the figure nears the screen. The script also writes a smaller set (192px
and 96px tiles, a 640px opening face, about 320 KB), which the figure fetches
instead when its frame is at most 800 device pixels on its shorter side, as on
a phone. The ids and the sheet's layout are in
`src/content/portraits.json`, the one place to change them; the script fetches
each by id, so nothing needs keeping outside the repo. They are illustrations,
not people known to have AMD. The source line used to say so and, at the
company's request, no longer does; bear in mind that a stock licence does not
cover presenting an identifiable person as having a medical condition.

The logo is the brand mark plus a wordmark set in type (`Logo.tsx`), because
the supplied logo has a black wordmark that vanishes on the dark palette. The
supplied logo is kept at `public/images/logo-light-bg.png`.

## Still open

The site is live; these are the things that were never finished, not a launch
gate.

- **The figures.** Most statistics in `burden.stats` still come from the Wix
  site or the company's own articles, with no source attached: 200 million
  people with AMD, 288 million by 2040, 85 to 90% dry, more than 500,000
  progressing to severe vision loss a year, twice the risk of cognitive
  decline, and vision loss in the top three most feared outcomes. The
  prevalence frame cites Wong et al., The Lancet Global Health, 2014, and the
  47% growth figure is derived from its two numbers (196 to 288 million). The
  UK cost figure is sourced. Investors will ask for the rest; a source for
  each belongs in `burden.stats` before a raise.
- **The GlobalData licence.** The source report carries "This material was
  provided by the Scottish Enterprise Research Service under agreement with
  the copyright holder. Further distribution is not permitted without express
  consent", over a "© GlobalData 2025. This product is licensed" footer. An
  earlier draft of the market figure republished its per-country table, which
  would have been distribution; that table is gone. What remains in
  `src/content/market.ts` is the company's own market model, whose population
  inputs are *derived* from the forecast and attributed to it in the footnote.
  That is a much lighter exposure, but it is still worth confirming the
  attribution wording with GlobalData or Scottish Enterprise before a raise.
- **The revenue calculator.** It is fitted to the company's worked examples
  (one, two and three patients a month generating £700, £1,600 and £2,500 of
  monthly profit), which imply £900 per patient over £200 a month fixed. If
  the pricing changes, change `clinics.calculator` in `site.ts`. The note
  under the calculator says the figures are illustrative; keep it.
- **The investors page** carries a disclaimer that it is not an offer of
  securities. Have your advisers read the page before it goes to investors.
- **The roadmap statuses** are set from the December 2025 article: design
  freeze in progress, pilot clinical evaluation next. Update
  `roadmap.stages` as milestones land.
- **The privacy policy** is the Wix text, tidied. It still describes a cookie
  banner and a cookie notice that do not exist here, because the site sets no
  cookies. Remove those lines or add the banner if analytics are introduced.
- **The founder's LinkedIn** link is Adail's personal profile; there is no
  company page yet. A company page would also be worth adding to the
  Organization schema's `sameAs`, which currently has only the personal one.
- **DMARC is `p=none`**, which reports but does not act. Moving to
  `p=quarantine` is the usual next step once nothing legitimate is failing.

## Drawing the diagrams

Two rules, both learned the hard way, apply to every annotated SVG here.

**Keep the annotations out of the artwork.** In the explainer the handle runs
down the middle of the lower half, and anything written across it collides.
Each drawing therefore puts the device in the top two thirds and every label
in a clear band beneath it. If you add a label, put it below y=400 in that
component's 640x530 space, or above y=80.

**Size annotation text in CSS, not with `fontSize`.** A 640-unit viewBox on a
350px phone halves everything, so a label sized for the desktop lands near
8px. The `CAP` and `CAP_SM` constants in the explainer and the retina diagram
set a larger size in user units on a phone and a smaller one from `md` up, so
both come out near 15px on screen.

`scripts/` has no checker for this, but the browser does: measure a text
node's `getBoundingClientRect()` against the drawn elements around it, in
screen coordinates rather than `getBBox()`, which ignores transforms and
over-reports for ellipses and diagonals.

## Contrast and text size

Every piece of text on the site was measured in the browser against the
surface actually behind it, compositing each colour through a canvas so that
Tailwind's `color-mix` opacities resolve the way they really paint. The audit
found six outright WCAG AA failures and a wide band of supporting copy sitting
between 4 and 6.5 to 1, which passes the AA floor but is tiring to read on a
near-black page.

The opacity ladder was raised so that **nothing on the site falls below
7:1, the WCAG AAA threshold**: supporting text sits at 8.5:1, ordinary body
copy near 10:1, and headings above 16:1. Ember set as text uses
`--color-ember-text`, a lighter step of the same hue, because the graphic
ember is only 6.2:1. The type scale moved up a step as well, so the smallest
text on the site is 16px.

This matters more here than on most sites: the readership is older clinicians
and the subject is loss of central vision. If you add copy, keep it at
`text-fog/70` or brighter, and re-run the audit rather than judging by eye.

## Accessibility

- Content is server-rendered visible. Scroll animations are applied after
  hydration and only to content below the fold, so a failed script or a
  missed observer can never leave the page blank.
- `prefers-reduced-motion` disables every animation, including the canvas,
  the count-up figures, the ticker, the card marks, the article covers and
  the diagrams' pulses. Each of those renders in its finished state instead.
- The explainer tabs and the calculator bars are keyboard operable, every
  diagram has a text description, and the page outline never skips a heading
  level.
