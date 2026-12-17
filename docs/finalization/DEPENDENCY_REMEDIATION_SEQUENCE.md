# Dependency Remediation Sequence (plan only — no upgrades in Phase 2B)

**Source:** [`DEPENDENCY_SECURITY_REGISTER.md`](DEPENDENCY_SECURITY_REGISTER.md)  
**Policy:** Patch/minor first; majors (Zod v4, Next minors) need dedicated programs.

---

## Priority queue (production-reachable)

| Order | ID | Package | Current | Target (audit) | Kind | Reachability | Breaking risk | Regression focus |
|-------|-----|---------|---------|----------------|------|--------------|---------------|------------------|
| 1 | DEP-02 | `next` | 16.2.3 | >16.4.4 | minor/patch | **High** — RSC, middleware, build | Med | `tsc`, `npm run build`, auth routes, Server Actions |
| 2 | DEP-01 | `@sentry/nextjs` | 10.57.0 | ≥10.75.2 | patch | **If tunnel route enabled** | Low–med | Sentry init, source maps, tunnel URL |
| 3 | DEP-10 | `sharp` | 0.34.5 | >0.35.5 | minor (transitive) | Image optimizer | Med | OG images, upload transforms |
| 4 | DEP-12 | `ws` | 8.21.3 | >8.22.2 | patch (transitive) | Server WS clients if any | Low | Realtime worker smoke |
| 5 | DEP-09 | `postcss` | 8.5.x | >8.5.22 | patch (transitive) | Build + CSS pipeline | Low | `build`, critical pages CSS |
| 6 | DEP-13 | `zod` | v3 in tree | 4.6.6+ | **major** | API validation routes | **High** | All Zod schemas + API routes — separate project |

## Dev-only cluster (after prod tree clean)

| Order | Packages | Action |
|-------|----------|--------|
| 7 | `eslint`, `glob`, `brace-expansion`, `cross-spawn` | Bump via `eslint-config` toolchain refresh |
| 8 | `browserslist`, `terser`, `semver`, `@babel/core` | Transitive lockfile refresh |

---

## Recommended execution waves (when authorized)

1. **Wave A:** `next` + `@sentry/nextjs` on integration branch; full `build` + smoke staging.  
2. **Wave B:** Lockfile refresh pulling `sharp`, `postcss`, `ws` without direct version pins unless needed.  
3. **Wave C:** Zod major — inventory `zod` imports, parallel API contract tests.  
4. **Wave D:** DevDependency-only audit clean (`npm audit` dev tree).

**Not reachable / lower urgency:** `cross-spawn` (eslint, macOS CI), most moderate dev tooling entries.

**Do not use:** `npm audit fix --force` (per program policy).