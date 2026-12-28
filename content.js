/* ------------------------------------------------------------------
   GREYROCK MOTION WEBSITE: ALL THE TEXT AND DETAILS   (site v14)

   index.html (the front page) and linea.html (the Linea project page
   with the 3D build) both read this file.

   This is the only file you edit. Change the words between the
   quotation marks, save, and refresh the page in the browser.

   Rules:
   - Keep the quotation marks and the commas at the ends of lines.
   - Anything left as "" counts as "not added yet". The grey bar at
     the bottom of the page lists what is still missing, and which
     films still use a preview file.
   ------------------------------------------------------------------ */

window.GREYROCK = {

  /* ---------- CONTACT DETAILS ---------- */
  contact: {
    whatsapp: "918269419357",        // number with country code, digits only: 91 then the 10 digits
    email: "greyrockmotion@gmail.com",           // the studio email address
    instagram: "greyrockmotion",       // the handle without the @
    replyLine: "We reply within one working day."   // "" removes this promise
  },

  /* ---------- FRONT PAGE: THE TOP (index.html) ----------
     The film is the stepwell, made in Blender for this page (piece 6\hero).
     Each video file holds the finished film and the clay model together:
     computers get them one above the other, phones side by side. */
  home: {
    label: "Launch films, 3D walkthroughs and ad films",     // the small line above the big heading
    titleTop: "This place was",            // the two lines of the big heading: the first is set in the italic,
    titleBottom: "never built.",           // the second in the plain face
    // the line under it: while the stepwell is drawn live, and when the browser shows the still picture
    text: "It is a 3D model, and your screen is drawing it right now.",
    textStill: "It is a 3D model, built and lit by us.",
    cta: "See the work",
    cta2: "Start a project"
  },

  /* ---------- LINEA PAGE: THE TOP (linea.html, without 3D) ---------- */
  hero: {
    headline: "See it before it's built.",
    line: "Greyrock Motion makes launch films, 3D walkthroughs and ad films for builders, hotels and brands in Ujjain and Indore.",
    // v04 loop: Linea (wireframe, white model, finished tower) + the house in look F (23 Dec).
    // Linea parts from the approved final (8 Dec). Script: piece 6\_work\greyrock_06_hero-loop_v04.py
    film: "assets/films/greyrock_hero-loop_web_v04.mp4",
    poster: "assets/stills/hero-poster_v04.jpg",
    preview: false
  },

  /* ---------- THE 3D BUILD (top of the page) ----------
     The visitor scrolls and the Linea tower is built in five steps.
     name = the short word under the progress line. title and text = the words beside the model. */
  build: {
    film: "Linea Residences",                 // the film in THE FILMS that this model belongs to (its title, exactly)
    dragHint: "Drag to turn it. Click a floor.",          // computers with a mouse
    dragHintTouch: "Drag to turn it. Tap a floor.",      // phones and tablets
    // The label beside a floor when a visitor points at it or taps it. {n} = the floor number, {floors} = 14.
    floors: {
      floor: "Floor {n} of {floors}",
      floorText: "4 homes, 3 and 4 BHK",
      ground: "Ground floor",
      groundText: "Entrance lobby",
      roof: "Roof",
      roofText: "Sky deck, pool and clubhouse",
      note: "On your project, this opens the floor plan."  // shown after a tap or click
    },
    chapters: [
      { name: "Plan",
        title: "It starts as a line on your plan.",
        text: "Send us the drawings. We set out the plot, the road and the tower's footprint at true size.",
        link: "Send a floor plan on WhatsApp",
        linkMessage: "Hello Greyrock Motion. I would like to send you a floor plan." },
      { name: "Floors",
        title: "Then the floors go up.",
        text: "Fourteen floors and 56 homes, each level where the drawing puts it." },
      { name: "Facade",
        title: "Then it gets its face.",
        text: "Walls, balconies, glass, trees and the city around it. One model serves the film, the stills and the walkthrough." },
      { name: "Light",
        title: "Then we choose the light.",
        text: "First light, noon or dusk. Move the time of day and see what your buyer will see." },
      { name: "Film",
        title: "And then it's a film.",
        text: "The tower you just built is the one in the Linea launch film: a concept film, 45 seconds long.",
        button: "Play the film" }
    ]
  },

  /* ---------- THE FILMS ----------
     The order here is the order on the page.
     show: true  = the film is on the page
     show: false = hidden (use this until a film is finished)
     format: "wide" (16:9) or "vertical" (9:16)
     video / poster: the web copy and the still shown before play
     videoVertical / posterVertical: optional 9:16 copy. Phones play it
             instead of the wide film, in a tall frame.
     stills: optional stills. They stand in a strip beside the film and open large
             when tapped. Two files lie next to each one: "-thumb.jpg" (480 px, the
             strip) and "-m.jpg" (1280 px, for phones). The still itself is 2560 px.
     stillNames: the words shown with each still, in the same order
     silent: true = the film has no sound track. The player says so.
     preview: a short film without sound, shown when the mouse is over the title */
  work: {
    heading: "Selected work",
    films: [
      {
        show: true,
        title: "Linea Residences",
        kind: "Launch film and 3D build",
        label: "Concept film",
        year: "2026",
        line: "A launch film for a tower of 56 homes in Indore. A line on a plan becomes the building, floor by floor, and the sun comes up on the finished tower. Its project page lets you build the tower yourself.",
        format: "wide",
        page: "linea.html",          // this project opens its own page (with the 3D build) instead of the player
        video: "assets/films/greyrock_linea-film_web_v01.mp4",
        poster: "assets/stills/linea-poster_v01.jpg",
        videoVertical: "assets/films/greyrock_linea-film-V_web_v01.mp4",
        posterVertical: "assets/stills/linea-poster-V_v01.jpg",
        preview: "assets/films/greyrock_linea_preview_v01.mp4"
      },
      {
        show: true,
        title: "Solena Greens",
        kind: "Aerial walkthrough, 43 seconds",
        label: "Concept film",
        year: "2026",
        line: "A colony of 88 plots, from the lines on the plan to the first homes: the roads, the gate, the garden and its temple. A concept film. The colony is not a real project.",
        format: "wide",
        silent: true,                // no licensed music yet
        video: "assets/films/greyrock_colony-film_web_v01.mp4",
        poster: "assets/stills/colony-poster_v01.jpg",
        videoVertical: "assets/films/greyrock_colony-film-V_web_v01.mp4",
        posterVertical: "assets/stills/colony-poster-V_v01.jpg",
        preview: "assets/films/greyrock_colony_preview_v01.mp4"
      },
      {
        show: true,
        title: "Private Residence",
        kind: "3D walkthrough, 21 seconds, and six stills",
        label: "Studio project",
        year: "2026",
        line: "A three-floor home, built in 3D from the architect's floor plan. The tour goes from the front door, through the round foyer and the courtyard, into the living room, and ends outside at dusk.",
        format: "vertical",
        silent: true,                // no licensed music yet
        video: "assets/films/greyrock_house-tour-V_web_v02.mp4",
        poster: "assets/stills/house-tour-poster-V_v02.jpg",
        preview: "assets/films/greyrock_house-tour_preview_v02.mp4",
        stills: [
          "assets/stills/home-01-front-dusk_v04.jpg",
          "assets/stills/home-02-porch_v04.jpg",
          "assets/stills/home-03-main-court_v04.jpg",
          "assets/stills/home-04-living-court_v04.jpg",
          "assets/stills/home-05-living-stair_v04.jpg",
          "assets/stills/home-06-dining-kitchen_v04.jpg"
        ],
        stillNames: [
          "The front at dusk",
          "The porch and the round foyer",
          "The courtyard",
          "The living room and the courtyard",
          "The living room and the stair",
          "Dining and kitchen"
        ]
      },
      {
        show: true,
        title: "Saanjh Kothi",
        kind: "Hotel film, 31 seconds",
        label: "Concept film",
        year: "2026",
        line: "An evening at a heritage hotel: lamps along the path, the courtyard, a room that looks out to the temple, the pool at dusk. A concept film, built in 3D. The hotel is not a real place.",
        format: "vertical",
        silent: true,                // no licensed music yet
        // v02 = the After Effects cut from the final frames (25 Dec). Not approved by ear or eye yet.
        video: "assets/films/greyrock_hotel-film-V_web_v02.mp4",
        poster: "assets/stills/hotel-poster-V_v01.jpg",
        preview: "assets/films/greyrock_hotel_preview_v02.mp4"
      },
      {
        show: true,
        title: "SYAH Cold Brew",
        kind: "Ad film, 15 seconds",
        label: "Concept film",
        year: "2026",
        line: "A launch ad for a canned cold brew. One can, five shots, one line: Dark. Cold. Awake.",
        format: "wide",
        video: "assets/films/greyrock_syah-ad_web_v02.mp4",
        poster: "assets/stills/syah-poster_v02.jpg",
        videoVertical: "assets/films/greyrock_syah-ad-V_web_v02.mp4",
        posterVertical: "assets/stills/syah-poster-V_v02.jpg",
        preview: "assets/films/greyrock_syah_preview_v01.mp4"
      },
      {
        show: true,
        title: "Anaya and Kabir",
        kind: "Wedding invitation film, 42 seconds",
        label: "Studio project",
        year: "2026",
        line: "A wedding invitation in the Pichwai style: lotus ponds, a peacock, and the Mehndi, Sangeet and wedding each in its own painted arch. The couple is invented.",
        format: "vertical",
        video: "assets/films/greyrock_invite-film-V_web_v01.mp4",
        poster: "assets/stills/invite-poster-V_v01.jpg",
        preview: "assets/films/greyrock_invite_preview_v01.mp4"
      },
      {
        show: true,
        title: "Three Seconds",
        kind: "Kinetic type, 12 seconds",
        label: "Studio reel",
        year: "2026",
        line: "Your customer gives you three seconds. A typographic reel that counts them down with frames from our own films.",
        format: "vertical",
        video: "assets/films/greyrock_three-seconds-film-V_web_v01.mp4",
        poster: "assets/stills/three-seconds-poster-V_v01.jpg",
        preview: "assets/films/greyrock_three-seconds_preview_v01.mp4"
      },
      {
        show: true,
        title: "Lights On",
        kind: "Brand reel, 13 seconds",
        label: "Studio reel",
        year: "2026",
        line: "A film projector switches on and its beam writes the studio's name.",
        format: "vertical",
        video: "assets/films/greyrock_lights-on-film-V_web_v01.mp4",
        poster: "assets/stills/lights-on-poster-V_v01.jpg",
        preview: "assets/films/greyrock_lights-on_preview_v01.mp4"
      },
      {
        show: true,
        title: "Greyrock Motion",
        kind: "Logo and sting, 5 seconds",
        label: "Our identity",
        year: "2026",
        line: "The studio's mark, a grey stone with one cut through it, and the five-second sting that opens our films.",
        format: "vertical",
        video: "assets/films/greyrock_sting-film-V_web_v01.mp4",
        poster: "assets/stills/sting-poster-V_v01.jpg",
        preview: "assets/films/greyrock_sting_preview_v01.mp4"
      }
    ]
  },

  /* ---------- WHAT WE MAKE (a plain list inside the studio section) ---------- */
  services: {
    heading: "What we make",
    items: [
      {
        title: "Launch films",
        text: "A 30 to 45 second film that introduces your project: the location, the design and the life it offers. Made for launch day, the site office and social media."
      },
      {
        title: "3D walkthroughs",
        text: "From floor plan to film. Send us the plan. We build the property in 3D and walk your buyer through it, room by room, before construction is finished."
      },
      {
        title: "Ad films",
        text: "Short films for products and brands, delivered wide for screens and vertical for Reels and Shorts."
      }
    ],
    also: "We also make motion graphics, brand identities and landing pages."
  },

  /* ---------- THE STUDIO ---------- */
  studio: {
    heading: "The studio",
    lead: "The stepwell at the top of this page is not a photograph. We built it in 3D, stone by stone, and lit it for first light.",
    text: "We do the same for a tower, a home, a hotel or a product before it exists, and finish every film properly: picture, motion and sound. You approve the script and storyboard before we build anything. The studio is led by Tanishq Borasi, trained in VFX and multimedia.",
    leadLinea: "Greyrock Motion is a film and visuals studio based in Ujjain and Indore.",   // linea.html keeps this line
    textLinea: "We make a small number of films and finish each one properly: picture, motion and sound. You approve the script and storyboard before we build anything. The studio is led by Tanishq Borasi, trained in VFX and multimedia.",
    closing: ""   // an extra closing line. "" = none (v05 had: "The name comes from stone. Solid, cut clean, made to last.")
  },

  /* ---------- CONTACT SECTION ---------- */
  contactSection: {
    heading: "Start a project",
    titleTop: "Have a project",       // front page: the two lines of the big heading
    titleBottom: "coming up?",
    line: "Send the floor plan, the brief, or just a message.",
    needs: ["Launch film", "3D walkthrough", "Ad film", "Something else"]
  },

  /* ---------- BOTTOM OF THE PAGE ---------- */
  footer: {
    cities: ["Ujjain", "Indore"],
    year: "2026"
  },

  /* The grey "still to add" bar. false = show it (v02 is a review copy,
     so it lists the preview files). Set to true before this goes live. */
  hideDraftBar: true
};
