from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from engine.recommend import Preferences, recommend
from engine.search import SearchQuery, search_menu
from server import cart
from server.admin.routes import router
from server.db import PHOTOS, ROOT, connect, database_path, initialize, read_menu, read_rules


def create_app(path: Path | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app):
        initialize(app.state.db_path)
        yield

    app = FastAPI(title="ПоВкусу", lifespan=lifespan)
    app.state.db_path = path or database_path()
    app.include_router(router)
    app.include_router(cart.router)

    @app.get("/api/menu")
    def menu():
        with connect(app.state.db_path) as db:
            return read_menu(db)

    @app.post("/api/search")
    async def search(query: SearchQuery):
        with connect(app.state.db_path) as db:
            menu = read_menu(db)
        ids = await search_menu(query, menu)
        if ids is None:
            raise HTTPException(503, "ИИ недоступен. Используйте обычный поиск.")
        return {"ids": ids}

    @app.post("/api/recommend")
    def recommendations(profile: Preferences, request: Request, preview: str | None = None):
        with connect(app.state.db_path) as db:
            db.execute("BEGIN")
            if cart.COOKIE in request.cookies:
                profile.cart = cart.personal_cart(db, request)
            try:
                menu = read_menu(db)
                rules = read_rules(db)
                reserve = bool(preview and preview not in profile.cart)
                if preview:
                    dish = next((d for d in menu if d["id"] == preview and d["available"]), None)
                    if not dish:
                        raise HTTPException(404, "Блюдо недоступно")
                    if preview not in profile.cart:
                        profile.cart.append(preview)
                    category = dish["category"]
                    profile.stage = "main" if category == "main" else "dessert" if category == "dessert" else profile.stage
                    # Для карточки учитываем пары в обе стороны. Корзина в БД не меняется.
                    pairs = set(dish["pairs"])
                    for candidate in menu:
                        pair = preview in candidate["pairs"] or candidate["id"] in pairs
                        candidate["pairs"] = [preview] if pair else []
                    if pairs:
                        extra = [d["category"] for d in menu if d["id"] in pairs]
                        rules["stages"][profile.stage] += extra
                result = recommend(menu, profile, rules)
                if reserve:
                    for suggestion in result["items"]:
                        suggestion["reasons"] = [
                            reason.replace("После добавления останется", "Если взять оба, останется")
                            for reason in suggestion["reasons"]
                        ]
                return result
            except ValueError as exc:
                raise HTTPException(400, str(exc)) from exc

    dist = ROOT / "dist"
    app.mount("/photos", StaticFiles(directory=PHOTOS), name="photos")
    if (dist / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

    @app.get("/", include_in_schema=False)
    @app.get("/admin/", include_in_schema=False)
    def frontend():
        if not (dist / "index.html").is_file():
            raise HTTPException(503, "Выполните npm run build и перезапустите сервер")
        return FileResponse(dist / "index.html")

    return app


app = create_app()
