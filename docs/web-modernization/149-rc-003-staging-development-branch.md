# 149 — RC-003 Staging Development Branch

**Date:** 2026-12-08  
**Branch:** `staging`  
**HEAD:** see `git rev-parse staging` (native merge + RC-002 web)

## Contents

- Full RC-002 web/backend consolidation (`414b9788` non-native tree unchanged).
- Native iOS preservation merge (`preserve/rc-001-native-ios` @ `5ace2001`), 87 files.
- Preservation branches and RC-001 backups retained.

## Development policy

- `main` — production releases only (not modified in RC-003).
- `staging` — ongoing web + native + backend work.
- Do not delete `preserve/rc-001-*` until PO accepts.