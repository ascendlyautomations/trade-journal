import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import test from "node:test"
import { listAdminNavDestinations } from "./adminNavConfig.ts"

const REPO_ROOT = join(import.meta.dirname, "..")

function adminPagePathForHref(href: string): string {
  if (href === "/admin") {
    return join(REPO_ROOT, "app/admin/page.tsx")
  }
  const segment = href.replace(/^\/admin\//, "")
  return join(REPO_ROOT, "app/admin", segment, "page.tsx")
}

test("every nav destination has a page module", () => {
  for (const item of listAdminNavDestinations()) {
    const pagePath = adminPagePathForHref(item.href)
    assert.ok(
      existsSync(pagePath),
      `missing page for ${item.href} (expected ${pagePath})`
    )
  }
})

test("legacy beta-testimonials route redirects to reviews", () => {
  const redirectPath = join(REPO_ROOT, "app/admin/beta-testimonials/page.tsx")
  assert.ok(existsSync(redirectPath))
  const source = readFileSync(redirectPath, "utf8")
  assert.match(source, /redirect\s*\(\s*["']\/admin\/reviews["']\s*\)/)
})