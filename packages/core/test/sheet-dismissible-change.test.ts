// @vitest-environment jsdom
// If dismissible turns false while a scroll-snap sheet is open, the closed
// marker must go, or a swipe down snaps to it and leaves the sheet offscreen.
import { afterEach, expect, test } from "vitest"
import { sheetPhysics } from "../src/foundation/motion/physics"
import type { SheetDriver } from "../src/foundation/popups/sheet-driver"
import { createScrollSnapDriver } from "../src/foundation/popups/sheet-scroll-snap"

Element.prototype.animate = function () {
  return { onfinish: null, startTime: 0, cancel() {}, pause() {} } as never
}
globalThis.IntersectionObserver = class {
  observe() {}
  disconnect() {}
} as never

let driver: SheetDriver | undefined
afterEach(() => {
  driver?.destroy()
  document.body.replaceChildren()
})

function setup(dismissible: boolean) {
  const host = document.createElement("div")
  const sheet = document.createElement("div")
  host.append(sheet)
  document.body.append(host)
  const state = { dismissible }
  const calls = { attempts: 0 }
  const none = () => {}
  driver = createScrollSnapDriver({
    sheet,
    host,
    side: () => "bottom",
    config: () => ({
      snapPoints: [{ id: "full", extent: 400 }],
      dimension: 1000,
      dismissible: state.dismissible,
      expandOnScroll: true,
      physics: sheetPhysics.ios,
    }),
    size: () => 400,
    closedExtent: () => -120,
    reducedMotion: () => false,
    owns: () => true,
    canMouseDrag: () => true,
    onSnap: none,
    onRest: none,
    onDismiss: none,
    onDismissAttempt: () => calls.attempts++,
    onDragChange: none,
    isInteractive: () => false,
    onFrame: none,
    onMotion: none,
    onMotionStart: none,
  })
  driver.open("full", false)
  return { host, sheet, state, calls }
}

const markers = (host: HTMLElement) =>
  [...host.children]
    .filter((el) => el.getAttribute("aria-hidden") === "true")
    .map(
      (el) =>
        (el as HTMLElement).style.top +
        "/" +
        (el as HTMLElement).style.scrollSnapAlign
    )

function swipe(host: HTMLElement, scrollTop: number) {
  host.dispatchEvent(new Event("touchstart"))
  host.dispatchEvent(new Event("touchmove"))
  host.scrollTop = scrollTop
  host.dispatchEvent(new Event("scroll"))
  host.dispatchEvent(new Event("touchend"))
}

test("turning dismissible off while open drops the closed snap before a swipe", () => {
  const locked = setup(false)
  const lockedMarkers = markers(locked.host)
  const lockedScroll = locked.host.scrollTop
  const lockedTop = locked.sheet.style.top
  driver?.destroy()
  document.body.replaceChildren()

  const { host, sheet, state } = setup(true)
  expect(markers(host)).not.toEqual(lockedMarkers)
  state.dismissible = false
  host.dispatchEvent(new Event("touchstart"))
  expect(markers(host)).toEqual(lockedMarkers)
  expect(host.scrollTop).toBe(lockedScroll)
  expect(sheet.style.top).toBe(lockedTop)
})

test("a swipe down after dismissible turns off asks to dismiss", () => {
  const { host, state, calls } = setup(true)
  state.dismissible = false
  swipe(host, 0)
  expect(calls.attempts).toBe(1)
})
