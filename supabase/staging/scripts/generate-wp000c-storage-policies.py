#!/usr/bin/env python3
"""Generate staging storage policy SQL from production catalog (WP-000C, read-only MCP 2025-12-02)."""
from __future__ import annotations

from pathlib import Path

# Production fobudrkniacatvilbofw storage.objects policies (names + expressions only; no secrets).
POLICIES = [
    ("Allow authenticated uploads to profile posts", "INSERT", "{public}", None, "((bucket_id = 'profile_posts'::text) AND (auth.uid() IS NOT NULL))", "PERMISSIVE"),
    ("Allow authenticated uploads to stories", "INSERT", "{public}", None, "((bucket_id = 'stories'::text) AND (auth.uid() IS NOT NULL))", "PERMISSIVE"),
    ("Allow avatar uploads", "INSERT", "{authenticated}", None, "(bucket_id = 'avatars'::text)", "PERMISSIVE"),
    ("Allow avatar viewing", "SELECT", "{public}", "(bucket_id = 'avatars'::text)", None, "PERMISSIVE"),
    ("Allow reads", "SELECT", "{public}", "true", None, "PERMISSIVE"),
    ("Allow uploads", "INSERT", "{authenticated}", None, "true", "PERMISSIVE"),
    ("Allow uploads 1ym93gt_0", "INSERT", "{public}", None, "(bucket_id = 'screenshots'::text)", "PERMISSIVE"),
    ("Allow users to delete own profile posts", "DELETE", "{public}", "((bucket_id = 'profile_posts'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", None, "PERMISSIVE"),
    ("Allow users to delete own stories", "DELETE", "{public}", "((bucket_id = 'stories'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", None, "PERMISSIVE"),
    ("Allow viewing 1ym93gt_0", "SELECT", "{public}", "(bucket_id = 'screenshots'::text)", None, "PERMISSIVE"),
    ("Public can view avatars", "SELECT", "{public}", "true", None, "PERMISSIVE"),
    ("Public read access for profile posts", "SELECT", "{public}", "(bucket_id = 'profile_posts'::text)", None, "PERMISSIVE"),
    ("Users can upload avatars", "INSERT", "{authenticated}", None, "((auth.uid())::text = (storage.foldername(name))[1])", "PERMISSIVE"),
    ("ai_coach_attachments_insert_own", "INSERT", "{authenticated}", None, "((bucket_id = 'ai-coach-attachments'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]) AND (NOT guest_session_is_read_only()))", "PERMISSIVE"),
    ("ai_coach_attachments_select_own", "SELECT", "{authenticated}", "((bucket_id = 'ai-coach-attachments'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", None, "PERMISSIVE"),
    ("avatars_storage_delete_own", "DELETE", "{authenticated}", "((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", None, "PERMISSIVE"),
    ("avatars_storage_insert_own", "INSERT", "{authenticated}", None, "((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", "PERMISSIVE"),
    ("avatars_storage_insert_room_images", "INSERT", "{authenticated}", None, "((bucket_id = 'avatars'::text) AND ((storage.foldername(name))[1] = 'room-images'::text))", "PERMISSIVE"),
    ("avatars_storage_update_own", "UPDATE", "{authenticated}", "((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", None, "PERMISSIVE"),
    ("avatars_storage_update_room_images", "UPDATE", "{authenticated}", "((bucket_id = 'avatars'::text) AND ((storage.foldername(name))[1] = 'room-images'::text))", None, "PERMISSIVE"),
    ("csv_support_storage_delete_own", "DELETE", "{authenticated}", "((bucket_id = 'csv-support'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", None, "PERMISSIVE"),
    ("csv_support_storage_insert_own", "INSERT", "{authenticated}", None, "((bucket_id = 'csv-support'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", "PERMISSIVE"),
    ("csv_support_storage_select_admin", "SELECT", "{authenticated}", "((bucket_id = 'csv-support'::text) AND (EXISTS ( SELECT 1\n   FROM admin_users au\n  WHERE (au.user_id = auth.uid()))))", None, "PERMISSIVE"),
    ("csv_support_storage_select_own", "SELECT", "{authenticated}", "((bucket_id = 'csv-support'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", None, "PERMISSIVE"),
    ("demo_media_public_read", "SELECT", "{anon,authenticated}", "((bucket_id = 'demo-media'::text) AND (name ~~ 'demo/%'::text))", None, "PERMISSIVE"),
    ("draft_media_delete_own", "DELETE", "{authenticated}", "((bucket_id = 'draft-media'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]) AND (NOT guest_session_is_read_only()))", None, "PERMISSIVE"),
    ("draft_media_insert_own", "INSERT", "{authenticated}", None, "((bucket_id = 'draft-media'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]) AND (NOT guest_session_is_read_only()))", "PERMISSIVE"),
    ("draft_media_select_own", "SELECT", "{authenticated}", "((bucket_id = 'draft-media'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]) AND (NOT guest_session_is_read_only()))", None, "PERMISSIVE"),
    ("draft_media_update_own", "UPDATE", "{authenticated}", "((bucket_id = 'draft-media'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]) AND (NOT guest_session_is_read_only()))", "((bucket_id = 'draft-media'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]) AND (NOT guest_session_is_read_only()))", "PERMISSIVE"),
    ("group_avatars_storage_delete_participant", "DELETE", "{authenticated}", "((bucket_id = 'group-avatars'::text) AND (NOT guest_session_is_read_only()) AND group_avatar_storage_object_allowed(name))", None, "PERMISSIVE"),
    ("group_avatars_storage_insert_participant", "INSERT", "{authenticated}", None, "((bucket_id = 'group-avatars'::text) AND (NOT guest_session_is_read_only()) AND group_avatar_storage_object_allowed(name))", "PERMISSIVE"),
    ("group_avatars_storage_select", "SELECT", "{anon,authenticated}", "(bucket_id = 'group-avatars'::text)", None, "PERMISSIVE"),
    ("group_avatars_storage_update_participant", "UPDATE", "{authenticated}", "((bucket_id = 'group-avatars'::text) AND (NOT guest_session_is_read_only()) AND group_avatar_storage_object_allowed(name))", "((bucket_id = 'group-avatars'::text) AND (NOT guest_session_is_read_only()) AND group_avatar_storage_object_allowed(name))", "PERMISSIVE"),
    ("guest_readonly_no_storage_delete", "DELETE", "{authenticated}", "(NOT guest_session_is_read_only())", None, "RESTRICTIVE"),
    ("guest_readonly_no_storage_insert", "INSERT", "{authenticated}", None, "(NOT guest_session_is_read_only())", "RESTRICTIVE"),
    ("guest_readonly_no_storage_update", "UPDATE", "{authenticated}", "(NOT guest_session_is_read_only())", "(NOT guest_session_is_read_only())", "RESTRICTIVE"),
    ("message_audio_storage_delete_own", "DELETE", "{authenticated}", "((bucket_id = 'message-audio'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", None, "PERMISSIVE"),
    ("message_audio_storage_insert_own", "INSERT", "{authenticated}", None, "((bucket_id = 'message-audio'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", "PERMISSIVE"),
    ("message_audio_storage_update_own", "UPDATE", "{authenticated}", "((bucket_id = 'message-audio'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", None, "PERMISSIVE"),
    ("profile_posts_storage_insert", "INSERT", "{authenticated}", None, "((bucket_id = 'profile_posts'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", "PERMISSIVE"),
    ("reels_storage_delete_own", "DELETE", "{public}", "((bucket_id = 'reels'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", None, "PERMISSIVE"),
    ("reels_storage_insert", "INSERT", "{authenticated}", None, "((bucket_id = 'reels'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", "PERMISSIVE"),
    ("reels_storage_select", "SELECT", "{public}", "(bucket_id = 'reels'::text)", None, "PERMISSIVE"),
    ("reels_storage_update_own", "UPDATE", "{public}", "((bucket_id = 'reels'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", None, "PERMISSIVE"),
    ("screenshots_storage_delete_own", "DELETE", "{authenticated}", "((bucket_id = 'screenshots'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", None, "PERMISSIVE"),
    ("screenshots_storage_insert_own", "INSERT", "{authenticated}", None, "((bucket_id = 'screenshots'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", "PERMISSIVE"),
    ("screenshots_storage_update_own", "UPDATE", "{authenticated}", "((bucket_id = 'screenshots'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", None, "PERMISSIVE"),
    ("stories_storage_insert", "INSERT", "{authenticated}", None, "((bucket_id = 'stories'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]))", "PERMISSIVE"),
    ("stories_storage_select", "SELECT", "{anon,authenticated}", "((bucket_id = 'stories'::text) AND story_storage_object_readable(name))", None, "PERMISSIVE"),
]


