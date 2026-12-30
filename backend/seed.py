"""Demo restaurant: 6 tables and 12 dishes. Prices are in paise."""
import json


def group(name, choices, required=False, multi=False):
    return {"group": name, "required": required, "multi": multi,
            "choices": [{"name": n, "extra_paise": extra} for n, extra in choices.items()]}


def size(full_extra):
    return group("Size", {"Half": 0, "Full": full_extra}, required=True)


def extras(**choices):
    return group("Extras", {n.replace("_", " "): extra for n, extra in choices.items()}, multi=True)


SPICE = group("Spice", {"Mild": 0, "Medium": 0, "Hot": 0})

# name, description, category, price, veg, image, options
DISHES = [
    ("Paneer Tikka", "Grilled paneer with spices", "Starters", 22000, 1, "paneer",
     [size(12000), SPICE, extras(Extra_cheese=4000)]),
    ("Garden Salad", "Cucumber, tomato, onion and lemon", "Starters", 12000, 1, "salad", []),
    ("Dal Makhani", "Black lentils cooked slowly with butter", "Mains", 24000, 1, "dal", []),
    ("Chicken Biryani", "Basmati rice with chicken and raita", "Mains", 26000, 0, "biryani",
     [size(14000), SPICE]),
    ("Veg Hakka Noodles", "Tossed with vegetables and soy", "Mains", 19000, 1, "noodles",
     [size(8000), SPICE]),
    ("Butter Naan", "From the tandoor", "Breads", 6000, 1, "naan", [extras(Extra_butter=1500)]),
    ("Garlic Naan", "With garlic and coriander", "Breads", 7500, 1, "naan", []),
    ("Masala Dosa", "With potato filling, sambar and chutney", "South Indian", 14000, 1, "dosa", [SPICE]),
    ("Margherita Pizza", "Tomato, mozzarella and basil", "Pizza and Burgers", 28000, 1, "pizza",
     [extras(Extra_cheese=5000, Olives=3000)]),
    ("Chicken Burger", "Crispy chicken with lettuce and mayo", "Pizza and Burgers", 21000, 0, "burger",
     [SPICE, extras(Extra_cheese=4000)]),
    ("Gulab Jamun", "Two pieces, served warm", "Desserts", 9000, 1, "dessert", []),
    ("Sweet Lassi", "Chilled yoghurt drink", "Drinks", 8000, 1, "drink", []),
]

# The floor plan. Everything is in centimetres and x, y is the middle of the thing.
ROOM = ("wood", 1200, 800)
# x, y, seats, shape, seating, angle
PLACES = [
    (140, 160, 2, "round", "chairs", 90),
    (380, 170, 4, "square", "chairs", 0),
    (700, 170, 6, "long", "chairs", 0),
    (140, 430, 4, "long", "booth", 0),
    (430, 460, 8, "round", "chairs", 0),
    (800, 440, 8, "long", "chairs", 0),
]
# kind, x, y, w, h, angle
FIXTURES = [
    ("window", 250, -8, 200, 15, 0),
    ("window", 700, -8, 300, 15, 0),
    ("window", -8, 430, 200, 15, 270),
    ("door", 200, 808, 120, 15, 180),
    ("washroom", 1100, 90, 200, 180, 0),
    ("kitchen", 1040, 690, 320, 220, 0),
    ("counter", 700, 745, 260, 70, 0),
    ("plant", 50, 745, 60, 60, 0),
    ("plant", 350, 745, 60, 60, 0),
    ("plant", 1140, 250, 60, 60, 0),
]


def seed(con):
    con.execute(
        "INSERT INTO settings (id, name, wifi_name, wifi_password, review_url) VALUES (1, ?, ?, ?, ?)",
        ("Restaurant Bundals", "Bundals-Guest", "welcome123", "https://www.google.com/maps"))
    con.executemany("INSERT INTO tables (id, label) VALUES (?, ?)",
                    [(n, f"Table {n}") for n in range(1, 7)])
    con.executemany(
        "INSERT INTO menu_items (name, description, category, price_paise, is_veg, image, options)"
        " VALUES (?, ?, ?, ?, ?, ?, ?)",
        [(*dish, json.dumps(options)) for *dish, options in DISHES])


def seed_floor(con):
    fixtures = [dict(zip(("kind", "x", "y", "w", "h", "angle"), fixture)) for fixture in FIXTURES]
    con.execute("INSERT INTO floor (id, style, width, height, fixtures) VALUES (1, ?, ?, ?, ?)",
                (*ROOM, json.dumps(fixtures)))
    con.executemany("INSERT INTO places (table_id, x, y, seats, shape, seating, angle) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    [(n, *place) for n, place in enumerate(PLACES, 1)])
