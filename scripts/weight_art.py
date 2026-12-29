"""Builds src/assets/weightArt.ts: the measurement guide's weigh-in figures.

Usage, from nufit-mobile/:  python3 scripts/weight_art.py

The design has no weigh-in figure, so this one is drawn here in the guide's own style and with
its own animations (the mz* keyframes, copied from the design): each model photo standing on a
glass scale, labelled landmarks, a close-up of the display settling on a number, and the three
steps lighting in turn; plus a "where to put the scale" diagram in the style of the tape-tension
one. It goes through the same converter as the design's figures (scripts/design_art.py).
"""
import json, os, sys

sys.path.insert(0, os.path.dirname(__file__))
from design_art import compact, symbols  # noqa: E402

# The design's keyframes this uses, then the weigh-in's own.
CSS = (
    "@keyframes mzLand{0%{opacity:0}6%,96%{opacity:1}100%{opacity:0}}"
    "@keyframes mzGlow{0%,68%{opacity:0;transform:scale(.5)}74%{opacity:.9;transform:scale(1.2)}84%,100%{opacity:0;transform:scale(1.7)}}"
    "@keyframes mzPing{0%{opacity:.7;transform:scale(1)}80%,100%{opacity:0;transform:scale(2.6)}}"
    "@keyframes mzS1{0%,33%{opacity:1}37%,97%{opacity:.32}100%{opacity:1}}"
    "@keyframes mzS2{0%,33%{opacity:.32}37%,66%{opacity:1}70%,100%{opacity:.32}}"
    "@keyframes mzS3{0%,66%{opacity:.32}70%,97%{opacity:1}100%{opacity:.32}}"
    "@keyframes mzOk{0%,100%{opacity:.25}50%{opacity:1}}"
    # The display: dashes while the number settles, then the reading.
    "@keyframes wDash{0%,38%{opacity:1}42%,97%{opacity:0}100%{opacity:1}}"
    "@keyframes wNum{0%,40%{opacity:0}44%,96%{opacity:1}100%{opacity:0}}"
    "@keyframes wFlick{0%,100%{opacity:.35}50%{opacity:1}}"
    # Weight pressing down through the feet.
    "@keyframes wPress{0%{opacity:0;transform:translateY(-6px)}40%{opacity:.9}100%{opacity:0;transform:translateY(5px)}}"
)

NUNITO = 'font-family="Nunito,system-ui,sans-serif"'
INK, ROSE, ROSE_INK = "#2B2735", "#9E3F5F", "#6F2840"
LCD = "#8FE3C8"

def anim(name, dur="10s", ease="ease-in-out", origin=None):
    o = f"transform-origin:{origin[0]}px {origin[1]}px;" if origin else ""
    return f'style="animation:{name} {dur} {ease} 0s infinite;transform-box:view-box;{o}"'

def landmark(x, y, label, lx, ly, w):
    """A pulsing dot on the photo with a labelled pill on the left, as the design's site figures have."""
    return (
        f'<g class="mz-a" {anim("mzLand")}>'
        f'<circle class="mz-a" cx="{x}" cy="{y}" r="3.2" fill="none" stroke="{ROSE}" stroke-width="1.4" {anim("mzPing", "1.8s", "ease-out", (x, y))}/>'
        f'<circle cx="{x}" cy="{y}" r="3.2" fill="{ROSE}" stroke="#FFFFFF" stroke-width="1.3"/></g>'
        f'<g class="mz-a" {anim("mzLand")}>'
        f'<path d="M{lx + w},{ly + 7.5} L{x - 3},{y}" fill="none" stroke="{ROSE_INK}" stroke-width="0.9" stroke-linecap="round" opacity=".6"/>'
        f'<rect x="{lx}" y="{ly}" width="{w}" height="15" rx="7.5" fill="#FFFFFF" stroke="#F4C9D5" stroke-width=".9"/>'
        f'<text x="{lx + w / 2}" y="{ly + 10.4}" text-anchor="middle" {NUNITO} font-size="7.6" font-weight="800" fill="{ROSE_INK}">{label}</text></g>'
    )

def step_pill(n, y, label, kf):
    return (
        f'<g class="mz-a" {anim(kf)}><rect x="234" y="{y}" width="122" height="24" rx="12" fill="#FFFFFF"/>'
        f'<circle cx="246" cy="{y + 12}" r="7.5" fill="#EBA3B6"/>'
        f'<text x="246" y="{y + 15}" text-anchor="middle" {NUNITO} font-size="8.5" font-weight="800" fill="{ROSE_INK}">{n}</text>'
        f'<text x="258" y="{y + 15}" {NUNITO} font-size="8.4" font-weight="800" fill="{INK}">{label}</text></g>'
    )

# Where the feet are in each photo (the photo drawn 220 × 330 at 5, -10): their centre and the floor line.
MODELS = {
    "female": {"photo": "assets/nufit-measure-female.jpg", "cx": 114.5, "sole": 296.0, "reading": "64.2"},
    "male": {"photo": "assets/nufit-measure-male.jpg", "cx": 115.0, "sole": 301.5, "reading": "78.4"},
}

