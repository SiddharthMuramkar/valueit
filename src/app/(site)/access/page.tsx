import { AccessQuestions } from "@/site/sections/access/AccessQuestions";
import { AccessSteps } from "@/site/sections/access/AccessSteps";
import { pageMetadata } from "@/site/seo/metadata";

export const metadata = pageMetadata("access");

export default function AccessPage() {
  return (
    <>
      <AccessSteps />
      <AccessQuestions />
    </>
  );
}
