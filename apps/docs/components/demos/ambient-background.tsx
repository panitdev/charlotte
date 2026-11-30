"use client"

import { AmbientBackground } from "@charlotte-ui/labs/ambient-background"

export default function AmbientBackgroundDemo() {
  return (
    // `relative isolate` keeps the background inside this box.
    <div className="relative isolate flex h-64 w-full items-center justify-center overflow-hidden rounded-lg">
      <AmbientBackground />
      <span className="text-sm font-medium text-neutral-900">Content on top</span>
    </div>
  )
}
