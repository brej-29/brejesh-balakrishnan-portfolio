/*
 * What is under the CV. Each sheet of the CV hides a poster (the story), an enamel plate where there
 * is a measured result (it never comes off), and one line painted on the wall behind (the confession).
 * Every figure traces to the workbook or Brejesh_Portfolio_Brief.md.
 */
export type Toy = "guard" | "day" | "race" | "mate";
export type Paper = "pink" | "yellow" | "green" | "orange" | "sky";
export const paper: Record<Paper, { bg: string; ink: string; pop: string }> = {
  pink: { bg: "#ff86b8", ink: "#1c1230", pop: "#23309a" },
  yellow: { bg: "#ffd935", ink: "#1f1410", pop: "#c4161c" },
  green: { bg: "#8bdc6a", ink: "#13210f", pop: "#8f1230" },
  orange: { bg: "#ff9a45", ink: "#1d1026", pop: "#22276f" },
  sky: { bg: "#7ed0f2", ink: "#101a33", pop: "#b5121b" },
};

export interface Bill {
  id: string;
  /** What the button and the damage report call this sheet. */
  name: string;
  wide?: boolean;
  paper: Paper;
  /** Poster lines, each set to the full width. "!" reverses a line out of a solid block, "+" sets it wide. */
  lines: string[];
  says: string;
  toy?: { is: Toy; ask: string };
  /** Enamel plate: what was measured, the result, and optionally the mark set beforehand. */
  plate?: { of: string; got: string; set?: string; loose?: boolean };
  wall: string;
}

