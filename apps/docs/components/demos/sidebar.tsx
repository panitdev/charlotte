"use client"

import * as React from "react"
import { Folder, Home, Settings, Shield, User } from "lucide-react"

import { Sidebar, type SidebarSection } from "@charlotte-ui/labs/sidebar"

export default function SidebarDemo() {
  const [active, setActive] = React.useState("Home")
  const item = (label: string) => ({
    label,
    active: active === label,
    onClick: () => setActive(label),
  })

  const sections: SidebarSection[] = [
    {
      items: [
        { ...item("Home"), icon: Home },
        {
          label: "Projects",
          icon: Folder,
          defaultOpen: true,
          children: [item("Website"), item("API")],
        },
        {
          label: "Settings",
          icon: Settings,
          submenu: {
            label: "Settings",
            sections: [
              {
                items: [
                  { ...item("Profile"), icon: User },
                  { ...item("Security"), icon: Shield },
                ],
              },
            ],
          },
        },
      ],
    },
    {
      label: "Recent",
      collapsible: true,
      items: [item("Release checklist"), item("Incident review")],
    },
  ]

  // The sidebar fills its parent's height, so give the parent one. A `w-fit`
  // parent with `--sidebar-width` lets the collapsed rail narrow it.
  return (
    <div className="h-96 w-fit overflow-hidden rounded-xl border [--sidebar-width:16rem]">
      <Sidebar sections={sections} newLabel="New project" collapsible ariaLabel="Example" />
    </div>
  )
}
