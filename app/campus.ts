export const institute = "https://www.iiitbh.ac.in";
export const sources = {
  academic: { title: "Academic affairs", url: institute + "/acadmic-affairs" },
  downloads: { title: "Institute downloads", url: institute + "/downloads" },
  news: { title: "News and notices", url: institute + "/news" },
  financial: { title: "Financial assistance", url: institute + "/financial-aid" },
  campus: { title: "About IIIT Bhagalpur", url: institute + "/node/200" },
  contact: { title: "Institute contact information", url: institute + "/#footer" },
};
export const questions = [
  { label: "Academics", prompt: "Where can I find academic notices?", detail: "Registration, calendars and institute announcements.", icon: "▤" },
  { label: "Campus life", prompt: "Where is the permanent campus?", detail: "Find the campus and the right place to start.", icon: "◇" },
  { label: "Fees & aid", prompt: "Where can I find scholarship information?", detail: "Find official information on scholarships and aid.", icon: "↗" },
  { label: "Forms & contacts", prompt: "Where can I download institute forms?", detail: "Locate forms and find whom to contact.", icon: "⊞" },
] as const;
