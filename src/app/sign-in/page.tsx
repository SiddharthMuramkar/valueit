import { redirect } from "next/navigation";
import { whoIsThis } from "@/access/access";
import { signIn } from "@/access/sign-in";
import { firstPage } from "@/access/sign-in-contract";
import { access, accessSteps } from "@/site/content/access";
import { route } from "@/site/content/routes";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { SiteFrame } from "@/site/ui/SiteFrame";
import { Split } from "@/site/ui/Split";
import { Steps } from "@/site/ui/Steps";
import { TextLink } from "@/site/ui/TextLink";
import styles from "./page.module.css";

/**
 * In the site's frame (docs/design-spec.md §9.9): the h1, the access lead,
 * Sign in with Google as the page's primary button, then How access works
 * and Privacy; on the split line the three steps, the first one current.
 */
export default async function SignInPage() {
  if (await whoIsThis()) redirect(firstPage);

  return (
    <SiteFrame>
      <Section space="tight" labelledBy="sign-in-title">
        <Split
          second={
            <Steps
              steps={accessSteps}
              current={accessSteps[0].key}
              ruleAbove
              labelledBy="sign-in-title"
            />
          }
        >
          <Heading level={1} size="headline" id="sign-in-title">
            Sign in to ValueIt
          </Heading>
          <Prose size="lead" quiet className={styles.lead}>
            <p>{access.lead}</p>
          </Prose>
          <div className={styles.form}>
            <signIn.Form />
          </div>
          <p className={styles.links}>
            <TextLink href={route("access").path} className={styles.link}>
              {route("access").title}
            </TextLink>
            <TextLink href={route("privacy").path} className={styles.link}>
              {route("privacy").title}
            </TextLink>
          </p>
        </Split>
      </Section>
    </SiteFrame>
  );
}
