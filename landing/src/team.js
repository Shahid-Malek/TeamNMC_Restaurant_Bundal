// The two makers: their links, and what the team page says about them.
// Put an address between the quotes of a résumé and its button starts to work. While it is empty, the button shows "soon".
export const REPO = "https://github.com/Shahid-Malek/Dineflows";

const links = (linkedin, github, resume) => [
  { label: "LinkedIn", href: linkedin },
  { label: "GitHub", href: github },
  { label: "Résumé", href: resume },
];

/** `built` comes from the commits of this project, `work` from the public projects on GitHub. */
export const TEAM = [
  {
    name: "MD. SHAHID MALEK",
    links: links("https://www.linkedin.com/in/shahidmalekai", "https://github.com/Shahid-Malek", ""),
    role: "Server, menu scan and owner panel",
    built: ["The server and the kitchen screen", "Menu from a photo", "Owner panel and floor plan", "Offers and GST", "Loyalty card for Apple Wallet"],
    work: [
      { title: "RAG-Ladder", text: "Three ways to answer from the same notes, measured", href: "https://projects.shahidmalek.com/rag-ladder/" },
      { title: "Margin Erosion Radar", text: "Finds where a shop loses margin, in rupees a day", href: "https://github.com/Shahid-Malek/margin-erosion-radar" },
      { title: "Vector DB Benchmark", text: "Compares vector databases on speed and accuracy", href: "https://github.com/Shahid-Malek/vector-db-benchmark" },
    ],
  },
  {
    name: "SAAD SHAIKH",
    links: links("https://www.linkedin.com/in/saad-shaikh-aiml", "https://github.com/saadshaikhh09", ""),
    role: "Menu helper, games and theme",
    built: ["Marlo, who suggests dishes with AI", "The faces and the bowl of Marlo", "The four games", "The theme", "The review page"],
    work: [
      { title: "Travel Concierge", text: "An agent that rebooks you when a flight is disrupted", href: "https://github.com/saadshaikhh09/TEAM-NMC-ATC" },
      { title: "RAG PDF Chatbot", text: "Answers questions about your PDFs", href: "https://github.com/saadshaikhh09/RAG-PDF-ChatBot" },
      { title: "IPL Win Predictor", text: "Live win chances, learned from matches since 2008", href: "https://github.com/saadshaikhh09/IPL-Probability-Prediction" },
    ],
  },
];
