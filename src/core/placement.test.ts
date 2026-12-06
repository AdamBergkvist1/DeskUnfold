import { describe, expect, it } from "vitest";
import { placePopup, type Monitor } from "./placement";

// All monitor and pointer numbers are physical pixels, as Windows reports them.
// The popup size is in logical pixels (CSS), as the popup's layout defines it.

/** A 1920×1080 monitor at 100 % with a 40 px taskbar along the bottom. */
const main: Monitor = {
  bounds: { x: 0, y: 0, width: 1920, height: 1080 },
  workArea: { x: 0, y: 0, width: 1920, height: 1040 },
  scaleFactor: 1,
};

const popup = { width: 400, height: 300 };

describe("placing the popup on one monitor", () => {
  it("centers the popup at the pointer", () => {
    expect(placePopup({ x: 960, y: 540 }, [main], popup)).toEqual({
      x: 760,
      y: 390,
      width: 400,
      height: 300,
    });
  });

  it("keeps the popup on-screen at the left edge", () => {
    expect(placePopup({ x: 10, y: 540 }, [main], popup)).toMatchObject({ x: 0, y: 390 });
  });

  it("keeps the popup on-screen at the right edge", () => {
    expect(placePopup({ x: 1910, y: 540 }, [main], popup)).toMatchObject({ x: 1520, y: 390 });
  });

  it("keeps the popup on-screen at the top edge", () => {
    expect(placePopup({ x: 960, y: 5 }, [main], popup)).toMatchObject({ x: 760, y: 0 });
  });

  it("keeps the popup above the taskbar at the bottom edge", () => {
    expect(placePopup({ x: 960, y: 1030 }, [main], popup)).toMatchObject({ x: 760, y: 740 });
  });

  it("keeps the popup in a corner fully on-screen", () => {
    expect(placePopup({ x: 1919, y: 1079 }, [main], popup)).toMatchObject({ x: 1520, y: 740 });
  });

  it("keeps the popup out of a taskbar on the left", () => {
    const taskbarLeft: Monitor = { ...main, workArea: { x: 60, y: 0, width: 1860, height: 1080 } };

    expect(placePopup({ x: 30, y: 540 }, [taskbarLeft], popup)).toMatchObject({ x: 60, y: 390 });
  });

  it("shows the top-left part of a popup that is larger than the work area", () => {
    const small: Monitor = {
      bounds: { x: 0, y: 0, width: 800, height: 600 },
      workArea: { x: 0, y: 0, width: 800, height: 560 },
      scaleFactor: 1,
    };

    expect(placePopup({ x: 400, y: 300 }, [small], { width: 1000, height: 700 })).toEqual({
      x: 0,
      y: 0,
      width: 1000,
      height: 700,
    });
  });

  it("pins only the side that does not fit when the popup is too wide but not too tall", () => {
    const narrow: Monitor = {
      bounds: { x: 0, y: 0, width: 300, height: 1080 },
      workArea: { x: 0, y: 0, width: 300, height: 1040 },
      scaleFactor: 1,
    };

    expect(placePopup({ x: 150, y: 540 }, [narrow], popup)).toMatchObject({ x: 0, y: 390 });
  });

  it("lands on whole pixels when the popup has an odd size", () => {
    expect(placePopup({ x: 960, y: 540 }, [main], { width: 401, height: 301 })).toEqual({
      x: 760,
      y: 390,
      width: 401,
      height: 301,
    });
  });
});

describe("display scaling", () => {
  it("grows the popup by the monitor's scale factor", () => {
    const scaled: Monitor = {
      bounds: { x: 0, y: 0, width: 3840, height: 2160 },
      workArea: { x: 0, y: 0, width: 3840, height: 2080 },
      scaleFactor: 1.5,
    };

    expect(placePopup({ x: 1920, y: 1080 }, [scaled], popup)).toEqual({
      x: 1620,
      y: 855,
      width: 600,
      height: 450,
    });
  });

  it("rounds a fractional scaled size to whole pixels", () => {
    const scaled: Monitor = { ...main, scaleFactor: 1.25 };

    expect(placePopup({ x: 960, y: 540 }, [scaled], { width: 401, height: 301 })).toEqual({
      x: 710,
      y: 352,
      width: 501,
      height: 376,
    });
  });
});

describe("placing the popup with several monitors", () => {
  /** A 2560×1440 monitor at 150 % to the right of `main`, taskbar at its bottom. */
  const right: Monitor = {
    bounds: { x: 1920, y: 0, width: 2560, height: 1440 },
    workArea: { x: 1920, y: 0, width: 2560, height: 1380 },
    scaleFactor: 1.5,
  };
  /** A 1280×1024 monitor at 100 % to the left of `main`, at negative coordinates. */
  const left: Monitor = {
    bounds: { x: -1280, y: -200, width: 1280, height: 1024 },
    workArea: { x: -1280, y: -200, width: 1280, height: 1024 },
    scaleFactor: 1,
  };
  /** A 1920×1080 monitor at 100 % above `main`, taskbar along its top. */
  const above: Monitor = {
    bounds: { x: 0, y: -1080, width: 1920, height: 1080 },
    workArea: { x: 0, y: -1040, width: 1920, height: 1040 },
    scaleFactor: 1,
  };
  const monitors = [main, right, left, above];

  it("places the popup on the monitor the pointer is on, using that monitor's scale", () => {
    expect(placePopup({ x: 3200, y: 700 }, monitors, popup)).toEqual({
      x: 2900,
      y: 475,
      width: 600,
      height: 450,
    });
  });

  it("works on a monitor at negative coordinates", () => {
    expect(placePopup({ x: -640, y: 300 }, monitors, popup)).toMatchObject({ x: -840, y: 150 });
  });

  it("works on a monitor above with its taskbar along the top", () => {
    expect(placePopup({ x: 960, y: -1070 }, monitors, popup)).toMatchObject({ x: 760, y: -1040 });
    expect(placePopup({ x: 960, y: -5 }, monitors, popup)).toMatchObject({ x: 760, y: -300 });
  });

  it("never lets the popup spill onto a neighboring monitor", () => {
    // Pointer just right of the border between `main` and `right`.
    expect(placePopup({ x: 1925, y: 700 }, monitors, popup)).toMatchObject({ x: 1920 });
    // Pointer just left of it.
    expect(placePopup({ x: 1915, y: 700 }, monitors, popup)).toMatchObject({ x: 1520 });
  });

  it("counts the pointer on the border as being on the monitor that starts there", () => {
    expect(placePopup({ x: 1920, y: 700 }, monitors, popup)).toMatchObject({ width: 600, x: 1920 });
  });

  it("picks the monitor by its whole area, so a pointer over the taskbar still counts", () => {
    expect(placePopup({ x: 3200, y: 1420 }, monitors, popup)).toMatchObject({ x: 2900, y: 930 });
  });

  it("uses the nearest monitor when the pointer is in a gap between monitors", () => {
    // `left` ends at y = 824; the area below it, left of `main`, is on no monitor.
    expect(placePopup({ x: -100, y: 900 }, monitors, popup)).toMatchObject({ x: -400, y: 524 });
  });

  it("does not depend on the order the monitors are listed in when the pointer is on one", () => {
    const pointer = { x: 3200, y: 700 };

    expect(placePopup(pointer, [above, left, right, main], popup)).toEqual(placePopup(pointer, monitors, popup));
  });
});

describe("without a monitor", () => {
  it("refuses to place the popup", () => {
    expect(() => placePopup({ x: 0, y: 0 }, [], popup)).toThrow();
  });
});
