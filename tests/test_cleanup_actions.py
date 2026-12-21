from datetime import datetime, timedelta, timezone
from scripts.cleanup_actions import choose

def test_cleanup_keeps_three_completed_per_workflow_and_active():
    now = datetime(2026, 12, 21, tzinfo=timezone.utc)
    def run(i, workflow, age, status="completed"):
        return {"id": i, "workflow_id": workflow, "status": status,
                "created_at": (now-timedelta(days=age)).isoformat()}
    runs = [run(i, 1, i) for i in range(8)]
    runs += [run(90, 1, 99, "in_progress"), run(91, 2, 60), run(92, 1, 0, "queued")]
    assert {r["id"] for r in choose(runs)} == {3, 4, 5, 6, 7}

def test_cleanup_caps_deletions():
    runs = [{"id": i, "workflow_id": 1, "status": "completed",
             "created_at": "2026-12-21T00:00:00Z"} for i in range(150)]
    selected = choose(runs)
    assert len(selected) == 100
    assert not {147, 148, 149}.intersection(r["id"] for r in selected)
