import { Art } from "./art.jsx";

/** The banner across a corner. It says who a feature is for: Owner, Guest or Kitchen. */
export const Ribbon = ({ who }) => <p className="ribbon" data-who={who}><span>{who}</span></p>;

/** A click opens the detail here. With a key held down, the browser opens a new tab or window. */
export const opens = (open, id, from) => (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  open(id, from && event.currentTarget);
};

/** The small cards below a detail. */
export default function Cards({ features, open }) {
  return (
    <ul className="grid grid-cols-2 gap-[clamp(14px,2.2vw,30px)] min-[1001px]:grid-cols-4">
      {features.map(({ id, name, line, who }) => (
        <li key={id}>
          <a className="card" href={`#/${id}`} data-card={id} onClick={opens(open, id, true)}>
            <span className="art"><Art id={id} /></span>
            <Ribbon who={who} />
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
