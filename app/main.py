from fastapi import FastAPI

app = FastAPI(
    title="Первая линия — API службы поддержки",
    version="1.0.0",
    docs_url="/api/swagger",
    redoc_url=None,
    openapi_url="/api/openapi.json",
)


@app.get("/api/health", tags=["system"])
def healthcheck() -> dict[str, str]:
    return {"status": "ok"}


# Дальше подключите свои роутеры и подготовку базы.
# Образ запускает именно этот объект: uvicorn main:app, а main.py реэкспортирует app.
#
# from contextlib import asynccontextmanager
# from app.database import Base, SessionLocal, engine
# from app.ml.category import ModelUnavailableError, model_cache
# from app.routers import auth, categories, comments, tickets, users
# from app.seed import seed_all
#
# @asynccontextmanager
# async def lifespan(_app: FastAPI):
#     Base.metadata.create_all(bind=engine)
#     if os.environ.get("LOAD_SEED", "1") == "1":
#         with SessionLocal() as db:
#             seed_all(db, with_tickets=True)
#     try:
#         model_cache.get()
#     except ModelUnavailableError:
#         pass
#     yield
#
# app = FastAPI(..., lifespan=lifespan)
# app.include_router(auth.router)
# app.include_router(users.router)
# app.include_router(categories.router)
# app.include_router(tickets.router)
# app.include_router(comments.router)
