"use client"

import { Moon, Sun } from "lucide-react"

import { Switch } from "@charlotte-ui/switch"

export default function SwitchDemo() {
  return (
    <div className="flex items-center gap-6">
      <Switch size="sm" defaultChecked aria-label="Small switch" />
      <Switch defaultChecked aria-label="Default switch" />
      <Switch
        checkedIcon={<Moon />}
        uncheckedIcon={<Sun />}
        aria-label="Dark mode"
      />
      <Switch disabled aria-label="Disabled switch" />
    </div>
  )
}
