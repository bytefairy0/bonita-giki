import { Check, EyeOff } from 'lucide-react'
import { Reveal } from '@/components/common/Reveal'
import { SectionHeading } from '@/components/common/SectionHeading'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { roles } from './content'

export function RolesSection() {
  return (
    <section id="roles" aria-labelledby="roles-title" className="py-24 md:py-32">
      <div className="mx-auto max-w-content px-5 sm:px-8">
        <SectionHeading
          id="roles-title"
          eyebrow="Who it’s for"
          title={
            <>
              Everyone gets their screen, <span className="italic text-brand-brown">and only theirs</span>
            </>
          }
          lead="Each role sees what its job needs. Just as important is what each role never sees."
        />

        <Reveal className="mt-12">
          <Tabs defaultValue={roles[0].id} className="gap-8">
            <TabsList className="h-auto group-data-horizontal/tabs:h-auto flex-wrap justify-start gap-2 rounded-none bg-transparent p-0">
              {roles.map((role) => (
                <TabsTrigger
                  key={role.id}
                  value={role.id}
                  className="h-auto flex-none rounded-full border border-brand-brown-dark/15 px-5 py-2.5 text-sm font-semibold text-brand-brown-dark hover:text-brand-brown-dark data-active:border-brand-brown-dark data-active:bg-brand-brown-dark data-active:text-brand-cream data-active:shadow-soft"
                >
                  {role.label}
                </TabsTrigger>
              ))}
            </TabsList>

            {roles.map((role) => (
              <TabsContent key={role.id} value={role.id} className="outline-none">
                <div className="grid gap-4 rounded-[2.5rem] bg-brand-surface p-6 shadow-soft sm:p-10 md:grid-cols-[1.2fr_1fr] md:gap-10">
                  <div>
                    <h3 className="text-3xl font-semibold">{role.label}</h3>
                    <p className="mt-2 text-lg text-muted-foreground">{role.summary}</p>
                    <ul className="mt-6 flex flex-col gap-3">
                      {role.can.map((item) => (
                        <li key={item} className="flex items-start gap-3">
                          <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-brand-yellow/60">
                            <Check className="size-3.5" aria-hidden="true" />
                          </span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="self-start rounded-3xl bg-brand-sand p-6">
                    <p className="flex items-center gap-2 text-sm font-bold tracking-wide text-brand-brown uppercase">
                      <EyeOff className="size-4" aria-hidden="true" /> Never sees
                    </p>
                    <ul className="mt-4 flex flex-col gap-2">
                      {role.never.map((item) => (
                        <li key={item} className="font-medium">
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </TabsContent>
            ))}
          </Tabs>
          <p className="mt-6 text-sm text-muted-foreground">
            Administrators manage demo accounts and schedules. Their access is limited and logged.
          </p>
        </Reveal>
      </div>
    </section>
  )
}
