"""Builds the app's animated illustrations from the design's "Nufit App" file.

Usage, from nufit-mobile/:
    python3 scripts/design_art.py "<path to Nufit App.dc.html>"
(download the file from the claude.ai design project "Copy of Nufit Fitness App Design").

Writes:
  src/assets/programmeArt.ts  the nfp-* programme illustrations
  src/assets/welcomeArt.ts    the welcome screen's morning-ritual illustration
  src/assets/measureArt.ts    the mz-* measurement guide: a figure per site and body model, and
                              the tape-tension diagram

Each SVG symbol becomes a node tree for react-native-svg. Elements the design animates in CSS
carry their animation (keyframes parsed from the design's own CSS) so the app can replay it.
The measurement figures are drawn over the two model photos, which live in src/assets/measure/.
"""
import json, math, re, sys
from xml.dom import minidom

# --- keyframes -------------------------------------------------------------------------------
def parse_keyframes(name, css):
    m = re.search(r"@keyframes %s\{(.*?\})\}" % name, css)
    assert m, name
    tracks, rest_at = {}, []
    for sel, decls in re.findall(r"([^{}]+)\{([^{}]*)\}", m.group(1)):
        stops = []
        for s in sel.split(","):
            s = s.strip()
            stops.append(0.0 if s == "from" else 1.0 if s == "to" else float(s.rstrip("%")) / 100)
        props = {}
        for d in decls.split(";"):
            if not d.strip():
                continue
            k, v = [x.strip() for x in d.split(":", 1)]
            if k == "opacity":
                props["op"] = float(v)
            elif k == "stroke-dashoffset":
                props["dash"] = float(v)
            elif k == "transform" and v == "none":
                rest_at.extend(stops)  # back to rest, for whichever movements the keyframes use
            elif k == "transform":
                f = re.fullmatch(r"(\w+)\(([^)]*)\)", v)
                fn, args = f.group(1), [float(re.sub(r"[a-z%]+$", "", a.strip())) for a in f.group(2).split(",")]
                if fn == "rotate": props["rot"] = args[0]
                elif fn == "translateY": props["ty"] = args[0]
                elif fn == "translateX": props["tx"] = args[0]
                elif fn == "translate":
                    props["tx"] = args[0]; props["ty"] = args[1] if len(args) > 1 else 0
                elif fn == "scale":
                    props["sx"] = args[0]; props["sy"] = args[1] if len(args) > 1 else args[0]
                else: raise ValueError(v)
            else:
                raise ValueError(d)
        for at in stops:
            for k, v in props.items():
                tracks.setdefault(k, []).append([at, v])
    base = {"op": 1, "dash": 0, "rot": 0, "tx": 0, "ty": 0, "sx": 1, "sy": 1}
    for k in set(tracks) - {"op", "dash"}:
        tracks[k].extend([at, base[k]] for at in rest_at)
    for k, stops in tracks.items():
        stops.sort()
        if stops[0][0] > 0: stops.insert(0, [0, base[k]])
        if stops[-1][0] < 1: stops.append([1, base[k]])
    return tracks

# CSS timing functions as cubic-bezier control points; None is linear.
EASES = {"linear": None, "ease-in-out": [0.42, 0, 0.58, 1], "ease-out": [0, 0, 0.58, 1], "ease-in": [0.42, 0, 1, 1]}

def parse_animation(value):
    """name, seconds, easing, delay, and whether it loops (`infinite`) or plays once and holds."""
    m = re.fullmatch(r"(\w+) ([\d.]+)s (cubic-bezier\([^)]*\)|[\w-]+)(?: ([\d.]+)s)?((?: (?:infinite|both|forwards))*)", value.strip())
    assert m, value
    name, dur, ease, delay = m.group(1), float(m.group(2)), m.group(3), float(m.group(4) or 0)
    loops = "infinite" in m.group(5)
    assert loops or "both" in m.group(5) or "forwards" in m.group(5), f"a one-off animation that doesn't hold its end: {value}"
    if ease.startswith("cubic-bezier"):
        ease = [float(x) for x in ease[13:-1].split(",")]
    else:
        ease = EASES[ease]
    return name, dur, ease, delay, loops

