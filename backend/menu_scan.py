"""Read a menu photo with AI. The result is only a draft: the owner checks it before it is published."""
import base64
import json
import urllib.request

import config
from rules import ApiError

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
MAX_TOKENS = 4000  # longest answer we pay for, about 45 dishes
MAX_PRICE = 10_000_000  # paise
IMAGES = ("paneer", "dal", "biryani", "naan", "dosa", "pizza", "burger", "noodles", "salad", "dessert", "drink",
          "default")
PROMPT = f"""Read this restaurant menu photo. Reply with JSON only:
{{"items":[{{"name":"","description":"","category":"","price_paise":0,"is_veg":true,"image":"","sizes":[]}}]}}
- List every dish once, in menu order. category is the heading it is printed under.
- description is what the menu prints about the dish, otherwise "". Never invent one.
- price_paise is a whole number of paise: 120 rupees is 12000.
- If a price is covered or unreadable, it is null. Never guess a price.
- is_veg is true, false, or null when you cannot tell.
- image is the closest of: {", ".join(IMAGES)}.
- If a dish is printed with several sizes, such as Half and Full, price_paise is null and sizes is
  [{{"name":"Half","price_paise":12000}},{{"name":"Full","price_paise":20000}}] with the printed prices.
  Otherwise sizes is []. Never invent sizes."""


def read_menu(photo):
    """Ask Groq, and Gemini only if Groq fails. Each is asked once, because every request can cost money."""
    services = [("Groq", GROQ_URL, config.GROQ_API_KEY, config.GROQ_MODEL),
                ("Gemini", GEMINI_URL, config.GEMINI_API_KEY, config.GEMINI_MODEL)]
    services = [service for service in services if service[2]]
    if not services:
        raise ApiError(503, "no_ai_key", "Menu scan needs GROQ_API_KEY or GEMINI_API_KEY in .env")
    for name, url, key, model in services:
        try:
            items = read_items(ask(url, key, model, photo)[0])
        except ApiError:
            raise
        except Exception as error:  # no connection, over the limit, or an answer we cannot use
            print(f"Menu scan: {name} failed: {error!r}", flush=True)
            continue
        if not items:
            raise ApiError(422, "no_dishes", "No dishes found. Take a sharper photo of the menu.")
        return items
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

def read_items(answer):
    """The dishes in the JSON part of the answer, with or without other text around it."""
    raw = json.loads(answer[answer.index("{"):answer.rindex("}") + 1])["items"]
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
    return {
        "name": words(dish["name"], 80),
        "description": words(dish.get("description"), 200),
        "category": words(dish.get("category"), 40) or "Menu",
        "price_paise": price,
        "is_veg": dish.get("is_veg") if isinstance(dish.get("is_veg"), bool) else None,
        "image": dish.get("image") if dish.get("image") in IMAGES else "default",
        "stock": 20,
        "options": options,
    }


def words(value, longest):
    return " ".join(value.split())[:longest].strip() if isinstance(value, str) else ""


def clean_price(value):
    """A believable price, or None so that the owner has to fill it in."""
    return value if type(value) is int and 0 < value <= MAX_PRICE else None
