import type { Metadata } from "next"

import { Provider } from "@/components/provider"
import { appName } from "@/lib/shared"

import "./global.css"

export const metadata: Metadata = {
  metadataBase: new URL("https://charlotte.panit.dev"),
  title: { default: appName, template: `%s | ${appName}` },
  description: "React components for Tailwind CSS v4.",
}

export default function Layout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col font-sans antialiased">
        <Provider>{children}</Provider>
      </body>
    </html>
  )
}
