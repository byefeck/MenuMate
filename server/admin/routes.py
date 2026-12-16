import os
import secrets

from fastapi import APIRouter, Header, HTTPException, Request
from pydantic import BaseModel, ConfigDict

from server.db import connect, read_rules

router = APIRouter(prefix="/api")


class Availability(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    available: bool


@router.get("/rules")
def rules(request: Request):
    with connect(request.app.state.db_path) as db:
        return read_rules(db)


@router.patch("/admin/menu/{dish_id}")
def change_availability(dish_id: str, patch: Availability, request: Request,
                        authorization: str = Header(default="")):
    token = os.environ.get("MENUMATE_ADMIN_TOKEN")
    if not token or not secrets.compare_digest(authorization.encode(), f"Bearer {token}".encode()):
        raise HTTPException(403, "Для изменения меню нужен ключ администратора")
    with connect(request.app.state.db_path) as db:
        result = db.execute("UPDATE menu SET available=? WHERE id=?", (patch.available, dish_id))
        if not result.rowcount:
            raise HTTPException(404, "Блюдо не найдено")
    return {"id": dish_id, "available": patch.available}
