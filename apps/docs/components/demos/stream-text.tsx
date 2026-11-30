"use client"

import * as React from "react"
import { RotateCcw } from "lucide-react"

import { Button } from "@charlotte-ui/button"
import { StreamText } from "@charlotte-ui/labs/stream-text"

const reply =
  "Text from a model does not arrive at the rate it should be read. StreamText buffers each update, releases it a few words at a time, and fades every word in."

/** Appends uneven chunks, the way a network stream delivers them. */
function Reply() {
  const [length, setLength] = React.useState(0)
  const streaming = length < reply.length

  React.useEffect(() => {
    if (!streaming) return
    const timeout = setTimeout(
      () => setLength(length + 4 + ((length * 7) % 23)),
      160
    )
    return () => clearTimeout(timeout)
  }, [length, streaming])

  return <StreamText text={reply.slice(0, length)} streaming={streaming} />
}

export default function StreamTextDemo() {
  const [run, setRun] = React.useState(0)

  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      <p className="min-h-24 text-sm leading-relaxed">
        <Reply key={run} />
      </p>
      <Button variant="outline" size="sm" className="self-end" onClick={() => setRun(run + 1)}>
        <RotateCcw />
        Replay
      </Button>
    </div>
  )
}
