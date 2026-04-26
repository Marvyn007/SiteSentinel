import { isNavLinkActive } from "@/lib/navigation";

test("marks dashboard active only on the root path", () => {
  expect(isNavLinkActive("/", "/")).toBe(true);
  expect(isNavLinkActive("/", "/findings")).toBe(false);
});

test("marks section links active for nested or query-backed pages", () => {
  expect(isNavLinkActive("/findings", "/findings")).toBe(true);
  expect(isNavLinkActive("/findings", "/findings/history")).toBe(true);
  expect(isNavLinkActive("/analyze", "/findings")).toBe(false);
});
