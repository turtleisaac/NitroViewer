import { describe, expect, it } from "vitest";
import { expandUnits, MAX_EXPANDED } from "./patterns";

/** Units a list expands to. Fails the test when any row has a problem. */
function expanded(units: unknown[]): unknown[] {
  const result = expandUnits(units);

  expect(result.issues).toEqual([]);

  return result.units;
}

/** Problems reported for a list. */
function issuesOf(units: unknown[]): string[] {
  return expandUnits(units).issues;
}

/** Units without their labels, to compare two spellings of the same files. */
function withoutLabels(units: unknown[]): unknown[] {
  return units.map((unit) => {
    const files = { ...(unit as Record<string, unknown>) };
    delete files.label;

    return files;
  });
}

/** Spec example A: HGSS battle backgrounds, first 35 units of /a/0/0/7. */
const BACKGROUNDS = [
  { nscr: 2, ncgr: 3, nclr: 176, label: "Background 0, day" },
  { nscr: 2, ncgr: 3, nclr: 177, label: "Background 0, evening" },
  { nscr: 2, ncgr: 3, nclr: 178, label: "Background 0, night" },
  { nscr: 2, ncgr: 4, nclr: 179, label: "Background 1, day" },
  { nscr: 2, ncgr: 4, nclr: 180, label: "Background 1, evening" },
  { nscr: 2, ncgr: 4, nclr: 181, label: "Background 1, night" },
  { nscr: 2, ncgr: 5, nclr: 182, label: "Background 2, day" },
  { nscr: 2, ncgr: 5, nclr: 183, label: "Background 2, evening" },
  { nscr: 2, ncgr: 5, nclr: 184, label: "Background 2, night" },
  { nscr: 2, ncgr: 6, nclr: 185, label: "Background 3, day" },
  { nscr: 2, ncgr: 6, nclr: 186, label: "Background 3, evening" },
  { nscr: 2, ncgr: 6, nclr: 187, label: "Background 3, night" },
  { nscr: 2, ncgr: 7, nclr: 188, label: "Background 4, day" },
  { nscr: 2, ncgr: 7, nclr: 189, label: "Background 4, evening" },
  { nscr: 2, ncgr: 7, nclr: 190, label: "Background 4, night" },
  { nscr: 2, ncgr: 8, nclr: 191, label: "Background 5, day" },
  { nscr: 2, ncgr: 8, nclr: 192, label: "Background 5, evening" },
  { nscr: 2, ncgr: 8, nclr: 193, label: "Background 5, night" },
  { nscr: 2, ncgr: 9, nclr: 194, label: "Background 6" },
  { nscr: 2, ncgr: 10, nclr: 197, label: "Background 7" },
  { nscr: 2, ncgr: 11, nclr: 200, label: "Background 8" },
  { nscr: 2, ncgr: 12, nclr: 203, label: "Background 9" },
  { nscr: 2, ncgr: 13, nclr: 206, label: "Background 10" },
  { nscr: 2, ncgr: 14, nclr: 209, label: "Background 11" },
  { nscr: 2, ncgr: 15, nclr: 212, label: "Background 12" },
  { nscr: 2, ncgr: 16, nclr: 215, label: "Background 13" },
  { nscr: 2, ncgr: 17, nclr: 218, label: "Background 14" },
  { nscr: 2, ncgr: 18, nclr: 221, label: "Background 15" },
  { nscr: 2, ncgr: 19, nclr: 224, label: "Background 16" },
  { nscr: 2, ncgr: 20, nclr: 227, label: "Background 17" },
  { nscr: 2, ncgr: 21, nclr: 230, label: "Background 18" },
  { nscr: 2, ncgr: 22, nclr: 233, label: "Background 19" },
  { nscr: 2, ncgr: 23, nclr: 236, label: "Background 20" },
  { nscr: 2, ncgr: 24, nclr: 239, label: "Background 21" },
  { nscr: 2, ncgr: 25, nclr: 242, label: "Background 22" },
];

