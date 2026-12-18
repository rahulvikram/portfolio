import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { CircleOff, Grid3x3 } from "lucide-react"
import { Dither } from "@/components/ui/dither"

export function BackgroundToggle({ className = "" }: Readonly<{ className?: string }>) {
  const [on, setOn] = useState(() => localStorage.getItem("background") === "dither")

  useEffect(() => {
    localStorage.setItem("background", on ? "dither" : "none")
  }, [on])

  return (
    <>
      <button
        type="button"
        onClick={() => setOn((prev) => !prev)}
        aria-label={on ? "Turn off dither background" : "Turn on dither background"}
        className={`text-muted-foreground hover:text-foreground transition-colors ${className}`}
      >
        {on ? <Grid3x3 className="h-4 w-4" /> : <CircleOff className="h-4 w-4" />}
      </button>

      {/* Portal: the navbar's backdrop-blur would otherwise trap position:fixed inside the header. */}
      {on &&
        createPortal(
          <div aria-hidden className="pointer-events-none fixed inset-0 -z-20 opacity-40 dark:opacity-10">
            <Dither pattern="horizon" colors="var(--muted-foreground)" />
          </div>,
          document.body
        )}
    </>
  )
}