def weigh_symbol(model, m):
    cx, sole = m["cx"], m["sole"]
    back, front = sole - 18, sole + 9
    glass = (
        f"M{cx - 27},{back} L{cx + 27},{back} Q{cx + 31},{back} {cx + 32},{back + 3} "
        f"L{cx + 40},{front - 3} Q{cx + 41},{front} {cx + 37},{front} L{cx - 37},{front} "
        f"Q{cx - 41},{front} {cx - 40},{front - 3} L{cx - 32},{back + 3} Q{cx - 31},{back} {cx - 27},{back} Z"
    )
    chevron = lambda x: f"M{x - 5},{sole - 62} L{x},{sole - 57} L{x + 5},{sole - 62} M{x - 5},{sole - 55} L{x},{sole - 50} L{x + 5},{sole - 55}"
    return (
        f'<symbol id="w-{model}" viewBox="0 0 360 340">'
        f'<clipPath id="wp-{model}c"><rect x="4" y="4" width="222" height="332" rx="22"/></clipPath>'
        f'<g clip-path="url(#wp-{model}c)"><image href="{m["photo"]}" x="5" y="-10" width="220" height="330" preserveAspectRatio="none"/>'
        # The scale: a glass top round the feet, its front edge, and a small display.
        f'<path d="{glass}" fill="#FFFFFF" opacity=".3" stroke="#FFFFFF" stroke-width="1.2"/>'
        f'<rect x="{cx - 37}" y="{front}" width="74" height="6" rx="2" fill="#FFFFFF" opacity=".9"/>'
        f'<rect x="{cx - 9}" y="{front + 0.8}" width="18" height="4.4" rx="1.2" fill="{INK}"/>'
        f'<rect class="mz-a" x="{cx - 6}" y="{front + 2.2}" width="12" height="1.6" rx=".8" fill="{LCD}" {anim("wFlick", "0.9s")}/>'
        f'<ellipse cx="{cx}" cy="{front + 9}" rx="44" ry="2.4" fill="{INK}" opacity=".12"/></g>'
        f'<circle class="mz-a" cx="{cx}" cy="{front + 3}" r="7" fill="none" stroke="#12B392" stroke-width="1.4" {anim("mzGlow", origin=(cx, front + 3))}/>'
        # Weight going straight down through both feet.
        f'<path class="mz-a" d="{chevron(cx - 11)}" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" {anim("wPress", "1.8s", "ease-in-out")}/>'
        f'<path class="mz-a" d="{chevron(cx + 11)}" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" {anim("wPress", "1.8s", "ease-in-out")}/>'
        + landmark(cx - 12, sole - 5, "Bare feet", 6, sole - 70, 46)
        + landmark(cx - 50, sole + 12, "Hard floor", 6, sole - 6, 50)
        # Close-up of the display.
        + '<clipPath id="wz"><circle cx="294" cy="86" r="58"/></clipPath>'
        f'<circle cx="294.0" cy="89.0" r="58" fill="{INK}" opacity=".1"/>'
        '<g clip-path="url(#wz)"><rect x="236" y="28" width="116" height="116" fill="#F3EEE8"/>'
        '<rect x="242" y="56" width="104" height="96" rx="16" fill="#FFFFFF" stroke="#DCD5CC" stroke-width="1.2"/>'
        f'<rect x="262" y="68" width="64" height="32" rx="7" fill="{INK}"/>'
        f'<text class="mz-a" x="290" y="90" text-anchor="middle" font-family="Outfit,sans-serif" font-size="17" fill="{LCD}" opacity="0" {anim("wDash")}>– –.–</text>'
        f'<text class="mz-a" x="290" y="90.5" text-anchor="middle" font-family="Outfit,sans-serif" font-size="17" fill="{LCD}" {anim("wNum")}>{m["reading"]}</text>'
        f'<text x="318" y="95" text-anchor="middle" {NUNITO} font-size="6.5" font-weight="800" fill="{LCD}" opacity=".8">kg</text>'
        f'<circle class="mz-a" cx="268" cy="74" r="1.8" fill="{LCD}" {anim("wNum")}/>'
        '<ellipse cx="274" cy="128" rx="11" ry="16" fill="#F3EEE8"/><ellipse cx="314" cy="128" rx="11" ry="16" fill="#F3EEE8"/>'
        f'<rect class="mz-a" x="258" y="64" width="72" height="40" rx="10" fill="none" stroke="#12B392" stroke-width="1.6" {anim("mzGlow", origin=(294, 84))}/></g>'
        '<circle cx="294" cy="86" r="58" fill="none" stroke="#FFFFFF" stroke-width="4"/>'
        f'<rect x="268" y="20" width="52" height="15" rx="7.5" fill="{ROSE}"/>'
        f'<text x="294" y="30.6" text-anchor="middle" {NUNITO} font-size="7.8" font-weight="800" fill="#FFFFFF" letter-spacing=".6">CLOSE-UP</text>'
        + "".join(
            f'<text x="294" y="{y}" text-anchor="middle" {NUNITO} font-size="8" font-weight="700" fill="{INK}">{t}</text>'
            for y, t in ((159.0, "Wait for the number to"), (169.5, "stop changing, then read"), (180.0, "it to the nearest 0.1 kg."))
        )
        + step_pill(1, 234, "Hard, flat floor", "mzS1")
        + step_pill(2, 263, "Step on, stand still", "mzS2")
        + step_pill(3, 292, "Read when it settles", "mzS3")
        + "</symbol>"
    )

