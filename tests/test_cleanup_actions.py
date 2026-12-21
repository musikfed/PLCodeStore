from datetime import datetime, timedelta, timezone
from scripts.cleanup_actions import choose

def test_cleanup_preserves_recent_and_active():
    now = datetime(2026, 12, 21, tzinfo=timezone.utc)
    def run(i, workflow, age, status="completed"):
        return {"id": i, "workflow_id": workflow, "status": status,
                "created_at": (now-timedelta(days=age)).isoformat()}
    runs = [run(i, 1, 40+i) for i in range(13)]
    runs += [run(90, 1, 99, "in_progress"), run(91, 2, 60), run(92, 1, 1)]
    assert {r["id"] for r in choose(runs, now)} == {9, 10, 11, 12}
