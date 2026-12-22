"""Draws the report's diagrams and charts as SVG. The charts read the measured values from
../evidence. Then render.mjs turns each SVG into a PNG in Chrome."""
import json, pathlib, html

HERE = pathlib.Path(__file__).parent
DATA = HERE.parent / "evidence"
OUT = HERE / "svg"
OUT.mkdir(exist_ok=True)
INK, SOFT, FILL, LINE, WARN, WARNFILL = "#193E42", "#55686b", "#EAF4F0", "#2F6F73", "#A8480F", "#FCEFE4"
esc = lambda s: html.escape(str(s))

def svg(name, w, h, body):
    marks = "".join(
        f'<marker id="{i}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="{c}"/></marker>'
        for i, c in (("a", LINE), ("w", WARN)))
    (OUT / f"{name}.svg").write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" font-family="Arial, Helvetica, sans-serif"><defs>{marks}</defs><rect width="100%" height="100%" fill="#fff"/>{"".join(body)}</svg>')

def text(x, y, s, size=15, anchor="middle", bold=False, color=INK, italic=False):
    return f'<text x="{x}" y="{y}" font-size="{size}" text-anchor="{anchor}" fill="{color}"{" font-weight=\"700\"" if bold else ""}{" font-style=\"italic\"" if italic else ""}>{esc(s)}</text>'

def box(x, y, w, h, title, lines=(), fill=FILL, stroke=LINE, size=15, r=8, dash=False):
    n = len(lines); lh = size + 4
    top = y + h / 2 - (n * lh) / 2 + size * 0.36
    out = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="1.6"{" stroke-dasharray=\"6 5\"" if dash else ""}/>']
    if title: out.append(text(x + w / 2, top, title, size, bold=True))
    out += [text(x + w / 2, top + lh * (i + 1), l, size - 2, color=SOFT) for i, l in enumerate(lines)]
    return "".join(out)

def arrow(pts, label=None, at=None, warn=False, dash=False, both=False, size=13, anchor="middle"):
    c, m = (WARN, "w") if warn else (LINE, "a")
    d = "M" + "L".join(f"{x} {y}" for x, y in pts)
    out = f'<path d="{d}" fill="none" stroke="{c}" stroke-width="1.7" marker-end="url(#{m})"{f" marker-start=\"url(#{m})\"" if both else ""}{" stroke-dasharray=\"6 5\"" if dash else ""}/>'
    if label:
        x, y = at or ((pts[0][0] + pts[-1][0]) / 2, (pts[0][1] + pts[-1][1]) / 2 - 7)
        out += text(x, y, label, size, anchor, color=WARN if warn else INK)
    return out

def person(x, y, name, lines=()):
    return (f'<g fill="none" stroke="{INK}" stroke-width="2"><circle cx="{x}" cy="{y}" r="10"/><path d="M{x} {y+10}V{y+38}M{x-15} {y+20}H{x+15}M{x} {y+38}L{x-12} {y+58}M{x} {y+38}L{x+12} {y+58}"/></g>'
            + text(x, y + 77, name, 14, bold=True) + "".join(text(x, y + 94 + 16 * i, l, 12, color=SOFT) for i, l in enumerate(lines)))

# --- Use cases ---
b = [f'<rect x="215" y="14" width="500" height="532" rx="12" fill="#fff" stroke="{INK}" stroke-width="2"/>', text(465, 42, "Resuway", 18, bold=True)]
uses = [("Register and log in", "FR001, FR002"), ("Create and edit a resume profile", "FR003, FR005"), ("Generate resume content", "FR004"),
        ("Analyse a job description", "FR006"), ("Match a resume and read the score", "FR007"), ("Tailor a resume for the job", "FR008"), ("Export the resume as a PDF", "FR009")]
for i, (t, r) in enumerate(uses):
    y = 92 + i * 68
    b.append(f'<ellipse cx="465" cy="{y}" rx="160" ry="27" fill="{FILL}" stroke="{LINE}" stroke-width="1.6"/>' + text(465, y - 1, t, 14, bold=True) + text(465, y + 16, r, 12, color=SOFT))
    b.append(f'<path d="M118 {270}L305 {y}" stroke="{INK}" stroke-width="1.3"/>')
    if i in (2, 3, 5): b.append(f'<path d="M625 {y}L812 295" stroke="{INK}" stroke-width="1.3" stroke-dasharray="6 5"/>')
