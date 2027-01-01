import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { rupees, splitBill } from "./rules.js";

const BILL = 100000; // paise

/** A bill to split, with the same rule as the app. */
export default function Split() {
  const [people, setPeople] = useState(3);
  const step = "size-11 rounded-full border-ink/25 bg-white";
  return (
    <div className="rounded-[18px] bg-white p-6 shadow-[0_18px_50px_rgb(110_60_50/.14)]">
      <div className="flex items-baseline justify-between"><p className="text-[15px] font-semibold text-muted">Bill for table 3</p><p className="text-[26px] font-bold">{rupees(BILL)}</p></div>
      <div className="mt-4 flex items-center justify-between rounded-xl bg-peach/35 px-4 py-3">
        <p className="font-semibold">People paying</p>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" className={step} aria-label="One person less" disabled={people === 2} onClick={() => setPeople(people - 1)}><Minus /></Button>
          <output className="w-6 text-center text-lg font-bold tabular-nums">{people}</output>
          <Button variant="outline" size="icon" className={step} aria-label="One person more" disabled={people === 8} onClick={() => setPeople(people + 1)}><Plus /></Button>
        </div>
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-8 gap-y-2 text-[15px] font-medium">
        {splitBill(BILL, people).map((share, i) => <li key={i} className="flex justify-between"><span className="text-muted">Guest {i + 1}</span><span className="font-bold tabular-nums">{rupees(share)}</span></li>)}
      </ul>
      <p className="mt-3 text-[13px] font-medium text-muted">Demo payment, no money moves</p>
    </div>
  );
}
