import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { AnimatePresence, motion } from "motion/react"
import { Lock, X } from "lucide-react"
import { confettiBurst } from "@/lib/confetti"

/*
 * Mini crossword that unlocks the Timeline. "#" = black square.
 *
 *   # C A S S      1-Across CASS   2-Down AWS
 *   # # W # T      4-Across CSS    3-Down STAR
 *   C S S # A      5-Across PYPI   4-Down CPP
 *   P # # # R
 *   P Y P I #
 *
 * To change the puzzle, edit SOLUTION + CLUES; numbering and words are derived.
 */
const SOLUTION = ["#CASS", "##W#T", "CSS#A", "P###R", "PYPI#"]
const CLUES: Record<string, string> = {
    CASS: "Where I interned starting Jan 2025 (abbr.)",
    AWS: "Cloud this site is hosted on",
    STAR: "___ Lab, where I did applied AI research",
    CSS: "What Tailwind generates under the hood",
    CPP: "File extension for C++ source code",
    PYPI: "Package index where I published RunMetrics Visualizer",
}

const SIZE = SOLUTION.length
const ANSWER = SOLUTION.join("").split("")
const isBlock = (i: number) => ANSWER[i] === "#"

type Dir = "across" | "down"
type Word = { num: number; dir: Dir; cells: number[]; answer: string; clue: string }

function buildWords(): { words: Word[]; numbers: Record<number, number> } {
    const words: Word[] = []
    const numbers: Record<number, number> = {}
    let num = 0
    for (let i = 0; i < ANSWER.length; i++) {
        if (isBlock(i)) continue
        const r = Math.floor(i / SIZE)
        const c = i % SIZE
        const startsAcross = (c === 0 || isBlock(i - 1)) && c + 1 < SIZE && !isBlock(i + 1)
        const startsDown = (r === 0 || isBlock(i - SIZE)) && r + 1 < SIZE && !isBlock(i + SIZE)
        if (!startsAcross && !startsDown) continue
        numbers[i] = ++num
        for (const dir of ["across", "down"] as const) {
            if (dir === "across" ? !startsAcross : !startsDown) continue
            const step = dir === "across" ? 1 : SIZE
            const cells: number[] = []
            for (let j = i; j < ANSWER.length && !isBlock(j); j += step) {
                cells.push(j)
                if (dir === "across" && (j + 1) % SIZE === 0) break
            }
            const answer = cells.map((j) => ANSWER[j]).join("")
            words.push({ num, dir, cells, answer, clue: CLUES[answer] ?? "" })
        }
    }
    return { words, numbers }
}

const { words: WORDS, numbers: NUMBERS } = buildWords()
const wordFor = (cell: number, dir: Dir) => WORDS.find((w) => w.dir === dir && w.cells.includes(cell))
const other = (dir: Dir): Dir => (dir === "across" ? "down" : "across")

/** The section logo. While locked it's the puzzle trigger (hover or tap). */
export function TimelineLockTrigger({ logo, unlocked, onOpen }: Readonly<{ logo: string; unlocked: boolean; onOpen: () => void }>) {
    if (unlocked) return <img src={logo} alt="" aria-hidden="true" className="h-5 w-5" />
    return (
        <button
            type="button"
            onMouseEnter={onOpen}
            onClick={onOpen}
            aria-label="Open the puzzle that unlocks the timeline"
            title="hmm, what does this do?"
            className="relative cursor-pointer rounded-full transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
            <span aria-hidden className="absolute inset-0 rounded-full bg-[#bb3530]/30 motion-safe:animate-ping" />
            <img src={logo} alt="" aria-hidden="true" className="relative h-5 w-5" />
        </button>
    )
}

function BypassButton({ onClick }: Readonly<{ onClick: () => void }>) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="text-xs text-muted-foreground underline decoration-muted-foreground/40 underline-offset-2 transition-colors hover:text-foreground"
        >
            In a rush? Unlock timeline directly
        </button>
    )
}

