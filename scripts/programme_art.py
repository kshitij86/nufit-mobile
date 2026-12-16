"""Builds src/assets/programmeArt.ts from the design's "Nufit App" file.

Usage, from nufit-mobile/: python3 scripts/programme_art.py "<path to Nufit App.dc.html>" src/assets/programmeArt.ts
(download the file from the claude.ai design project "Copy of Nufit Fitness App Design").

Each nfp-* symbol becomes a node tree for react-native-svg; elements with class nfp-a carry
their CSS animation (keyframes parsed from the design's own CSS) so the app can replay it.
"""
import json, re, sys
from xml.dom import minidom

src, out = sys.argv[1], sys.argv[2]
html = open(src).read()
lines = html.splitlines()
css = next(l for l in lines if "@keyframes nfpSlouch" in l)
symbols_line = next(l for l in lines if '<symbol id="nfp-reset360"' in l)

TINTS = {"reset360": "#FBEAF0", "posture": "#FFE3E0", "pregnancy": "#DDF5EF", "postpregnancy": "#FDECE4",
         "perimenopause": "#EDEAFE", "geriatric": "#E3EDFF", "metabolic": "#E6F2EC", "kidsgrowth": "#FFF3D2",
         "kidssports": "#E1F1FA"}
ALTS = {k: v for k, v in re.findall(r"art:'#nfp-(\w+)',artAlt:'([^']*)'", html)}

# --- keyframes -------------------------------------------------------------------------------
def parse_keyframes(name):
    m = re.search(r"@keyframes %s\{(.*?\})\}" % name, css)
    assert m, name
    tracks = {}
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
            elif k == "transform":
                f = re.fullmatch(r"(\w+)\(([^)]*)\)", v)
                fn, args = f.group(1), [float(re.sub(r"[a-z%]+$", "", a.strip())) for a in f.group(2).split(",")]
                if fn == "rotate": props["rot"] = args[0]
                elif fn == "translateY": props["ty"] = args[0]
                elif fn == "translateX": props["tx"] = args[0]
                elif fn == "scale":
                    props["sx"] = args[0]; props["sy"] = args[1] if len(args) > 1 else args[0]
                else: raise ValueError(v)
            else:
                raise ValueError(d)
        for at in stops:
            for k, v in props.items():
                tracks.setdefault(k, []).append([at, v])
    base = {"op": 1, "dash": 0, "rot": 0, "tx": 0, "ty": 0, "sx": 1, "sy": 1}
    for k, stops in tracks.items():
        stops.sort()
        if stops[0][0] > 0: stops.insert(0, [0, base[k]])
        if stops[-1][0] < 1: stops.append([1, base[k]])
    return tracks

# --- fill-box centres ------------------------------------------------------------------------
def path_points(d):
    toks = re.findall(r"[MmLlZz]|-?\d*\.?\d+(?:e-?\d+)?", d)
    pts, x, y, cmd, i = [], 0.0, 0.0, "M", 0
    while i < len(toks):
        t = toks[i]
        if t in "MmLlZz":
            cmd = t; i += 1
            if t in "Zz": continue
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

# --- tree --------------------------------------------------------------------------------------
camel = lambda k: re.sub(r"-(\w)", lambda m: m.group(1).upper(), k)
used = {}

def node(el, motions):
    if el.nodeType == el.TEXT_NODE:
        return el.data if el.data.strip() else None
    attrs = {camel(k): v for k, v in el.attributes.items() if k not in ("class", "style")}
    if attrs.get("fontFamily") == "Outfit,sans-serif":
        attrs["fontFamily"] = "Outfit_700Bold"
    n = {"t": el.tagName, "a": attrs}
    style = el.getAttribute("style")
    if "animation:" in style:
        sd = dict(tuple(x.strip() for x in d.split(":", 1)) for d in style.split(";") if d.strip())
        parts = sd["animation"].split()
        name, dur, ease = parts[0], float(parts[1].rstrip("s")), parts[2]
        delay = float(parts[3].rstrip("s")) if len(parts) > 3 and parts[3].endswith("s") else 0.0
        assert ease in ("linear", "ease-in-out"), ease
        kf = used.setdefault(name, parse_keyframes(name))
        if sd.get("transform-box") == "fill-box":
            ox, oy = bbox_centre(el)
        else:
            o = sd.get("transform-origin", "0px 0px").split()
            ox, oy = float(o[0].rstrip("px")), float(o[1].rstrip("px"))
        moves = set(kf) - {"op", "dash"}
        assert not (moves and "transform" in attrs), "CSS transform would replace the transform attribute"
        base_op = float(attrs.pop("opacity")) if "op" in kf and "opacity" in attrs else 1.0
        motions.append({"kf": name, "dur": dur, "delay": delay, "ease": ease, "ox": ox, "oy": oy, "op": base_op})
        n["m"] = len(motions) - 1
    kids = [c for c in (node(x, motions) for x in el.childNodes) if c is not None]
    if kids: n["c"] = kids
    return n

arts = {}
for key, vb, body in re.findall(r'<symbol id="nfp-(\w+)" viewBox="([^"]+)">(.*?)</symbol>', symbols_line):
    doc = minidom.parseString(f"<svg>{body}</svg>").documentElement
    motions = []
    tree = [c for c in (node(x, motions) for x in doc.childNodes) if c is not None]
    alt = re.sub(r"^[^:]+:\s*", "", ALTS.get(key, ""))
    arts[key] = {"bg": TINTS[key], "alt": alt[:1].upper() + alt[1:], "viewBox": vb, "motions": motions, "tree": tree}
assert len(arts) == 9, list(arts)

ts = [
    "// Generated from the NuFit design file (\"Nufit App\": the nfp-* programme illustrations and their",
    "// CSS animations) by scripts/programme_art.py. Regenerate rather than editing by hand.",
    "",
    "export type ProgrammeArtKey = " + " | ".join(json.dumps(k) for k in arts) + ";",
    "",
    "/** One SVG element for react-native-svg: tag, attributes (camelCased), children; `m` indexes `motions`. */",
    "export type ArtNode = { t: string; a: Record<string, string>; c?: (ArtNode | string)[]; m?: number };",
    "",
    "/** A CSS animation on one element: keyframes by name, seconds, transform origin, opacity when idle. */",
    "export type ArtMotion = { kf: string; dur: number; delay: number; ease: \"linear\" | \"ease-in-out\"; ox: number; oy: number; op: number };",
    "",
    "/** Keyframe tracks: [offset 0..1, value] stops for opacity, stroke-dashoffset, rotate (deg), translate, scale. */",
    "export type Keyframes = Partial<Record<\"op\" | \"dash\" | \"rot\" | \"tx\" | \"ty\" | \"sx\" | \"sy\", [number, number][]>>;",
    "",
    "export const keyframes: Record<string, Keyframes> = " + json.dumps(used, separators=(",", ":")) + ";",
    "",
    "export const programmeArt: Record<ProgrammeArtKey, { bg: string; alt: string; viewBox: string; motions: ArtMotion[]; tree: ArtNode[] }> = {",
]
for k, v in arts.items():
    ts.append(f"  {k}: " + json.dumps(v, separators=(",", ":")) + ",")
ts.append("};")
open(out, "w").write("\n".join(ts) + "\n")
print({k: len(v["motions"]) for k, v in arts.items()}, sorted(used))
