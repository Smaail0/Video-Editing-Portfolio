// Every film on the page lives here. Newest first. `vimeo` is the ID (add `hash` for unlisted ones).
export const reel = { name: "Showreel 2026", vimeo: "1258064818" };
export const tapes = [
  { id: "walletstamp-3d", kind: "Launch film", name: "WalletStamp, the 3D film", short: "WalletStamp 3D", label: "WALLETSTAMP 3D", vimeo: "1258064665", len: "0:36", color: "blue",
    text: "Loyalty cards leave the drawer and land in the phone. Built as full 3D scenes, then cut to the beat.", did: ["3D scenes", "Animation", "Edit"] },
  { id: "walletstamp-scan", kind: "Product film", name: "Scan. That’s it.", short: "Scan. That’s it.", label: "SCAN. THAT’S IT.", vimeo: "1258064705", len: "1:10", color: "yellow",
    text: "One scan at the counter and the customer has a card. A longer product story that stays inside the shop.", did: ["3D scenes", "Interface animation", "Edit"] },
  { id: "vela", kind: "Launch teaser", name: "Vela launch film", short: "Vela launch", label: "VELA LAUNCH", vimeo: "1258064886", len: "0:15", color: "lilac",
    text: "Type a sentence, get a working app. The film moves at the speed of the product.", did: ["Interface animation", "Motion design", "Edit"] },
  { id: "vela-studio", kind: "Product shot", name: "Vela Studio", short: "Vela Studio", label: "VELA STUDIO", vimeo: "1258064788", len: "0:11", color: "cream",
    text: "A single laptop, one light and a slow opening move into the product.", did: ["3D product shot", "Lighting", "Animation"] },
  { id: "recturai", kind: "Explainer", name: "Recturai", short: "Recturai", label: "RECTURAI", vimeo: "1236676771", len: "0:36", color: "sky",
    text: "Invoices go in, clean data comes out. An explainer built around one upload button.", did: ["Motion design", "Interface animation", "Edit"] },
  { id: "walletstamp-loyalty", kind: "Explainer", name: "WalletStamp, loyalty that stays", short: "WalletStamp loyalty", label: "LOYALTY FILM", vimeo: "1236679223", len: "0:45", color: "coral",
    text: "Points, rewards and messages explained through the people who use them.", did: ["Motion design", "Compositing", "Edit"] }
];
export const vertical = [
  { name: "Card designer", vimeo: "1258064745", len: "0:41", pic: "/assets/img/v-designer.jpg", loop: "/assets/video/loop-v-designer.mp4" },
  { name: "Wallet passes", vimeo: "1214811013", hash: "02646df5ec", len: "0:35", pic: "/assets/img/v-passes.jpg", loop: "/assets/video/loop-v-passes.mp4" },
  { name: "Push notifications", vimeo: "1236676774", len: "0:40", pic: "/assets/img/v-push.jpg", loop: "/assets/video/loop-v-push.mp4" },
  { name: "Bring them back", vimeo: "1214811165", hash: "ba1314fada", len: "0:30", pic: "/saas-01.avif" },
  { name: "Did you get it?", vimeo: "1214811210", hash: "013ec4c136", len: "0:18", pic: "/reel-02.avif" }
];
export const long = [
  { name: "Built for the long view", vimeo: "1214819840", len: "0:22", pic: "/assets/img/yt-1214819840.jpg" },
  { name: "Watch time, earned", vimeo: "1214819842", len: "0:42", pic: "/assets/img/yt-1214819842.jpg" },
  { name: "A story worth staying for", vimeo: "1214819839", len: "0:18", pic: "/assets/img/yt-1214819839.jpg" }
];

// "What you need": the client's problem first, then the film that answers it. `film` is a tape id or the name of a vertical film.
export const needs = [
  { ask: "People don’t get what we do", what: "Explainer film", film: "recturai",
    text: "Your product made clear in under 90 seconds. Put it on your homepage, in sales emails and in onboarding.", by: "demo requests and sign-ups" },
  { ask: "We’re launching soon", what: "Launch film", film: "walletstamp-3d",
    text: "One film people remember from launch day, delivered in every format you post in.", by: "launch views and first trials" },
  { ask: "Our ads get scrolled past", what: "Ads", film: "Push notifications",
    text: "Vertical films that move from the first frame and get to the point. New versions to test come quickly.", by: "watch time and cost per click" },
  { ask: "We ship something every month", what: "Monthly videos", film: "walletstamp-loyalty",
    text: "A set number of videos each month at one flat price, all in the same style.", by: "how many people use each new feature" }
];
export const when = ["This month", "In 1 to 2 months", "No rush"];
