import { useEffect, useRef } from "react";

const CLICKABLE = "a, button, [role=button]";

/** The round grey cursor. It shows only once a mouse moves, so the normal one stays if this script fails. */
export default function Cursor() {
  const dot = useRef(null);
  useEffect(() => {
    const { dataset, style } = dot.current;
    const move = (event) => {
      if (event.pointerType !== "mouse") return;
      dataset.on = true;
      dataset.over = Boolean(event.target.closest?.(CLICKABLE));
      style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
    };
    const press = (event) => { dataset.down = event.type === "pointerdown"; };
    const leave = () => { dataset.on = false; };
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerdown", press);
    addEventListener("pointerup", press);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerdown", press);
      removeEventListener("pointerup", press);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);
  return <div ref={dot} className="cursor" data-rec={new URLSearchParams(location.search).has("rec")} aria-hidden="true"><i /></div>;
}