/** Blurs the timeline until unlocked; shows a lock card or the crossword over/above it. */
export function TimelineLockGate({
    unlocked,
    open,
    onOpen,
    onClose,
    onUnlock,
    children,
}: Readonly<{ unlocked: boolean; open: boolean; onOpen: () => void; onClose: () => void; onUnlock: () => void; children: ReactNode }>) {
    return (
        <div>
            <AnimatePresence initial={false}>
                {!unlocked && open && (
                    <motion.div
                        key="puzzle"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: "easeOut" }}
                        className="overflow-hidden"
                    >
                        <MiniCrossword onSolve={onUnlock} onClose={onClose} />
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="relative">
                <div
                    inert={!unlocked}
                    aria-hidden={unlocked ? undefined : true}
                    className={`transition-[filter,opacity] duration-700 ${unlocked ? "" : "pointer-events-none select-none opacity-40 blur-sm"}`}
                >
                    {children}
                </div>

                {!unlocked && !open && (
                    <div className="absolute inset-0 flex items-center justify-center">
                        <div className="flex max-w-xs flex-col items-center gap-2 border border-border bg-card px-5 py-4 text-center shadow-sm">
                            <Lock className="size-4 text-muted-foreground" aria-hidden />
                            <p className="text-sm font-medium">This timeline is sealed by a time spell.</p>
                            <div className="text-xs text-muted-foreground">
                                Complete <button type="button" onClick={onOpen} className="underline underline-offset-2 hover:text-foreground">the puzzle</button> to break the spell!
                            </div>
                            <BypassButton onClick={onUnlock} />
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}

function MiniCrossword({ onSolve, onClose }: Readonly<{ onSolve: () => void; onClose: () => void }>) {
    const [letters, setLetters] = useState<string[]>(() => ANSWER.map(() => ""))
    const [active, setActive] = useState(() => ANSWER.findIndex((ch) => ch !== "#"))
    const [dir, setDir] = useState<Dir>("across")
    const cellRefs = useRef<(HTMLInputElement | null)[]>([])
    const panelRef = useRef<HTMLDivElement>(null)

    // dir is a preference; fall back to the other direction if this cell has no word that way
    const activeWord = (wordFor(active, dir) ?? wordFor(active, other(dir)))!
    const effectiveDir = activeWord.dir
    const solved = letters.every((ch, i) => isBlock(i) || ch === ANSWER[i])

    const focusCell = (i: number) => {
        setActive(i)
        cellRefs.current[i]?.focus({ preventScroll: true })
    }

    useEffect(() => {
        cellRefs.current[active]?.focus({ preventScroll: true })
        // only on mount: focus the first cell so typing works straight away
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    useEffect(() => {
        if (!solved) return
        const rect = panelRef.current?.getBoundingClientRect()
        if (rect) confettiBurst(rect.left + rect.width / 2, rect.top + rect.height / 2)
        const t = setTimeout(onSolve, 900) // let the confetti play before the panel collapses
        return () => clearTimeout(t)
    }, [solved, onSolve])

    const toggleDir = () => {
        if (wordFor(active, other(effectiveDir))) setDir(other(effectiveDir))
    }

    const setLetter = (i: number, ch: string) =>
        setLetters((prev) => prev.map((old, j) => (j === i ? ch : old)))

    const handleChange = (i: number, value: string) => {
        const ch = value.slice(-1).toUpperCase()
        if (!/^[A-Z]$/.test(ch)) return
        setLetter(i, ch)
        const pos = activeWord.cells.indexOf(i)
        const next = activeWord.cells[pos + 1]
        if (next !== undefined) focusCell(next)
    }

    const move = (i: number, axis: Dir, delta: 1 | -1) => {
        const step = axis === "across" ? delta : delta * SIZE
        for (let j = i + step; j >= 0 && j < ANSWER.length; j += step) {
            if (axis === "across" && Math.floor(j / SIZE) !== Math.floor(i / SIZE)) return
            if (!isBlock(j)) {
                if (wordFor(j, axis)) setDir(axis)
                focusCell(j)
                return
            }
        }
    }

    const handleKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
        const arrows: Record<string, [Dir, 1 | -1]> = {
            ArrowRight: ["across", 1],
            ArrowLeft: ["across", -1],
            ArrowDown: ["down", 1],
            ArrowUp: ["down", -1],
        }
        if (e.key in arrows) {
            e.preventDefault()
            const [axis, delta] = arrows[e.key]
            // first press along the other axis just turns the cursor, like most crossword apps
            if (axis !== effectiveDir && wordFor(i, axis)) setDir(axis)
            else move(i, axis, delta)
        } else if (e.key === "Backspace") {
            e.preventDefault()
            if (letters[i]) return setLetter(i, "")
            const prev = activeWord.cells[activeWord.cells.indexOf(i) - 1]
            if (prev !== undefined) {
                setLetter(prev, "")
                focusCell(prev)
            }
        } else if (e.key === " " || e.key === "Enter") {
            e.preventDefault()
            toggleDir()
        }
    }

    const selectWord = (w: Word) => {
        setDir(w.dir)
        focusCell(w.cells.find((j) => !letters[j]) ?? w.cells[0])
    }

    const clueId = "timeline-crossword-active-clue"

    return (
        <div ref={panelRef} className="relative mb-6 border border-border bg-card p-4 sm:p-5">
            <button
                type="button"
                onClick={onClose}
                aria-label="Close puzzle"
                className="absolute right-3 top-3 text-muted-foreground transition-colors hover:text-foreground"
            >
                <X className="size-4" />
            </button>

            <p className="text-sm font-medium">{solved ? "Spell broken ✨" : "Break the time spell"}</p>
            <p className="mb-4 text-xs text-muted-foreground">
                Solve the mini crossword to unlock the timeline. Space or Enter switches direction.
            </p>

            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <div role="group" aria-label="Crossword grid" className="grid w-fit shrink-0 border border-foreground/60" style={{ gridTemplateColumns: `repeat(${SIZE}, auto)` }}>
                    {ANSWER.map((ch, i) => {
                        if (ch === "#") return <div key={i} aria-hidden className="size-11 bg-foreground/85" />
                        const inWord = activeWord.cells.includes(i)
                        const isActive = i === active
                        const r = Math.floor(i / SIZE)
                        const c = i % SIZE
                        return (
                            <div key={i} className="relative size-11 border border-border">
                                {NUMBERS[i] && (
                                    <span aria-hidden className="pointer-events-none absolute left-0.5 top-0 font-mono text-[9px] text-muted-foreground">
                                        {NUMBERS[i]}
                                    </span>
                                )}
                                <input
                                    ref={(el) => { cellRefs.current[i] = el }}
                                    value={letters[i]}
                                    onChange={(e) => handleChange(i, e.target.value)}
                                    onKeyDown={(e) => handleKeyDown(i, e)}
                                    onFocus={(e) => {
                                        setActive(i)
                                        e.target.select()
                                    }}
                                    onClick={() => isActive && toggleDir()}
                                    disabled={solved}
                                    autoComplete="off"
                                    autoCapitalize="characters"
                                    spellCheck={false}
                                    inputMode="text"
                                    aria-label={`${NUMBERS[i] ? `${NUMBERS[i]}, ` : ""}row ${r + 1}, column ${c + 1}`}
                                    aria-describedby={clueId}
                                    className={`size-full text-center font-mono text-lg uppercase caret-transparent outline-none transition-colors ${
                                        solved
                                            ? "bg-green-500/15 text-green-700 dark:text-green-400"
                                            : isActive
                                              ? "bg-foreground/20"
                                              : inWord
                                                ? "bg-foreground/[0.07]"
                                                : "bg-transparent"
                                    }`}
                                />
                            </div>
                        )
                    })}
                </div>

                <div className="flex-1 text-sm">
                    <p id={clueId} className="sr-only" aria-live="polite">
                        {`${activeWord.num} ${activeWord.dir}: ${activeWord.clue}`}
                    </p>
                    {(["across", "down"] as const).map((d) => (
                        <div key={d} className="mb-3">
                            <p className="mb-1 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{d}</p>
                            <ul className="space-y-0.5">
                                {WORDS.filter((w) => w.dir === d).map((w) => {
                                    const current = w === activeWord
                                    return (
                                        <li key={`${w.num}-${w.dir}`}>
                                            <button
                                                type="button"
                                                onClick={() => selectWord(w)}
                                                aria-current={current || undefined}
                                                className={`w-full px-1.5 py-0.5 text-left transition-colors ${
                                                    current ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"
                                                }`}
                                            >
                                                <span className="mr-1.5 font-mono text-xs">{w.num}</span>
                                                {w.clue}
                                            </button>
                                        </li>
                                    )
                                })}
                            </ul>
                        </div>
                    ))}
                </div>
            </div>

            <div className="mt-2 border-t border-border pt-3">
                <BypassButton onClick={onSolve} />
            </div>
        </div>
    )
}

// shortcut: dev-only self-check of the grid layout; move to a test file if a test runner is added.
if (import.meta.env.DEV) {
    const found = WORDS.map((w) => w.answer).sort().join(",")
    console.assert(found === Object.keys(CLUES).sort().join(","), `crossword words ${found} don't match CLUES`)
}
