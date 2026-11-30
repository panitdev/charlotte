"use client"

import { Button } from "@charlotte-ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@charlotte-ui/card"

export default function CardDemo() {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Production</CardTitle>
        <CardDescription>Last deployed 2 hours ago.</CardDescription>
        <CardAction>
          <Button variant="outline" size="xs">
            Logs
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="text-sm">All checks passed.</CardContent>
      <CardFooter className="justify-end gap-2">
        <Button variant="ghost" size="sm">
          Roll back
        </Button>
        <Button size="sm">Redeploy</Button>
      </CardFooter>
    </Card>
  )
}
