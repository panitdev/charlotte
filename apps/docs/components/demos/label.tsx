"use client"

import { Label } from "@charlotte-ui/label"
import { Switch } from "@charlotte-ui/switch"

export default function LabelDemo() {
  return (
    <div className="flex items-center gap-3">
      <Switch id="demo-marketing" />
      <Label htmlFor="demo-marketing">Marketing emails</Label>
    </div>
  )
}
