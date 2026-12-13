import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { type Verdict, VerdictBadge, verdictStyles } from "./StatusBadge";

describe("VerdictBadge", () => {
  it("labels suspicious findings differently from confirmed threats", () => {
    expect(verdictStyles.suspicious.label).not.toEqual(verdictStyles.malicious.label);
    expect(verdictStyles.suspicious.icon).not.toBe(verdictStyles.malicious.icon);
  });

  it.each(Object.keys(verdictStyles) as Verdict[])("renders a text label for %s", (verdict) => {
    render(<VerdictBadge verdict={verdict} />);
    expect(screen.getByText(verdictStyles[verdict].label)).toBeVisible();
  });
});
