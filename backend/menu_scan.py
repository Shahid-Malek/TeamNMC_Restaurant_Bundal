"""Read a menu photo with AI. The result is only a draft: the owner checks it before it is published."""
import base64
import json
import re
import urllib.request

import config
from rules import ApiError

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
MAX_TOKENS = 4000  # longest answer we pay for, about 45 dishes
MAX_PRICE = 10_000_000  # paise
MAX_PERCENT = 90  # largest discount an offer can give
MAX_OFFERS = 20
# Words that limit a deal to some days or hours. "Every day" does not.
SOMETIMES = re.compile(r"\d\s*[ap]\.?m\b|\b(mon|tues|wednes|thurs|fri|satur|sun|week)days?\b|\bweekends?\b", re.I)
IMAGES = ("paneer", "dal", "biryani", "naan", "dosa", "pizza", "burger", "noodles", "salad", "dessert", "drink",
          "default")
PROMPT = f"""Read this restaurant menu photo. Reply with JSON only:
{{"items":[{{"name":"","description":"","category":"","price_paise":0,"is_veg":true,"image":"","sizes":[],
"recommended":false,"special":false,"special_paise":null}}],
"offers":[{{"title":"","detail":"","percent":null,"category":null,"min_paise":0}}]}}
- List every dish once, in menu order. category is the heading it is printed under.
- description is what the menu prints about the dish, otherwise "". Never invent one.
- price_paise is a whole number of paise: 120 rupees is 12000.
- If a price is covered or unreadable, it is null. Never guess a price.
- is_veg is true, false, or null when you cannot tell.
- image is the closest of: {", ".join(IMAGES)}.
- If a dish is printed with several sizes, such as Half and Full, price_paise is null and sizes is
  [{{"name":"Half","price_paise":12000}},{{"name":"Full","price_paise":20000}}] with the printed prices.
  Otherwise sizes is []. Never invent sizes.
- recommended is true only if the menu marks the dish, for example: recommended, chef's special, must try,
  bestseller, popular, or a star that the menu explains. Otherwise false.
- special is true only if the dish is printed as today's special or special of the day. If a lower price is
  printed for that, special_paise is the lower price and price_paise the normal one. Otherwise special_paise is null.
- offers lists every deal or discount printed anywhere on the menu, such as in a banner, box or footer. Never invent one.
  title is a short name. detail is the rest of what is printed about it, such as days and times.
  percent is a whole number only for "N% off", otherwise null.
  category is the menu heading it is limited to, or null for everything. min_paise is the smallest bill it needs, or 0.
- Without offers, offers is []."""


def read_menu(photo):
    """Ask Groq, and Gemini only if Groq fails. Each is asked once, because every request can cost money."""
    services = [("Groq", GROQ_URL, config.GROQ_API_KEY, config.GROQ_MODEL),
                ("Gemini", GEMINI_URL, config.GEMINI_API_KEY, config.GEMINI_MODEL)]
    services = [service for service in services if service[2]]
    if not services:
        raise ApiError(503, "no_ai_key", "Menu scan needs GROQ_API_KEY or GEMINI_API_KEY in .env")
    for name, url, key, model in services:
        try:
            answer = ask(url, key, model, photo)[0]
            items, offers = read_items(answer), read_offers(answer)
        except ApiError:
            raise
        except Exception as error:  # no connection, over the limit, or an answer we cannot use
            print(f"Menu scan: {name} failed: {error!r}", flush=True)
            continue
        if not items and not offers:
            raise ApiError(422, "no_dishes", "No dishes found. Take a sharper photo of the menu.")
        return {"items": items, "offers": offers}
    raise ApiError(502, "scan_failed", "The menu could not be read. Wait a minute, then try again.")


def ask(url, key, model, photo):
    """Send one request. Return the answer's text and how many tokens it used."""
    image = {"url": "data:image/jpeg;base64," + base64.b64encode(photo).decode()}
    body = {"model": model, "temperature": 0, "max_tokens": MAX_TOKENS, "messages": [{"role": "user", "content": [
        {"type": "text", "text": PROMPT}, {"type": "image_url", "image_url": image}]}]}
    if url == GEMINI_URL:
        body["reasoning_effort"] = "low"  # thinking is billed as output
    request = urllib.request.Request(url, json.dumps(body).encode(), {
        "Authorization": f"Bearer {key}", "Content-Type": "application/json", "User-Agent": "menu-scan/1.0"})
    with urllib.request.urlopen(request, timeout=40) as response:
        data = json.load(response)
    answer = data["choices"][0]
    if answer.get("finish_reason") == "length":
        raise ApiError(422, "menu_too_long", "This menu is too long for one photo. Scan one part at a time.")
    return answer["message"]["content"], data.get("usage", {})


# Never trust the answer: keep only what a menu item can hold.

def read_json(answer):
    """The JSON part of the answer, with or without other text around it."""
    return json.loads(answer[answer.index("{"):answer.rindex("}") + 1])


def read_offers(answer):
    raw = read_json(answer).get("offers")
    return [clean_offer(offer) for offer in (raw if isinstance(raw, list) else [])[:MAX_OFFERS]
            if isinstance(offer, dict) and words(offer.get("title"), 60)]


def clean_offer(offer):
    percent, title, detail = offer.get("percent"), words(offer["title"], 60), words(offer.get("detail"), 120)
    if type(percent) is not int or not 1 <= percent <= MAX_PERCENT:
        percent = None
    if percent and SOMETIMES.search(f"{title} {detail}"):
        # A percent comes off the bill all day, so a deal for some hours is only shown as text.
        detail = detail if "%" in title + detail else words(f"{percent}% off. {detail}", 120)
        percent = None
    return {
        "title": title,
        "detail": detail,
        "percent": percent,
        "category": words(offer.get("category"), 40) or None,
        "min_paise": clean_price(offer.get("min_paise")) or 0,
        "active": True,
    }


def read_items(answer):
    raw = read_json(answer)["items"]
    if not isinstance(raw, list):
        raise ValueError("items is not a list")
    return [clean(dish) for dish in raw if isinstance(dish, dict) and words(dish.get("name"), 80)]


def clean(dish):
    price, options = clean_price(dish.get("price_paise")), []
    sizes = dish.get("sizes") if isinstance(dish.get("sizes"), list) else []
    sizes = {words(s.get("name"), 40): clean_price(s.get("price_paise")) for s in sizes if isinstance(s, dict)}
    sizes.pop("", None)
    if len(sizes) > 1:
        price = min((p for p in sizes.values() if p), default=None)
        options = [{"group": "Size", "required": True, "multi": False, "choices": [
            {"name": name, "extra_paise": p and p - price} for name, p in sizes.items()]}]
    special_price = clean_price(dish.get("special_paise"))
    return {
        "name": words(dish["name"], 80),
        "description": words(dish.get("description"), 200),
        "category": words(dish.get("category"), 40) or "Menu",
        "price_paise": price,
        "is_veg": dish.get("is_veg") if isinstance(dish.get("is_veg"), bool) else None,
        "image": dish.get("image") if dish.get("image") in IMAGES else "default",
        "stock": 20,
        "options": options,
        "recommended": dish.get("recommended") is True,
        "special": dish.get("special") is True,
        "special_paise": special_price if price and special_price and special_price < price else None,
    }


def words(value, longest):
    return " ".join(value.split())[:longest].strip() if isinstance(value, str) else ""


def clean_price(value):
    """A believable price, or None so that the owner has to fill it in."""
    return value if type(value) is int and 0 < value <= MAX_PRICE else None