/** Spec example B: Platinum pl_batt_obj units 61 to 84, two tilesets per palette. */
const TWO_TILESETS = [
  { nclr: 34, ncgr: 153, ncer: 128, nanr: 129 },
  { nclr: 34, ncgr: 154, ncer: 131, nanr: 132 },
  { nclr: 37, ncgr: 155, ncer: 128, nanr: 129 },
  { nclr: 37, ncgr: 156, ncer: 131, nanr: 132 },
  { nclr: 40, ncgr: 157, ncer: 128, nanr: 129 },
  { nclr: 40, ncgr: 158, ncer: 131, nanr: 132 },
  { nclr: 43, ncgr: 159, ncer: 128, nanr: 129 },
  { nclr: 43, ncgr: 160, ncer: 131, nanr: 132 },
  { nclr: 46, ncgr: 161, ncer: 128, nanr: 129 },
  { nclr: 46, ncgr: 162, ncer: 131, nanr: 132 },
  { nclr: 49, ncgr: 163, ncer: 128, nanr: 129 },
  { nclr: 49, ncgr: 164, ncer: 131, nanr: 132 },
  { nclr: 52, ncgr: 165, ncer: 128, nanr: 129 },
  { nclr: 52, ncgr: 166, ncer: 131, nanr: 132 },
  { nclr: 55, ncgr: 167, ncer: 128, nanr: 129 },
  { nclr: 55, ncgr: 168, ncer: 131, nanr: 132 },
  { nclr: 58, ncgr: 169, ncer: 128, nanr: 129 },
  { nclr: 58, ncgr: 170, ncer: 131, nanr: 132 },
  { nclr: 61, ncgr: 171, ncer: 128, nanr: 129 },
  { nclr: 61, ncgr: 172, ncer: 131, nanr: 132 },
  { nclr: 64, ncgr: 173, ncer: 128, nanr: 129 },
  { nclr: 64, ncgr: 174, ncer: 131, nanr: 132 },
  { nclr: 67, ncgr: 175, ncer: 128, nanr: 129 },
  { nclr: 67, ncgr: 176, ncer: 131, nanr: 132 },
];

describe("plain lists", () => {
  it("expand to the same units", () => {
    const units = [
      { nclr: 0, ncgr: 1 },
      { ncgr: [3, 4, 5], nscr: 2, label: "Oak" },
      { spa: 151, playbackRate: 30 },
      { label: ["Oak"], ncgr: 1 },
      { foo: "x", ncgr: -1, nclr: 1.5 },
      null,
      7,
      [],
    ];

    expect(expanded(units)).toEqual(units);
    expect(expanded([])).toEqual([]);
  });

  it("does not change the list it was given", () => {
    const units = [{ _for: "n in range[0, 2)", ncgr: "n" }];
    const copy = structuredClone(units);

    expanded(units);

    expect(units).toEqual(copy);
  });
});

