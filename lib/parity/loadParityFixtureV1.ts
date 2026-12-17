import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  PARITY_FIXTURE_FORMAT,
  type ParityFixtureBundle,
  type ParityFixtureCase,
} from "./parityFixtureV1Types.ts"

const __dirname = dirname(fileURLToPath(import.meta.url))

export function defaultParityFixtureV1Path(): string {
  return join(__dirname, "../../fixtures/parity/v1/parity-fixture-v1.bundle.json")
}

export function parseParityFixtureBundle(raw: unknown): ParityFixtureBundle {
  if (!raw || typeof raw !== "object") {
    throw new Error("PARITY_FIXTURE_V1: bundle must be an object")
  }
  const bundle = raw as ParityFixtureBundle
  if (bundle.format !== PARITY_FIXTURE_FORMAT) {
    throw new Error(`PARITY_FIXTURE_V1: unexpected format ${String(bundle.format)}`)
  }
  if (bundle.version !== 1) {
    throw new Error(`PARITY_FIXTURE_V1: unsupported version ${String(bundle.version)}`)
  }
  if (!Array.isArray(bundle.cases) || bundle.cases.length === 0) {
    throw new Error("PARITY_FIXTURE_V1: cases required")
  }
  for (const c of bundle.cases) {
    if (!c.id?.trim() || !Array.isArray(c.trades)) {
      throw new Error(`PARITY_FIXTURE_V1: invalid case ${String(c.id)}`)
    }
  }
  return bundle
}

export function loadParityFixtureV1Bundle(
  path = defaultParityFixtureV1Path()
): ParityFixtureBundle {
  const text = readFileSync(path, "utf8")
  return parseParityFixtureBundle(JSON.parse(text) as unknown)
}

export function parityCaseById(
  bundle: ParityFixtureBundle,
  id: string
): ParityFixtureCase {
  const found = bundle.cases.find((c) => c.id === id)
  if (!found) throw new Error(`PARITY_FIXTURE_V1: missing case ${id}`)
  return found
}