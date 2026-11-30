"use client"

import * as React from "react"
import { RotateCcw } from "lucide-react"

import { Button } from "@charlotte-ui/button"
import { AgentRun, type AgentRunItem } from "@charlotte-ui/labs/agent-run"

/** Each entry is what the timeline shows after one more step of the run. */
const frames: AgentRunItem[][] = (() => {
  const intro: AgentRunItem = {
    kind: "message",
    id: "intro",
    text: "I'll check the config before changing it.",
  }
  const read: AgentRunItem = {
    kind: "tool",
    id: "read",
    name: "Read file",
    state: "running",
  }
  const done: AgentRunItem = { ...read, state: "success", result: "42 lines" }
  const outro: AgentRunItem = {
    kind: "message",
    id: "outro",
    text: "The config is fine, so nothing needs to change.",
  }
  return [[intro], [intro, read], [intro, done], [intro, done, outro]]
})()

function Run() {
  const [frame, setFrame] = React.useState(0)

  React.useEffect(() => {
    if (frame === frames.length - 1) return
    const timeout = setTimeout(() => setFrame(frame + 1), 1500)
    return () => clearTimeout(timeout)
  }, [frame])

  return <AgentRun items={frames[frame]} streamReveal />
}

export default function AgentRunDemo() {
  const [run, setRun] = React.useState(0)

  return (
    <div className="flex w-full max-w-md flex-col gap-4 self-start">
      <Button variant="outline" size="sm" className="self-end" onClick={() => setRun(run + 1)}>
        <RotateCcw />
        Replay
      </Button>
      <div className="min-h-80">
        <Run key={run} />
      </div>
    </div>
  )
}