describe("field values", () => {
  it("evaluates integer expressions with floor division and a non-negative modulo", () => {
    expect(expanded([{ ncgr: "176 + 3*2 + 1" }])).toEqual([{ ncgr: 183 }]);
    expect(expanded([{ ncgr: "(1 + 2) * 3" }])).toEqual([{ ncgr: 9 }]);
    expect(expanded([{ ncgr: "7 / 2" }])).toEqual([{ ncgr: 3 }]);
    expect(expanded([{ _let: { q: "-7 / 2" }, ncgr: "q + 10" }])).toEqual([{ ncgr: 6 }]);
    expect(expanded([{ ncgr: "-7 % 3" }])).toEqual([{ ncgr: 2 }]);
    expect(expanded([{ ncgr: "7 % -3" }])).toEqual([{ ncgr: 1 }]);
    expect(expanded([{ ncgr: "--4" }])).toEqual([{ ncgr: 4 }]);
    expect(expanded([{ ncgr: "10 - 2 - 3" }])).toEqual([{ ncgr: 5 }]);
    expect(expanded([{ ncgr: "(0 - 1) * 0" }])).toEqual([{ ncgr: 0 }]);
    expect(expanded([{ ncgr: "0 / -5" }])).toEqual([{ ncgr: 0 }]);
  });

  it("reads each interval form and a step", () => {
    expect(expanded([{ ncgr: "range[0, 5)" }])).toEqual([{ ncgr: [0, 1, 2, 3, 4] }]);
    expect(expanded([{ ncgr: "range[176, 179]" }])).toEqual([{ ncgr: [176, 177, 178, 179] }]);
    expect(expanded([{ ncgr: "range(0, 5]" }])).toEqual([{ ncgr: [1, 2, 3, 4, 5] }]);
    expect(expanded([{ ncgr: "range(0, 5)" }])).toEqual([{ ncgr: [1, 2, 3, 4] }]);
    expect(expanded([{ ncgr: "range[0, 20) by 3" }])).toEqual([{ ncgr: [0, 3, 6, 9, 12, 15, 18] }]);
    expect(expanded([{ ncgr: "range[0, 18] by 3" }])).toEqual([{ ncgr: [0, 3, 6, 9, 12, 15, 18] }]);
    expect(expanded([{ ncgr: "range[20, 0) by -3" }])).toEqual([{ ncgr: [20, 17, 14, 11, 8, 5, 2] }]);
    expect(expanded([{ ncgr: "range(9, 0] by -3" }])).toEqual([{ ncgr: [6, 3, 0] }]);
    expect(expanded([{ ncgr: "range[5, 5]" }])).toEqual([{ ncgr: [5] }]);
  });

  it("flattens a list of numbers, expressions, and ranges into one unit", () => {
    expect(expanded([{ _let: { n: 10 }, ncgr: [1, "n", "n + 2", "range[40, 43)"] }])).toEqual([
      { ncgr: [1, 10, 12, 40, 41, 42] },
    ]);
    expect(expanded([{ ncgr: "[3, 1 + 1, 9]" }])).toEqual([{ ncgr: [3, 2, 9] }]);
    expect(expanded([{ ncgr: ["[1, 2]", true] }])).toEqual([{ ncgr: [1, 2, true] }]);
  });

  it("leaves fields that are not roles as written", () => {
    expect(expanded([{ ncgr: "1", playbackRate: 30, model: "1 + 1" }])).toEqual([
      { ncgr: 1, playbackRate: 30, model: "1 + 1" },
    ]);
  });
});

describe("_for", () => {
  it("repeats a row, leftmost clause outermost", () => {
    expect(expanded([{ _for: "a in range[0, 2), b in [10, 20]", ncgr: "a", nclr: "b" }])).toEqual([
      { ncgr: 0, nclr: 10 },
      { ncgr: 0, nclr: 20 },
      { ncgr: 1, nclr: 10 },
      { ncgr: 1, nclr: 20 },
    ]);
  });

  it("lets a later clause use an earlier one", () => {
    expect(expanded([{ _for: "a in range[1, 3], b in range[0, a)", ncgr: "10*a + b" }])).toEqual([
      { ncgr: 10 },
      { ncgr: 20 },
      { ncgr: 21 },
      { ncgr: 30 },
      { ncgr: 31 },
      { ncgr: 32 },
    ]);
  });

  it("walks a list whose items are expressions over outer names", () => {
    const units = [{ _let: { base: 100 }, _units: [{ _for: "n in [base, base + 5, 3]", ncgr: "n" }] }];

    expect(expanded(units)).toEqual([{ ncgr: 100 }, { ncgr: 105 }, { ncgr: 3 }]);
  });
});

