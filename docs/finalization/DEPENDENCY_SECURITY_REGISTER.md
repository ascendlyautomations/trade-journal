# Dependency Security Register

**Audit date:** 2026-12-16  
**Branch:** `release/finalization-rc1`  
**Command:** `npm audit` (full tree); `npm audit --omit=dev` (production tree, exit 1 with vulns present)  
**Policy:** No upgrades applied in Phase 2 (`BL-P1-05`).

---

## Summary

| Scope | Critical | High | Moderate | Low | Total |
|-------|----------|------|----------|-----|-------|
| Full install tree | 3 | 10 | 12 | 1 | **26** |
| Production tree (`--omit=dev`) | 2 | 9 | 4 | 1 | **16** |

---

## Direct production dependencies (installed)

| Package | Declared | Resolved | In audit? |
|---------|----------|----------|-----------|
| `next` | `^16.2.3` | 16.2.3 | Yes — critical DoS (RSC) |
| `@sentry/nextjs` | `^10.57.0` | 10.57.0 | Yes — critical tunnel bypass |
| `sharp` | (transitive via next) | 0.34.5 | Yes — high (libvips) |
| `ws` | (transitive) | 8.21.3 | Yes — high DoS |
| `postcss` | (via next) | — | Yes — high XSS stringify |
| `zod` | (transitive) | — | Yes — high memory DoS |

---

## Register (all npm audit vulnerabilities)

| ID | Package | Severity | Direct? | Prod exposure | Applicability to TradeTraxs | Patched range (audit) | Breaking risk | Recommendation |
|----|---------|----------|---------|---------------|------------------------------|----------------------|---------------|----------------|
| DEP-01 | `@sentry/nextjs` | Critical | **Yes** | **Prod** | Only if Sentry **tunnel route** enabled in Sentry config | ≥10.75.2 | Low–med | Confirm tunnel usage; upgrade patch when approved |
| DEP-02 | `next` | Critical | **Yes** | **Prod** | RSC/Server Actions attack surface — **applicable** to Next 16 app | >16.4.4 per advisory | Med | Monitor Next security releases; plan patch minor |
| DEP-03 | `cross-spawn` | Critical | No (eslint) | **Dev only** | Windows batch spawn — **low** on macOS/Linux CI | 7.0.7+ | Low | DevDep bump with eslint toolchain |
| DEP-04 | `brace-expansion` | High | No | Dev (glob) | Build/lint path globbing — dev CI DoS | 5.0.12+ | Low | Transitive via eslint/glob |
| DEP-05 | `browserslist` | High | No | Dev/build | Build-time OOM — not request path | >4.28.6 | Low | Toolchain update |
| DEP-06 | `fast-uri` | High | No | Unclear | If used in runtime URL parsing — review lockfile path | ≥3.1.9 | Low | Transitive bump |
| DEP-07 | `js-yaml` | High | No | Dev | Config parsing in tooling | 4.3.2+ | Low | Dev toolchain |
| DEP-08 | `nanoid` | High | No | Dev/build | Non-secure generator edge case | 3.3.8+ | Low | Transitive |
| DEP-09 | `postcss` | High | No | **Prod** (build + potentially runtime CSS) | XSS via stringify if user CSS injected into SSR — **review** | >8.5.22 | Low | Patch with Next toolchain |
| DEP-10 | `sharp` | High | No | **Prod** (image opt) | Image processing — libvips CVEs | >0.35.5 | Med | Plan sharp bump with Next |
| DEP-11 | `source-map-js` | High | No | Dev/build | Source map DoS at build | 1.2.2+ | Low | Toolchain |
| DEP-12 | `ws` | High | No | **Prod** (transitive) | DoS via pong — if exploitable on server WS client | >8.22.2 | Low | Transitive via realtime/supabase deps |
| DEP-13 | `zod` | High | No | **Prod** (if v3 in bundle) | Large payload validation DoS on API routes using Zod | 4.6.6+ (v4) | **High** if major | Map zod usage; major upgrade separate program |
| DEP-14 | `@humanfs/node` | Moderate | No | Dev | eslint dependency | 0.16.8+ | Low | Dev |
| DEP-15–20 | `@typescript-eslint/*`, `typescript-eslint` | Moderate | Dev | Dev | Lint only | 8.73+ | Low | Dev |
| DEP-21 | `baseline-browser-mapping` | Moderate | No | Dev | Build invalid input DoS | ≥2.11.0 | Low | Dev |
| DEP-22 | `glob` | Moderate | No | Dev | Lint/glob | >14.0.5 | Low | Dev |
| DEP-23 | `minimatch` | Moderate | No | Dev/prod? | Check if runtime — mostly tooling | 11.0.8+ | Low | Dev |
| DEP-24 | `semver` | Moderate | No | Dev | Range parse ReDoS | 7.8.6+ / 6.3.2+ | Low | Dev |
| DEP-25 | `terser` | Moderate | No | Dev/build | Sourcemap leak at build | 5.51.3+ | Low | Dev |
| DEP-26 | `@babel/core` | Low | No | Dev | File read via source map — build | >7.29.0 | Low | Dev |

---

## Priority remediation order (when upgrades authorized)

1. **DEP-02** `next` — production RSC surface  
2. **DEP-01** `@sentry/nextjs` — if tunnel enabled  
3. **DEP-10** `sharp` — image pipeline  
4. **DEP-13** `zod` — requires major/version audit across API routes  
5. Toolchain cluster (eslint, glob, brace-expansion) — dev CI hygiene  

---

## Evidence

```bash
npm audit
npm audit --omit=dev
npm ls next @sentry/nextjs sharp ws --depth=0
```