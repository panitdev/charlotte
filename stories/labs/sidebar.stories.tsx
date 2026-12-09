import type { Meta, StoryObj } from "@storybook/react"
import { Cpu, Folder, KeyRound, Layers, MoreHorizontal, Settings, User } from "lucide-react"
import * as React from "react"

import { Sidebar, type SidebarItem } from "@charlotte-ui/labs/sidebar"

const meta: Meta<typeof Sidebar> = {
  title: "Labs/Sidebar",
  component: Sidebar,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      // `w-fit` with `--sidebar-width`, so a collapsed sidebar narrows its column.
      <div className="h-[560px] w-fit border-r border-sidebar-border bg-sidebar [--sidebar-width:268px]">
        <Story />
      </div>
    ),
  ],
}

export default meta

const more = (label: string) => (
  <button type="button" aria-label={`More actions for ${label}`}>
    <MoreHorizontal className="size-4" />
  </button>
)

// ─── Default ──────────────────────────────────────────────────────────────

export const Default: StoryObj<typeof Sidebar> = {
  render: () => {
    const [active, setActive] = React.useState("models")
    const [open, setOpen] = React.useState(true)

    const row = (key: string, label: string, extra: Partial<SidebarItem> = {}): SidebarItem => ({
      id: key,
      label,
      active: active === key,
      onClick: () => setActive(key),
      ...extra,
    })

    return (
      <Sidebar
        ariaLabel="Primary navigation"
        newLabel="New project"
        onNewClick={() => {}}
        sections={[
          {
            items: [
              row("models", "Models", { icon: Cpu }),
              row("credentials", "Credentials", { icon: KeyRound }),
              row("environments", "Environments", { icon: Layers }),
            ],
          },
          {
            label: "Projects",
            items: [
              row("project:web", "Website", {
                icon: Folder,
                open,
                onOpenChange: setOpen,
                actions: more("Website"),
                children: [
                  row("thread:1", "Fix the login redirect", { actions: more("Fix the login redirect") }),
                  row("thread:2", "Landing page copy", { actions: more("Landing page copy") }),
                ],
              }),
            ],
          },
          {
            label: "Threads",
            items: [
              row("thread:3", "Untitled thread", { actions: more("Untitled thread") }),
              row("thread:4", "Untitled thread", { actions: more("Untitled thread") }),
              row("thread:5", "Draft release notes", { actions: more("Draft release notes") }),
            ],
          },
        ]}
      />
    )
  },
}

// ─── Submenu ──────────────────────────────────────────────────────────────

export const Submenu: StoryObj<typeof Sidebar> = {
  render: () => {
    const [active, setActive] = React.useState("profile")

    const row = (key: string, label: string, extra: Partial<SidebarItem> = {}): SidebarItem => ({
      id: key,
      label,
      active: active === key,
      onClick: () => setActive(key),
      ...extra,
    })

    return (
      <Sidebar
        sections={[
          {
            items: [
              {
                label: "Settings",
                icon: Settings,
                submenu: {
                  label: "Settings",
                  sections: [
                    {
                      items: [
                        row("profile", "Profile", { icon: User }),
                        row("credentials", "Credentials", { icon: KeyRound }),
                      ],
                    },
                  ],
                },
              },
              row("models", "Models", { icon: Cpu }),
            ],
          },
        ]}
      />
    )
  },
}

// ─── Links ────────────────────────────────────────────────────────────────

// Rows with an `href` render as links; `linkComponent` swaps in a router's
// `Link`. This one stands in for a router by keeping the story on the page.
const StoryLink = ({ onClick, ...props }: React.ComponentProps<"a"> & { href: string }) => (
  <a
    onClick={(event) => {
      onClick?.(event)
      if (!event.metaKey && !event.ctrlKey && !event.shiftKey) event.preventDefault()
    }}
    {...props}
  />
)

export const Links: StoryObj<typeof Sidebar> = {
  render: () => {
    const [path, setPath] = React.useState("/models")

    const link = (href: string, label: string, extra: Partial<SidebarItem> = {}): SidebarItem => ({
      label,
      href,
      active: path === href,
      onClick: () => setPath(href),
      ...extra,
    })

    return (
      <Sidebar
        linkComponent={StoryLink}
        sections={[
          {
            items: [
              link("/models", "Models", { icon: Cpu }),
              link("/credentials", "Credentials", { icon: KeyRound }),
              link("/settings", "Settings", {
                icon: Settings,
                submenu: {
                  label: "Settings",
                  sections: [{ items: [link("/settings/profile", "Profile", { icon: User })] }],
                },
              }),
            ],
          },
        ]}
      />
    )
  },
}

// ─── Collapsible ──────────────────────────────────────────────────────────

// Collapses to an icon rail. Rows without an icon, such as threads, are hidden
// there; "Projects" expands the sidebar and opens its children.
export const Collapsible: StoryObj<typeof Sidebar> = {
  render: () => {
    const [active, setActive] = React.useState("models")

    const row = (key: string, label: string, extra: Partial<SidebarItem> = {}): SidebarItem => ({
      id: key,
      label,
      active: active === key,
      onClick: () => setActive(key),
      ...extra,
    })

    return (
      <Sidebar
        collapsible
        newLabel="New project"
        onNewClick={() => {}}
        sections={[
          {
            items: [
              row("models", "Models", { icon: Cpu }),
              row("credentials", "Credentials", { icon: KeyRound }),
              row("environments", "Environments", { icon: Layers }),
              row("project:web", "Website", {
                icon: Folder,
                children: [row("thread:1", "Fix the login redirect"), row("thread:2", "Landing page copy")],
              }),
            ],
          },
          {
            label: "Threads",
            items: [row("thread:3", "Untitled thread"), row("thread:4", "Draft release notes")],
          },
        ]}
      />
    )
  },
}
