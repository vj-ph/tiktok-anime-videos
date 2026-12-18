#!/usr/bin/env python3
"""Multi-account YouTube Data API v3 CLI for uploading/scheduling Shorts & long-form videos,
setting thumbnails/playlists, and reading/replying to viewer comments.

Uses ONE free Google Cloud Desktop OAuth client (.youtube_auth/client_secret.json) across
multiple YouTube accounts, storing separate tokens in .youtube_auth/token_<account>.json.

Examples:
  # 1. Authenticate each of your 3 accounts once
  oeif_b1_web_studio/.venv/bin/python tools/youtube_cli.py auth --account german
  oeif_b1_web_studio/.venv/bin/python tools/youtube_cli.py auth --account french
  oeif_b1_web_studio/.venv/bin/python tools/youtube_cli.py auth --account channel3

  # 2. List authenticated accounts
  oeif_b1_web_studio/.venv/bin/python tools/youtube_cli.py accounts

  # 3. Upload & schedule a Short (or full video) — use --dry-run first to inspect!
  oeif_b1_web_studio/.venv/bin/python tools/youtube_cli.py upload --account german \
    --video posts/.../clip.mp4 --post-file posts/.../instagram.txt \
    --publish-at "2026-12-20T18:30:00+01:00" --dry-run

  # 4. Read unanswered viewer comments & post an approved reply
  oeif_b1_web_studio/.venv/bin/python tools/youtube_cli.py comments --account german --unanswered
  oeif_b1_web_studio/.venv/bin/python tools/youtube_cli.py reply --account german --thread-id <ID> --text "Vielen Dank!"
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sys
from pathlib import Path

from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload

REPO_ROOT = Path(__file__).resolve().parent.parent
AUTH_DIR = REPO_ROOT / ".youtube_auth"
CLIENT_SECRET = AUTH_DIR / "client_secret.json"

SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.force-ssl",
]


def token_path(account: str) -> Path:
    safe = re.sub(r"[^a-zA-Z0-9_-]", "", account)
    if not safe:
        raise SystemExit("Invalid --account name (use letters, digits, _ or -).")
    return AUTH_DIR / f"token_{safe}.json"


def load_credentials(account: str, interactive: bool = False) -> Credentials:
    AUTH_DIR.mkdir(parents=True, exist_ok=True)
    tpath = token_path(account)
    creds = None
    if tpath.is_file():
        creds = Credentials.from_authorized_user_file(str(tpath), SCOPES)
    if creds and creds.valid:
        return creds
    if creds and creds.expired and creds.refresh_token:
        try:
            creds.refresh(Request())
            tpath.write_text(creds.to_json(), encoding="utf-8")
            return creds
        except Exception as exc:
            if not interactive:
                raise SystemExit(
                    f"Token refresh failed for '{account}' ({exc}). Re-run: auth --account {account}"
                )
    if not interactive:
        raise SystemExit(
            f"Account '{account}' is not authenticated yet. Run:\n"
            f"  oeif_b1_web_studio/.venv/bin/python tools/youtube_cli.py auth --account {account}"
        )
    if not CLIENT_SECRET.is_file():
        raise SystemExit(
            f"Missing OAuth client secret at:\n  {CLIENT_SECRET}\n"
            "Download your Desktop OAuth JSON from Google Cloud Console and save it there."
        )
    flow = InstalledAppFlow.from_client_secrets_file(str(CLIENT_SECRET), SCOPES)
    print(f"\nAuthenticating YouTube account '{account}'...")
    print("If a browser does not open automatically (WSL), Ctrl+Click the URL below and sign in to the exact Google account & YouTube channel you want:\n", flush=True)
    creds = flow.run_local_server(host="localhost", port=0, open_browser=False, prompt="select_account consent")
    tpath.write_text(creds.to_json(), encoding="utf-8")
    os.chmod(tpath, 0o600)
    return creds


def get_service(account: str, interactive: bool = False):
    creds = load_credentials(account, interactive=interactive)
    return build("youtube", "v3", credentials=creds, cache_discovery=False)


def parse_post_file(path: Path) -> tuple[str, str]:
    text = path.read_text(encoding="utf-8").strip()
    lines = text.splitlines()
    title = lines[0].strip()
    desc = "\n".join(lines[1:]).strip() if len(lines) > 1 else ""
    if len(title) > 100:
        title = title[:97].rstrip() + "..."
    return title, desc


def to_rfc3339_utc(iso_str: str) -> str:
    parsed = dt.datetime.fromisoformat(iso_str)
    if parsed.tzinfo is None:
        raise SystemExit(f"--publish-at must include a timezone offset, e.g. 2026-12-20T18:30:00+01:00 (got {iso_str!r})")
    utc_dt = parsed.astimezone(dt.timezone.utc)
    if utc_dt <= dt.datetime.now(dt.timezone.utc) + dt.timedelta(minutes=2):
        raise SystemExit(f"--publish-at must be in the future: {iso_str}")
    return utc_dt.strftime("%Y-%m-%dT%H:%M:%SZ")


def cmd_auth(args):
    yt = get_service(args.account, interactive=True)
    resp = yt.channels().list(part="snippet,statistics", mine=True).execute()
    items = resp.get("items", [])
    if not items:
        raise SystemExit("Authenticated, but no YouTube channel was found on this Google account.")
    ch = items[0]
    sn = ch["snippet"]
    st = ch.get("statistics", {})
    meta_path = AUTH_DIR / f"meta_{args.account}.json"
    meta = {
        "account": args.account,
        "channel_id": ch["id"],
        "title": sn.get("title"),
        "custom_url": sn.get("customUrl"),
        "subscribers": st.get("subscriberCount"),
        "videos": st.get("videoCount"),
    }
    meta_path.write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"AUTHENTICATED [{args.account}]: {meta['title']} ({meta['custom_url'] or meta['channel_id']}) | videos={meta['videos']} | subs={meta['subscribers']}")


def cmd_accounts(_args):
    AUTH_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Client secret: {'FOUND' if CLIENT_SECRET.is_file() else 'MISSING'} ({CLIENT_SECRET})")
    tokens = sorted(AUTH_DIR.glob("token_*.json"))
    if not tokens:
        print("No authenticated accounts yet. Run: auth --account <name>")
        return
    for tp in tokens:
        acc = tp.stem.removeprefix("token_")
        mp = AUTH_DIR / f"meta_{acc}.json"
        if mp.is_file():
            m = json.loads(mp.read_text(encoding="utf-8"))
            print(f"  - {acc}: {m.get('title')} ({m.get('custom_url') or m.get('channel_id')}) | videos={m.get('videos')}")
        else:
            print(f"  - {acc}: token present")


def cmd_playlists(args):
    yt = get_service(args.account)
    resp = yt.playlists().list(part="snippet,contentDetails", mine=True, maxResults=50).execute()
    for pl in resp.get("items", []):
        print(f"  {pl['id']}  ({pl['contentDetails'].get('itemCount', 0):3d} items)  {pl['snippet']['title']}")


def cmd_upload(args):
    video_path = Path(args.video)
    if not video_path.is_file():
        raise SystemExit(f"Video not found: {video_path}")

    title = args.title
    description = args.description or ""
    if args.post_file:
        pf_title, pf_desc = parse_post_file(Path(args.post_file))
        if not title:
            title = pf_title
        if not description:
            description = pf_desc
    if not title:
        raise SystemExit("Provide --title or --post-file.")
    if len(title) > 100:
        raise SystemExit(f"Title exceeds YouTube 100-char limit ({len(title)}): {title}")

    tags = [t.strip() for t in (args.tags or "").split(",") if t.strip()]
    status: dict = {
        "selfDeclaredMadeForKids": bool(args.made_for_kids),
    }
    if args.publish_at:
        # YouTube requires privacyStatus="private" alongside publishAt for scheduled publishing
        status["privacyStatus"] = "private"
        status["publishAt"] = to_rfc3339_utc(args.publish_at)
    else:
        status["privacyStatus"] = args.privacy

    body = {
        "snippet": {
            "title": title,
            "description": description,
            "categoryId": str(args.category_id),
            **({"tags": tags} if tags else {}),
            **({"defaultLanguage": args.lang} if args.lang else {}),
        },
        "status": status,
    }

    if args.dry_run:
        print("=== DRY RUN (no upload performed) ===")
        print(json.dumps({
            "account": args.account,
            "video": str(video_path),
            "bytes": video_path.stat().st_size,
            "thumbnail": args.thumbnail,
            "playlist": args.playlist,
            "body": body,
        }, indent=2, ensure_ascii=False))
        return

    yt = get_service(args.account)
    media = MediaFileUpload(str(video_path), mimetype="video/mp4", chunksize=8 * 1024 * 1024, resumable=True)
    req = yt.videos().insert(part="snippet,status", body=body, media_body=media, notifySubscribers=not args.no_notify)
    resp = None
    while resp is None:
        prog, resp = req.next_chunk()
        if prog:
            print(f"  upload {int(prog.progress() * 100)}%", flush=True)
    vid = resp["id"]
    print(f"UPLOADED [{args.account}]: https://youtu.be/{vid} | status={resp['status'].get('privacyStatus')} publishAt={resp['status'].get('publishAt')}")

    if args.thumbnail:
        thumb = Path(args.thumbnail)
        if not thumb.is_file():
            raise SystemExit(f"Thumbnail not found: {thumb}")
        yt.thumbnails().set(videoId=vid, media_body=MediaFileUpload(str(thumb))).execute()
        print(f"  thumbnail set: {thumb.name}")

    if args.playlist:
        yt.playlistItems().insert(
            part="snippet",
            body={
                "snippet": {
                    "playlistId": args.playlist,
                    "resourceId": {"kind": "youtube#video", "videoId": vid},
                }
            },
        ).execute()
        print(f"  added to playlist: {args.playlist}")


def cmd_comments(args):
    yt = get_service(args.account)
    ch_resp = yt.channels().list(part="id,snippet", mine=True).execute()
    my_ch_id = ch_resp["items"][0]["id"]
    resp = yt.commentThreads().list(
        part="snippet,replies",
        allThreadsRelatedToChannelId=my_ch_id,
        maxResults=min(50, args.limit),
        order="time",
        textFormat="plainText",
    ).execute()

    shown = 0
    for item in resp.get("items", []):
        sn = item["snippet"]
        top = sn["topLevelComment"]["snippet"]
        author_ch_id = top.get("authorChannelId", {}).get("value")
        replies = item.get("replies", {}).get("comments", [])
        owner_replied = any(
            r["snippet"].get("authorChannelId", {}).get("value") == my_ch_id
            for r in replies
        )
        if args.unanswered and (owner_replied or author_ch_id == my_ch_id):
            continue
        shown += 1
        print(f"\n[{shown}] thread_id={item['id']} | video=https://youtu.be/{sn['videoId']} | replies={sn.get('totalReplyCount', 0)} (owner_replied={owner_replied})")
        print(f"    by {top.get('authorDisplayName')} at {top.get('publishedAt')}:")
        print(f"    {top.get('textDisplay', '').replace(chr(10), ' ')}")
    if shown == 0:
        print("No matching comments found.")


def cmd_reply(args):
    if args.dry_run:
        print(f"DRY RUN reply to {args.thread_id} on [{args.account}]:\n  {args.text}")
        return
    yt = get_service(args.account)
    resp = yt.comments().insert(
        part="snippet",
        body={"snippet": {"parentId": args.thread_id, "textOriginal": args.text}},
    ).execute()
    print(f"REPLIED [{args.account}] comment_id={resp['id']} -> {args.text}")


def main():
    p = argparse.ArgumentParser(description="Multi-account YouTube Data API v3 CLI")
    sub = p.add_subparsers(dest="cmd", required=True)

    p_auth = sub.add_parser("auth", help="Authenticate a YouTube account via OAuth")
    p_auth.add_argument("--account", required=True, help="Local alias (e.g., german, french, third)")
    p_auth.set_defaults(func=cmd_auth)

    p_acc = sub.add_parser("accounts", help="List configured YouTube accounts")
    p_acc.set_defaults(func=cmd_accounts)

    p_pl = sub.add_parser("playlists", help="List playlists for an account")
    p_pl.add_argument("--account", required=True)
    p_pl.set_defaults(func=cmd_playlists)

    p_up = sub.add_parser("upload", help="Upload or schedule a Short or long-form video")
    p_up.add_argument("--account", required=True)
    p_up.add_argument("--video", required=True)
    p_up.add_argument("--post-file", help="Path to youtube.txt / instagram.txt (Line 1 = Title, rest = Description)")
    p_up.add_argument("--title", help="Override title (<=100 chars)")
    p_up.add_argument("--description", help="Override description")
    p_up.add_argument("--tags", help="Comma-separated tags")
    p_up.add_argument("--thumbnail", help="Custom 16:9 thumbnail image (for long-form videos)")
    p_up.add_argument("--playlist", help="Optional playlist ID to add the video to")
    p_up.add_argument("--category-id", default="27", help="YouTube category ID (default: 27 = Education)")
    p_up.add_argument("--lang", help="Default language code (e.g., de, fr)")
    p_up.add_argument("--privacy", default="private", choices=["private", "unlisted", "public"])
    p_up.add_argument("--publish-at", help="Schedule time in ISO 8601 with offset, e.g. 2026-12-20T18:30:00+01:00")
    p_up.add_argument("--made-for-kids", action="store_true")
    p_up.add_argument("--no-notify", action="store_true", help="Do not notify subscribers")
    p_up.add_argument("--dry-run", action="store_true", help="Validate & print request payload without uploading")
    p_up.set_defaults(func=cmd_upload)

    p_cm = sub.add_parser("comments", help="List recent comments on a channel")
    p_cm.add_argument("--account", required=True)
    p_cm.add_argument("--limit", type=int, default=20)
    p_cm.add_argument("--unanswered", action="store_true", help="Only show comments without an owner reply")
    p_cm.set_defaults(func=cmd_comments)

    p_rp = sub.add_parser("reply", help="Reply to a YouTube comment thread")
    p_rp.add_argument("--account", required=True)
    p_rp.add_argument("--thread-id", required=True)
    p_rp.add_argument("--text", required=True)
    p_rp.add_argument("--dry-run", action="store_true")
    p_rp.set_defaults(func=cmd_reply)

    args = p.parse_args()
    try:
        args.func(args)
    except HttpError as err:
        print(f"YouTube API error ({err.resp.status}): {err.content.decode('utf-8', 'replace')}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
