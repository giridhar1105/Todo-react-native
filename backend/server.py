"""FastAPI backend for the TaskOrbit To-Do app.

Provides:
    - JWT email/password authentication (register, login, me)
    - Task CRUD scoped to the authenticated user

Endpoints are prefixed with /api to match the Kubernetes ingress rules.
"""
from fastapi import FastAPI, APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timedelta, timezone
import jwt
import bcrypt


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
MONGO_URL = os.environ['MONGO_URL']
DB_NAME = os.environ['DB_NAME']
JWT_SECRET = os.environ.get('JWT_SECRET', 'taskorbit-dev-secret-change-me')
JWT_ALGORITHM = 'HS256'
JWT_EXPIRE_HOURS = 24 * 7  # 1 week

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="TaskOrbit API")
api_router = APIRouter(prefix="/api")
bearer_scheme = HTTPBearer(auto_error=False)


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------
class RegisterInput(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=72)
    name: Optional[str] = None


class LoginInput(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: str
    email: EmailStr
    name: Optional[str] = None
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class TaskBase(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: Optional[str] = ""
    priority: str = Field(default="medium")  # low | medium | high
    category: Optional[str] = "General"
    # ISO datetime strings kept as strings for simple JSON exchange
    scheduled_at: Optional[str] = None  # date-time the task starts
    deadline: Optional[str] = None      # deadline / due date-time


class TaskCreate(TaskBase):
    pass


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    priority: Optional[str] = None
    category: Optional[str] = None
    scheduled_at: Optional[str] = None
    deadline: Optional[str] = None
    completed: Optional[bool] = None


class TaskOut(TaskBase):
    id: str
    user_id: str
    completed: bool
    created_at: datetime
    updated_at: datetime


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))
    except Exception:
        return False


def create_access_token(user_id: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "iat": now,
        "exp": now + timedelta(hours=JWT_EXPIRE_HOURS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


async def get_current_user(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> dict:
    if creds is None or not creds.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token",
        )
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("sub")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token payload")
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "hashed_password": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


def _to_user_out(doc: dict) -> UserOut:
    return UserOut(
        id=doc["id"],
        email=doc["email"],
        name=doc.get("name"),
        created_at=doc["created_at"],
    )


def _to_task_out(doc: dict) -> dict:
    # Return a plain dict so FastAPI serialises datetimes correctly.
    return {
        "id": doc["id"],
        "user_id": doc["user_id"],
        "title": doc["title"],
        "description": doc.get("description", ""),
        "priority": doc.get("priority", "medium"),
        "category": doc.get("category", "General"),
        "scheduled_at": doc.get("scheduled_at"),
        "deadline": doc.get("deadline"),
        "completed": doc.get("completed", False),
        "created_at": doc["created_at"],
        "updated_at": doc["updated_at"],
    }


# ---------------------------------------------------------------------------
# Auth routes
# ---------------------------------------------------------------------------
@api_router.get("/")
async def root():
    return {"message": "TaskOrbit API", "status": "ok"}


@api_router.post("/auth/register", response_model=AuthResponse)
async def register(payload: RegisterInput):
    email = payload.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    now = datetime.now(timezone.utc)
    user_doc = {
        "id": str(uuid.uuid4()),
        "email": email,
        "name": payload.name or email.split("@")[0],
        "hashed_password": hash_password(payload.password),
        "created_at": now,
    }
    await db.users.insert_one(user_doc)
    token = create_access_token(user_doc["id"])
    return AuthResponse(access_token=token, user=_to_user_out(user_doc))


@api_router.post("/auth/login", response_model=AuthResponse)
async def login(payload: LoginInput):
    email = payload.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(user["id"])
    return AuthResponse(access_token=token, user=_to_user_out(user))


@api_router.get("/auth/me", response_model=UserOut)
async def me(current_user: dict = Depends(get_current_user)):
    return _to_user_out(current_user)


# ---------------------------------------------------------------------------
# Task routes
# ---------------------------------------------------------------------------
@api_router.get("/tasks", response_model=List[TaskOut])
async def list_tasks(current_user: dict = Depends(get_current_user)):
    cursor = db.tasks.find({"user_id": current_user["id"]}, {"_id": 0}).sort("created_at", -1)
    docs = await cursor.to_list(length=1000)
    return [_to_task_out(d) for d in docs]


@api_router.post("/tasks", response_model=TaskOut)
async def create_task(payload: TaskCreate, current_user: dict = Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": current_user["id"],
        "title": payload.title,
        "description": payload.description or "",
        "priority": payload.priority or "medium",
        "category": payload.category or "General",
        "scheduled_at": payload.scheduled_at,
        "deadline": payload.deadline,
        "completed": False,
        "created_at": now,
        "updated_at": now,
    }
    await db.tasks.insert_one(doc)
    return _to_task_out(doc)


@api_router.put("/tasks/{task_id}", response_model=TaskOut)
async def update_task(
    task_id: str,
    payload: TaskUpdate,
    current_user: dict = Depends(get_current_user),
):
    update_fields = {k: v for k, v in payload.dict(exclude_unset=True).items()}
    update_fields["updated_at"] = datetime.now(timezone.utc)
    result = await db.tasks.find_one_and_update(
        {"id": task_id, "user_id": current_user["id"]},
        {"$set": update_fields},
        return_document=True,
        projection={"_id": 0},
    )
    if not result:
        raise HTTPException(status_code=404, detail="Task not found")
    return _to_task_out(result)


@api_router.post("/tasks/{task_id}/toggle", response_model=TaskOut)
async def toggle_task(task_id: str, current_user: dict = Depends(get_current_user)):
    task = await db.tasks.find_one({"id": task_id, "user_id": current_user["id"]}, {"_id": 0})
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    new_status = not task.get("completed", False)
    await db.tasks.update_one(
        {"id": task_id},
        {"$set": {"completed": new_status, "updated_at": datetime.now(timezone.utc)}},
    )
    task["completed"] = new_status
    task["updated_at"] = datetime.now(timezone.utc)
    return _to_task_out(task)


@api_router.delete("/tasks/{task_id}")
async def delete_task(task_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.tasks.delete_one({"id": task_id, "user_id": current_user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"success": True}


@api_router.get("/tasks/stats")
async def task_stats(current_user: dict = Depends(get_current_user)):
    """Aggregate progress stats for the current user."""
    all_tasks = await db.tasks.find(
        {"user_id": current_user["id"]}, {"_id": 0}
    ).to_list(length=5000)
    total = len(all_tasks)
    completed = sum(1 for t in all_tasks if t.get("completed"))
    active = total - completed
    high_priority = sum(1 for t in all_tasks if t.get("priority") == "high" and not t.get("completed"))
    return {
        "total": total,
        "completed": completed,
        "active": active,
        "high_priority_active": high_priority,
        "completion_rate": round((completed / total) * 100) if total else 0,
    }


# ---------------------------------------------------------------------------
# App wiring
# ---------------------------------------------------------------------------
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
)
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
