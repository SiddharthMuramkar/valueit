import { home } from "@/site/content/home";
import { Heading } from "@/site/ui/Heading";
import { Section } from "@/site/ui/Section";
import styles from "./Hero.module.css";
import { HeroLive } from "./HeroLive";

export const heroId = "hero";

/**
 * §1. The h1 and its lead on the left; on the split line, the balance sheet
 * on a stage that runs to the right edge. The sentence under the lead says
 * what the stage shows, and the facts sit on the stacks' floor.
 */
export function Hero() {
  return (
    <Section id={heroId} labelledBy="hero-title" space="tight">
      <div className={styles.grid}>
        <Heading level={1} size="hero" id="hero-title" className={styles.h1}>
          {home.hero.headline}
        </Heading>
        <p className={styles.lead}>{home.hero.lead}</p>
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