b.append(person(90, 240, "Registered user", ["student, graduate", "or job seeker"]))
b.append(person(90, 60, "Guest", ["sees the landing page,", "then registers"]))
b.append(f'<path d="M118 82L305 92" stroke="{INK}" stroke-width="1.3"/>')
b.append(box(812, 262, 128, 66, "Google Gemini", ["external service"], fill="#fff", size=14))
svg("use-cases", 950, 560, b)

# --- Deployment ---
b = [f'<rect x="14" y="40" width="250" height="250" rx="12" fill="#fff" stroke="{INK}" stroke-width="1.6"/>', text(139, 30, "User's computer or phone", 14, bold=True),
     box(39, 62, 200, 92, "React web app", ["pages, forms, preview", "runs in the browser"]), box(39, 184, 200, 84, "Session storage", ["login token for", "this browser tab"], fill="#fff"),
     arrow([(139, 154), (139, 184)], both=True),
     f'<rect x="360" y="40" width="330" height="410" rx="12" fill="#fff" stroke="{INK}" stroke-width="1.6"/>', text(525, 30, "Server computer (Node.js)", 14, bold=True),
     box(385, 62, 280, 58, "Express REST API", ["routes, login check, validation, limits"]),
     box(385, 146, 280, 58, "Controllers and services", ["accounts, resumes, jobs"]),
     box(385, 230, 132, 80, "Scoring rules", ["ats-score.ts", "no AI"]), box(533, 230, 132, 80, "PDF service", ["pdfmake", "Roboto fonts"]),
     box(385, 336, 280, 88, "AI service layer", ["builds the prompt, sends it,", "checks the answer, logs the result"]),
     arrow([(525, 120), (525, 146)]), arrow([(451, 204), (451, 230)]), arrow([(599, 204), (599, 230)]), arrow([(525, 204), (525, 336)]),
     arrow([(239, 98), (385, 91)], "HTTP", (312, 84), both=True, size=12), text(312, 114, "JSON, PDF", 12, color=SOFT),
     box(780, 130, 160, 92, "MongoDB", ["Docker container", "or managed cloud"]), arrow([(665, 175), (780, 175)], "Mongoose", (723, 167), both=True, size=12),
     box(780, 330, 160, 98, "Google Gemini", ["external REST API", "gemini-3.5-flash-lite"], fill=WARNFILL, stroke=WARN),
     arrow([(665, 380), (780, 380)], "HTTPS", (723, 372), warn=True, both=True, size=12), text(723, 398, "no contact", 12, color=WARN), text(723, 413, "details", 12, color=WARN),
     text(139, 336, "Demo mode replaces the", 13, color=SOFT), text(139, 353, "Gemini call with fixed rules", 13, color=SOFT), text(139, 370, "inside the server, so nothing", 13, color=SOFT), text(139, 387, "leaves the computer.", 13, color=SOFT)]
svg("deployment", 954, 466, b)

# --- Sequence: tailoring ---
cols = {"u": (75, "User"), "w": (235, "Web app"), "a": (415, "API and job service"), "d": (605, "MongoDB"), "g": (780, "Gemini")}
b = []
H = 640
for k, (x, n) in cols.items():
    w = 150 if k == "a" else 110
    b += [f'<path d="M{x} 46V{H-14}" stroke="#9db4b3" stroke-width="1.3" stroke-dasharray="4 5"/>', box(x - w / 2, 10, w, 36, n, size=14)]
def msg(y, f, t, label, reply=False, warn=False):
    x1, x2 = cols[f][0], cols[t][0]
    return arrow([(x1, y), (x2, y)], label, ((x1 + x2) / 2, y - 7), dash=reply, warn=warn, size=12)
def own(y, k, label):
    x = cols[k][0]
    return f'<path d="M{x} {y}h26v20h-24" fill="none" stroke="{LINE}" stroke-width="1.7" marker-end="url(#a)"/>' + text(x + 34, y + 14, label, 12, "start")
b += [msg(80, "u", "w", "Tailor resume with AI"), msg(112, "w", "a", "POST /jobs/tailor"), msg(144, "a", "d", "own analysis and resume?"), msg(174, "d", "a", "both records", True),
      own(194, "a", "score again, list missing skills"), msg(248, "a", "g", "profile without contact details, job, rules")]
