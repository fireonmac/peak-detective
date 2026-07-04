import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import Loading from "../src/app/loading.tsx";

test("home loading state keeps the first-screen structure with skeletons", () => {
  const html = renderToStaticMarkup(<Loading />);

  expect(html).toContain("KOSPI 빚투 매물 지도");
  expect(html).toContain("지수가 밀린 날, 빚투·미수·반대매매가 같이 움직였는지 봅니다");
  expect(html).toContain("margin-map-loading-title");
  expect(html).toContain('data-slot="skeleton"');
  expect(html).toContain("h-[420px]");
  expect(html).toContain("md:grid-cols-4");
  expect(html).not.toContain("첫 과열 단서");
});
