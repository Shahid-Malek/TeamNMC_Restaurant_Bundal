import { useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Art } from "./art.jsx";

/** Feature cards. They rise when they come into view, one column after the other. */
export default function Cards({ features, open, rise = true, columns = "min-[1001px]:grid-cols-4" }) {
  const list = useRef(null);
  useEffect(() => {
    if (!rise) return;
    const cards = list.current.querySelectorAll(".card");
    const seen = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      target.classList.remove("wait");
      setTimeout(() => target.style.removeProperty("--late"), 1000); // so that a hover answers at once
      seen.unobserve(target);
    }), { threshold: 0.1 });
    cards.forEach((card, i) => {
      card.classList.add("wait");
      card.style.setProperty("--late", `${(i % 4) * 90}ms`);
      seen.observe(card);
    });
    return () => seen.disconnect();
  }, [rise]);

  return (
    <ul ref={list} className={`grid grid-cols-2 gap-[clamp(14px,2.2vw,30px)] ${columns}`}>
      {features.map(({ id, name, line, who }) => (
        <li key={id}>
          <a
            className="card" href={`#/${id}`} data-card={id}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey) return; // a new tab or window
              event.preventDefault();
              open(id, event.currentTarget);
            }}
          >
            <span className="art"><Art id={id} /></span>
            <Badge className={`absolute right-3 bottom-auto left-3 top-3 z-1 rounded-md px-2.5 py-1 text-[11.5px] font-bold text-white ${who === "Guest" ? "bg-brand" : "bg-staff"}`}>{who}</Badge>
            <span className="absolute inset-x-4 bottom-4 z-1">
              <span className="block text-[clamp(15.5px,1.35vw,19px)] leading-tight font-bold">{name}</span>
              <span className="mt-1 block text-[13px] leading-snug font-medium text-white/90">{line}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
