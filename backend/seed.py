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
