import JsonLd from "@/components/JsonLd";
import { breadcrumbSchema } from "@/content/schema";
import type { Metadata } from "next";
import Image from "next/image";
import Button from "@/components/Button";
import CardMark from "@/components/CardMark";
import Reveal from "@/components/Reveal";
import SectionHeading from "@/components/SectionHeading";
import TechCard from "@/components/TechCard";
import { about, founder, partners, team } from "@/content/site";

export const metadata: Metadata = {
  /* Absolute: the site template would otherwise make this "About BioPhotonix | BioPhotonix". */
  title: { absolute: "About BioPhotonix | Glasgow Medical Technology for Dry AMD" },
  description:
    "A Glasgow medical technology company founded by an optometrist and orthoptist, developing clinician-led dry AMD treatment for use anywhere.",
  alternates: { canonical: "/about" },
};

/* On a wide screen the team's groups share one row of seven columns: a group
   takes as many columns as it has people, and lays them out that many across.
   Below 1280px a seventh of the row is too narrow for a group's heading or a
   two-line role, so the groups stack and people sit four across. */
const GROUP_SPAN: Record<number, string> = { 1: "xl:col-span-1", 2: "xl:col-span-2", 3: "xl:col-span-3", 4: "xl:col-span-4" };
const GROUP_COLS: Record<number, string> = { 1: "xl:grid-cols-1", 2: "xl:grid-cols-2", 3: "xl:grid-cols-3", 4: "xl:grid-cols-4" };

export default function AboutPage() {
  return (
    <>
      <JsonLd data={breadcrumbSchema([{ name: "About", path: "/about" }])} />
      <section className="relative overflow-hidden pb-20 pt-32 md:pb-28 md:pt-40">
        <div aria-hidden="true" className="grid-bg absolute inset-0" />
        <div className="shell relative">
          <p className="eyebrow">{about.hero.eyebrow}</p>
          <h1 className="h-display mt-5 max-w-4xl text-fog">{about.hero.title}</h1>
          <p className="lede mt-7 max-w-2xl text-fog">{about.hero.lede}</p>
        </div>
      </section>

      {/* The belief and, in three sentences, how the company came about,
          beside the founder in clinic. The landing page tells the fuller story. */}
      <section className="border-y border-line bg-ink-900 py-20 md:py-28">
        <div className="shell grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <Reveal className="lg:col-span-6">
            <p className="text-base text-fog">{about.belief.lead}</p>
            <p className="mt-6 font-display text-3xl font-semibold leading-tight text-fog md:text-5xl">{about.belief.statement}</p>
            <p className="mt-8 leading-relaxed text-fog">{about.belief.body}</p>
          </Reveal>
          <Reveal delay={0.1} className="lg:col-span-6">
            <div className="relative aspect-square overflow-hidden rounded-2xl border border-line">
              <Image src={founder.clinicImage} alt={founder.clinicAlt} fill sizes="(max-width: 1024px) 100vw, 45vw" className="object-cover" />
            </div>
          </Reveal>
        </div>
      </section>

      {/* Values */}
      <section className="shell py-20 md:py-28">
        <SectionHeading eyebrow={about.values.eyebrow} title={about.values.title} />
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {about.values.items.map((v, i) => (
            <Reveal key={v.title} delay={i * 0.08}>
              <TechCard className="h-full p-7">
                <CardMark kind={v.mark} className="h-10 w-10" />
                <h3 className="mt-5 font-display text-lg font-semibold text-fog">{v.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-fog">{v.body}</p>
              </TechCard>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Founder */}
      <section className="border-y border-line bg-ink-900 py-20 md:py-28">
        <div className="shell grid gap-12 lg:grid-cols-12 lg:gap-16">
          <Reveal className="lg:col-span-5">
            <div className="relative aspect-[6/7] overflow-hidden rounded-2xl border border-line">
              <Image src={founder.image} alt={founder.alt} fill sizes="(max-width: 1024px) 100vw, 40vw" className="object-cover object-top" />
            </div>
          </Reveal>
          <div className="lg:col-span-7">
            <SectionHeading eyebrow={founder.eyebrow} title={founder.name} />
            <Reveal>
              <p className="mt-2 text-base text-fog">
                {founder.role} &middot; {founder.qualifications.join(", ")}
              </p>
              <div className="mt-6 flex flex-col gap-4 text-fog">
                {founder.bio.map((p) => (
                  <p key={p} className="leading-relaxed">
                    {p}
                  </p>
                ))}
              </div>
              <a
                href={founder.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="link-underline mt-6 inline-block text-base text-fog hover:text-fog"
              >
                Adail on LinkedIn
              </a>
            </Reveal>
          </div>
        </div>
      </section>

      {/* The team: people grouped by what they work on, a row across on a
          wide screen as on the company's own chart, each group as wide as it
          has people. Round portraits at a modest size: the photographs the
          company has are small, and there is a line about each person, not
          a paragraph. */}
      <section className="shell py-20 md:py-28">
        <SectionHeading eyebrow={team.eyebrow} title={team.title} intro={team.intro} />
        <div className="mt-14 grid gap-x-8 gap-y-12 xl:grid-cols-7">
          {team.groups.map((g, i) => (
            <Reveal key={g.title} delay={i * 0.08} className={GROUP_SPAN[g.people.length] ?? "xl:col-span-7"}>
              <h3 className="eyebrow border-b border-line pb-3">{g.title}</h3>
              <ul className={`mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-4 ${GROUP_COLS[g.people.length] ?? "xl:grid-cols-7"}`}>
                {g.people.map((p) => (
                  <li key={p.name} className="flex flex-col items-center text-center">
                    <Image
                      src={p.image}
                      alt={`Portrait of ${p.name}`}
                      width={112}
                      height={112}
                      className="h-24 w-24 rounded-full border-2 border-teal-400/70 object-cover sm:h-28 sm:w-28"
                    />
                    <p className="mt-4 font-display text-lg font-semibold leading-snug text-fog">{p.name}</p>
                    <p className="mt-1 text-sm leading-snug text-fog">{p.role}</p>
                    {"detail" in p && <p className="mt-1 text-sm leading-snug text-fog">{p.detail}</p>}
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-14 border-t border-line pt-10">
          <h3 className="eyebrow">{partners.title}</h3>
          <ul className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-5">
            {partners.names.map((p) => (
              <li key={p.name}>
                <p className="font-display text-lg font-semibold text-fog">{p.name}</p>
                <p className="text-sm text-fog">{p.role}</p>
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal className="mt-12">
          <Button href="/contact">Work with us</Button>
        </Reveal>
      </section>
    </>
  );
}
