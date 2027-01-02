import "./index.css";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import Marlo from "./Marlo.jsx";
import Nav from "./Nav.jsx";
import { Links } from "./Team.jsx";
import { TEAM } from "./team.js";

/** Each maker as a paper menu, like the one that Dineflows reads. */
const Menu = ({ maker }) => (
  <article className="team-menu">
    <h2 className="text-center font-serif text-[clamp(27px,3vw,44px)] leading-[1.05]">{maker.name}</h2>
    <p className="mt-2.5 border-b border-current/80 pb-5 text-center font-serif text-[17px]">{maker.role}</p>
    <h3 className="mt-7 text-center font-serif text-[22px]">Cooked for Dineflows</h3>
    <ul className="mt-3 grid gap-1.5 text-center font-serif text-[17px] leading-snug">{maker.built.map((part) => <li key={part}>{part}</li>)}</ul>
    <h3 className="mt-8 text-center font-serif text-[22px]">From the same kitchen</h3>
    <ul className="mt-4 grid gap-4">
      {maker.work.map(({ title, text, href }) => (
        <li key={title}>
          <a href={href} target="_blank" rel="noreferrer" className="group block font-serif leading-snug">
            <span className="flex items-baseline text-[19px]"><span className="underline-offset-4 group-hover:underline">{title}</span><i className="mx-2 grow border-b-2 border-dotted border-current/45" /><ArrowUpRight className="size-5 shrink-0 self-center transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></span>
            <span className="text-[15.5px] text-[#5b4636]">{text}</span>
          </a>
        </li>
      ))}
    </ul>
    <Links of={maker} className="mt-8 justify-center border-t border-current/80 pt-6" />
  </article>
);

const TeamPage = () => (
  <>
    <Nav onTeam />
    <main className="team-page">
      <img src="./photos/dal.webp" alt="" className="bowl-1" />
      <img src="./photos/thali.webp" alt="" className="bowl-2" />
      <h1 className="loud relative">Two people,<br />one kitchen</h1>
      <p className="relative mt-5 max-w-[40ch] text-[clamp(17px,1.5vw,22px)] leading-snug font-semibold">Team NMC. We built Dineflows at the Bundals hackathon in December 2026 and took third place.</p>
      <div className="relative mt-[clamp(36px,6vh,64px)] grid items-start gap-[clamp(28px,4vw,64px)] min-[901px]:grid-cols-2">
        {TEAM.map((maker) => <Menu key={maker.name} maker={maker} />)}
      </div>
      <footer className="relative mt-16 flex items-end justify-between gap-3">
        <Button asChild className="mb-10 h-[54px] rounded-2xl bg-ink px-6 text-[16px] font-bold text-white hover:bg-ink hover:opacity-85 has-[>svg]:px-6"><a href="index.html"><ArrowLeft className="size-5" /> Back home</a></Button>
        <Marlo className="h-[min(27svh,250px,38vw)]" />
      </footer>
    </main>
  </>
);

const root = createRoot(document.getElementById("root"));
flushSync(() => root.render(<TeamPage />)); // as in main.jsx
