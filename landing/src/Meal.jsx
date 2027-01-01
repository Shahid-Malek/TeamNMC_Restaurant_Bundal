import { Button } from "@/components/ui/button";
import Cards from "./Cards.jsx";
import { FEATURES } from "./features.js";
import { REPO } from "./team.js";

export default function Meal({ open }) {
  return (
    <section id="how" className="meal relative z-11 -mt-[17vh] scroll-mt-[74px] px-(--side) pt-[7vh] max-[640px]:-mt-[8vh] max-[640px]:pt-4" aria-labelledby="how-title">
      <div className="mb-8 flex items-end justify-between gap-6">
        <div>
          <h2 id="how-title" className="font-serif text-[clamp(28px,2.9vw,42px)] leading-tight">One meal, start to finish</h2>
          <p className="mt-2 max-w-[64ch] text-[16px] font-medium text-muted">Eight things happen between the photo and the last stamp. Open one.</p>
        </div>
        <Button asChild variant="outline" className="h-11 rounded-[20px] border-[1.4px] border-ink bg-transparent px-6 shadow-none hover:bg-ink hover:text-white max-[640px]:hidden">
          <a href={`${REPO}#-features`} target="_blank" rel="noreferrer">All features</a>
        </Button>
      </div>
      <Cards features={FEATURES} open={open} />
    </section>
  );
}
