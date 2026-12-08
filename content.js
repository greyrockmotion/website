/* ------------------------------------------------------------------
   GREYROCK MOTION WEBSITE: ALL THE TEXT AND DETAILS   (site v02)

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

  /* ---------- TOP OF THE PAGE ---------- */
  hero: {
    headline: "See it before it's built.",
    line: "Greyrock Motion makes launch films, 3D walkthroughs and ad films for builders, hotels and brands in Ujjain and Indore.",
    // v03 loop: Linea (wireframe, white model, finished tower) + the house in its 1 Dec look.
    // Linea parts from the approved final (8 Dec). Script: piece 6\_work\greyrock_06_hero-loop_v03.py
    film: "assets/films/greyrock_hero-loop_web_v03.mp4",
    poster: "assets/stills/hero-poster_v03.jpg",
    preview: false
  },

  /* ---------- THE FILMS ----------
     The order here is the order on the page.
     show: true  = the film is on the page
     show: false = hidden (use this until a film is finished)
     format: "wide" (16:9) or "vertical" (9:16)
     video / poster: the web copy and the still shown before play
     videoVertical / posterVertical: optional 9:16 copy. Phones play it
             instead of the wide film, in a tall frame.
     stills: optional stills. They open large when tapped. A "-thumb.jpg"
             file next to each one is used for the small version.
     preview: true = this film still uses a preview file (listed in the
             grey bar). Set to false once the final web copy is in. */
  work: {
    heading: "Selected work",
    films: [
      {
        show: true,
        title: "Linea Residences",
        kind: "Launch film, 45 seconds",
        label: "Concept film",
        line: "A launch film for a tower of 56 homes in Indore. A line on a plan becomes the building, floor by floor, and the sun comes up on the finished tower.",
        format: "wide",
        video: "assets/films/greyrock_linea-film_web_v01.mp4",
        poster: "assets/stills/linea-poster_v01.jpg",
        videoVertical: "assets/films/greyrock_linea-film-V_web_v01.mp4",
        posterVertical: "assets/stills/linea-poster-V_v01.jpg",
        preview: false
      },
      {
        show: true,
        title: "Private Residence",
        kind: "3D walkthrough, 15-second tour",
        label: "Studio project",
        line: "A three-floor home, built in 3D from the architect's floor plan. The tour goes from the front door, through the round foyer and the courtyard, into the living room.",
        format: "vertical",
        video: "assets/films/greyrock_house-tour-V_web-preview.mp4",
        poster: "assets/stills/house-tour-poster-V.jpg",
        stills: [
          "assets/stills/home-01-elevation_v03.jpg",
          "assets/stills/home-02-foyer_v03.jpg",
          "assets/stills/home-04-living-room_v03.jpg",
          "assets/stills/home-05-dining-kitchen_v03.jpg",
          "assets/stills/home-09-bedroom-first_v03.jpg",
          "assets/stills/home-11-walk-in-wardrobe_v03.jpg"
        ],
        preview: true
      },
      {
        show: true,
        title: "SYAH Cold Brew",
        kind: "Ad film, 15 seconds",
        label: "Concept film",
        line: "A launch ad for a canned cold brew. One can, five shots, one line: Dark. Cold. Awake.",
        format: "wide",
        video: "assets/films/greyrock_syah-ad_web_v02.mp4",
        poster: "assets/stills/syah-poster_v02.jpg",
        videoVertical: "assets/films/greyrock_syah-ad-V_web_v02.mp4",
        posterVertical: "assets/stills/syah-poster-V_v02.jpg"
      },
      {
        show: false,     // PIECE 4: fill in and set to true when the film is done
        title: "",
        kind: "Promo reel",
        label: "",
        line: "",
        format: "vertical",
        video: "",
        poster: ""
      }
    ]
  },

  /* ---------- SERVICES ---------- */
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

  /* ---------- HOW IT WORKS ---------- */
  process: {
    heading: "How it works",
    steps: [
      { title: "Brief",      text: "Tell us about the project. A call or a WhatsApp message is enough to start." },
      { title: "Concept",    text: "We send a script and storyboard. You approve the direction before we build anything." },
      { title: "Production", text: "We build and finish the film: 3D, edit, colour and sound." },
      { title: "Delivery",   text: "You get the final film in every format you need." }
    ]
  },

  /* ---------- THE STUDIO ---------- */
  studio: {
    heading: "The studio",
    lead: "Greyrock Motion is a film and visuals studio based in Ujjain and Indore.",
    text: "We make a small number of films and finish each one properly: picture, motion and sound. The studio is led by Tanishq Borasi, trained in VFX and multimedia.",
    closing: "The name comes from stone. Solid, cut clean, made to last."   // "" removes this line
  },

  /* ---------- CONTACT SECTION ---------- */
  contactSection: {
    heading: "Have a project coming up?",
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
