"""Manual maintenance for this repository only. Default is dry run."""
from datetime import datetime, timedelta, timezone
import json
import os
from collections import defaultdict
from urllib.request import Request, urlopen

KEEP = 10
DAYS = 30
MAX_DELETE = 100
MAX_PAGES = 20

def choose(runs, now):
    cutoff = now - timedelta(days=DAYS)
    counts = defaultdict(int)
    selected = []
    for run in sorted(runs, key=lambda x: x["created_at"], reverse=True):
        if run["status"] != "completed":
            continue
        key = run["workflow_id"]
        counts[key] += 1
        created = datetime.fromisoformat(run["created_at"].replace("Z", "+00:00"))
        if counts[key] > KEEP and created < cutoff:
            selected.append(run)
    return selected[:MAX_DELETE]

def main():
    repository = os.environ["GITHUB_REPOSITORY"]
    token = os.environ["GH_TOKEN"]
    execute = os.environ.get("EXECUTE", "false").lower() == "true"
    base = "https://api.github.com/repos/" + repository + "/actions/runs"
    def api(url, method="GET"):
        req = Request(url, method=method, headers={
            "Authorization": "Bearer " + token,
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
        })
        with urlopen(req, timeout=30) as resp:
            body = resp.read()
            return json.loads(body) if body else None
    runs = {}
    for page in range(1, MAX_PAGES + 1):
        batch = api(f"{base}?per_page=100&page={page}")["workflow_runs"]
        for run in batch:
            runs[run["id"]] = run
        if len(batch) < 100:
            break
    selected = choose(runs.values(), datetime.now(timezone.utc))
    print("Mode:", "DELETE" if execute else "PREVIEW", "Candidates:", len(selected))
    print(f"Keep {KEEP} completed runs per workflow; older than {DAYS} days only.")
    for run in selected:
        print(run["id"], run["created_at"], run.get("name", ""))
        if execute:
            # Recheck the current run is finished before deleting it.
            current = api(f"{base}/{run['id']}")
            if current.get("status") == "completed":
                api(f"{base}/{run['id']}", "DELETE")
    print("Done. No source files, releases or active runs touched.")

if __name__ == "__main__":
    main()
