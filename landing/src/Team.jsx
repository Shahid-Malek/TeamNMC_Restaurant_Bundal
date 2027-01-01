import { ArrowUp, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { bowl, back, eyes, mouth, steam } from "./art.jsx";
import { TEAM } from "./team.js";

/** Back to the hero. The keyboard goes there too. */
function toTop() {
  document.querySelector(".nav a").focus({ preventScroll: true });
  scrollTo({ top: 0 });
}

export default function Team() {
  const shape = "h-12 rounded-[14px] px-3.5 text-[14px] has-[>svg]:px-3.5 min-[641px]:px-5 min-[641px]:text-[15px] min-[641px]:has-[>svg]:px-5 font-semibold";
  return (
    <section id="team" className="flex min-h-[calc(100svh-var(--nav))] scroll-mt-(--nav) flex-col px-(--side) pt-[clamp(90px,13vh,150px)]" aria-labelledby="team-title">
      <h2 id="team-title" className="font-serif text-[clamp(28px,2.9vw,42px)] leading-tight">Two people built it</h2>
      <p className="mt-2 max-w-[52ch] text-[16px] font-medium text-muted">Team NMC. Third place at the Bundals hackathon in December 2026, back when this was called Restaurant Bundal.</p>
      <ul className="mt-9 border-t">
        {TEAM.map(({ name, links }) => (
          <li key={name} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5 border-b py-[clamp(22px,3.4vh,36px)]">
            <h3 className="font-serif text-[clamp(34px,5vw,72px)] leading-none">{name}</h3>
            <div className="flex flex-wrap gap-2">
              {links.map(({ label, href }) => href ? (
                <Button key={label} asChild variant="outline" className={`${shape} border-ink bg-transparent shadow-none hover:bg-ink hover:text-white`}>
                  <a href={href} target="_blank" rel="noreferrer" aria-label={`${label} of ${name}`}>{label} <ArrowUpRight /></a>
                </Button>
              ) : (
                <span key={label} className={`${shape} inline-flex items-center gap-2 border border-dashed border-ink/35 text-muted`}>{label} <small className="text-[12px]">soon</small></span>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <footer className="mt-auto flex items-end justify-between gap-6 pt-16">
        <button type="button" className="to-top" aria-label="Back to top" onClick={toTop}><ArrowUp /><ArrowUp /></button>
        <svg viewBox="28 14 144 150" className="h-40 shrink-0" role="img" aria-label="Marlo, the steam that rises from a brass bowl">
          {[back, steam, eyes, mouth, bowl].map((layer) => <image key={layer} href={layer} x="28" y="14" width="144" height="184" />)}
        </svg>
      </footer>
    </section>
  );
}