describe("_units blocks", () => {
  it("hoists shared fields, and a child overrides one", () => {
    const units = [{ nscr: 2, nclr: 9, _units: [{ ncgr: 0, nclr: 1 }, { ncgr: 3 }] }];

    expect(expanded(units)).toEqual([
      { nscr: 2, ncgr: 0, nclr: 1 },
      { nscr: 2, ncgr: 3, nclr: 9 },
    ]);
  });

  it("evaluates a hoisted pattern with each child's names", () => {
    const units = [
      {
        nclr: "base + t",
        _units: [
          { _let: { base: 10 }, _for: "t in range[0, 2)", ncgr: 1 },
          { _let: { base: 50 }, _for: "t in [7]", ncgr: 2 },
        ],
      },
    ];

    expect(expanded(units)).toEqual([
      { nclr: 10, ncgr: 1 },
      { nclr: 11, ncgr: 1 },
      { nclr: 57, ncgr: 2 },
    ]);
  });

  it("repeats every child for each value of a block loop, and nests", () => {
    const units = [
      {
        _for: "p in range[0, 2)",
        nclr: "p",
        _units: [{ ncgr: "10 + p" }, { nscr: 1, _units: [{ ncgr: "20 + p" }] }],
      },
    ];

    expect(expanded(units)).toEqual([
      { nclr: 0, ncgr: 10 },
      { nclr: 0, nscr: 1, ncgr: 20 },
      { nclr: 1, ncgr: 11 },
      { nclr: 1, nscr: 1, ncgr: 21 },
    ]);
  });
});

describe("_let", () => {
  it("binds in key order and once per loop pass", () => {
    const units = [{ _for: "i in range[0, 2)", _let: { a: "i * 4", b: "a + 1" }, ncgr: "a", nclr: "b" }];

    expect(expanded(units)).toEqual([
      { ncgr: 0, nclr: 1 },
      { ncgr: 4, nclr: 5 },
    ]);
  });

  it("feeds an outer constant into a range bound", () => {
    const units = [
      {
        _let: { count: 3, base: 176 },
        _units: [{ _for: "bg in range[0, count)", nclr: "base + bg" }],
      },
    ];

    expect(expanded(units)).toEqual([{ nclr: 176 }, { nclr: 177 }, { nclr: 178 }]);
  });
});

describe("_labels and label templates", () => {
  it("reads a list it already expanded as plain units", () => {
    const first = expandUnits([{ ncgr: 1, label: "{{x}}" }, { _for: "n in [2]", ncgr: "n", _labels: ["{n}"] }]);
    const again = expandUnits(first.units);

    expect(again).toEqual({ units: [{ ncgr: 1, label: "{x}" }, { ncgr: 2, label: "{n}" }], issues: [] });
    expect(expandUnits(again.units).units).toEqual(again.units);
  });

  it("fills numbers, picked words, quoted words, and literal braces", () => {
    const units = [
      {
        _for: "bg in range[0, 2), t in range[0, 2)",
        ncgr: "bg",
        label: "{bg}/{bg + 1} {t: [day, 'late night']} {{x}}",
      },
    ];

    expect(expanded(units)).toEqual([
      { ncgr: 0, label: "0/1 day {x}" },
      { ncgr: 0, label: "0/1 late night {x}" },
      { ncgr: 1, label: "1/2 day {x}" },
      { ncgr: 1, label: "1/2 late night {x}" },
    ]);
  });

  it("indexes a let word list", () => {
    const units = [
      { _let: { times: ["day", "evening", "night"] }, _for: "t in range[0, 3)", nclr: "t", label: "{times[t]}" },
    ];

    expect(expanded(units)).toEqual([
      { nclr: 0, label: "day" },
      { nclr: 1, label: "evening" },
      { nclr: 2, label: "night" },
    ]);
  });

  it("gives each expanded unit one name from a _labels array", () => {
    const units = [{ _for: "n in range[0, 3)", ncgr: "n", _labels: ["Grass", "Cave", "Sea"] }];

    expect(expanded(units)).toEqual([
      { ncgr: 0, label: "Grass" },
      { ncgr: 1, label: "Cave" },
      { ncgr: 2, label: "Sea" },
    ]);
  });

  it("keeps a hoisted literal and a child's own label", () => {
    const units = [{ label: "Hall of Fame", nclr: 74, _units: [{ ncgr: 1 }, { label: "Normal", ncgr: 234 }] }];

    expect(expanded(units)).toEqual([
      { label: "Hall of Fame", nclr: 74, ncgr: 1 },
      { label: "Normal", nclr: 74, ncgr: 234 },
    ]);
  });
});

