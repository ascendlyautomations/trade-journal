import { BackendV2RpcError } from "./rpcClient.ts"
import {
  isRoomBootstrapRpcUnavailable,
  isRoomBootstrapTransientError,
} from "./roomRpcCompat.ts"

export function isTradeRoomsHomeRpcUnavailable(err: unknown): boolean {
  if (isRoomBootstrapRpcUnavailable(err)) return true
  if (!(err instanceof BackendV2RpcError)) return false
  const msg = `${err.message} ${String(err.causeError ?? "")}`.toLowerCase()
  return (
    msg.includes("rpc_v1_trade_rooms_home_bootstrap") &&
    (msg.includes("could not find") ||
      msg.includes("does not exist") ||
      msg.includes("function"))
  )
}

export { isRoomBootstrapTransientError as isTradeRoomsHomeTransientError }