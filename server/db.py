"""SQLite, одна короткая транзакция на операцию. Запуск импорта: python -m server.db."""
import json
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter

from engine.recommend import DEFAULT_RULES

ROOT = Path(__file__).resolve().parents[1]
PHOTOS = ROOT / "data" / "photos"
SEED = ROOT / "data" / "menu.json"


class Dish(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    id: str = Field(pattern=r"^[a-z0-9_-]+$")
    name: str = Field(min_length=1)
    price: int = Field(ge=0)
    category: str
    ingredients: list[str]
    removable: list[str]
    allergens: list[str]
    confirmed: bool
    available: bool
    alcohol: bool = False
    tags: list[str]
    pairs: list[str]
    photo: str | None = Field(default=None, pattern=r"^/photos/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$")


def database_path():
    return Path(os.getenv("MENUMATE_DB", ROOT / "data/local/menumate.sqlite3"))


@contextmanager
def connect(path: Path):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    try:
        db.execute("PRAGMA foreign_keys = ON")
        with db:
            yield db
    finally:
        db.close()


def initialize(path: Path, *, refresh=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    with connect(path) as db:
        db.execute("""CREATE TABLE IF NOT EXISTS menu (
            id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
            price INTEGER NOT NULL CHECK(price >= 0), available INTEGER NOT NULL,
            photo TEXT, details TEXT NOT NULL)""")
        db.execute("CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)")
        db.execute("INSERT OR IGNORE INTO settings VALUES ('rules', ?)", (json.dumps(DEFAULT_RULES),))
        db.execute("""CREATE TABLE IF NOT EXISTS visits (
            id INTEGER PRIMARY KEY, table_id TEXT NOT NULL UNIQUE)""")
        db.execute("""CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY, visit_id INTEGER NOT NULL REFERENCES visits(id))""")
        db.execute("""CREATE TABLE IF NOT EXISTS guests (
            id INTEGER PRIMARY KEY, visit_id INTEGER NOT NULL REFERENCES visits(id),
            session_token TEXT NOT NULL REFERENCES sessions(token),
            UNIQUE(visit_id, session_token))""")
        db.execute("""CREATE TABLE IF NOT EXISTS cart_lines (
            id INTEGER PRIMARY KEY AUTOINCREMENT, guest_id INTEGER NOT NULL REFERENCES guests(id),
            dish_id TEXT NOT NULL REFERENCES menu(id), qty INTEGER NOT NULL CHECK(qty > 0),
            omit TEXT NOT NULL, unit_price INTEGER NOT NULL CHECK(unit_price >= 0))""")
        if not refresh and db.execute("SELECT 1 FROM menu LIMIT 1").fetchone():
            return
        dishes = TypeAdapter(list[Dish]).validate_json(SEED.read_bytes())
        ids = {dish.id for dish in dishes}
        if len(ids) != len(dishes) or not dishes:
            raise ValueError("Проверьте пустое меню или повторяющиеся ID")
        for dish in dishes:
            if not set(dish.pairs) <= ids or not set(dish.removable) <= set(dish.ingredients):
                raise ValueError(f"{dish.id}: проверьте pairs и removable")
            if dish.photo and not (PHOTOS / Path(dish.photo).name).is_file():
                raise ValueError(f"Нет файла {dish.photo}")
            details = dish.model_dump_json(exclude={"id", "name", "category", "price", "available", "photo"})
            db.execute("""INSERT INTO menu (id,name,category,price,available,photo,details)
                VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
                name=excluded.name, category=excluded.category, price=excluded.price,
                photo=excluded.photo, details=excluded.details""",
                (dish.id, dish.name, dish.category, dish.price, dish.available, dish.photo, details))


def read_menu(db):
    result = []
    for row in db.execute("SELECT * FROM menu ORDER BY rowid"):
        dish = dict(row)
        dish.update(json.loads(dish.pop("details")))
        dish["available"] = bool(dish["available"])
        result.append(dish)
    return result


def read_rules(db):
    return json.loads(db.execute("SELECT value FROM settings WHERE key='rules'").fetchone()[0])


if __name__ == "__main__":
    path = database_path()
    initialize(path, refresh=True)
    with connect(path) as db:
        print(f"{path} · позиций: {len(read_menu(db))}")
