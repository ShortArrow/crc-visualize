import { describe, expect, it } from "vitest";
import { tipPlace } from "./tipSide";

describe("where a field's tooltip goes (spec chapter 7, tooltip)", () => {
  it("Given more room above than the tooltip is high, When placed, Then it is above and may take the room above", () => {
    expect(tipPlace(200, 500, 80)).toEqual({ side: "above", room: 200 });
  });
  it("Given exactly the tooltip's height above, When placed, Then it is above", () => {
    expect(tipPlace(80, 500, 80)).toEqual({ side: "above", room: 80 });
  });
  it("Given not enough room above, When placed, Then it is below and may take no more than the room below", () => {
    expect(tipPlace(79, 60, 80)).toEqual({ side: "below", room: 60 });
  });
});