# --- geometry --------------------------------------------------------------------------------
def path_points(d):
    toks = re.findall(r"[MmLlZz]|-?\d*\.?\d+(?:e-?\d+)?", d)
    pts, x, y, cmd, i = [], 0.0, 0.0, "M", 0
    while i < len(toks):
        t = toks[i]
        if t in "MmLlZz":
            cmd = t; i += 1
            continue
        dx, dy = float(toks[i]), float(toks[i + 1]); i += 2
        if cmd in "ml": x, y = x + dx, y + dy
        else: x, y = dx, dy
        pts.append((x, y))
        if cmd == "M": cmd = "L"
        if cmd == "m": cmd = "l"
    return pts

def bbox_centre(el):
    pts = []
    def walk(e):
        if e.nodeType != e.ELEMENT_NODE: return
        if e.tagName == "path": pts.extend(path_points(e.getAttribute("d")))
        elif e.tagName == "circle":
            cx, cy, r = (float(e.getAttribute(a)) for a in ("cx", "cy", "r"))
            pts.extend([(cx - r, cy - r), (cx + r, cy + r)])
        elif e.tagName == "g":
            assert not e.getAttribute("transform"), "nested transform inside a fill-box group"
            for c in e.childNodes: walk(c)
        else: raise ValueError(e.tagName)
    walk(el)
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return round((min(xs) + max(xs)) / 2, 3), round((min(ys) + max(ys)) / 2, 3)

def path_length(d):
    """Length of the two shapes the design gives pathLength: a straight line, or half an ellipse."""
    m = re.fullmatch(r"M([-\d.]+),([-\d.]+) L([-\d.]+),([-\d.]+)", d)
    if m:
        x1, y1, x2, y2 = map(float, m.groups())
        return math.hypot(x2 - x1, y2 - y1)
    m = re.fullmatch(r"M([-\d.]+),([-\d.]+) A([-\d.]+),([-\d.]+) 0 0 [01] ([-\d.]+),([-\d.]+)", d)
    assert m, d
    x1, y1, rx, ry, x2, y2 = map(float, m.groups())
    assert abs(abs(x2 - x1) - 2 * rx) < 0.2 and y1 == y2, d  # endpoints span the ellipse
    n = 2000
    return sum(math.hypot(rx * math.sin(math.pi * i / n), ry * math.cos(math.pi * i / n)) for i in range(n)) * math.pi / n

# --- tree --------------------------------------------------------------------------------------
camel = lambda k: re.sub(r"-(\w)", lambda m: m.group(1).upper(), k)
FONTS = {("Outfit,sans-serif", None): "Outfit_700Bold",
         ("Nunito,system-ui,sans-serif", "800"): "Nunito_800ExtraBold",
         ("Nunito,system-ui,sans-serif", "700"): "Nunito_700Bold"}
PHOTOS = {"assets/nufit-measure-female.jpg": "female", "assets/nufit-measure-male.jpg": "male"}

