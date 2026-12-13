#!/usr/bin/env python3
"""Submit, poll, and collect the 8 December listening images via the fide A2 gemini-nano-banana-2.1 batch generator."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

FIDE_GEN_DIR = Path("/home/ronggong/lang/german/german_exam_books/a2/listening_fide_v2")
sys.path.insert(0, str(FIDE_GEN_DIR))
import generate_image_batch as batch_gen  # noqa: E402

HERE = Path(__file__).resolve().parent
MANIFEST = HERE / "batch_prompts.json"
JOB_FILE = HERE / "batch_job.json"
OUT_DIR = HERE / "generated"


def load_pairs() -> list[tuple[str, str]]:
    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    return [(item["id"], item["prompt"]) for item in data["prompts"]]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cmd", choices=("preview", "submit", "status", "collect"))
    args = parser.parse_args()
    pairs = load_pairs()

    if args.cmd == "preview":
        payload = batch_gen.payload_for(pairs, "1K")
        print(f"Model: {batch_gen.MODEL} | Requests: {len(pairs)} | IDs: {[k for k, _ in pairs]}")
        print(f"Endpoint: {batch_gen.API}/models/{batch_gen.MODEL}:batchGenerateContent")
        print(f"Payload size: {len(json.dumps(payload, ensure_ascii=False))} bytes")
        return 0

    if args.cmd == "submit":
        if JOB_FILE.exists():
            raise SystemExit(f"Job file already exists: {JOB_FILE}; check status before resubmitting.")
        payload = batch_gen.payload_for(pairs, "1K")
        payload["batch"]["displayName"] = "december-2026-fide-tef-listening-images"
        response = batch_gen.api_request(f"/models/{batch_gen.MODEL}:batchGenerateContent", payload)
        job_name = response.get("name", "")
        JOB_FILE.write_text(json.dumps({
            "model": batch_gen.MODEL,
            "job_name": job_name,
            "ids": [k for k, _ in pairs],
            "response": response,
        }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Submitted batch job: {job_name} -> {JOB_FILE}")
        return 0

    job = batch_gen.load_job(JOB_FILE)
    batch = batch_gen.get_batch(job)
    state = batch_gen.batch_state(batch)
    print(f"Job {job['job_name']} state: {state}")

    if args.cmd == "collect":
        written, errors = batch_gen.collect_results(batch, job, OUT_DIR)
        print(f"Collected {written}/{len(job['ids'])} images into {OUT_DIR}")
        if errors:
            for err in errors:
                print(f"  ERROR: {err}", file=sys.stderr)
            return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
