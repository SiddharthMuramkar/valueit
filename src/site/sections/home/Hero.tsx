import { home } from "@/site/content/home";
import { route } from "@/site/content/routes";
import { accessButton } from "@/site/content/status";
import { ButtonLink } from "@/site/ui/ButtonLink";
import { Heading } from "@/site/ui/Heading";
import { Section } from "@/site/ui/Section";
import { TextLink } from "@/site/ui/TextLink";
import styles from "./Hero.module.css";
import { HeroLive } from "./HeroLive";

export const heroId = "hero";

/**
 * §1. The h1 and its lead on the left; on the split line, the balance sheet
 * on a stage that runs to the right edge. The sentence under the lead says
 * what the stage shows; the facts follow it, then how to ask and the way to
 * the sample Lesson. On a phone the way in comes before the stage.
 */
export function Hero() {
  return (
    <Section id={heroId} labelledBy="hero-title" space="tight">
      <div className={styles.grid}>
        <Heading level={1} size="hero" id="hero-title" className={styles.h1}>
          {home.hero.headline}
        </Heading>
        <p className={styles.lead}>{home.hero.lead}</p>
        <div className={styles.action}>
          <div className={styles.actionRow}>
            <ButtonLink href={accessButton.href} variant="outline">
              {accessButton.label}
            </ButtonLink>
            <TextLink
              href={route("sampleLesson").path}
              className={styles.sampleLink}
            >
              {home.hero.sampleLink}
            </TextLink>
          </div>
          <p className={styles.askNote}>{home.hero.askNote}</p>
        </div>
        <HeroLive />
        <ul className={styles.facts} aria-label={home.hero.factsName}>
          {home.hero.facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
