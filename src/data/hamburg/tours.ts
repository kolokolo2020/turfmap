import type { Tour } from "../../lib/hamburg";

// Tours link existing sites, in order. Bundeswehr sites are never part of one.
export const TOURS: Tour[] = [
  {
    id: "bunker-innenstadt",
    name: "Bunker in der Innenstadt",
    mode: "walking",
    intro: "Von Altona bis zum Berliner Tor, vorbei an Schutzräumen aus dem Zweiten Weltkrieg und dem Kalten Krieg. Von innen siehst du die Tiefbunker nur bei Führungen.",
    stops: ["tiefbunker-altona", "flakturm-feldstrasse", "zombeck-vorsetzen", "tiefbunker-steintorwall", "tiefbunker-berliner-tor"],
  },
  {
    id: "feuersturm-1943",
    name: "Feuersturm 1943",
    mode: "walking",
    intro: "Auf den Spuren der Luftangriffe vom Sommer 1943, von der Altstadt durch die zerstörten Stadtteile im Osten. Hammerbrook und Rothenburgsort sind nur ungefähr eingezeichnet.",
    stops: ["st-katharinen", "st-nikolai", "feuersturm-hammerbrook", "feuersturm-rothenburgsort", "dreifaltigkeitskirche-hamm", "bunkermuseum-hamm"],
  },
  {
    id: "innerdeutsche-grenze",
    name: "An der innerdeutschen Grenze",
    mode: "driving",
    intro: "Ein Tagesausflug mit dem Auto von Lübeck bis zur Elbe: zwei Museen, ein eingezäuntes Dorf und eine Brücke, die nie wieder aufgebaut wurde.",
    stops: ["grenze-schlutup", "grenzhus", "rueterberg", "bruecke-doemitz"],
  },
];
