;(function () {
  const assert = require("node:assert/strict")
  const fs = require("node:fs")
  const path = require("node:path")
  const { describe, it } = require("node:test")

  const ROOT = path.join(__dirname, "..", "..")
  const CATALOG_SRC = path.join(__dirname, "catalog.ts")

  function parseCatalogTargets(src: string): { target?: string; mobileTarget?: string }[] {
    const steps: { target?: string; mobileTarget?: string }[] = []
    const re = /target:\s*"([^"]+)"|mobileTarget:\s*"([^"]+)"/g
    let match
    let current: { target?: string; mobileTarget?: string } = {}
    const lines = src.split("\n")
    for (const line of lines) {
      if (line.includes("{") && line.trim().startsWith("{")) {
        current = {}
      }
      const targetMatch = line.match(/^\s*target:\s*"([^"]+)"/)
      if (targetMatch) current.target = targetMatch[1]
      const mobileMatch = line.match(/^\s*mobileTarget:\s*"([^"]+)"/)
      if (mobileMatch) current.mobileTarget = mobileMatch[1]
      if (line.includes("},") || line.match(/^\s*\},?\s*$/)) {
        if (current.target || current.mobileTarget) steps.push({ ...current })
        current = {}
      }
    }
    return steps
  }

  function collectDeclaredDesktopNavTargetIds(): Set<string> {
    const ids = new Set<string>()
    const mapSrc = fs.readFileSync(
      path.join(__dirname, "desktopNavTourTargets.ts"),
      "utf8"
    )
    const re = /:\s*"(desktopNav[^"]+)"/g
    let match
    while ((match = re.exec(mapSrc))) {
      ids.add(match[1]!)
    }
    ids.add("desktopNavProfile")
    ids.add("desktopNavSettings")
    return ids
  }

  function collectRepoTourTargetIds(): Set<string> {
    const ids = collectDeclaredDesktopNavTargetIds()
    const needle = 'data-tt-tour-target="'
    function walk(dir: string) {
      for (const name of fs.readdirSync(dir)) {
        if (name === "node_modules" || name === ".next" || name === "native-ios") {
          continue
        }
        const full = path.join(dir, name)
        const stat = fs.statSync(full)
        if (stat.isDirectory()) {
          walk(full)
          continue
        }
        if (!/\.(tsx|ts|jsx|js)$/.test(name)) continue
        const src = fs.readFileSync(full, "utf8")
        let idx = 0
        while (true) {
          const at = src.indexOf(needle, idx)
          if (at < 0) break
          const start = at + needle.length
          const end = src.indexOf('"', start)
          if (end > start) ids.add(src.slice(start, end))
          idx = end + 1
        }
      }
    }
    walk(path.join(ROOT, "app"))
    walk(path.join(ROOT, "lib"))
    ids.add("desktopNavCreate")
    return ids
  }

  describe("contextual tour spotlight targets", () => {
    it("every catalog target is wired in the web app shell", () => {
      const src = fs.readFileSync(CATALOG_SRC, "utf8")
      const steps = parseCatalogTargets(src)
      const wired = collectRepoTourTargetIds()
      const missing: string[] = []
      for (const step of steps) {
        if (step.target && !wired.has(step.target)) {
          missing.push(`desktop:${step.target}`)
        }
        if (step.mobileTarget && !wired.has(step.mobileTarget)) {
          missing.push(`mobile:${step.mobileTarget}`)
        }
      }
      assert.equal(
        missing.length,
        0,
        `Missing data-tt-tour-target wiring:\n${missing.join("\n")}`
      )
    })
  })
})()