def converter(used, css):
    def node(el, motions):
        if el.nodeType == el.TEXT_NODE:
            return el.data if el.data.strip() else None
        attrs = {camel(k): v for k, v in el.attributes.items() if k not in ("class", "style")}
        if "fontFamily" in attrs:
            key = (attrs["fontFamily"], attrs.get("fontWeight"))
            if key not in FONTS: key = (attrs["fontFamily"], None)
            attrs["fontFamily"] = FONTS[key]
            if key[1]: del attrs["fontWeight"]
        if el.tagName == "image":
            attrs["href"] = PHOTOS[attrs["href"]]
        n = {"t": el.tagName, "a": attrs}
        style = el.getAttribute("style")
        if "animation:" in style:
            sd = dict(tuple(x.strip() for x in d.split(":", 1)) for d in style.split(";") if d.strip())
            name, dur, ease, delay, loops = parse_animation(sd["animation"])
            name = sd.get("animation-name", name)
            kf = used.setdefault(name, parse_keyframes(name, css))
            if sd.get("transform-box") == "fill-box":
                ox, oy = bbox_centre(el)
            else:
                o = sd.get("transform-origin", "0px 0px").split()
                ox, oy = float(o[0].rstrip("px")), float(o[1].rstrip("px"))
            moves = set(kf) - {"op", "dash"}
            assert not (moves and "transform" in attrs), "CSS transform would replace the transform attribute"
            base_op = float(attrs.pop("opacity")) if "op" in kf and "opacity" in attrs else 1.0
            motion = {"kf": name, "dur": dur, "delay": delay, "ease": ease, "ox": ox, "oy": oy, "op": base_op}
            if not loops: motion["once"] = True
            # react-native-svg has no pathLength: dash lengths become the path's own units.
            if "pathLength" in attrs:
                scale = path_length(attrs["d"]) / float(attrs.pop("pathLength"))
                attrs["strokeDasharray"] = " ".join(str(round(float(v) * scale, 3)) for v in attrs["strokeDasharray"].split())
                motion["ds"] = round(scale, 5)
            motions.append(motion)
            n["m"] = len(motions) - 1
        assert "pathLength" not in attrs, "pathLength on a path that isn't animated"
        kids = [c for c in (node(x, motions) for x in el.childNodes) if c is not None]
        if kids: n["c"] = kids
        return n
    return node

def symbols(prefix, markup, css):
    """Every <symbol id="{prefix}…"> in `markup` as {key: {viewBox, motions, tree}}, and the keyframes they use."""
    used, out = {}, {}
    node = converter(used, css)
    for key, vb, body in re.findall(r'<symbol id="%s([\w-]+)" viewBox="([^"]+)">(.*?)</symbol>' % prefix, markup):
        doc = minidom.parseString(f"<svg>{body}</svg>").documentElement
        motions = []
        tree = [c for c in (node(x, motions) for x in doc.childNodes) if c is not None]
        # Clip paths go first, as definitions.
        clips = [t for t in tree if t["t"] == "clipPath"]
        if clips: tree = [{"t": "defs", "a": {}, "c": clips}] + [t for t in tree if t["t"] != "clipPath"]
        out[key] = {"viewBox": vb, "motions": motions, "tree": tree}
    return out, used

HEADER = [
    'import type { ArtMotion, ArtNode, Keyframes } from "../components/designArt/types";',
    "",
]
def compact(v): return json.dumps(v, separators=(",", ":"), ensure_ascii=False)