b += [f'<rect x="150" y="268" width="690" height="126" rx="6" fill="{WARNFILL}" stroke="{WARN}" stroke-width="1.2" stroke-dasharray="6 5"/>', text(160, 286, "if Gemini fails", 12, "start", True, WARN),
      msg(312, "g", "a", "HTTP 503: up to 3 more tries, 30 s in all", True, True), msg(342, "a", "d", "log the failure"), msg(376, "a", "w", "503 and a message to try again", True, True)]
b += [msg(424, "g", "a", "summary, skill order, bullets (JSON)", True), own(440, "a", "remove added skills, new numbers, missing skills"), msg(494, "a", "d", "save suggestions, log success"), msg(526, "a", "w", "content and warnings", True),
      msg(558, "w", "u", "edit and accept", True), msg(590, "u", "w", "Save as new resume"), msg(616, "w", "a", "POST /jobs/tailored-resume")]
svg("tailor-sequence", 870, H, b)

# --- AI pipeline ---
b = [box(10, 60, 150, 96, "User's input", ["resume profile or", "job description"], fill="#fff"), box(200, 60, 160, 96, "Prepare", ["remove contact details,", "add rules and markers"]),
     box(400, 60, 150, 96, "Model", ["Gemini, or fixed", "rules in demo mode"], fill=WARNFILL, stroke=WARN), box(590, 60, 170, 96, "Check", ["JSON shape, own facts", "only, limits"]), box(800, 60, 140, 96, "User decides", ["edits, accepts", "or discards"], fill="#fff"),
     *[arrow([(x, 108), (x2, 108)]) for x, x2 in ((160, 200), (360, 400), (550, 590), (760, 800))],
     arrow([(675, 156), (675, 208), (870, 208), (870, 156)], "unusable answer: a message, and the user can try again", (772, 230), warn=True, size=13),
     text(475, 32, "Nothing is trained or fitted. Every step runs for each request.", 14, color=SOFT, italic=True)]
svg("ai-pipeline", 950, 244, b)

# --- Data model ---
def table(x, y, w, name, rows, embedded=()):
    h = 34 + 21 * len(rows) + 8
    out = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="{FILL}" stroke="{LINE}" stroke-width="1.6"/>', text(x + w / 2, y + 22, name, 15, bold=True), f'<path d="M{x} {y+32}H{x+w}" stroke="{LINE}"/>']
    for i, (f, t) in enumerate(rows):
        out += [text(x + 12, y + 51 + 21 * i, f, 12.5, "start", bold="ref" in t or "key" in t), text(x + w - 12, y + 51 + 21 * i, t, 12, "end", color=SOFT)]
    return "".join(out)
b = [table(20, 40, 270, "users", [("_id", "key"), ("email", "unique key"), ("name", "text"), ("passwordHash", "bcrypt text"), ("role", "user | admin"), ("tokenVersion", "number")]),
     table(520, 14, 380, "resumes", [("_id", "key"), ("userId", "ref users"), ("title", "text"), ("template, color", "3 × 6 choices"), ("personalInfo", "object"), ("education[ ], experience[ ], projects[ ]", "embedded lists"), ("skills[ ], certifications[ ], languages[ ]", "embedded lists"), ("aiGeneratedContent", "object or null"), ("tailoredFor.analysisId", "ref jobanalyses")]),
     table(520, 312, 380, "jobanalyses", [("_id", "key"), ("userId", "ref users"), ("resumeId", "ref resumes or null"), ("jobTitle, jobDescription", "text"), ("requirements", "four lists"), ("atsScore, scoreBreakdown, feedback[ ]", "result of matching"), ("matchedKeywords[ ], missingKeywords[ ]", "lists"), ("tailoredContent", "object or null")]),
     table(20, 330, 270, "airequestlogs", [("_id", "key"), ("userId", "ref users"), ("requestType, provider, model", "text"), ("status, errorMessage", "text"), ("tokenEstimate, durationMs", "numbers")])]
