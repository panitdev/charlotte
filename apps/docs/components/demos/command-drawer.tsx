"use client"

import * as React from "react"
import { Calendar, FileText, FolderOpen, Settings, Trash2 } from "lucide-react"

import { Button } from "@charlotte-ui/button"
import {
  CommandDrawer,
  CommandDrawerContent,
  CommandDrawerGroup,
  CommandDrawerItem,
  CommandDrawerNest,
  CommandDrawerTrigger,
} from "@charlotte-ui/labs/command-drawer"

export default function CommandDrawerDemo() {
  const [open, setOpen] = React.useState(false)
  const close = () => setOpen(false)

  return (
    <CommandDrawer open={open} onOpenChange={setOpen}>
      <CommandDrawerTrigger asChild>
        <Button variant="outline">Open drawer</Button>
      </CommandDrawerTrigger>
      <CommandDrawerContent title="Menu">
        <CommandDrawerGroup>
          <CommandDrawerItem icon={<Calendar />} label="Calendar" onSelect={close} />
          <CommandDrawerNest label="Open file" icon={<FolderOpen />}>
            <CommandDrawerGroup>
              {["README.md", "package.json", "tsconfig.json"].map((file) => (
                <CommandDrawerItem
                  key={file}
                  icon={<FileText />}
                  label={file}
                  onSelect={close}
                />
              ))}
            </CommandDrawerGroup>
          </CommandDrawerNest>
          <CommandDrawerItem icon={<Settings />} label="Settings" onSelect={close} />
        </CommandDrawerGroup>
        <CommandDrawerGroup>
          <CommandDrawerItem
            icon={<Trash2 />}
            label="Delete account"
            destructive
            onSelect={close}
          />
        </CommandDrawerGroup>
      </CommandDrawerContent>
    </CommandDrawer>
  )
}
