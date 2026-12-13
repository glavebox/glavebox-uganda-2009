import { describe, expect, it } from "vitest";
import { activeSeasons, westernEaster } from "@/lib/seasons";

const ids = (date: string) => activeSeasons(new Date(date)).map((s) => s.id);
describe("Automatic religious seasons", () => {
  it("calculates changing Gregorian Easter dates", () => {
    expect(westernEaster(2026).toISOString().slice(0, 10)).toBe("2026-04-05");
    expect(westernEaster(2027).toISOString().slice(0, 10)).toBe("2027-03-28");
    expect(westernEaster(2028).toISOString().slice(0, 10)).toBe("2028-04-16");
  });
  it("starts Christmas at Kampala midnight, not the visitor timezone", () => {
    expect(ids("2026-12-24T20:59:00Z")).toContain("advent");
    expect(ids("2026-12-24T21:00:00Z")).toEqual(["christmas"]);
  });
  it("includes Advent preparation and returns to standard after Christmas", () => {
    expect(ids("2026-11-28T09:00:00Z")).not.toContain("advent");
    expect(ids("2026-11-29T09:00:00Z")).toContain("advent");
    expect(ids("2027-01-05T09:00:00Z")).toContain("christmas");
    expect(ids("2027-01-06T09:00:00Z")).not.toContain("christmas");
  });
  it("uses quiet Good Friday before Easter celebrations", () => {
    expect(ids("2026-04-03T09:00:00Z")).toEqual(["good-friday"]);
    expect(ids("2026-04-04T09:00:00Z")).toEqual(["good-friday"]);
    expect(ids("2026-04-05T09:00:00Z")).toEqual(["easter"]);
  });
  it("keeps both faiths visible when Ramadan and Lent overlap", () => {
    expect(ids("2026-03-01T09:00:00Z")).toEqual(["lent", "ramadan"]);
  });
  it("automatically derives Ramadan and both Eids in future years", () => {
    expect(ids("2027-02-20T09:00:00Z")).toContain("ramadan");
    expect(ids("2026-03-21T09:00:00Z")).toContain("eid-fitr");
    expect(ids("2026-05-28T09:00:00Z")).toContain("eid-adha");
  });
  it("leaves ordinary days with the standard appearance", () => {
    expect(ids("2026-08-01T09:00:00Z")).toEqual([]);
  });
});