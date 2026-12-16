export const races = {
  human: "Human",
  orc: "Orc",
  "night-elf": "Night Elf",
  undead: "Undead",
};

// Run before the browser resolves any kit URLs. Keep static pages cacheable.
export const restoreRace = `try {
  const race = localStorage.getItem("wc-race");
  if (${JSON.stringify(Object.keys(races))}.includes(race)) {
    document.documentElement.dataset.wc2Race = race;
  }
} catch {}`;
