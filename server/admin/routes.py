import json
import os
import secrets

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, ConfigDict, field_validator

from server.db import connect, read_rules

router = APIRouter(prefix="/api")


class Availability(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    available: bool


class RuleChange(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    limit: int

    @field_validator("limit")
    @classmethod
    def check_limit(cls, value):
        if value not in (3, 5):
            raise ValueError("Лимит должен быть 3 или 5")
        return value


def require_admin(authorization: str = Header(default="")):
    token = os.environ.get("MENUMATE_ADMIN_TOKEN")
    if not token or not secrets.compare_digest(authorization.encode(), f"Bearer {token}".encode()):
        raise HTTPException(403, "Для изменения настроек нужен ключ администратора")


@router.get("/rules")
def rules(request: Request):
    with connect(request.app.state.db_path) as db:
        return read_rules(db)


@router.patch("/admin/rules", dependencies=[Depends(require_admin)])
def change_rules(patch: RuleChange, request: Request):
    with connect(request.app.state.db_path) as db:
        db.execute("BEGIN IMMEDIATE")
        rules = read_rules(db)
        rules["limit"] = patch.limit
        db.execute("UPDATE settings SET value=? WHERE key='rules'", (json.dumps(rules),))
        return rules


@router.patch("/admin/menu/{dish_id}", dependencies=[Depends(require_admin)])
def change_availability(dish_id: str, patch: Availability, request: Request):
    with connect(request.app.state.db_path) as db:
        result = db.execute("UPDATE menu SET available=? WHERE id=?", (patch.available, dish_id))
        if not result.rowcount:
            raise HTTPException(404, "Блюдо не найдено")
    return {"id": dish_id, "available": patch.available}