export const bills: Bill[] = [
  {
    id: "about", name: "the top of the CV", wide: true, paper: "yellow",
    lines: ["I BREAK", "!MY OWN WORK", "BEFORE YOU CAN"],
    says: "I'm an AI engineer in Bengaluru. I build agents and small models, write the pass mark down, then try to prove myself wrong. What missed gets published too. Some of it is under this paper.",
    wall: "There's more wall than paper here. Keep going.",
  },
  {
    id: "profile", name: "Profile", wide: true, paper: "pink",
    lines: ["AN AGENT IS", "A PROGRAM", "!THAT DOES THINGS"],
    says: "Send the email. Move the money. Delete the file. Someone has to decide what it may do on its own, and check that the rules hold when a person tries to get around them. That's the part I like.",
    wall: "Tamil and Malayalam first. English after that. Enough Hindi.",
  },
  {
    id: "cloud202", name: "Cloud202", paper: "sky",
    lines: ["WHO SAID", "THE ROBOT", "!COULD DO THAT?"],
    says: "At Cloud202 I audited how our platform keeps the agents it builds in line, then wrote the plan for adding better controls. It was approved.",
    plate: { of: "Governance features audited", got: "15+" },
    wall: "Seven AWS trainings and accreditations, too.",
  },
  {
    id: "accenture", name: "Accenture", paper: "orange",
    lines: ["FROM 80% SLOW", "TO UNDER", "!20%"],
    says: "Roughly 8 in 10 calls took over 5 seconds. Profiling, SQL tuning and caching got that under 2 in 10. I learned to measure first here.",
    plate: { of: "Automated test coverage", got: "above 90%" },
    wall: "I also onboarded three new joiners.",
  },
  {
    id: "internships", name: "Internships", wide: true, paper: "green",
    lines: ["BEFORE THAT I WAS", "!THE INTERN", "FOUR TIMES"],
    says: "Grant proposals. Sponsor lists. A car recommender. Then turning plain questions into SQL, which I came back to three years later with a model of my own.",
    wall: "That model is further down. It's called Analytics Copilot.",
  },
  {
    id: "agent-govbench", name: "Agent GovBench", wide: true, paper: "yellow",
    lines: ["45% OF THESE", "LOOK GUILTY", "!AND AREN'T"],
    says: "A guard that blocks everything stops every attack, and all the honest work too. So I wrote 999 scenarios for an agent with 9 tools, and nearly half of them are fine. Reckon you'd do better than a guard model?",
    toy: { is: "guard", ask: "Be the guard" },
    plate: { of: "Gemini Flash guard, attacks blocked", got: "94.7%", set: "0.4% false alarms" },
    wall: "Agent Gateway governance: not tested. I wrote that down instead of guessing.",
  },
  {
    id: "toolcall-guard", name: "Toolcall Guard", paper: "pink",
    lines: ["A FREE GUARD", "!THAT ISN'T ENOUGH"],
    says: "My small guard model costs nothing per call and isn't safe on its own. So a second version asks Gemini whenever it's unsure, and together they stop 98%.",
    plate: { of: "Real attacks it stops alone", got: "62%", loose: true },
    wall: "The 4-bit laptop version drops to 35%.",
  },
  {
    id: "compliance-workbench", name: "Compliance Workbench", paper: "sky",
    lines: ["13 TIMES IT SAID", "!NOT MY AREA"],
    says: "I asked it 14 questions about laws it doesn't cover. It declined 13 without calling a model. For the rest it reads 9 official texts and quotes them.",
    plate: { of: "Good questions wrongly refused", got: "0 of 50" },
    wall: "It still misses the right article sometimes. Recall in the top 6 is 0.847.",
  },
  {
    id: "otaku-oracle", name: "Otaku Oracle", paper: "orange",
    lines: ["ANIME FACTS", "!WITH RECEIPTS"],
    says: "A model writes the answer. Then plain code checks every claim against AniList and marks it agreed, conflicting or unchecked.",
    plate: { of: "Accuracy gained from the record", got: "+38.7 points" },
    wall: "That measures careful reading. It can't tell you whether AniList is right.",
  },
  {
    id: "safetyops-copilot", name: "SafetyOps Copilot", paper: "yellow",
    lines: ["SOMEBODY SAW IT", "!SO WHO FIXES IT?"],
    says: "A safety report is only useful once it's a job with a name and a date on it. This turns one into the other, and shows how it decided.",
    plate: { of: "Serious reports caught", got: "88%", set: "simple rules: 16%" },
    wall: "I have no evidence that it has reduced incidents anywhere.",
  },
  {
    id: "feasible-day", name: "Feasible Day", wide: true, paper: "green",
    lines: ["2 DAYS OUT", "OF 576 COULD", "!ACTUALLY HAPPEN"],
    says: "That's how two open LLMs did when I asked them to plan a day in a real city. The museum was shut, or the walk didn't fit. So I built a planner that checks the door and the walk at every stop.",
    toy: { is: "day", ask: "Plan a day yourself" },
    plate: { of: "Plans that pass an outside check", got: "94.8%", set: "I'd set 95%" },
    wall: "I once claimed 95% of LLM plans had an unreal place in them. My map was incomplete. I dropped the claim.",
  },
  {
    id: "mozhi", name: "Mozhi", paper: "sky",
    lines: ["2.2 MS", "!NOT 3,333"],
    says: "My first voice assistant asked an LLM which tool to use. It took 3.3 seconds and acted on 4 in 10 requests it should have declined. So I trained a tiny router.",
    toy: { is: "race", ask: "Race them" },
    plate: { of: "Tamil router score", got: "0.82", set: "I'd set 0.85" },
    wall: "Malayalam got 0.81. Same target, same miss.",
  },
  {
    id: "kindred", name: "Kindred", paper: "pink",
    lines: ["LOVED THE ANIME?", "!MEET THE FAMILY"],
    says: "Name one title and get its kin across anime, manga, manhwa, novels, films and series. Hardly anyone rates the same story in two formats, so it's harder than it sounds.",
    plate: { of: "Ranking score", got: "0.217", set: "next best: 0.142" },
    wall: "Three of my own predictions failed. They're published.",
  },
  {
    id: "gambit-realms", name: "Gambit Realms", paper: "orange",
    lines: ["LOSE AT CHESS", "!AT YOUR OWN LEVEL"],
    says: "Eight opponents from gentle to brutal, and a coach that warns you before you drop a piece. I wrote five targets down before the first of 3,560 games.",
    toy: { is: "mate", ask: "Find the mate" },
    plate: { of: "Targets met", got: "3 of 5" },
    wall: "About 1 in 3 of the coach's warnings is a false alarm.",
  },
  {
    id: "outside-weather", name: "Outside", paper: "green",
    lines: ["TWO DRY HOURS", "!IN A ROW, PLEASE"],
    says: "One nice hour is no use if the next one rains. This checks every hour of your outing, and when nothing fits it tells you why.",
    plate: { of: "Agrees with a second version", got: "3,000 of 3,000" },
    wall: "That's proof about the code. The weather makes its own decisions.",
  },
  {
    id: "toonforge", name: "Toonforge", paper: "yellow",
    lines: ["YOUR PHOTO", "!AS A COMIC PRINT"],
    says: "It all happens in your browser with ordinary image processing, so the picture never leaves your machine.",
    plate: { of: "Noise left on flat areas", got: "0", set: "started near 30" },
    wall: "The old version passed its tests and couldn't make a valid picture. The tests were checking fake bytes.",
  },
  {
    id: "analytics-copilot", name: "Analytics Copilot", paper: "sky",
    lines: ["PLAIN QUESTION IN", "!SQL OUT"],
    says: "I trained under 1% of a 7 billion parameter model to do this, then wrote the marking scheme from scratch.",
    plate: { of: "Sticks to columns that exist", got: "97.5%" },
    wall: "On databases it had never seen, that falls to 76%.",
  },
  {
    id: "customer-churn", name: "Customer Churn", paper: "pink",
    lines: ["WHO'S ABOUT", "!TO LEAVE?"],
    says: "Missing someone who leaves is set to cost five times a false alarm, so the cut-off is 0.174 and not 0.5. Public IBM sample data.",
    plate: { of: "Leavers caught", got: "87%" },
    wall: "Checking the explanations exposed a real bug. Fixing it took faithfulness from 0.72 to 0.90.",
  },
  {
    id: "inventory-classifier", name: "Inventory Bins", paper: "green",
    lines: ["HOW MANY THINGS", "!ARE IN THIS BIN?"],
    says: "A model that counts what's in a warehouse photo, trained on more than 10,000 of them and served from a real-time endpoint.",
    plate: { of: "Gain from tuning", got: "22%" },
    wall: "Then I cleaned up every resource, so nothing was left running.",
  },
  {
    id: "visual-navigation", name: "Navigation Aid", wide: true, paper: "orange",
    lines: ["IT LOOKS AHEAD", "!AND SAYS SO"],
    says: "My final-year project, with a team of four: a wearable for visually impaired people that spots what's in the way and says it out loud. It ran on a Raspberry Pi.",
    plate: { of: "Time to look once", got: "450 ms" },
    wall: "The ultrasonic sensor reaches 2 metres. The camera reaches 6. It needed both.",
  },
  {
    id: "skills", name: "Skills", wide: true, paper: "pink",
    lines: ["NOBODY READS", "!THE SKILLS LIST"],
    says: "So here's one with wheels. In college I ran two workshops for juniors at the Robotics Club. The first was a robot that follows a line. The second added machine learning to the same electronics.",
    wall: "I also led a games stall that drew about 200 people.",
  },
  {
    id: "education", name: "Education", paper: "yellow",
    lines: ["8.54", "!OUT OF 10"],
    says: "Electronics and Communication, College of Engineering Guindy, Chennai. Signals, control systems, and enough embedded work to respect small hardware.",
    wall: "School rank in 2019: 1st. In 2020: 3rd.",
  },
  {
    id: "certificates", name: "Certificates", paper: "sky",
    lines: ["CERTIFICATES", "!ARE PAPER TOO"],
    says: "There were ten on that sheet. They were useful, and I'd still look at the projects first.",
    wall: "See? Paper.",
  },
  {
    id: "interests", name: "Interests", wide: true, paper: "green",
    lines: ["200 POTS", "!OF WATER"],
    says: "Chennai summers are hard on strays. In college I got earthen pots from Kerala and put more than 200 around campus, so animals and birds had something to drink. It was called Life Pot, and I organised it on my own.",
    wall: "Same volunteers: 50+ hair donations for wigs, and seven days at a village camp.",
  },
  {
    id: "references", name: "References", wide: true, paper: "orange",
    lines: ["DON'T TAKE", "!MY WORD FOR IT"],
    says: "Nearly every project here has its code or data in public. Open it up. Try to break that too.",
    wall: "That's the end of the paper. Mind the dog.",
  },
];