def main(src):
    html = open(src).read()
    lines = html.splitlines()
    css = next(l for l in lines if "@keyframes nfpSlouch" in l)
    symbols_line = "".join(l for l in lines if "<symbol " in l)

    # --- programme illustrations ------------------------------------------------------------------
    TINTS = {"reset360": "#FBEAF0", "posture": "#FFE3E0", "pregnancy": "#DDF5EF", "postpregnancy": "#FDECE4",
             "perimenopause": "#EDEAFE", "geriatric": "#E3EDFF", "metabolic": "#E6F2EC", "kidsgrowth": "#FFF3D2",
             "kidssports": "#E1F1FA"}
    ALTS = {k: v for k, v in re.findall(r"art:'#nfp-(\w+)',artAlt:'([^']*)'", html)}

    arts, used = symbols("nfp-", symbols_line, css)
    assert sorted(arts) == sorted(TINTS), list(arts)
    for key, art in arts.items():
        alt = re.sub(r"^[^:]+:\s*", "", ALTS.get(key, ""))
        arts[key] = {"bg": TINTS[key], "alt": alt[:1].upper() + alt[1:], **art}
    ts = [
        "// Generated from the NuFit design file (\"Nufit App\": the nfp-* programme illustrations and their",
        "// CSS animations) by scripts/design_art.py. Regenerate rather than editing by hand.",
        "",
        *HEADER,
        "export type ProgrammeArtKey = " + " | ".join(json.dumps(k) for k in arts) + ";",
        "",
        "export const keyframes: Record<string, Keyframes> = " + compact(used) + ";",
        "",
        "export const programmeArt: Record<ProgrammeArtKey, { bg: string; alt: string; viewBox: string; motions: ArtMotion[]; tree: ArtNode[] }> = {",
        *[f"  {k}: {compact(v)}," for k, v in arts.items()],
        "};",
    ]
    open("src/assets/programmeArt.ts", "w").write("\n".join(ts) + "\n")
    print("programme", {k: len(v["motions"]) for k, v in arts.items()}, sorted(used))

    # --- welcome illustration (drawn inline on the welcome screen, not as a symbol) ------------------
    m = re.search(r'<svg viewBox="([^"]+)"[^>]*aria-label="(Morning ritual[^"]*)"[^>]*>(.*?)</svg>', html)
    assert m, "welcome illustration not found"
    welcome, used = symbols("", f'<symbol id="welcome" viewBox="{m.group(1)}">{m.group(3)}</symbol>', css)
    alt = re.sub(r"^[^:]+:\s*", "", m.group(2))
    welcome = {"alt": alt[:1].upper() + alt[1:], **welcome["welcome"]}
    bg = re.search(r'background:(#\w+);position:relative;overflow:hidden"><svg viewBox="[^"]+"[^>]*aria-label="Morning ritual', html)
    welcome["bg"] = bg.group(1) if bg else "#FBEAF0"
    ts = [
        "// Generated from the NuFit design file (\"Nufit App\": the welcome screen's morning-ritual",
        "// illustration and its CSS animations) by scripts/design_art.py. Regenerate rather than editing by hand.",
        "",
        *HEADER,
        "export const welcomeKeyframes: Record<string, Keyframes> = " + compact(used) + ";",
        "",
        "export const welcomeArt: { alt: string; bg: string; viewBox: string; motions: ArtMotion[]; tree: ArtNode[] } = " + compact(welcome) + ";",
    ]
    open("src/assets/welcomeArt.ts", "w").write("\n".join(ts) + "\n")
    print("welcome", len(welcome["motions"]), sorted(used))

    # --- measurement guide ------------------------------------------------------------------------
    figs, used = symbols("mz-", symbols_line, css)
    SITES = ["arm", "waist", "tummy", "below", "hip", "thigh"]
    assert sorted(figs) == sorted([f"{g}-{s}" for g in ("female", "male") for s in SITES] + ["tension"]), list(figs)
    # Panel colours behind each model's figure, from the design's GEO table.
    panels = dict(re.findall(r"(female|male):\{arm:.*?panel:'(#\w+)'", html, re.S))
    assert set(panels) == {"female", "male"}, panels
    ts = [
        "// Generated from the NuFit design file (\"Nufit App\": the mz-* measurement guide and its CSS",
        "// animations) by scripts/design_art.py. Regenerate rather than editing by hand.",
        "",
        *HEADER,
        "export type BodyModel = \"female\" | \"male\";",
        "/** The design's site keys; the app's MeasureSiteId calls `below` belowNavel. */",
        "export type MeasureArtSite = " + " | ".join(json.dumps(s) for s in SITES) + ";",
        "export type MeasureFigure = { viewBox: string; motions: ArtMotion[]; tree: ArtNode[] };",
        "",
        "/** The colour behind each model's photo. */",
        "export const measurePanel: Record<BodyModel, string> = " + compact(panels) + ";",
        "",
        "export const measureKeyframes: Record<string, Keyframes> = " + compact(used) + ";",
        "",
        "/** Each site drawn on each model: the photo with the landmarks, the tape going round, and a close-up. */",
        "export const measureFigures: Record<BodyModel, Record<MeasureArtSite, MeasureFigure>> = {",
    ]
    for g in ("female", "male"):
        ts.append(f"  {g}: {{")
        ts.extend(f"    {s}: {compact(figs[f'{g}-{s}'])}," for s in SITES)
        ts.append("  },")
    ts += ["};", "", "/** Too loose, just right, too tight. */", "export const tensionFigure: MeasureFigure = " + compact(figs["tension"]) + ";"]
    open("src/assets/measureArt.ts", "w").write("\n".join(ts) + "\n")
    print("measure", {k: len(v["motions"]) for k, v in figs.items()}, sorted(used))


if __name__ == "__main__":
    main(sys.argv[1])
