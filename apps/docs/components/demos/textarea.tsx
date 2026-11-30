"use client"

import { Label } from "@charlotte-ui/label"
import { Textarea } from "@charlotte-ui/textarea"

export default function TextareaDemo() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      <Label htmlFor="demo-notes">Release notes</Label>
      <Textarea id="demo-notes" placeholder="What changed?" />
    </div>
  )
}
