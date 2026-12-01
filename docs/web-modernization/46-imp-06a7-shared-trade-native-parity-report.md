# IMP-06A.7 — Shared Trade Card Native Parity

**Status:** Implemented — PO visual review pending  
**Date:** 2025-12-01  
**Builds on:** [45-imp-06a5](./45-imp-06a5-dm-trade-picker-permission-report.md)

## Problem

DM shared trade messages rendered **`TradeSocialLayer`** (like, comment, vault) below the compact card — not present on native **`SharedTradeMessageCard`** (preview + View only).

## Root cause

`SharedTradeMessageCard` defaulted **`showSocialLayer={true}`** for all consumers. Messages passed `layout="dm"` but never disabled the social embed.

## Fix

- Added **`presentation`**: `"message-attachment" | "social-embed"`.
- **`message-attachment`** (default when `layout === "dm"`) suppresses `TradeSocialLayer` even if `showSocialLayer` is true.
- **DM thread:** explicit `presentation="message-attachment"` on `TradeMessageBubble`.
- **Trade Rooms:** `RoomSharedContentCard` uses `layout="dm"` + `presentation="message-attachment"` for reuse.

Feed, profiles, vault, and social embeds remain on **`social-embed`** (default `layout !== "dm"`).

## Preserved

Symbol, P&L, date, direction, R:R, points, description, screenshot, View trade; message **reactions** (on bubble), timestamps, menus, compact V2 styling.

## Verification

| Check | Agent |
|-------|-------|
| ESLint `SharedTradeMessageCard`, `RoomSharedContentCard` | Run |
| Authenticated DM + room shared trade RTV | **Not run** |

## Stop line

No commit, push, or deploy.