"use client"

import * as React from "react"

import { Button } from "@charlotte-ui/button"

export default function ButtonLoading() {
  const [loading, setLoading] = React.useState(false)

  React.useEffect(() => {
    if (!loading) return
    const timeout = setTimeout(() => setLoading(false), 2000)
    return () => clearTimeout(timeout)
  }, [loading])

  return (
    <Button loading={loading} animateWidth onClick={() => setLoading(true)}>
      Synchronize
    </Button>
  )
}
