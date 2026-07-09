import { afterEach, describe, expect, test, vi } from "vitest";
import {
  getShellAdPlacementConfig,
  googleAdSenseScriptSrc,
  shouldLoadAdSenseScript,
} from "./advertising.ts";

describe("AdSense configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("keeps the shell ad placeholder when AdSense env is incomplete", () => {
    vi.stubEnv("GOOGLE_ADSENSE_CLIENT", "ca-pub-1234567890123456");
    vi.stubEnv("GOOGLE_ADSENSE_SHELL_SLOT", "");

    expect(getShellAdPlacementConfig()).toBeNull();
  });

  test("reads the shell AdSense placement from server env", () => {
    vi.stubEnv("GOOGLE_ADSENSE_CLIENT", " ca-pub-1234567890123456 ");
    vi.stubEnv("GOOGLE_ADSENSE_SHELL_SLOT", " 9876543210 ");

    expect(getShellAdPlacementConfig()).toEqual({
      client: "ca-pub-1234567890123456",
      slot: "9876543210",
      format: "auto",
      fullWidthResponsive: true,
    });
  });

  test("loads the AdSense script when placement config exists", () => {
    expect(
      shouldLoadAdSenseScript({
        client: "ca-pub-1234567890123456",
        slot: "9876543210",
        format: "auto",
        fullWidthResponsive: true,
      }),
    ).toBe(true);
  });

  test("builds the official AdSense loader URL for the publisher client", () => {
    expect(googleAdSenseScriptSrc("ca-pub-1234567890123456")).toBe(
      "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1234567890123456",
    );
  });
});
