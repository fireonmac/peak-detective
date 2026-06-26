import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import Loading from "../src/app/loading.tsx";

test("home loading state keeps the first-screen structure with skeletons", () => {
  const html = renderToStaticMarkup(<Loading />);

  expect(html).toContain("오늘의 수사 현황");
  expect(html).toContain("주요 시장 기준선");
  expect(html).toContain("첫 과열 단서");
  expect(html).toContain('data-slot="card"');
  expect(html).toContain('data-slot="skeleton"');
  expect(html).toContain("grid-cols-2");
  expect(html).toContain("lg:grid-cols-6");
  expect(html).toContain("w-full min-w-0 grid-cols-3");
  expect(html).toContain("lg:min-w-72");
  expect(html).not.toContain("grid min-w-72 grid-cols-3");
});
