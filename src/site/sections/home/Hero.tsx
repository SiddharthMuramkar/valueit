import { home } from "@/site/content/home";
import { route } from "@/site/content/routes";
import { ButtonLink } from "@/site/ui/ButtonLink";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { TextLink } from "@/site/ui/TextLink";
import styles from "./Hero.module.css";
import { HeroLive } from "./HeroLive";

export const heroId = "hero";

/**
 * §9.1's hero. On the left, the h1 and its lead, the way into the sample
 * Lesson (which needs no account) with how access works beside it, and the
 * four facts under a hairline: a column that starts level with the stage and
 * ends where its words end. On the split line, the balance sheet on its
 * stage, answering in its own last line. On a phone the way in comes before
 * the stage and the facts after it.
 */
export function Hero() {
  return (
    <Section id={heroId} labelledBy="hero-title" space="tight">
      <div className={styles.grid}>
        <Heading level={1} size="hero" id="hero-title" className={styles.h1}>
          {home.hero.headline}
        </Heading>
        <Prose size="lead" quiet className={styles.lead}>
          <p>{home.hero.lead}</p>
        </Prose>
        <div className={styles.way}>
          <ButtonLink href={route("sampleLesson").path}>
            {home.hero.sampleLink}
          </ButtonLink>
          <TextLink href={route("access").path} className={styles.access}>
            {home.hero.accessLink}
          </TextLink>
        </div>
        <HeroLive />
        <div className={styles.factsArea}>
          <ul className={styles.facts} aria-label={home.hero.factsName}>
            {home.hero.facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}
