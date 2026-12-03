import { CtaSection } from './landing/CtaSection'
import { ExitJourneySection } from './landing/ExitJourneySection'
import { HealthcareSection } from './landing/HealthcareSection'
import { HeroSection } from './landing/HeroSection'
import { HowItWorksSection } from './landing/HowItWorksSection'
import { IntroSection } from './landing/IntroSection'
import { PrivacySection } from './landing/PrivacySection'
import { RolesSection } from './landing/RolesSection'

/**
 * Public landing page. Narrative order: promise → problem → exit story →
 * healthcare → how it works → roles → privacy → invitation.
 */
export function LandingPage() {
  return (
    <>
      <HeroSection />
      <IntroSection />
      <ExitJourneySection />
      <HealthcareSection />
      <HowItWorksSection />
      <RolesSection />
      <PrivacySection />
      <CtaSection />
    </>
  )
}
