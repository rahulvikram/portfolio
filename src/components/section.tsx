import type { ReactNode } from "react"

type SectionProps = Readonly<{
  id: string
  title: string
  logo?: string
  logoClassName?: string
  titleAddon?: ReactNode // interactive element after the title, e.g. the timeline's puzzle trigger
  children: ReactNode
}>

export function Section({ id, title, logo, logoClassName = "", titleAddon, children }: SectionProps) {
  return (
    <section id={id} className="scroll-mt-14 border-t border-border py-12">
      <h2 className="mb-6 flex items-center gap-2 text-lg font-medium tracking-tight">  
        {title}
        {logo && <img src={logo} alt="" aria-hidden="true" className={`h-5 w-5 ${logoClassName}`} />}
        {titleAddon}
      </h2>
      {children}
    </section>
  )
}
