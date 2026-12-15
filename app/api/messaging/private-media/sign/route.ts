import { getRouteUserAuth } from "@/app/api/_lib/getRouteUser"
import { signPrivateMediaForUser } from "@/lib/server/messaging/privateMediaSign"

export async function POST(req: Request) {
  const authHeader = req.headers.get("authorization") || ""
  const bearer = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : ""

  const { user } = await getRouteUserAuth(req)
  if (!user || !bearer) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }

  let body: {
    bucket?: string
    path?: string
    conversationId?: string
    roomId?: string
  }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const result = await signPrivateMediaForUser(user, bearer, {
    bucket: body.bucket ?? "",
    path: body.path ?? "",
    conversationId: body.conversationId ?? null,
    roomId: body.roomId ?? null,
  })

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status })
  }

  return Response.json({
    signedUrl: result.signedUrl,
    expiresInSec: result.expiresInSec,
  })
}