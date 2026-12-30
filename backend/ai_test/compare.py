"""Compare the AI keys in .env on this app's real job: reading a menu photo.

Run from the backend folder: .venv/bin/python ai_test/compare.py
To save money it makes 1 request per service, caps the length of each answer, never retries and stops
a service after its first failure. For more requests: ai_test/compare.py 3 (at most 5, 15 seconds apart).
One price is under a stain, so the right answer for it is null.
"""
import os
import statistics
import sys
import time
import urllib.error
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from menu_scan import GEMINI_URL, GROQ_URL, ask, read_items  # noqa: E402  (also loads .env)

RUNS = min(int(sys.argv[1]), 5) if len(sys.argv) > 1 else 1
PAUSE = 15  # seconds between requests to the same service
SERVICES = {
    "GEMINI": GEMINI_URL,
    "GROQ": GROQ_URL,
    "OPENROUTER": "https://openrouter.ai/api/v1/chat/completions",
}
PHOTO = (HERE / "menu.jpg").read_bytes()

# name: (price, extra for Full, veg)
ANSWERS = {
    "paneer tikka": (18000, 14000, True),
    "chicken 65": (21000, 18000, False),
    "veg manchurian": (16500, None, True),
    "dal tadka": (19000, None, True),
    "mutton rogan josh": (None, None, False),
    "hyderabadi chicken biryani": (115000, None, False),
    "butter naan": (4500, None, True),
    "masala chaas": (4950, None, True),
}


def score(items):
    """Correct prices, Half/Full options and veg marks, each out of 8, plus what went wrong."""
    found = {str(item.get("name")).strip().lower(): item for item in items}
    prices = options = veg = 0
    notes = [f"extra dish: {name}" for name in found.keys() - ANSWERS.keys()]
    for name, (price, full_extra, is_veg) in ANSWERS.items():
        if name not in found:
            notes.append(f"missing: {name}")
            continue
        item = found[name]
        got = item.get("price_paise")
        extras = [c.get("extra_paise") for group in item.get("options") or [] for c in group.get("choices") or []]
        prices += got == price
        options += extras == ([] if full_extra is None else [0, full_extra])
        veg += item.get("is_veg") is is_veg
        if got != price:
            notes.append(f"INVENTED PRICE: {name}" if price is None else f"{name}: {got}, not {price}")
    return prices, options, veg, notes


def explain(error, key):
    text = str(error)
    if isinstance(error, urllib.error.HTTPError):
        text += " " + error.read().decode(errors="replace")[:300]
    return " ".join(text.replace(key, "[key]").split())


def test(service):
    key = os.environ.get(f"{service}_API_KEY", "")
    model = os.environ.get(f"{service}_MODEL", "")
    if not key or not model:
        return f"{service}: no key or model in .env, skipped"
    times, scores, notes, tokens = [], [], [], []
    for run in range(RUNS):
        if run:
            time.sleep(PAUSE)
        start = time.monotonic()
        try:
            answer, usage = ask(SERVICES[service], key, model, PHOTO)
            times.append(time.monotonic() - start)
            tokens.append((usage.get("prompt_tokens", 0), usage.get("total_tokens", 0) - usage.get("prompt_tokens", 0)))
            *points, problems = score(read_items(answer))
            scores.append(points)
            notes += problems
        except Exception as error:  # report it and spend nothing more on this service
            notes.append(f"failed: {explain(error, key)}")
            break
    lines = [f"{service} ({model}): {len(scores)} of {RUNS} runs gave a usable menu"]
    if scores:
        prices, options, veg = (statistics.mean(column) for column in zip(*scores))
        lines.append(f"  time    {statistics.median(times):.1f} s typical, {max(times):.1f} s slowest")
        lines.append(f"  correct prices {prices:.1f}/8, half/full {options:.1f}/8, veg {veg:.1f}/8")
    lines += [f"  tokens  {sent} in, {received} out" for sent, received in tokens]
    lines += [f"  {notes.count(note)}x {note}" for note in dict.fromkeys(notes)]
    return "\n".join(lines)


if __name__ == "__main__":
    with ThreadPoolExecutor() as pool:
        print("\n\n".join(pool.map(test, SERVICES)))
