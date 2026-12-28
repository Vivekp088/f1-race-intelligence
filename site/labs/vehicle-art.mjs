// Original instrument drawings. No external paths or data strings enter the markup.
const teal = "#67e7f8",
  gold = "#ffbf65",
  red = "#ff7e74",
  white = "#f1f6fd",
  plate = "#273a50";
const circle = (x, y, r, c, edge = "none", w = 2) =>
  '<circle cx="' +
  x +
  '" cy="' +
  y +
  '" r="' +
  r +
  '" fill="' +
  c +
  '" stroke="' +
  edge +
  '" stroke-width="' +
  w +
  '"/>';
const rect = (x, y, w, h, c, r = 4) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" rx="' +
  r +
  '" fill="' +
  c +
  '"/>';
const label = (x, y, t, c = white, n = 15) =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" font-size="' +
  n +
  '" fill="' +
  c +
  '">' +
  t +
  "</text>";
const line = (x, y, u, v, c = teal, w = 2) =>
  '<path d="M' +
  x +
  " " +
  y +
  "L" +
  u +
  " " +
  v +
  '" stroke="' +
  c +
  '" stroke-width="' +
  w +
  '"/>';
const chain = (pts, c = teal, w = 2) =>
  '<polyline fill="none" stroke="' +
  c +
  '" stroke-width="' +
  w +
  '" points="' +
  pts.join(" ") +
  '"/>';
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
function topCar() {
  return (
    '<g fill="#151e29" stroke="#8da0b3" stroke-width="2">' +
    '<path d="M90 118H439V132H90Z M135 57L190 121L135 192L167 125Z M393 57L333 120L393 192L365 125Z"/>' +
    '<path d="M65 125L188 106L219 76Q230 66 260 70L371 116L416 116V134H371L260 180Q230 184 219 174L188 144Z" fill="#304459"/>' +
    '<path d="M70 53H98V197H70Z M415 61H445V189H415Z M204 72L231 57H350L386 91H222Z M204 178L231 193H350L386 159H222Z" fill="#263347"/>' +
    '<path d="M65 125L186 115L303 95L376 125L303 155L186 135Z" fill="#777f88"/>' +
    '<ellipse cx="242" cy="125" rx="34" ry="19" fill="#0c151f" stroke="#fab550" stroke-width="5"/>' +
    '<path d="M207 125H224 M285 125H380" stroke="#fdaf44" stroke-width="5"/></g>' +
    [
      [108, 39],
      [108, 171],
      [361, 35],
      [361, 175],
    ]
      .map(
        ([x, y], i) =>
          rect(x, y, 61, i < 2 ? 40 : 43, "#050a11", 9) +
          rect(x + 10, y + 3, 6, 34, "#4d6577") +
          rect(x + 44, y + 3, 6, 34, "#4d6577"),
      )
      .join("")
  );
}
export const stations = [
  [
    "Wheel speed",
    "Hub pickups report rotation. The public speed channel gives vehicle speed, with no individual wheel readings.",
    138,
    55,
    "02",
    1,
  ],
  [
    "Engine speed",
    "A trigger wheel and pickup can count shaft revolutions. Compare RPM immediately before and after an upshift.",
    314,
    123,
    "10",
    2,
  ],
  [
    "Gear selection",
    "The control system can report the engaged gear. A public gear change does not reveal clutch pressure.",
    371,
    128,
    "11",
    3,
  ],
  [
    "Pedal travel",
    "A pedal sensor captures the driver’s request. Throttle percentage alone cannot tell you wheel torque.",
    178,
    119,
    "05",
    4,
  ],
  [
    "Braking",
    "Compare the brake switch with the fall in speed. It is an on/off channel. There is no brake pressure here.",
    148,
    191,
    "02",
    5,
  ],
  [
    "Roll hoop camera",
    "A high forward view gives context for traffic. This recording has no video channel. Camera placement is illustrative.",
    273,
    125,
    "C4",
    1,
  ],
  [
    "Nose camera",
    "A low forward view helps show curbs. The speed trace is independent of the camera.",
    87,
    115,
    "C2",
    1,
  ],
  [
    "Driver camera",
    "The rear-facing housing can frame the cockpit. There is no driver image or biometric feed here.",
    209,
    119,
    "C1",
    1,
  ],
  [
    "Rear camera",
    "A rear-facing view would show following cars. Track timing supplies gaps separately.",
    432,
    127,
    "C6",
    1,
  ],
];
function diagram(id, p, R, k, station) {
  const row = R.rows[k],
    u = k / (R.rows.length - 1);
  switch (id) {
    case "DYN-01": {
      const top = 60 - row[1] * 1.75,
        low = 178 - row[3] * 1.75;
      return (
        rect(110, top - 29, 300, 31, "#4c738f", 8) +
        rect(137, top - 22, 127, 8, teal) +
        label(287, top - 8, p.m + " kg") +
        line(88, low + 25, 434, low + 25, white, 4) +
        line(123, low, 400, low, "#99b2c4", 9) +
        chain(
          [
            [192, top],
            ...Array.from({ length: 15 }, (_, i) => [
              192 + (i % 2 === 0 ? 1 : -1) * 30,
              top + ((low - top) * (i + 1)) / 16,
            ]),
            [192, low],
          ],
          gold,
          5,
        ) +
        rect(308, top, 8, low - top, white) +
        rect(291, low - 56, 42, 61, "#3a6b84") +
        rect(298, low - 50, 28, 35, teal) +
        label(28, 105, "Spring", gold) +
        line(94, 99, 156, 99, gold, 1) +
        label(383, 115, "Damper", teal) +
        line(328, 110, 373, 110) +
        label(181, 237, "Moving road · amplified", white, 13)
      );
    }
    case "DYN-03": {
      const [a, b] = R.limits,
        [x, y] = R.point,
        f = Math.min(
          197 / Math.max(a, Math.abs(p.fx)),
          94 / Math.max(b, Math.abs(p.fy)),
        );
      return (
        '<ellipse cx="258" cy="129" rx="' +
        a * f +
        '" ry="' +
        b * f +
        '" stroke="' +
        teal +
        '" fill="#163449" stroke-width="2"/>' +
        line(48, 129, 458, 129, "#7e9bad", 1) +
        line(258, 25, 258, 230, "#7e9bad", 1) +
        label(12, 122, "Brake") +
        label(452, 122, "Drive") +
        label(155, 19, "Requested", gold) +
        label(270, 19, "Applied", teal) +
        line(258, 129, 258 + p.fx * f, 129 - p.fy * f, gold, 3) +
        circle(258 + p.fx * f, 129 - p.fy * f, 8, "none", gold) +
        line(258, 129, 258 + x * f, 129 - y * f, teal, 4) +
        circle(258 + x * f, 129 - y * f, 5, teal) +
        circle(258 + row[0] * f, 129 - row[1] * f, 3.5, white)
      );
    }
    case "DYN-04":
      return (
        topCar() +
        [
          [135, 58],
          [135, 190],
          [390, 58],
          [390, 190],
        ]
          .map(
            ([x, y], i) =>
              circle(
                x,
                y,
                Math.sqrt(row[i + 1]) * 0.42,
                "#17374eaa",
                i % 2 ? gold : teal,
                4,
              ) +
              label(
                x - 40,
                y < 100 ? 22 : 239,
                Math.round(row[i + 1]) + " N",
                i % 2 ? gold : teal,
              ),
          )
          .join("") +
        label(184, 21, "Front ←", white, 14)
      );
    case "PWR-01": {
      const n = row[1] / 100;
      return (
        rect(90, 53, 330, 115, plate, 14) +
        rect(417, 82, 14, 54, white) +
        repeat(
          15,
          (i) =>
            rect(103 + 20.3 * i, 67, 16, 86, "#142130") +
            rect(
              103 + 20.3 * i,
              67,
              16 * Math.max(0, Math.min(1, 15 * n - i)),
              86,
              n < 0.2 ? gold : teal,
            ),
        ) +
        label(93, 35, "Usable window · 4 MJ") +
        label(350, 35, Math.round(n * 100) + "%", teal, 20) +
        label(
          92,
          202,
          row[2] > 0
            ? "Motor draws energy"
            : row[2] < 0
              ? "Braking recharges"
              : "No exchange",
          row[2] > 0 ? gold : teal,
          18,
        ) +
        label(328, 202, Math.abs(row[2]).toFixed(0) + " kW", white, 18) +
        label(90, 229, Math.round(row[3]) + " km/h · hypothetical speed trace")
      );
    }
    case "PWR-03":
      return (
        line(50, 112, 460, 112, "#768ca1", 12) +
        R.gears
          .map((r, i) => {
            const size = 20 + 22 * r,
              c = i + 1 === row[2] ? gold : "#63778f",
              x = 62 + i * 54;
            return (
              rect(x, 112 - size, 34, size * 2, c) +
              repeat(8, (n) =>
                rect(x, 112 - size + size * 0.25 * n, 34, 3, plate, 0),
              ) +
              label(x + 9, 231, i + 1, c, 19)
            );
          })
          .join("") +
        label(
          254,
          29,
          Math.round(row[3]) + " rpm  /  " + Math.round(row[1]) + " km/h",
          teal,
        )
      );
    case "THM-01": {
      const heat =
        "hsl(" + Math.max(4, 205 - 0.265 * (row[1] - 25)) + " 76% 57%)";
      return (
        circle(139, 126, 103, heat) +
        circle(139, 126, 54, "#111c29") +
        repeat(p.holes, (i) =>
          circle(
            139 + Math.cos((i * 2 * Math.PI) / p.holes) * 78,
            126 + Math.sin((i * 2 * Math.PI) / p.holes) * 78,
            3.2,
            "#101b27",
          ),
        ) +
        label(94, 133, Math.round(row[1]) + " °C", white, 19) +
        label(270, 51, "Section · " + p.width + " mm") +
        rect(287, 82, 140, 2.5 * p.width, heat) +
        rect(287, 80 + 1.25 * p.width, 140, 8, plate) +
        repeat(3, (i) => line(257, 90 + i * 17, 281, 90 + i * 17, teal, 3)) +
        label(
          274,
          193,
          row[2] > 0 ? "Braking" : "Cooling",
          row[2] > 0 ? gold : teal,
          18,
        ) +
        label(274, 218, "Bulk color only", white, 14)
      );
    }
    case "STR-01": {
      const h = p.core * 1.6,
        s = 4 * p.blocks;
      return (
        rect(59, 100 - h / 2, 402, h, "#845828") +
        repeat(19, (i) =>
          chain(
            [
              [60 + 21 * i, 100],
              [65 + 21 * i, 100 - h / 2],
              [76 + 21 * i, 100 - h / 2],
              [81 + 21 * i, 100],
              [76 + 21 * i, 100 + h / 2],
              [65 + 21 * i, 100 + h / 2],
              [60 + 21 * i, 100],
            ],
            gold,
            1.5,
          ),
        ) +
        rect(59, 93 - h / 2 - s, 402, s, teal) +
        rect(59, 107 + h / 2, 402, s, teal) +
        line(260, 9, 260, 42, gold, 4) +
        chain(
          [
            [251, 33],
            [260, 42],
            [269, 33],
          ],
          gold,
          3,
        ) +
        label(275, 29, p.load + " N") +
        label(59, 30, "Carbon skins", teal) +
        line(60, 176, 460, 176, "#728296") +
        chain(
          R.rows.map((r, i) => [60 + 4 * i, 176 + (36 * r[1]) / R.rows[50][1]]),
          teal,
          3,
        ) +
        circle(60 + 400 * u, 176 + (36 * row[1]) / R.rows[50][1], 6, gold) +
        chain(
          [
            [48, 191],
            [60, 176],
            [72, 191],
          ],
          white,
        ) +
        chain(
          [
            [449, 191],
            [460, 176],
            [472, 191],
          ],
          white,
        ) +
        label(117, 239, "Simply supported · sag amplified")
      );
    }
    case "OBS-01": {
      const [name, , x, y] = stations[station];
      return (
        topCar() +
        line(x, y, x, 27, gold) +
        circle(x, y, 9, gold, "#fff") +
        label(36, 21, name, gold, 16) +
        label(299, 21, "Illustrative position", white, 14) +
        label(
          53,
          241,
          "Sensor  →  control unit  →  radio  →  pit wall",
          teal,
          15,
        )
      );
    }
  }
}
export function art(id, p, R, k, station) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 520 250" stroke-linejoin="round" font-family="Plex,monospace">' +
    diagram(id, p, R, k, station) +
    "</svg>"
  );
}
