# Topic tags for the admin page's filter (the game ignores them).
# A prompt missing here is tagged "Other"; add new prompt ids to a list below.
TOPICS = {
  'Geography': '''landlocked africa europe asia samerica oceania caribbean stan borders-china borders-russia
    borders-germany borders-brazil equator danube four-letter soviet yugoslavia middle-east nato g20 monarchy
    cap-europe cap-africa cap-asia cap-americas canada australia mexico nordic central-america wonders new-wonders
    borders-france borders-india borders-austria borders-turkey borders-saudi borders-drc borders-peru-arg
    borders-spain-italy med-coast black-sea baltic-sea gulf-red-sea nile-basin rhine amazon andes alps himalaya
    nato-founders g7 opec brics realms old-country-names cap-mideast cap-oceania rivers-europe rivers-asia
    rivers-americas africa-waters deserts high-peaks volcanoes big-islands greek-islands caribbean-territories
    old-city-names commonwealth se-asia west-africa east-africa balkans land-countries ia-countries vowel-capitals
    canada-cities aus-cities bridges towers tube-lines paris rome eu''',
  'United States': '''great-lakes st-canada st-mississippi st-colonies st-twoword st-tennessee st-missouri st-midwest
    st-confederate st-notax st-nfl st-capital st-newengland national-parks st-coast st-colorado st-kentucky
    st-idaho-nevada st-penn st-georgia-texas st-mountain-time st-person st-nicknames big-us-cities st-end-a
    st-after-1860 st-atlantic capital-not-biggest us-territories hawaii-islands nyc-places military shuttles
    moonwalkers''',
  'Sports': '''summer-olympics winter-olympics nfl nba mlb nhl ivy slams big-ten sec bowls world-cup-hosts
    world-cup-finals premier-league super-bowl-qbs nba-mvps f1-champions f1-teams summer-sports winter-sports
    golfers tennis fighters racers martial-arts baseball-pitches-hits big-ten-sec-mascot''',
  'Science & nature': '''noble-gas odd-symbol alkali halogen-gas precious place-element person-units si-units moons
    dwarf constellations clouds bones organs muscles marsupials flightless sharks gems one-letter planets dinosaurs
    cats alloys scientist-elements transition-metals ine-on-elements particles physicists bio-chem-scientists
    inventors bio-branches phobias raptors snakes cetaceans horses terriers-hounds conifers hormones viruses
    vitamins constellation-stars nobel languages-code''',
  'History & people': '''presidents henry8 emperors first-ladies vice-presidents uk-pms justices generals
    civil-war-battles ww2-battles famous-ships philosophers-ancient philosophers-modern ancient-empires explorers
    wild-west pirates monarchs''',
  'Myth & faith': '''olympians roman-gods norse muses greek-myth egyptian-gods arthurian zodiac old-testament
    new-testament apostles hindu-gods''',
  'Books, film & TV': '''dwarfs reindeer princesses shakespeare austen-dickens oscars-00s pixar bond hogwarts lotr
    marvel dc star-wars harry-potter simpsons sitcom-friends-seinfeld the-office muppets cartoon-classics
    disney-animated ghibli best-picture-old hitchcock spielberg nolan-tarantino hbo stephen-king dystopias
    shakespeare-chars poets christie sherlock austen-bronte dickens-chars fictional-pets''',
  'Music & arts': '''beatles swift orchestra painters composers stones-queen-zep pop-groups beatles-songs rappers
    operas musicals famous-paintings dances ballets mj-madonna motown rat-brat-pack''',
  'Food & drink': '''citrus pasta cocktails cheeses breads french-pastry japanese-food spices italian-dishes
    mexican-dishes indian-dishes chinese-dishes se-asian-dishes''',
  'Money': '''money-faces fed-chairs euro currencies money-slang indexes bigtech cards investments
    wall-street-firms investors economists market-crashes statement-lines ratios crypto money-agencies taxes
    euro-legacy dollar-countries peso-franc-krona dow-companies finance-jobs insurance-terms real-estate-terms''',
  'Games': '''chess-poker casino monopoly consoles nintendo pokemon151 board-games card-games chess-terms
    chess-champs poker-terms''',
  'Words & language': '''greek-letters nato-alphabet romance un-languages months31 spanish-nums colors''',
}
TOPIC_OF = {pid: name for name, ids in TOPICS.items() for pid in ids.split()}
