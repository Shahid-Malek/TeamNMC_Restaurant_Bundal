// The links of the two makers. Put an address between the quotes and its button starts to work.
// While it is empty, the button shows "soon" and cannot be clicked.
export const REPO = "https://github.com/Shahid-Malek/Dineflows";

const links = (linkedin, github, resume) => [
  { label: "LinkedIn", href: linkedin },
  { label: "GitHub", href: github },
  { label: "Résumé", href: resume },
];

export const TEAM = [
  {
    name: "MD. SHAHID MALEK",
    links: links(
      "", // LinkedIn, such as https://www.linkedin.com/in/name
      "https://github.com/Shahid-Malek",
      "", // Résumé, such as https://example.com/resume.pdf
    ),
  },
  {
    name: "SAAD SHAIKH",
    links: links(
      "", // LinkedIn
      "https://github.com/saadshaikhh09",
      "", // Résumé
    ),
  },
];
