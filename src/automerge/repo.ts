import {
  BroadcastChannelNetworkAdapter,
  IndexedDBStorageAdapter,
  Repo,
  WebSocketClientAdapter,
  type NetworkAdapterInterface,
} from "@automerge/react"
import { relayUrl } from "./relay"

const relay = relayUrl()

/**
 * IndexedDB keeps the plan on this device and BroadcastChannel syncs open tabs;
 * both are unconditional. A relay is what lets the same `?doc=` URL open on a
 * phone or a second laptop, and it is configurable — including to nothing at
 * all — from the settings panel. Adapters are fixed once the repo exists, so
 * changing it restarts the app.
 */
const network: NetworkAdapterInterface[] = [new BroadcastChannelNetworkAdapter()]
if (relay) network.push(new WebSocketClientAdapter(relay))

export const repo = new Repo({
  storage: new IndexedDBStorageAdapter("menu-planner"),
  network,
})
