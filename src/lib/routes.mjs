// Every page of the site: its template in src/dc, its URL, and what search engines and link previews show.
export const ROUTES = [
  { file: 'Home-alt', path: '/', title: 'the mekanik · Sazzad Rahman', description: 'Sazzad Rahman, the mekanik. Brand storytelling and growth for startups and D2C brands in Dhaka: strategy, content, design, video and systems.' },
  { file: 'Where-ive-worked', path: '/where-ive-worked', description: 'Where Sazzad Rahman has worked: Startup Bangladesh, Nuport, Mechanic Dako, Goodfellas Digital, Cop Culture, Coal & Coffee, Starbase and Winterhill Media.' },
  { file: 'Off-the-clock', path: '/off-the-clock', description: 'Who I am when I’m not working: rides, stray cats, photos, films, music and food.' },
  { file: 'Client-startup-bangladesh', path: '/work/startup-bangladesh', description: 'Startup Bangladesh Limited: a reusable post system, an 83-page annual report and an automated news digest.' },
  { file: 'Org-nuport', path: '/work/nuport', description: 'Nuport: an audit of the founder’s short-form videos and a full content roadmap.' },
  { file: 'Org-mechanic-dako', path: '/work/mechanic-dako', description: 'Mechanic Dako, a doorstep car repair business in Dhaka: ads with real people, campaigns and a seed-round deck.' },
  { file: 'Org-cop-culture', path: '/work/cop-culture', description: 'Cop Culture, my own clothing brand, grown on content alone.' },
  { file: 'Org-coal-and-coffee', path: '/work/coal-and-coffee', description: 'Coal & Coffee: a menu shoot with one camera and a cork sheet, and three post series.' },
  { file: 'Org-starbase', path: '/work/starbase', description: 'Starbase: a community-first content model, reels and nine community events.' },
  { file: 'Org-dessert-delight', path: '/work/dessert-delight', description: 'Dessert Delight: foodpanda, an ordering system, content, ads and packaging.' },
  { file: 'Org-winterhill-media', path: '/work/winterhill-media', description: 'Winterhill Media: the logo, a few posts and the bKash short-form work.' },
  { file: 'Work-video-short-form', path: '/work/short-form', description: 'Short-form video for bKash, Starbase, Skyfall, Club Gelato, Dessert Delight and more.' },
  { file: 'Work-branding', path: '/work/branding', description: 'Logos, identities and brand applications.' },
  { file: 'Work-posters', path: '/work/posters', description: 'Posters and social posts for Dessert Delight, Starbase, Startup Bangladesh and more.' },
  { file: 'Work-colour-grading', path: '/work/colour-grading', description: 'Colour grading, before and after.' },
  { file: 'Work-cinematography', path: '/work/cinematography', description: 'Cinematography shot on the move.' },
  { file: 'Work-photography', path: '/work/photography', description: 'Food and product photography for Coal & Coffee and Dropbeat Clothing.' },
  { file: 'Work-systems', path: '/work/systems', description: 'Automations and systems built for Cop Culture and Startup Bangladesh.' },
  { file: 'Work-web', path: '/work/web', description: 'Websites: Safety Dwell.' },
];

export const BY_FILE = Object.fromEntries(ROUTES.map((r) => [r.file, r]));

// "Org-nuport.dc.html#x" -> "/work/nuport#x"
export function rewriteLinks(text) {
  return text.replace(/(?<![\w/.-])([A-Z][A-Za-z-]+)\.dc\.html/g, (m, f) => (BY_FILE[f] ? BY_FILE[f].path : m));
}
