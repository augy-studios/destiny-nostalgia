// The "How to play" text of every game's start page: a few short points under
// small headings, so nobody has to read a wall of text before they play.

// The point every game with a speed bonus shares.
export const QUICK_POINT = "Be quick if you can. Fast answers score up to ×1.5, and that drops the longer you take. There's no time limit though.";

// The HTML of the sections, each { title, points }, where points is a list of
// HTML strings, one a point. The first section sits right under the panel's
// own "How to play" heading, so it has no title.
export function rulesSectionsHtml(sections) {
  return sections
    .map((section) => {
      const items = section.points
        .map((point) => {
          return `<li>${point}</li>`;
        })
        .join("");
      let titleHtml = "";
      if (section.title !== undefined) {
        titleHtml = `<h3 class="play-rules-title">${section.title}</h3>`;
      }
      return `<section class="play-rules-part">${titleHtml}<ul class="play-list">${items}</ul></section>`;
    })
    .join("");
}
