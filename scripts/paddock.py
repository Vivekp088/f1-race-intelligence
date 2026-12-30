"""Homepage gallery and two self-contained driving games."""

from hashlib import sha256


def highlights(assets):
    slides = [
        ("blueprint", "MCL39 · Cutaway", "Open blueprint", "car/blueprint/",
         "plates/cutaway.webp", "Cutaway of the McLaren with the engine and gearbox highlighted",
         "Trace the power unit from the cockpit to the rear axle."),
        ("engine", "Inside the hybrid V6", "Run the engine", "car/?view=crank#assembly",
         "plates/engine.webp", "Line drawing of the V6 with the exhaust runners exposed",
         "Follow the pistons, crankshaft and turbo in motion."),
        ("showroom", "McLaren · No. 4", "Open showroom", "car/?view=showroom#assembly",
         "assembly.webp", "Papaya and carbon McLaren in a dark studio",
         "Rotate the car and try eight liveries."),
    ]
    content = ""
    for key, name, link, target, image, alt, note in slides:
        # The site builder versions the common Garage poster.
        if image != "assembly.webp":
            image += "?v=" + sha256((assets / image).read_bytes()).hexdigest()[:12]
        content += f"""
        <div class="feature-view feature-{key}" hidden>
          <div class="feature-top"><span>{name}</span><a href="{target}">{link}</a></div>
          <div class="feature-image">
            <template><img loading="lazy" src="assets/evolution/{image}" alt="{alt}" decoding="async"></template>
          </div>
          <small>{note}</small>
        </div>"""
    marks = "".join(
        f'<button type="button" aria-label="Show {name}" data-feature="{i}"><span></span></button>'
        for i, name in enumerate(("circuit", "blueprint", "engine", "showroom"))
    )
    return content + f"""
      <p id="feature-status" role="status"></p>
      <div hidden class="feature-controls" role="group" aria-label="Slideshow controls">
        <button type="button" id="feature-run" aria-label="Pause slideshow">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>
        </button>
        <div class="feature-dots">{marks}</div>
        <button type="button" id="feature-back" aria-label="Previous slide">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>
        </button>
        <button type="button" id="feature-next" aria-label="Next slide">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
        </button>
      </div>"""


def games():
    return """<section class="race-games" aria-labelledby="games-title">
      <header><h1 id="games-title">Mini games</h1>
        <p>Two moments where a tenth matters. Tap the button or focus it and press Space.</p></header>
      <noscript>Enable JavaScript to play. <a href="../">Return to Learn</a></noscript>
      <div class="game-pair">
        <section id="start-game" aria-labelledby="start-title">
          <h2 id="start-title">Lights out</h2>
          <p>Wait for all five red lights to go out. Then launch as fast as you can.</p>
          <div class="game-scene start-scene" aria-hidden="true">
            <div class="gantry"><i></i><i></i><i></i><i></i><i></i></div>
            <strong>On the grid</strong>
          </div>
          <button type="button" class="game-action" disabled>Start sequence</button>
          <p role="status">The delay changes every launch.</p>
          <p class="game-best">Best reaction <b>—</b></p>
        </section>
        <section id="brake-game" aria-labelledby="brake-title">
          <h2 id="brake-title">Box, box</h2>
          <p>Tap the brake once. Stop the front wheels on the yellow line, allowing for braking distance.</p>
          <div class="game-scene pit-scene" aria-hidden="true">
            <div class="pit-readout"><span>60 km/h</span><strong>40.0 m</strong></div>
            <div class="pit-road">
              <div class="pit-mark"></div>
              <svg class="pit-racer" viewBox="0 0 138 58" fill="#ff942d">
                <path fill="#0a0f17" d="M9 11H65L114 24V34L65 47H9Z"/>
                <path stroke="#a2aeba" stroke-width="2" d="M23 9V49M98 10 80 30 98 48M111 10 89 30 111 48"/>
                <g stroke="#5e6977" stroke-width="1" fill="#050a10">
                  <rect x="12" y="0" width="23" height="12" rx="4"/><rect x="12" y="46" width="23" height="12" rx="4"/>
                  <rect x="92" y="1" width="23" height="10" rx="4"/><rect x="92" y="47" width="23" height="10" rx="4"/>
                </g>
                <path d="M2 9h9v40H2zM20 29Q52 9 70 12L86 22 128 26V32L86 36 70 46Q52 49 20 29"/>
                <path fill="#141b28" d="M39 29l29-9 15 9-15 9ZM118 4h12l6 22v6l-6 22h-12l6-25z"/>
                <path d="M121 4h12v3h-12zM121 51h12v3h-12zM125 25h11v8h-11z"/>
                <circle cx="70" cy="29" r="5" fill="#c2f553"/>
                <path stroke="white" d="M103.5 2v9m0 36v9" stroke-width="2"/>
              </svg>
            </div>
            <small>Brake distance <b>8.0 m</b></small>
          </div>
          <button type="button" class="game-action" disabled>Enter pit lane</button>
          <p role="status">Aim for 10 cm or closer. Try braking with 8 m left.</p>
          <p class="game-best">Closest stop <b>—</b></p>
        </section>
      </div>
      <p class="game-note">Personal bests last until you leave the page. Reaction times include your device’s input delay. The pit lane uses a simplified braking model.</p>
      <a href="../engineering/pit-stop/">How a pit stop works →</a>
    </section>"""
