"""Static Research Notes, share images and press downloads. No network at build time."""
from html import escape
import json
from statistics import median
import zipfile

HOST = "https://vivekp088.github.io/f1-race-intelligence/"
FEED = "research/notes/feed.xml"
REPO = "https://github.com/Vivekp088/f1-race-intelligence"
# slug, event, headline, takeaway, interpretation, method, limit, chart label, color
NOTES = [
    ("bahrain", "Bahrain 2025", "Where Piastri pulled away", "15.023 s",
     "Oscar Piastri gained 15.023 seconds on George Russell across 22 laps, beating him on every lap from 36 to 57. Their closest lap was 42, just 0.031 seconds apart.",
     "Russell clawed back 0.116 seconds in the final sector on lap 36. Piastri still won that lap by 0.378 seconds. By lap 56, the difference over one lap had grown to 1.601 seconds.",
     "Subtract Piastri’s time from Russell’s on each matching lap, then add the 22 differences. This measures time gained during the run. It excludes the gap at the start of lap 36.",
     "Only laps 36 and 37 have complete recorded sectors for both drivers. The later lap totals cannot tell us which corners made the difference.",
     "Piastri’s advantage per lap (s)", "#b7a0ff"),
    ("ferrari", "Abu Dhabi 2024", "Ferrari stopped first. Why did Norris win?", "1.714 s",
     "Carlos Sainz gained 1.714 seconds over the pit cycle, yet Lando Norris won by 5.832 seconds.",
     "Sainz stopped on lap 25, one lap before Norris. Fresh tyres helped him close the gap, but moving a pit stop by a lap and finding more pace for the rest of the race are different decisions.",
     "Compare the sum of each driver’s times on laps 25–27. In the lab, change the stop lap first. Then keep the stop fixed and adjust Sainz’s pace after lap 27.",
     "Alternative strategies are simulations. They cannot predict how Norris would have responded to a different stop.",
     "Reconstructed deficit to Norris (s)", "#ff746d"),
    ("following", "Japan 2025", "The cost of following at Suzuka", "0.0515 s",
     "Norris’s median lap-time difference to Verstappen was 0.0515 seconds worse when he started within 1.5 seconds of the leader.",
     "A driver who is already quicker closes the gap. That makes it tricky to untangle the effect of following from the pace that put the cars close together. Try changing the threshold or swapping the driver pair.",
     "Group laps 24–53 by the approximate gap at the timing line. Exclude lap 26 for the pit exit. Compare the median of Norris’s lap time minus Verstappen’s in each group.",
     "This is an association. Fuel, tyre age and traffic can all change the comparison. The result does not isolate aerodynamic losses.",
     "Norris minus Verstappen (s)", "#80c3ff"),
    ("tyres", "Imola 2024", "Could the stopwatch warn Norris?", "Lap 59",
     "A 0.321-second slowdown triggered a warning one lap before a report of lost grip.",
     "A single slower lap can be traffic or a mistake. Looking at groups of laps reduces the influence of a single outlier. Asking for a second warning trades speed for caution.",
     "Starting on lap 29, subtract the median of the preceding three laps from the latest three. The default warning fires at 0.300 seconds. The graphic here stops before the report on lap 60.",
     "A timestamp on a report cannot establish exactly when the driver spoke. A change in pace cannot diagnose tyre wear on its own.",
     "Change in three-lap median (s)", "#67dfbb"),
    ("pits", "2025 season", "Can we predict the first pit stop?", "92 of 350",
     "A tyre-only rule landed within three laps of the first stop in 92 of 350 starts. Adding circuit history reduced that to 76.",
     "A more detailed rule can have fewer useful examples. Splitting by circuit and compound leaves small groups, and the circuit rule sometimes has to fall back to the tyre-only prediction.",
     "Train on 2023–24 stops. Predict the median first-stop lap by starting compound, then try the circuit as well when five examples are available. Score both against 2025.",
     "The sample excludes wet or unverified starts and incomplete stints. A Safety Car can change a strategy long after the starting grid is set.",
     "Tyre-only predictions in range (%)", "#ffc069"),
]


