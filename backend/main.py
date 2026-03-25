"""
МИНИ-БЭКЕНД для учебного фронтенда.

Endpoints:
  POST /api/auth/login    - логин, возвращает access_token + user
  POST /api/auth/refresh  - обновить токен через cookie
  POST /api/auth/logout   - выйти
  GET  /api/users/me      - текущий пользователь
  GET  /api/users         - список всех пользователей (только admin)
  POST /api/users         - создать пользователя (только admin)
  DELETE /api/users/{username} - удалить пользователя (только admin)
"""

from fastapi import FastAPI, Response, Request, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import secrets

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =============================================================================
# "База данных" - просто словари в памяти
# При перезапуске сервера всё сбрасывается - это нормально для учёбы
# =============================================================================

USERS = {
    "admin": {"password": "admin123", "role": "admin"},
    "alice": {"password": "alice123", "role": "user"},
    "bob":   {"password": "bob123",   "role": "user"},
}

# access_token  -> username (живёт 15 минут в реальности, здесь без TTL для простоты)
ACCESS_TOKENS: dict[str, str] = {}

# refresh_token -> username (живёт дольше, хранится в HttpOnly cookie)
REFRESH_TOKENS: dict[str, str] = {}


# =============================================================================
# Схемы запросов/ответов (Pydantic)
# =============================================================================

class LoginRequest(BaseModel):
    username: str
    password: str

class CreateUserRequest(BaseModel):
    username: str
    password: str
    role: str = "user"


# =============================================================================
# Вспомогательные функции
# =============================================================================

def get_current_user(request: Request) -> str:
    """Достаёт username из Authorization: Bearer <token> заголовка."""
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Нет токена")
    token = auth.removeprefix("Bearer ")
    username = ACCESS_TOKENS.get(token)
    if not username:
        raise HTTPException(status_code=401, detail="Токен недействителен")
    return username

def require_admin(username: str = Depends(get_current_user)) -> str:
    """Проверяет что пользователь - администратор."""
    if USERS[username]["role"] != "admin":
        raise HTTPException(status_code=403, detail="Только для администраторов")
    return username


# =============================================================================
# Auth endpoints
# =============================================================================

@app.post("/api/auth/login")
def login(data: LoginRequest, response: Response):
    user = USERS.get(data.username)
    if not user or user["password"] != data.password:
        raise HTTPException(status_code=401, detail="Неверный логин или пароль")

    # Генерируем оба токена - случайные строки
    access_token = secrets.token_hex(32)
    refresh_token = secrets.token_hex(32)

    ACCESS_TOKENS[access_token] = data.username
    REFRESH_TOKENS[refresh_token] = data.username

    # refresh_token кладём в HttpOnly cookie - JS его не видит
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,   # <- JS не может прочитать document.cookie
        samesite="lax",
        max_age=60 * 60 * 24 * 7,  # 7 дней
    )

    return {
        "access_token": access_token,
        "user": {
            "username": data.username,
            "role": user["role"],
        }
    }


@app.post("/api/auth/refresh")
def refresh(request: Request, response: Response):
    """
    Браузер автоматически отправляет cookie при credentials: 'include'.
    Мы читаем refresh_token из cookie и выдаём новый access_token.
    """
    refresh_token = request.cookies.get("refresh_token")
    if not refresh_token:
        raise HTTPException(status_code=401, detail="Нет refresh токена")

    username = REFRESH_TOKENS.get(refresh_token)
    if not username:
        raise HTTPException(status_code=401, detail="Refresh токен недействителен")

    # Старый refresh_token удаляем, выдаём новый (ротация)
    del REFRESH_TOKENS[refresh_token]
    new_access = secrets.token_hex(32)
    new_refresh = secrets.token_hex(32)

    ACCESS_TOKENS[new_access] = username
    REFRESH_TOKENS[new_refresh] = username

    response.set_cookie(
        key="refresh_token",
        value=new_refresh,
        httponly=True,
        samesite="lax",
        max_age=60 * 60 * 24 * 7,
    )

    return {"access_token": new_access}


@app.post("/api/auth/logout")
def logout(request: Request, response: Response, username: str = Depends(get_current_user)):
    # Удаляем refresh_token из хранилища
    refresh_token = request.cookies.get("refresh_token")
    if refresh_token:
        REFRESH_TOKENS.pop(refresh_token, None)

    # Удаляем access_token
    auth = request.headers.get("Authorization", "").removeprefix("Bearer ")
    ACCESS_TOKENS.pop(auth, None)

    response.delete_cookie("refresh_token")
    return {"ok": True}


# =============================================================================
# User endpoints
# =============================================================================

@app.get("/api/users/me")
def get_me(username: str = Depends(get_current_user)):
    user = USERS[username]
    return {
        "username": username,
        "role": user["role"],
    }


@app.get("/api/users")
def get_users(admin: str = Depends(require_admin)):
    return [
        {"username": u, "role": data["role"]}
        for u, data in USERS.items()
    ]


@app.post("/api/users", status_code=201)
def create_user(data: CreateUserRequest, admin: str = Depends(require_admin)):
    if data.username in USERS:
        raise HTTPException(status_code=409, detail="Пользователь уже существует")
    USERS[data.username] = {"password": data.password, "role": data.role}
    return {"username": data.username, "role": data.role}


@app.delete("/api/users/{username}")
def delete_user(username: str, admin: str = Depends(require_admin)):
    if username not in USERS:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    if username == admin:
        raise HTTPException(status_code=400, detail="Нельзя удалить себя")
    del USERS[username]
    return {"status": "deleted"}
