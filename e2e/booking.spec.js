const { test, expect } = require("@playwright/test");
const path = require("path");
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

test("renter requests equipment and owner approves it; search stays server-side", async ({ page }) => {
  const capture = async (name) => {
    if (process.env.CAPTURE_SCREENSHOTS === "true") {
      await page.screenshot({ path: path.join(__dirname, "..", "docs", "screenshots", name), fullPage: true });
    }
  };
  const listingRequests = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/api/tool" || url.pathname === "/api/user") listingRequests.push(url.pathname);
  });

  await page.goto("/share");
  await expect(page.getByRole("heading", { name: "Explore equipment" })).toBeVisible();
  await expect(page.getByText("Page 1 of 5")).toBeVisible();
  await page.getByLabel("City", { exact: true }).fill("Pune");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByText("21 listings in Pune")).toBeVisible();
  expect(listingRequests.filter((path) => path === "/api/user")).toHaveLength(0);
  expect(listingRequests.filter((path) => path === "/api/tool")).toHaveLength(2);
  await capture("marketplace-search.png");
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "Continue as demo renter" }).click();
  await page.getByRole("link", { name: "Field-ready tractor 25", exact: true }).click();
  await page.getByLabel("Pickup date").fill(day(14));
  await page.getByLabel("Return date").fill(day(17));
  await capture("equipment-booking.png");
  await page.getByRole("button", { name: "Request booking", exact: true }).click();
  await expect(page.getByText("Booking requested", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Track your booking" }).click();
  const bookingRow = page.locator(".booking-row").filter({ has: page.getByRole("link", { name: "Field-ready tractor 25", exact: true }) }).first();
  await expect(bookingRow.locator(".status-badge")).toHaveText("requested");
  await page.getByRole("link", { name: "Switch demo account" }).click();
  await page.getByRole("button", { name: "Continue as demo owner" }).click();
  await bookingRow.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(bookingRow.locator(".status-badge")).toHaveText("approved");
  await capture("booking-dashboard.png");
  await bookingRow.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(bookingRow.locator(".status-badge")).toHaveText("cancelled");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByText("Sign in to manage rentals and owner approvals.")).toBeVisible();
  await page.evaluate(() => { localStorage.setItem("loginStatus", "true"); localStorage.setItem("account", "+919000000001"); });
  await page.reload();
  await expect(page.getByText("Sign in to manage rentals and owner approvals.")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/share");
  await expect(page.getByText("Page 1 of 5")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await capture("marketplace-mobile.png");
});

test("owner can publish and delete a listing without trusting a client owner field", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Continue as demo owner" }).click();
  await page.getByRole("link", { name: "Equipment", exact: true }).click();
  await page.getByRole("link", { name: "+ List equipment", exact: true }).click();
  await page.getByLabel("Equipment name").fill("Browser-verified tractor");
  await page.getByLabel("Category").selectOption("Tractors");
  await page.getByLabel("Description").fill("A temporary listing created by the end-to-end browser test.");
  await page.getByLabel("Price (INR per week)").fill("3500");
  await page.getByLabel("Photo (PNG, JPEG or WebP, up to 5 MB)").setInputFiles(path.join(__dirname, "..", "src", "assets", "trees.jpeg"));
  await page.getByRole("button", { name: "Publish listing" }).click();
  await expect(page.getByRole("heading", { name: "Browser-verified tractor", exact: true })).toBeVisible();
  await expect(page.getByText("This is your equipment.", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Demo equipment owner", exact: true }).click();
  await page.getByRole("link", { name: "My equipment", exact: true }).click();
  const card = page.locator(".listing-card").filter({ has: page.getByRole("heading", { name: "Browser-verified tractor", exact: true }) });
  page.once("dialog", (dialog) => dialog.accept());
  await card.getByRole("button", { name: "Delete listing", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Browser-verified tractor", exact: true })).toHaveCount(0);
});