describe("spec examples", () => {
  it("A: battle backgrounds, and the ratio form names the same files", () => {
    const rows = [
      {
        nscr: 2,
        _units: [
          {
            _for: "bg in range[0, 6), t in range[0, 3)",
            ncgr: "3 + bg",
            nclr: "176 + 3*bg + t",
            label: "Background {bg}, {t: [day, evening, night]}",
          },
          { _for: "bg in range[6, 23)", ncgr: "3 + bg", nclr: "176 + 3*bg", label: "Background {bg}" },
        ],
      },
    ];
    const ratio = [
      {
        nscr: 2,
        _units: [
          { _for: "i in range[0, 19)", nclr: "176 + i", ncgr: "3 + i / 3" },
          { _for: "i in range[0, 16)", nclr: "197 + 3*i", ncgr: "10 + i" },
        ],
      },
    ];

    expect(expanded(rows)).toEqual(BACKGROUNDS);
    expect(expanded(ratio)).toEqual(withoutLabels(BACKGROUNDS));
  });

  it("B: two tilesets per palette", () => {
    const rows = [
      {
        _let: { pal: 34, tiles: 153 },
        _for: "p in range[0, 12), s in range[0, 2)",
        nclr: "pal + 3*p",
        ncgr: "tiles + 2*p + s",
        ncer: "128 + 3*s",
        nanr: "129 + 3*s",
      },
    ];

    expect(expanded(rows)).toEqual(TWO_TILESETS);
  });

  it("B: terrain platforms by side and time of day", () => {
    const rows = [
      {
        _for: "side in range[0, 2), t in range[0, 3)",
        nclr: "7 + t",
        ncgr: "135 + side",
        ncer: "128 + 3*side",
        nanr: "129 + 3*side",
        label: "{side: [player, enemy]} {t: [day, evening, night]}",
      },
    ];

    expect(expanded(rows)).toEqual([
      { nclr: 7, ncgr: 135, ncer: 128, nanr: 129, label: "player day" },
      { nclr: 8, ncgr: 135, ncer: 128, nanr: 129, label: "player evening" },
      { nclr: 9, ncgr: 135, ncer: 128, nanr: 129, label: "player night" },
      { nclr: 7, ncgr: 136, ncer: 131, nanr: 132, label: "enemy day" },
      { nclr: 8, ncgr: 136, ncer: 131, nanr: 132, label: "enemy evening" },
      { nclr: 9, ncgr: 136, ncer: 131, nanr: 132, label: "enemy night" },
    ]);
  });

  it("D: a list loop with offsets", () => {
    const rows = [{ nclr: 71, _units: [{ _for: "n in [191, 188, 200]", ncgr: "n", ncer: "n - 1", nanr: "n - 2" }] }];

    expect(expanded(rows)).toEqual([
      { nclr: 71, ncgr: 191, ncer: 190, nanr: 189 },
      { nclr: 71, ncgr: 188, ncer: 187, nanr: 186 },
      { nclr: 71, ncgr: 200, ncer: 199, nanr: 198 },
    ]);
  });
});

