import { expect, test } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

for (const width of [320, 390, 480, 508, 768]) {
  test(`the asteroid ring keeps all 12 names inside the plot at ${width}px`, async ({
    page,
  }) => {
    await page.goto("/ring.html");
    await page.getByRole("button", { name: "Ring" }).click();
    await page.setViewportSize({ height: 844, width });

    const ring = page.getByRole("img", { name: /shown as ring/u });
    await expect(ring.locator("text")).toHaveCount(12);
    await expect(ring).toHaveAttribute("width", String(width - 48));
    await page.evaluate(async () => await document.fonts.ready);

    const outside = await ring.evaluate((svg) => {
      const plot = svg.getBoundingClientRect();

      return [...svg.querySelectorAll("text")].flatMap((label) => {
        const box = label.getBoundingClientRect();

        return box.left < Math.max(0, plot.left) ||
          box.right > Math.min(innerWidth, plot.right)
          ? [label.textContent]
          : [];
      });
    });

    expect(outside).toStrictEqual([]);
  });
}