def series(out):
    root = out / "research"
    d = json.loads((root / "timing.js").read_text(encoding="utf-8").split("=", 1)[1].strip().rstrip(";"))
    source = (root / "lab.js").read_text(encoding="utf-8")
    rows = json.loads(source.split("const bahrainRows = ", 1)[1].split(";", 1)[0])
    abu, japan, n = d["9662"], d["10006"], d["9515"]["4"]
    predictions = [abs(r[6]-r[7]) for r in d["pool"] if r[0] == 2025]
    return {
        "bahrain": [(r[0], (r[5]-r[1])/1000) for r in rows],
        "ferrari": [(i, (5832-sum(abu["55"][i:])+sum(abu["4"][i:]))/1000) for i in range(23, 59)],
        "following": [(i, (japan["4"][i-1]-japan["1"][i-1])/1000) for i in range(24, 54) if i != 26],
        "tyres": [(i, (median(n[i-3:i])-median(n[i-6:i-3]))/1000) for i in range(29, 60)],
        "pits": [(w, 100*sum(x <= w for x in predictions)/len(predictions)) for w in range(11)],
    }


def card(path, note, points):
    from PIL import Image, ImageDraw, ImageFont
    slug, race, title, stat, *_, label, color = note
    image = Image.new("RGB", (1200, 630), "#0b0d10")
    draw = ImageDraw.Draw(image)
    def write(x, y, text, size, fill="#f3f5f9", anchor="la"):
        try:
            font = ImageFont.truetype("DejaVuSans-Bold.ttf", size)
        except OSError:
            font = ImageFont.load_default(size=size)
        draw.text((x,y), text, font=font, fill=fill, anchor=anchor)
    muted = "#b6becd"
    write(54, 38, "THE RACE, DECODED    /    RESEARCH NOTES", 21)
    write(1146, 38, race.upper(), 21, color, "ra")
    write(54, 84, title, 39)
    captions = {"bahrain":"gained over 22 laps", "ferrari":"gained in the pits",
                "following":"median difference", "tyres":"warning", "pits":"within ±3 laps"}
    write(54, 145, stat, 57, color)
    write(54, 221, captions[slug], 20, muted)
    write(1146, 190, label, 24, muted, "ra")
    values = [v for _,v in points]
    low, high = min(0,min(values)), max(values)
    def y(v):
        return round(495-225*(v-low)/(high-low))
    for v in [low, (low+high)/2, high]:
        draw.line((145,y(v),1146,y(v)), "#323844", 2)
        write(130,y(v),f"{v:.2f}",20,muted,"rm")
    step = 998 / (points[-1][0]-points[0][0]+1)
    for i,(lap,value) in enumerate(points):
        x = 146 + step*(lap-points[0][0]+0.5)
        draw.rectangle((x-step*.36,min(y(value),y(0)),x+step*.36,max(y(value),y(0))),color)
        if i in (0,len(points)-1) or (i%max(1,len(points)//5)==0 and i<len(points)-2):
            write(x,510,str(lap),19,muted,"ma")
    write(54,509,"± laps" if slug=="pits" else "Lap",19,muted)
    write(54,575,"OpenF1 timing   /   Vivek Patel",20,muted)
    write(1146,575,"vivekp088.github.io/f1-race-intelligence",20,muted,"ra")
    image.save(path, optimize=True)


def install(out, private=False):
    base = out/"research"
    directory = base/"notes"
    directory.mkdir(exist_ok=True)
    points = series(out)
    routes = ["research/"]
    feed = '<rss version="2.0"><channel><title>The Race, Decoded | Research Notes</title><link>'+HOST+'research/notes/</link><description>Independent race analysis by Vivek Patel</description>'
    cards, downloads = [], []
    for note in NOTES:
        slug, race, title, stat, intro, insight, method, limit, label, color = note
        card(directory/(slug+".png"), note, points[slug])
        cards.append(f'<a class="note" href="{slug}/" style="--tint:{color}"><span>{race}</span><h2>{title}</h2><p>{intro}</p><b>Read analysis →</b></a>')
        downloads.append(f'<a href="../notes/{slug}.png" download data-action="press_image">{race} · PNG ↓</a>')
        link = HOST+'research/notes/'+slug+'/'
        feed += f'<item><title>{escape(title)}</title><link>{link}</link><guid>{link}</guid><description>{escape(intro)}</description></item>'
    (directory/"feed.xml").write_text(feed+'</channel></rss>', encoding="utf-8")
    with zipfile.ZipFile(directory/"media-kit.zip","w",zipfile.ZIP_DEFLATED) as z:
        for n in NOTES:
            z.write(directory/(n[0]+".png"),n[0]+".png")
        z.writestr("Credits.txt", "The Race, Decoded | Research Notes by Vivek Patel\nIndependent project. No team or championship affiliation.\nSource: OpenF1 timing. Cite the corresponding study and retain source labels.\n"+
                   "\n".join(f"{n[0]}.png  {HOST}research/notes/{n[0]}/" for n in NOTES))

    def page(route, title, description, content, slug="bahrain", article=False):
        routes.append(route)
        root = "../"*route.count("/")
        folder = out/route
        folder.mkdir(parents=True, exist_ok=True)
        schema = {"@context":"https://schema.org","@type":"Article" if article else "CollectionPage",
                  "name":title, "url":HOST+route, "description":description, "image":HOST+"research/notes/"+slug+".png",
                  "author":{"@type":"Person","name":"Vivek Patel"}}
        if article:
            schema["headline"] = title
        metadata = "" if private else f"""<script type="application/ld+json">{json.dumps(schema)}</script>
<meta property="og:image" content="{schema['image']}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{escape(title)}"><meta property="og:type" content="{'article' if article else 'website'}"><meta name="twitter:card" content="summary_large_image">"""
        (folder/"index.html").write_text(f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>{escape(title)} · The Race Decoded</title>
<meta name="description" content="{escape(description)}"><link rel="icon" href="{root}assets/mark.svg">
<link rel="alternate" type="application/rss+xml" title="Research Notes" href="{root}{FEED}">
<link rel="stylesheet" href="{root}research/notes.css">{metadata}</head><body class="notebook">
<main id="notes">{content}
<footer><a href="{root}research/">Research Lab</a><a href="{root}research/notes/">Research Notes</a><a href="{root}research/media/">Media kit</a><a href="{root}{FEED}">RSS feed</a></footer></main>
<script src="{root}research/actions.js"></script></body></html>""",encoding="utf-8")

    for i,note in enumerate(NOTES):
        slug, race, title, stat, intro, insight, method, limit, label, color = note
        nxt = NOTES[(i+1)%len(NOTES)]
        page("research/notes/"+slug+"/",title,intro,f"""
<article style="--tint:{color}"><div class="lead"><div><a class="eyebrow" href="../">Research Notes</a> &nbsp; / &nbsp; {race}
<h1>{title}</h1><p>{intro}</p><small>By Vivek Patel</small>
<div class="buttons"><a class="primary" data-action="open_study" href="../../?study={slug}">Try the study →</a>
<button type="button" data-copy>Copy link</button></div></div>
<figure><img width="1200" height="630" src="../{slug}.png" alt="{escape(label)}. {escape(intro)}">
<figcaption><a download data-action="note_chart" href="../{slug}.png">Download chart ↓</a></figcaption></figure></div>
<div class="reading"><section><h2>What happened</h2><p>{insight}</p></section>
<section><h2>How we measured it</h2><p>{method}</p></section>
<section><h2>What the data can’t tell us</h2><p>{limit}</p></section></div>
<p class="source">Timing from <a href="https://openf1.org/docs/">OpenF1</a>. <a href="../../?study={slug}&amp;details=raw">Inspect the data</a> or <a href="../../?study={slug}&amp;details=method">review the calculation</a>.</p>
<a class="next" href="../{nxt[0]}/">Next study &nbsp; → &nbsp; {nxt[2]}</a></article>""",slug,True)
    page("research/notes/","Research Notes","Five race questions answered with timing data, charts and interactive experiments.",f"""
<div class="intro"><h1>Research Notes</h1><div class="buttons"><a href="../media/">Media kit</a><a href="feed.xml">RSS feed</a></div></div>
<div class="lead featured"><div><span class="eyebrow">Bahrain 2025</span><h2>{NOTES[0][2]}</h2><p>{NOTES[0][4]}</p><a class="primary" href="bahrain/">Read analysis →</a></div>
<img width="1200" height="630" src="bahrain.png" alt="Piastri’s lap advantage grows to 1.601 seconds on lap 56"></div>
<div class="collection">{''.join(cards[1:])}</div>""")
    page("research/media/","Media kit","Download five race charts and find source credits, methodology and collaboration details.",f"""
<div class="lead"><div><span class="eyebrow">The Race, Decoded</span><h1>Media kit</h1>
<p>F1 Race Intelligence is an independent project by Vivek Patel. Explore race strategy, compare driver pace and test decisions using recorded Formula 1 timing.</p>
<a class="primary" data-action="media_kit" href="../notes/media-kit.zip" download>Download five charts · ZIP ↓</a></div>
<img width="1200" height="630" src="../notes/ferrari.png" alt="Example race graphic showing Sainz’s deficit to Norris"></div>
<div class="reading"><section><h2>Individual charts</h2>{''.join(downloads)}</section>
<section><h2>Credit and sources</h2><p>Credit Vivek Patel, The Race, Decoded. Link to the <a href="../notes/">original study</a> and keep the timing source visible. Charts use OpenF1 data. Review the <a href="../../credits.html">source credits</a> before reuse.</p></section>
<section><h2>Work together</h2><p>For interviews, corrections or a classroom demonstration, include the race and question you’re exploring.</p><a href="mailto:theracedecoded@gmail.com">Email Vivek</a>
<a href="{REPO}">View the code</a></section></div><p class="source">Independent project. No affiliation with Formula 1, the FIA or any team.</p>""")
    if not private:
        sitemap = out/"sitemap.xml"
        xml = sitemap.read_text(encoding="utf-8")
        extra = "".join(f"<url><loc>{HOST}{route}</loc></url>\n" for route in routes if f"<loc>{HOST}{route}</loc>" not in xml)
        sitemap.write_text(xml.replace("</urlset>",extra+"</urlset>"), encoding="utf-8")

    lab = base/"index.html"
    head = '<link rel="stylesheet" href="notes.css">'
    if not private:
        head += f'<meta property="og:image" content="{HOST}research/notes/bahrain.png"><meta name="twitter:card" content="summary_large_image">'
        head += '<script type="application/ld+json">'+json.dumps({
            "@context":"https://schema.org","@type":"CollectionPage","name":"Research Lab",
            "url":HOST+"research/","hasPart":[{"@type":"Article","name":n[2],
                "url":HOST+"research/notes/"+n[0]+"/"} for n in NOTES]})+'</script>'
    toolbar = """<div class="study-tools"><a href="notes/">Research Notes</a>
<a id="analysis" href="notes/ferrari/">Read analysis</a>
<button type="button" id="share-study">Share &amp; export</button></div>"""
    html = lab.read_text(encoding="utf-8").replace("</head>",head+"</head>",1)
    html = html.replace('<div class="experiment">',toolbar+'<div class="experiment">',1)
    lab.write_text(html.replace("</body>",'<script src="actions.js"></script></body>'),encoding="utf-8")
    for file, prefix in [(lab,"notes/"),(out/"index.html","research/notes/"),(out/"resources.html","research/notes/")]:
        html = file.read_text(encoding="utf-8")
        if file.name == "resources.html":
            html = html.replace("Data and credits</h2>",'Data and credits</h2><a href="research/notes/">Research Notes</a>',1)
            html = html.replace("Run and build</h2>",'Run and build</h2><a href="research/media/">Media kit</a>',1)
        rss = f'<link rel="alternate" type="application/rss+xml" title="Research Notes" href="{prefix}feed.xml">'
        file.write_text(html.replace("</head>",rss+"</head>",1),encoding="utf-8")