describe("syntax errors", () => {
  it("name the unit, the field, and the column", () => {
    expect(issuesOf([{ _for: "bg range[0, 6)", ncgr: "bg" }])).toEqual([
      'unit 0 _for: expected "in" at column 4 in "bg range[0, 6)"',
    ]);
    expect(issuesOf([{ ncgr: "3 $ 4" }])).toEqual(['unit 0 ncgr: unexpected "$" at column 3 in "3 $ 4"']);
    expect(issuesOf([{ ncgr: "3 4" }])).toEqual(['unit 0 ncgr: unexpected "4" at column 3 in "3 4"']);
    expect(issuesOf([{ ncgr: "3 +" }])).toEqual(['unit 0 ncgr: expected a number or a name at column 4 in "3 +"']);
    expect(issuesOf([{ ncgr: "1.5" }])).toEqual(['unit 0 ncgr: not a whole number at column 1 in "1.5"']);
    expect(issuesOf([{ ncgr: "4294967296" }])).toEqual([
      'unit 0 ncgr: 4294967296 is past 2^31 at column 1 in "4294967296"',
    ]);
    expect(issuesOf([{ _for: "n in 5", ncgr: "n" }])).toEqual([
      'unit 0 _for: expected a range or a list at column 6 in "n in 5"',
    ]);
    expect(issuesOf([{ ncgr: "range 0, 5)" }])).toEqual([
      'unit 0 ncgr: expected "[" or "(" at column 7 in "range 0, 5)"',
    ]);
    expect(issuesOf([{ ncgr: "range[0, 5" }])).toEqual([
      'unit 0 ncgr: expected "]" or ")" at column 11 in "range[0, 5"',
    ]);
    expect(issuesOf([{ _for: "5 in [1]", ncgr: 1 }])).toEqual(['unit 0 _for: expected a name at column 1 in "5 in [1]"']);
    expect(issuesOf([{ ncgr: 1, label: "{t: [1]}", _for: "t in [0]" }])).toEqual([
      'unit 0 label: expected a word at column 5 in "t: [1]"',
    ]);
  });

  it("reject a stray or unclosed brace in a label", () => {
    expect(issuesOf([{ ncgr: 1, label: "a}b" }])).toEqual(['unit 0 label: unmatched "}" at column 2 in "a}b"']);
    expect(issuesOf([{ ncgr: 1, label: "a{b" }])).toEqual(['unit 0 label: unclosed "{" at column 2 in "a{b"']);
  });
});

describe("evaluation errors", () => {
  it("report unknown, misused, and shadowed names", () => {
    expect(issuesOf([{ nclr: 1 }, { nclr: 2 }, { nclr: "172 + j" }])).toEqual([
      'unit 2 nclr: unknown variable "j" in "172 + j"',
    ]);
    expect(issuesOf([{ _for: "bg in [1]", _units: [{ _for: "bg in [2]", ncgr: "bg" }] }])).toEqual([
      'unit 0.0 _for: "bg" shadows an outer name',
    ]);
    expect(issuesOf([{ _for: "range in [1]", ncgr: 1 }])).toEqual(['unit 0 _for: "range" is a reserved word']);
    expect(issuesOf([{ _let: { nclr: 1 }, ncgr: 1 }])).toEqual(['unit 0 _let nclr: "nclr" is a role name']);
    expect(issuesOf([{ _let: { "two words": 1 }, ncgr: 1 }])).toEqual([
      'unit 0 _let two words: "two words" is not a name',
    ]);
    expect(issuesOf([{ _let: { times: ["a"] }, ncgr: "times + 1" }])).toEqual([
      'unit 0 ncgr: "times" is a list of words, not a number, in "times + 1"',
    ]);
    expect(issuesOf([{ _for: "t in [0]", ncgr: 1, label: "{t[0]}" }])).toEqual([
      'unit 0 label: "t" is a number, not a list of words, in "t[0]"',
    ]);
  });

  it("report arithmetic and range problems", () => {
    expect(issuesOf([{ ncgr: "4 / 0" }])).toEqual(['unit 0 ncgr: division by zero in "4 / 0"']);
    expect(issuesOf([{ ncgr: "5 % (2 - 2)" }])).toEqual(['unit 0 ncgr: division by zero in "5 % (2 - 2)"']);
    expect(issuesOf([{ ncgr: "65536 * 65536" }])).toEqual(['unit 0 ncgr: result is past 2^31 in "65536 * 65536"']);
    expect(issuesOf([{ ncgr: "range[0, 5) by 0" }])).toEqual(['unit 0 ncgr: step is 0 in "range[0, 5) by 0"']);
    expect(issuesOf([{ _for: "n in range[5, 5)", ncgr: "n" }])).toEqual([
      'unit 0 _for: empty range in "n in range[5, 5)"',
    ]);
    expect(issuesOf([{ ncgr: "range[0, 5000)" }])).toEqual([
      `unit 0 ncgr: range has more than ${MAX_EXPANDED} values in "range[0, 5000)"`,
    ]);
    expect(issuesOf([{ _for: "t in [3]", ncgr: 1, label: "{t: [a, b, c]}" }])).toEqual([
      'unit 0 label: index 3 is outside the 3 words in "t: [a, b, c]"',
    ]);
  });

  it("report a negative index with the loop values that produced it", () => {
    const rows: unknown[] = [1, 2, 3, 4, 5, 6, 7].map((index) => ({ ncgr: index }));
    rows.push({ _for: "n in [189]", ncgr: "n - 200" });

    expect(issuesOf(rows)).toEqual(['unit 7 ncgr: "n - 200" is -11 when n = 189']);
    expect(issuesOf([{ ncgr: "0 - 3" }])).toEqual(['unit 0 ncgr: "0 - 3" is -3']);
    expect(issuesOf([{ _for: "a in [1], b in [2]", ncgr: "range[a - b, 2)" }])).toEqual([
      'unit 0 ncgr: "range[a - b, 2)" is -1 when a = 1, b = 2',
    ]);
  });

  it("stop at the unit cap and skip the rows after it", () => {
    const units = [
      { _for: "a in range[0, 64), b in range[0, 65)", ncgr: "a" },
      { ncgr: "bad" },
    ];

    expect(issuesOf(units)).toEqual([`unit 0 expands past ${MAX_EXPANDED} units`]);
  });

  it("report each failing row once and keep going", () => {
    expect(issuesOf([{ ncgr: "x" }, { ncgr: 1 }, { nclr: "y" }])).toEqual([
      'unit 0 ncgr: unknown variable "x" in "x"',
      'unit 2 nclr: unknown variable "y" in "y"',
    ]);
  });
});

