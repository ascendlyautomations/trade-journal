#!/usr/bin/env node
/** DM RPC helper — returns full JSON body (not return=minimal). */
export async function rpcMessageRow(supabaseUrl, anonKey, jwt, p_message_id) {
  const res = await fetch(`${supabaseUrl}/rest/v1/rpc/rpc_v1_conversation_thread_message_row`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      Authorization: jwt ? `Bearer ${jwt}` : "",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p_message_id }),
  })
  const body = await res.text()
  let json = null
  try {
    json = body ? JSON.parse(body) : null
  } catch {
    json = body
  }
  return { status: res.status, body: json, raw: body }
}

export function messageRowLeaksPrivateContent(body, messageId, secretToken) {
  if (body == null) return false
  const row = typeof body === "string" ? null : body
  if (!row || typeof row !== "object") return false
  if (messageId && String(row.id ?? "") !== String(messageId)) return false
  const text = JSON.stringify(row)
  if (secretToken && text.includes(secretToken)) return true
  if (row.content || row.image_url || row.audio_url || row.trade_id) return true
  if (Array.isArray(row.message_reactions) && row.message_reactions.length > 0) return true
  return false
}