def card(x, ok, label, scene):
    mark = (
        f'<path d="M{x + 36},{93} l3.4,3.4 6.4,-7" fill="none" stroke="#0E8E75" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
        if ok
        else f'<path d="M{x + 36},89 l7,7 M{x + 43},89 l-7,7" fill="none" stroke="#B4523F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
    )
    ink, tint = ("#0E8E75", "#DDF5EF") if ok else ("#B4523F", "#FFE3E0")
    return (
        f'<rect x="{x}" y="6" width="90" height="74" rx="14" fill="#FFFFFF"/>'
        f'<rect x="{x + 12}" y="18" width="66" height="50" rx="4" fill="#F3EEE8"/>{scene}'
        f'<circle cx="{x + 39.5}" cy="92.5" r="8.5" fill="{tint}"/>{mark}'
        f'<text x="{x + 52}" y="96" text-anchor="start" {NUNITO} font-size="8.6" font-weight="800" fill="{ink}">{label}</text>'
    )

def scale_icon(x, y, rotate=None):
    t = f' transform="rotate({rotate[0]} {rotate[1]} {rotate[2]})"' if rotate else ""
    return (
        f'<g{t}><rect x="{x}" y="{y}" width="36" height="8" rx="2.5" fill="#FFFFFF" stroke="#B7B0C0" stroke-width="1"/>'
        f'<rect x="{x + 13}" y="{y + 2.5}" width="10" height="3" rx="1" fill="{INK}"/></g>'
    )

FLOOR = (
    '<symbol id="w-floor" viewBox="0 0 330 108">'
    + card(18, False, "On a rug",
           '<rect x="30" y="50" width="66" height="18" fill="#D69A7B"/>'
           + scale_icon(45, 45, (-5, 63, 49))
           + '<path d="M30,52 l3,-3 3,3 3,-3 3,3 3,-3 3,3 3,-3 3,3 3,-3 3,3 3,-3 3,3 3,-3 3,3 3,-3 3,3 3,-3 3,3 3,-3 3,3 3,-3 3,3" fill="none" stroke="#B5775A" stroke-width="1.6" stroke-linejoin="round"/>'
           '<path d="M34,60 l58,0 M34,64 l58,0" fill="none" stroke="#B5775A" stroke-width="1" stroke-dasharray="2 3" opacity=".7"/>')
    + card(122, True, "Hard floor",
           '<rect x="134" y="50" width="66" height="18" fill="#E2DAD1"/>'
           '<path d="M150,50 L148,68 M167,50 L167,68 M184,50 L186,68 M134,59 L200,59" fill="none" stroke="#CBC1B6" stroke-width="1"/>'
           + scale_icon(149, 42))
    + '<rect class="mz-a" x="120" y="4" width="94" height="78" rx="16" fill="none" stroke="#0E8E75" stroke-width="2" '
      'style="animation:mzOk 2.4s ease-out 0s infinite;transform-box:view-box;transform-origin:167px 43px;"/>'
    + card(226, False, "Not level",
           '<rect x="238" y="50" width="66" height="18" fill="#E2DAD1"/>'
           '<path d="M238,50 L262,50 L262,45 L238,45 Z" fill="#CBC1B6"/>'
           + scale_icon(252, 43, (-9, 270, 47)))
    + "</symbol>"
)

markup = "".join(weigh_symbol(k, m) for k, m in MODELS.items()) + FLOOR
figs, used = symbols("w-", markup, CSS)
assert sorted(figs) == ["female", "floor", "male"], list(figs)

ts = [
    "// Generated by scripts/weight_art.py: the measurement guide's weigh-in figures, drawn in the",
    "// design's style. Regenerate rather than editing by hand.",
    "",
    'import type { Keyframes } from "../components/designArt/types";',
    'import type { BodyModel, MeasureFigure } from "./measureArt";',
    "",
    "export const weightKeyframes: Record<string, Keyframes> = " + compact(used) + ";",
    "",
    "/** Each model standing on the scale, with the display's close-up and the three steps. */",
    "export const weightFigures: Record<BodyModel, MeasureFigure> = {",
    *[f"  {k}: {compact(figs[k])}," for k in MODELS],
    "};",
    "",
    "/** On a rug, hard floor (pulsing), uneven spot. */",
    "export const floorFigure: MeasureFigure = " + compact(figs["floor"]) + ";",
]
open("src/assets/weightArt.ts", "w").write("\n".join(ts) + "\n")
print({k: len(v["motions"]) for k, v in figs.items()}, sorted(used))
