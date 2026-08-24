import { useSyncExternalStore } from "react"

export type Route = "week" | "plan"

const ROUTES: Route[] = ["week", "plan"]

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange)
  return () => window.removeEventListener("hashchange", onChange)
}

function readRoute(): Route {
  const candidate = window.location.hash.replace(/^#\/?/, "")
  return ROUTES.includes(candidate as Route) ? (candidate as Route) : "week"
}

export function navigate(route: Route) {
  window.location.hash = `#/${route}`
}

/**
 * Two screens do not justify a router dependency. The route lives in the hash
 * so it never collides with the `?doc=` document URL in the query string.
 */
export function useHashRoute(): Route {
  return useSyncExternalStore(subscribe, readRoute)
}
