import Link from "next/link"

import { Button } from "@charlotte-ui/button"

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-3xl font-semibold">Charlotte UI</h1>
      <p className="text-muted-foreground">
        React components for Tailwind CSS v4, one package per component.
      </p>
      <Button asChild>
        <Link href="/docs">Read the docs</Link>
      </Button>
    </main>
  )
}
