const test = require("node:test");
const assert = require("node:assert/strict");
const sourceQualityService = require("./source-quality.service");

test("SourceQualityService penalizes social media reposts and archive index pages vs recent primary articles", () => {
  const primaryRecent = sourceQualityService.calculateSourceScore({
    url: "https://science.nasa.gov/missions/webb/2026/jades-gs-z14-0-discovery",
    content: "Official press release with NIRSpec spectroscopic results and findings.",
  });

  const archiveOld = sourceQualityService.calculateSourceScore({
    url: "https://esawebb.org/news/archive/year/2023/",
    content: "Archive index of 2023 news releases.",
  });

  const socialRepost = sourceQualityService.calculateSourceScore({
    url: "https://www.facebook.com/spacecom/posts/jwst-arp-263/1419931509997529/",
    content: "Check out this photo from JWST!",
  });

  assert.ok(primaryRecent.score > archiveOld.score, `Expected primaryRecent (${primaryRecent.score}) > archiveOld (${archiveOld.score})`);
  assert.ok(primaryRecent.score > socialRepost.score, `Expected primaryRecent (${primaryRecent.score}) > socialRepost (${socialRepost.score})`);
  assert.ok(socialRepost.factors.suspicious >= 60);
  assert.ok(archiveOld.factors.suspicious >= 35);
});
