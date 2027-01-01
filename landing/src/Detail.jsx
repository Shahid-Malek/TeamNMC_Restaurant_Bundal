import { useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Art, STAR } from "./art.jsx";
import Cards from "./Cards.jsx";
import { FEATURES, SEEN } from "./features.js";
import Nav from "./Nav.jsx";
import Split from "./Split.jsx";
import { lookAt } from "./rules.js";
import { REPO } from "./team.js";

const PART = { Owner: "For the owner", Guest: "For the guests", Kitchen: "For the kitchen" };

function Page({ feature: { id, name, who, about, closeups, facts }, open }) {
  const [near, setNear] = useState(null); // the close-up that the picture shows
  const at = FEATURES.findIndex((feature) => feature.id === id);
  const next = [1, 2, 3, 4].map((step) => FEATURES[(at + step) % FEATURES.length]);
  const { scale, x, y } = near ? lookAt(near, SEEN) : { scale: 1, x: 0, y: 0 };
  return (
    <div className="px-(--side) pt-[calc(var(--nav)+28px)] pb-24">
      <Breadcrumb>
        <BreadcrumbList className="text-[13px] font-medium text-ink">
          <BreadcrumbItem><BreadcrumbLink href="./" className="underline-offset-4 hover:underline" onClick={(event) => { event.preventDefault(); open(null); }}>Home</BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>{PART[who]}</BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbPage className="text-muted">{name}</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="mt-6 grid items-start gap-[clamp(28px,4.5vw,72px)] min-[1001px]:grid-cols-[1.18fr_1fr]">
        <div className="min-w-0">
          <div className="picture"><div style={{ transform: `scale(${scale}) translate(${-x / SEEN.width * 100}%, ${-y / SEEN.height * 100}%)` }}><Art id={id} view={`0 0 ${SEEN.width} ${SEEN.height}`} /></div></div>
          <div className="detail-rise mt-4 grid grid-cols-3 gap-4">
            {closeups.map((closeup, i) => (
              <button key={closeup.text} type="button" className="closeup" style={{ "--n": i }} aria-pressed={near === closeup} onClick={() => setNear(near === closeup ? null : closeup)}>
                <Art id={id} view={`${closeup.x} ${closeup.y} ${closeup.size} ${closeup.size}`} />
                {closeup.text}
              </button>
            ))}
          </div>
        </div>

        <div className="detail-rise min-w-0">
          <DialogTitle className="font-serif text-[clamp(32px,3.1vw,46px)] leading-[1.1] font-normal" style={{ "--n": 1 }}>{name}</DialogTitle>
          <DialogDescription className="mt-4 max-w-[56ch] text-[17px] leading-relaxed font-medium text-ink" style={{ "--n": 2 }}>{about}</DialogDescription>
          {id === "split-bill" && <div className="mt-7" style={{ "--n": 3 }}><Split /></div>}
          <ul className="mt-7 border-t" style={{ "--n": 4 }}>
            {facts.map((fact) => (
              <li key={fact} className="flex gap-3.5 border-b py-3.5 text-[15.5px] leading-snug font-medium">
                <svg viewBox="0 0 64 64" className="mt-[3px] size-3.5 shrink-0 fill-brand" aria-hidden="true"><path d={STAR} /></svg>{fact}
              </li>
            ))}
          </ul>
          <Button asChild className="mt-7 h-[54px] rounded-2xl px-7 text-[16px] font-bold has-[>svg]:px-6" style={{ "--n": 5 }}>
            <a href={REPO} target="_blank" rel="noreferrer">See the code <ArrowUpRight className="size-5" /></a>
          </Button>
        </div>
      </div>

      <h3 className="mt-20 mb-7 font-serif text-[clamp(24px,2.3vw,34px)]">What happens next</h3>
      <Cards features={next} open={open} rise={false} />
    </div>
  );
}

/** A feature over the whole screen. The dialog keeps the keyboard inside, closes with Escape and gives the focus back. */
export default function Detail({ feature, open }) {
  const page = useRef(null), last = useRef(null);
  if (feature) last.current = feature.id;
  useLayoutEffect(() => { page.current?.scrollTo({ top: 0, behavior: "instant" }); }, [feature]);
  return (
    <Dialog open={Boolean(feature)} onOpenChange={() => open(null)}>
      <DialogContent
        ref={page} showCloseButton={false}
        className="inset-0 block h-dvh w-full max-w-none translate-none overflow-x-clip overflow-y-auto rounded-none border-0 bg-[linear-gradient(var(--peach)_180px,#fff_470px)] p-0 sm:max-w-none"
        onOpenAutoFocus={(event) => { event.preventDefault(); page.current.focus(); }}
        onCloseAutoFocus={(event) => { event.preventDefault(); document.querySelector(`.meal [data-card="${last.current}"]`)?.focus({ preventScroll: true }); }}
      >
        {feature && <><Nav onHome={() => open(null)} /><Page key={feature.id} feature={feature} open={open} /></>}
      </DialogContent>
    </Dialog>
  );
}