rel = lambda pts: f'<path d="M{"L".join(f"{x} {y}" for x, y in pts)}" fill="none" stroke="{INK}" stroke-width="1.6"/>'
b += [rel([(290, 100), (520, 100)]), text(300, 93, "1", 13, "start"), text(512, 93, "0..20", 13, "end"), text(405, 93, "owns", 13, color=SOFT),
      rel([(290, 160), (400, 160), (400, 390), (520, 390)]), text(300, 153, "1", 13, "start"), text(512, 383, "0..50", 13, "end"), text(410, 290, "creates", 13, "start", color=SOFT),
      rel([(155, 208), (155, 330)]), text(163, 224, "1", 13, "start"), text(163, 322, "0..n", 13, "start"), text(163, 274, "generates", 13, "start", color=SOFT),
      rel([(710, 245), (710, 312)]), text(718, 262, "0..1", 13, "start"), text(718, 304, "0..n", 13, "start"), text(702, 284, "matched against", 13, "end", color=SOFT)]
svg("data-model", 920, 530, b)

# --- Job analysis states ---
b = [box(20, 80, 165, 74, "Analysed", ["requirements found", "no score yet"]), box(295, 80, 165, 74, "Matched", ["resume chosen", "score saved"]), box(570, 80, 165, 74, "Tailored", ["suggestions saved", "resume unchanged"]),
     box(570, 240, 165, 74, "New resume", ["original unchanged", "job scored again"], fill="#fff"),
     arrow([(185, 117), (295, 117)], "match", (240, 109)), arrow([(460, 117), (570, 117)], "tailor", (515, 109)), arrow([(652, 154), (652, 240)], "user saves", (662, 202), anchor="start"),
     arrow([(570, 277), (378, 277), (378, 154)], "matched with the new resume", (474, 269)),
     f'<path d="M340 80C340 30 415 30 415 78" fill="none" stroke="{LINE}" stroke-width="1.7" marker-end="url(#a)"/>', text(378, 30, "match again: replaces the result", 13),
     arrow([(102, 154), (102, 230)], "tailor before matching", (112, 190), warn=True, anchor="start"), text(102, 248, "refused (422), state unchanged", 13, color=WARN)]
svg("job-states", 760, 330, b)

# --- Restore drill ---
d = json.loads((DATA / "restore-drill.json").read_text())
b = [box(10, 90, 190, 96, "Saved state", ["1 resume", f"job score {d['saved']['jobScores'][0]}, PDF opens"]), box(270, 14, 210, 84, "Backup file", [f"mongodump, {d['backup']['backupSeconds']} s", f"{d['backup']['bytes']:,} bytes"], fill="#fff"),
     box(270, 184, 210, 96, "Working copy", ["resume and job deleted", "0 resumes, 0 jobs"], fill=WARNFILL, stroke=WARN), box(560, 14, 210, 84, "Restored copy", ["1 resume", f"job score {d['restored']['jobScores'][0]}, PDF opens"]),
     box(560, 184, 210, 96, "Working copy", ["unchanged by the restore", "0 resumes, 0 jobs"], fill=WARNFILL, stroke=WARN),
     arrow([(200, 120), (235, 120), (235, 56), (270, 56)]), arrow([(200, 156), (235, 156), (235, 232), (270, 232)], warn=True), arrow([(480, 56), (560, 56)], f"{d['backup']['restoreSeconds']} s", (520, 48)), arrow([(480, 232), (560, 232)], warn=True)]
svg("restore-drill", 784, 294, b)

# --- Charts -------------------------------------------------------------------------------
m = json.loads((DATA / "measurements.json").read_text())
C = ["#257de0", "#f47230", "#00b894", "#f2a600"]  # checked for colour-blind readers

# Response times: every reading as a dot, on a log scale because log in is about 100 times slower.
import math
rows = m["responseTimes"]; L, R, T = 160, 760, 46
pos = lambda v: L + (math.log10(v) - 0) / 3.7 * (R - L)
b = []
for v in (1, 10, 100, 1000):
    b.append(f'<path d="M{pos(v)} {T-8}V{T+len(rows)*48}" stroke="#dfe6e5"/>' + text(pos(v), T + len(rows) * 48 + 20, f"{v:,}", 13, color=SOFT))
b.append(f'<path d="M{pos(3000)} {T-8}V{T+len(rows)*48}" stroke="{WARN}" stroke-width="1.8" stroke-dasharray="6 5"/>' + text(pos(3000), T - 16, "limit 3,000 ms", 13, color=WARN))
for i, r in enumerate(rows):
    y = T + 22 + i * 48
    b.append(text(L - 14, y + 5, r["name"], 14, "end"))
    b += [f'<circle cx="{pos(v):.1f}" cy="{y}" r="4.5" fill="{C[0]}" fill-opacity=".3"/>' for v in r["ms"]]
    x = pos(r["p95Ms"])
    b.append(f'<path d="M{x:.1f} {y-12}V{y+12}" stroke="{INK}" stroke-width="2.5"/>' + text(pos(r["maxMs"]) + 12, y + 5, f"p95 {r['p95Ms']:.1f} ms", 13, "start", True))