def roles_clause(roles: str) -> str:
    inner = roles.strip("{}")
    parts = [p.strip() for p in inner.split(",") if p.strip()]
    return ", ".join(parts)


def qident(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'


def emit_policy(name: str, cmd: str, roles: str, qual: str | None, check: str | None, permissive: str) -> list[str]:
    ident = qident(name)
    lines = [
        f"drop policy if exists {ident} on storage.objects;",
        f"create policy {ident}",
        "  on storage.objects",
        f"  as {permissive.lower()}",
        f"  for {cmd.lower()}",
    ]
    r = roles_clause(roles)
    if r:
        lines.append(f"  to {r}")
    if qual:
        lines.append(f"  using ({qual})")
    if check:
        lines.append(f"  with check ({check})")
    lines.append(";")
    lines.append("")
    return lines


def main() -> None:
    root = Path(__file__).resolve().parents[1]
    out = root / "bootstrap" / "003_wp000c_storage_policies.sql"
    body = [
        "-- WP-000C: storage.objects RLS aligned to production catalog (read-only MCP 2025-12-02).",
        "-- Includes legacy dashboard policies still present in production.",
        "\\set ON_ERROR_STOP on",
        "-- storage.objects RLS is platform-owned; policies only.",
        "",
    ]
    for row in POLICIES:
        body.extend(emit_policy(*row))
    body.append("select 'wp000c_storage_policies applied' as result;")
    body.append("")
    out.write_text("\n".join(body))
    print(out)


if __name__ == "__main__":
    main()