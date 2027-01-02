import { ArrowRight, ArrowUp, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import Marlo from "./Marlo.jsx";
import { TEAM } from "./team.js";

/** The buttons of one maker. A link that is not there yet shows a badge and cannot be clicked. */
export function Links({ of: { name, links }, className = "" }) {
  const shape = "h-12 rounded-[14px] px-3.5 text-[14px] has-[>svg]:px-3.5 min-[641px]:px-5 min-[641px]:text-[15px] min-[641px]:has-[>svg]:px-5 font-semibold";
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {links.map(({ label, href }) => href ? (
        <Button key={label} asChild variant="outline" className={`${shape} border-ink bg-transparent shadow-none hover:bg-ink hover:text-white`}>
          <a href={href} target="_blank" rel="noreferrer" aria-label={`${label} of ${name}`}>{label} <ArrowUpRight /></a>
        </Button>
      ) : (
        <span key={label} className={`${shape} inline-flex items-center gap-2 border border-dashed border-ink/40 text-muted`}>{label} <small className="rounded-full bg-brand px-2 py-0.5 text-[11px] leading-normal font-bold text-white">Soon</small></span>
      ))}
    </div>
  );
}

/** Back to the hero. The keyboard goes there too. */
function toTop() {
  document.querySelector(".nav a").focus({ preventScroll: true });
  scrollTo({ top: 0 });
}

/** The end of the page. More about the two makers is on team.html. */
export default function Team() {
  return (
    <section id="team" className="flex min-h-[calc(100svh-var(--nav))] scroll-mt-(--nav) flex-col px-(--side) pt-[clamp(70px,10vh,120px)]" aria-labelledby="team-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8">
        <h2 id="team-title" className="font-serif text-[clamp(28px,2.9vw,42px)] leading-tight">Two people built it</h2>
        <a href="team.html" className="nav-link flex items-center gap-2 text-[16px]! font-semibold!">Meet the team <ArrowRight className="size-5" /></a>
      </div>
      <p className="mt-2 max-w-[52ch] text-[16px] font-medium text-muted">Team NMC. Third place at the Bundals hackathon in December 2026, back when this was called Restaurant Bundal.</p>
      <ul className="mt-9 border-t">
        {TEAM.map((maker) => (
          <li key={maker.name} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5 border-b py-[clamp(20px,3vh,34px)]">
            <h3 className="font-serif text-[clamp(34px,5vw,72px)] leading-none">{maker.name}</h3>
            <Links of={maker} />
          </li>
        ))}
      </ul>
      <footer className="mt-auto flex items-end justify-between gap-6 pt-10">
        <button type="button" className="to-top" aria-label="Back to top" onClick={toTop}><ArrowUp /><ArrowUp /></button>
        <Marlo className="h-[clamp(160px,25svh,250px)]" />
      </footer>
    </section>
  );
}
