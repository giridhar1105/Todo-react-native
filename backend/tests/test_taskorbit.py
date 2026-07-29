"""TaskOrbit backend regression tests."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://auth-task-manager-3.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

DEMO_EMAIL = "demo@taskorbit.app"
DEMO_PASSWORD = "demo1234"


@pytest.fixture(scope="module")
def demo_token():
    r = requests.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD}, timeout=15)
    assert r.status_code == 200, f"demo login failed: {r.status_code} {r.text}"
    return r.json()["access_token"]


@pytest.fixture(scope="module")
def new_user():
    email = f"test_{uuid.uuid4().hex[:10]}@taskorbit.app"
    r = requests.post(f"{API}/auth/register", json={"email": email, "password": "pass1234", "name": "Tester"}, timeout=15)
    assert r.status_code == 200, r.text
    data = r.json()
    assert "access_token" in data and data["user"]["email"] == email
    return data


# ---------------- Auth ----------------
class TestAuth:
    def test_register_duplicate(self, new_user):
        r = requests.post(f"{API}/auth/register", json={"email": new_user["user"]["email"], "password": "pass1234"}, timeout=15)
        assert r.status_code == 400

    def test_login_wrong_password(self):
        r = requests.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": "wrongpass"}, timeout=15)
        assert r.status_code == 401

    def test_me_requires_token(self):
        r = requests.get(f"{API}/auth/me", timeout=15)
        assert r.status_code == 401

    def test_me_with_token(self, demo_token):
        r = requests.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {demo_token}"}, timeout=15)
        assert r.status_code == 200
        assert r.json()["email"] == DEMO_EMAIL


# ---------------- Tasks CRUD ----------------
class TestTasks:
    def test_full_crud_flow(self, new_user):
        token = new_user["access_token"]
        h = {"Authorization": f"Bearer {token}"}

        # Create
        payload = {
            "title": "TEST_Task",
            "description": "desc",
            "priority": "high",
            "category": "Work",
            "deadline": "2026-12-31T10:00:00Z",
        }
        r = requests.post(f"{API}/tasks", json=payload, headers=h, timeout=15)
        assert r.status_code == 200, r.text
        task = r.json()
        assert task["title"] == "TEST_Task"
        assert task["priority"] == "high"
        assert task["completed"] is False
        tid = task["id"]

        # List (verify persistence)
        r = requests.get(f"{API}/tasks", headers=h, timeout=15)
        assert r.status_code == 200
        assert any(t["id"] == tid for t in r.json())

        # Update
        r = requests.put(f"{API}/tasks/{tid}", json={"title": "TEST_Task_Edited"}, headers=h, timeout=15)
        assert r.status_code == 200
        assert r.json()["title"] == "TEST_Task_Edited"

        # Toggle
        r = requests.post(f"{API}/tasks/{tid}/toggle", headers=h, timeout=15)
        assert r.status_code == 200
        assert r.json()["completed"] is True

        # Stats
        r = requests.get(f"{API}/tasks/stats", headers=h, timeout=15)
        assert r.status_code == 200, r.text
        s = r.json()
        for k in ("total", "completed", "active", "high_priority_active", "completion_rate"):
            assert k in s
        assert s["total"] >= 1
        assert s["completed"] >= 1

        # Delete
        r = requests.delete(f"{API}/tasks/{tid}", headers=h, timeout=15)
        assert r.status_code == 200

        # Verify deletion
        r = requests.get(f"{API}/tasks", headers=h, timeout=15)
        assert not any(t["id"] == tid for t in r.json())

        # Delete again -> 404
        r = requests.delete(f"{API}/tasks/{tid}", headers=h, timeout=15)
        assert r.status_code == 404

    def test_tasks_require_auth(self):
        r = requests.get(f"{API}/tasks", timeout=15)
        assert r.status_code == 401

    def test_task_isolation_between_users(self, new_user, demo_token):
        # Create task as new_user
        h = {"Authorization": f"Bearer {new_user['access_token']}"}
        r = requests.post(f"{API}/tasks", json={"title": "TEST_Isolated"}, headers=h, timeout=15)
        assert r.status_code == 200
        tid = r.json()["id"]

        # Try updating as demo user
        r = requests.put(
            f"{API}/tasks/{tid}",
            json={"title": "hacked"},
            headers={"Authorization": f"Bearer {demo_token}"},
            timeout=15,
        )
        assert r.status_code == 404

        # cleanup
        requests.delete(f"{API}/tasks/{tid}", headers=h, timeout=15)
