import { useCallback, useEffect, useState } from "react"

const STORAGE_KEY = "timeline-unlocked"

function readUnlocked() {
    try {
        return localStorage.getItem(STORAGE_KEY) === "1"
    } catch {
        return false
    }
}

export function useTimelineLock() {
    const [unlocked, setUnlocked] = useState(readUnlocked)
    const [open, setOpen] = useState(false)

    useEffect(() => {
        if (!open) return
        const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && setOpen(false)
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [open])

    const unlock = useCallback(() => {
        try {
            localStorage.setItem(STORAGE_KEY, "1")
        } catch {
            // storage blocked: unlock for this visit only
        }
        setUnlocked(true)
        setOpen(false)
    }, [])

    return { unlocked, open, openPuzzle: () => setOpen(true), closePuzzle: () => setOpen(false), unlock }
}