describe("shape errors", () => {
  it("reject malformed control keys", () => {
    expect(issuesOf([{ _for: 3, ncgr: 1 }])).toEqual(["unit 0 _for is not text"]);
    expect(issuesOf([{ _let: [1], ncgr: 1 }])).toEqual(["unit 0 _let is not an object"]);
    expect(issuesOf([{ _let: { a: true }, ncgr: 1 }])).toEqual([
      "unit 0 _let a: is not a number, an expression, or a list of words",
    ]);
    expect(issuesOf([{ _let: { a: 1.5 }, ncgr: 1 }])).toEqual(["unit 0 _let a: 1.5 is not a whole number"]);
    expect(issuesOf([{ _let: { a: [] }, ncgr: 1 }])).toEqual(["unit 0 _let a: is an empty list"]);
    expect(issuesOf([{ _let: { a: ["x", 1] }, ncgr: 1 }])).toEqual(["unit 0 _let a: has an item that is not text"]);
    expect(issuesOf([{ ncgr: 1, _units: { ncgr: 2 } }])).toEqual(["unit 0 _units is not a list"]);
    expect(issuesOf([{ ncgr: 1, _units: [] }])).toEqual(["unit 0 _units is empty"]);
    expect(issuesOf([{ ncgr: 1, _units: [{ ncgr: 2 }, 5] }])).toEqual(["unit 0.1 is not an object"]);
  });

  it("reject a label used twice or a _labels array that does not fit", () => {
    expect(issuesOf([{ ncgr: 1, label: "a", _labels: ["a"] }])).toEqual(["unit 0 has both label and _labels"]);
    expect(issuesOf([{ _for: "n in [1, 2]", ncgr: "n", _labels: ["a"] }])).toEqual([
      "unit 0 _labels has 1 names for 2 units",
    ]);
    expect(issuesOf([{ ncgr: 1, _labels: "a" }])).toEqual(["unit 0 _labels is not a list of text"]);
    expect(issuesOf([{ ncgr: 1, _labels: [1] }])).toEqual(["unit 0 _labels is not a list of text"]);
    expect(issuesOf([{ ncgr: 0 }, { _labels: ["a", "b"], _units: [{ ncgr: 1 }, { ncgr: 2, label: "x" }] }])).toEqual([
      "unit 1 _labels: expanded unit 2 already has a label",
    ]);
  });
});
