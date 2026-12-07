/*
 * Made for Gursimran — every word on the site lives here.
 * *word* renders with a champagne-gold highlight.
 */
window.SITE_CONFIG = {
  // Midnight on his birthday, Indian Standard Time. Keep the +05:30.
  unlockAt: "2026-12-08T00:00:00+05:30",

  // His public portrait from gursimran.in, used once, subtly, in scene 4.
  // Set to "" to show his initials instead.
  portrait: "https://gursimran.in/profile.png",

  // Optional: your own instrumental mp3, e.g. "music/soft.mp3".
  // Empty = built-in soft piano & pad (generated in the browser, no file needed).
  music: { src: "" },

  countdown: {
    line: "Patience, Gursimran ji. Your Sulochna Kaur is preparing something special. 🎁"
  },

  // Scene 1 — A Special Day
  open: {
    tag: "// made for gursimran",
    date: "08.12.2026",
    greeting: "Happy Birthday,",
    name: "Gursimran ji",
    sub: "my Cutiepie, my best friend 🤍",
    lines: [
      "A little something for someone who means a lot to me. ✨",
      "Made especially for you, by your Sulochna Kaur. 🤍"
    ],
    begin: "Begin"
  },

  // Scene 2 — An Unexpected Connection
  connection: {
    beats: ["August 2023.", "Genboot.", "Hexalytics."],
    line: "Two people working on the same project, unaware that a beautiful friendship was about to begin.",
    channels: ["Work chats", "Instagram", "WhatsApp", "Snapchat", "Best friends"],
    quote: "Of all the things that came out of Hexalytics, our friendship will always be my *favourite.* 🤍"
  },

  // Scene 3 — Three Meetings, Countless Memories
  meetings: {
    title: ["Three meetings,", "countless memories."],
    places: { a: "Amritsar", aWho: "Sulochna Kaur", b: "Ambala", bWho: "Gursimran", c: "Chandigarh", cWho: "where we meet" },
    list: [
      { year: "2024", text: "Elante Mall", note: "Our first meeting, and a movie together", icon: "ticket" },
      { year: "2025", text: "Elante Mall & Sukhna Lake", note: "", icon: "lake" },
      { year: "2026", text: "Celebration Mall & Panjab University", note: "", icon: "campus" },
      { year: "Next", text: "Our next meeting", note: "Yet to be written ✍️", icon: "pen", pending: true }
    ],
    quotes: [
      "We've only met three times, but you've been there for me *countless* times.",
      "Distance never mattered when the friendship was this *genuine.*"
    ]
  },

  // Scene 4 — The Person Behind Mr. ChatGPT
  person: {
    prompt: "who is Mr. ChatGPT?",
    lines: [
      "Always ready to help.",
      "Always there to listen.",
      "Always making sure I'm okay.",
      "Someone who understands me.",
      "Someone who makes even difficult days a little easier.",
      "My personal *Mr. ChatGPT.* 💛"
    ],
    engineer: "The world knows you as a talented engineer. I'm lucky enough to also know the kind, caring person behind all that *brilliance.*",
    proud: "I hope you know how proud I am of everything you're achieving."
  },

  // Scene 5 — A Birthday Wish From Me (shown a page at a time)
  wish: {
    title: "Happy Birthday, my *Cutiepie!* 🎂",
    pages: [
      ["I'm so grateful that our paths crossed in August 2023.",
       "Thank you for always listening to me, helping me, taking care of me, and being someone I can genuinely count on."],
      ["Kabhi kabhi gussa bhi dilate hain, lekin phir itne pyaar se mana bhi lete hain.",
       "I'm genuinely lucky to have a best friend like you."],
      ["I hope you achieve everything you've ever dreamed of, and that life gives you countless reasons to smile.",
       "May Waheguru always bless you with happiness, good health, peace, and success."],
      ["No matter how busy life gets or how far apart we are, I pray that our friendship always remains this beautiful.",
       "Stay happy, stay blessed, and always keep smiling, my *Mr. Cute Potato.* 🤍"],
      ["Happy Birthday, *Mr. ChatGPT!* 🎉"]
    ],
    signature: "— Your Sulochna Kaur."
  },

  // A playful friendship confirmation, just before the cake.
  // "after" = little reactions shown when he taps Yes.
  confirm: {
    tag: "// one quick confirmation",
    questions: [
      { q: "Will you be my *Mr. ChatGPT* forever?", after: ["Aww, I knew it! 🥹"] },
      { q: "Itni jaldi Yes? *Pakka?*", after: ["Wait, wait... one more confirmation!"] },
      { q: "Even when Sulochna Kaur asks a *hundred* questions?", after: ["That's my Mr. ChatGPT! 💛", "Okay Cutiepie, one last question! 🤭"] },
      { q: "And will we make more *Chandigarh memories* together?", after: [] }
    ],
    // Shown each time the No button runs away.
    nope: [
      "Nice try, Mr. ChatGPT. 😌",
      "Mr. Cute Potato, wrong button! 🙈",
      "Gursimran ji, are you sure? Think again 😄",
      "Oops, that button is a little shy today.",
      "Error 404: \"No\" not found.",
      "Hmm… maybe try the other one?",
      "\"No\" is currently under maintenance.",
      "Sulochna Kaur has disabled this option."
    ],
    done: {
      status: "Confirmation successful! 🎉",
      title: "Best friendship renewed *forever.*",
      line: "I already knew your answers. I just wanted to hear them again, Cutiepie!",
      lucky: "So lucky to have you, Mr. ChatGPT. 🤍",
      from: "— Your Sulochna Kaur"
    },
    next: "To the celebration"
  },

  // Final Birthday Moment
  finale: {
    hint: "Make a wish, then tap each candle",
    toast: "Here's to more memories, more Chandigarh meetings, more achievements, and many more years of our beautiful friendship.",
    title: "Happy Birthday, Gursimran! 🎂",
    cheer: "Always cheering for you, Gursimran ji. 💛",
    from: "— Sunaina"
  }
};
