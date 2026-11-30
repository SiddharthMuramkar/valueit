import { afterEach, expect, test, vi } from "vitest";
import { fileStorage } from "@/course-material/file-storage";
import { sha256 } from "@/course-material/passage";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("the stand-in for file storage cannot be chosen on Production", () => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("VALUEIT_FILE_STORAGE", "stand-in");

  expect(() => fileStorage()).toThrow("cannot be chosen on Production");
});

test("nothing but the stand-in can be chosen in place of the private bucket", () => {
  vi.stubEnv("VALUEIT_FILE_STORAGE", "somewhere-else");

  expect(() => fileStorage()).toThrow(
    'VALUEIT_FILE_STORAGE must be "stand-in" or unset',
  );
});

/** Stands where Neon's file storage would be, and keeps what was sent there. */
function inPlaceOfNeonStorage(answer: (request: Request) => Response) {
  const sent: Request[] = [];
  vi.stubEnv("VALUEIT_FILE_STORAGE", "");
  vi.stubEnv(
    "NEON_STORAGE_ENDPOINT",
    "https://br-made-up.storage.example.test",
  );
  vi.stubEnv("NEON_STORAGE_REGION", "ap-southeast-1");
  vi.stubEnv("NEON_STORAGE_ACCESS_KEY_ID", "nak_made_up");
  vi.stubEnv("NEON_STORAGE_SECRET_ACCESS_KEY", "not-a-secret");
  vi.stubGlobal("fetch", async (request: Request) => {
    sent.push(request.clone());
    return answer(request);
  });
  return sent;
}

test("the real path keeps a file in the private bucket under its digest, signed with the branch's credential, and says what its bytes must hash to", async () => {
  const sent = inPlaceOfNeonStorage(() => new Response(null, { status: 200 }));
  const bytes = new TextEncoder().encode("A made-up workbook");
  const digest = sha256(bytes);

  await fileStorage().keep(digest, bytes);

  expect(sent).toHaveLength(1);
  const [request] = sent;
  expect(request.method).toBe("PUT");
  expect(request.url).toBe(
    `https://br-made-up.storage.example.test/course-material/${digest}`,
  );
  expect(request.headers.get("x-amz-content-sha256")).toBe(digest);
  expect(request.headers.get("authorization")).toMatch(
    /^AWS4-HMAC-SHA256 Credential=nak_made_up\/\d{8}\/ap-southeast-1\/s3\/aws4_request, /,
  );
  expect(new Uint8Array(await request.arrayBuffer())).toEqual(bytes);
});

test("the real path fetches a file from the private bucket by its digest, and finds nothing where the bucket has nothing", async () => {
  const bytes = new TextEncoder().encode("Made-up slides");
  const digest = sha256(bytes);
  const sent = inPlaceOfNeonStorage((request) =>
    request.url.endsWith(digest)
      ? new Response(bytes)
      : new Response(null, { status: 404 }),
  );

  expect(await fileStorage().fetch(digest)).toEqual(bytes);
  expect(await fileStorage().fetch(sha256("nothing"))).toBeUndefined();
  expect(sent.map(({ method }) => method)).toEqual(["GET", "GET"]);
});

test("the real path says so when the bucket refuses a file", async () => {
  inPlaceOfNeonStorage(() => new Response(null, { status: 403 }));
  const bytes = new TextEncoder().encode("A made-up transcript");

  await expect(fileStorage().keep(sha256(bytes), bytes)).rejects.toThrow(
    "The private bucket refused the file (403)",
  );
});
