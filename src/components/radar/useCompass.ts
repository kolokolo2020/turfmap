"use client";

import { useCallback, useEffect, useState } from "react";

type IOSOrientationEvent = DeviceOrientationEvent & { webkitCompassHeading?: number };
type IOSOrientationCtor = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};

export type CompassState = "off" | "waiting" | "on" | "unsupported" | "denied";

/**
 * Phone compass heading in degrees (0 = north, clockwise).
 * iOS needs a permission prompt triggered by a tap, hence `enable()`.
 */
export function useCompass() {
  const [state, setState] = useState<CompassState>("off");
  const [heading, setHeading] = useState<number | null>(null);

  useEffect(() => {
    if (state !== "waiting" && state !== "on") return;

    const onOrientation = (e: Event) => {
      const ev = e as IOSOrientationEvent;
      let h: number | null = null;
      if (typeof ev.webkitCompassHeading === "number") {
        h = ev.webkitCompassHeading; // iOS: already clockwise from north
      } else if (ev.absolute && ev.alpha !== null) {
        h = (360 - ev.alpha) % 360; // Android/Chrome: alpha is counter-clockwise
      }
      if (h === null) return;
      // Map screen orientation (landscape) onto the heading.
      const screenAngle = window.screen.orientation?.angle ?? 0;
      setHeading((h + screenAngle + 360) % 360);
      setState("on");
    };

    // Chrome fires true-north values on this event; Safari only has the plain one.
    const evt = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
    window.addEventListener(evt, onOrientation);
    return () => window.removeEventListener(evt, onOrientation);
  }, [state]);

  const enable = useCallback(async () => {
    if (typeof window === "undefined" || !("DeviceOrientationEvent" in window)) {
      setState("unsupported");
      return;
    }
    const Ctor = DeviceOrientationEvent as IOSOrientationCtor;
    if (typeof Ctor.requestPermission === "function") {
      try {
        if ((await Ctor.requestPermission()) !== "granted") {
          setState("denied");
          return;
        }
      } catch {
        setState("denied");
        return;
      }
    }
    setState("waiting");
  }, []);

  const disable = useCallback(() => {
    setState("off");
    setHeading(null);
  }, []);

  return { state, heading: state === "on" ? heading : null, enable, disable };
}
