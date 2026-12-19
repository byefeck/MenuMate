import json
import secrets
import os

from fastapi import APIRouter, HTTPException, Path, Request, Response
from pydantic import BaseModel, ConfigDict, Field

from server.db import connect, read_rules

router = APIRouter(prefix="/api")
COOKIE = "menumate_session"
# Движок принимает список с повтором ID на каждую порцию.
# Ограничиваем массив ссылок примерно одним МиБ на 64-битном сервере.
MAX_CART_IDS = 1024 * 1024 // 8


class Join(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", str_strip_whitespace=True)
    table: str = Field(min_length=1)


class AddLine(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    dishId: str
    qty: int = Field(gt=0, le=MAX_CART_IDS)
    omit: list[str]


@router.post("/join")
def join(body: Join, request: Request, response: Response):
    if os.getenv("MENUMATE_DEMO_TABLE") and body.table != os.environ["MENUMATE_DEMO_TABLE"]:
        raise HTTPException(404, "Столик не найден")
    with connect(request.app.state.db_path) as db:
        db.execute("INSERT OR IGNORE INTO visits(table_id) VALUES (?)", (body.table,))
        visit = db.execute("SELECT id FROM visits WHERE table_id=?", (body.table,)).fetchone()[0]
        token = request.cookies.get(COOKIE)
        if not db.execute("UPDATE sessions SET visit_id=? WHERE token=?", (visit, token)).rowcount:
            token = secrets.token_urlsafe(32)
            db.execute("INSERT INTO sessions(token, visit_id) VALUES (?, ?)", (token, visit))
            response.set_cookie(COOKIE, token, httponly=True, samesite="lax")
        db.execute("INSERT OR IGNORE INTO guests(visit_id, session_token) VALUES (?, ?)", (visit, token))
        guest_id = db.execute("SELECT id FROM guests WHERE visit_id=? AND session_token=?",
                              (visit, token)).fetchone()[0]
        return {"guestId": guest_id, "tableId": body.table, "restaurantId": "menumate",
                "limit": read_rules(db)["limit"]}


def current_guest(db, request):
    guest = db.execute("""SELECT g.id, g.visit_id FROM guests g
        JOIN sessions s ON s.token=g.session_token AND s.visit_id=g.visit_id
        WHERE s.token=?""", (request.cookies.get(COOKIE),)).fetchone()
    if guest is None:
        raise HTTPException(401, "Сначала присоединитесь к столу")
    return guest


def personal_cart(db, request):
    guest = current_guest(db, request)
    rows = db.execute("SELECT dish_id, qty FROM cart_lines WHERE guest_id=? ORDER BY id", (guest["id"],))
    return [row["dish_id"] for row in rows for _ in range(row["qty"])]


def read_cart(db, guest):
    lines = []
    mine = total = 0
    for row in db.execute("""SELECT c.id, c.guest_id AS guestId, c.dish_id AS dishId,
            c.qty, c.omit, c.unit_price AS unitPrice
        FROM cart_lines c JOIN guests g ON g.id=c.guest_id
        WHERE g.visit_id=? ORDER BY c.id""", (guest["visit_id"],)):
        line = dict(row)
        line["omit"] = json.loads(line["omit"])
        lines.append(line)
        amount = line["qty"] * line["unitPrice"]
        total += amount
        if line["guestId"] == guest["id"]:
            mine += amount
    return {"lines": lines, "myTotal": mine, "total": total}


@router.get("/cart")
def cart(request: Request):
    with connect(request.app.state.db_path) as db:
        db.execute("BEGIN")
        return read_cart(db, current_guest(db, request))


@router.post("/cart")
def add_line(body: AddLine, request: Request):
    with connect(request.app.state.db_path) as db:
        db.execute("BEGIN IMMEDIATE")
        guest = current_guest(db, request)
        dish = db.execute("SELECT price, available, details FROM menu WHERE id=?", (body.dishId,)).fetchone()
        if dish is None:
            raise HTTPException(404, "Блюдо не найдено")
        if not dish["available"]:
            raise HTTPException(409, "Блюдо больше не в наличии")
        removable = json.loads(dish["details"])["removable"]
        if len(set(body.omit)) != len(body.omit) or not set(body.omit) <= set(removable):
            raise HTTPException(422, "Проверьте список ингредиентов для удаления")
        count = db.execute("SELECT COALESCE(SUM(qty), 0) FROM cart_lines WHERE guest_id=?",
                           (guest["id"],)).fetchone()[0]
        if count + body.qty > MAX_CART_IDS:
            raise HTTPException(422, "Слишком много порций для расчёта рекомендаций")
        db.execute("""INSERT INTO cart_lines(guest_id, dish_id, qty, omit, unit_price)
            VALUES (?, ?, ?, ?, ?)""",
            (guest["id"], body.dishId, body.qty, json.dumps(body.omit), dish["price"]))
        return read_cart(db, guest)


@router.delete("/cart/{line_id}")
def delete_line(request: Request, line_id: int = Path(gt=0, le=2**63 - 1)):
    with connect(request.app.state.db_path) as db:
        db.execute("BEGIN IMMEDIATE")
        guest = current_guest(db, request)
        line = db.execute("""SELECT guest_id FROM cart_lines JOIN guests ON guests.id=guest_id
            WHERE cart_lines.id=? AND visit_id=?""", (line_id, guest["visit_id"])).fetchone()
        if line is None:
            raise HTTPException(404, "Строка не найдена")
        if line["guest_id"] != guest["id"]:
            raise HTTPException(403, "Можно удалять только свои позиции")
        db.execute("DELETE FROM cart_lines WHERE id=?", (line_id,))
        return read_cart(db, guest)
