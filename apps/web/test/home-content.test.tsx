import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import Home from "../src/app/page.tsx";

test("home content uses the page shell and renders the margin supply map target", () => {
  const html = renderToStaticMarkup(<Home />);

  expect(html).toContain('aria-labelledby="page-title"');
  expect(html).toContain('id="page-title"');
  expect(html).toContain("KOSPI 빚투 매물 지도");
  expect(html).toContain("지수가 밀린 날, 빚투·미수·반대매매가 같이 움직였는지 봅니다");
});
