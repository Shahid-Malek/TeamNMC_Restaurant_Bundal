import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { REPO } from "./team.js";

/** `onHome` is set on a detail page, where the nav is always solid and the name leads back. `onTeam` is set on team.html. */
export default function Nav({ onHome, onTeam }) {
  const [scrolled, setScrolled] = useState(() => location.hash === "#how"); // from team.html the page starts below the hero
  useEffect(() => {
    const look = () => setScrolled(scrollY > innerHeight * 0.97);
    look();
    addEventListener("scroll", look, { passive: true });
    return () => removeEventListener("scroll", look);
  }, []);

  const home = (event) => {
    if (onTeam) return; // another page, so the browser goes there
    event.preventDefault();
    if (onHome) onHome();
    else scrollTo({ top: 0 });
  };
  return (
    <header className="nav" data-solid={Boolean(onHome || onTeam) || scrolled}>
      <a href="index.html" onClick={home} className="py-1.5 text-[26px] font-light tracking-[-0.01em]">Dineflows</a>
      {!onHome && (
        <nav aria-label="Main" className="hidden gap-11 min-[1001px]:flex">
          <a className="nav-link" href={onTeam ? "index.html#how" : "#how"}>How it works</a>
          <a className="nav-link" href="team.html" aria-current={onTeam && "page"}>Team</a>
        </nav>
      )}
      <Button asChild variant="outline" className="h-11 rounded-[9px] border-[1.5px] border-current bg-transparent px-5 text-[14px] text-current shadow-none hover:bg-white/20 hover:text-current">
        <a href={REPO} target="_blank" rel="noreferrer">GitHub</a>
      </Button>
    </header>
  );
}