b.append(text((L + R) / 2, T + len(rows) * 48 + 44, "Response time in milliseconds, logarithmic scale. 30 requests each; the black line is the 95th percentile.", 13, color=SOFT))
svg("response-times", 860, T + len(rows) * 48 + 58, b)

# Score breakdown: stacked bars.
rows = m["scores"]; L, SC = 330, 4.9
parts = [("keywords", "Keywords (40)"), ("completeness", "Completeness (25)"), ("relevance", "Relevance (20)"), ("formatting", "Formatting (15)")]
b = []; x = L
for (k, n), c in zip(parts, C):
    b.append(f'<rect x="{x}" y="10" width="13" height="13" rx="3" fill="{c}"/>' + text(x + 19, 21, n, 13, "start")); x += len(n) * 7.1 + 36
for v in (0, 25, 50, 75, 100): b.append(f'<path d="M{L+v*SC} 38V{44+len(rows)*52}" stroke="#dfe6e5"/>' + text(L + v * SC, 62 + len(rows) * 52, v, 13, color=SOFT))
wrap = {"Sample resume of someone who has the missing skills": ["Sample resume of someone who", "has the missing skills"], "Sample resume without projects or experience": ["Sample resume without projects", "or experience"]}
for i, r in enumerate(rows):
    y, x = 50 + i * 52, L
    ls = wrap.get(r["version"], [r["version"]])
    b += [text(L - 12, y + 19 - 9 * (len(ls) - 1) + 18 * j, l, 13.5, "end") for j, l in enumerate(ls)]
    for (k, _), c in zip(parts, C):
        w = r["scoreBreakdown"][k] * SC
        if w: b.append(f'<rect x="{x:.1f}" y="{y}" width="{w-2:.1f}" height="28" rx="3" fill="{c}"/>'); 
        x += w
    b.append(text(x + 8, y + 19, r["atsScore"], 15, "start", True))
b.append(text(L + 50 * SC, 84 + len(rows) * 52, "Score out of 100 for one job description", 13, color=SOFT))
svg("score-breakdown", 880, 96 + len(rows) * 52, b)

# Skill extraction per job: found of expected.
f = DATA / "ai-evaluation.json"
if f.exists():
    jobs = json.loads(f.read_text())["extraction"]["jobs"]
    L, SC, b = 235, 5.2, []
    b += [f'<rect x="{L}" y="10" width="13" height="13" rx="3" fill="{C[0]}"/>', text(L + 19, 21, "Gemini", 13, "start"), f'<rect x="{L+90}" y="10" width="13" height="13" rx="3" fill="{C[1]}"/>', text(L + 109, 21, "Demo rules (baseline)", 13, "start")]
    B = 40 + len(jobs) * 42
    for v in (0, 25, 50, 75, 100): b.append(f'<path d="M{L+v*SC} 34V{B}" stroke="#dfe6e5"/>' + text(L + v * SC, B + 18, f"{v}%", 13, color=SOFT))
    b.append(f'<path d="M{L+80*SC} 34V{B}" stroke="{WARN}" stroke-width="1.8" stroke-dasharray="6 5"/>' + text(L + 80 * SC, 28, "target 80%", 13, color=WARN))
    for i, j in enumerate(jobs):
        y = 42 + i * 42; b.append(text(L - 12, y + 19, f"{j['id']} {j['title']}", 13, "end"))
        for k, (who, c) in enumerate((("gemini", C[0]), ("demo", C[1]))):
            n, e = len(j[who]["found"]), len(j["expected"])
            b.append(f'<rect x="{L}" y="{y+k*16}" width="{max(n/e*100*SC,2):.1f}" height="14" rx="3" fill="{c}"/>' + text(L + n / e * 100 * SC + 7, y + 12 + k * 16, f"{n} of {e}", 12, "start"))
    b.append(text(L + 50 * SC, B + 40, "Share of the expected skills found", 13, color=SOFT))
    svg("skill-extraction", 830, B + 52, b)
