// Guard: the main button and the quiet sign-in link say what is true in
// both states of src/site/content/status.ts.

import { expect, test } from "vitest";
import { topics } from "@/site/content/course";
import { route } from "@/site/content/routes";
import {
  accessButton,
  accessButtonFor,
  signInLink,
  status,
} from "@/site/content/status";

test("before sign-in exists, the button explains how access works", () => {
  expect(accessButtonFor(null)).toEqual({
    label: "How access works",
    href: "/access",
  });
  expect(route("access").path).toBe("/access");
});

test("with sign-in, the button asks for access there", () => {
  expect(accessButtonFor("/sign-in")).toEqual({
    label: "Ask for access",
    href: "/sign-in",
  });
});

test("today the button asks for access on /sign-in", () => {
  expect(status.signInHref).toBe("/sign-in");
  expect(accessButton).toEqual(accessButtonFor(status.signInHref));
});

test('the header offers a link named exactly "Sign in"', () => {
  // tests/production-build/sign-in.spec.ts clicks it on the home page.
  expect(signInLink).toEqual({ label: "Sign in", href: "/sign-in" });
});

test("the status date is a real day", () => {
  expect(status.asOf).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(Number.isNaN(Date.parse(status.asOf))).toBe(false);
});

test("open Lessons are Lessons of a Topic with titles, in the Course's order, once each", () => {
  const place = status.lessonsOpen.map(({ topic, lesson }) => {
    const at = topics.findIndex((each) => each.key === topic);
    expect(at, topic).toBeGreaterThanOrEqual(0);
    expect(Number.isInteger(lesson)).toBe(true);
    expect(lesson).toBeGreaterThanOrEqual(1);
    expect(lesson).toBeLessThanOrEqual(topics[at].lessons.length);
    return at * 1_000 + lesson;
  });
  expect(place).toEqual([...new Set(place)].sort((a, b) => a - b));
});
